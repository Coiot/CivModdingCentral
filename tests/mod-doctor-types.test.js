import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";

const scan = (...records) => analyzeModDoctorRecords(records).compatibility;
const data = (path, body) => ({ path, text: `<GameData>${body}</GameData>` });

test("XML definitions use only a direct table Row's own Type attribute or child", () => {
	const { duplicateTypes } = scan(
		data("Mod/Units.xml", `<Units>
			<Row Type='Unit_Example'/>
			<Row><Type>Unit_Example</Type><Class>UNITCLASS_EXAMPLE</Class></Row>
			<Update><Where Type="Unit_Example"/><Set><Type>Unit_Example</Type></Set></Update>
			<Delete Type='Unit_Example'/>
			<Row UnitType="Unit_Example"><Other Type="Unit_Example"><Type>Unit_Example</Type></Other></Row>
			<!-- <Row Type="Unit_Example"/> -->
			<Row><Description><![CDATA[<Row Type="Unit_Example"/>]]></Description></Row>
		</Units>`),
		{ path: "Mod/UI.xml", text: '<Context><Units><Row Type="Unit_Example"/></Units></Context>' },
	);
	assert.deepEqual(duplicateTypes.map(({ type, table, count }) => ({ type, table, count })), [
		{ type: "Unit_Example", table: "Units", count: 2 },
	]);
	assert.ok(duplicateTypes[0].entries.every((entry) => entry.path === "Mod/Units.xml" && entry.source === "XML"));
});

test("package duplicate keys include the table, not just the displayed Type", () => {
	const { duplicateTypes, modpackCollisions } = scan(
		data("Mod/Data.xml", `<Units><Row Type="Shared_Type"/></Units>
			<Buildings><Row><Type>Shared_Type</Type></Row></Buildings>
			<Traits><Row Type="Shared_Type"/></Traits>`),
		{ path: "Mod/More.sql", text: `INSERT INTO units (Type) VALUES ('Shared_Type');
			INSERT INTO Buildings (Type) SELECT 'Shared_Type' AS Type;
			INSERT INTO Traits (Type) SELECT Type FROM Units WHERE Type = 'Shared_Type';
			INSERT INTO Traits (Type) SELECT 'Shared_Type' || '_SUFFIX';
			UPDATE Traits SET Description = 'Changed' WHERE Type = 'Shared_Type';` },
	);
	assert.deepEqual(duplicateTypes.map((d) => d.table).sort(), ["Buildings", "Units"]);
	for (const group of duplicateTypes) {
		assert.equal(group.type, "Shared_Type");
		assert.equal(group.count, 2);
		assert.deepEqual(group.entries.map((entry) => entry.source).sort(), ["SQL", "XML"]);
	}
	assert.deepEqual(modpackCollisions, []);
});

test("cross-package comparisons use the same table key and preserve display and file evidence", () => {
	const manifest = { text: "<Mod><Properties><Name>Shared Title</Name></Properties></Mod>" };
	const { duplicateTypes, modpackCollisions } = scan(
		{ ...manifest, path: "Pack/A/A.modinfo" },
		data("Pack/A/Units.xml", '<Units><Row Type="Mixed_Type"/></Units>'),
		{ ...manifest, path: "Pack/B/B.modinfo" },
		{ path: "Pack/B/Units.sql", text: "INSERT INTO UNITS (Type) VALUES ('Mixed_Type'), ('Mixed_Type');" },
		{ path: "Pack/C/C.modinfo", text: "<Mod/>" },
		data("Pack/C/Data.xml", '<Traits><Row Type="Mixed_Type"/></Traits>'),
	);
	assert.equal(duplicateTypes.length, 1);
	assert.equal(duplicateTypes[0].count, 2);
	assert.equal(modpackCollisions.length, 1);
	const [collision] = modpackCollisions;
	assert.equal(collision.type, "Mixed_Type");
	assert.equal(collision.table.toLowerCase(), "units");
	assert.deepEqual(collision.packageNames, ["Shared Title", "Shared Title"]);
	assert.deepEqual(collision.entries.map((entry) => entry.path).sort(), ["Pack/A/Units.xml", "Pack/B/Units.sql", "Pack/B/Units.sql"]);
});
