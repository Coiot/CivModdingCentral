import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { recipeLaunchRecipes, wizardCards } from "../src/lib/data/generatorPageData.js";
import { mapLinks, modDoctorLinks, religionLinks, technologyLinks, unitUpgradeLinks } from "../src/lib/data/helpfulLinks.js";
import { civIconMakerLinks, ddsConverterLinks, uiScreenHelperLinks } from "../src/lib/data/artToolLinks.js";
import { galleryHref, readGalleryLocation } from "../src/lib/data/gameArtGallery.js";
import { adaptUniqueTask, secondUniques } from "../src/lib/data/plannerUniques.js";
import { plannerDeliverables, siteResourceForHref, siteResourcesById } from "../src/lib/data/guidedPlannerData.js";
import { SCREEN_DEFINITIONS } from "../src/lib/ui-preview/metadata.js";
import { initialSettings, workflows, settingsFor } from "../src/lib/utils/ddsWorkflows.js";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";
import { linkSurfaceClass, referenceSlug } from "../src/lib/utils/siteLinks.js";

const require = createRequire(import.meta.url);
const lua = require("../src/lib/data/civ-lua-api.json");
const tables = new Map(require("../src/lib/data/civ-schema.json").tables.map(table => [table.name, table]));
const catalog = require("../static/gallery-assets/manifest.json");
const recipes = new Map(recipeLaunchRecipes.map(recipe => [referenceSlug(recipe.title), recipe]));
const generators = new Set(wizardCards.map(card => referenceSlug(card.title)));
const url = href => new URL(href, "https://example.org");

function checkDestination(href) {
	const { pathname, search, searchParams: params } = url(href);
	assert.ok(siteResourceForHref(href)?.icon, href);
	if (pathname === "/schema-browser" && params.has("table")) {
		const table = tables.get(params.get("table"));
		assert.ok(table, href);
		assert.ok(["columns", "rows", "relationships", "companions"].includes(params.get("tab")), href);
		if (params.has("rowIndex")) assert.equal(table.rows[params.get("rowIndex")]?.Type, params.get("rowFilter"), href);
	}
	if (pathname === "/lua-api-explorer") {
		const entries = { methods: lua.methods, "game-events": lua.gameEvents }[params.get("dataset")];
		assert.ok(entries, href);
		if (params.has("entry")) assert.ok(entries.some(row => row.id === params.get("entry")), href);
	}
	if (pathname === "/pattern-library") assert.ok(recipes.has(params.get("pattern")), href);
	if (pathname === "/template-generators") assert.ok(generators.has(params.get("generator")), href);
	if (pathname === "/dds-converter") {
		const workflow = params.get("workflow");
		assert.ok(Object.hasOwn(workflows, workflow), href);
		const settings = initialSettings({}, search);
		assert.equal(settings.workflow, workflow);
		if (params.has("preset")) assert.equal(settings.preset, params.get("preset"), href);
	}
	if (pathname === "/ui-screen-viewer" && params.has("screen")) {
		assert.ok(SCREEN_DEFINITIONS.some(screen => screen.id === params.get("screen")), href);
	}
	if (pathname === "/game-art-gallery") assert.equal(galleryHref(readGalleryLocation(search, catalog)), href);
}

test("Helpful Links use valid destinations and short descriptions without hyphens", () => {
	const panels = [mapLinks(), religionLinks, technologyLinks(), unitUpgradeLinks(), modDoctorLinks(), civIconMakerLinks];
	for (const screen of SCREEN_DEFINITIONS) panels.push(uiScreenHelperLinks(screen.id));
	for (const [workflow, spec] of Object.entries(workflows)) {
		for (const preset of spec.presets || [null]) panels.push(ddsConverterLinks(settingsFor(workflow, { preset: preset?.id })));
	}
	for (const panel of panels) {
		assert.equal(new Set(panel.map(link => link.href)).size, panel.length);
		for (const { href, description } of panel) {
			assert.doesNotMatch(description, /[-‐‑–—]/);
			checkDestination(href);
		}
	}
	assert.equal(religionLinks.at(-1).href, "/ui-screen-viewer?screen=religion-selection");
	assert.equal(linkSurfaceClass("/mod-doctor?section=folder"), "is-support");
});

