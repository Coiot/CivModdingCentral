import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { proxy } from '../node_modules/svelte/src/internal/client/proxy.js';
import { loadAssets, render, renderScene, cancelRender, PreviewRenderError, layoutBitmapText, parseMarkup, fontMetrics, glyphMetrics, fitImageRects, nineSliceRects, tintPixels } from '../src/lib/ui-preview-renderer/index.js';

const glyph = (ch, advance = 6) => ({ ch, u: 10, v: 20, width: 4, height: 7, a: 1, b: advance - 2, c: 1, originy: 7 });
const font = {
	ascent: 10, descent: 3, spacing: 2, ascentAdjustment: 2,
	pages: [{ name: '', texture: 'base.dds' }, { name: 'shadow', texture: 'shadow.dds' }],
	styles: { '': [''], Shadow: ['', 'shadow'] },
	glyphs: Object.fromEntries([32, 46, 65, 66, 91].map(ch => [ch, glyph(ch, ch === 32 ? 3 : ch === 46 ? 2 : 6)]))
};
const iconFont = { ...font, ascentAdjustment: -6, spacing: 0, pages: [{ name: '', texture: 'icon.dds' }], glyphs: { 1: glyph(1, 9) } };
const manifest = { fonts: { twcenmt18: font, icons: iconFont }, textures: {}, icons: { ICON_GOLD: { font: 'icons', ch: 1 } }, colors: { COLOR_RED: [1, 0, 0, 1] } };
const layout = (text, options = {}) => layoutBitmapText(text, 'TwCenMT18', { manifest, ...options });
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

function mockCanvas() {
	const calls = [];
	const canvas = { width: 100, height: 50 };
	const ctx = { canvas };
	for (const name of ['save', 'restore', 'setTransform', 'clearRect', 'fillRect', 'beginPath', 'rect', 'clip', 'drawImage']) ctx[name] = (...args) => calls.push([name, ...args]);
	canvas.getContext = () => ctx;
	return { canvas, ctx, calls };
}
function loaded() {
	return { manifest, images: new Map(['base.dds', 'shadow.dds', 'icon.dds', 'panel.dds'].map(key => [key, { width: 100, height: 100, key }])), errors: [], disposed: false };
}
function surfaceFactory() {
	const surfaces = [];
	const createCanvas = (width, height) => {
		const draws = [], surface = { width, height };
		const ctx = { clearRect() {}, drawImage(...args) { draws.push({ composite: this.globalCompositeOperation, alpha: this.globalAlpha, smooth: this.imageSmoothingEnabled, args }); } };
		surface.getContext = () => ctx; surfaces.push({ surface, draws }); return surface;
	};
	return { surfaces, createCanvas };
}
const scene = commands => ({ width: 100, height: 50, commands });
const imageCommand = { type: 'image', texture: 'panel.dds', x: 0, y: 0, width: 30, height: 20 };

test('GGXML metrics use raw height, adjusted ascent, padding, integer ABC advances and invisible space', () => {
	assert.deepEqual(fontMetrics(font), { ascent: 8, height: 13, leading: 15 });
	assert.deepEqual(glyphMetrics(font, 65), { codepoint: 65, advance: 6, source: { x: 8, y: 18, width: 8, height: 11 }, x: -1, y: -1, width: 8, height: 11 });
	assert.equal(glyphMetrics(font, 32).width, 0);
	assert.equal(glyphMetrics({ ...font, glyphs: { 65: { ...glyph(65), a: -1.2, b: 8, c: 0 } } }, 65).advance, 6);
	assert.equal(layout('').height, 8);
	assert.equal(layout('A\u{1f600}B').width, 15);
	assert.equal(layout('A\u{1f600}B').glyphs.length, 2);
});

