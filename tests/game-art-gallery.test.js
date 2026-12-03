import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { gameArtGalleryResource } from "../src/lib/data/gameArtGallery.js";
import { siteResourceGroups } from "../src/lib/data/guidedPlannerData.js";
import { topLevelSeo } from "../src/lib/seo/pageMetadata.js";

test("the public Art & UI directory and static page use the live gallery destination", () => {
	const group = siteResourceGroups.find(({ id }) => id === "assets");
	assert.ok(group.items.includes(gameArtGalleryResource));
	assert.equal(gameArtGalleryResource.status, "Live");
	assert.ok(!gameArtGalleryResource.disabled);
	assert.match(topLevelSeo(gameArtGalleryResource.href).title, /Game Art Gallery/);
});

test("each gallery preview and thumbnail references an individual PNG", async () => {
	const site = new URL("../static/", import.meta.url);
	const entries = JSON.parse(await readFile(new URL("gallery-assets/manifest.json", site), "utf8"));
	for (const entry of entries) {
		for (const url of [entry.url, entry.thumbnail]) {
			assert.match(url, /^\/gallery-assets\/images\/[a-f0-9]{20}\.png$/, entry.id);
		}
	}
	const gold = entries.find((entry) => entry.id === "ICON_GOLD");
	const png = await readFile(new URL(gold.url.slice(1), site));
	assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
	assert.equal(png.readUInt32BE(16), gold.width);
	assert.equal(png.readUInt32BE(20), gold.height);
});
