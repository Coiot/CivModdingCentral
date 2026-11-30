import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSearchText as normalize } from "../src/lib/utils/searchText.js";
import { quickJumpResults } from "../src/lib/utils/quickJumpSearch.js";

function item(title, { type = "Page", keyword = "", subtitle = "", identifier = "", boost = 0 } = {}) {
	return {
		title, type, titleIndex: normalize(title), keywordIndex: normalize(keyword), subtitleIndex: normalize(subtitle),
		typeIndex: normalize(type), identifierIndex: [normalize(identifier)],
		searchIndex: normalize([title, keyword, subtitle, type, identifier].join(" ")), searchBoost: boost, priority: 0, featured: false,
	};
}

const search = (query, items) => quickJumpResults([], items, query, { limit: 15, defaultLimit: 6, rowMin: 3, columnMin: 3 });

test("folds Latin accents and separators without erasing other scripts or API punctuation", () => {
	assert.equal(normalize("  MÉXICO__Me\u0301xico / 日本 हिन्दी 한글 C++ C# A.B "), "mexico mexico 日本 हिन्दी 한글 c++ c# a.b");
	assert.equal(normalize(0), "0");
});

test("exact titles and identifiers outrank boosted prefixes and author keyword matches", () => {
	const title = item("Tech Writing");
	const id = item("Writing", { identifier: "TECH_WRITING" });
	const prefix = item("Tech Writing Guide", { boost: 500 });
	const author = item("Historian", { type: "Pedia Author", keyword: "Tech Writing", boost: 500 });
	assert.deepEqual(new Set(search("TECH_WRITING", [prefix, author, id, title]).slice(0, 2)), new Set([title, id]));
});

test("requires all terms across fields when possible, otherwise falls back by coverage", () => {
	const full = item("Roma", { keyword: "senate", subtitle: "classical" });
	const two = item("Senate in Roma");
	const one = item("Classical", { boost: 500 });
	const query = "classical roma senate";
	assert.deepEqual(search(query, [one, full, two]), [full]);
	assert.deepEqual(search(query, [one, two]), [two, one]);
	assert.deepEqual(search("absent", [one, two]), []);
});

test("a short query reaches extended Pedia items without opening schema row or column search", () => {
	const pedia = item("呉", { type: "Pedia Entry" });
	assert.deepEqual(search("呉", [item("呉", { type: "Schema Row" }), item("呉", { type: "Schema Column" }), pedia]), [pedia]);
});

test("modding queries match an identifier or all words before broad unit results", () => {
	const unit = item("Units · Warrior", { identifier: "UNIT_WARRIOR" });
	const guide = item("Unit promotion art", { keyword: "icon atlas" });
	const broad = item("Unit reference", { boost: 400 });
	assert.equal(search("UNIT_WARRIOR", [guide, broad, unit])[0], unit);
	assert.deepEqual(search("unit promotion atlas", [unit, broad, guide]), [guide]);
	assert.deepEqual(search("Pouakai", [item("Pouākai")]).map((match) => match.title), ["Pouākai"]);
});
