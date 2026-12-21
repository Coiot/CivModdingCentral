import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import initSqlJs from "sql.js";
import { sqlExamples } from "../src/lib/data/schemaSqlExamples.js";
import { indexTable } from "../src/lib/utils/schemaReference.js";
import { buildSchemaDatabase, runSchemaSql, tableQuery } from "../src/lib/utils/schemaSql.js";

const data = (file) => readFileSync(new URL("../src/lib/data/civ-schema." + file, import.meta.url), "utf8");
const { tables, stats } = JSON.parse(data("json"));
const SQL = await initSqlJs();
const snapshot = buildSchemaDatabase(SQL, data("sql"), tables);
const run = (sql, check) => runSchemaSql(SQL, snapshot, sql, check);

test("SQLite matches the bundled tables, including empty tables and defaults", () => {
	const db = new SQL.Database(snapshot);
	try {
		assert.deepEqual(db.exec("PRAGMA integrity_check")[0].values, [["ok"]]);
		const counts = db.exec("SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
		assert.equal(counts[0].values[0][0], stats.tableCount);
		for (const table of tables) {
			const columns = db.exec('PRAGMA table_info("' + table.name + '")')[0].values;
			assert.deepEqual(columns.map((c) => [c[1], c[4]]), table.columns.map((c) => [c.name, c.defaultValue]), table.name);
			assert.equal(db.exec('SELECT count(*) FROM "' + table.name + '"')[0].values[0][0], table.rowCount, table.name);
			const sample = db.exec(tableQuery(indexTable(table), table.rows[0]));
			assert.equal(sample.length, table.rowCount ? 1 : 0, table.name);
		}
	} finally {
		db.close();
	}
});

test("the selected row can be queried, patched, joined and checked without changing the next run", () => {
	const units = indexTable(tables.find((table) => table.name === "Units"));
	const archer = units.rows.find((row) => row.Type === "UNIT_ARCHER");
	const query = tableQuery(units, archer);
	const change = "UPDATE Units SET Cost = Cost + 5 WHERE Type = 'UNIT_ARCHER';";
	const check = "SELECT u.Cost, t.Type FROM Units u JOIN Technologies t ON u.PrereqTech = t.Type WHERE u.Type = 'UNIT_ARCHER';";
	const { statements, changes, results } = run(query + "\n" + change, check);
	assert.equal(statements, 2);
	assert.equal(changes, 1);
	assert.equal(results[0].rows.length, 1);
	assert.equal(results[0].rows[0][results[0].columns.indexOf("Cost")], archer.Cost);
	assert.deepEqual(results[1].rows, [[archer.Cost + 5, "TECH_ARCHERY"]]);
	assert.deepEqual(run(check).results[0].rows, [[archer.Cost, "TECH_ARCHERY"]]);
	assert.equal(run("DELETE FROM Units WHERE Type = 'UNIT_MISSING';").changes, 0);
});

test("every SQL example produces its advertised results and leaves comparison rows alone", () => {
	const food = (wheat) => [["RESOURCE_BANANA", 1], ["RESOURCE_DEER", 1], ["RESOURCE_WHEAT", wheat]];
	const production = (mine) => [["IMPROVEMENT_MANUFACTORY", 1], ["IMPROVEMENT_MINE", mine], ["IMPROVEMENT_QUARRY", 1]];
	const culture = (value) => ["BUILDING_LIBRARY", "BUILDING_PAPER_MAKER", "BUILDING_ROYAL_LIBRARY"].map((type) => [type, value]);
	const iron = (swordsman) => [
		["UNIT_BARBARIAN_SWORDSMAN", 0], ["UNIT_IROQUOIAN_MOHAWKWARRIOR", 0], ["UNIT_KRIS_SWORDSMAN", 1],
		["UNIT_ROMAN_LEGION", 1], ["UNIT_SWORDSMAN", swordsman],
	];
	const agriculture = ["CIVILIZATION_ROME", "TECH_AGRICULTURE"];
	const romanUnits = [["UNITCLASS_CATAPULT", "UNIT_ROMAN_BALLISTA"], ["UNITCLASS_SWORDSMAN", "UNIT_ROMAN_LEGION"]];
	const faith = (bonus) => [["BUILDINGCLASS_SHRINE", bonus], ["BUILDINGCLASS_TEMPLE", bonus]];
	const expected = {
		"units-by-era": { changes: 0, rows: [
			["UNIT_ARCHER", 40, "TECH_ARCHERY"], ["UNIT_TRIREME", 45, "TECH_SAILING"], ["UNIT_WORKBOAT", 50, "TECH_SAILING"],
			["UNIT_CHARIOT_ARCHER", 56, "TECH_THE_WHEEL"], ["UNIT_SPEARMAN", 56, "TECH_BRONZE_WORKING"],
			["UNIT_CARAVAN", 75, "TECH_ANIMAL_HUSBANDRY"], ["UNIT_CARGO_SHIP", 100, "TECH_SAILING"],
		] },
		"unique-units": { changes: 0, rows: [["UNIT_ROMAN_BALLISTA", "UNIT_CATAPULT"], ["UNIT_ROMAN_LEGION", "UNIT_SWORDSMAN"]] },
		"leader-trait": { changes: 0, rows: [["CIVILIZATION_EGYPT", "LEADER_RAMESSES", "TRAIT_WONDER_BUILDER"]] },
		"archer-cost": { changes: 1, before: [["UNIT_ARCHER", 40]], rows: [["UNIT_ARCHER", 45]] },
		"granary-wheat": { changes: 1, before: food(1), rows: food(2) },
		"mine-production": { changes: 1, before: production(1), rows: production(2) },
		"wonder-bonus": { changes: 1, before: [["TRAIT_WONDER_BUILDER", 20]], rows: [["TRAIT_WONDER_BUILDER", 25]] },
		"policy-faith": { changes: 2, before: faith(1), rows: faith(2) },
		"barbarian-xp": { changes: 1, before: [["BARBARIAN_MAX_XP_VALUE", 30]], rows: [["BARBARIAN_MAX_XP_VALUE", 60]] },
		"warrior-promotion": { changes: 1, before: [], rows: [["UNIT_WARRIOR", "PROMOTION_DRILL_1"]] },
		"free-tech": { changes: 1, before: [agriculture], rows: [agriculture, ["CIVILIZATION_ROME", "TECH_MINING"]] },
		"library-culture": { changes: 3, before: culture(0), rows: culture(1) },
		"swordsman-iron": { changes: 1, before: iron(1), rows: iron(0) },
		"rome-bowman": { changes: 1, before: romanUnits, rows: [["UNITCLASS_ARCHER", "UNIT_BABYLONIAN_BOWMAN"], ...romanUnits] },
		"copy-yields": { changes: 3, before: [], rows: food(1).map(([resource, value]) => [resource, "YIELD_FOOD", value]) },
	};
	assert.deepEqual(sqlExamples.map(({ id }) => id).sort(), Object.keys(expected).sort());
	for (const { id, script, check } of sqlExamples) {
		const { changes, results, comparisonError } = runSchemaSql(SQL, snapshot, script, check, true);
		assert.equal(comparisonError, undefined, id);
		assert.equal(changes, expected[id].changes, id);
		assert.deepEqual(results[0].before?.rows, expected[id].before, id);
		assert.deepEqual(results[0].rows, expected[id].rows, id);
		if (script.startsWith("INSERT")) {
			const twice = run(script + "\n" + script, check);
			assert.equal(twice.changes, changes, id);
			assert.deepEqual(twice.results[0].rows, expected[id].rows, id);
		}
	}
});

test("a check on a newly created table keeps its result even when comparison is unavailable", () => {
	const { comparisonError, results } = runSchemaSql(SQL, snapshot, "CREATE TABLE ModData AS SELECT 42 AS Cost;", "SELECT Cost FROM ModData;", true);
	assert.match(comparisonError, /Test query 1 .*no such table: ModData/);
	assert.equal(results[0].before, undefined);
	assert.deepEqual(results[0].rows, [[42]]);
});

test("SQLite parses triggers and quoted semicolons and reports failed statements", () => {
	const { results, changes } = run(`
		CREATE TEMP TABLE Log(value);
		CREATE TEMP TRIGGER note AFTER DELETE ON Units BEGIN
			INSERT INTO Log VALUES ('removed; ' || old.Type);
		END;
		DELETE FROM Units WHERE Type = 'UNIT_ARCHER';
		SELECT value, NULL, '', 0 FROM Log;
	`);
	assert.deepEqual(results[0].rows, [["removed; UNIT_ARCHER", null, "", 0]]);
	assert.equal(changes, 2);
	assert.throws(() => run("SELECT 'a;b';\n\n-- comment\n/* another\ncomment */\nSELECT missing FROM Units;"), /Statement 2 starts on line 6 .*missing/);
	assert.throws(() => run("SELECT 1; INSERT INTO Units (Type) VALUES ('UNIT_ARCHER');"), /Statement 2 .*UNIQUE.*Units.Type/);
	assert.throws(() => run("DROP TABLE Units; SELECT * FROM Units"), /Statement 2 .*no such table/);
	assert.throws(() => run("SELECT 1", "DELETE FROM Units"), /Test query 1 .*readonly/);
	assert.throws(() => run("-- Just a comment"), /Enter a SQL statement/);
	assert.deepEqual(run("SELECT total_changes(), changes(), last_insert_rowid()").results[0].rows, [[0, 0, 0]]);
});

test("previews preserve empty results and duplicate columns, bound large outputs, and continue to the next statement", () => {
	const { results } = run("SELECT Type, Type FROM Units WHERE 0; SELECT * FROM Units CROSS JOIN Buildings; SELECT 42;");
	assert.deepEqual(results[0].columns, ["Type", "Type"]);
	assert.deepEqual(results[0].rows, []);
	assert.ok(results[1].truncated);
	assert.ok(results[1].rows.length * results[1].columns.length <= 5000);
	assert.deepEqual(results[2].rows, [[42]]);
	const many = run(Array.from({ length: 10 }, (_, i) => "SELECT " + i + ";").join(""));
	assert.equal(many.omitted, 2);
	assert.deepEqual(many.results.at(-1).rows, [[9]]);
});
