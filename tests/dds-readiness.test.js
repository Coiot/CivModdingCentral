import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handler } from "../netlify/functions/convert-dds.mjs";

test("readiness requires a working encode, retries failures and shares successful probes", {skip: process.platform === "win32"}, async () => {
	const dir = await mkdtemp(join(tmpdir(), "dds-probe-test-"));
	const binary = join(dir, "test-cli");
	const previous = process.env.CMC_DDS_NATIVE_BIN;
	const probe = async () => JSON.parse((await handler({httpMethod:"GET"})).body);
	try {
		process.env.CMC_DDS_NATIVE_BIN = binary;
		await writeFile(binary, "#!/bin/sh\nexit 2\n", {mode:0o755});
		assert.equal((await probe()).nativeEncoderAvailable, false);
		await writeFile(binary, '#!/bin/sh\nfor output do :; done\nprintf invalid > "$output"\n');
		assert.equal((await probe()).nativeEncoderAvailable, false);

		// Minimal DXT3 fixture: one 4x4 block after the DDS header.
		const fixture = Buffer.alloc(144);
		fixture.write("DDS ");
		fixture.writeUInt32LE(4, 12);
		fixture.writeUInt32LE(4, 16);
		fixture.write("DXT3", 84);
		await writeFile(join(dir, "fixture.dds"), fixture);
		await writeFile(binary, '#!/bin/sh\nfor output do :; done\nbase=$(dirname "$0")\necho probe >> "$base/runs"\ncp "$base/fixture.dds" "$output"\n');
		const statuses = await Promise.all([probe(), probe()]);
		assert.ok(statuses.every(s => s.nativeEncoderAvailable));
		assert.equal((await probe()).nativeEncoderAvailable, true);
		assert.equal(await readFile(join(dir, "runs"), "utf8"), "probe\n");
	} finally {
		if (previous === undefined) delete process.env.CMC_DDS_NATIVE_BIN;
		else process.env.CMC_DDS_NATIVE_BIN = previous;
		await rm(dir, {recursive:true, force:true});
	}
});
