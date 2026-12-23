import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { plannerDeliverables, plannerTracks } from "../src/lib/data/guidedPlannerData.js";
import { SCREEN_DEFINITIONS } from "../src/lib/ui-preview/metadata.js";
import { assetHref, galleryGroup, galleryHref, galleryViews, gameArtGalleryPath, readGalleryLocation } from "../src/lib/data/gameArtGallery.js";
import { initialSettings, workflows } from "../src/lib/utils/ddsWorkflows.js";
import { quickJumpResults, withSearchIndex } from "../src/lib/utils/quickJumpSearch.js";
import {
	buildCbrxTechItems, buildDdsItems, buildGalleryItems, buildGalleryViews, buildPlannerTaskItems, buildScreenItems, buildToolSectionItems,
} from "../src/lib/utils/quickJumpDestinations.js";

const require = createRequire(import.meta.url);
const cbrx = require("../src/lib/data/cbrx-s6-tech-tree.json");
const art = require("../static/gallery-assets/manifest.json");
const sections = buildToolSectionItems();
const screens = buildScreenItems(SCREEN_DEFINITIONS);
const tasks = buildPlannerTaskItems(plannerTracks, plannerDeliverables);
const techs = buildCbrxTechItems(cbrx);

test("every direct destination has a distinct ID and a URL selecting its source record", () => {
	const all = [...screens, ...tasks, ...techs, ...sections, ...buildDdsItems(), ...buildGalleryViews(), ...buildGalleryItems(art)];
	assert.equal(new Set(all.map(item => item.href)).size, all.length);
	assert.equal(new Set(all.map((item) => item.id)).size, all.length);
	const check = (items, expected) => {
		assert.deepEqual(items.map(({ href, title }) => [href, title]).sort(), expected.sort());
	};
	check(screens, SCREEN_DEFINITIONS.map((s) => [`/ui-screen-viewer?screen=${s.id}`, s.label]));
	check(tasks, plannerDeliverables.map((t) => [`/guided-planner?lane=${t.track}&task=${t.id}`, t.label]));
	check(techs, cbrx.technologies.map((t) => [`/tech-tree-viewer?dataset=cbrx#${t.Type}`, cbrx.textByTag[t.Description]]));
	assert.equal(techs.find(({ id }) => id === "tech-tree-cbrx-TECH_OPTICS").subtitle,
		"CBRX, Ancient Era, 340 science on Standard");
	assert.ok(all.every(({ href }) => !href.includes("dataset=cbrx-s6")));
});

test("gallery shortcuts open their exact collections and leader scenes", () => {
	const gallery = [...buildGalleryViews(), ...buildGalleryItems(art)];
	const hrefs = new Set([gameArtGalleryPath, ...gallery.map(item => item.href)]);
	// Leader scenes are the default view and already have a result for the main page.
	for (const view of galleryViews) assert.ok(hrefs.has(galleryHref({ category: view })), view);
	for (const entry of art) {
		if (entry.category === "Leader scenes") assert.ok(hrefs.has(assetHref(entry)), entry.name);
		if (entry.civilization) assert.ok(hrefs.has(galleryHref({ category: "All art", civilization: entry.civilization })));
		if (entry.group) assert.ok(hrefs.has(galleryHref({ category: entry.category, group: galleryGroup(entry, entry.category) })), entry.group);
		if (entry.artGroup) assert.ok(hrefs.has(galleryHref({ category: "Artwork", group: entry.artGroup })), entry.artGroup);
	}
	for (const { href } of gallery) {
		const view = readGalleryLocation(new URL(href, "https://example.org").search, art);
		assert.equal(galleryHref({ ...view, item: view.selected?.id }), href);
	}
});

test("every DDS workflow and preset is searchable and loads the intended settings", () => {
	const items = buildDdsItems();
	const expected = Object.entries(workflows).flatMap(([id, workflow]) => [
		[id, undefined], ...(workflow.presets || []).map(preset => [id, preset.id]),
	]);
	const locations = items.map(item => new URL(item.href, "https://example.org"));
	assert.deepEqual(locations.map(({ searchParams: p }) => [p.get("workflow"), p.get("preset") ?? undefined]), expected);
	for (const { search, searchParams: params } of locations) {
		const settings = initialSettings({}, search);
		assert.equal(settings.workflow, params.get("workflow"));
		if (params.has("preset")) assert.equal(settings.preset, params.get("preset"));
	}
});

