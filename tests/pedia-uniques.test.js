import assert from "node:assert/strict";
import test from "node:test";
import { buildUniquePages, uniqueEntryHref, UNIQUE_INDEX } from "../src/lib/utils/pediaUniques.js";

const entry = { slug: "holland", title: "Holland", uniques: [
	{ name: "Guard", slot: "Unique Unit", replaces: "Knight | Cuirassier | KNIGHT" },
	{ name: "Polder", slot: "unique improvement", replaces: "" },
] };

test("replacement pages use the current fields and list multi-target uniques once per target", () => {
	const pages = buildUniquePages([entry]);
	assert.equal(pages.get(UNIQUE_INDEX + "/units").rows.length, 1);
	for (const label of ["knight", "cuirassier"]) assert.equal(pages.get(UNIQUE_INDEX + "/units/" + label).rows[0].unique.name, "Guard");
	assert.equal(pages.get(UNIQUE_INDEX + "/improvements").children.length, 0);
	const updated = { ...entry, uniques: [{ ...entry.uniques[1], replaces: "Farm" }] };
	const rebuilt = buildUniquePages([updated]);
	assert.equal(rebuilt.has(UNIQUE_INDEX + "/units/knight"), false);
	assert.equal(rebuilt.get(UNIQUE_INDEX + "/improvements/farm").rows.length, 1);
	assert.equal(buildUniquePages([]).size, 1);
});

test("version-specific replacements link to the correct reader version and shared uniques appear once", () => {
	const versionSet = { baseLabel: "Vanilla", alternatives: [{ label: "Mod rework", overrides: {
		uniques: [{ ...entry.uniques[0], replaces: "Lancer" }, entry.uniques[1]],
	} }] };
	const pages = buildUniquePages([{ ...entry, versionSet }]);
	const path = "/modded-civs-pedia/civilizations/holland";
	assert.equal(uniqueEntryHref(pages.get(UNIQUE_INDEX + "/units/lancer").rows[0]), path + "#Mod_rework");
	assert.equal(uniqueEntryHref(pages.get(UNIQUE_INDEX + "/units/knight").rows[0]), path + "#Vanilla");
	const improvements = pages.get(UNIQUE_INDEX + "/improvements");
	assert.equal(improvements.rows.length, 1);
	assert.deepEqual(improvements.rows[0].versions, ["Mod rework", "Vanilla"]);
});
