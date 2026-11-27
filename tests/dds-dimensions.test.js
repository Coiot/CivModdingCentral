import assert from "node:assert/strict";
import test from "node:test";
import { PNG } from "pngjs";
import { handler, prepareDdsPixels } from "../netlify/functions/convert-dds.mjs";

test("RGBA8 preserves non-block-sized screens and icon sheets", () => {
	for (const [width, height] of [[523, 300], [45, 135]]) {
		const data = Buffer.alloc(width * height * 4);
		const prepared = prepareDdsPixels({ data, width, height }, "RGBA8");
		assert.equal(prepared.width, width);
		assert.equal(prepared.height, height);
		assert.equal(prepared.data, data);
	}
});

async function convert(width, height, fields) {
	const form = new FormData();
	form.append("file", new Blob([PNG.sync.write(new PNG({ width, height }))]), "source.png");
	for (const [key, value] of Object.entries(fields)) form.append(key, value);
	const body = new Response(form);
	const result = await handler({
		httpMethod: "POST", headers: Object.fromEntries(body.headers), isBase64Encoded: true,
		body: Buffer.from(await body.arrayBuffer()).toString("base64"),
	});
	assert.equal(result.statusCode, 200, result.statusCode !== 200 ? result.body : "");
	const dds = Buffer.from(result.body, "base64");
	assert.equal(dds.toString("ascii", 0, 4), "DDS ");
	return [dds.readUInt32LE(16), dds.readUInt32LE(12)];
}

test("block-compressed output still pads the DDS header dimensions", async () => {
	assert.deepEqual(await convert(5, 3, { assetType: "unit", encoderBackend: "dxtjs", compressionFormat: "DXT3" }), [8, 4]);
});

test("native RGBA8 DDS header matches the City-State screen preset", async t => {
	const status = JSON.parse((await handler({ httpMethod: "GET" })).body);
	if (!status.nativeEncoderAvailable) return t.skip("CompressonatorCLI not installed");
	assert.deepEqual(await convert(523, 300, { workflow: "screen" }), [523, 300]);
});
