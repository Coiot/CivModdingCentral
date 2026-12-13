import { accentGlossLip, resizeSharpCanvas, canvasOf } from "./civIconRendering.js";
export const OUTPUT_SIZE = 256;
export const INNER_DIAMETER = 172;
const CENTER = OUTPUT_SIZE / 2;
const INNER_RADIUS = INNER_DIAMETER / 2;
const CANVAS_COLOR_SPACE = "srgb";
const RENDER_SCALE = 16;
const RENDER_SIZE = OUTPUT_SIZE * RENDER_SCALE;
const RENDER_CENTER = CENTER * RENDER_SCALE;
const RENDER_INNER_RADIUS = INNER_RADIUS * RENDER_SCALE;
// Offsets are in final 256px tile pixels, independent of preview resolution.
const EMBLEM_SHADOW = { x: 0.65, y: 1.15, color: "#000000", opacity: 0.64 };
const EMBLEM_RIMS = [
	// Janplate's global light is 108 degrees: mostly from above, slightly from the left.
	{ x: -0.28, y: -0.84, color: "#000000", opacity: 0.57 },
	{ x: 0.28, y: 0.84, color: "#ffffff", opacity: 0.60 },
];
// Standard badge lighting, painted from the inner shade up to the glint.
const LIGHTING_LAYERS = [
	{ id: "overlay_shadow_copy", label: "Inner Shade", file: "overlay shadow copy.png", blendMode: "soft-light", opacity: 1 },
	{ id: "overlay_shadow_copy_2", label: "Deep Rim Shade", file: "overlay shadow copy 2.png", blendMode: "soft-light", opacity: 1 },
	{ id: "overlay_light", label: "Face Glow", file: "overlay light.png", blendMode: "overlay", opacity: 1 },
	{ id: "overlay_light_2", label: "Crown Glow", file: "overlay light 2.png", blendMode: "hard-light", opacity: 1 },
	{ id: "overlay_flash_2", label: "Main Flash", file: "overlay flash 2.png", blendMode: "overlay", opacity: 1 },
	{ id: "blik", label: "Top Glint", file: "blik.png", blendMode: "source-over", opacity: 1 },
];


export function imageCanvas(image) {
	const canvas = canvasOf(image.naturalWidth, image.naturalHeight);
	const ctx = canvas.getContext("2d", { willReadFrequently:true });
	if (!ctx) throw new Error("Unable to initialize PNG canvas.");
	ctx.drawImage(image, 0, 0);
	return canvas;
}

export function alphaTile(source, snapshot, size = OUTPUT_SIZE, color = "white") {
	const canvas = canvasOf(size);
	const ctx = canvas.getContext("2d");
	const { iconScale: scale, iconOffsetX: x, iconOffsetY: y } = snapshot;
	const width = source.width * scale, height = source.height * scale;
	ctx.imageSmoothingQuality = "high";
	ctx.scale(size / OUTPUT_SIZE, size / OUTPUT_SIZE);
	ctx.drawImage(source, CENTER + x - width / 2, CENTER + y - height / 2, width, height);
	ctx.globalCompositeOperation = "source-in";
	ctx.fillStyle = color;
	ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
	return canvas;
}

