import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { recipeLaunchRecipes } from "../src/lib/data/generatorPageData.js";
import { CURATED_LUA_EXAMPLES } from "../src/lib/data/luaQuickStarts.js";

const data = name => JSON.parse(readFileSync(new URL("../src/lib/data/" + name + ".json", import.meta.url)));
const files = recipeLaunchRecipes.flatMap(recipe => recipe.example?.files ?? []);
const api = data("civ-lua-api");
const lua = [
	...files.filter(f => f.language === "lua"),
	...Object.entries(CURATED_LUA_EXAMPLES).map(([key, {code}]) => ({key, code})),
	...[...api.methods, ...api.gameEvents].filter(e => e.example?.code).map(e => ({key: e.id, code: e.example.code})),
];

for (const [name, command, args, snippets] of [
	["Lua examples compile", "luac", ["-p", "-"], lua],
	["XML recipes are well-formed", "xmllint", ["--noout", "-"], files.filter(f => f.language === "xml")],
]) {
	test(name, t => {
		if (spawnSync(command, args, {input: ""}).error?.code === "ENOENT") return t.skip(command + " not installed");
		for (const {key, code} of snippets) {
			const result = spawnSync(command, args, {input: code, encoding: "utf8"});
			assert.equal(result.status, 0, key + ": " + result.stderr);
		}
	});
}

test("SQL recipes reference existing Civ V tables and columns", t => {
	if (spawnSync("sqlite3", ["-version"]).error?.code === "ENOENT") return t.skip("sqlite3 not installed");
	const tables = data("civ-schema").tables.map(t => `CREATE TABLE [${t.name}] (${t.columns.map(c => "[" + c.name + "]").join(",")});`);
	tables.push("CREATE TABLE Language_en_US (Tag, Text, Gender, Plurality);");
	for (const {key, code} of files.filter(f => f.language === "sql")) {
		const result = spawnSync("sqlite3", ["-bail", ":memory:"], {input: tables.join("\n") + "\n" + code, encoding: "utf8"});
		assert.equal(result.status, 0, key + ": " + result.stderr);
	}
});

test("population and conversion examples resolve the affected plot and update its city", t => {
	if (spawnSync("lua", ["-v"]).error?.code === "ENOENT") return t.skip("lua not installed");
	const game = `
		local callbacks, values = {}, {}
		GameEvents = {}
		for _, event in ipairs({"SetPopulation", "CityConvertsReligion"}) do
			GameEvents[event] = {Add = function(callback) callbacks[event] = callback end}
		end
		local city = {SetNumRealBuilding = function(_, building, n) values[building] = n end}
		Map = {GetPlot = function(x,y) assert(x == 7 and y == 9); return {GetPlotCity = function() return city end} end}
		GameInfoTypes = {BUILDING_DUMMY_BIG_CITY_BONUS=1, BUILDING_DUMMY_STATE_RELIGION=2, RELIGION_BUDDHISM=5}
		${CURATED_LUA_EXAMPLES["game-events:SetPopulation"].code}
		${CURATED_LUA_EXAMPLES["game-events:CityConvertsReligion"].code}
		callbacks.SetPopulation(7, 9, 9, 10); assert(values[1] == 1)
		callbacks.SetPopulation(7, 9, 10, 9); assert(values[1] == 0)
		callbacks.CityConvertsReligion(0, 5, 7, 9); assert(values[2] == 1)
		callbacks.CityConvertsReligion(0, 4, 7, 9); assert(values[2] == 0)
	`;
	const result = spawnSync("lua", ["-"], {input: game, encoding: "utf8"});
	assert.equal(result.status, 0, result.stderr);
});
