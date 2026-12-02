import test from "node:test";
import assert from "node:assert/strict";
import { applyVersionFormEdits, readerVersionLabels, selectReaderVersion, viewPediaVersion } from "../src/lib/utils/pediaVersions.js";
import { createPediaEntryFromWikiMarkup, normalizePediaEntry, renderWikiMarkupFromEntry } from "../src/lib/utils/moddedCivsPedia.js";
import { sortPediaEntries } from "../src/lib/utils/pediaSorting.js";

test("sortPediaEntries ignores a leading 'The' in civ titles", () => {
	const sorted = sortPediaEntries([
		{ title: "Zulu", leader: "Shaka" },
		{ title: "The Aleut", leader: "Agugux" },
		{ title: "Babylon", leader: "Nebuchadnezzar II" },
	]);

	assert.deepEqual(
		sorted.map((entry) => entry.title),
		["The Aleut", "Babylon", "Zulu"],
	);
});

test("createPediaEntryFromWikiMarkup trims a leading colon from Dawn of Man intro and defeat text", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`
{{Infobox civs
| title = The Aleut
| leader = Agugux
}}

=== Dawn of Man ===
'''Introduction:''' : Greetings from the islands.
'''Defeat:''' : Our fires fade into the sea.
`);

	assert.equal(entry.dawnOfMan.introduction, "Greetings from the islands.");
	assert.equal(entry.dawnOfMan.defeat, "Our fires fade into the sea.");
});

test("createPediaEntryFromWikiMarkup canonicalizes inline icons and footnoted unique replacements", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`
{{Infobox civs
| title = Nanzhao
| leader = Quanfengyou
}}

== Unique Attributes ==
{| class="article-table"
|-
| [[File:Wudao.png|Wudao]]
| '''Wudao'''<ref>Replacement source note.</ref> (Caravansary)
| +1 [ICON_FOOD] Food, {{GoldRes Icon}}, and {{Great Artist}} points.
|}
`);

	assert.equal(entry.uniques.length, 1);
	assert.equal(entry.uniques[0].name, "Wudao");
	assert.equal(entry.uniques[0].replaces, "Caravansary");
	assert.deepEqual(entry.uniques[0].footnotes, ["Replacement source note."]);
	assert.match(entry.uniques[0].body, /\{\{Food Icon}} Food/);
	assert.match(entry.uniques[0].body, /\{\{Gold Resource Icon}}/);
	assert.match(entry.uniques[0].body, /\{\{Great Artist Icon}}/);
	assert.equal(entry.meta.unresolvedTemplates.includes("GoldRes Icon"), false);
	assert.equal(entry.meta.unresolvedTemplates.includes("Great Artist"), false);
});

