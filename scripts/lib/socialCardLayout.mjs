import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
for (const [family, file] of [
	["CMC Heading", "@fontsource/arvo/files/arvo-latin-700-normal.woff2"],
	["CMC Body", "@fontsource-variable/mulish/files/mulish-latin-wght-normal.woff2"],
]) {
	if (!GlobalFonts.registerFromPath(require.resolve(file), family)) throw new Error(`Unable to load ${file}`);
}

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

// Fit the actual glyphs. Long names and unbroken identifiers must keep all
// their characters and stay clear of the illustrated half of the card.
export function fitText(ctx, value, family, size, width, height) {
	ctx.fontVariationSettings = '"wght" 600';
	const words = value.trim().split(/\s+/u);
	let best;
	const preferred = size;
	for (; size >= 12; size -= 2) {
		if (best && size < preferred * 0.84) break;
		ctx.font = `${family === "CMC Body" ? "600 " : ""}${size}px "${family}"`;
		const lines = [];
		let line = "";
		for (const word of words) {
			const joined = line ? line + " " + word : word;
			if (ctx.measureText(joined).width <= width) {
				line = joined;
				continue;
			}
			if (line) lines.push(line);
			line = word;
			if (ctx.measureText(word).width > width) {
				line = "";
				for (const { segment } of new Intl.Segmenter().segment(word)) {
					if (line && ctx.measureText(line + segment).width > width) {
						lines.push(line);
						line = "";
					}
					line += segment;
				}
			}
		}
		if (line) lines.push(line);
		const leading = Math.ceil(size * 1.16);
		if (lines.length * leading <= height && (!best || lines.length < best.lines.length)) {
			best = { lines, size, leading };
			if (lines.length === 1) break;
		}
	}
	if (best) return best;
	throw new Error(`Preview text does not fit: ${value}`);
}

function cover(ctx, image, x, y, width, height, crop) {
	const [sx, sy, sw, sh] = crop || [0, 0, image.width, image.height];
	const scale = Math.max(width / sw, height / sh);
	const cw = width / scale, ch = height / scale;
	ctx.drawImage(image, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, x, y, width, height);
}

export function createCardRenderer(mark) {
	const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT);
	const ctx = canvas.getContext("2d");
	return (card, art, inset) => {
		const accent = card.accent || "#ff9760";
		ctx.fillStyle = "#272b29";
		ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
		cover(ctx, art, 615, 0, 585, 630, card.crop);
		if (inset) {
			ctx.fillStyle = "rgba(12, 21, 23, 0.68)";
			ctx.fillRect(615, 0, 585, 630);
			const scale = Math.min(464 / inset.width, 492 / inset.height);
			const width = inset.width * scale;
			const height = inset.height * scale;
			const x = 931 - width / 2;
			const y = (630 - height) / 2;
			ctx.fillStyle = "#9b927d";
			ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
			ctx.drawImage(inset, x, y, width, height);
		}

		// The dark panel and a single brass rule echo the Civ V map frames.
		const panel = ctx.createLinearGradient(0, 0, 690, 630);
		panel.addColorStop(0, "#222c2b");
		panel.addColorStop(1, "#101719");
		ctx.beginPath();
		ctx.moveTo(0, 0); ctx.lineTo(707, 0); ctx.lineTo(615, 630); ctx.lineTo(0, 630); ctx.closePath();
		ctx.fillStyle = panel;
		ctx.fill();
		ctx.beginPath(); ctx.moveTo(707, 0); ctx.lineTo(615, 630);
		ctx.strokeStyle = "#c7a678"; ctx.lineWidth = 3; ctx.stroke();

		ctx.drawImage(mark, 48, 44, 52, 52);
		ctx.fillStyle = "#f4ede1";
		ctx.font = '29px "CMC Heading"';
		ctx.fillText("Civ Modding Central", 115, 81);
		const heading = fitText(ctx, card.title, "CMC Heading", 76, 554, 208);
		const firstY = 302 - (heading.lines.length - 1) * heading.leading / 2;
		ctx.fillStyle = accent;
		ctx.font = '700 23px "CMC Body"';
		ctx.fillText(card.section.toUpperCase(), 50, firstY - heading.size - 14);
		ctx.fillStyle = "#fff6e9";
		ctx.font = `${heading.size}px "CMC Heading"`;
		heading.lines.forEach((line, i) => ctx.fillText(line, 47, firstY + i * heading.leading));
		const detail = fitText(ctx, card.detail, "CMC Body", 31, 537, 94);
		ctx.fillStyle = "#d8dcd6";
		ctx.font = `600 ${detail.size}px "CMC Body"`;
		const detailY = firstY + (heading.lines.length - 1) * heading.leading + 55;
		detail.lines.forEach((line, i) => ctx.fillText(line, 50, detailY + i * detail.leading));

		ctx.fillStyle = accent; ctx.fillRect(50, 550, 43, 3);
		ctx.fillStyle = "#d6cbbb"; ctx.font = '600 23px "CMC Body"';
		ctx.fillText("civmoddingcentral.dev", 50, 596);
		return canvas.toBuffer("image/jpeg", 85);
	};
}
