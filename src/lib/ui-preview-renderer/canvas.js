import { findEntry, layoutBitmapText, parseColor } from './text.js';
import { fitImageRects, nineSliceRects, validRect } from './geometry.js';

const requests = new WeakMap();
const entries = value => value instanceof Map ? [...value.entries()] : Object.entries(value || {});
const rectOf = value => Array.isArray(value) ? { x: value[0], y: value[1], width: value[2], height: value[3] } : value;
const commandsOf = scene => scene.commands || scene.primitives || [];
const errorOf = (code, key, message) => ({ code, key, message });
const cssColor = color => `rgba(${color.slice(0, 3).map(v => Math.round(v * 255)).join(',')},${color[3]})`;
const opacityOf = value => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;

function lookupImage(images, key) {
	return findEntry(images instanceof Map ? Object.fromEntries(images) : images, key);
}

// Strategic symbols use red and green as player-color weights. DDS compression
// introduces small channel errors, particularly along antialiased edges.
function isPlayerMask(data) {
	let visible = 0, matches = 0;
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] < 64) continue;
		visible++;
		if (data[i + 2] <= 16 && Math.abs(data[i] + data[i + 1] - 255) <= 26) matches++;
	}
	return visible > 0 && matches >= .9 * visible;
}

/** Multiplicative RGB tint in straight alpha; never paint an opaque rectangle behind it. */
export function tintPixels(data, tint, playerColors) {
	const color = parseColor(tint);
	const output = new Uint8ClampedArray(data);
	if (playerColors && isPlayerMask(data)) {
		const [primary, secondary] = playerColors.map(value => parseColor(value));
		for (let i = 0; i < output.length; i += 4) {
			if (!data[i + 3]) continue;
			for (let channel = 0; channel < 3; channel++) {
				output[i + channel] = data[i] * primary[channel] + data[i + 1] * secondary[channel];
			}
		}
		return output;
	}
	for (let i = 0; i < output.length; i += 4) {
		output[i] *= color[0]; output[i + 1] *= color[1]; output[i + 2] *= color[2];
	}
	return output;
}

function createSurface(assets, width, height) {
	if (assets.createCanvas) return assets.createCanvas(width, height);
	if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
	if (typeof document === 'undefined') throw new Error('Canvas compositing is unavailable');
	const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; return canvas;
}

function cacheSurface(cache, key, canvas) {
	const pixels = canvas.width * canvas.height;
	let total = pixels;
	for (const surface of cache.values()) total += surface.width * surface.height;
	while (cache.size && (total > 8 * 1024 * 1024 || cache.size >= 32)) {
		const oldest = cache.keys().next().value, surface = cache.get(oldest);
		total -= surface.width * surface.height; cache.delete(oldest);
	}
	if (pixels <= 8 * 1024 * 1024) cache.set(key, canvas);
}

function tintedImage(image, color, assets, playerColors, alphaMask) {
	if (!alphaMask && !playerColors && color.slice(0, 3).every(value => value === 1)) return image;
	const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
	if (playerColors && width * height > 4096 * 4096) return image;
	const cache = assets.tintCache ||= new Map();
	const key = playerColors ? "player:" + JSON.stringify(playerColors) : (alphaMask ? "mask:" : "") + color.slice(0, 3).join(',');
	for (const [entry, result] of cache) if (entry.image === image && entry.key === key) return result;
	const canvas = createSurface(assets, width, height), ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) throw new Error('Canvas2D tinting is unavailable');
	ctx.clearRect(0, 0, width, height); ctx.drawImage(image, 0, 0);
	if (alphaMask) {
		// Uploaded A8 symbols carry shape in alpha only, regardless of PNG RGB.
		ctx.globalCompositeOperation = "source-in";
		ctx.fillStyle = cssColor([color[0], color[1], color[2], 1]);
		ctx.fillRect(0, 0, width, height);
	} else {
		const pixels = ctx.getImageData(0, 0, width, height);
		pixels.data.set(tintPixels(pixels.data, color, playerColors)); ctx.putImageData(pixels, 0, 0);
	}
	// Bound retained tinted surfaces, including large full-screen backgrounds.
	cacheSurface(cache, { image, key }, canvas);
	return canvas;
}