test('markup restores nested colors, resets layer colors, escapes brackets and drops unknown tags', () => {
	const tokens = parseMarkup('A[COLOR:255:0:0:128]A[COLOR_RED]B[/COLOR]A[COLOR1:0:0:255:255]B[ENDCOLOR]A[[B[NOPE]A', { namedColors: manifest.colors });
	assert.equal(tokens.length, 9);
	assert.deepEqual(tokens[1].colors[0], [1, 0, 0, 128 / 255]);
	assert.deepEqual(tokens[2].colors[0], [1, 0, 0, 1]);
	assert.deepEqual(tokens[3].colors[0], [1, 0, 0, 128 / 255]);
	assert.deepEqual(tokens[4].colors[1], [0, 0, 1, 1]);
	assert.deepEqual(tokens[5].colors[0], [1, 1, 1, 1]);
	assert.equal(tokens[6].codepoint, 91);
});

test('stock parser only breaks on NEWLINE and discards an unterminated tag remainder', () => {
	assert.deepEqual(parseMarkup('A[broken B').map(t => t.codepoint), [65]);
	assert.equal(parseMarkup('A\nB')[1].codepoint, 10);
	assert.equal(layout('A\nB').lines.length, 1);
	const result = layout('A[NEWLINE]B[NEWLINE]');
	assert.equal(result.lines.length, 3); assert.equal(result.height, 38);
	assert.equal(layout('[NEWLINE]', { parseMarkup: false }).lines.length, 1);
});

test('ENDCOLOR preserves the native color stack and COLOR3 changes the reset color only', () => {
	const tokens = parseMarkup('[COLOR:255:0:0:255][COLOR:0:255:0:255][ENDCOLOR]A[/COLOR]B[COLOR3:0:0:255:255][ENDCOLOR]A[/COLOR]B');
	assert.deepEqual(tokens.map(t => t.colors[0]), [[1, 1, 1, 1], [1, 0, 0, 1], [0, 0, 1, 1], [1, 1, 1, 1]]);
});

test('word wrap spans markup, drops wrapped spaces, and splits long words', () => {
	const result = layout('AA [COLOR_RED]BB', { wrapWidth: 25 });
	assert.deepEqual(result.lines.map(l => l.width), [15, 12]);
	assert.deepEqual(layout('AAAA', { wrapWidth: 13 }).lines.map(l => l.width), [12, 12]);
	assert.deepEqual(layout('AA   BB', { wrapWidth: 13 }).lines.map(l => l.width), [12, 12]);
	assert.equal(layout('A', { wrapWidth: 1 }).lines.length, 1);
});

test('truncation disables wrapping and reserves three bitmap dots, even for a tiny limit', () => {
	const result = layout('AAAA', { truncateWidth: 20, wrapWidth: 5 });
	assert.equal(result.truncated, true); assert.equal(result.width, 18);
	assert.deepEqual(result.glyphs.map(g => g.codepoint), [65, 65, 46, 46, 46]);
	assert.equal(layout('AAAA', { truncateWidth: 1 }).width, 6);
	assert.equal(layout('AA', { truncateWidth: 12 }).truncated, false);
});

test('effects render before base and icon glyphs use their font, text ascent and white tint', () => {
	const result = layout('A[COLOR_RED][ICON_GOLD]B', { fontStyle: 'Shadow' });
	assert.deepEqual(result.glyphs.map(g => g.texture), ['shadow.dds', 'shadow.dds', 'base.dds', 'base.dds', 'icon.dds']);
	assert.equal(result.width, 21);
	assert.equal(result.glyphs.at(-1).x, 7);
	assert.equal(result.glyphs.at(-1).y, 17);
	assert.deepEqual(result.glyphs.at(-1).tint, [1, 1, 1, 1]);
	assert.equal(layout('[ICON_UNKNOWN]').errors[0].code, 'missing-icon');
	assert.equal(layoutBitmapText('A', 'missing', { manifest }).errors[0].code, 'missing-font');
});

test('text alignment, explicit leading, unknown style fallback and measurement do not require DOM', () => {
	assert.equal(layout('A', { width: 20, align: 'right' }).glyphs[0].x, 13);
	assert.equal(layout('A[NEWLINE]B', { lineHeight: 20 }).height, 28);
	assert.equal(layout('A', { fontStyle: 'missing' }).glyphs[0].texture, 'base.dds');
});

