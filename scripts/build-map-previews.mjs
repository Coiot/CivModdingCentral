import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { maps } from "../src/lib/config/maps.js";
import { resolveTerrainColor } from "../src/lib/map/colors.js";
import { computeMapMetrics, tileCenter, buildHexVertices } from "../src/lib/map/hex.js";

// One terrain sheet keeps the picker independent of the full map downloads.
const cols = 8, rows = Math.ceil(maps.length / cols);
const w = 256, h = 144;
const canvas = createCanvas(w * cols, h * rows);
const ctx = canvas.getContext("2d");
const entries = {};
for (const [index, entry] of maps.entries()) {
	const data = JSON.parse(readFileSync("static" + entry.mapConfig.baseCacheUrl, "utf8"));
	const { width, height, mapTiles, terrainList, featureTerrainList } = data;
	entries[entry.id] = { index, width, height };
	const bounds = computeMapMetrics(width, height, 1);
	const size = Math.min((w - 6) / bounds.width, (h - 6) / bounds.height);
	const vertices = buildHexVertices(size + .35);
	ctx.save();
	ctx.translate(index % cols * w + (w - bounds.width * size) / 2, Math.floor(index / cols) * h + (h - bounds.height * size) / 2);
	for (const [i, tile] of mapTiles.entries()) {
		const p = tileCenter(i % width, Math.floor(i / width), height, size);
		ctx.fillStyle = resolveTerrainColor(terrainList[tile.terrainType], featureTerrainList[tile.featureTerrainType], tile.elevation);
		ctx.beginPath();
		for (const v of vertices) ctx.lineTo(p.x + v.x, p.y + v.y);
		ctx.fill();
	}
	ctx.restore();
}
writeFileSync("static/map-previews.webp", canvas.toBuffer("image/webp", 84));
writeFileSync("src/lib/map/previews.json", JSON.stringify({ cols, rows, entries }, null, 2) + "\n");
