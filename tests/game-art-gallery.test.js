import assert from "node:assert/strict";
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