test('nine-slice clamps opposing borders for tiny destinations and preserves nonzero source offsets', () => {
	const pieces = nineSliceRects({ x: 10, y: 20, width: 30, height: 30 }, { x: 0, y: 0, width: 10, height: 12 }, { left: 8, right: 8, top: 8, bottom: 8 });
	assert.equal(pieces.length, 4);
	assert.deepEqual(pieces[0].source, { x: 10, y: 20, width: 8, height: 8 });
	assert.deepEqual(pieces[0].rect, { x: 0, y: 0, width: 5, height: 6 });
	assert.equal(pieces.reduce((area, p) => area + p.rect.width * p.rect.height, 0), 120);
	assert.equal(nineSliceRects({ x: 0, y: 0, width: 0, height: 2 }, { x: 0, y: 0, width: 2, height: 2 }).length, 0);
});

test('strategic masks mix player colors while full-color images keep their own palette', () => {
	const mask = new Uint8ClampedArray([255, 0, 0, 192, 0, 255, 0, 255, 128, 127, 0, 154, 0, 0, 0, 0]);
	const colors = ['#0000ff', '#ffffff'];
	assert.deepEqual([...tintPixels(mask, undefined, colors)], [0, 0, 255, 192, 255, 255, 255, 255, 127, 127, 255, 154, 0, 0, 0, 0]);
	assert.deepEqual([...mask.slice(0, 4)], [255, 0, 0, 192]);
	const art = new Uint8ClampedArray([255, 0, 0, 255, 35, 114, 170, 204]);
	assert.deepEqual(tintPixels(art, undefined, colors), art);
});

test('RGB tint preserves image coverage and leaves alpha modulation to the draw', () => {
	const pixels = new Uint8ClampedArray([200, 100, 50, 128, 30, 60, 90, 0]);
	assert.deepEqual([...tintPixels(pixels, [0.5, 0.25, 1, 0.4])], [100, 25, 50, 128, 15, 15, 90, 0]);
	assert.equal(pixels[0], 200);
});

test('cover crops wide and tall sources centrally within their explicit atlas rectangles', () => {
	const target = { x: 5, y: 7, width: 100, height: 100 };
	const wide = Object.freeze({ x: 20, y: 30, width: 400, height: 200 });
	assert.deepEqual(fitImageRects(wide, target, 'cover'), { source: { x: 120, y: 30, width: 200, height: 200 }, rect: target });
	assert.deepEqual(fitImageRects({ x: 20, y: 30, width: 200, height: 400 }, target, 'cover'), { source: { x: 20, y: 130, width: 200, height: 200 }, rect: target });
});

test('contain centers the full source without painting letterbox space and default remains stretch', () => {
	const source = { x: 20, y: 30, width: 400, height: 200 };
	const target = Object.freeze({ x: 5, y: 7, width: 100, height: 100 });
	assert.deepEqual(fitImageRects(source, target, 'contain'), { source, rect: { x: 5, y: 32, width: 100, height: 50 } });
	assert.deepEqual(fitImageRects({ x: 0, y: 0, width: 200, height: 400 }, target, 'contain').rect, { x: 30, y: 7, width: 50, height: 100 });
	assert.deepEqual(fitImageRects(source, target), { source, rect: target });
	assert.deepEqual(fitImageRects(source, target, 'unknown'), { source, rect: target });
	assert.equal(fitImageRects(source, { ...target, width: 0 }, 'cover'), null);
	assert.equal(fitImageRects({ ...source, height: NaN }, target, 'contain'), null);
	assert.deepEqual(fitImageRects(target, target, 'cover'), { source: target, rect: target });
});

