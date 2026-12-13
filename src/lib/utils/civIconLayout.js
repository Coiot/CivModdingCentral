import { INNER_DIAMETER } from "../civIconRenderer.js";
import placements from "../data/civAlphaPlacements.js";
import { civAlphaKey } from "./civAlphaKey.js";

export const guard = 15;
export const fitDiameter = INNER_DIAMETER - guard * 2;
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const percent = scale => Math.round(scale * 100);
export const rounded = value => Math.round(value * 100) / 100;

// Keep the extremes of each occupied row for exact circular clipping checks
// without reading the source canvas again while dragging.
export function inspectEmblem({ data, width, height }) {
	const rows = [];
	let left = width, right = -1, opaque = true, isolated = false;
	for (let y = 0; y < height; y++) {
		let start = width, end = -1;
		for (let x = 0; x < width; x++) {
			const alpha = data[(y * width + x) * 4 + 3];
			if (alpha < 255) opaque = false;
			if (alpha < 8) continue;
			start = Math.min(start, x);
			end = x;
		}
		if (end < 0) continue;
		left = Math.min(left,start);
		right = Math.max(right,end);
		rows.push({ y, start, end });
	}
	if (!rows.length) throw new Error("This PNG is completely transparent. Choose a visible symbol.");
	const top = rows[0].y, bottom = rows.at(-1).y;
	for (const { y, start, end } of rows) {
		for (const x of [start,end]) {
			if (x !== left && x !== right && y !== top && y !== bottom) continue;
			let neighbors = 0;
			for (let j = Math.max(0,y-2); j <= Math.min(height-1,y+2); j++) {
				for (let i = Math.max(0,x-2); i <= Math.min(width-1,x+2); i++) {
					if (data[(j*width+i)*4+3] >= 8) neighbors++;
				}
			}
			if (neighbors === 1) isolated = true;
		}
	}
	return {
		width: right-left+1, height: bottom-top+1, rows, opaque, isolated,
		x: (left+right+1-width)/2, y: (top+bottom+1-height)/2,
		sourceWidth: width, sourceHeight: height,
		stock: width === 128 && height === 128 ? placements[civAlphaKey({data, width, height})] : undefined,
	};
}

export function centerAt(bounds, scale) {
	return { iconOffsetX: -bounds.x * scale, iconOffsetY: -bounds.y * scale };
}

// A rectangular bounding box can fit both axes and still have clipped corners.
// Measure the furthest occupied pixel edge relative to the disk center.
function outerRadius(b, scale, offsetX, offsetY) {
	const cx = b.sourceWidth / 2, cy = b.sourceHeight / 2;
	let squared = 0;
	for (const {start, end, y} of b.rows) {
		const dy = Math.abs((y + .5 - cy) * scale + offsetY) + scale / 2;
		const dx = Math.max(Math.abs((start - cx) * scale + offsetX),
			Math.abs((end + 1 - cx) * scale + offsetX));
		squared = Math.max(squared, dx * dx + dy * dy);
	}
	return Math.sqrt(squared);
}

export function fitEmblem(bounds) {
	// Stock alphas have deliberate optical offsets. Scale their measured
	// placement about the disk center only if a tip would cross the guide.
	const [scale, x, y] = bounds.stock ?? [1, -bounds.x, -bounds.y];
	const limit = (fitDiameter / 2) / outerRadius(bounds, scale, x, y);
	const factor = bounds.stock ? Math.min(1, limit) : clamp(limit, .005, 2);
	return {iconScale: scale * factor, iconOffsetX: x * factor, iconOffsetY: y * factor};
}

// Undo and color changes should retain the corrected starting placement.
// Only replace exact automatic transforms from earlier versions of the editor.
// A filename alone or a similar hand-entered scale is never sufficient.
export function restoreStockFit(bounds, settings) {
	if (!bounds.stock || !settings.history?.length) return settings;
	const start = settings.history[0];
	const radius = outerRadius(bounds, 1, -bounds.x, -bounds.y);
	const axisFit = fitDiameter / Math.max(bounds.width, bounds.height);
	const oldScales = [axisFit, Math.min(axisFit, (INNER_DIAMETER / 2 - 1) / radius), fitDiameter / 2 / radius];
	if (!oldScales.includes(start.iconScale)) return settings;
	const center = centerAt(bounds, start.iconScale);
	const matches = step => step && step.iconScale === start.iconScale &&
		step.iconOffsetX === center.iconOffsetX && step.iconOffsetY === center.iconOffsetY;
	if (!matches(start)) return settings;
	const fit = fitEmblem(bounds);
	const update = step => matches(step) ? {...step, ...fit} : step;
	return {...update(settings), history: settings.history.map(update), reference: update(settings.reference)};
}

export function position(bounds, scale, x, y, snap = false) {
	const center = centerAt(bounds, scale);
	const axis = (n, mid, extent) => {
		if (snap && Math.abs(n-mid) <= 2) return mid;
		// Even asymmetrically padded sources must be able to reach center.
		const limit = Math.abs(mid) + Math.max(25, (fitDiameter - extent * scale) / 2);
		return clamp(n, -limit, limit);
	};
	return { iconScale: scale, iconOffsetX: axis(x, center.iconOffsetX, bounds.width), iconOffsetY: axis(y, center.iconOffsetY, bounds.height) };
}

export function scaleAroundCenter(bounds, state, scale) {
	const change = state.iconScale - scale;
	return position(bounds, scale, state.iconOffsetX + bounds.x*change, state.iconOffsetY + bounds.y*change);
}

export function guideBox(b, {iconScale: s, iconOffsetX, iconOffsetY}) {
	const x = b.x*s+iconOffsetX, y = b.y*s+iconOffsetY;
	const w = b.width*s, h = b.height*s, radius = INNER_DIAMETER/2;
	const gap = radius - outerRadius(b, s, iconOffsetX, iconOffsetY);
	// Allow for floating-point error when the auto-fit touches the guide.
	return {x, y, w, h, clipped: gap < -1e-6, outsideGuide: gap < guard - 1e-6, gap, margins: [
		radius+x-w/2, radius+y-h/2, radius-x-w/2, radius-y-h/2,
	].map(Math.round) };
}

// Compare connected regions and cutouts after thresholding. A tiny antialias
// fringe on the large image shouldn't count as lost artwork at 32px.
function regions(pixels, minArea) {
	const { data, width, height } = pixels;
	const seen = new Uint8Array(width*height);
	const stack = [];
	let count = 0;
	for (let i = 0; i < seen.length; i++) {
		if (seen[i]) continue;
		const filled = data[i*4+3] >= 96;
		stack.push(i);
		seen[i] = 1;
		let area = 0;
		function visit(n) {
			if (seen[n] || (data[n*4+3] >= 96) !== filled) return;
			seen[n] = 1;
			stack.push(n);
		}
		while (stack.length) {
			const n = stack.pop();
			area++;
			if (n%width) visit(n-1);
			if (n%width < width-1) visit(n+1);
			if (n >= width) visit(n-width);
			if (n < seen.length-width) visit(n+width);
		}
		if (area >= minArea) count++;
	}
	return count;
}

export function losesDetails(large, small) {
	return regions(large, 8) > regions(small, 1);
}