function maskedImage(image, originalImage, source, maskImage, maskSource, smooth, assets) {
	const cache = assets.maskCache ||= new Map();
	const rectKey = r => [r.x, r.y, r.width, r.height].join(',');
	const key = `${rectKey(source)}|${rectKey(maskSource)}|${smooth}`;
	for (const [entry, surface] of cache) if (entry.image === image && entry.maskImage === maskImage && entry.key === key) return surface;
	const width = Math.ceil(source.width), height = Math.ceil(source.height);
	if (width > 16384 || height > 16384 || width * height > 32 * 1024 * 1024) throw new Error('Mask surface exceeds the canvas allocation limit');
	const canvas = createSurface(assets, width, height), ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas2D masking is unavailable');
	ctx.clearRect(0, 0, width, height); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = smooth;
	ctx.globalCompositeOperation = 'source-over';
	ctx.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
	ctx.globalCompositeOperation = 'destination-in';
	ctx.drawImage(maskImage, maskSource.x, maskSource.y, maskSource.width, maskSource.height, 0, 0, width, height);
	ctx.globalCompositeOperation = 'source-over';
	cacheSurface(cache, { image, originalImage, maskImage, key }, canvas);
	return canvas;
}

function prepare(scene, assets, dynamicImages) {
	const errors = [], prepared = [];
	if (assets.disposed) return { errors: [errorOf('disposed', 'assets', 'Asset set has been disposed')], prepared };
	if (!(Number.isFinite(scene.width) && scene.width > 0 && Number.isFinite(scene.height) && scene.height > 0)) {
		return { errors: [errorOf('invalid-scene', 'dimensions', 'Scene dimensions must be positive finite numbers')], prepared };
	}
	const dynamic = dynamicImages instanceof Map ? Object.fromEntries(dynamicImages) : dynamicImages || {};
	let depth = 0;
	for (const command of commandsOf(scene)) {
		const rect = rectOf(command.rect) || { x: command.x ?? 0, y: command.y ?? 0, width: command.width, height: command.height };
		const clip = rectOf(command.clip);
		const opacity = opacityOf(command.opacity);
		if (command.maskTexture && (command.type !== 'image' || (command.maskMode ?? 'alpha') !== 'alpha')) {
			errors.push(errorOf('unsupported-mask', command.id || command.maskTexture, 'Only image commands with alpha masks are supported')); continue;
		}
		const addImage = (texture, source, destination, tint, smooth = command.smoothing !== false) => {
			const key = command.url || texture;
			const hasOverride = key != null && Object.hasOwn(dynamic, key);
			let image = hasOverride ? dynamic[key] : lookupImage(assets.images, key);
			if (!image && command.url) image = assets.images?.get?.(`url:${command.url}`);
			if (!image || typeof image === 'string') { errors.push(errorOf('missing-texture', key, `Missing texture: ${key}`)); return; }
			const src = rectOf(source) || { x: 0, y: 0, width: image.naturalWidth || image.width, height: image.naturalHeight || image.height };
			const fitted = fitImageRects(src, destination, command.type === 'image' ? command.fit : undefined);
			if (!fitted) return;
			let drawSource = fitted.source;
			const originalImage = image;
			const color = parseColor(tint);
			try { image = tintedImage(image, color, assets, command.playerColors, command.alphaMask); }
			catch (error) { errors.push(errorOf('texture-tint', key, error.message)); return; }
			if (command.maskTexture) {
				const maskKey = command.maskTexture;
				const mask = Object.hasOwn(dynamic, maskKey) ? dynamic[maskKey] : lookupImage(assets.images, maskKey);
				if (!mask || typeof mask === 'string') { errors.push(errorOf('missing-mask', maskKey, `Missing mask texture: ${maskKey}`)); return; }
				const maskSource = rectOf(command.maskSourceRect) || { x: 0, y: 0, width: mask.naturalWidth || mask.width, height: mask.naturalHeight || mask.height };
				if (!validRect(maskSource)) { errors.push(errorOf('invalid-mask', maskKey, 'Mask source rectangle must have positive finite dimensions')); return; }
				try {
					image = maskedImage(image, originalImage, src, mask, maskSource, smooth, assets);
					// Fit the image and its mask together, retaining fractional source geometry.
					drawSource = {
						x: (fitted.source.x - src.x) * image.width / src.width,
						y: (fitted.source.y - src.y) * image.height / src.height,
						width: fitted.source.width * image.width / src.width,
						height: fitted.source.height * image.height / src.height
					};
				} catch (error) { errors.push(errorOf('texture-mask', maskKey, error.message)); return; }
			}
			prepared.push({ type: 'image', image, source: drawSource, rect: fitted.rect, opacity: opacity * color[3], smooth, meter: command.meter });
		};
		if (command.type === 'pushClip') { prepared.push({ type: 'pushClip', rect }); depth++; continue; }
		if (command.type === 'popClip') {
			if (!depth) errors.push(errorOf('invalid-clip', command.id, 'Clip stack underflow'));
			else { prepared.push({ type: 'popClip' }); depth--; }
			continue;
		}
		if (clip) prepared.push({ type: 'pushClip', rect: clip });
		if (command.type === 'rect') prepared.push({ type: 'rect', rect, color: parseColor(command.color), opacity });
		else if (command.type === 'image') addImage(command.texture, command.sourceRect ?? command.source, rect, command.tint);
		else if (command.type === 'nineSlice') {
			const image = lookupImage(dynamic, command.url || command.texture) || lookupImage(assets.images, command.texture);
			const metadata = findEntry(assets.manifest.textures, command.texture);
			const source = rectOf(command.sourceRect ?? command.source) || { x: 0, y: 0, width: image?.naturalWidth || image?.width || metadata?.width, height: image?.naturalHeight || image?.height || metadata?.height };
			if (!validRect(source)) errors.push(errorOf('missing-texture', command.texture, `Missing nine-slice texture: ${command.texture}`));
			for (const piece of nineSliceRects(source, rect, command.insets ?? command.borders)) addImage(command.texture, piece.source, piece.rect, command.tint, !piece.corner);
		} else if (command.type === 'text') {
			const font = command.font || 'TwCenMT14';
			const layout = layoutBitmapText(String(command.text ?? '').replace(/\r\n?|\n/g, '[NEWLINE]'), font, {
				...command, manifest: assets.manifest, width: rect.width,
				wrapWidth: command.wrapWidth ?? (command.wrap ? rect.width : undefined)
			});
			errors.push(...layout.errors);
			const offsetY = command.verticalAlign === 'center' || command.verticalAlign === 'middle' ? ((rect.height || layout.height) - layout.height) / 2 : command.verticalAlign === 'bottom' ? (rect.height || layout.height) - layout.height : 0;
			for (const glyph of layout.glyphs) addImage(glyph.texture, glyph.source, { x: Math.round(rect.x) + glyph.x, y: Math.round(rect.y) + offsetY + glyph.y, width: glyph.width, height: glyph.height }, glyph.tint, false);
		} else errors.push(errorOf('unknown-command', command.type, `Unsupported draw command: ${command.type}`));
		if (clip) prepared.push({ type: 'popClip' });
	}
	if (depth) errors.push(errorOf('invalid-clip', 'scene', 'Unclosed clip stack'));
	return { prepared, errors: errors.filter((error, index) => errors.findIndex(other => other.code === error.code && other.key === error.key) === index) };
}

