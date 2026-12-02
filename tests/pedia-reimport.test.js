import assert from "node:assert/strict";
import test from "node:test";
import { buildReimportChanges, applyReimportChanges } from "../src/lib/utils/pediaReimport.js";
import { createPediaEntryFromWikiMarkup, normalizePediaEntry, renderWikiMarkupFromEntry } from "../src/lib/utils/moddedCivsPedia.js";

test("partial wiki reimport only changes checked fields and never writes into the baseline", async () => {
	const current = normalizePediaEntry({
		id: "existing", slug: "permanent", title: "Test civ", leader: "Old leader",
		identity: { capital: "Old capital" }, summary: "Hand-edited summary",
		source: { directDownload: "/cmc-download", modFolderName: "Original" },
		presentation: { mapImage: "custom.png", mapImageUrl: "/curated/map.png" },
		meta: { createdAt: "2020-01-01", createdByName: "editor" },
	});
	const markup = "{{Infobox civs\n|title=Test civ\n|leader=New leader\n|capital=New capital\n|image=Other.png\n}}";
	const incoming = normalizePediaEntry(await createPediaEntryFromWikiMarkup(markup));
	const changes = buildReimportChanges(current, incoming);
	const leader = changes.find(c => c.label === "Leader");
	assert.deepEqual(leader.before, ["Old leader"]);
	assert.deepEqual(leader.after, ["New leader"]);
	assert.deepEqual(changes.find(c => c.names?.includes("mapImage")).names, ["mapImage", "mapImageUrl"]);
	assert.deepEqual(applyReimportChanges(current, [leader]), { ...current, leader: "New leader" });
	assert.equal(current.leader, "Old leader");
	assert.deepEqual(buildReimportChanges(current, current), []);
});

test("reordered uniques match by name and replacements can be applied independently of art and text", () => {
	const current = normalizePediaEntry({ uniques: [
		{ name: "A", slot: "unique unit", replaces: "Scout", body: "Curated", art: "a.png", artUrl: "/a.png" },
		{ name: "B", slot: "unique unit", replaces: "Warrior" }, { name: "C", slot: "unique building" },
	] });
	const incoming = normalizePediaEntry({ uniques: [
		{ name: "B", slot: "unique unit", replaces: "Warrior" },
		{ name: "A", slot: "unique unit", replaces: "Archer", body: "Wiki text", art: "b.png", artUrl: "/b.png" },
		{ name: "New ability", slot: "unique ability" },
	] });
	const changes = buildReimportChanges(current, incoming);
	const result = applyReimportChanges(current, changes.filter(c => c.label === "Replaces" || c.addUnique));
	assert.deepEqual(result.uniques.map(u => u.name), ["A", "B", "C", "New ability"]);
	assert.deepEqual(result.uniques[0], { ...current.uniques[0], replaces: "Archer" });
});

test("empty or omitted fields are retained, but an explicit negative mod support flag can be imported", () => {
	const current = normalizePediaEntry({ modSupport: { piety: true, ynaemp: true }, categories: ["Keep me"] });
	const incoming = normalizePediaEntry({ modSupport: { piety: false } });
	const changes = buildReimportChanges(current, incoming);
	assert.deepEqual(applyReimportChanges(current, changes), { ...current, modSupport: { piety: false, ynaemp: true } });
});

test("reviewing an edited export offers wiki edits and preserves draft-only values", async () => {
	const current = normalizePediaEntry({
		title: "Draft civilization", leader: "Draft leader", identity: { capital: "Old capital" },
		source: { wikiPageTitle: "Custom article title", directDownload: "/manual-download" },
		overview: { leader: { url: "https://example.org/lore" } },
	});
	const markup = renderWikiMarkupFromEntry(current);
	const exported = normalizePediaEntry(await createPediaEntryFromWikiMarkup(markup));
	assert.deepEqual(buildReimportChanges(current, exported, exported), []);
	const incoming = normalizePediaEntry(await createPediaEntryFromWikiMarkup(markup.replace("|capital = Old capital", "|capital = New capital")));
	const changes = buildReimportChanges(current, incoming, exported);
	assert.deepEqual(changes.map(change => change.names), [["capital"]]);
	assert.deepEqual(applyReimportChanges(current, changes), { ...current, identity: { ...current.identity, capital: "New capital" } });
});
