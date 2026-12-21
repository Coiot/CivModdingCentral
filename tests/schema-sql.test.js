import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import initSqlJs from "sql.js";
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
