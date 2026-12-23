import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildUpgradeLines } from "../src/lib/utils/unitUpgradeLines.js";

test("CBRX-S5 contains the playable rebuilt research graph and its mod unlocks", () => {
	const { eras, technologies, prereqs } = JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url)));
	const byType = new Map(technologies.map(t => [t.Type, t]));
	assert.equal(byType.size, 125);
	assert.equal(eras.length, 10);
	assert.equal(prereqs.length, 212);
	assert.equal(byType.has("TECH_STEALTH"), false);
	assert.equal(byType.get("TECH_OPTICS").Era, "ERA_ANCIENT");
	assert.ok(byType.get("TECH_JFD_CODE_OF_LAWS").effects.includes("Governments"));
	assert.equal(byType.get("TECH_FUTURE_TECH").Era, "ERA_FW_FUTURE");
	for (const {TechType, PrereqTech} of prereqs) assert.ok(byType.get(PrereqTech).GridX < byType.get(TechType).GridX);
	assert.equal(technologies.filter(t => !prereqs.some(p => p.TechType === t.Type)).length, 6);
	assert.ok(technologies.some(t => t.unlockGroups.some(g => g.items.some(i => i.label === "Chimera (requires Pholus Mutagen)"))));
});

test("Season Six techs include the live preset's costs, prerequisites and unlock requirements", () => {
	const { technologies, eras, prereqs, previews, researchPercent, packageCount } =
		JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s6-tech-tree.json", import.meta.url)));
	const byType = new Map(technologies.map(tech => [tech.Type, tech]));
	assert.equal(packageCount, 31);
	assert.equal(byType.size, 125);
	assert.equal(eras.length, 10);
	assert.equal(prereqs.length, 212);
	assert.equal(byType.has("TECH_STEALTH"), false);
	assert.equal(byType.get("TECH_OPTICS").Cost * researchPercent / 100, 340);
	assert.ok(byType.get("TECH_FUTURE_TECH").effects.includes("Can grant Hovertanks, XCOM Squads or Battlesuits"));
	for (const { TechType, PrereqTech } of prereqs) {
		assert.ok(byType.get(PrereqTech).GridX < byType.get(TechType).GridX);
	}
	const unlocks = technologies.flatMap(tech => tech.unlockGroups.flatMap(group => group.items));
	assert.ok(unlocks.some(({ label }) => label === "Drone Hive (requires Mnemosyne Facility)"));
	assert.ok(unlocks.every(({ rawType }) => previews[rawType]?.stats.length || previews[rawType]?.description));
	assert.ok(!unlocks.some(({ rawType }) => rawType === "BUILD_ARCHAEOLOGY_DIG"));
});

test("Season Six unit paths keep both development branches and current resource requirements", () => {
	const { unitUpgrades: units } =
		JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s6-tech-tree.json", import.meta.url)));
	const lines = buildUpgradeLines(units);
	assert.equal(Object.keys(units).length, 93);
	assert.deepEqual(lines.flatMap(line => line.nodes.map(node => node.id)).sort(), Object.keys(units).sort());
	assert.deepEqual(lines.flatMap(line => line.edges.map(({ from, to }) => [from.id, to.id])).sort(),
		Object.entries(units).flatMap(([id, unit]) => unit.next.map(target => [id, target])).sort());
	assert.deepEqual(units.UNIT_MECHANIZED_INFANTRY.next.map(id => units[id].gate).sort(),
		["Mnemosyne Facility", "Pholus Mutagen"]);
	assert.equal(units.UNIT_MODERN_ARMOR.productionFallback, true);
	assert.deepEqual(units.UNIT_NUCLEAR_SUBMARINE.resources, [{ type: "RESOURCE_ALUMINUM", amount: 1, name: "Aluminum" }]);
	assert.deepEqual(units.UNIT_FW_AIRBORNE_FORCES.next, ["UNIT_XCOM_SQUAD"]);
});

test("every CBRX unlock has gameplay details, including mod requirements and worker yields", () => {
	const { technologies, previews } = JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url)));
	for (const tech of technologies) {
		for (const group of tech.unlockGroups) {
			for (const { rawType } of group.items) {
				const preview = previews[rawType];
				assert.ok(preview && (preview.description || preview.stats.length), rawType);
				assert.doesNotMatch(preview.description, /TXT_KEY_|\[ICON_/);
			}
		}
	}
	assert.match(previews.UNIT_FW_BIOTROOPER.description, /Pholus Mutagen/);
	assert.ok(previews.BUILD_FW_INDUSTRIAL_COMPLEX.stats.includes("Base yields: +2 Production"));
	assert.ok(previews.BUILD_PASTURE.stats.some(line => line.includes("Horses")));
});

test("CBRX wonder unlocks show the Season 5 governments, titles and balance", () => {
	const { technologies, previews } = JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url)));
	const wonders = technologies.flatMap(tech => tech.unlockGroups.filter(g => g.id === "W")
		.flatMap(g => g.items.map(item => ({ ...item, tech: tech.Type }))));
	assert.equal(wonders.length, 103);
	assert.equal(new Set(wonders.map(item => item.rawType)).size, 103);
	const historic = wonders.filter(item => item.government && !item.rawType.startsWith("BUILDING_FW_"));
	assert.equal(historic.length, 33);
	for (const item of historic) {
		assert.match(previews[item.rawType].description, /one historical government wonder per game/);
	}
	for (const [type, tech, government, leaderTitle] of [
		["BUILDING_ITSUKUSHIMA", "TECH_THEOLOGY", "Taira Chancellorship", "Daijō-daijin"],
		["BUILDING_LEANING_TOWER", "TECH_PRINTING_PRESS", "Pisan Commune", "Prior of the Elders"],
		["BUILDING_TAKTSANG", "TECH_THEOLOGY", "Chösi Nyiden", "Desi"],
		["BUILDING_JFD_CAIRO_CITADEL", "TECH_CHIVALRY", "Mamluk Sultanate", "Sultan / Sultana"],
	]) {
		assert.ok(wonders.some(w => w.rawType === type && w.tech === tech && w.government === government && w.leaderTitle === leaderTitle), type);
	}
	assert.ok(previews.BUILDING_JFD_HOFBURG_PALACE.stats.includes("Production cost: 500"));
	assert.ok(previews.BUILDING_SHWEDAGON.stats.includes("Production cost: 350"));
	assert.match(previews.BUILDING_PARTHENON.description, /\+1 Great Artist point/);
	assert.match(previews.BUILDING_KREMLIN.description, /\+50% Production toward armored units and \+25% Production toward siege units/);
	assert.ok(previews.BUILDING_GOBEKLI.stats.includes("Available from game start"));
	assert.ok(!wonders.find(w => w.rawType === "BUILDING_STONE_TOWN").government);
	const future = wonders.filter(item => item.government && item.rawType.startsWith("BUILDING_FW_"));
	assert.equal(future.length, 14);
	for (const item of [...historic, ...future]) {
		const { stats, description } = previews[item.rawType];
		assert.doesNotMatch([description, ...stats].join(" "), /leader title|state name|political adjective/i, item.rawType);
	}
});
