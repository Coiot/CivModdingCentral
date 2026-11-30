import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords as scan } from "../src/lib/utils/modDoctor.js";

test("repeated activation actions point to both manifest lines, not comments or deactivation actions", () => {
	const { overview } = scan([
		{ path: "My Mod/Example.modinfo", text: `<Mod><Files><File>Rules.sql</File></Files>
<Actions><OnModActivated>
<!-- <UpdateDatabase>Rules.sql</UpdateDatabase>
comment continued -->
<UpdateDatabase>Rules.sql</UpdateDatabase>
<UpdateDatabase>./Rules.sql</UpdateDatabase></OnModActivated>
<OnModDeactivated><UpdateDatabase>Rules.sql</UpdateDatabase></OnModDeactivated>
</Actions></Mod>` },
		{ path: "My Mod/Rules.sql", text: "SELECT 1;" },
	]);
	const [check] = overview.priorityChecks;
	assert.match(check.title, /^Rules\.sql is scheduled 2 times/);
	assert.deepEqual(check.sources, [5, 6].map(line => ({ path: "My Mod/Example.modinfo", line })));
});

test("a UI Context is not database XML, but a UI addin and a GameData file are valid", () => {
	const { overview, compatibility } = scan([
		{ path: "Test/Example.modinfo", text: `<Mod><Files><File>Screen.xml</File><File>Addin.xml</File><File>Text.xml</File></Files>
<EntryPoints><EntryPoint type="InGameUIAddin" file="Addin.xml"/></EntryPoints>
<Actions><OnModActivated>
<UpdateDatabase>Screen.xml</UpdateDatabase>
<UpdateDatabase>Text.xml</UpdateDatabase>
</OnModActivated></Actions></Mod>` },
		{ path: "Test/Screen.xml", text: '<?xml version="1.0"?>\n<!-- GameData -->\n<Context Name="Screen"/>' },
		{ path: "Test/Addin.xml", text: "<Context/>" },
		{ path: "Test/Text.xml", text: "<!-- <Context/> --><GameData/>" },
		{ path: "Database.log", text: "[1.1] no such table: Other" },
	]);
	assert.equal(compatibility.modinfoReasoning.length, 1);
	const layout = overview.priorityChecks.find(check => !check.logEvidence);
	assert.match(layout.title, /Screen\.xml is a UI layout/);
	assert.deepEqual(layout.sources, [{ path: "Test/Example.modinfo", line: 4 }]);
});

test("priority checks identify every unfiltered SQL statement without repeating the warning", () => {
	const { overview } = scan([
		{ path: "Example/Mod.modinfo", text: "<Mod><Files><File>Rules.sql</File><File>Reference.sql</File><File>Cleanup.sql</File></Files><Actions><OnModActivated><UpdateDatabase>Rules.sql</UpdateDatabase><UpdateDatabase>Cleanup.sql</UpdateDatabase></OnModActivated></Actions></Mod>" },
		{ path: "Example/Rules.sql", text: "-- Comment\r\nUPDATE Units SET Cost = 5 WHERE Type = 'A';\r\n\r\nUPDATE Units\r\nSET Cost = 7;" },
		{ path: "Example/Cleanup.sql", text: "/* heading */\nDELETE FROM Buildings; DELETE FROM Units;" },
		{ path: "Example/Reference.sql", text: "-- Reference only" },
	]);
	const [sql, reference] = overview.priorityChecks;
	assert.equal(overview.priorityChecks.length, 2);
	assert.equal(sql.title, "UPDATE targets every row in Units");
	assert.deepEqual(sql.sources, [
		{ path: "Example/Rules.sql", line: 4, excerpt: "UPDATE Units\r\nSET Cost = 7;" },
		{ path: "Example/Cleanup.sql", line: 2, excerpt: "DELETE FROM Buildings;" },
		{ path: "Example/Cleanup.sql", line: 2, excerpt: "DELETE FROM Units;" },
	]);
	assert.equal(reference.sources[0].path, "Example/Reference.sql");
	assert.match(reference.advice, /reference file can stay listed/);
});