test('static images use native dimensions for fit while explicit source crops take precedence', () => {
	const assets = loaded(); assets.images.set('panel.dds', { width: 400, height: 200 });
	for (const [fit, expected] of [
		['cover', [100, 0, 200, 200, 0, 0, 100, 100]],
		['contain', [0, 0, 400, 200, 0, 25, 100, 50]],
		[undefined, [0, 0, 400, 200, 0, 0, 100, 100]]
	]) {
		const { ctx, calls } = mockCanvas();
		assert.deepEqual(render(ctx, scene([{ ...imageCommand, width: 100, height: 100, fit }]), assets).errors, []);
		assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), expected);
	}
	const { ctx, calls } = mockCanvas();
	render(ctx, scene([{ ...imageCommand, width: 100, height: 100, fit: 'cover', sourceRect: { x: 50, y: 60, width: 40, height: 20 } }]), assets);
	assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), [60, 60, 20, 20, 0, 0, 100, 100]);
});

test('uploaded images use decoded natural aspect ratio for cover and contain', async () => {
	const assets = loaded(); assets.loadDynamic = async () => ({ width: 10, height: 10, naturalWidth: 200, naturalHeight: 400 });
	for (const [fit, expected] of [['cover', [0, 100, 200, 200, 0, 0, 100, 100]], ['contain', [0, 0, 200, 400, 25, 0, 50, 100]]]) {
		const { canvas, calls } = mockCanvas();
		await renderScene(canvas, scene([{ ...imageCommand, url: 'uploaded.png', width: 100, height: 100, fit }]), assets);
		assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), expected);
	}
});

test('fit crops image and alpha mask together without breaking composite cache reuse', () => {
	const { ctx, calls } = mockCanvas(), assets = loaded(), { surfaces, createCanvas } = surfaceFactory();
	assets.createCanvas = createCanvas; assets.images.set('mask.dds', { width: 10, height: 10 });
	const command = { ...imageCommand, width: 100, height: 100, maskTexture: 'mask.dds', sourceRect: { x: 10, y: 20, width: 40, height: 20 } };
	render(ctx, scene([{ ...command, fit: 'cover' }]), assets);
	assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), [10, 0, 20, 20, 0, 0, 100, 100]);
	render(ctx, scene([{ ...command, fit: 'contain' }]), assets);
	assert.equal(surfaces.length, 1);
	assert.deepEqual(calls.filter(c => c[0] === 'drawImage').at(-1).slice(2), [0, 0, 40, 20, 0, 25, 100, 50]);
});

test('Canvas render resolves case-insensitive texture basenames, source cropping, DPR and balanced nested clips', () => {
	const { ctx, calls, canvas } = mockCanvas(); canvas.width = 200; canvas.height = 100;
	const result = render(ctx, scene([
		{ type: 'pushClip', rect: { x: 0, y: 0, width: 40, height: 40 } },
		{ ...imageCommand, texture: 'UI/Panel.dds', sourceRect: { x: 2, y: 3, width: 4, height: 5 }, clip: { x: 1, y: 1, width: 10, height: 10 }, opacity: 0.5 },
		{ type: 'popClip' }
	]), loaded());
	assert.deepEqual(result.errors, []);
	assert.ok(calls.some(c => c[0] === 'setTransform' && c[1] === 2 && c[4] === 2));
	assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), [2, 3, 4, 5, 0, 0, 30, 20]);
	assert.equal(calls.filter(c => c[0] === 'save').length, calls.filter(c => c[0] === 'restore').length);
});

test('preflight failures preserve the previous canvas and never substitute browser fonts', async () => {
	const { canvas, ctx, calls } = mockCanvas();
	const assets = loaded();
	assert.equal(render(ctx, scene([{ ...imageCommand, texture: 'missing' }]), assets).errors[0].code, 'missing-texture');
	assert.equal(calls.length, 0);
	await assert.rejects(renderScene(canvas, scene([{ type: 'text', font: 'missing', text: 'A', x: 0, y: 0 }]), assets), PreviewRenderError);
	assert.equal(calls.length, 0);
	assert.equal(render(ctx, scene([{ type: 'popClip' }]), assets).errors[0].code, 'invalid-clip');
});

test('scene adapter accepts textarea newlines while the parser retains stock semantics', () => {
	const { ctx, calls } = mockCanvas();
	const result = render(ctx, scene([{ type: 'text', text: 'A\nB', font: 'TwCenMT18', x: 0, y: 0, width: 40, height: 40 }]), loaded());
	assert.deepEqual(result.errors, []);
	assert.deepEqual(calls.filter(c => c[0] === 'drawImage').map(c => c[7]), [-1, 14]);
});

