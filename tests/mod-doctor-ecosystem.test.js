import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";

const sharedId = "d1b6328c-ff44-4b0d-aad7-c657f83610cd";
const vpId = "8411a7a8-dad3-4622-a18e-fcc18324c799";
const manifest = (relations = "") => `<Mod><Properties><Name>Test Civ</Name><Authors>JFD</Authors></Properties>${relations}</Mod>`;
const records = (files, root = "Test Civ") => Object.entries(files).map(([name, text]) => ({ path: root + "/" + name, text }));
const analyze = (files) => analyzeModDoctorRecords(records(files));
const keys = (report) => report.overview.detectedEcosystems.map(({ key }) => key).sort();

test("stock BNW edits, SaveUtils, credits and documentation do not imply a DLL ecosystem", () => {
	const report = analyze({
		"Civ.modinfo": manifest(),
		"Community Patch/Civ.sql": `UPDATE Defines SET Value = 1;
			INSERT INTO PolicyBranchTypes (Type) VALUES ('POLICY_BRANCH_EXAMPLE');
			-- UPDATE CommunityBalancePatch SET Value = 1;
			/* INSERT INTO CustomModOptions VALUES ('unused', 1); */
			INSERT INTO Language_en_US (Text) VALUES ('Example: SELECT * FROM CustomModOptions'), ("SELECT * FROM CustomModOptions");`,
		"Civ.xml": "<GameData><Units><Row Type=\"UNIT_JFD_EXAMPLE\"/></Units><!-- <CustomModOptions/> --></GameData>",
		"JFD.lua": `include("SaveUtils")
			-- Game_IsCPActive()
			--[=[ Game_IsVMCActive() ]=]
			print("Game_IsCPActive()", [[GameInfo.CustomModOptions]])`,
		"README.md": "Vox Populi, JFD, Community Patch and Various Mod Components",
		"Database.log": "no such table: CustomModOptions (Community Patch)",
	});
	assert.deepEqual(keys(report), []);
	assert.deepEqual(report.dll.findings, []);
	assert.deepEqual(report.compatibility.ecosystemNotes, []);
	assert.ok(report.compatibility.riskyOverrides.some(({ table }) => table === "Defines"));
});

test("blocks, commented relations and compatible-sounding titles are not declared support", () => {
	const report = analyze({
		"Civ.modinfo": manifest(`<Dependencies/><Blocks><Mod id="${vpId}" title="Vox Populi"/></Blocks>
			<!-- <Dependencies><Mod id="${sharedId}"/></Dependencies> -->
			<References><Mod id="other" title="JFD's Example Civ"/><Mod id="another" title="Example Civ for Vox Populi"/></References>`),
	});
	assert.deepEqual(keys(report), []);
	assert.deepEqual(report.dll.findings, []);
	assert.deepEqual(report.compatibility.ecosystemNotes, []);
});

test("explicit manifest relations identify their target without inventing Lua guard requirements", () => {
	for (const [id, title, min, section, key] of [
		[sharedId, "Various Mod Components", 72, "Dependencies", "vmc"],
		[sharedId, "Community Patch", 99, "References", "communityPatch"],
		[sharedId, "", 0, "References", "sharedDll"],
		[vpId.toUpperCase(), "", 0, "References", "voxPopuli"],
		["other", "CBP", 0, "References", "voxPopuli"],
	]) {
		const report = analyze({
			"Civ.modinfo": manifest(`<${section}><Mod id="${id}" title="${title}" minversion="${min}"/></${section}>`),
			"Stock.lua": "print(Game.GetGameTurn())",
		});
		assert.deepEqual(keys(report), [key]);
		assert.equal(report.dll.findings.length, 1);
		assert.ok(report.dll.findings[0].copy.includes(`Civ.modinfo: <${section}>`));
		assert.deepEqual(report.compatibility.ecosystemNotes, []);
	}
});

test("extension tables and API calls retain their evidence paths and only flag an unmatched ecosystem", () => {
	const report = analyze({
		"Civ.modinfo": manifest(`<References><Mod id="${sharedId}" title="Community Patch"/></References>`),
		"Check.lua": "if Game_IsCPActive() then return end",
		"Options.sql": 'UPDATE "CustomModOptions" SET Value = 1;',
		"Support.xml": '<GameData><Civilization_JFD_CultureTypes><Row/></Civilization_JFD_CultureTypes></GameData>',
	});
	assert.deepEqual(keys(report), ["communityPatch", "jfd", "sharedDll"]);
	assert.deepEqual(report.overview.detectedEcosystems.find(({ key }) => key === "communityPatch").files, ["Test Civ/Check.lua", "Test Civ/Civ.modinfo"]);
	assert.equal(report.compatibility.ecosystemNotes.length, 1);
	assert.match(report.compatibility.ecosystemNotes[0].copy, /Support\.xml/);
	assert.ok(report.dll.findings.every(({ title }) => !title.includes("JFD")));
});

test("shared table alone does not identify a particular provider or imply a missing manifest", () => {
	const report = analyze({ "Options.sql": "SELECT * FROM CustomModOptions;" });
	assert.deepEqual(keys(report), ["sharedDll"]);
	assert.match(report.dll.findings[0].copy, /Options\.sql/);
	assert.deepEqual(report.compatibility.ecosystemNotes, []);
});

test("VMC minimum-version advice uses the VMC relation, not another mod's version", () => {
	const report = analyze({
		"Civ.modinfo": manifest(`<References><Mod id="${sharedId}" title="Various Mod Components" minversion="0"/>
			<Mod id="unrelated" minversion="99"/></References>`),
	});
	assert.deepEqual(keys(report), ["vmc"]);
	assert.equal(report.compatibility.ecosystemNotes.length, 1);
	assert.match(report.compatibility.ecosystemNotes[0].title, /ambiguous/);
});

test("an activated-mod ID comparison is evidence; an ID in credits is not", () => {
	const report = analyzeModDoctorRecords([
		...records({ "Mod.lua": `for _, mod in pairs(Modding.GetActivatedMods()) do
			if mod.ID == "${vpId}" then return true end
		end` }, "First"),
		...records({ "Mod.lua": `return isModActive('${vpId}')` }, "Second"),
		...records({ "Credits.lua": `print("${vpId}")` }, "Third"),
	]);
	assert.deepEqual(keys(report), ["voxPopuli"]);
	assert.deepEqual(report.overview.detectedEcosystems[0].files, ["First/Mod.lua", "Second/Mod.lua"]);
	assert.deepEqual(report.overview.packages.find(({ name }) => name === "Third").detectedEcosystems, []);
});