test("tool names and common modding terms find the relevant sections ahead of incidental matches", () => {
	const items = [
		...sections, ...buildDdsItems(), ...buildGalleryViews(), ...buildGalleryItems(art), ...screens,
		{ title: "Buildings", type: "Schema Table" },
		{ title: "Units", type: "Schema Table" },
		{ title: "Units, UNIT_WORKER", type: "Schema Row", keywords: ["unit_icons.dds"], searchBoost: 56 },
		{ title: "Compatibility", type: "Pattern", keywords: ["modinfo dependencies"] },
	].map(withSearchIndex);
	for (const [query, href] of [
		["modinfo dependencies", "/modinfo-builder?section=dependencies"],
		["Import into VFS", "/modinfo-builder?section=files"],
		["OnModActivated", "/modinfo-builder?section=actions"],
		["InGameUIAddin", "/modinfo-builder?section=entry-points"],
		["Database.log", "/mod-doctor?section=logs"],
		["compare logs", "/mod-doctor?section=compare"],
		["Workshop downloads", "/workshop-uploader?section=downloads"],
		["Workshop Windows", "/workshop-uploader?section=windows"],
		["Apple Silicon", "/workshop-uploader?section=macos"],
		["AppImage", "/workshop-uploader?section=linux"],
		["Steam Cloud", "/workshop-uploader?section=requirements"],
		["install uploader", "/workshop-uploader?section=installation"],
		["Workshop screenshots", "/workshop-uploader?section=screenshots"],
		["publishedfileid", "/workshop-uploader?section=troubleshooting"],
		["civ5mod package", "/civ5mod-packager?section=package"],
		["Civ V Helpline", "/community-links?section=help&resource=civ-v-helpline"],
		["Modding Help & Resources", "/community-links?section=help"],
		["Fire Emblem Modding", "/community-links?section=communities&resource=fire-emblem-modding"],
		["map export", "/map-viewer?panel=export"],
		["Africa Large map", "/map-viewer?map=africa-large"],
		["YnAEMP", "/map-viewer?panel=ynaemp"],
		["CBRX unit upgrades", "/tech-tree-viewer?view=upgrades&dataset=cbrx"],
		["CBRX Tech Tree", "/tech-tree-viewer?dataset=cbrx"],
		["unit upgrades", "/tech-tree-viewer?view=upgrades"],
		["GameEvents", "/lua-api-explorer?dataset=game-events&mode=names"],
		["Units columns", "/schema-browser?table=Units&tab=columns"],
		["SQL editor", "/schema-browser?table=Units&tab=sql"],
		["Buildings SQL", "/schema-browser?table=Buildings&tab=sql"],
		["Buildings relationships", "/schema-browser?table=Buildings&tab=relationships"],
		["DDS leaderscene", "/dds-converter?workflow=screen&preset=diplo-wide"],
		["DDS unit icons", "/dds-converter?workflow=icon_bundle&preset=units"],
		["civ alphas", "/game-art-gallery?category=alpha-masks&group=civilization-alphas"],
		["gallery icons", "/game-art-gallery?category=icons"],
		["Morocco leader scene", "/game-art-gallery?item=ahmad-almansur"],
		["Game Setup", "/ui-screen-viewer?screen=game-setup"],
	]) {
		const [top] = quickJumpResults([], items, query, { limit: 15, columnMin: 3, rowMin: 3 });
		assert.equal(top?.href, href, query);
	}
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("search results and previews share tool icons across direct and nested links", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.goto("/");
	const trigger = page.getByRole("button", { name: "Open quick jump" });
	await trigger.click();
	const field = page.getByRole("searchbox");
	const active = page.locator(".quick-jump-item-button.is-active");
	const preview = page.locator(".quick-jump-preview");
	const icon = locator => locator.locator("svg path").first().getAttribute("d");
	for (const [query, path] of [
		["Workshop Uploader", "/workshop-uploader"],
		["Workshop Windows", "/workshop-uploader"],
		["Buildings", "/schema-browser"],
		["Core Code", "/guided-planner"],
	]) {
		await field.fill(query);
		await page.locator(`.quick-jump-item-button.is-active[href^="${path}"]`).waitFor();
		const expected = await icon(page.locator(`.home-resource-directory a[href="${path}"]`));
		assert.equal(await icon(active), expected, query);
		assert.equal(await icon(preview), expected, query);
	}
	await field.fill("Buildings");
	await field.press("ArrowUp");
	const list = page.locator(".quick-jump-results");
	assert.ok(await list.evaluate(el => el.scrollTop > 0));
	assert.equal(await preview.locator("h3").textContent(), await active.locator(".quick-jump-item-title").textContent());
	await field.fill("Workshop Uploader");
	assert.equal(await list.evaluate(el => el.scrollTop), 0);
	await page.setViewportSize({ width: 320, height: 568 });
	const toggle = page.getByRole("button", { name: "Preview Workshop Uploader", exact: true });
	await toggle.click();
	await page.locator(".mobile-preview").waitFor();
	assert.equal(await toggle.getAttribute("aria-expanded"), "true");
	assert.ok(await list.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
	await field.fill("zzzznomatcheszzzz");
	await page.locator(".quick-jump-empty").waitFor();
	await page.getByRole("button", { name: "Close search" }).click();
	await field.waitFor({ state: "hidden" });
	assert.ok(await trigger.evaluate(button => document.activeElement === button));
});

test("site search reveals sections on mobile, including repeated jumps and history", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 725 } });
	await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	const page = await context.newPage();
	await page.goto("/");
	async function jump(query, href) {
		await page.getByRole("button", { name: "Open quick jump" }).click();
		const field = page.getByRole("searchbox", { name: "Search tools and resources" });
		await field.fill(query);
		await page.locator(`.quick-jump-item-button.is-active[href="${href}"]`).waitFor();
		assert.ok(await page.locator(".quick-jump-dialog").evaluate(el => el.scrollWidth <= el.clientWidth + 1), query);
		await field.press("Enter");
		await field.waitFor({ state: "hidden" });
	}
	async function focused(section) {
		await page.waitForFunction(key => {
			const target = document.activeElement;
			const { top } = target.getBoundingClientRect();
			return target.dataset.section === key && top >= 0 && top < innerHeight;
		}, section);
	}
	for (const section of ["files", "dependencies", "dependencies"]) {
		await jump("modinfo " + section, "/modinfo-builder?section=" + section);
		await focused(section);
	}
	await page.goBack();
	await focused("files");
	await page.goForward();
	await focused("dependencies");
	await jump("compare logs", "/mod-doctor?section=compare");
	await focused("compare");
	await jump("Workshop Windows", "/workshop-uploader?section=windows");
	await focused("windows");
	await jump("Workshop screenshots", "/workshop-uploader?section=screenshots");
	await focused("screenshots");
	await jump("upload failed", "/workshop-uploader?section=troubleshooting");
	await focused("troubleshooting");
	await jump("Civ V Helpline", "/community-links?section=help&resource=civ-v-helpline");
	await focused("civ-v-helpline");
	await jump("Fire Emblem Modding", "/community-links?section=communities&resource=fire-emblem-modding");
	await focused("fire-emblem-modding");
	await page.goBack();
	await focused("civ-v-helpline");
	await page.goForward();
	await focused("fire-emblem-modding");
	await page.reload();
	await focused("fire-emblem-modding");
	await jump("YnAEMP", "/map-viewer?panel=ynaemp");
	await focused("ynaemp");
	await jump("Africa Large map", "/map-viewer?map=africa-large");
	await page.getByRole("heading", { name: "Africa Large", exact: true }).waitFor();
	await jump("GameEvents", "/lua-api-explorer?dataset=game-events&mode=names");
	await page.getByRole("tab", { name: "GameEvents", selected: true }).waitFor();
	await jump("Units columns", "/schema-browser?table=Units&tab=columns");
	await page.getByRole("tab", { name: "Columns", selected: true }).waitFor();
	await jump("DDS leaderscene", "/dds-converter?workflow=screen&preset=diplo-wide");
	await focused("screen");
	assert.equal(await page.getByLabel("Screen type").inputValue(), "diplo-wide");
	await jump("civilization alphas", "/game-art-gallery?category=alpha-masks&group=civilization-alphas");
	await page.locator('[data-item="CIV_ALPHA_ATLAS[0]"]').waitFor();
});

