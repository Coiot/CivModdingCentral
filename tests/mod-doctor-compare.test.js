import test from "node:test";
import assert from "node:assert/strict";
import { analyzeModDoctorRecords as scan } from "../src/lib/utils/modDoctor.js";
import { compareDoctorFindings as compare } from "../src/lib/utils/modDoctorCompare.js";

function folder(name, files) {
	return scan([{ path: name + "/Example.modinfo", text: `<Mod><Files>${files.map((f) => "<File>" + f + "</File>").join("")}</Files></Mod>` }]);
}

test("new and resolved missing paths are named even if the count stays the same", () => {
	const before = folder("Backup", ["Other.dds", "Art/Atlas.dds", "UI/Atlas.dds"]);
	const after = folder("Current", ["Other.dds", "UI/new.lua", "UI/Atlas.dds"]);
	const diff = compare(before, after, "Backup", "Current");
	assert.deepEqual(diff.added, ["Missing file: UI/new.lua"]);
	assert.deepEqual(diff.resolved, ["Missing file: Art/Atlas.dds"]);
	assert.equal(diff.unchanged, 2);
});

test("compare clean or noisy baseline logs without needing a project", () => {
	const before = scan([{ path: "Backup/Database.log", text: "[1.25] no such table: Known\n[2.1] no such table: Removed" }]);
	const after = scan([{ path: "Database.log", text: "[12.34] no such table: Known\n[14.8] no such table: Added\n[16.2] no such table: Added" }]);
	const diff = compare(before, after);
	assert.deepEqual(diff.added, ["Log: Database.log: [14.8] no such table: Added"]);
	assert.deepEqual(diff.resolved, ["Log: Database.log: [2.1] no such table: Removed"]);
	assert.equal(diff.unchanged, 1);
	assert.equal(compare(scan([{ path: "Database.log", text: "Validating" }]), after).added.length, 2);
});

test("an absent log is different from a scanned log with no errors", () => {
	const before = scan([{ path: "Lua.log", text: "[5.5] Runtime Error: sample.lua:3" }]);
	const diff = compare(before, scan([{ path: "Database.log", text: "no such table: Added" }]));
	assert.deepEqual(diff.resolved, []);
	assert.deepEqual(diff.added, []);
	assert.match(diff.notes.join(" "), /lua.log/);
	assert.match(diff.notes.join(" "), /database.log/);
});

test("changes to numeric identifiers are diagnostic changes, not timestamp changes", () => {
	const before = scan([{ path: "Lua.log", text: "[10.5] Error loading ART_25" }]);
	const after = scan([{ path: "Lua.log", text: "[12.7] Error loading ART_25\n[14.3] Error loading ART_52" }]);
	const diff = compare(before, after);
	assert.deepEqual(diff.added, ["Log: Lua.log: [14.3] Error loading ART_52"]);
	assert.equal(diff.unchanged, 1);
});
