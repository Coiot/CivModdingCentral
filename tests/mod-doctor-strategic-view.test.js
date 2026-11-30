import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";

const header = "INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType, Asset) VALUES";
const row = "('ART_DEF_UNIT_Test', 'Unit', 'test.dds')";
const issues = (records) => analyzeModDoctorRecords(records).compatibility.artAudioIssues
	.filter((issue) => issue.summary.startsWith("Strategic view key "));
const sql = (text, path = "Mod/Art.sql") => ({ path, text });
const xml = (text, path = "Mod/Art.xml") => ({ path, text });

test("SV duplicates in a SQL multi-row insert retain both precise tuple lines", () => {
	const [issue] = issues([sql(["-- art definitions", header, `  ${row},`, `  ${row};`].join("\n"))]);
	assert.equal(issue.count, 2);
	assert.equal(issue.kind, "Art");
	assert.equal(issue.severity, "medium");
	assert.equal(issue.path, "Mod/Art.sql");
	assert.equal(issue.summary, "Strategic view key ART_DEF_UNIT_Test / Unit appears more than once.");
	assert.deepEqual(issue.locations, [{ path: "Mod/Art.sql", line: 3 }, { path: "Mod/Art.sql", line: 4 }]);
	assert.equal(issue.detail, "Mod/Art.sql:3 | Mod/Art.sql:4");
});

test("SV same-file statements and identical rows on the same line are all occurrences", () => {
	const [issue] = issues([sql(`${header} ${row}, ${row};\n${header}\n${row};`)]);
	assert.equal(issue.count, 3);
	assert.deepEqual(issue.locations, [
		{ path: "Mod/Art.sql", line: 1 },
		{ path: "Mod/Art.sql", line: 1 },
		{ path: "Mod/Art.sql", line: 3 },
	]);
});

test("SV reports both files and correct lines across SQL and XML", () => {
	const [issue] = issues([
		sql(`\n${header}\n${row};`, "Mod/First.sql"),
		xml(`<GameData>\n  <ArtDefine_StrategicView>\n    <Row StrategicViewType="ART_DEF_UNIT_Test" TileType="Unit"/>\n  </ArtDefine_StrategicView>\n</GameData>`, "Mod/Second.xml"),
	]);
	assert.equal(issue.count, 2);
	assert.deepEqual(issue.locations, [{ path: "Mod/First.sql", line: 3 }, { path: "Mod/Second.xml", line: 3 }]);
});

test("SV XML attribute, child and mixed rows use the row opening line", () => {
	const [issue] = issues([xml([
		"<GameData>",
		"  <ArtDefine_StrategicView>",
		'    <Row StrategicViewType="ART_DEF_UNIT_Test" TileType="Unit"/>',
		"    <Row>",
		"      <StrategicViewType>ART_DEF_UNIT_Test</StrategicViewType>",
		"      <TileType>Unit</TileType>",
		"    </Row>",
		'    <Row TileType="Unit">',
		"      <StrategicViewType>ART_DEF_UNIT_Test</StrategicViewType>",
		"    </Row>",
		"  </ArtDefine_StrategicView>",
		"</GameData>",
	].join("\n"))]);
	assert.equal(issue.count, 3);
	assert.deepEqual(issue.locations.map(({ line }) => line), [3, 4, 8]);
});

test("SV XML duplicates across files retain both source locations", () => {
	const source = (padding) => `${padding}<GameData><ArtDefine_StrategicView><Row><StrategicViewType>ART_DEF_TEST</StrategicViewType><TileType>Improvement</TileType></Row></ArtDefine_StrategicView></GameData>`;
	const [issue] = issues([xml(source("\n"), "Mod/First.xml"), xml(source("\n\n\n"), "Mod/Second.xml")]);
	assert.deepEqual(issue.locations, [{ path: "Mod/First.xml", line: 2 }, { path: "Mod/Second.xml", line: 4 }]);
});

