import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";
import { readDoctorFile } from "../src/lib/utils/modDoctorInput.js";

test("stock BNW and locally defined art and text do not need duplicate rows", () => {
	const { compatibility } = analyzeModDoctorRecords([{ path: "Example/Data.xml", text: `<GameData>
		<IconTextureAtlases><Row><Atlas>EXAMPLE_ATLAS</Atlas></Row></IconTextureAtlases>
		<Technologies>
			<Row IconAtlas="TECH_ATLAS_1" Description="TXT_KEY_TECH_AGRICULTURE_TITLE"/>
			<Row><IconAtlas>EXAMPLE_ATLAS</IconAtlas></Row>
			<Row IconAtlas="MISSING_ATLAS" Description="TXT_KEY_EXAMPLE_UNCONFIRMED"/>
		</Technologies>
	</GameData>` }]);
	assert.equal(compatibility.artAudioIssues.length, 1);
	assert.match(compatibility.artAudioIssues[0].summary, /MISSING_ATLAS/);
	assert.equal(compatibility.missingTextKeys.length, 1);
	assert.match(compatibility.missingTextKeys[0].key, /EXAMPLE_UNCONFIRMED/i);
});

test("BNW and Rebuilt SQLite prefixes preserve the compound key, first line and count", () => {
	const message = "UNIQUE constraint failed: ArtDefine_StrategicView.StrategicViewType, ArtDefine_StrategicView.TileType";
	const { overview, logTriage } = analyzeModDoctorRecords([{ path: "Database.log", text: "Starting\n[18.882] " + message + "\n2\t" + message }]);
	assert.equal(overview.packageCount, 0);
	const [issue] = logTriage.issues;
	assert.equal(issue.count, 2);
	assert.equal(issue.lineNumber, 2);
	assert.equal(issue.excerpt, "[18.882] " + message);
	assert.match(issue.title, /TileType$/);
	assert.match(issue.nextSteps[0], /same key/);
});

test("an uncorrelated log line does not implicate the only mod in the upload", () => {
	const result = analyzeModDoctorRecords([
		{ path: "Example/Names.xml", text: "<GameData/>" },
		{ path: "Database.log", text: "table OtherModData has no column named OtherModColumn" },
		{ path: "xml.log", text: "Missing Entry for UNIT_UNKNOWN" },
	]);
	const column = result.logTriage.issues.find((issue) => issue.kind === "Missing column");
	assert.equal(column.title, "Missing column: OtherModColumn");
	assert.deepEqual(column.relatedPackages, []);
	assert.equal(result.compatibility.artAudioIssues.length, 0);
});

test("each log has its own source location, even when two logs report the same error", () => {
	const text = "no such table: Example";
	const { logTriage } = analyzeModDoctorRecords([{ path: "Database.log", text }, { path: "xml.log", text }]);
	assert.deepEqual(logTriage.issues.map(i => i.logPath).sort(), ["Database.log", "xml.log"]);
});

test("binary and oversized project files retain paths without reading their contents", async () => {
	for (const [name, size] of [["icon.dds", 128], ["large.sql", 3 * 1024 * 1024]]) {
		const input = await readDoctorFile({ name, size, webkitRelativePath: "Mod/" + name });
		assert.equal(input.record.path, "Mod/" + name);
		assert.equal(input.record.text, undefined);
		assert.equal(Boolean(input.notice), name.endsWith(".sql"));
	}
});

test("a large log contributes complete recent lines, marked as a partial scan", async () => {
	const file = new File(["x".repeat(2 * 1024 * 1024) + "\n[12.5] no such table: Example\n"], "Database.log");
	const { record, notice } = await readDoctorFile(file);
	assert.match(notice, /last 2 MB/);
	assert.equal(record.text, "[12.5] no such table: Example\n");
	const [issue] = analyzeModDoctorRecords([record]).logTriage.issues;
	assert.equal(issue.partialLog, true);
	assert.equal(issue.lineNumber, 1);
});
