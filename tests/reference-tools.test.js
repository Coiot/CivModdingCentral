import assert from "node:assert/strict";
import { recipeLaunchRecipes } from "../src/lib/data/generatorPageData.js";
import { referenceSlug } from "../src/lib/utils/siteLinks.js";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import { luaCatalog, luaSearch, highlightLua } from "../src/lib/utils/luaReference.js";
import { filteredRows, foreignDestination, indexTable, isDefault, searchTables } from "../src/lib/utils/schemaReference.js";

const require = createRequire(import.meta.url);
const { entries, frequent, byId } = luaCatalog(require("../src/lib/data/civ-lua-api.json"));
const tables = require("../src/lib/data/civ-schema.json").tables.map(indexTable);
const byName = new Map(tables.map((table) => [table.name, table]));
const events = entries.filter((e) => e.event);

test("all 50 frequently used references have distinct targets, examples and parameter help", () => {
	assert.deepEqual(
		frequent.map((group) => [group.label, group.items.length]),
		[
			["Methods", 20],
			["GameEvents", 30],
		],
	);
	const promoted = frequent.flatMap((group) => group.items);
	assert.equal(new Set(promoted.map((e) => e.id)).size, 50);
	for (const entry of promoted) {
		assert.ok(entry.summary && entry.example.code.includes(entry.name), entry.title);
		assert.equal(byId.get(entry.id), entry);
		assert.ok(
			entry.parameters.every((p) => p.description || p.schemaTables.length),
			entry.title,
		);
		assert.equal(
			highlightLua(entry.example.code)
				.map((token) => token.text)
				.join(""),
			entry.example.code,
		);
	}
	const patterns = new Set(recipeLaunchRecipes.map((recipe) => referenceSlug(recipe.title)));
	for (const entry of entries) {
		for (const link of entry.links) {
			if (link.entryId) assert.ok(byId.has(link.entryId));
			else if (link.href.startsWith("/pattern-library")) assert.ok(patterns.has(link.href.split("=")[1]), link.href);
		}
		for (const table of entry.tables) assert.ok(byName.has(table), entry.title + " refers to " + table);
	}
});

test("combined Lua results distinguish method family, signature and GameEvent", () => {
	const hits = luaSearch(entries, "CanTrain", "all", "relevance");
	assert.equal(hits.filter((e) => e.event).length, 2);
	const [player, city] = hits;
	assert.deepEqual(
		hits.slice(0, 4).map((e) => e.title),
		["Player:CanTrain", "City:CanTrain", "GameEvents.PlayerCanTrain", "GameEvents.CityCanTrain"],
	);
	assert.match(city.signature, /^city:CanTrain\(iUnit, .*bWillPurchase\)$/);
	assert.match(player.signature, /^player:CanTrain\(eUnit, .*bIgnoreUniqueUnitStatus\)$/);
	assert.ok(player.parameters.slice(1).every((p) => p.optional && p.defaultValue === "false"));
	assert.match(player.example.code, /player:CanTrain/);
	assert.match(city.example.code, /city:CanTrain/);
	assert.ok(luaSearch(entries, "Units", "schema", "relevance").includes(city));
	assert.ok(luaSearch(entries, "bWillPurchase", "parameters", "relevance").includes(city));
	assert.equal(luaSearch(entries, "GameEvents.PlayerDoTurn.Add(onTick)", "names", "relevance")[0].name, "PlayerDoTurn");
});

test("GameEvents describe timing and listener rules and register unique arguments in order", () => {
	assert.equal(events.length, 89);
	for (const entry of events) {
		assert.ok(entry.trigger && entry.rule.returns && entry.rule.listeners, entry.title);
		assert.ok(
			entry.parameters.every((p) => p.description),
			entry.title,
		);
		const args = entry.parameters.map((p) => p.name);
		assert.equal(new Set(args).size, args.length, entry.title);
		assert.ok(entry.registration.includes("function on" + entry.name + "(" + args.join(", ") + ")"));
		assert.ok(entry.registration.endsWith("GameEvents." + entry.name + ".Add(on" + entry.name + ")"));
	}
	const params = (name) => events.find((e) => e.name === name).parameters;
	assert.equal(params("CityCaptureComplete")[4].name, "eNewPlayer");
	assert.equal(params("CityTrained")[2].name, "iUnit");
	assert.equal(params("CityTrained")[2].type, "int");
});

test("Lua examples and registration templates parse", (t) => {
	const snippets = entries.flatMap((e) => [e.registration, e.example?.code]).filter(Boolean);
	const result = spawnSync("luac", ["-p", "-"], {
		input: snippets.map((code) => "do\n" + code + "\nend").join("\n"),
		encoding: "utf8",
	});
	if (result.error?.code === "ENOENT") return t.skip("luac unavailable");
	assert.equal(result.status, 0, result.stderr);
});

