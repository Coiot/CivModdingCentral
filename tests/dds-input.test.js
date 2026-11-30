import assert from "node:assert/strict";
import test from "node:test";
import { PNG } from "pngjs";
import { MAX_UPLOAD_BYTES, readPngDimensions } from "../src/lib/utils/ddsInput.js";

test("dimension checks read only the PNG header", async () => {
	const png = new Blob([PNG.sync.write(new PNG({width: 32, height: 16}))]);
	assert.deepEqual(await readPngDimensions({size: png.size, slice(start, end) {
		assert.deepEqual([start, end], [0, 33]);
		return png.slice(start, end);
	}}), {width: 32, height: 16});
});

test("invalid PNG headers and oversized inputs fail before upload", async () => {
	await assert.rejects(readPngDimensions({size: MAX_UPLOAD_BYTES + 1}), /20 MiB/);
	await assert.rejects(readPngDimensions(new Blob(["not a PNG"])), /header/);
	const header = PNG.sync.write(new PNG({width: 1, height: 1})).subarray(0, 33);
	header.writeUInt32BE(0, 16);
	await assert.rejects(readPngDimensions(new Blob([header])), /dimensions/);
	header.writeUInt32BE(33554433, 16);
	await assert.rejects(readPngDimensions(new Blob([header])), /megapixel/);
	header.write("TEST", 12);
	await assert.rejects(readPngDimensions(new Blob([header])), /header/);
});
