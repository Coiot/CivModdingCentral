import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import initSqlJs from "sql.js";
import { civilizationExamples, combinedCivilizationSql, civilizationWalkthrough } from "../src/lib/data/schemaCivilizationExamples.js";
import { sqlExamples } from "../src/lib/data/schemaSqlExamples.js";
import { starterFilesFor, starterModel } from "../src/lib/generators/generatorFiles.js";
import { newProject } from "../src/lib/generators/generatorProject.js";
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
	const civ = "CIVILIZATION_SHAMBHALA", leader = "LEADER_MAITREYA", trait = "TRAIT_SHAMBHALA_UA";
	const guard = "UNIT_SHAMBHALA_LOTUS_GUARD", hall = "BUILDING_SHAMBHALA_KALACHAKRA_HALL";
	const washington = ["CIVILIZATION_AMERICA", "LEADER_WASHINGTON", 7];
	const swordsman = ["UNIT_SWORDSMAN", 14, 75, 1];
	const names = [
		["City", "TXT_KEY_CITY_NAME_SHAMBHALA_01"], ["City", "TXT_KEY_CITY_NAME_SHAMBHALA_02"],
		["City", "TXT_KEY_CITY_NAME_SHAMBHALA_03"], ["Spy", "TXT_KEY_SPY_NAME_SHAMBHALA_01"], ["Spy", "TXT_KEY_SPY_NAME_SHAMBHALA_02"],
	];
	const expected = {
		"civ-create": { changes: 2, before: [], rows: [[civ, "ARTSTYLE_SOUTH_AMERICA", "TXT_KEY_CIVILIZATION_SHAMBHALA_SHORT_DESC"]] },
		"civ-leader": { changes: 52, before: [washington], rows: [[civ, leader, 7], washington] },
		"civ-trait": { changes: 2, before: [], rows: [[leader, trait, 15]] },
		"civ-names": { changes: 5, before: [], rows: names },
		"civ-start": { changes: 3, before: [], rows: [["UNITCLASS_SETTLER", 1], ["BUILDINGCLASS_PALACE", 1], ["TECH_AGRICULTURE", 1]] },
		"civ-bias": { changes: 1, before: [], rows: [[civ, "REGION_HILLS"]] },
		"civ-unit": { changes: 9, before: [swordsman], rows: [swordsman, [guard, 16, 75, 1]] },
		"civ-secondary": { changes: 5, before: [], rows: [[hall, "YIELD_CULTURE", 2], [hall, "YIELD_FAITH", 1]] },
		"civ-all": { changes: 79, before: [], rows: [
			["1. Civilization", civ, "ARTSTYLE_SOUTH_AMERICA"], ["2. Leader", leader, "Boldness 7"],
			["3. Ability", trait, "15% Great Person rate"], ...names.map(([type, key]) => ["4. Names", key, type]),
			["5. Start", "UNITCLASS_SETTLER", "Count 1"], ["5. Start", "BUILDINGCLASS_PALACE", "Free building"],
			["5. Start", "TECH_AGRICULTURE", "Free tech"], ["6. Start bias", "REGION_HILLS", "Preferred region"],
			["7. Unique unit", guard, "Strength 16"], ["8. Unique building", hall, "2 YIELD_CULTURE"], ["8. Unique building", hall, "1 YIELD_FAITH"],
		] },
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
	for (const { id, setup, script, check } of sqlExamples) {
		const start = setup ? buildSchemaDatabase(SQL, data("sql"), tables, setup) : snapshot;
		const { changes, results, comparisonError } = runSchemaSql(SQL, start, script, check, true);
		assert.equal(comparisonError, undefined, id);
		assert.equal(changes, expected[id].changes, id);
		assert.deepEqual(results[0].before?.rows, expected[id].before, id);
		assert.deepEqual(results[0].rows, expected[id].rows, id);
		if (setup === undefined && script.startsWith("INSERT")) {
			const twice = run(script + "\n" + script, check);
			assert.equal(twice.changes, changes, id);
			assert.deepEqual(twice.results[0].rows, expected[id].rows, id);
		}
	}
});