test("All finds actual values throughout the database and prioritizes the defining row", () => {
	const { results } = searchTables(tables, "'UNIT_ARCHER',", "all", "all", "best");
	assert.equal(results.length, 10);
	const { table, first } = results[0];
	assert.equal(table.name, "Units");
	assert.equal(first, 81);
	const target = foreignDestination(byName, table.foreign.get("PrereqTech"), table.rows[first].PrereqTech);
	assert.deepEqual(target, { table: "Technologies", tab: "rows", rowIndex: 3 });
	assert.equal(byName.get(target.table).rows[target.rowIndex].Type, "TECH_ARCHERY");
	assert.equal(foreignDestination(byName, table.foreign.get("PrereqTech"), ""), undefined);
	assert.equal(searchTables(tables, "UNIT_ARCHER", "columns", "all", "best").results.length, 0);
	const scoped = searchTables(tables, "[Units].[PrereqTech]", "all", "all", "best").results;
	assert.equal(scoped.length, 1);
	assert.equal(scoped[0].column.name, "PrereqTech");
	assert.equal(scoped[0].tab, "columns");
});

test("structured queries, local filters and sorting keep original row identities", () => {
	const units = byName.get("Units");
	const spec = JSON.stringify({ conditions: [{ column: "Type", operator: "equals", value: "UNIT_ARCHER" }] });
	const [archer] = filteredRows(units, "archer", spec, "Cost", "desc");
	assert.equal(archer.index, 81);
	assert.equal(archer.row.Type, "UNIT_ARCHER");
	assert.equal(isDefault({ type: "boolean", defaultValue: "false" }, 0), true);
	assert.equal(isDefault({ type: "integer", defaultValue: "0" }, null), false);
	assert.equal(isDefault({ type: "integer", defaultValue: "0" }, 1), false);
});

const baseURL = process.env.REFERENCE_BASE_URL;
test("browser reference navigation, shortcuts and mobile row inspection", { skip: !baseURL }, async (t) => {
	const { chromium } = require(process.env.REFERENCE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 960 }, permissions: ["clipboard-read", "clipboard-write"] });
	await page.route("**/*", (route) => (new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort()));
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.setDefaultTimeout(6000);
	const button = (name) => page.getByRole("button", { name, exact: true });
	const tab = (name) => page.getByRole("tab", { name, exact: true });
	const input = page.locator(".ref-query input");
	const heading = (name) => page.getByRole("heading", { name, exact: true }).waitFor();
	const checkWidth = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

	await page.goto("/lua-api-explorer");
	await page.locator(".ref-launch").waitFor();
	assert.equal(await page.locator(".ref-launch a:visible").count(), 50);
	await button("Frequently used").click();
	await page.reload();
	await input.waitFor();
	assert.equal(await page.locator(".ref-launch a").count(), 0);
	await button("Frequently used").click();
	await input.fill("CanTrain");
	await button("Filters").click();
	await page
		.locator(".ref-filters button")
		.filter({ hasText: /^Player / })
		.first()
		.click();
	assert.equal(await page.locator(".ref-result").count(), 1);
	await button("Clear filters").click();
	await tab("All").click();
	await button("Filters").click();
	assert.equal(await page.locator(".ref-result").count(), 6);
	await page.locator(".ref-result").filter({ hasText: "Player:CanTrain" }).click();
	await heading("Player:CanTrain");
	await button("Copy signature").click();
	assert.equal(await page.evaluate(() => navigator.clipboard.readText()), byId.get("player-cantrain-42").signature);
	await button("Add favorite").click();
	await page.locator('.ref-tabs a[href$="#lua-doc-example"]').click();
	await page.reload();
	await page.waitForFunction(() => {
		const rect = document.querySelector("#lua-doc-example")?.getBoundingClientRect();
		return rect && rect.top > 0 && rect.top < innerHeight;
	});
	await button("Favorites").click();
	await page.locator(".ref-shortcuts a").filter({ hasText: "CanTrain" }).click();
	await heading("Player:CanTrain");
	await button("Remove favorite").waitFor();
	await input.fill("PlayerDoTurn");
	await tab("GameEvents").click();
	await page.locator(".ref-result").first().click();
	await button("Copy event registration").click();
	assert.match(await page.evaluate(() => navigator.clipboard.readText()), /GameEvents\.PlayerDoTurn\.Add\(onPlayerDoTurn\)/);
	await button("Recent").click();
	assert.equal(await page.locator(".ref-shortcuts a strong").first().textContent(), "PlayerDoTurn");
	await checkWidth();

	await page.goto("/schema-browser");
	await input.fill("UNIT_ARCHER");
	await heading("UNIT_ARCHER");
	await page.locator(".schema-inspector a").filter({ hasText: "TECH_ARCHERY" }).click();
	await heading("TECH_ARCHERY");
	assert.equal(new URL(page.url()).searchParams.get("rowIndex"), "3");
	await tab("Columns").click();
	await page.locator(".ref-hero .ref-back").click();
	await heading("UNIT_ARCHER");
	assert.equal(await input.inputValue(), "UNIT_ARCHER");
	await tab("Columns").click();
	await page.getByLabel("Filter columns").fill("PrereqTech");
	await page.reload();
	await button("Copy column PrereqTech").waitFor();
	assert.equal(await page.getByLabel("Filter columns").inputValue(), "PrereqTech");
	await tab("Related Lua").click();
	await page.locator(".schema-lua-row").filter({ hasText: "Player:CanTrain" }).first().waitFor();
	await tab("Rows").click();
	await button("Expand table").click();
	await page.getByLabel("Jump to column").selectOption("PrereqTech");
	await page.waitForFunction(() => document.querySelector(".ref-grid").scrollLeft > 0);
	await button("Visible columns").click();
	await button("Only pinned").click();
	assert.equal(await page.locator(".ref-grid th").count(), 2);
	await button("Show all").click();
	await button("Close columns").click();
	await button("Exit wide table").click();
	await checkWidth();

	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/lua-api-explorer");
	await page.locator(".ref-launch").waitFor();
	await page
		.locator(".ref-launch a")
		.filter({ hasText: "PlayerAdoptPolicyBranch" })
		.evaluate((el) => el.scrollIntoView({ block: "center" }));
	const launchScroll = await page.evaluate(() => window.scrollY);
	assert.ok(launchScroll > 500);
	await page.locator(".ref-launch a").filter({ hasText: "PlayerAdoptPolicyBranch" }).click();
	await heading("GameEvents.PlayerAdoptPolicyBranch");
	await button("Back to results").click();
	await page.waitForFunction((y) => Math.abs(window.scrollY - y) < 3, launchScroll);
	await page.goto("/lua-api-explorer?dataset=game-events&mode=names");
	await input.fill("PlayerDoTurn");
	await page.locator(".ref-result").first().click();
	await heading("GameEvents.PlayerDoTurn");
	await button("Back to results").click();
	await input.waitFor();
	assert.equal(await input.inputValue(), "PlayerDoTurn");
	await checkWidth();
	await page.goto("/schema-browser");
	await input.fill("UNIT_ARCHER");
	await page.locator(".ref-result").first().click();
	await button("Inspect").click();
	await heading("UNIT_ARCHER");
	await page.getByLabel("Find a field").fill("PrereqTech");
	await page.locator("dialog a").filter({ hasText: "TECH_ARCHERY" }).click();
	await page.locator("dialog h3").filter({ hasText: "TECH_ARCHERY" }).waitFor();
	await button("Close inspector").click();
	await checkWidth();
	await button("Back to results").click();
	await input.waitFor();
	assert.equal(await input.inputValue(), "UNIT_ARCHER");
	assert.deepEqual(errors, []);
});

