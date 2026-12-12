import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { galleryOrigins } from "../src/lib/data/gameArtGallery.js";

const entries = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
const byId = new Map(entries.map((entry) => [entry.id, entry]));

test("gallery labels are readable and preserve the original atlas coordinates", () => {
	for (const entry of entries) {
		assert.ok(entry.name?.trim(), entry.id);
		assert.doesNotMatch(entry.name, /\[(?:COLOR_|ENDCOLOR|\\?LINK)|^Art Def Unit | Atlas · \d+$/, entry.id);
		assert.ok(galleryOrigins.includes(entry.origin), entry.id);
		if (entry.id.endsWith("]")) assert.equal(entry.atlas + "[" + entry.index + "]", entry.id);
	}
	assert.equal(byId.get("UNIT_ACTION_ATLAS[11]").name, "Delete the Unit");
	assert.equal(byId.get("UNIT_ACTION_GOLD_ATLAS[21]").name, "Construct a Farm");
	assert.equal(byId.get("ABILITY_ATLAS[0]").name, byId.get("PROMOTION_ATLAS[0]").name);
	assert.equal(byId.get("ABILITY_ATLAS[0]").variant, "Shared artwork");
	assert.equal(byId.get("ABILITY_ATLAS[63]").variant, "Unused slot");
	assert.equal(byId.get("POLICY_ATLAS[55]").variant, "Standard");
	assert.equal(byId.get("POLICY_A_ATLAS[55]").variant, "Adopted");
	assert.equal(byId.get("EXPANSIONPATCH_POLICY_ACHIEVED_ATLAS[1]").variant, "Adopted");
});

test("gallery metadata links leaders, civilization artwork, units and wonders across categories", () => {
	const leaders = entries.filter((entry) => entry.category === "Leader scenes");
	for (const leader of leaders) {
		const related = entries.filter((entry) => entry.civilization === leader.detail);
		assert.equal(leader.civilization, leader.detail);
		for (const group of ["Civilization emblems", "Civilizations", "Civilization maps", "Dawn of Man", "Leaders"]) {
			assert.ok(related.some((entry) => entry.group === group && entry.origin === leader.origin), leader.name + " · " + group);
		}
	}
	for (const entry of entries.filter((item) => item.group === "Wonder illustrations")) {
		assert.ok(entry.gameType && entries.some((icon) => icon.group === "World wonders" && icon.gameType === entry.gameType), entry.id);
	}
	for (const id of ["UNIT_ATLAS_1[37]", "UNIT_FLAG_ATLAS[36]", "sv_samurai.dds"]) {
		assert.equal(byId.get(id).civilization, "Japan");
		assert.equal(byId.get(id).gameType, "UNIT_JAPANESE_SAMURAI");
	}
	assert.equal(byId.get("UNIT_FLAG_ATLAS[36]").indexField, "UnitFlagIconOffset");
	assert.equal(byId.get("EXPANSION_SCEN_CIV_SYMBOLS_WHITE_ATLAS[8]").civilization, "Eruch");
	assert.equal(byId.get("EXPANSION_SCEN_CIV_SYMBOLS_WHITE_ATLAS[8]").origin, "Scenario");
	assert.equal(byId.get("pacal").origin, "Gods & Kings");
	assert.equal(byId.get("william").origin, "Gods & Kings");
	assert.equal(byId.get("loading_1.dds").origin, "Brave New World");
	assert.equal(byId.get("expansion/loading_1.dds").origin, "Gods & Kings");
});

test("Great Works credit paintings and identify shared backdrops", () => {
	for (const entry of entries.filter((item) => item.group === "Great Works")) {
		if (entry.id === "greatwriter_background.dds" || entry.id === "greatmusician_background.dds") {
			assert.equal(entry.detail, "Shared backdrop");
			assert.equal(entry.artist, undefined);
		} else {
			assert.ok(entry.artist?.trim(), entry.id);
		}
	}
	assert.equal(byId.get("gw_a_bar_at_the_folies.dds").artist, "Edouard Manet");
	assert.equal(byId.get("gw_the_scream.dds").artist, "Edvard Munch");
});
