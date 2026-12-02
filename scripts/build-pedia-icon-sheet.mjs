// SVG views let both the editor and inline <img> elements use one cached image.
import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../static/", import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), "utf8"));
const manifest = await json("ui-preview/manifest.json");
const sheets = new Map();
const views = [], images = [];
let offset = 0;
for (const [token, { font, ch }] of Object.entries(manifest.icons)) {
	if (!sheets.has(font)) {
		const descriptor = await json(manifest.fonts[font].url.slice(1));
		const png = await readFile(new URL(descriptor.pages[0].url.slice(1), root));
		sheets.set(font, { offset, descriptor });
		images.push(`<image x="${offset}" width="${descriptor.pageWidth}" height="${descriptor.pageHeight}" href="data:image/png;base64,${png.toString("base64")}"/>`);
		offset += descriptor.pageWidth;
	}
	const sheet = sheets.get(font);
	const [x, y, width, height] = sheet.descriptor.glyphs[ch].sourceRect;
	if (width && height) views.push(`<view id="${token}" viewBox="${sheet.offset + x} ${y} ${width} ${height}"/>`);
}
await writeFile(new URL("img/pedia-game-icons.svg", root),
	['<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">', ...views, ...images, "</svg>", ""].join("\n"));
