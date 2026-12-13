import { layoutBitmapText } from './text.js';

const failure = (code, key, error) => ({ code, key, message: error?.message || String(error) });
const abortError = () => Object.assign(new Error('Asset load aborted'), { name: 'AbortError' });

// Svelte deep-proxies plain records, but this resource handle must keep one
// identity and disposal state across the wrapper, parent, and async loaders.
class PreviewAssets {}

export function browserImageLoader(url, { signal } = {}) {
	return new Promise((resolve, reject) => {
		if (typeof Image === 'undefined') { reject(new Error('Image loading is unavailable')); return; }
		const image = new Image();
		const cleanup = () => { image.onload = null; image.onerror = null; signal?.removeEventListener('abort', abort); };
		const abort = () => { cleanup(); image.src = ''; reject(abortError()); };
		image.onload = () => {
			cleanup();
			if (!(image.naturalWidth > 0 && image.naturalHeight > 0)) reject(new Error(`Empty image: ${url}`));
			else resolve(image);
		};
		image.onerror = () => { cleanup(); reject(new Error(`Could not load image: ${url}`)); };
		image.crossOrigin = 'anonymous';
		signal?.addEventListener('abort', abort, { once: true });
		if (signal?.aborted) abort(); else image.src = url;
	});
}

// Also bound injected loaders that ignore AbortSignal; late bitmaps are released.
export function boundedLoad(operation, signal, timeoutMs, releaseLate = false) {
	return new Promise((resolve, reject) => {
		const controller = new AbortController();
		let settled = false, timer;
		const finish = (error, value) => {
			if (settled) { if (releaseLate && value) value.close?.(); return; }
			settled = true; clearTimeout(timer); signal?.removeEventListener('abort', abort);
			if (error) { controller.abort(); reject(error); } else resolve(value);
		};
		const abort = () => finish(abortError());
		signal?.addEventListener('abort', abort, { once: true });
		if (signal?.aborted) { abort(); return; }
		timer = setTimeout(() => finish(new Error(`Asset load timed out after ${timeoutMs}ms`)), timeoutMs);
		Promise.resolve().then(() => operation(controller.signal)).then(value => finish(null, value), error => finish(error));
	});
}

function resolveUrl(url, base) {
	if (typeof url !== 'string' || !url) throw new Error('Missing asset URL');
	if (!base || /^(data:|blob:)/i.test(url)) return url;
	try { return new URL(url, base).href; } catch { return url; }
}

async function pool(entries, worker, concurrency = 6) {
	let cursor = 0;
	await Promise.all(Array.from({ length: Math.min(entries.length, concurrency) }, async () => {
		while (cursor < entries.length) { const item = entries[cursor++]; await worker(item); }
	}));
}

