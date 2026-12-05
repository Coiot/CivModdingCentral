import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildUpgradeLines } from "../src/lib/utils/unitUpgradeLines.js";

const catalog = JSON.parse(readFileSync(new URL("../src/lib/data/unit-upgrade-paths.json", import.meta.url)));

test("unit and combat class references resolve to their exact base schema rows across rulesets", () => {
	const { tables } = JSON.parse(readFileSync(new URL("../src/lib/data/civ-schema.json", import.meta.url)));
	const rowMap = name => new Map(tables.find(table => table.name === name).rows.map((row, i) => [row.Type, i]));
	const units = rowMap("Units");
	const classes = rowMap("UnitCombatInfos");
	for (const ruleset of Object.values(catalog)) {
		for (const [type, unit] of Object.entries(ruleset)) {
			assert.equal(unit.schemaRow, units.get(type), type);
			if (unit.combatClass) assert.equal(unit.combatClass.schemaRow, classes.get(unit.combatClass.type), type);
		}
	}
	assert.equal(catalog.cbrx.UNIT_BAZOOKA.combatClass.type, "UNITCOMBAT_ARCHER");
	assert.equal(catalog.cbrx.UNIT_FW_BIOTROOPER.schemaRow, undefined);
});

test("each ruleset charts every military unit and upgrade exactly once, including isolated units", () => {
	for (const units of Object.values(catalog)) {
		const lines = buildUpgradeLines(units);
		assert.deepEqual(lines.flatMap(line => line.nodes.map(n => n.id)).sort(), Object.keys(units).sort());
		const chartEdges = [];
		for (const line of lines) {
			if (line.standalone) continue;
			const slots = new Set(line.nodes.map(n => [n.col, n.row].join(",")));
			assert.equal(slots.size, line.nodes.length);
			for (const { from, to } of line.edges) {
				assert.ok(from.col < to.col);
				chartEdges.push([from.id, to.id]);
			}
		}
		assert.deepEqual(chartEdges.sort(), Object.entries(units).flatMap(([id, u]) => u.next.map(target => [id, target])).sort());
	}
});

test("ruleset changes preserve real branches, convergences and standalone wonder units", () => {
	const { base, enlightenment, cbrx } = catalog;
	assert.deepEqual(base.UNIT_MUSKETMAN.next, ["UNIT_RIFLEMAN"]);
	assert.deepEqual(enlightenment.UNIT_MUSKETMAN.next, ["UNIT_EE_LINE_INFANTRY"]);
	assert.deepEqual(base.UNIT_SCOUT.next, []);
	assert.deepEqual(enlightenment.UNIT_SCOUT.next, ["UNIT_EE_EXPLORER"]);
	assert.deepEqual(cbrx.UNIT_MECHANIZED_INFANTRY.next.map(id => cbrx[id].gate).sort(), ["Mnemosyne", "Pholus Mutagen"]);
	assert.deepEqual(cbrx.UNIT_FW_AIRBORNE_FORCES.next, cbrx.UNIT_FW_SPEC_FORCES.next);
	assert.deepEqual(cbrx.UNIT_FW_SPEC_FORCES.next, ["UNIT_XCOM_SQUAD"]);
	assert.deepEqual(cbrx.UNIT_FW_BIOTROOPER.next, []);
	assert.equal(cbrx.UNIT_FW_TREX.gate, "Jurassic Park");
});

test("every upgrade card has a flag and each resource cost has a local icon in its ruleset", () => {
	const sheet = readFileSync(new URL("../src/lib/assets/tech-tree/unit-flags.png", import.meta.url));
	const slots = sheet.readUInt32BE(16) / 32;
	assert.equal(sheet.readUInt32BE(20), 32);
	const icons = JSON.parse(readFileSync(new URL("../src/lib/assets/tech-tree/index.json", import.meta.url)));
	for (const [dataset, units] of Object.entries(catalog)) {
		for (const [id, unit] of Object.entries(units)) {
			assert.ok(Number.isInteger(unit.flag) && unit.flag >= 0 && unit.flag < slots, id);
			for (const { type, name, amount } of unit.resources || []) {
				assert.ok(name && amount > 0 && (icons[dataset][type] ?? icons.base[type]) != null, id);
			}
		}
	}
	assert.equal(catalog.base.UNIT_NUCLEAR_MISSILE.resources[0].amount, 2);
});

test("paradrop distances follow the free promotions in each ruleset", () => {
	const { base, enlightenment, cbrx } = catalog;
	assert.equal(base.UNIT_PARATROOPER.paradrop, 9);
	assert.equal(enlightenment.UNIT_PARATROOPER.paradrop, 9);
	assert.equal(cbrx.UNIT_PARATROOPER.paradrop, 15);
	assert.equal(cbrx.UNIT_FW_AIRBORNE_FORCES.paradrop, 20);
	assert.equal(cbrx.UNIT_XCOM_SQUAD.paradrop, 40);
	assert.equal(cbrx.UNIT_WARRIOR.paradrop, undefined);
});
