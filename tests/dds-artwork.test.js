import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { inspectDdsArtwork } from "../src/lib/utils/ddsArtwork.js";

const inspect = (source, grid) => inspectDdsArtwork(source, grid, createCanvas(1, 1));

test("DDS inspection identifies alpha without guessing cells in an incompatible grid", () => {
	const image = createCanvas(64, 32);
	const ctx = image.getContext("2d");
	ctx.fillRect(0, 0, 64, 32);
	const grid = { cols: 2, rows: 1, cellSize: 32 };
	assert.deepEqual(inspect(image, grid), { alpha: false, empty: [], crossings: [] });
	ctx.clearRect(32, 0, 32, 32);
	assert.deepEqual(inspect(image, { ...grid, rows: 2 }), { alpha: true, empty: [], crossings: [] });
	assert.deepEqual(inspect(image, grid), { alpha: true, empty: [1], crossings: [] });
});

test("atlas seams between processing tiles flag both indices in row-major order", () => {
	const image = createCanvas(1280, 512);
	const ctx = image.getContext("2d");
	ctx.fillRect(1023, 128, 2, 2);
	ctx.fillRect(50, 255, 1, 2);
	ctx.fillRect(511, 10, 1, 1);
	ctx.fillRect(512, 15, 1, 1);
	assert.deepEqual(inspect(image, { cols: 5, rows: 2, cellSize: 256 }), {
		alpha: true, empty: [6, 7, 8, 9], crossings: [0, 3, 4, 5],
	});
});
