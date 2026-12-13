import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { recipeLaunchRecipes as recipes, wizardCards } from "../src/lib/data/generatorPageData.js";
import { nameList, newProject, restoreProject, artModel, profileFor } from "../src/lib/generators/generatorProject.js";
import { starterModel, starterFilesFor, artFiles, namingFiles, leaderFiles } from "../src/lib/generators/generatorFiles.js";
import { indexPattern, searchPatterns, describeFiles, fileSelection, patternCategories } from "../src/lib/utils/patternLibrary.js";
import { codeLines, codeReferences, exampleIdentifiers } from "../src/lib/utils/snippetCode.js";
const require = createRequire(import.meta.url);
const schema = require("../src/lib/data/civ-schema.json");
const api = require("../src/lib/data/civ-lua-api.json");
const catalog = recipes.map(indexPattern);
const find = (id) => catalog.find((p) => p.id === id);

test("a session draft migrates once and overrides follow only their own fields", () => {
	const project = restoreProject(
		null,
		JSON.stringify({ civ: "My Civ", leader: "First", unit: "My Guard", kind: "improvement", second: "Tea Field", ids: {} }),
	);
	const model = starterModel(project.starter);
	project.art.overrides.war = "ManuallyChosen";
	project.art.unitArt = true;
	project.art.landmarkArt = true;
	const art = artModel(project.starter, project.art);
	assert.equal(art.unit.unitType, model.primary.type);
	assert.equal(art.fields.peace, model.identity.fileStem + "_Peace");
	assert.equal(art.landmark.type, "ART_DEF_" + model.secondary.type);
	assert.equal(art.fields.war, "ManuallyChosen");
	assert.match(artFiles(art, project.art).files[0].code, /ManuallyChosen/);
	project.starter.leader = "Second";
	project.tuning.override = "LEADER_INDEPENDENT";
	project.art.scale = 0.5;
	project.naming.cities = "Rome\nRavenna";
	const saved = restoreProject(JSON.stringify(project), JSON.stringify({ leader: "First" }));
	assert.deepEqual(project, saved);
	const changed = artModel(saved.starter, saved.art);
	assert.equal(changed.fields.peace, "MyCiv_Second_Peace");
	assert.equal(changed.fields.war, "ManuallyChosen");
	assert.equal(saved.tuning.override, "LEADER_INDEPENDENT");
});

test("starter preview includes every ZIP file byte for byte, including the fallback XML", () => {
	const model = starterModel(newProject().starter);
	const { files, zipEntries } = starterFilesFor(model);
	assert.deepEqual(
		files.map((f) => [f.path, f.code]),
		zipEntries.filter((e) => !e.name.endsWith("/")).map((e) => [e.name, e.content]),
	);
	assert.equal(files.length, 6);
	assert.match(files.find((f) => f.id === "leader-scene").code, /Maitreya_Diplo\.dds/);
	assert.equal(fileSelection(files, new URLSearchParams("file=game-text")).file.language, "xml");
});

test("naming identifies duplicate displayed names and conflicting tags on their original lines", () => {
	const cities = nameList(" 1. Boréa \n\n• Borea\n3) BOREA \n- King's & Queen's", "CIVILIZATION_TEST", false, true);
	assert.equal(cities.entries[0].text, "Boréa");
	assert.deepEqual(
		cities.issues.map((i) => [i.line, i.first, i.duplicate, i.conflict]),
		[
			[3, 1, false, true],
			[4, 3, true, true],
		],
	);
	assert.equal(cities.unique, "Boréa\nKing's & Queen's");
	const spies = nameList("Lin\n lin \nLu", "CIVILIZATION_TEST", true);
	assert.equal(spies.issues[0].conflict, false);
	assert.equal(spies.unique, "Lin\nLu");
	const output = namingFiles("Test", "CIVILIZATION_TEST", cities.entries, spies.entries);
	assert.match(output.files[1].code, /&amp;/);
	assert.match(output.files[0].code, /TXT_KEY_SPY_NAME_TEST_2/);
});

