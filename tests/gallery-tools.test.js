import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { galleryPngName, galleryToolLinks, loadGalleryFile, loadGalleryFlag } from "../src/lib/utils/galleryTools.js";

const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
const emblem = entries.find((entry) => entry.id === "CIV_ALPHA_ATLAS[0]");
const samurai = entries.find((entry) => entry.id === "UNIT_FLAG_ATLAS[36]");

test("gallery links select compatible tools and preserve the original ID", () => {
	assert.deepEqual(galleryToolLinks(emblem).map((link) => link.label), ["Civ Icon Maker"]);
	assert.equal(galleryPngName(emblem), "CIV_ALPHA_ATLAS_0.png");
	assert.equal(galleryPngName({ id: "sv_samurai.dds" }), "sv_samurai.png");
	assert.deepEqual(galleryToolLinks(entries.find((entry) => entry.category === "Leader scenes")), []);
	for (const flag of [samurai, entries.find((entry) => entry.name === "Worker" && entry.category === "Alpha masks")]) {
		const [preview] = galleryToolLinks(flag);
		const url = new URL(preview.href, "https://example.org");
		assert.equal(url.pathname, "/ui-screen-viewer");
		assert.equal(url.searchParams.get("screen"), flag === samurai ? "combat-unit" : "civilian-unit");
		assert.equal(url.searchParams.get("gallery"), flag.id);
		assert.equal(preview.label, "Unit Flag Previewer");
	}
	assert.ok(entries.every((entry) => galleryToolLinks(entry).every((link) => !link.href.startsWith("/dds-converter"))));
});

test("the flag preview pairs a mask with its own portrait", async (t) => {
	t.mock.method(globalThis, "fetch", async () => Response.json(entries));
	const data = await loadGalleryFlag(samurai.id);
	assert.equal(data.unitName, samurai.name);
	assert.equal(data.unitFlagUrl, samurai.url);
	assert.equal(data.unitArtUrl, entries.find((entry) => entry.id === "UNIT_ATLAS_1[37]").url);
});

test("gallery imports reject arbitrary paths, mismatched assets and external catalog URLs", async (t) => {
	const external = { ...emblem, id: "external", url: "https://example.org/image.png" };
	const requests = t.mock.method(globalThis, "fetch", async () => Response.json([external, samurai, emblem]));
	await assert.rejects(loadGalleryFile("../outside.png"), /unavailable/);
	await assert.rejects(loadGalleryFile(external.id), /unavailable/);
	await assert.rejects(loadGalleryFile(samurai.id, undefined, { emblemOnly: true }), /civilization alpha/);
	await assert.rejects(loadGalleryFlag(emblem.id), /flag/);
	assert.ok(requests.mock.calls.every((call) => call.arguments[0] === "/gallery-assets/manifest.json"));
});