test("references open the named patterns, generators and Lua entries", () => {
	for (const card of [...recipeLaunchRecipes, ...wizardCards]) {
		for (const { href, label } of card.touchpoints) {
			if (href === "/pattern-library") {
				// In-page recipe buttons resolve by title in PatternLibrary.
				assert.ok(recipeLaunchRecipes.includes(card));
				assert.equal(recipes.get(referenceSlug(label))?.title, label);
				continue;
			}
			checkDestination(href);
			const { pathname, searchParams: params } = url(href);
			if (pathname === "/lua-api-explorer") {
				const entries = params.get("dataset") === "methods" ? lua.methods : lua.gameEvents;
				const entry = entries.find(e => e.id === params.get("entry"));
				assert.equal(entry.methodName || entry.name, label.split(/[.:]/).at(-1), href);
			}
			if (pathname === "/pattern-library") assert.equal(params.get("pattern"), referenceSlug(label));
			if (pathname === "/template-generators") assert.equal(params.get("generator"), referenceSlug(label));
		}
	}
});

test("planner references select the requested task resources", () => {
	const variants = Object.keys(secondUniques).flatMap(type => plannerDeliverables.map(task => adaptUniqueTask(task, type)).filter(task => !plannerDeliverables.includes(task)));
	for (const task of [...plannerDeliverables, ...variants]) {
		for (const [resource, href] of Object.entries(task.resourceHrefs || {})) {
			assert.ok(task.resourceIds.includes(resource), task.id);
			assert.equal(url(href).pathname, siteResourcesById[resource].href);
			checkDestination(href);
		}
	}
	assert.equal(plannerDeliverables.find(t => t.id === "uu").resourceHrefs["tech-tree-viewer"], "/tech-tree-viewer?view=upgrades");
});

test("row filters follow the selected tile, technology and base unit", () => {
	const selected = mapLinks({ terrain: "TERRAIN_COAST", resource: "RESOURCE_FISH" });
	assert.equal(url(selected[0].href).searchParams.get("rowFilter"), "TERRAIN_COAST");
	assert.equal(url(selected[1].href).searchParams.get("rowFilter"), "RESOURCE_FISH");
	assert.ok(!url(selected[2].href).searchParams.has("rowFilter"));
	assert.equal(url(technologyLinks("TECH_ARCHERY")[0].href).searchParams.get("rowFilter"), "TECH_ARCHERY");
	const units = require("../src/lib/data/unit-upgrade-paths.json");
	for (const dataset of Object.values(units)) {
		for (const [type, unit] of Object.entries(dataset)) {
			const links = unitUpgradeLinks(type, unit);
			assert.equal(url(links[0].href).searchParams.has("rowFilter"), unit.schemaRow != null);
			for (const link of links) checkDestination(link.href);
		}
	}
});

test("Mod Doctor uses report identifiers without including log excerpts or filenames", () => {
	const links = modDoctorLinks(analyzeModDoctorRecords([
		{ path: "Database.log", text: "table Units has no column named Missing" },
		{ path: "Lua.log", text: "Runtime Error: Private.lua:7: GameEvents.CityTrained is not available" },
		{ path: "Mod/Data.sql", text: "UPDATE Units SET Cost = 45;" },
	]));
	assert.equal(links[0].href, "/schema-browser?table=Units&tab=columns");
	assert.equal(links[1].href, "/lua-api-explorer?dataset=game-events&mode=names&q=CityTrained");
	assert.equal(links[2].href, "/pattern-library?pattern=sql-merge-delete-pattern");
	for (const link of links) assert.doesNotMatch(link.href, /Private|Missing|Runtime/);
});