test("every playable leader can be used as a profile without changing the target or losing high weights", () => {
	const ids = schema.tables
		.find((t) => t.name === "Leaders")
		.rows.map((row) => row.Type)
		.filter((id) => id !== "LEADER_BARBARIAN");
	assert.equal(ids.length, 43);
	for (const id of ids) {
		const { profile } = profileFor(schema, id);
		assert.deepEqual(
			Object.values(profile).map((group) => Object.keys(group).length),
			[13, 7, 5, 38],
		);
		const sql = leaderFiles("MyCiv", "LEADER_MY_LEADER", profile).files[0].code;
		assert.match(sql, /LEADER_MY_LEADER/);
		assert.doesNotMatch(sql, /undefined|NaN/);
	}
	assert.equal(profileFor(schema, "LEADER_GANDHI").profile.flavors.FLAVOR_USE_NUKE, 12);
	assert.ok(profileFor(schema, "LEADER_POCATELLO").missing.length);
	assert.ok(profileFor(schema, "LEADER_HARUN_AL_RASHID").duplicates.length);
});

test("pattern search covers source filenames, references, code, categories and language filters", () => {
	assert.equal(searchPatterns(catalog, "", "", "all").length, 88);
	for (const p of catalog) {
		assert.ok(patternCategories[p.category] && p.when && p.mistake && p.test && p.replace);
		for (const file of p.example.files) assert.ok(searchPatterns(catalog, file.path, "", file.language).some((row) => row.pattern === p));
	}
	assert.equal(searchPatterns(catalog, "DummyBuildingChecks.lua", "", "all")[0].hit.language, "lua");
	assert.ok(searchPatterns(catalog, "CityCanConstruct", "core-data", "lua").some((row) => row.pattern.id === "dummy-building-scaffold"));
	assert.equal(searchPatterns(catalog, "CityCanConstruct", "core-data", "ini").length, 0);
	assert.ok(searchPatterns(catalog, "BuildingClasses", "", "sql").some((row) => row.pattern.id === "dummy-building-scaffold"));
});

test("all variant and file links round trip and preserve the shared decision guide", () => {
	let manifests = 0;
	for (const p of catalog) {
		const files = describeFiles(p.example.files, p.variants);
		for (const file of files) {
			const { visible, file: selected } = fileSelection(files, new URLSearchParams({ file: file.id, variant: file.choice }));
			assert.equal(selected, file, p.title);
			if (file.choice) assert.equal(visible.filter((f) => f.choice).length, 1);
			else if (!p.variants) assert.equal(visible.length, files.length);
			if (file.code.startsWith("<Mod ")) {
				assert.equal(file.path, ".modinfo");
				manifests++;
			}
		}
	}
	assert.equal(manifests, 7);
	const p = find("ui-addin-vs-ui-override-decision-guide");
	const { visible, file } = fileSelection(describeFiles(p.example.files, p.variants), new URLSearchParams("variant=ui-override&file=modinfo"));
	assert.equal(visible.length, 2);
	assert.match(file.code, /CultureOverview/);
});

test("tokenization is lossless, event links resolve, and custom identifiers stay highlighted", () => {
	const events = new Set(api.gameEvents.map((e) => e.name));
	const types = new Set(schema.tables.flatMap((t) => t.rows.map((row) => row.Type)));
	for (const p of catalog) {
		const links = codeReferences(api, p.touchpoints);
		const custom = new Set(exampleIdentifiers(p.example.files));
		for (const f of p.example.files) {
			const rebuilt = codeLines(f.code, f.language, links, custom)
				.map((line) => line.map((t) => t.text).join(""))
				.join("\n");
			assert.equal(rebuilt, f.code);
			for (const [, key] of f.code.matchAll(/GameInfoTypes\.([A-Z0-9_]+)/g)) assert.ok(types.has(key) || custom.has(key), key);
			for (const match of f.code.matchAll(/GameEvents\.(\w+)\.Add/g)) assert.ok(events.has(match[1]), match[1]);
		}
	}
	const files = find("dummy-building-scaffold").example.files;
	const custom = new Set(exampleIdentifiers(files));
	const tokens = files.flatMap(f => codeLines(f.code, f.language, new Map(), custom).flat());
	const highlighted = tokens.filter(t => t.kind === "custom").map(t => t.text);
	assert.ok(highlighted.includes("BUILDING_CMC_DUMMY_GARRISON"));
	assert.ok(highlighted.includes("TXT_KEY_BUILDING_CMC_DUMMY_GARRISON_HELP"));
	assert.ok(!highlighted.includes("BUILDING_BARRACKS"));
});

