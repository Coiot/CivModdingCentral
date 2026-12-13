import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
	assetHref, galleryCategories, galleryGroup, galleryHref, galleryResults, gameArtGalleryResource,
	indexGalleryEntry, readGalleryLocation, relatedArtwork,
} from "../src/lib/data/gameArtGallery.js";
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
		const collection = galleryResults(entries, { category });
		const groups = new Set(["", ...collection.map((entry) => galleryGroup(entry, category) || "")]);
		for (const group of groups) {
			const href = galleryHref({ category, group });
			assert.ok(!urls.has(href), href);
			urls.add(href);
			const url = new URL(href, "https://example.org");
			assert.deepEqual(readGalleryLocation(url.search, entries), { category, group, search: "", selected: null });
		}
	}
	assert.ok(urls.has("/game-art-gallery?category=alpha-masks&group=civilization-alphas"));
	assert.ok(urls.has("/game-art-gallery"));
});

test("civilization alpha links and search keep previously shared galleries working", async () => {
	const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url))).map(indexGalleryEntry);
	const link = "?category=alpha-masks&group=civilization-emblems&item=CIV_ALPHA_ATLAS%5B0%5D";
	const { group, category, selected } = readGalleryLocation(link, entries);
	assert.equal(group, "Civilization alphas");
	assert.equal(selected.name, "America");
	assert.equal(assetHref(selected), "/game-art-gallery" + link.replace("emblems", "alphas"));
	for (const search of ["alphas", "emblems"]) {
		assert.ok(galleryResults(entries, { category, group, search }).includes(selected));
	}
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

test("all art, local favorites and scoped searches use the same filterable catalog", async () => {
	const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url))).map(indexGalleryEntry);
	const all = { category: "All art" };
	assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
	assert.equal(galleryResults(entries, all).length, entries.length);
	const query = { ...all, search: "samurai", civilization: "Japan", origin: "Base game" };
	const results = galleryResults(entries, query);
	assert.deepEqual(results.map((entry) => entry.category).sort(), ["Alpha masks", "Icons", "Interface"]);
	const selected = results[0];
	const { search } = new URL(galleryHref({ ...query, item: selected.id }), "https://example.org");
	assert.deepEqual(readGalleryLocation(search, entries), { ...query, group: "", selected });
	const related = relatedArtwork(selected, entries);
	assert.ok(results.slice(1).every((item) => related.includes(item)));
	assert.ok(related.some((item) => item.id === "oda-nobunaga"));
	assert.ok(!related.includes(selected));
	const saved = new Set([selected.id]);
	assert.deepEqual(galleryResults(entries, { ...query, category: "Favorites" }, saved), [selected]);
	assert.equal(galleryResults(entries, { ...query, origin: "Scenario" }).length, 0);
	assert.ok(galleryResults(entries, { ...all, search: "Édouard manet" }).some((entry) => entry.id === "gw_a_bar_at_the_folies.dds"));
});

test("cross-listed artwork retains the original interface links and related variants", async () => {
	const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
	for (const entry of entries.filter((item) => item.artGroup)) {
		for (const category of ["Artwork", "Interface"]) {
			const group = galleryGroup(entry, category);
			const url = new URL(galleryHref({ category, group, item: entry.id }), "https://example.org");
			assert.equal(readGalleryLocation(url.search, entries).selected, entry);
		}
	}
	const illustration = entries.find((entry) => entry.id === "loading_1.dds");
	assert.ok(relatedArtwork(illustration, entries).some((entry) => entry.id === "expansion/loading_1.dds"));
});
