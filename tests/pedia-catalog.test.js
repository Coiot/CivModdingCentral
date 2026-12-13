import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { indexPediaEntry, entrySearchText, findPediaMatch, highlightPediaMatch } from "../src/lib/utils/pediaSearch.js";
import { catalogParams, catalogHref } from "../src/lib/utils/pediaBrowse.js";
import { matchingPediaEntry, pediaFieldErrors, pediaEntryErrors } from "../src/lib/utils/pediaReview.js";

function entry(slug) {
	return JSON.parse(readFileSync(new URL("../src/lib/data/modded-civs-pedia/" + slug + ".json", import.meta.url)));
}

test("Pedia matches the version containing the replacement or unique ability", () => {
	const assyria = entry("neo-assyrian-empire-ashurbanipal");
	const versions = indexPediaEntry(assyria);
	assert.match(findPediaMatch(versions, "qurubuti").label, /Assyria/);
	assert.equal(findPediaMatch(versions, "siege tower").label, assyria.versionSet.baseLabel);
	assert.match(entrySearchText(assyria), /qurubuti/);
	const netherlands = entry("republic-of-the-seven-united-netherlands-william");
	assert.match(findPediaMatch(indexPediaEntry(netherlands), "union of utrecht").label, /Rework/);
	const fourth = findPediaMatch(indexPediaEntry(entry("konbaung-empire-alaungpaya")), "former palace");
	assert.equal(fourth.view.uniques[3].name, fourth.matched);
});

test("Pedia highlights preserve punctuation, accents and non-Latin text", () => {
	assert.deepEqual(highlightPediaMatch("The Chölön", "cholon"), ["The ", "Chölön", ""]);
	assert.deepEqual(highlightPediaMatch("I’m a Lei\u0301der.", "a leider"), ["I’m ", "a Lei\u0301der", "."]);
	assert.deepEqual(highlightPediaMatch("The Neo-Assyrian Empire", "neo assyrian"), ["The ", "Neo-Assyrian", " Empire"]);
	assert.deepEqual(highlightPediaMatch("防衛・長城", "長城"), ["防衛・", "長城", ""]);
	assert.deepEqual(highlightPediaMatch("<b>", "b"), ["<", "b", ">"]);
});

test("Pedia URLs combine author, search and local catalog filters", () => {
	const url = new URL(catalogHref("/modded-civs-pedia/author/coiot", "Chölön + #2", "favorites"), "https://example.test");
	assert.equal(url.pathname, "/modded-civs-pedia/author/coiot");
	assert.deepEqual(catalogParams(url.search), { query: "Chölön + #2", view: "favorites" });
	assert.equal(catalogParams("?view=other").view, "");
	assert.equal(catalogHref("/modded-civs-pedia", " ", ""), "/modded-civs-pedia");
});

test("Pedia review distinguishes different leaders and identifies collisions", () => {
	const existing = entry("tibet-ralpachen");
	for (const item of [{id: existing.id}, {slug: existing.slug}, {title: "Great Tibet", leader: "RALPACHEN"}]) {
		assert.equal(matchingPediaEntry(item, [existing]), existing);
	}
	assert.equal(matchingPediaEntry({title: existing.title, leader: "Another leader"}, [existing]), undefined);
	assert.deepEqual(pediaEntryErrors(existing), []);
	const invalid = { title: "", leader: "Me", backgroundColor: "#oops", wikiUrl: "broken", uniques: [{name: "", artUrl: "bad"}] };
	assert.deepEqual(pediaFieldErrors(invalid).map(e => e.field), ["title", "wikiUrl", "backgroundColor", "name0", "artUrl0"]);
	existing.presentation.mapImageUrl = { file: "map.png" };
	existing.presentation.colors.icon = 123;
	assert.deepEqual(pediaEntryErrors(existing).map(e => e.field), ["mapImageUrl", "iconColor"]);
});
