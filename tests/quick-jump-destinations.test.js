import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { plannerDeliverables, plannerTracks } from "../src/lib/data/guidedPlannerData.js";
import { SCREEN_DEFINITIONS } from "../src/lib/ui-preview/metadata.js";
import { buildCbrxTechItems, buildPlannerTaskItems, buildScreenItems } from "../src/lib/utils/quickJumpDestinations.js";

const require = createRequire(import.meta.url);
const cbrx = require("../src/lib/data/cbrx-s5-tech-tree.json");
const screens = buildScreenItems(SCREEN_DEFINITIONS);
const tasks = buildPlannerTaskItems(plannerTracks, plannerDeliverables);
const techs = buildCbrxTechItems(cbrx);

test("every direct destination has a distinct ID and a URL selecting its source record", () => {
	const all = [...screens, ...tasks, ...techs];
	assert.equal(new Set(all.map((item) => item.id)).size, all.length);
	const check = (items, expected) => {
		assert.deepEqual(items.map(({ href, title }) => [href, title]).sort(), expected.sort());
	};
	check(screens, SCREEN_DEFINITIONS.map((s) => [`/ui-screen-viewer?screen=${s.id}`, s.label]));
	check(tasks, plannerDeliverables.map((t) => [`/guided-planner?lane=${t.track}&task=${t.id}`, t.label]));
	check(techs, cbrx.technologies.map((t) => [`/tech-tree-viewer?dataset=cbrx#${t.Type}`, cbrx.textByTag[t.Description]]));
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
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
		...["Base Game", "CBRX"].map((dataset) => ["Writing", `/tech-tree-viewer${dataset === "CBRX" ? "?dataset=cbrx" : ""}#TECH_WRITING`, (p) => p.getByRole("button", { name: dataset, exact: true, pressed: true })]),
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