test("the suggested edits work together and leave test queries out of the mod", () => {
	const edits = {};
	function change(id, from, to) {
		const step = civilizationExamples.find((item) => item.id === id);
		assert.ok(step.script.includes(from), id);
		edits[id] = { script: step.script.replace(from, to), check: "SELECT 99;" };
	}
	change("civ-create", "CIVILIZATION_AZTEC", "CIVILIZATION_ROME");
	change("civ-leader", "'LEADER_MAITREYA', 7", "'LEADER_MAITREYA', 4");
	change("civ-trait", ", 15,", ", 25,");
	change("civ-names", "SHAMBHALA_03');", "SHAMBHALA_03'),\n    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_CITY_NAME_SHAMBHALA_04');");
	change("civ-start", "'UNITCLASS_SETTLER', 1", "'UNITCLASS_SETTLER', 2");
	change("civ-bias", "REGION_HILLS", "REGION_FOREST");
	change("civ-unit", "Combat + 2", "Combat + 3");
	change("civ-secondary", "'YIELD_FAITH', 1", "'YIELD_FAITH', 2");
	const sql = combinedCivilizationSql(edits);
	assert.doesNotMatch(sql, /SELECT 99/);
	const { rows } = run(sql, civilizationExamples.at(-1).check).results[0];
	for (const value of ["ARTSTYLE_GRECO_ROMAN", "Boldness 4", "25% Great Person rate", "TXT_KEY_CITY_NAME_SHAMBHALA_04",
		"Count 2", "REGION_FOREST", "Strength 17", "2 YIELD_FAITH"]) {
		assert.ok(rows.some((row) => row.includes(value)), value);
	}
});

test("the walkthrough fits the default Civilization Starter files and keeps the stock AI, upgrade and art links", () => {
	const model = starterModel(newProject().starter);
	const { identity, primary, secondary } = model;
	const { files } = starterFilesFor(model);
	const file = (id) => files.find((item) => item.id === id).code;
	const sql = combinedCivilizationSql();
	const text = file("game-text");
	for (const [, key] of sql.matchAll(/'(TXT_KEY_\w+)'/g)) {
		assert.ok(text.includes('Tag="' + key + '"') || text.includes('Tag="' + key + '_HEADING_1"'), key);
	}
	const db = new SQL.Database(snapshot);
	try {
		db.run(sql);
		db.run(file("art-defines"));
		const rows = (query) => db.exec(query)[0]?.values;
		assert.deepEqual(rows(`SELECT c.Type, l.Type, u.Type, b.Type
			FROM Civilizations c
			JOIN PlayerColors pc ON pc.Type = c.DefaultPlayerColor
			JOIN Leaders l ON l.IconAtlas = c.IconAtlas AND l.PortraitIndex = 1
			JOIN Units u ON u.IconAtlas = c.IconAtlas AND u.PortraitIndex = 2
			JOIN Buildings b ON b.IconAtlas = c.IconAtlas AND b.PortraitIndex = 3
			JOIN IconTextureAtlases a ON a.Atlas = c.IconAtlas AND a.IconSize = 256
			WHERE c.Type = '${identity.civType}'`), [[identity.civType, identity.leaderType, primary.type, secondary.type]]);
		assert.deepEqual(rows(`SELECT UnitClassType FROM Unit_ClassUpgrades WHERE UnitType = '${primary.type}'`), [["UNITCLASS_LONGSWORDSMAN"]]);
		assert.deepEqual(rows(`SELECT COUNT(*) FROM Leader_Flavors WHERE LeaderType = '${identity.leaderType}'`), [[38]]);
		assert.deepEqual(rows("SELECT YieldType, Yield FROM Building_YieldChanges WHERE BuildingType = 'BUILDING_MONUMENT'"), [["YIELD_CULTURE", 2]]);
	} finally {
		db.close();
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
	assert.throws(() => run("SELECT 'a;b';\n\n-- comment\n/* another\ncomment */\nSELECT missing FROM Units;"), /Statement 2 starts on line 6, .*missing/);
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

test("all walkthrough steps use the Starter project IDs for each second unique type", () => {
	for (const kind of ["unit", "building", "improvement"]) {
		const starter = { civ: "王国", leader: "D’Arcy", unit: "Élite Guard", second: "雲", kind, ids: { civ: "RIVER_REALM", second: "CLOUD" } };
		const { identity, primary, secondary } = starterModel(starter);
		const { civilizationExamples: lessons, combinedCivilizationSql: combine } = civilizationWalkthrough(starter);
		assert.doesNotMatch(JSON.stringify(lessons), /SHAMBHALA|MAITREYA|LOTUS_GUARD|KALACHAKRA_HALL/i);
		for (const { script, setup, check } of lessons) {
			const result = run((setup || "") + "\n" + script, check).results[0];
			assert.ok(result.rows.length);
		}
		const report = run(combine(), lessons.at(-1).check).results[0].rows;
		for (const key of [identity.civType, identity.leaderType, identity.traitType, primary.type, secondary.type]) {
			assert.ok(report.some((row) => row.includes(key)), key);
		}
		assert.ok(report.flat().every(value => value != null), kind);
	}
});
