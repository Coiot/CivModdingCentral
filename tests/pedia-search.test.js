import assert from "node:assert/strict";
import test from "node:test";
import { entrySearchText } from "../src/lib/utils/pediaSearch.js";
import { normalizeSearchText } from "../src/lib/utils/searchText.js";

test("Pedia catalog matches accent variants and distinguishes non-Latin search terms", () => {
	const entry = Object.freeze({
		title: "Purépecha",
		authors: ["Renée"],
		uniques: [{ name: "長城", replaces: "Walls", body: "防衛" }],
	});
	const catalog = [entry, { title: "Rome" }];
	for (const query of ["purepecha", "PURE\u0301PECHA", "renee", "長城", "防衛"]) {
		assert.deepEqual(catalog.filter((item) => entrySearchText(item).includes(normalizeSearchText(query))), [entry], query);
	}
	assert.ok(!entrySearchText(entry).includes(normalizeSearchText("東京")));
});