/** Partial failures resolve in errors; caller owns this asset set's lifetime. */
export async function loadAssets(input, options = {}) {
	const controller = new AbortController();
	const signal = controller.signal;
	const abort = () => controller.abort();
	options.signal?.addEventListener('abort', abort, { once: true });
	if (options.signal?.aborted) abort();
	const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 15000;
	const fetcher = options.fetch || globalThis.fetch;
	const loader = options.loadImage || browserImageLoader;
	const images = new Map(), dynamic = new Map(), errors = [];
	const limit = (value, fallback) => Number.isFinite(value) && value > 0 ? Math.max(1, Math.trunc(value)) : fallback;
	const maxDynamicImages = limit(options.maxDynamicImages, 32);
	const maxDynamicPixels = limit(options.maxDynamicPixels, 16 * 1024 * 1024);
	const trimDynamic = () => {
		let pixels = [...dynamic.values()].reduce((sum, entry) => sum + entry.pixels, 0);
		while (dynamic.size > maxDynamicImages || pixels > maxDynamicPixels) {
			// Pending images hold no decoded pixels. Evict the oldest decoded
			// entry first so a large backdrop cannot cancel another card's load.
			// If every entry is pending, the request-count limit still applies.
			const [url, entry] = [...dynamic].find(([, value]) => value.image)
				?? dynamic.entries().next().value;
			dynamic.delete(url); images.delete(`url:${url}`); pixels -= entry.pixels;
			if (!entry.image) entry.controller.abort();
			for (const key of assetSet.tintCache.keys()) if (key.image === entry.image) assetSet.tintCache.delete(key);
			for (const key of assetSet.maskCache.keys()) if (key.originalImage === entry.image || key.maskImage === entry.image) assetSet.maskCache.delete(key);
			// Do not close a decoded bitmap here: an in-flight render may still
			// borrow it. Removing cache references lets GC reclaim it afterward.
		}
	};
	const assetSet = Object.assign(new PreviewAssets(), {
		manifest: { textures: {}, fonts: {}, icons: {}, colors: {} }, images, errors,
		tintCache: new Map(),
		maskCache: new Map(),
		disposed: false,
		createCanvas: options.createCanvas,
		dispose() {
			if (this.disposed) return;
			this.disposed = true; controller.abort();
			options.signal?.removeEventListener('abort', abort);
			for (const image of new Set(images.values())) image.close?.();
			images.clear(); dynamic.clear(); this.tintCache?.clear(); this.maskCache?.clear();
		},
		layoutText(text, font, options = {}) {
			return layoutBitmapText(String(text ?? '').replace(/\r\n?|\n/g, '[NEWLINE]'), font, { ...options, manifest: this.manifest });
		},
		measureText(text, font) { return this.layoutText(text, font).width; },
		async loadDynamic(url) {
			if (this.disposed || signal.aborted) throw abortError();
			let entry = dynamic.get(url);
			if (entry) { dynamic.delete(url); dynamic.set(url, entry); }
			else {
				entry = { controller: new AbortController(), image: null, pixels: 0, promise: null };
				const abortEntry = () => entry.controller.abort();
				signal.addEventListener('abort', abortEntry, { once: true });
				entry.promise = boundedLoad(s => loader(url, { signal: s }), entry.controller.signal, timeoutMs, true).then(image => {
					if (this.disposed || signal.aborted) { image.close?.(); throw abortError(); }
					if (entry.controller.signal.aborted) { image.close?.(); throw abortError(); }
					entry.image = image;
					entry.pixels = (image.naturalWidth || image.width || 0) * (image.naturalHeight || image.height || 0);
					// Dynamic sources have their own namespace, not texture aliases.
					images.set(`url:${url}`, image);
					trimDynamic();
					return image;
				}).catch(error => {
					if (dynamic.get(url) === entry) dynamic.delete(url);
					throw error;
				}).finally(() => signal.removeEventListener('abort', abortEntry));
				dynamic.set(url, entry); trimDynamic();
			}
			return entry.promise;
		}
	});
	for (const method of ['dispose', 'layoutText', 'measureText', 'loadDynamic']) assetSet[method] = assetSet[method].bind(assetSet);
	let base = options.baseUrl || (typeof document !== 'undefined' ? document.baseURI : undefined);
	const getJson = url => boundedLoad(async s => {
		if (!fetcher) throw new Error('Fetch is unavailable');
		const response = await fetcher(url, { signal: s });
		if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
		return response.json();
	}, signal, timeoutMs);
	try {
		let manifest;
		if (typeof input === 'string') { base = resolveUrl(input, base); manifest = await getJson(base); }
		else manifest = input;
		if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Invalid UI asset manifest');
		assetSet.manifest = { ...manifest, textures: { ...manifest.textures }, fonts: {}, icons: { ...manifest.icons }, colors: { ...manifest.colors } };
		for (const missing of manifest.missing || []) errors.push({ code: 'extraction-missing', key: missing.name, message: missing.reason, kind: missing.kind });
		await pool(Object.entries(manifest.fonts || {}), async ([key, entry]) => {
			try {
				const font = entry?.glyphs ? entry : await getJson(resolveUrl(typeof entry === 'string' ? entry : entry?.url, base));
				if (!font?.glyphs || !font.styles || !Number.isFinite(font.ascent) || !Number.isFinite(font.descent)) throw new Error('Invalid bitmap font metrics');
				assetSet.manifest.fonts[key] = font;
				for (const page of font.pages || []) if (!assetSet.manifest.textures[page.texture] && page.url) assetSet.manifest.textures[page.texture] = { url: page.url };
			} catch (error) { errors.push(failure('font-load', key, error)); }
		});
		await pool(Object.entries(assetSet.manifest.textures), async ([key, entry]) => {
			try {
				const url = resolveUrl(typeof entry === 'string' ? entry : entry?.url, base);
				const image = await boundedLoad(s => loader(url, { signal: s }), signal, timeoutMs, true);
				if (signal.aborted) { image.close?.(); throw abortError(); }
				images.set(key, image);
			} catch (error) { errors.push(failure('texture-load', key, error)); }
		});
	} catch (error) { errors.push(failure('manifest-load', typeof input === 'string' ? input : 'manifest', error)); }
	if (signal.aborted) assetSet.dispose();
	return assetSet;
}