function drawPrepared(ctx, scene, prepared) {
	let depth = 0;
	ctx.save();
	try {
		ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		ctx.setTransform(ctx.canvas.width / scene.width, 0, 0, ctx.canvas.height / scene.height, 0, 0);
		if (scene.background) { ctx.fillStyle = cssColor(parseColor(scene.background)); ctx.fillRect(0, 0, scene.width, scene.height); }
		for (const command of prepared) {
			if (command.type === 'pushClip') {
				ctx.save(); depth++; ctx.beginPath();
				const rect = command.rect;
				if (validRect(rect)) ctx.rect(rect.x, rect.y, rect.width, rect.height); else ctx.rect(0, 0, 0, 0);
				ctx.clip(); continue;
			}
			if (command.type === 'popClip') { ctx.restore(); depth--; continue; }
			ctx.globalAlpha = command.opacity;
			const r = command.rect;
			if (command.type === 'rect') {
				if (validRect(r)) { ctx.fillStyle = cssColor(command.color); ctx.fillRect(r.x, r.y, r.width, r.height); }
			} else {
				const s = command.source; ctx.imageSmoothingEnabled = command.smooth;
				// Rebuilt MeterControl reveals the texture clockwise from noon,
				// with separate draws for the next-turn shadow and current fill.
				const partial = command.meter != null && command.meter < 1;
				if (partial) {
					if (command.meter <= 0) continue;
					const x = r.x + r.width / 2, y = r.y + r.height / 2;
					const start = -Math.PI / 2;
					ctx.save(); depth++;
					ctx.beginPath(); ctx.moveTo(x, y);
					ctx.arc(x, y, Math.hypot(r.width, r.height) / 2, start, start + command.meter * Math.PI * 2);
					ctx.closePath(); ctx.clip();
				}
				ctx.drawImage(command.image, s.x, s.y, s.width, s.height, r.x, r.y, r.width, r.height);
				if (partial) { ctx.restore(); depth--; }
			}
		}
	} finally { while (depth-- > 0) ctx.restore(); ctx.restore(); }
}

