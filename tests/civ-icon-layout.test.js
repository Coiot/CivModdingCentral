import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import presets from "../src/lib/ui-preview/civilizationPresetData.js";
import {
	centerAt, fitEmblem, fitDiameter, guard, guideBox, inspectEmblem, losesDetails, percent, position, rounded, scaleAroundCenter, restoreStockFit,
} from "../src/lib/utils/civIconLayout.js";

function mask(width, height, visible) {
	const data = new Uint8ClampedArray(width * height * 4);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (visible(x, y)) data[(y * width + x) * 4 + 3] = 255;
		}
	}
	return { width, height, data };
}

test("rejects empty masks and flags solid backgrounds and isolated outer pixels", () => {
	assert.throws(() => inspectEmblem(mask(8, 8, () => false)), /transparent/);
	const opaque = inspectEmblem(mask(8, 8, () => true));
	assert.equal(opaque.opaque, true);
	assert.equal(opaque.isolated, false);
	const marked = inspectEmblem(mask(16, 16, (x, y) => (x > 5 && y > 5) || (x === 0 && y === 0)));
	assert.equal(marked.opaque, false);
	assert.equal(marked.isolated, true);
});

test("auto fit retains subpercent precision with a whole percent display", () => {
	const circle = inspectEmblem(mask(416, 416, (x, y) => Math.hypot(x-207.5, y-207.5) < 208));
	const fit = fitEmblem(circle);
	assert.ok(fit.iconScale < 142 / 416 && fit.iconScale > .34);
	assert.equal(percent(fit.iconScale), 34);
	assert.equal(percent(0.841346153846), 84);
	assert.equal(rounded(12.3456), 12.35);
	const box = guideBox(circle, fit);
	assert.equal(box.clipped, false);
	assert.deepEqual(box.margins, [15, 15, 15, 15]);
});

test("fit keeps angular alphas inside the safety guide and distinguishes a narrow gap from clipping", () => {
	const square = inspectEmblem(mask(200, 200, () => true));
	const fit = fitEmblem(square);
	assert.equal(guideBox(square, fit).clipped, false);
	assert.equal(guideBox(square, { ...fit, iconScale: 142 / 200 }).clipped, true);
	const moved = guideBox(square, { ...fit, iconOffsetX: 4 });
	assert.equal(moved.clipped, false);
	assert.equal(moved.outsideGuide, true);
	assert.equal(guideBox(square, fit).outsideGuide, false);
});

test("every stock alpha fits the circular guide with a full margin at diagonal tips", async () => {
	for (const {civName, alphaIconUrl} of Object.values(presets)) {
		const png = PNG.sync.read(await readFile(new URL("../static" + alphaIconUrl, import.meta.url)));
		const bounds = inspectEmblem(png);
		const fit = fitEmblem(bounds);
		const box = guideBox(bounds, fit);
		assert.ok(bounds.stock, civName);
		assert.equal(box.outsideGuide, false, civName);
		assert.ok(box.gap >= guard - 1e-6, civName);
		// Independently check every occupied pixel corner against the drawn circle.
		let furthest = 0;
		for (let i = 0; i < png.width * png.height; i++) {
			if (png.data[i * 4 + 3] < 8) continue;
			const x = (i % png.width - png.width / 2) * fit.iconScale + fit.iconOffsetX;
			const y = (Math.floor(i / png.width) - png.height / 2) * fit.iconScale + fit.iconOffsetY;
			for (const dx of [0, fit.iconScale]) for (const dy of [0, fit.iconScale]) {
				furthest = Math.max(furthest, Math.hypot(x + dx, y + dy));
			}
		}
		assert.ok(furthest <= fitDiameter / 2 + 1e-6, civName + " radius " + furthest);
		const [scale, x, y] = bounds.stock;
		const factor = fit.iconScale / scale;
		assert.ok(factor <= 1 && (factor === 1 || Math.abs(furthest - fitDiameter/2) < 1e-6), civName);
		assert.ok(Math.abs(fit.iconOffsetX - x * factor) < 1e-6, civName);
		assert.ok(Math.abs(fit.iconOffsetY - y * factor) < 1e-6, civName);
	}
});

