import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords, splitSqlStatementsWithOffsets } from "../src/lib/utils/modDoctor.js";

function analyze(sql) {
	return analyzeModDoctorRecords([{ path: "Rules/Changes.sql", text: sql }]).compatibility;
}

test("targeted updates and deletes need an outer filter, not an EXISTS check", () => {
	const result = analyze(`
		UPDATE Defines SET Value = 2 WHERE Name = 'EXAMPLE';
		DELETE FROM Units WHERE Type IN (SELECT Type FROM ObsoleteUnits);
		UPDATE OR IGNORE main."Technologies" SET Cost = (SELECT MAX(Cost) FROM Costs WHERE Era = 1)
			WHERE Type = 'TECH_EXAMPLE';
		WITH victims AS (SELECT Type FROM Units WHERE Cost < 0)
			DELETE FROM [Units] WHERE Type IN (SELECT Type FROM victims);
	`);
	assert.deepEqual(result.riskyOverrides, []);
	assert.deepEqual(result.guardWarnings, []);
});

test("only outer WHERE tokens filter the mutation, even with leading comments and quoted targets", () => {
	const result = analyze(`\uFEFF-- prior DELETE FROM Imaginary; WHERE EXISTS (...)
		/* Example: UPDATE NotReal SET Cost = 0; */
		UPDATE /* explanation; */ OR REPLACE main.[Units]
			SET Cost = (SELECT Cost FROM Source WHERE Type = 'UNIT_TEST');
		DELETE /* ignore this WHERE */ FROM "Buildings"; -- WHERE 0
		WITH chosen AS (SELECT Value FROM Costs WHERE Era = 1)
			UPDATE Policies SET Value = (SELECT MAX(Value) FROM chosen)
	`);
	assert.deepEqual(result.riskyOverrides.map(({ action, table, severity }) => [action, table, severity]), [
		["UPDATE", "Units", "high"], ["DELETE FROM", "Buildings", "high"], ["UPDATE", "Policies", "high"],
	]);
	assert.deepEqual(result.guardWarnings, result.riskyOverrides);
});

test("strings, quoted columns, parameters and unrelated SQL commands cannot supply keywords", () => {
	const result = analyze(`
		SELECT 'hello; DELETE FROM Pretend; -- it''s text';
		INSERT INTO Messages (Text) VALUES ('UPDATE Imaginary SET x = 0;');
		WITH x AS (SELECT 1) SELECT 'UPDATE Units SET Cost = 0';
		UPDATE Messages SET Text = 'it''s a WHERE; EXISTS()', "where" = :where,
			[exists] = @where, \`where\` = $where;
		UPDATE "Where" SET "WHERE" = 1;
		DELETE FROM Scratch /* WHERE x */ ;
	`);
	assert.deepEqual(result.riskyOverrides.map(({ table }) => table), ["Messages", "Where", "Scratch"]);
});

test("statement offsets index the original source; masked comments preserve offsets and line breaks", () => {
	const first = `INSERT /* multi\r\n; line */ INTO "A;B" VALUES ('it''s; --data', "a"";b", [x;y], \`x;y\`);`;
	const second = "UPDATE A SET x = '-- /* literal */'";
	const source = `\uFEFF -- documentation;\r\n ; ${first} -- next;\n ${second} /* trailing; */`;
	const entries = [...splitSqlStatementsWithOffsets(source)];
	assert.deepEqual(entries.map(({ statement }) => statement), [first, second]);
	for (const { statement, code, start, end } of entries) {
		assert.equal(start, source.indexOf(statement));
		assert.equal(source.slice(start, end), statement);
		assert.equal(code.length, statement.length);
	}
	assert.equal(entries[0].code, first.replace("/* multi\r\n; line */", "        \r\n         "));
	assert.equal(entries[1].code, second);
	assert.deepEqual([...splitSqlStatementsWithOffsets("; -- ;\n/* ; */")], []);
});

test("a trigger body is one DDL statement; a following top-level mutation is still checked", () => {
	const trigger = `CREATE TEMP TRIGGER t AFTER INSERT ON Units BEGIN
		UPDATE Log SET Value = CASE WHEN NEW.Cost > 0 THEN 1 ELSE 0 END;
		DELETE FROM Log WHERE Value = 0;
	END;`;
	const sql = trigger + "\nDELETE FROM Units;";
	assert.deepEqual([...splitSqlStatementsWithOffsets(sql)].map(({ statement }) => statement), [trigger, "DELETE FROM Units;"]);
	assert.deepEqual(analyze(sql).riskyOverrides.map(({ table }) => table), ["Units"]);
});