test('stale dynamic-image renders cannot overwrite a newer request; cancellation prevents painting', async () => {
	const { canvas, calls } = mockCanvas(), pending = deferred(), assets = loaded();
	assets.loadDynamic = () => pending.promise;
	const first = renderScene(canvas, scene([imageCommand]), assets, { 'panel.dds': 'slow.png' });
	const second = await renderScene(canvas, scene([{ type: 'rect', x: 0, y: 0, width: 10, height: 10, color: '#fff' }]), assets, {}, { dpr: 2 });
	assert.equal(second.stale, false); assert.equal(canvas.width, 200);
	pending.resolve({ width: 2, height: 2 });
	assert.equal((await first).stale, true);
	assert.equal(calls.filter(c => c[0] === 'drawImage').length, 0);
	const next = renderScene(canvas, scene([imageCommand]), assets); cancelRender(canvas);
	assert.equal((await next).stale, true);
});

test('dynamic override failures reject without silently falling back to stock', async () => {
	const { canvas, calls } = mockCanvas(), assets = loaded();
	assets.loadDynamic = async () => { throw new Error('bad URL'); };
	await assert.rejects(renderScene(canvas, scene([imageCommand]), assets, { 'panel.dds': 'bad.png' }), /bad URL/);
	assert.equal(calls.length, 0);
});

test('asset loading hydrates extracted font JSON, resolves relative URLs and exposes partial failures', async () => {
	const fetches = [], loads = [];
	const assets = await loadAssets('https://example.test/ui/manifest.json', {
		fetch: async url => { fetches.push(url); return { ok: true, json: async () => url.endsWith('manifest.json') ? { textures: { good: { url: 'good.png' }, bad: { url: 'bad.png' } }, fonts: { TwCenMT18: { url: 'font.json' } } } : font }; },
		loadImage: async url => { loads.push(url); if (url.endsWith('bad.png')) throw new Error('broken image'); return { width: 100, height: 100 }; }
	});
	assert.deepEqual(fetches, ['https://example.test/ui/manifest.json', 'https://example.test/ui/font.json']);
	assert.ok(loads.includes('https://example.test/ui/good.png'));
	assert.equal(assets.measureText('AB', 'TwCenMT18'), 12);
	assert.equal(assets.layoutText('A\nB', 'TwCenMT18').height, 23);
	assert.equal(assets.measureText('A\nB', 'TwCenMT18'), 6);
	assert.equal(assets.layoutText('AB', 'TwCenMT18', { wrapWidth: 7 }).lines.length, 2);
	assert.equal(assets.errors[0].code, 'texture-load'); assert.equal(assets.images.size, 1);
	assets.dispose(); assert.equal(assets.images.size, 0); assert.equal(assets.disposed, true);
});

test('asset load timeout, HTTP failures, abortion and disposal of late resources are bounded', async () => {
	const failed = await loadAssets('bad.json', { fetch: async () => ({ ok: false, status: 404 }) });
	assert.equal(failed.errors[0].code, 'manifest-load'); failed.dispose();
	const late = deferred(); let closed = 0;
	const timed = await loadAssets({ textures: { a: { url: 'a.png' } } }, { timeoutMs: 5, loadImage: () => late.promise });
	assert.match(timed.errors[0].message, /timed out/);
	late.resolve({ close() { closed++; } }); await new Promise(resolve => setImmediate(resolve));
	assert.equal(closed, 1); timed.dispose();
	const controller = new AbortController(); controller.abort();
	const aborted = await loadAssets('anything', { signal: controller.signal, fetch: () => { throw new Error('must not run'); } });
	assert.equal(aborted.disposed, true); assert.match(aborted.errors[0].message, /aborted/);
});

