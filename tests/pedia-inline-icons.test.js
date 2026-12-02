import test from "node:test";
import assert from "node:assert/strict";
import { STOCK_TEXT_MANIFEST } from "../src/lib/ui-preview/text-metrics.js";
import { createPediaEntryFromWikiMarkup, renderWikiMarkupFromEntry, sanitizePediaProse } from "../src/lib/utils/moddedCivsPedia.js";
import { pediaIconMarkup, searchPediaInlineIcons, segmentPediaInlineText } from "../src/lib/data/pediaInlineIcons.js";

test("segmentPediaInlineText resolves known icons without stored template refs", () => {
	const segments = segmentPediaInlineText("Does not require {{Horse Icon}} Horses", []);
	assert.equal(segments.length, 3);
	assert.equal(segments[0].type, "text");
	assert.equal(segments[0].text, "Does not require ");
	assert.equal(segments[1].type, "icon");
	assert.equal(segments[1].icon?.template, "Horse Icon");
	assert.equal(segments[1].icon?.label, "Horse");
	assert.equal(segments[2].text, " Horses");
});

test("the picker finds one canonical option by template alias or game token", () => {
	for (const query of ["GoldRes", "ICON_RES_GOLD"]) {
		assert.equal(searchPediaInlineIcons(query)[0].canonicalTemplate, "Gold Resource Icon");
	}
	assert.equal(searchPediaInlineIcons("ICON_SCIENCE")[0].canonicalTemplate, "Science Icon");
	const food = searchPediaInlineIcons("Food")[0];
	assert.equal(food.imageUrl, "/img/pedia-game-icons.svg#ICON_FOOD");
	assert.equal(pediaIconMarkup(food), "{{Food Icon}}");
	assert.equal(pediaIconMarkup(searchPediaInlineIcons("Cocoa")[0]), "[ICON_RES_COCOA]");
});

test("every stock font token survives Pedia to Fandom and back", async () => {
	const tokens = Object.keys(STOCK_TEXT_MANIFEST.icons);
	const original = tokens.map(token => `[${token}]`).join(", ");
	const wiki = renderWikiMarkupFromEntry({ title: "Test", summary: original });
	const entry = await createPediaEntryFromWikiMarkup(wiki);
	assert.equal(entry.summary, sanitizePediaProse(original));
	assert.equal(segmentPediaInlineText(entry.summary).filter(segment => segment.type === "icon").length, tokens.length);
	assert.match(wiki, /\{\{Faith Icon\}\}/);
	assert.match(wiki, /\{\{Unhappiness Icon\}\}/);
	assert.match(wiki, /<span title="ICON_RES_COCOA">Cocoa<\/span>/);
});

test("inline file icons, native bullets and unknown mod keys survive conversion", async () => {
	const wiki = `{{Infobox civs|title=Example}}
[[File:Food.png|20px]] Food, [ICON_RES_COCOA] Cocoa and [ICON_MY_MOD].
== Unique Attributes ==
{| class="article-table"
|-
| [[File:Food.png|thumb|145px|Artist]]
| '''Trait'''<br />[ICON_BULLET] One[NEWLINE][ICON_BULLET] Two [[Image:Gold.png|16px]].
|}`;
	const entry = await createPediaEntryFromWikiMarkup(wiki);
	assert.equal(entry.summary, "{{Food Icon}} Food, [ICON_RES_COCOA] Cocoa and [ICON_MY_MOD].");
	assert.equal(entry.uniques[0].art, "Food.png");
	assert.deepEqual(entry.uniques[0].bullets, ["One", "Two {{Gold Icon}}."]);
	assert.ok(entry.issues.some(issue => issue.includes("[ICON_MY_MOD]")));
	const exported = renderWikiMarkupFromEntry(entry);
	assert.match(exported, /<!--ICON_RES_COCOA--> Cocoa/);
	assert.equal((await createPediaEntryFromWikiMarkup(exported)).summary, entry.summary);
});