test("training and scripted creation both apply the example promotion", (t) => {
	const code = find("promotion-on-train-promotion-on-create").example.files[0].code;
	const script = `local count = 0
 local callback
 GameInfoTypes = { PROMOTION_DRILL_1 = 1 }
 GameEvents = { CityTrained = { Add = function(fn) callback = fn end } }
 local unit = {SetHasPromotion = function(_,id,v) assert(id==1 and v); count=count+1 end}
 local player = {InitUnit=function() return unit end,GetUnitByID=function(_,id) if id==8 then return unit end end}
 Players = {[2]=player}
 ${code}
 callback(2,3,8)
 callback(2,3,9)
 assert(spawnWithPromotion(player,10,2,1)==unit)
 assert(count==2)`;
	const result = spawnSync("lua", ["-"], { input: script, encoding: "utf8" });
	if (result.error?.code === "ENOENT") return t.skip("lua not installed");
	assert.equal(result.status, 0, result.stderr);
});

const baseURL = process.env.REFERENCE_BASE_URL;
async function browserPage(t, width = 1440) {
	const { chromium } = require(process.env.REFERENCE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const context = await browser.newContext({ baseURL, viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
	context.setDefaultTimeout(6500);
	const page = await context.newPage();
	const errors = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	t.after(() => assert.deepEqual(errors, []));
	await context.route("**/*", (route) => (route.request().url().startsWith(baseURL) ? route.continue() : route.abort()));
	return page;
}
test("every generator shows its guide above the form without extra preview or share controls", { skip: !baseURL }, async (t) => {
	const page = await browserPage(t);
	await page.goto("/template-generators");
	for (const card of wizardCards) {
		await page.locator(".generator-tabs a").filter({ hasText: card.title }).click();
		const guide = page.locator(".generator-guide");
		assert.equal(await guide.locator("h2").innerText(), card.title);
		assert.equal(await guide.locator("p").innerText(), card.copy);
		assert.deepEqual(await guide.locator("h3").allTextContents(), ["Needs", "Produces"]);
		assert.deepEqual(await guide.locator("li:visible").allTextContents(), [...card.asks, ...card.outputs]);
		assert.equal(await guide.locator("details").count(), 0);
		assert.equal(await page.getByRole("link", { name: /^(Preview generated files|View code)$/ }).count(), 0);
		assert.equal(await page.locator('.wizard-page button[aria-label^="Copy "][aria-label$=" link"]').count(), 0);
		assert.equal(await page.getByRole("link", { name: "Jump to ZIP download" }).count(), card.title === "Civilization Starter" ? 1 : 0);
	}
});
test("generator drafts persist changes, import settings, download the skeleton and reveal exact files", { skip: !baseURL }, async (t) => {
	const page = await browserPage(t);
	const field = (key) => page.locator("#gen-" + key);
	const open = (slug) => page.locator('[data-section="' + slug + '"]').click();
	const pre = page.locator(".code-frame pre");
	await page.goto("/template-generators?generator=civilization-scaffold");
	await page.locator("#generator-title").waitFor();
	assert.equal(await page.locator(".starter-steps h3").count(), 3);
	assert.equal(await page.locator(".folder").count(), 0);
	await field("civ").fill("Ferndale");
	await field("leader").fill("Ivy");
	await field("unit").fill("");
	assert.ok(await page.locator(".starter-download").isDisabled());
	assert.equal(await page.locator("a[download]").count(), 0);
	await field("unit").fill("Tree Guard");
	assert.deepEqual(await field("files").locator("dd").allTextContents(), ["Ferndale (Ivy)", "Ferndale_Ivy_Skeleton.zip"]);
	await page.getByRole("link", { name: "Jump to ZIP download" }).click();
	await page.locator("#gen-download:focus").waitFor();
	assert.equal(await page.locator("a.starter-download small").textContent(), "Ferndale_Ivy_Skeleton.zip");
	const [download] = await Promise.all([page.waitForEvent("download"), page.getByText("Download starter ZIP", { exact: true }).click()]);
	assert.equal(download.suggestedFilename(), "Ferndale_Ivy_Skeleton.zip");
	const zip = spawnSync("python3", [
		"-c",
		"import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert len([p for p in z.namelist() if not p.endswith('/')])==6; assert b'Ivy_Diplo.dds' in z.read('Ferndale (Ivy)/Art/Leaderscene/Ivy_Scene.xml')",
		await download.path(),
	]);
	assert.equal(zip.status, 0, String(zip.stderr));
	assert.equal(await page.locator(".file-tabs a").count(), 6);
	await page.locator(".file-tabs a").last().click();
	assert.match(page.url(), /file=leader-scene/);
	assert.match(await pre.textContent(), /Ivy_Diplo\.dds/);
	assert.equal(await page.getByRole("button", { name: /^Copy (code|filename|file link|path)$/i }).count(), 0);
	await open("city-spy-naming");
	assert.equal(await field("target").inputValue(), "CIVILIZATION_FERNDALE");
	await page.getByLabel("Strip bullets and numbering").check();
	await field("cities").fill("  1. Pine \n2. Elm\n  • Pine");
	await page.getByRole("button", { name: "Remove duplicates" }).click();
	assert.equal(await field("cities").inputValue(), "Pine\nElm");
	await page.locator(".file-tabs a").last().click();
	await page.getByRole("button", { name: "Copy rows" }).click();
	const rows = await page.evaluate(() => navigator.clipboard.readText());
	assert.match(rows, /TXT_KEY_CITY_NAME_FERNDALE_ELM/);
	assert.doesNotMatch(rows, /GameData/);
	await page.reload();
	assert.equal(await field("cities").inputValue(), "Pine\nElm");
	assert.match(await pre.textContent(), /GameData/);
	await open("leader-behavior-tuning");
	assert.equal(await field("target").inputValue(), "LEADER_IVY");
	const sections = page.locator(".leader-layout .gen-section");
	assert.equal(await sections.locator('button, select, input[type="search"], input[type="checkbox"]').count(), 0);
	const profile = newProject().tuning;
	for (const group of ["personality", "major", "minor", "flavors"]) {
		const rows = field(group).locator(".weight");
		assert.equal(await rows.count(), Object.keys(profile[group]).length);
		assert.ok(await rows.evaluateAll(items => items.every(row => {
			const note = row.querySelector("small");
			return note?.innerText.trim() && note.getClientRects().length &&
				[...row.querySelectorAll("input")].every(input => input.getAttribute("aria-describedby") === note.id);
		})), group);
	}
	await page.getByRole("combobox", { name: "Starting profile" }).selectOption("LEADER_GANDHI");
	assert.match(await field("profile-note").innerText(), /^\d+ stock leaders · Keeps your leader ID$/);
	assert.equal(await field("target").inputValue(), "LEADER_IVY");
	assert.equal(await field("FLAVOR_USE_NUKE").inputValue(), "12");
	await field("Boldness").fill("9");
	assert.match(await field("profile-note").innerText(), / · 1 edit$/);
	assert.equal(await page.getByRole("slider", { name: "Boldness slider" }).inputValue(), "9");
	assert.match(await pre.textContent(), /Boldness = 9,/);
	await page.getByRole("link", { name: "Flavors", exact: true }).click();
	await page.locator("#gen-flavors:focus").waitFor();
	await page.reload();
	assert.equal(await field("Boldness").inputValue(), "9");
	assert.equal(await field("FLAVOR_USE_NUKE").inputValue(), "12");
	await open("art-audio-setup");
	assert.equal(await field("art-peace").inputValue(), "Ferndale_Ivy_Peace");
	await field("art-war").fill("CustomWar");
	await page.locator('a[href*="section=unit-art"]').first().click();
	await page.getByLabel("Include unit art in SQL").check();
	assert.equal(await field("art-unit").inputValue(), "Tree Guard");
	await page.reload();
	await page.locator("#gen-unit-art[open]").waitFor();
	assert.match(await pre.textContent(), /CustomWar/);
	assert.match(await pre.textContent(), /ART_DEF_UNIT_FERNDALE_TREE_GUARD/);
	const token = await page.evaluate(async () => {
		const token = Date.now() + "-5-6-7-8";
		await new Promise((resolve, reject) => {
			const request = indexedDB.open("cmc-dds-handoffs", 1);
			request.onupgradeneeded = () => request.result.createObjectStore("transfers");
			request.onerror = () => reject(request.error);
			request.onsuccess = () => {
				const tx = request.result.transaction("transfers", "readwrite");
				tx.objectStore("transfers").put(
					[{ atlas: "FERNDALE_ICON_ATLAS", iconSize: 128, filename: "Imported.dds", iconsPerRow: 2, iconsPerColumn: 2 }],
					token + "art",
				);
				tx.oncomplete = () => {
					request.result.close();
					resolve();
				};
				tx.onabort = () => reject(tx.error);
			};
		});
		return token;
	});
	const receiver = await page.context().newPage();
	await receiver.goto("/template-generators?generator=art-audio-setup#dds-art=" + token);
	await receiver.getByText("Imported rows (1)").waitFor();
	await pre.filter({ hasText: "Imported.dds" }).waitFor();
	await receiver.close();
	await page.getByRole("button", { name: "Manual settings" }).click();
	assert.doesNotMatch(await pre.textContent(), /Imported\.dds/);
	assert.match(await pre.textContent(), /CustomWar/);
	await page.getByRole("button", { name: "Reset generator" }).click();
	await page.locator("dialog[open] button").last().click();
	assert.equal(await field("art-war").inputValue(), "Ferndale_Ivy_War");
	await open("city-spy-naming");
	assert.equal(await field("cities").inputValue(), "Pine\nElm");
});
test("pattern search, linked identifiers, variants, favorites and mobile history", { skip: !baseURL }, async (t) => {
	const page = await browserPage(t);
	const pre = page.locator(".code-frame pre"),
		results = page.locator(".ref-result");
	await page.goto("/pattern-library");
	await results.first().waitFor();
	assert.equal(await results.count(), 88);
	const titles = results.locator("strong");
	const starters = [
		"Dummy Building Scaffold", "Log & Debug Triage", "Unit Spawn Workflow",
		"Unique Replacement Setup", "Requirements Gate Pattern", "City Capture / Found / Construct Hooks",
	];
	assert.deepEqual((await titles.allTextContents()).slice(0, 6), starters);
	assert.equal(await results.first().getAttribute("aria-current"), "true");
	const sort = page.getByLabel("Sort patterns");
	await sort.selectOption("name");
	const alphabetical = await titles.allTextContents();
	assert.deepEqual(alphabetical, [...alphabetical].sort((a, b) => a.localeCompare(b)));
	await sort.selectOption("relevance");
	assert.deepEqual((await titles.allTextContents()).slice(0, 6), starters);
	const input = page.getByRole("searchbox", { name: "Search patterns" });
	await input.fill("DummyBuildingChecks.lua");
	await input.press("Enter");
	assert.match(page.url(), /pattern=dummy-building-scaffold/);
	assert.match(await pre.textContent(), /CityCanConstruct/);
	const requirements = page.locator("#requirements");
	assert.deepEqual(await requirements.locator("h4:visible").allTextContents(), ["How it works", "What you need"]);
	assert.equal(await requirements.locator("li:visible").count(), 3);
	assert.equal(await requirements.locator("code").first().textContent(), "BuildingClasses");
	const guide = page.locator("#replace");
	assert.ok(await guide.isVisible());
	assert.ok((await guide.innerText()).includes(find("dummy-building-scaffold").replace));
	assert.equal(await guide.locator("input, button").count(), 0);
	assert.deepEqual(await page.locator(".file-tabs .ref-label").allTextContents(), ["SQL", "XML", "Lua"]);
	await page.getByRole("link", { name: "Game text", exact: true }).click();
	assert.match(page.url(), /file=xml/);
	assert.match(await pre.textContent(), /TXT_KEY_BUILDING_CMC_DUMMY_GARRISON/);
	await page.getByRole("button", { name: "Expand code" }).click();
	await page.locator(".expanded-code[open] pre").waitFor();
	assert.equal(await page.getByRole("button", { name: /^Copy (code|filename|file link|path)$/i }).count(), 0);
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Add favorite" }).click();
	await page.goto("/pattern-library?pattern=ui-addin-vs-ui-override-decision-guide&variant=ui-override&file=modinfo");
	assert.match(await pre.textContent(), /CultureOverview/);
	await page.locator(".variant-picker a").first().click();
	assert.match(await pre.textContent(), /GenericCityInfoAddin/);
	await page.goBack();
	await page.locator(".variant-picker a[aria-current]").filter({ hasText: "UI override" }).waitFor();
	await page.getByRole("button", { name: "Favorites", exact: true }).click();
	await page.locator(".ref-shortcut").filter({ hasText: "Dummy Building Scaffold" }).waitFor();
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/pattern-library");
	await results.nth(50).scrollIntoViewIfNeeded();
	const original = await page.evaluate(() => scrollY);
	await results.nth(50).click();
	await page.getByRole("button", { name: "Back to patterns" }).click();
	await page.waitForFunction((y) => Math.abs(scrollY - y) < 8, original);
	assert.equal(await results.nth(50).getAttribute("aria-current"), "true");
	await page.goto("/template-generators");
	const tools = page.locator(".generator-tabs");
	await tools.locator("a").last().click();
	assert.equal(await tools.isVisible(), false);
	await page.getByRole("button", { name: "Back to generators" }).click();
	await tools.waitFor();
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});