test("Schema SQL previews a mod on a fresh snapshot and exports only the script", { skip: !baseURL }, async (t) => {
	const { chromium } = require(process.env.REFERENCE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 960 }, permissions: ["clipboard-read", "clipboard-write"] });
	await page.route("**/*", (route) => (new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort()));
	const errors = [];
	page.on("pageerror", (error) => errors.push(error.message));
	const tab = (name) => page.getByRole("tab", { name, exact: true });
	const button = (name) => page.getByRole("button", { name, exact: true });
	const script = page.getByRole("textbox", { name: "SQL script" });
	const query = page.getByRole("textbox", { name: "Test query" });
	const archer = page.getByRole("table", { name: "SQL results" }).getByRole("row").filter({ hasText: "UNIT_ARCHER" });

	await page.goto("/schema-browser?table=Units&tab=rows");
	await tab("SQL").click();
	assert.match(await script.inputValue(), /FROM\s+"?Units\b/i);
	await page.getByLabel("Load example").selectOption({ label: "Change Archer cost" });
	const update = await script.inputValue();
	assert.match(update, /UPDATE Units\s+SET Cost = Cost \+ 5\s+WHERE Type = 'UNIT_ARCHER';/i);
	assert.match(await query.inputValue(), /SELECT/i);
	await tab("Columns").click();
	await tab("SQL").click();
	assert.equal(await script.inputValue(), update);
	await button("Run SQL").click();
	await archer.getByRole("cell", { name: "45", exact: true }).waitFor();
	await button("Copy SQL").click();
	assert.equal(await page.evaluate(() => navigator.clipboard.readText()), update);
	const [download] = await Promise.all([page.waitForEvent("download"), button("Download .sql").click()]);
	assert.match(download.suggestedFilename(), /\.sql$/i);
	assert.equal((await readFile(await download.path(), "utf8")).trim(), update.trim());

	await page.setViewportSize({ width: 390, height: 844 });
	await query.clear();
	await script.fill("SELECT Type, Cost FROM Units WHERE Type = 'UNIT_ARCHER';");
	await script.press("Control+Enter");
	await archer.getByRole("cell", { name: "40", exact: true }).waitFor();
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await script.fill("SELECT FROM Units;");
	await button("Run SQL").click();
	await page.getByRole("alert").waitFor();
	assert.deepEqual(errors, []);
});
