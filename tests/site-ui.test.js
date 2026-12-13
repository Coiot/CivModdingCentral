import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { generalShortcuts, hasLocalSearch } from "../src/lib/utils/shortcuts.js";

test("Quick Help reserves local shortcuts for their tools", () => {
	for (const path of ["/pattern-library", "/tech-tree-viewer", "/religion-support"]) {
		assert.ok(hasLocalSearch(path));
		assert.ok(!generalShortcuts(path).some(([key]) => key.includes("/")));
	}
	assert.ok(!generalShortcuts("/dds-converter").some(([key]) => key === "?"));
	assert.ok(generalShortcuts("/civ-icon-maker").some(([key]) => key === "?"));
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("Shared menus fit mobile screens and respect local search and help", { skip: !baseURL }, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 667 } });
	page.setDefaultTimeout(8000);
	await page.goto("/civ-icon-maker");
	const menu = page.locator(".nav-panel");
	for (const trigger of [".user-trigger", ".help-trigger"]) {
		await page.locator(trigger).click();
		const panel = await menu.boundingBox();
		const header = await page.locator(".navbar").boundingBox();
		assert.ok(panel.x >= 0 && panel.x + panel.width <= 375);
		assert.ok(panel.y >= header.y + header.height && panel.y + panel.height <= 667);
	}
	assert.match(await menu.innerText(), /Undo/);
	assert.doesNotMatch(await menu.innerText(), /Zoom map/);
	await page.keyboard.press("Control+k");
	await page.locator(".quick-jump-dialog").waitFor();
	assert.equal(await menu.count(), 0);
	await page.keyboard.press("Escape");
	await page.locator(".quick-jump-overlay").waitFor({state:"detached"});
	await page.keyboard.press("Control+u");
	assert.equal(await menu.count(), 0);

	await page.goto("/pattern-library");
	const local = page.getByRole("searchbox", {name:"Search patterns"});
	await local.waitFor();
	await page.keyboard.press("/");
	await page.locator("input[aria-label='Search patterns']:focus").waitFor();
	assert.equal(await page.locator(".quick-jump-overlay").count(), 0);

	await page.goto("/dds-converter");
	await page.getByRole("button", {name:"Keyboard shortcuts", exact:true}).waitFor();
	await page.keyboard.press("?");
	await page.locator(".shortcuts").waitFor();
	assert.equal(await menu.count(), 0);
});

test("Game Art Gallery can retry a failed artwork request", {skip: !baseURL}, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({baseURL});
	await page.route("**/gallery-assets/manifest.json", route => route.abort(), {times:1});
	await page.goto("/game-art-gallery");
	await page.getByRole("button", {name:"Try Again"}).click();
	await page.getByRole("navigation", {name:"Art collections"}).waitFor();
});