test("America matches the stock painted shield, including its offset below center", async () => {
	const {alphaIconUrl} = presets.CIVILIZATION_AMERICA;
	const png = PNG.sync.read(await readFile(new URL("../static" + alphaIconUrl, import.meta.url)));
	const b = inspectEmblem(png);
	const box = guideBox(b, fitEmblem(b));
	assert.equal(Math.round(box.w), 107);
	assert.equal(Math.round(box.h), 122);
	assert.ok(Math.abs(box.x) < 1);
	assert.ok(box.y > 4 && box.y < 5);
	// RGB changes and renames do not change the mask. A different alpha is custom.
	png.data[0] ^= 1;
	assert.deepEqual(inspectEmblem(png).stock, b.stock);
	png.data[3] = 255;
	assert.equal(inspectEmblem(png).stock, undefined);
});

test("only the exact former automatic placement is corrected in saved projects", async () => {
	const {alphaIconUrl} = presets.CIVILIZATION_AMERICA;
	const png = PNG.sync.read(await readFile(new URL("../static" + alphaIconUrl, import.meta.url)));
	const bounds = inspectEmblem(png);
	const oldScale = 142 / 81;
	const oldFit = {iconScale:oldScale, ...centerAt(bounds, oldScale)};
	const corrected = fitEmblem(bounds);
	const recolor = {...oldFit, primaryColor:"#112233"};
	const manuallyPlaced = {...oldFit, iconOffsetY:oldFit.iconOffsetY + .01};
	const project = {...recolor, history:[oldFit, recolor, manuallyPlaced], index:1, reference:oldFit};
	const result = restoreStockFit(bounds, project);
	assert.deepEqual(result.history, [corrected, {...corrected, primaryColor:"#112233"}, manuallyPlaced]);
	assert.equal(result.iconScale, 1.5);
	assert.equal(result.primaryColor, recolor.primaryColor);
	assert.deepEqual(result.reference, corrected);
	assert.equal(restoreStockFit(bounds, result), result);
	const custom = restoreStockFit(bounds, {...project, ...manuallyPlaced, index:2, reference:manuallyPlaced});
	assert.equal(custom.iconOffsetY, manuallyPlaced.iconOffsetY);
	assert.equal(custom.iconScale, oldScale);
	assert.deepEqual(custom.reference, manuallyPlaced);
	assert.equal(restoreStockFit({...bounds, stock:undefined}, project), project);
});

test("snap, edge alignment and scale preserve the visual center of a padded emblem", () => {
	const b = inspectEmblem(mask(300, 240, (x, y) => x < 40 && y >= 220));
	const center = centerAt(b, 1);
	assert.deepEqual(center, { iconOffsetX: 130, iconOffsetY: -110 });
	const snapped = position(b, 1, 132, -111, true);
	assert.equal(snapped.iconOffsetX, 130);
	assert.equal(snapped.iconOffsetY, -110);
	assert.equal(position(b, 1, 133, -110, true).iconOffsetX, 133);
	const shifted = position(b, 1, 181, -171);
	assert.deepEqual(guideBox(b, shifted).margins, [117, 15, 15, 137]);
	const scaled = scaleAroundCenter(b, snapped, 1.5);
	assert.equal(guideBox(b, scaled).x, 0);
	assert.equal(guideBox(b, scaled).y, 0);
});

test("small-size check detects separated details that merge", () => {
	const separate = mask(32, 32, (x, y) => x > 3 && x < 28 && y > 6 && y < 27 && x !== 16);
	const joined = mask(8, 8, (x, y) => x > 0 && x < 7 && y > 1 && y < 7);
	assert.equal(losesDetails(separate, joined), true);
	assert.equal(losesDetails(separate, separate), false);
});