test('dynamic cache deduplicates requests, retries failures and releases resources once', async () => {
	let count = 0, closed = 0;
	const assets = await loadAssets({}, { loadImage: async () => { count++; if (count === 1) throw new Error('transient'); return { close() { closed++; } }; } });
	await assert.rejects(assets.loadDynamic('a.png'), /transient/);
	await Promise.all([assets.loadDynamic('a.png'), assets.loadDynamic('a.png')]);
	assert.equal(count, 2); assets.dispose(); assets.dispose(); assert.equal(closed, 1);
	await assert.rejects(assets.loadDynamic('a.png'), /aborted/);
});

test('asset handles remain opaque to Svelte state and callbacks work without a receiver', async () => {
	const assets = await loadAssets({ fonts: { TwCenMT18: font } });
	const child = proxy(assets), parent = proxy(assets);
	assert.equal(child, assets); assert.equal(parent, assets); assert.equal(proxy(assets.images), assets.images);
	const { measureText, layoutText, dispose, loadDynamic } = assets;
	assert.equal(measureText('AB', 'TwCenMT18'), 12);
	assert.equal(layoutText('A\nB', 'TwCenMT18').height, 23);
	dispose(); assert.equal(child.disposed, true); assert.equal(parent.disposed, true);
	await assert.rejects(loadDynamic('a.png'), /aborted/);
});

test('dynamic upload cache is LRU bounded and evicts tint references without closing borrowed images', async () => {
	let loads = 0, closes = 0;
	const assets = await loadAssets({}, { maxDynamicImages: 2, loadImage: async url => ({ width: 10, height: 10, url, id: ++loads, close() { closes++; } }) });
	const a = await assets.loadDynamic('a');
	await assets.loadDynamic('b');
	assert.equal(await assets.loadDynamic('a'), a);
	await assets.loadDynamic('c');
	assert.equal(assets.images.size, 2); assert.equal(assets.images.has('url:b'), false);
	assets.tintCache.set({ image: a, key: 'color' }, { width: 10, height: 10 });
	await assets.loadDynamic('d');
	assert.equal(assets.images.has('url:a'), false); assert.equal(assets.tintCache.size, 0);
	assert.equal(closes, 0, 'an awaiting render can still use the evicted image');
	for (let i = 0; i < 100; i++) await assets.loadDynamic(`upload:${i}`);
	assert.equal(assets.images.size, 2);
	assets.dispose(); assert.equal(closes, 2);
});

test('a large backdrop cannot cancel a pending image on another preview card', async () => {
	const pending = deferred();
	const assets = await loadAssets({}, {
		maxDynamicPixels: 150,
		loadImage: url => url === 'slow' ? pending.promise : Promise.resolve({ width: 10, height: 10 }),
	});
	const slow = assets.loadDynamic('slow');
	await assets.loadDynamic('backdrop');
	await assets.loadDynamic('atlas');
	assert.equal(assets.images.size, 1);
	const icon = { width: 2, height: 2 };
	pending.resolve(icon);
	assert.equal(await slow, icon);
	assert.equal(assets.images.size, 2);
	assets.dispose();
});

test('dynamic cache also limits decoded pixels and aborts evicted pending loads', async () => {
	const pixelBound = await loadAssets({}, { maxDynamicPixels: 150, loadImage: async () => ({ width: 10, height: 10 }) });
	await pixelBound.loadDynamic('a'); await pixelBound.loadDynamic('b');
	assert.equal(pixelBound.images.size, 1); pixelBound.dispose();
	const a = deferred(); let closed = 0;
	const assets = await loadAssets({}, { maxDynamicImages: 1, loadImage: url => url === 'a' ? a.promise : Promise.resolve({ width: 1, height: 1 }) });
	const pending = assets.loadDynamic('a');
	const rejected = assert.rejects(pending, /aborted/);
	await assets.loadDynamic('b'); await rejected;
	a.resolve({ width: 1, height: 1, close() { closed++; } });
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(closed, 1); assert.equal(assets.images.size, 1); assets.dispose();
});

