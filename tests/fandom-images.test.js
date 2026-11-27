import assert from "node:assert/strict";
import test from "node:test";
import { resolveFandomImageUrl } from "../src/lib/utils/fandomImages.js";
import { normalizePediaEntry } from "../src/lib/utils/moddedCivsPedia.js";

const redirect = "https://civilization-v-customisation.fandom.com/wiki/Special:Redirect/file/";
const cdn = "https://static.wikia.nocookie.net/civilization-v-customisation/images/";
const original = "/revision/latest?format=original";

test("wiki redirects resolve to original images using canonical file titles", () => {
	assert.equal(resolveFandomImageUrl(redirect + "Lenca.png"), cdn + "4/4e/Lenca.png" + original);
	assert.equal(resolveFandomImageUrl(redirect + "iconPNG%20Sahtu.png"), cdn + "2/27/IconPNG_Sahtu.png" + original);
});

test("custom URLs, other wikis, direct CDN links and malformed filenames are left alone", () => {
	for (const url of ["", "/uploads/Icon.png?v=2", "https://example.org/icon.png", cdn + "4/4e/Lenca.png",
		"https://other.fandom.com/wiki/Special:Redirect/file/Icon.png", redirect + "%ZZ"]) {
		assert.equal(resolveFandomImageUrl(url), url);
	}
});

test("old saved Pedia artwork resolves without replacing editor overrides", () => {
	const entry = normalizePediaEntry({
		title: "The Lenca",
		presentation: { iconImageUrl: redirect + "Lenca.png", mapImageUrl: "/custom/map.png" },
		uniques: [{ name: "Unit", artUrl: redirect + "LencaUU.png" }],
	});
	assert.equal(entry.presentation.iconImageUrl, cdn + "4/4e/Lenca.png" + original);
	assert.equal(entry.presentation.mapImageUrl, "/custom/map.png");
	assert.equal(entry.uniques[0].artUrl, cdn + "8/82/LencaUU.png" + original);
});