test("palette links open the selected screen, task, and both versions of Writing", { skip: !baseURL }, async (t) => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const context = await browser.newContext({ baseURL });
	await context.route("**/*", (route) => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	const page = await context.newPage();
	await page.goto("/");
	for (const [query, href, check] of [
		["City Banner", "/ui-screen-viewer?screen=city-banner", (p) => p.getByRole("tab", { name: "City Banner", selected: true })],
		["Core Code", "/guided-planner?lane=foundation&task=core-code", (p) => p.getByRole("heading", { name: "Core Code", level: 2 })],
		...["Base Game", "CBRX"].map((dataset) => ["Writing", `/tech-tree-viewer${dataset === "Base Game" ? "" : "?dataset=cbrx"}#TECH_WRITING`, (p) => p.getByRole("button", { name: dataset, exact: true, pressed: true })]),
	]) {
		await page.getByRole("button", { name: "Open quick jump" }).click();
		await page.getByRole("searchbox").fill(query);
		const result = page.getByRole("dialog").locator(`a[href="${href}"]`);
		if (query === "Writing") assert.match(await result.innerText(), href.includes("?") ? /CBRX/ : /Base Game/);
		const directHref = await result.getAttribute("href");
		const destination = await context.newPage();
		await destination.goto(directHref);
		assert.equal(destination.url(), new URL(href, baseURL).href);
		await check(destination).waitFor();
		if (query === "Writing") await destination.locator("#TECH_WRITING").waitFor();
		await destination.close();
		await page.keyboard.press("Escape");
	}
});