test('structured dynamic URLs load and invalid records fail before changing the canvas', async () => {
	const { canvas, calls } = mockCanvas(), assets = loaded();
	const urls = []; assets.loadDynamic = async url => { urls.push(url); return { width: 10, height: 10 }; };
	await renderScene(canvas, scene([imageCommand]), assets, new Map([['panel.dds', { url: 'new.png' }]]));
	assert.deepEqual(urls, ['new.png']);
	const previousCalls = calls.length;
	await assert.rejects(renderScene(canvas, scene([imageCommand]), assets, { 'panel.dds': {} }), /Invalid dynamic image/);
	assert.equal(calls.length, previousCalls);
});

test('required assets fail by current scene state and a subsequent valid scene redraws normally', async () => {
	const { canvas, calls } = mockCanvas(), assets = loaded();
	assets.errors.push({ code: 'texture-load', key: 'unused-state.dds', message: 'not installed' });
	await renderScene(canvas, scene([imageCommand]), assets);
	const previousCalls = calls.length;
	await assert.rejects(renderScene(canvas, scene([{ ...imageCommand, texture: 'unused-state.dds' }]), assets), /Missing texture/);
	assert.equal(calls.length, previousCalls);
	await renderScene(canvas, scene([imageCommand]), assets);
	assert.equal(calls.filter(c => c[0] === 'clearRect').length, 2);
});

test('asset disposal during a dynamic load prevents a late canvas draw', async () => {
	const { canvas, calls } = mockCanvas(), pending = deferred(); let closed = 0;
	const assets = await loadAssets({}, { loadImage: () => pending.promise });
	const draw = renderScene(canvas, scene([imageCommand]), assets, { 'panel.dds': 'pending.png' });
	const rejected = assert.rejects(draw, /disposed/);
	await Promise.resolve(); assets.dispose(); await rejected;
	pending.resolve({ width: 1, height: 1, close() { closed++; } });
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(calls.length, 0); assert.equal(closed, 1);
});

test('alpha masks crop independently and use destination-in before final tint alpha and opacity', () => {
	const { ctx, calls } = mockCanvas(), assets = loaded(), { surfaces, createCanvas } = surfaceFactory();
	assets.createCanvas = createCanvas; assets.images.set('mask.dds', { width: 100, height: 50 });
	const command = { ...imageCommand, sourceRect: { x: 2, y: 3, width: 20, height: 10 }, maskTexture: 'Mask.dds', maskSourceRect: { x: 40, y: 5, width: 10, height: 20 }, maskMode: 'alpha', opacity: 0.5, tint: [1, 1, 1, 0.5] };
	assert.deepEqual(render(ctx, scene([command]), assets).errors, []);
	const { surface, draws } = surfaces[0];
	assert.equal(surface.width, 20); assert.equal(surface.height, 10);
	assert.equal(draws[0].composite, 'source-over'); assert.equal(draws[1].composite, 'destination-in');
	assert.equal(draws[1].alpha, 1);
	assert.deepEqual(draws[0].args.slice(1), [2, 3, 20, 10, 0, 0, 20, 10]);
	assert.deepEqual(draws[1].args.slice(1), [40, 5, 10, 20, 0, 0, 20, 10]);
	assert.equal(ctx.globalAlpha, 0.25);
	assert.equal(calls.find(c => c[0] === 'drawImage')[1], surface);
	assert.deepEqual(calls.find(c => c[0] === 'drawImage').slice(2), [0, 0, 20, 10, 0, 0, 30, 20]);
});

test('mask cache reuses compositions across destination sizes and is bounded by count and pixels', () => {
	const { ctx } = mockCanvas(), assets = loaded(), { surfaces, createCanvas } = surfaceFactory();
	assets.createCanvas = createCanvas; assets.images.set('mask.dds', { width: 100, height: 100 });
	const command = { ...imageCommand, maskTexture: 'mask.dds' };
	render(ctx, scene([command]), assets); render(ctx, scene([{ ...command, width: 60, height: 40 }]), assets);
	assert.equal(surfaces.length, 1);
	for (let i = 0; i < 40; i++) render(ctx, scene([{ ...command, maskSourceRect: { x: i, y: 0, width: 10, height: 10 } }]), assets);
	assert.equal(assets.maskCache.size, 32);
	for (let i = 0; i < 2; i++) render(ctx, scene([{ ...command, sourceRect: { x: i, y: 0, width: 4096, height: 2048 } }]), assets);
	assert.equal(assets.maskCache.size, 1);
});