test("Fandom export and import preserve identity, attribution, uniques, and sparse music columns", async () => {
	const original = {
		title: "The Example", leader: "O'Brien", summary: "First paragraph.",
		authors: ["Team A", "Team B"], credits: [{ name: "O'Brien", role: "Art" }],
		overview: { civilization: { title: "Historical name" }, leader: { title: "Early life" } },
		identity: { capital: "Port City", religion: ["One", "Two"], requiredContent: ["DLC A", "DLC B"] },
		modSupport: { ynaemp: true, piety: false },
		uniques: [{
			slot: "unique building", name: "Market Hall", replaces: "Market | Bazaar",
			body: "Requires a market.", bullets: ["Gives gold."], footnotes: ["See the city record."],
			civilopedia: "Construction began early.\n== History ==\nRebuilt later.",
		}],
		music: { peace: { title: "Stand by Me" }, war: { credit: "Example Trio", url: "https://example.org/war" } },
	};
	const markup = renderWikiMarkupFromEntry(original);
	assert.doesNotMatch(markup, /Placeholder\.png|Art credit pending|\[\[File:\||filedetails\/\?id=|\[# Link\]/);
	const entry = await createPediaEntryFromWikiMarkup(markup);
	for (const field of ["title", "leader", "summary", "authors", "credits", "modSupport"]) {
		assert.deepEqual(entry[field], original[field], field);
	}
	assert.equal(entry.overview.leader.title, "Early life");
	for (const field of Object.keys(original.identity)) assert.deepEqual(entry.identity[field], original.identity[field]);
	for (const field of Object.keys(original.uniques[0])) assert.deepEqual(entry.uniques[0][field], original.uniques[0][field], field);
	assert.deepEqual(entry.music, {
		peace: { title: "Stand by Me", credit: "", url: "" },
		war: { title: "", credit: "Example Trio", url: "https://example.org/war" },
	});
	assert.equal(entry.source.version, "");
	assert.equal(entry.source.lastUpdated, "");
});

test("infobox parsing handles nested named parameters and older CMC exports", async () => {
	const entry = await createPediaEntryFromWikiMarkup("{{ Infobox civs |title=[[Civ|The Civ]]|bias={{Gold Icon|size=20}}|capital=Harbor}}\nA short lead.");
	assert.equal(entry.title, "The Civ");
	assert.equal(entry.identity.capital, "Harbor");
	assert.equal(entry.identity.bias, "{{Gold Icon}}");
	assert.equal(entry.summary, "A short lead.");

	const legacy = await createPediaEntryFromWikiMarkup("{{Infobox civs\n|title=Old Civ\n|capital=Old Port\n|traits =\n|culture= Maritime}Old summary.\n\n== Overview ==");
	assert.equal(legacy.title, "Old Civ");
	assert.equal(legacy.identity.culture, "Maritime");
	assert.equal(legacy.summary, "Old summary.");
	assert.match(legacy.issues.join(" "), /missing infobox brace/);
});

test("legacy Civs pages import their infobox, alternate component tables and separately headed name lists", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`{{Template:Civs|title=Old Kingdom|leader=First Queen|image=OldMap.png|capital=River City|uniquebuilding=River Hall}}
Old Kingdom under First Queen is a custom civilisation created by Aster<ref>Workshop citation.</ref>.
== '''Overview''' ==
=== Dawn of Man ===
Welcome.
== Unique Trait and Components ==
{| cellpadding="1" class="article-table article-table-selected"
|-
|
====River Trade====
*Earn gold.
|-
|[[File:Hall.png|thumb|Art by Reed|120x120px|alt=]]
====River Hall====
*Each river counts.
|}
==List of Cities==
{| class="article-table"
|-
| class="mw-collapsible mw-collapsed" |'''City List'''
<div class="mw-collapsible-content">
#River City
</div>
|}
== Full Credits ==
* Reed: Artwork
|Latest Version: v 3
|
`);
	assert.equal(entry.title, "Old Kingdom");
	assert.equal(entry.presentation.mapImage, "OldMap.png");
	assert.equal(entry.identity.capital, "River City");
	assert.deepEqual(entry.authors, ["Aster"]);
	assert.equal(entry.overview.civilization.title, "");
	assert.deepEqual(entry.uniques.map(u => [u.name, u.slot]), [["River Trade", "unique ability"], ["River Hall", "unique building"]]);
	assert.equal(entry.uniques[1].artCredit, "Art by Reed");
	assert.deepEqual(entry.nameLists, [{ title: "City List", items: ["River City"] }]);
	assert.equal(entry.source.version, "v 3");
	assert.deepEqual(entry.credits, [{ name: "Reed", role: "Artwork" }]);
});

test("stubs supply identity and workshop links without fabricating uniques or false support flags", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`The Isles led by Lea is a custom civilization by Kai.
'''[https://steamcommunity.com/sharedfiles/filedetails/?id=123 Steam Workshop]'''
{{stub}}
{{Mod_Support_Infobox|eandd=No|ynaemp=Yes|histreligions=planned|uci=}}
`);
	assert.equal(entry.title, "The Isles");
	assert.equal(entry.leader, "Lea");
	assert.deepEqual(entry.uniques, []);
	assert.equal(entry.source.workshopUrl, "https://steamcommunity.com/sharedfiles/filedetails/?id=123");
	assert.deepEqual(entry.modSupport, { eandd: false, ynaemp: true });
	assert.ok(entry.issues.some(issue => issue.includes("histreligions = planned")));
	const legacy = await createPediaEntryFromWikiMarkup("{{InfoBox_Mods|first=Yes|third=No|eight=Yes}}");
	assert.deepEqual(legacy.modSupport, { civivtraits: true, culdiv: false });
	assert.ok(legacy.issues.some(issue => issue.includes("eight")));
});

test("a vanilla rework appended to a unique table stays out of the featured civ's entry", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`{{Civs|title=Harbor|leader=Marin}}
== Unique Attributes: ==
{| class="article-table"
!Harbor (Marin)
|-
|'''Navigation'''
|Ships move faster.
|-
! style="color:red"|<div>Changes to Harbor (former leader)</div>
|-
|'''Old Trait'''
|Extra ships.
|}
`);
	assert.deepEqual(entry.uniques.map(unique => unique.name), ["Navigation"]);
});

test("page versions keep one catalog identity and export both capitals and abilities", async () => {
	const branch = (capital, trait) => `{{Civs|title=Example|leader=Alex|capital=${capital}}}
== Unique Attributes ==
{| class="article-table"
|-
|'''${trait}'''
|-3% cost.
|}
`;
	const wiki = `<tabber>\n|-|Vanilla=\n${branch("Harbor", "Trade")}\n|-|With Rework=\n${branch("Port", "Navigation")}\n</tabber>\n[[Category:Ports]]`;
	const entry = normalizePediaEntry(await createPediaEntryFromWikiMarkup(wiki));
	assert.equal(entry.versionSet.scope, "page");
	assert.deepEqual(entry.categories, ["Ports"]);
	const alt = viewPediaVersion(entry, "With Rework");
	assert.equal(entry.identity.capital, "Harbor");
	assert.equal(alt.identity.capital, "Port");
	assert.equal(alt.uniques[0].name, "Navigation");
	assert.equal(alt.id, entry.id);
	const edited = applyVersionFormEdits(entry, "With Rework", { ...alt, identity: { ...alt.identity, capital: "Market" } });
	assert.equal(edited.identity.capital, "Harbor");
	const again = await createPediaEntryFromWikiMarkup(renderWikiMarkupFromEntry(edited));
	assert.equal(viewPediaVersion(again, "With Rework").identity.capital, "Market");
});

