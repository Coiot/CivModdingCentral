import assert from "node:assert/strict";
import test from "node:test";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";

const paths = (issues) => issues.map((issue) => issue.path).sort();
function scan(manifest, records, root = "") {
	return analyzeModDoctorRecords([
		{ path: root + "Test.modinfo", text: `<Mod>${manifest}</Mod>` },
		...records.map((item) => typeof item === "string" ? { path: root + item } : { ...item, path: root + item.path }),
	]).compatibility;
}

test("BNW imports, database localization and Lua entry points are wired independently", () => {
	// Reduced from Ladakh: reload flags, a disabled atlas size, an included helper and an addin.
	const findings = scan(`
		<Properties><ReloadUnitSystem>1</ReloadUnitSystem></Properties>
		<Files>
			<File import="1">Art/LadakhAtlas_256.dds</File>
			<!-- <File import="1">Art/LadakhAtlas_45.dds</File> -->
			<File import="1">Lua/PlotIterators.lua</File>
			<File import="0">Lua/Functions.lua</File>
			<File import="0">Core/GameText.xml</File>
		</Files>
		<Actions><OnModActivated><UpdateDatabase>Core/GameText.xml</UpdateDatabase></OnModActivated></Actions>
		<EntryPoints><EntryPoint type="InGameUIAddin" file="Lua/Functions.lua">
			<Name>Functions.lua</Name><Description>Not a file.xml</Description>
		</EntryPoint></EntryPoints>`, [
		"Art/LadakhAtlas_256.dds", "Lua/PlotIterators.lua", "Lua/Functions.lua",
		{ path: "Core/GameText.xml", text: '<GameData><Language_en_US><Row Tag="TXT_KEY_TEST"/></Language_en_US></GameData>' },
	]);
	for (const key of ["missingProjectFiles", "unwiredFiles", "listedOnlyFiles", "weakLuaBindings", "modinfoReasoning"]) {
		assert.deepEqual(findings[key], [], key);
	}
});

test("all listed paths are checked against inventory, including DDS, audio, DLL and oversized text", () => {
	const kinds = ["dds", "mp3", "dll", "xml"];
	const files = kinds.flatMap((ext) => ["present", "absent"].map((name) => `<File import="0">Mod/${name}.${ext}</File>`));
	const findings = scan(`<Files>${files.join("")}</Files>`, kinds.map((ext) => `Mod/present.${ext}`), "Mod/");
	assert.deepEqual(paths(findings.missingProjectFiles), kinds.map((ext) => `Mod/Mod/absent.${ext}`).sort());
	assert.deepEqual(paths(findings.modinfoReasoning), ["Mod/Mod/present.dds", "Mod/Mod/present.mp3"]);
});

test("action targets resolve exactly within the declaring package and report each missing path once", () => {
	const report = analyzeModDoctorRecords([
		{ path: "Pack/A/A.modinfo", text: `<Mod><Files>
			<File path='Art/Wrong.dds'/><File import='1'>./Art\\A &amp; B.dds</File><File>../B/Art/Wrong.dds</File>
		</Files><Actions><ImportFiles file="art/WRONG.dds"/><UpdateDatabase>Data/./Unused/../Main.sql</UpdateDatabase>
		<!-- <UpdateDatabase>Data/Old.sql</UpdateDatabase> --></Actions></Mod>` },
		{ path: "Pack/A/Art/A & B.dds" }, { path: "Pack/A/data/Main.SQL" },
		{ path: "Pack/A/Other/Wrong.dds" },
		{ path: "Pack/B/B.modinfo", text: "<Mod/>" }, { path: "Pack/B/Art/Wrong.dds" },
	]).compatibility;
	assert.deepEqual(paths(report.missingProjectFiles), ["Pack/A/../B/Art/Wrong.dds", "Pack/A/Art/Wrong.dds"]);
	assert.deepEqual(report.unwiredFiles, []);
	assert.deepEqual(report.modinfoReasoning, []);
});

test("UI addins wire their packaged XML or Lua companions, not same-named files elsewhere", () => {
	const findings = scan(`<Files>
		<File>UI/Panel.xml</File><File>UI/Panel.lua</File><File>Other/Panel.lua</File>
		<File>UI/Banner.xml</File><File>UI/Banner.lua</File>
	</Files><EntryPoints>
		<EntryPoint type='InGameUIAddin' file='ui/PANEL.xml'/>
		<EntryPoint type='InGameUIAddin' file='UI/Banner.lua'/>
		<EntryPoint type="InGameUIAddin" file="UI/Absent.lua"><Name>Other/Panel.lua</Name></EntryPoint>
	</EntryPoints>`, ["UI/Panel.xml", "UI/Panel.lua", "UI/Banner.lua", "UI/Banner.xml", "Other/Panel.lua", "Lua/Orphan.lua"]);
	assert.deepEqual(paths(findings.missingProjectFiles), ["UI/Absent.lua"]);
	assert.deepEqual(paths(findings.listedOnlyFiles), ["Other/Panel.lua"]);
	assert.deepEqual(paths(findings.weakLuaBindings), ["Other/Panel.lua"]);
	assert.deepEqual(paths(findings.unwiredFiles), ["Lua/Orphan.lua"]);
	assert.deepEqual(findings.modinfoReasoning, []);
});

test("VFS import does not execute SQL or excuse an incorrect action", () => {
	const findings = scan(`<Files><File import="1">Data.sql</File><File import="1">Helper.lua</File></Files>
		<Actions><OnModActivated><UpdateDatabase>Helper.lua</UpdateDatabase></OnModActivated></Actions>`, ["Data.sql", "Helper.lua"]);
	assert.deepEqual(paths(findings.modinfoReasoning), ["Data.sql", "Helper.lua"]);
});