/**
 * Synchronous, preflighted drawing. Dynamic image values must already be decoded.
 * Image commands optionally accept maskTexture, maskSourceRect (pixel coordinates),
 * and maskMode: 'alpha' (default). The mask crop maps to the full image source crop.
 * fit: 'cover' or 'contain' preserves source-crop aspect ratio, centered in the
 * destination. Default fitting stretches; contain leaves existing background visible.
 */
export function render(ctx, scene, assets, dynamicImages = new Map()) {
	const { prepared, errors } = prepare(scene, assets, dynamicImages);
	if (!errors.length) {
		try { drawPrepared(ctx, scene, prepared); }
		catch (error) { errors.push(errorOf('canvas-draw', 'scene', error.message)); }
	}
	return { errors };
}

export class PreviewRenderError extends Error {
	constructor(errors) {
		super(errors.map(error => error.message || `${error.code}: ${error.key}`).join('; '));
		this.name = 'PreviewRenderError'; this.errors = errors;
	}
}

/** A newer call on the same canvas invalidates every older asynchronous draw. */
export async function renderScene(canvas, scene, assets, imageUrls = {}, options = {}) {
	const request = {}; requests.set(canvas, request);
	const dynamic = new Map(), errors = [];
	const needed = new Set(commandsOf(scene).filter(c => ['image', 'nineSlice'].includes(c.type)).flatMap(c => [c.texture, c.url, c.maskTexture]).filter(Boolean));
	const sources = new Map(entries(imageUrls).filter(([key]) => needed.has(key)));
	for (const command of commandsOf(scene)) if (command.url) sources.set(command.url, command.url);
	await Promise.all([...sources].map(async ([key, value]) => {
		try {
			const url = typeof value === 'string' ? value : value?.url;
			const image = typeof url === 'string' ? await assets.loadDynamic(url) : value;
			if (!image || !(image.naturalWidth || image.width) || !(image.naturalHeight || image.height)) throw new Error(`Invalid dynamic image: ${key}`);
			dynamic.set(key, image);
		}
		catch (error) { errors.push(errorOf('dynamic-image-load', key, error.message)); }
	}));
	if (requests.get(canvas) !== request || options.signal?.aborted) return { stale: true, errors: [] };
	if (assets.disposed) throw new PreviewRenderError([errorOf('disposed', 'assets', 'Asset set has been disposed')]);
	const result = prepare(scene, assets, dynamic);
	// In the live editor, the validation panel reports incomplete or unknown
	// icon tags while the rest of the scene remains usable.
	errors.push(...result.errors.filter(error => !options.allowMissingIcons || error.code !== 'missing-icon'));
	if (errors.length) throw new PreviewRenderError(errors);
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new PreviewRenderError([errorOf('canvas-context', 'canvas', 'Canvas2D is unavailable')]);
	const requestedDpr = options.dpr ?? scene.dpr ?? globalThis.devicePixelRatio ?? 1;
	const dpr = Number.isFinite(requestedDpr) && requestedDpr > 0 ? Math.min(4, requestedDpr) : 1;
	const width = Math.max(1, Math.round(scene.width * dpr)), height = Math.max(1, Math.round(scene.height * dpr));
	if (canvas.width !== width) canvas.width = width;
	if (canvas.height !== height) canvas.height = height;
	try { drawPrepared(ctx, scene, result.prepared); }
	catch (error) { throw new PreviewRenderError([errorOf('canvas-draw', 'scene', error.message)]); }
	return { stale: false, errors: [] };
}

export function cancelRender(canvas) { requests.delete(canvas); }
