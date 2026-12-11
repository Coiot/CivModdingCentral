import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { galleryCategories, galleryHref, gameArtGalleryResource, readGalleryLocation } from "../src/lib/data/gameArtGallery.js";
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

test("each gallery category and group has a distinct, reversible link", async () => {
	const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
	const urls = new Set();
	for (const category of galleryCategories) {
		const collection = entries.filter((entry) => entry.category === category);
		const groups = new Set(["", ...collection.map((entry) => entry.group || "")]);
		for (const group of groups) {
			const href = galleryHref({ category, group });
			assert.ok(!urls.has(href), href);
			urls.add(href);
			const url = new URL(href, "https://example.org");
			assert.deepEqual(readGalleryLocation(url.search, entries), { category, group, search: "", selected: null });
		}
	}
	assert.ok(urls.has("/game-art-gallery?category=alpha-masks&group=civilization-emblems"));
	assert.ok(urls.has("/game-art-gallery"));
});

test("gallery previews preserve search text and manifest IDs and tolerate stale links", () => {
	const entry = { category: "Icons", group: "Unit actions", id: "UNIT_ACTION_ATLAS[11]" };
	const entries = [entry];
	const search = "actions & 50% + / é";
	const href = galleryHref({ ...entry, search, item: entry.id });
	const url = new URL(href, "https://example.org");
	const expected = { category: entry.category, group: entry.group, search, selected: entry };
	assert.deepEqual(readGalleryLocation(url.search, entries), expected);
	url.searchParams.set("item", "missing");
	assert.deepEqual(readGalleryLocation(url.search, entries), { ...expected, selected: null });
	url.searchParams.set("group", "missing");
	assert.deepEqual(readGalleryLocation(url.search, entries), { ...expected, group: "", selected: null });
});