test('missing, invalid and unsupported masks reject without modifying the destination canvas', async () => {
	const { canvas, calls } = mockCanvas(), assets = loaded();
	await assert.rejects(renderScene(canvas, scene([{ ...imageCommand, maskTexture: 'absent.dds' }]), assets), /Missing mask texture/);
	assets.images.set('mask.dds', { width: 10, height: 10 });
	await assert.rejects(renderScene(canvas, scene([{ ...imageCommand, maskTexture: 'mask.dds', maskMode: 'luminance' }]), assets), /alpha masks/);
	await assert.rejects(renderScene(canvas, scene([{ ...imageCommand, maskTexture: 'mask.dds', maskSourceRect: { x: 0, y: 0, width: 0, height: 10 } }]), assets), /Mask source rectangle/);
	assert.equal(calls.length, 0);
});

test('dynamic masks share loading, eviction and disposal lifecycle with uploaded images', async () => {
	const { canvas } = mockCanvas(), { createCanvas } = surfaceFactory();
	const assets = await loadAssets({}, { maxDynamicImages: 1, createCanvas, loadImage: async () => ({ width: 10, height: 10 }) });
	assets.images.set('panel.dds', { width: 100, height: 100 });
	const command = { ...imageCommand, maskTexture: 'mask.dds' };
	await renderScene(canvas, scene([command]), assets, { 'mask.dds': { url: 'mask-a.png' } });
	assert.equal(assets.maskCache.size, 1);
	await assets.loadDynamic('mask-b.png'); assert.equal(assets.maskCache.size, 0);
	await renderScene(canvas, scene([command]), assets, { 'mask.dds': 'mask-b.png' });
	assert.equal(assets.maskCache.size, 1); assets.dispose(); assert.equal(assets.maskCache.size, 0);
});

test('a slow dynamic mask cannot repaint a newer scene', async () => {
	const { canvas, calls } = mockCanvas(), assets = loaded(), pending = deferred();
	assets.loadDynamic = () => pending.promise;
	const first = renderScene(canvas, scene([{ ...imageCommand, maskTexture: 'mask.dds' }]), assets, { 'mask.dds': 'slow.png' });
	await renderScene(canvas, scene([imageCommand]), assets);
	const count = calls.length; pending.resolve({ width: 10, height: 10 });
	assert.equal((await first).stale, true); assert.equal(calls.length, count);
});

test('extracted metrics are accepted without browser-font APIs', async () => {
	let actual;
	try { actual = JSON.parse(await readFile(new URL('../static/ui-preview/fonts/twcenmt18.json', import.meta.url), 'utf8')); }
	catch (error) { if (error.code === 'ENOENT') return; throw error; }
	const result = layoutBitmapText('AB[NEWLINE]C', actual);
	assert.equal(result.width, actual.glyphs[65].advance + actual.glyphs[66].advance);
	assert.equal(result.height, actual.effectiveAscent + actual.leading);
	assert.equal(result.glyphs[0].texture, actual.pages[0].texture);
});

test('live preview can skip unknown icons without suppressing missing fonts or textures', async () => {
	const { canvas, calls } = mockCanvas();
	const assets = loaded();
	const text = { type: 'text', font: 'TwCenMT18', text: 'A[ICON_BAD]B', x: 0, y: 0, width: 80, height: 20 };
	await assert.rejects(renderScene(canvas, scene([text]), assets), /ICON_BAD/);
	const options = { allowMissingIcons: true };
	await renderScene(canvas, scene([text]), assets, {}, options);
	assert.ok(calls.some(([name]) => name === 'drawImage'));
	await assert.rejects(renderScene(canvas, scene([text, { ...imageCommand, texture: 'missing.dds' }]), assets, {}, options), /Missing texture/);
	await assert.rejects(renderScene(canvas, scene([{ ...text, font: 'missing' }]), assets, {}, options), /missing-font/);
});