test("unique-only versions preserve surrounding content across a Fandom round trip", async () => {
	const table = name => `{| class="article-table"\n|-\n|'''${name}'''<br/>\n-3% cost.\n|}`;
	const wiki = `{{Civs|title=Demo|leader=Sample|capital=Port}}
== Unique Attributes ==
<tabber>
Vanilla = ${table("Tower")}
|-| With an optional mod installed =
${table("Archer")}
</tabber>
== Music ==
{| class="article-table"
|-
|'''Dawn'''
|'''Dusk'''
|}`;
	const entry = await createPediaEntryFromWikiMarkup(wiki);
	const label = "With an optional mod installed";
	assert.equal(entry.versionSet.scope, "uniques");
	assert.deepEqual(Object.keys(entry.versionSet.alternatives[0].overrides), ["uniques"]);
	assert.deepEqual(viewPediaVersion(entry, label).uniques.map(row => [row.name, row.body]), [["Archer", "-3% cost."]]);
	const round = await createPediaEntryFromWikiMarkup(renderWikiMarkupFromEntry(entry));
	assert.equal(round.music.peace.title, "Dawn");
	assert.equal(viewPediaVersion(round, label).uniques[0].name, "Archer");
	assert.equal(round.uniques[0].name, "Tower");
});

test("unhandled Fandom tab layouts flag the import for review", async () => {
	for (const tabs of ["{{#tag:tabber|Vanilla=A}}", "<tabber>A=1</tabber>\n<tabber>B=2</tabber>"]) {
		const entry = await createPediaEntryFromWikiMarkup("{{Civs|title=Demo|leader=Sample}}\n" + tabs);
		assert.ok(entry.issues.some(issue => issue.includes("unsupported tab layout")));
		assert.equal(entry.versionSet, undefined);
	}
});

test("reader choices put Vanilla last and honor explicit links to it", () => {
	const group = { baseLabel: "Vanilla", alternatives: [{ label: "Rework" }, { label: "Expansion" }] };
	assert.deepEqual(readerVersionLabels(group), ["Rework", "Expansion", "Vanilla"]);
	assert.equal(selectReaderVersion(group, ""), "Rework");
	assert.equal(selectReaderVersion(group, "unique-attributes"), "Rework");
	assert.equal(selectReaderVersion(group, "vanilla"), "Vanilla");
	assert.equal(selectReaderVersion(group, "Expansion"), "Expansion");
	assert.equal(selectReaderVersion({ ...group, baseLabel: "Original" }, ""), "Original");
	assert.equal(selectReaderVersion(undefined, ""), undefined);
});

test("official Civilization V branches credit Firaxis and keep custom authors separate", async () => {
	const wiki = `<tabber>
Vanilla =
{{Civs|title=The Netherlands|leader=William}}
The Netherlands led by William are a civilization available in vanilla Civilization V.
|-|With Rework =
{{Civs|title=The Netherlands|leader=William}}
The Netherlands led by William are a custom civilization by Orangechrisy. It is a rework of the Firaxis civilization.
</tabber>
== Full Credits List (Rework) ==
* ''Orangechrisy'': Author
* ''Firaxis'': Original Author`;
	const entry = await createPediaEntryFromWikiMarkup(wiki);
	assert.deepEqual(entry.authors, ["Firaxis"]);
	assert.deepEqual(entry.credits, [{ name: "Firaxis", role: "Author" }]);
	const rework = viewPediaVersion(entry, "With Rework");
	assert.deepEqual(rework.authors, ["Orangechrisy"]);
	assert.deepEqual(rework.credits[1], { name: "Firaxis", role: "Original Author" });
	const round = await createPediaEntryFromWikiMarkup(renderWikiMarkupFromEntry(entry));
	assert.deepEqual(round.credits, entry.credits);
	assert.deepEqual(viewPediaVersion(round, "With Rework").authors, ["Orangechrisy"]);
});

test("revision credits do not replace the official civilization's author", async () => {
	const entry = await createPediaEntryFromWikiMarkup(`{{Civs|title=Sweden|leader=Gustavus Adolphus}}
Sweden led by Gustavus Adolphus is a civilization available in vanilla Civilization V.
== Full Credits List (JFD Revision) ==
'''Author:''' JFD
* ''JFD'': Author
* ''Janboruta'': Art`);
	assert.deepEqual(entry.authors, ["Firaxis"]);
	assert.deepEqual(entry.credits, [
		{ name: "Firaxis", role: "Author" },
		{ name: "JFD", role: "Revision Author" },
		{ name: "Janboruta", role: "Art" },
	]);
});
