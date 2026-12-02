import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { localArtGalleryPlugin } from "../scripts/lib/localArtGallery.mjs";
import { gameArtGalleryResource, isGalleryHost } from "../src/lib/data/gameArtGallery.js";

test("the gallery directory entry is disabled outside localhost", () => {
	assert.equal(gameArtGalleryResource.statusLabel, undefined);
	assert.equal(gameArtGalleryResource.disabled, true);
	for (const host of ["localhost", "127.0.0.1", "[::1]"]) assert.equal(isGalleryHost(host), true);
	for (const host of ["example.org", "preview.localhost", "192.168.1.10"]) assert.equal(isGalleryHost(host), false);
});

test("dev and preview serve the private catalog only for local connections to a local host", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "cmc-gallery-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const directory = join(root, ".cache", "art-gallery");
	await mkdir(directory, { recursive: true });
	await writeFile(join(directory, "manifest.json"), "[]");
	const plugin = localArtGalleryPlugin(root);
	for (const install of [plugin.configureServer, plugin.configurePreviewServer]) {
		let serve;
		install({ middlewares: { use(path, handler) {
			assert.equal(path, "/_local-art");
			serve = handler;
		} } });
		for (const [host, remoteAddress, status] of [
			["localhost:5173", "127.0.0.1", 200],
			["[::1]:5173", "::1", 200],
			["example.org", "127.0.0.1", 404],
			["localhost:5173", "192.168.1.10", 404],
		]) {
			const response = { statusCode: 200, setHeader() {}, end() {} };
			await serve({ method: "HEAD", url: "/manifest.json", headers: { host }, socket: { remoteAddress } }, response);
			assert.equal(response.statusCode, status);
		}
	}
});