test("DDS links select only valid workflows and presets without changing saved preferences", () => {
	const saved = settingsFor("icon_sheet", { preset: "leaders" });
	const prefs = { workflow: "icon_sheet", byWorkflow: { icon_sheet: saved } };
	assert.deepEqual(initialSettings(prefs, "?workflow=icon_sheet&preset=units"), settingsFor("icon_sheet", { preset: "units" }));
	assert.deepEqual(initialSettings(prefs, "?workflow=icon_sheet&preset=unknown"), saved);
	assert.deepEqual(initialSettings(prefs, "?workflow=constructor"), saved);
	assert.deepEqual(initialSettings(prefs), settingsFor("icon_sheet", { preset: "leaders" }));
});

const baseURL = process.env.HELPFUL_LINKS_BASE_URL;

test("related cards share directory icons and fit desktop and phone layouts", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.HELPFUL_LINKS_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.goto("/");
	await page.locator(".home-resource-directory").waitFor();
	const icons = await page.locator(".home-resource-directory .surface-card").evaluateAll(cards =>
		Object.fromEntries(cards.map(card => [card.pathname, card.querySelector(".surface-icon path").getAttribute("d")])));

	for (const [route, count, columns] of [
		["/civ-icon-maker", 4, 4],
		["/civ5mod-packager", 4, 4],
		["/tech-tree-viewer", 6, 3],
		["/map-viewer", 7, 3],
	]) {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(route);
		const cards = page.locator(".helpful-links-panel .surface-link-card");
		await cards.first().waitFor();
		await page.evaluate(() => document.fonts.ready);
		const links = await cards.evaluateAll(items => items.map(card => ({
			path: card.pathname,
			icon: card.querySelector(".surface-link-icon path").getAttribute("d"),
			label: card.querySelector(".surface-link-card-kind")?.textContent,
			title: card.querySelector(".surface-link-card-title").textContent,
			top: card.getBoundingClientRect().top,
		})));
		assert.equal(links.length, count, route);
		assert.equal(links.filter(link => link.top === links[0].top).length, columns, route);
		for (const { path, icon, label, title } of links) {
			assert.equal(icon, icons[path], title);
			assert.equal(label, route === "/civ5mod-packager" ? undefined : siteResourceForHref(path).label, title);
		}
		await page.setViewportSize({ width: 320, height: 800 });
		assert.ok(await cards.evaluateAll(items => items.every(card =>
			card.getBoundingClientRect().left === items[0].getBoundingClientRect().left && card.scrollWidth <= card.clientWidth + 1
		)), route);
	}
});

test("mobile links reveal the selected section after navigation, reload and browser history", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.HELPFUL_LINKS_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 800 } });
	await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	const page = await context.newPage();

	async function inView(tab, selector) {
		await tab.waitForFunction(css => {
			const box = document.querySelector(css)?.getBoundingClientRect();
			return box && box.top >= -1 && box.top < innerHeight && box.width > 0;
		}, selector);
	}

	await page.goto("/religion-support");
	for (const [name, selector, title] of [
		["ReligionFounded Hook", ".lua-detail-hero-copy h2", "GameEvents.ReligionFounded"],
		["Religions Table", ".schema-detail-hero-copy h2", "Religions"],
		["Religion / Belief Pattern", ".recipe-card-heading h3", "Religion / Belief Condition Check"],
	]) {
		const link = page.locator(".helpful-links-panel a").filter({ hasText: name });
		const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
		await inView(tab, selector);
		assert.equal(await tab.locator(selector).textContent(), title);
		await tab.close();
	}

	await page.goto("/workshop-uploader");
	await page.locator('a[href="/modinfo-builder?section=source"]').click();
	await inView(page, '[data-section="source"]:focus');
	await page.locator('a[href="/community-links?section=help"]').click();
	await inView(page, '[data-section="help"]:focus');
	await page.reload();
	await inView(page, '[data-section="help"]:focus');
	await page.goBack();
	await inView(page, '[data-section="source"]:focus');
	await page.goForward();
	await inView(page, '[data-section="help"]:focus');
});