// Retain just one source, one full-resolution raster and a few final tiles.
// Changing a palette must not keep allocating large persistent tint canvases.
export function createIconRenderer() {
	let renderCanvas, effectCanvas, circleEdgeMaskCanvas, crownGlossCanvas;
	const swiatloImageCache = new Map();
	const tiles = new Map();
	let signature, sourceCanvas, raster, tint;

	function getCanvas2dContext(canvas, options) {
		if (!canvas) {
			return null;
		}
		const requested = {
			alpha: true,
			colorSpace: CANVAS_COLOR_SPACE,
			...(options || {}),
		};
		const ctx = canvas.getContext("2d", requested);
		if (ctx) {
			return ctx;
		}
		if (options) {
			const fallbackWithOptions = canvas.getContext("2d", options);
			if (fallbackWithOptions) {
				return fallbackWithOptions;
			}
		}
		return canvas.getContext("2d");
	}

	function configureImageSmoothing(ctx) {
		ctx.imageSmoothingEnabled = true;
		if ("imageSmoothingQuality" in ctx) {
			ctx.imageSmoothingQuality = "high";
		}
	}

	function ensureRenderCanvas() {
		if (!renderCanvas || renderCanvas.width !== RENDER_SIZE || renderCanvas.height !== RENDER_SIZE) {
			renderCanvas = document.createElement("canvas");
			renderCanvas.width = RENDER_SIZE;
			renderCanvas.height = RENDER_SIZE;
		}
		return renderCanvas;
	}

	function getEffectContext() {
		if (!effectCanvas) {
			effectCanvas = document.createElement("canvas");
			effectCanvas.width = effectCanvas.height = RENDER_SIZE;
		}
		return getCanvas2dContext(effectCanvas);
	}

	function ensureCircleEdgeMaskCanvas() {
		if (circleEdgeMaskCanvas && circleEdgeMaskCanvas.width === RENDER_SIZE && circleEdgeMaskCanvas.height === RENDER_SIZE) {
			return circleEdgeMaskCanvas;
		}
		circleEdgeMaskCanvas = document.createElement("canvas");
		circleEdgeMaskCanvas.width = RENDER_SIZE;
		circleEdgeMaskCanvas.height = RENDER_SIZE;
		const maskCtx = getCanvas2dContext(circleEdgeMaskCanvas, { willReadFrequently: true });
		if (!maskCtx) {
			return null;
		}
		const feather = 0.5;
		const innerRadius = Math.max(0, RENDER_INNER_RADIUS - feather);
		const outerRadius = RENDER_INNER_RADIUS + feather;
		const radiusSpan = Math.max(0.0001, outerRadius - innerRadius);
		const imageData = maskCtx.createImageData(RENDER_SIZE, RENDER_SIZE);
		const data = imageData.data;
		let index = 0;

		for (let y = 0; y < RENDER_SIZE; y += 1) {
			const dy = y + 0.5 - RENDER_CENTER;
			for (let x = 0; x < RENDER_SIZE; x += 1) {
				const dx = x + 0.5 - RENDER_CENTER;
				const distance = Math.sqrt(dx * dx + dy * dy);
				let alpha = 0;
				if (distance <= innerRadius) {
					alpha = 1;
				} else if (distance < outerRadius) {
					const t = (outerRadius - distance) / radiusSpan;
					alpha = t * t * (3 - 2 * t);
				}
				data[index + 3] = Math.round(alpha * 255);
				index += 4;
			}
		}

		maskCtx.putImageData(imageData, 0, 0);
		return circleEdgeMaskCanvas;
	}


	function swiatloAssetPath(filename) {
		return `/light/${encodeURIComponent(filename)}`;
	}

	function getSwiatloImage(layer) {
		const cached = swiatloImageCache.get(layer.id);
		if (cached) {
			return cached;
		}
		const image = new Image();
		image.decoding = "async";
		image.src = swiatloAssetPath(layer.file);
		swiatloImageCache.set(layer.id, image);
		return image;
	}

	async function ensureExportLighting() {
		const pending = [];
		for (const layer of LIGHTING_LAYERS) {
			const image = getSwiatloImage(layer);
			if (image.complete && image.naturalWidth) continue;
			pending.push(image.decode().catch(() => {
				// Allow the next export to retry this layer after a transient failure.
				swiatloImageCache.delete(layer.id);
				throw new Error(`Could not load the "${layer.label}" lighting layer. Try exporting again.`);
			}));
		}
		if (pending.length) {
			await Promise.all(pending);
			signature = null;
			tiles.clear();
		}
	}

	function buildProgressiveScaledTintCanvas(source, targetWidth, targetHeight) {
		if (source.width === targetWidth && source.height === targetHeight) {
			return source;
		}
		let currentCanvas = source;
		let currentWidth = source.width;
		let currentHeight = source.height;

		while (currentWidth * 0.5 >= targetWidth || currentHeight * 0.5 >= targetHeight) {
			const nextWidth = Math.max(targetWidth, Math.round(currentWidth * 0.5));
			const nextHeight = Math.max(targetHeight, Math.round(currentHeight * 0.5));
			const nextCanvas = document.createElement("canvas");
			nextCanvas.width = nextWidth;
			nextCanvas.height = nextHeight;
			const nextCtx = getCanvas2dContext(nextCanvas);
			if (!nextCtx) {
				break;
			}
			configureImageSmoothing(nextCtx);
			nextCtx.clearRect(0, 0, nextWidth, nextHeight);
			nextCtx.drawImage(currentCanvas, 0, 0, currentWidth, currentHeight, 0, 0, nextWidth, nextHeight);
			currentCanvas = nextCanvas;
			currentWidth = nextWidth;
			currentHeight = nextHeight;
		}

		if (currentWidth === targetWidth && currentHeight === targetHeight) {
			return currentCanvas;
		}

		const finalCanvas = document.createElement("canvas");
		finalCanvas.width = targetWidth;
		finalCanvas.height = targetHeight;
		const finalCtx = getCanvas2dContext(finalCanvas);
		if (!finalCtx) {
			return currentCanvas;
		}
		configureImageSmoothing(finalCtx);
		finalCtx.clearRect(0, 0, targetWidth, targetHeight);
		finalCtx.drawImage(currentCanvas, 0, 0, currentWidth, currentHeight, 0, 0, targetWidth, targetHeight);
		return finalCanvas;
	}

	function drawEmblemEffect(ctx, raster, effect, innerRim) {
		const mask = getEffectContext();
		if (!mask) return;

		const { canvas, x, y, width, height } = raster;
		const dx = Math.round(effect.x * RENDER_SCALE);
		const dy = Math.round(effect.y * RENDER_SCALE);
		mask.clearRect(0, 0, RENDER_SIZE, RENDER_SIZE);
		mask.save();
		if (innerRim) {
			// Subtract the shifted silhouette to keep the rim inside each stroke and cutout.
			mask.drawImage(canvas, x, y, width, height);
			mask.globalCompositeOperation = "destination-out";
			mask.drawImage(canvas, x + dx, y + dy, width, height);
		} else {
			mask.drawImage(canvas, x + dx, y + dy, width, height);
		}
		mask.globalCompositeOperation = "source-in";
		mask.fillStyle = effect.color;
		mask.fillRect(0, 0, RENDER_SIZE, RENDER_SIZE);
		mask.restore();

		ctx.save();
		ctx.globalAlpha = effect.opacity;
		ctx.drawImage(effectCanvas, 0, 0);
		ctx.restore();
	}

	function getCrownGloss(image) {
		if (!crownGlossCanvas) {
			const canvas = imageCanvas(image);
			const ctx = getCanvas2dContext(canvas);
			const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
			accentGlossLip(pixels.data, canvas.width);
			ctx.putImageData(pixels, 0, 0);
			crownGlossCanvas = canvas;
		}
		return crownGlossCanvas;
	}

	function applyCircleEdgeAntiAliasing(ctx) {
		const maskCanvas = ensureCircleEdgeMaskCanvas();
		if (!maskCanvas) {
			return;
		}
		ctx.save();
		ctx.globalCompositeOperation = "destination-in";
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(maskCanvas, 0, 0);
		ctx.restore();
	}


	function lighting(ctx, size) {
		for (const layer of LIGHTING_LAYERS) {
			const image = getSwiatloImage(layer);
			if (!image.complete || !image.naturalWidth) continue;
			ctx.save();
			configureImageSmoothing(ctx);
			ctx.globalCompositeOperation = layer.blendMode;
			ctx.globalAlpha = layer.opacity;
			ctx.drawImage(layer.id === "overlay_light_2" ? getCrownGloss(image) : image, 0, 0, size, size);
			ctx.restore();
		}
	}

	// Interactive updates and small palette/history samples avoid a separate
	// 4096px composite for every swatch. Use the same silhouette and light maps.
	function thumbnail(canvas, source, state) {
		const ctx = canvas.getContext("2d");
		const size = canvas.width;
		const symbol = alphaTile(source, state, size, state.iconColor);
		ctx.save();
		ctx.clearRect(0, 0, size, size);
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, size * INNER_RADIUS / OUTPUT_SIZE, 0, 2 * Math.PI);
		ctx.clip();
		ctx.fillStyle = state.primaryColor;
		ctx.fillRect(0, 0, size, size);
		ctx.save();
		ctx.shadowColor = "rgba(0,0,0,.64)";
		ctx.shadowOffsetX = EMBLEM_SHADOW.x * size / OUTPUT_SIZE;
		ctx.shadowOffsetY = EMBLEM_SHADOW.y * size / OUTPUT_SIZE;
		ctx.drawImage(symbol, 0, 0);
		ctx.restore();
		lighting(ctx, size);
		ctx.restore();
		return canvas;
	}

	function clear() {
		tiles.clear();
		sourceCanvas = signature = tint = raster = null;
	}

	function paint(source, state, size = OUTPUT_SIZE) {
		if (sourceCanvas !== source) {
			clear();
			sourceCanvas = source;
		}
		const key = JSON.stringify(state);
		const tileKey = key + "/" + size;
		if (tiles.has(tileKey)) return tiles.get(tileKey);
		const target = ensureRenderCanvas();
		if (signature !== key) {
			const ctx = getCanvas2dContext(target);
			configureImageSmoothing(ctx);
			ctx.clearRect(0, 0, RENDER_SIZE, RENDER_SIZE);
			ctx.fillStyle = state.primaryColor;
			ctx.fillRect(0, 0, RENDER_SIZE, RENDER_SIZE);
			if (tint?.color !== state.iconColor) {
				const canvas = canvasOf(source.width, source.height);
				const symbol = getCanvas2dContext(canvas);
				symbol.drawImage(source, 0, 0);
				symbol.globalCompositeOperation = "source-in";
				symbol.fillStyle = state.iconColor;
				symbol.fillRect(0, 0, source.width, source.height);
				tint = { color:state.iconColor, canvas };
				raster = null;
			}
			const width = source.width * state.iconScale * RENDER_SCALE;
			const height = source.height * state.iconScale * RENDER_SCALE;
			if (width !== raster?.width || height !== raster?.height) {
				// Avoid creating oversized intermediates when the user zooms
				// a high-resolution symbol far beyond the edge of the disk.
				const canvas = Math.max(width,height) > 8192 || width * height > RENDER_SIZE ** 2
					? tint.canvas
					: buildProgressiveScaledTintCanvas(tint.canvas, Math.max(1,Math.round(width)), Math.max(1,Math.round(height)));
				raster = { canvas, width, height };
			}
			raster.x = RENDER_CENTER - width / 2 + state.iconOffsetX * RENDER_SCALE;
			raster.y = RENDER_CENTER - height / 2 + state.iconOffsetY * RENDER_SCALE;
			drawEmblemEffect(ctx, raster, EMBLEM_SHADOW, false);
			ctx.drawImage(raster.canvas, raster.x, raster.y, width, height);
			for (const rim of EMBLEM_RIMS) drawEmblemEffect(ctx, raster, rim, true);
			lighting(ctx, RENDER_SIZE);
			applyCircleEdgeAntiAliasing(ctx);
			signature = key;
		}
		const tile = resizeSharpCanvas(target, size, size / OUTPUT_SIZE);
		if (tiles.size >= 6) tiles.delete(tiles.keys().next().value);
		tiles.set(tileKey, tile);
		return tile;
	}

	return { paint, thumbnail, clear, ready:ensureExportLighting };
}