test("SV XML comments, unrelated tables and non-insert operations are not definitions", () => {
	assert.deepEqual(issues([xml(`<GameData>
		<!-- <ArtDefine_StrategicView><Row StrategicViewType="A" TileType="Unit"/></ArtDefine_StrategicView> -->
		<OtherTable><Row StrategicViewType="A" TileType="Unit"/></OtherTable>
		<ArtDefine_StrategicView>
			<Row StrategicViewType="A" TileType="Unit"/>
			<Update><Where StrategicViewType="A" TileType="Unit"/><Set Asset="new.dds"/></Update>
			<Delete StrategicViewType="A" TileType="Unit"/>
			<Replace StrategicViewType="A" TileType="Unit"/>
			<Unrelated><Row StrategicViewType="A" TileType="Unit"/></Unrelated>
		</ArtDefine_StrategicView>
		<Description><![CDATA[<ArtDefine_StrategicView><Row StrategicViewType="A" TileType="Unit"/></ArtDefine_StrategicView>]]></Description>
	</GameData>`)]), []);
});

test("SV XML InsertOrAbort rows, entities and CDATA share the decoded pair", () => {
	const [issue] = issues([xml(`<GameData>
	<ArtDefine_StrategicView>
		<InsertOrAbort StrategicViewType="A&amp;B&gt;C" TileType="Unit"/>
		<Row><StrategicViewType><![CDATA[A&B>C]]></StrategicViewType><TileType>Unit</TileType></Row>
	</ArtDefine_StrategicView>
</GameData>`)]);
	assert.deepEqual(issue.locations.map(({ line }) => line), [3, 4]);
	assert.match(issue.summary, /A&B>C \/ Unit/);
});

test("SV SQL comments and quoted punctuation preserve original CRLF lines", () => {
	const [issue] = issues([sql([
		`-- ${header} ${row};`,
		"/* a comment ; (",
		"   spanning two lines */",
		'INSERT INTO main."ArtDefine_StrategicView" ("TileType", [StrategicViewType], Asset) VALUES',
		"('Unit', 'A;B''C', printf('%s,%s', 'x', 'y')), -- ; fake tuple",
		"/* another ; comment */",
		"('Unit', 'A;B''C', 'different.dds');",
	].join("\r\n"))]);
	assert.deepEqual(issue.locations.map(({ line }) => line), [5, 7]);
	assert.match(issue.summary, /A;B'C \/ Unit/);
});

test("SV SQL does not parse INSERT text in SELECT strings or trigger programs", () => {
	assert.deepEqual(issues([sql(`SELECT '${header} (''A'', ''Unit'', ''a.dds'')';
CREATE TRIGGER example AFTER INSERT ON Units BEGIN
  INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) VALUES ('A', 'Unit');
END;
INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) VALUES ('A', 'Unit');`)]), []);
});

test("SV literal SELECT UNION rows retain each SELECT line", () => {
	const [issue] = issues([sql(`INSERT INTO [ArtDefine_StrategicView] (StrategicViewType, TileType)
SELECT 'A' AS StrategicViewType, 'Unit' AS TileType
UNION ALL
SELECT 'A', 'Unit';`)]);
	assert.deepEqual(issue.locations.map(({ line }) => line), [2, 4]);
});

test("SV computed keys, incomplete pairs and SQL NULL do not create guessed duplicates", () => {
	assert.deepEqual(issues([sql(`INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) VALUES
('A' || suffix, 'Unit'), ('A' || suffix, 'Unit'),
(NULL, 'Unit'), (NULL, 'Unit');
INSERT INTO ArtDefine_StrategicView (StrategicViewType) VALUES ('A'), ('A');
INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) SELECT SourceType, TileType FROM OtherTable;`)]), []);
});

test("SV pair identity and display preserve data case and delimiter characters", () => {
	assert.deepEqual(issues([sql(`INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) VALUES
('A', 'Unit'), ('a', 'Unit'), ('A', 'unit'), ('A|B', 'C'), ('A', 'B|C');`)]), []);
	const [issue] = issues([sql(`INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType) VALUES
('A|B', 'MixedCase'), ('A|B', 'MixedCase');`)]);
	assert.equal(issue.summary, "Strategic view key A|B / MixedCase appears more than once.");
});

test("SV findings keep package boundaries and are serializable for the full report", () => {
	const records = [sql(`${header} ${row};`, "First/Art.sql"), sql(`${header} ${row};`, "Second/Art.sql")];
	assert.deepEqual(issues(records), []);
	const report = analyzeModDoctorRecords([sql(`${header} ${row}, ${row};`)]);
	const [issue] = JSON.parse(JSON.stringify(report)).compatibility.artAudioIssues;
	assert.equal(issue.packageName, "Mod");
	assert.deepEqual(issue.locations, [{ path: "Mod/Art.sql", line: 1 }, { path: "Mod/Art.sql", line: 1 }]);
});
