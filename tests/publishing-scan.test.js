import assert from "node:assert/strict";
import test from "node:test";
import { fileKind, mergeScan, scanFiles, summarizeScan } from "../src/lib/publishing/scan.js";

function source(path, text = "") {
	return { path, file: new File([text], path.split("/").at(-1)) };
}

test("scan reads XML roots and pairs UI layouts with their Lua script", async () => {
	const data = await scanFiles([
		source("Data/Main.SQL", "abc"),
		source("Data/Names.Xml", "\uFEFF<?xml version='1.0'?><!-- <Context> -->\n<GameData><Language_en_US/></GameData>"),
		source("UI/Panel.xml", "<Context Name='Panel'/>"),
		source("ui/panel.lua"),
		source("Art/scene.xml", "<LeaderScene FallbackImage='image.dds'/>"),
		source("Art/image.DDS"),
		source("Music/a.mp3"),
		source("Overrides/CityView.xml", "<Context/>"),
		source("Other.xml", "<Unknown/>"),
	]);
	assert.equal(data.files[0].md5, "900150983CD24FB0D6963F7D28E17F72");
	assert.deepEqual(data.actions.map(row => [row.file, row.action]), [
		["Data/Main.SQL", "UpdateDatabase"], ["Data/Names.Xml", "UpdateDatabase"],
	]);
	assert.deepEqual(data.entryPoints.map(row => row.file), ["UI/Panel.xml"]);
	assert.deepEqual(data.files.filter(row => row.import).map(row => row.relativePath),
		["Art/scene.xml", "Art/image.DDS", "Music/a.mp3", "Overrides/CityView.xml"]);
	assert.deepEqual(data.files.map(row => fileKind(row.relativePath)),
		["SQL", "XML", "XML", "Lua", "XML", "Artwork", "Audio", "XML", "XML"]);
});

test("scan distinguishes literal Lua includes from comments and retains more than eight independent scripts", async () => {
	const entries = Array.from({ length: 11 }, (_, index) => source("Lua/Script" + index + ".lua"));
	const data = await scanFiles([
		...entries, source("Shared/Utils.lua"), source("Lib/helper.lua"),
		source("Init.lua", [
			'-- include("Script1")', "--[[ include 'Script2' ]]",
			'local title = "include(\'Script3\')"', "include('Utils.LUA')", 'include "Lua/Script4"',
		].join("\n")),
	]);
	assert.equal(data.entryPoints.length, 11);
	assert.deepEqual(data.files.filter(row => row.import).map(row => row.relativePath),
		["Lua/Script4.lua", "Shared/Utils.lua", "Lib/helper.lua"]);
	assert.match(data.files[11].reason, /Init\.lua/);
});

test("scan omits manifests, archive and project clutter and honors explicit file inclusions", async () => {
	const entries = ["Mod.modinfo", "Mod.civ5mod", "Mod.civ5proj", ".git/objects/x", "Art/.DS_Store", "Build/a.sql", "Game.sql"].map(path => source(path));
	const progress = [];
	const data = await scanFiles(entries, { includePaths: ["build\\a.sql", "Mod.modinfo"], onProgress: (...args) => progress.push(args) });
	assert.deepEqual(data.files.map(row => row.relativePath), ["Build/a.sql", "Game.sql"]);
	assert.deepEqual(progress.at(-1), [2, 2, "Game.sql"]);
	const controller = new AbortController();
	controller.abort();
	await assert.rejects(scanFiles(entries, { signal: controller.signal }), { name: "AbortError" });
});

test("rescan refreshes hashes and keeps manual VFS edits, wiring, action order and dismissed suggestions", async () => {
	const initial = await scanFiles(["a.sql", "b.sql", "c.sql", "Art.dds", "old.txt", "init.lua", "omit.lua"].map(path => source(path)));
	const edited = mergeScan({}, initial);
	assert.deepEqual(edited, initial);
	edited.files[3].import = false;
	edited.files.pop();
	edited.actions.pop();
	edited.actions.reverse();
	edited.actions[0].event = "OtherEvent";
	edited.entryPoints.pop();
	edited.entryPoints[0].name = "My script";
	assert.notDeepEqual(edited.files, initial.files);
	assert.equal(initial.files[3].import, true);
	assert.equal(initial.entryPoints[0].name, "init.lua");
	const next = await scanFiles(["a.sql", "b.sql", "c.sql", "Art.dds", "init.lua", "omit.lua", "new.sql"].map(path => source(path, path === "a.sql" ? "abc" : "")));
	assert.deepEqual(summarizeScan(initial, next), { added: ["new.sql"], changed: ["a.sql"], removed: ["old.txt"] });
	const result = mergeScan(edited, next, initial);
	assert.equal(result.files[0].md5, next.files[0].md5);
	assert.equal(result.files[3].import, false);
	assert.deepEqual(result.files.map(row => row.relativePath), ["a.sql", "b.sql", "c.sql", "Art.dds", "init.lua", "new.sql"]);
	assert.deepEqual(result.actions.map(row => row.file), ["b.sql", "a.sql", "new.sql"]);
	assert.equal(result.actions[0].event, "OtherEvent");
	assert.deepEqual(result.entryPoints.map(row => row.name), ["My script"]);
});

test("a rescan updates untouched suggestions but preserves imported records and missing paths for review", async () => {
	const initial = await scanFiles([source("Main.xml", "<GameData/>"), source("Lua/Util.lua")]);
	const edited = mergeScan({}, initial);
	edited.files.push({ relativePath: "Handmade.sql", import: false, md5: "" });
	edited.actions.push({ file: "Handmade.sql", action: "UpdateDatabase", event: "OnModActivated" });
	const next = await scanFiles([source("Main.xml", "<Context/>"), source("Lua/Util.lua"), source("Init.lua", 'include("Util")')]);
	const merged = mergeScan(edited, next, initial);
	assert.equal(merged.files[1].import, true);
	assert.deepEqual(merged.actions.map(row => row.file), ["Handmade.sql"]);
	assert.deepEqual(merged.entryPoints.map(row => row.file), ["Main.xml", "Init.lua"]);
	assert.ok(merged.files.some(row => row.relativePath === "Handmade.sql"));
	const imported = { files: [{ relativePath: "lua\\UTIL.lua", md5: "x", import: false }], entryPoints: [{ file: "lua\\UTIL.lua", name: "Helper" }] };
	const result = mergeScan(imported, next);
	assert.equal(result.files[0].relativePath, "Lua/Util.lua");
	assert.equal(result.files[0].import, false);
	assert.equal(result.entryPoints[0].file, "Lua/Util.lua");
});
