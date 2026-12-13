import assert from "node:assert/strict";
import test from "node:test";
import { DDS_SQL_HISTORY_KEY, buildDdsSql, ddsSqlConflicts, groupDdsHistory, mergeDdsHistory, readDdsHistory } from "../src/lib/utils/ddsSql.js";

function row(atlas, iconSize = 64, filename = atlas + "_" + iconSize + ".dds") {
	return { atlas, iconSize, filename, iconsPerRow: 4, iconsPerColumn: 2 };
}

test("DDS SQL copies only the supplied scope, with the latest registration for each atlas size", () => {
	const earlier = row("MOROCCO"), current = row("ROME");
	assert.equal(buildDdsSql([]), "");
	assert.doesNotMatch(buildDdsSql([current]), /MOROCCO/);
	const sql = buildDdsSql([earlier, current, row("ROME", 64, "new.dds"), row("ROME", 256)]);
	assert.match(sql, /\('MOROCCO', 64, 'MOROCCO_64.dds', 4, 2\)/);
	assert.match(sql, /\('ROME', 64, 'new.dds', 4, 2\)/);
	assert.doesNotMatch(sql, /ROME_64/);
	assert.ok(sql.indexOf("ROME_256.dds") < sql.indexOf("new.dds"));
	assert.equal(sql.match(/INSERT INTO IconTextureAtlases/g).length, 1);
});

test("DDS SQL safely quotes text and keeps legacy strategic rows once across sizes", () => {
	const legacy = { strategicViewType: "ART_DEF_TEST", strategicTileType: "Unit", strategicAsset: "O'Brien.dds" };
	const sql = buildDdsSql([
		{...row("KING'S_ATLAS", 32, "King's.dds"), ...legacy},
		{...row("KING'S_ATLAS", 64), ...legacy},
	]);
	assert.ok(sql.includes("'KING''S_ATLAS', 32, 'King''s.dds'"));
	assert.equal(sql.match(/'ART_DEF_TEST', 'Unit', 'O''Brien.dds'/g).length, 1);
});

test("DDS history reads v1 rows with string dimensions and filters invalid records", () => {
	assert.equal(DDS_SQL_HISTORY_KEY, "cmc_dds_sql_history_v1");
	assert.deepEqual(readDdsHistory(null), []);
	assert.throws(() => readDdsHistory("{}"));
	const rows = readDdsHistory(JSON.stringify([null, false, {}, row("Rome", -5), { ...row("Rome"), iconsPerRow: "3", iconSize: "128" }, row("Rome", "2); DELETE")]));
	assert.equal(rows.length, 1);
	assert.equal(rows[0].iconSize, 128);
	assert.equal(rows[0].iconsPerRow, 3);
});

test("DDS SQL history supports search, removal and undo without rolling back a newer conversion", () => {
	const saved = mergeDdsHistory([], [row("ROME", 256), row("ROME"), row("EGYPT", 32, "Thebes.dds")]);
	assert.equal(groupDdsHistory(saved).length, 2);
	assert.equal(groupDdsHistory(saved, " romE ")[0][1].length, 2);
	assert.equal(groupDdsHistory(saved, "thebes")[0][0], "EGYPT");
	assert.equal(groupDdsHistory(saved, "256")[0][1].length, 1);
	assert.equal(groupDdsHistory(saved, "nonexistent").length, 0);
	const restored = mergeDdsHistory(saved, [row("ROME", 64, "updated.dds")]);
	assert.equal(restored.length, 3);
	assert.equal(restored.find(r => r.iconSize === 64).filename, "updated.dds");
	assert.equal(saved.find(r => r.iconSize === 64).filename, "ROME_64.dds");
});

test("DDS conflicts distinguish duplicate queue slots from changed history rows", () => {
	const original = row("CIV_ATLAS");
	const saved = mergeDdsHistory([], [original]);
	assert.deepEqual(ddsSqlConflicts([original, row("CIV_ATLAS", 256)], saved), []);
	assert.equal(ddsSqlConflicts([original, original], saved)[0].duplicate, true);
	assert.equal(ddsSqlConflicts([{...original, iconsPerColumn: 4}], saved)[0].replaces, true);
	const conflicts = ddsSqlConflicts([row("civ_atlas", 64, "changed.dds"), original], saved);
	assert.equal(conflicts.length, 1);
	assert.equal(conflicts[0].duplicate, true);
	assert.equal(conflicts[0].replaces, true);
});
