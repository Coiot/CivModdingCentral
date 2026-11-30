import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
const base = process.env.QUICK_JUMP_BASE_URL || "http://127.0.0.1:5177";
const browser = await chromium.launch();
try {
	const context = await browser.newContext();
	const page = await context.newPage();
	const errors = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto(base + "/pattern-library");
	const origin = page.url();
	const trigger = page.getByRole("button", { name: "Open quick jump" });
	const input = page.getByRole("searchbox", { name: "Search tools and resources" });
	const results = page.locator(".quick-jump-results a");
	await trigger.click();
	await input.fill("Pouakai");
	await results.filter({ hasText: "Aceh" }).waitFor();
	const unaccented = await results.allTextContents();
	await input.fill("Pouākai");
	assert.deepEqual(await results.allTextContents(), unaccented);
	await input.fill("Purepecha");
	await results.first().filter({ hasText: "Purépecha" }).waitFor();
	await input.fill("UNIT_WARRIOR");
	await results.first().filter({ hasText: "UNIT_WARRIOR" }).waitFor();
	await input.fill("Leaderscene");
	const planner = results.filter({ hasText: "Planner Task" }).filter({ hasText: "Leaderscene" }).first();
	const popupEvent = context.waitForEvent("page");
	await planner.click({ modifiers: ["ControlOrMeta"] });
	const popup = await popupEvent;
	await popup.waitForURL(/guided-planner\?lane=presentation&task=leaderscene/);
	await popup.close();
	assert.equal(page.url(), origin);

	await input.fill("Static Diplomacy");
	await results.first().filter({ hasText: "Static Diplomacy" }).waitFor();
	await input.press("Enter");
	await page.locator("#screen-tab-diplomacy[aria-selected=true]").waitFor();
	assert.equal(context.pages().length, 1);
	await page.goBack();
	assert.equal(page.url(), origin);
	await trigger.click();
	await input.press("ArrowDown");
	const active = results.and(page.locator(".is-active"));
	const title = await active.locator(".quick-jump-item-title").innerText();
	assert.ok((await page.getByRole("dialog").getByRole("status").textContent()).includes(title));
	assert.equal(await input.evaluate((node) => document.activeElement === node), true);

	await input.fill("CBRX Code of Laws");
	await page.locator('.quick-jump-results a[href="/tech-tree-viewer?dataset=cbrx#TECH_JFD_CODE_OF_LAWS"]').click();
	await page.getByRole("button", { name: "CBRX", pressed: true }).waitFor();
	await page.locator("#TECH_JFD_CODE_OF_LAWS").waitFor();
	assert.equal(context.pages().length, 1);
	await page.goBack();
	assert.equal(page.url(), origin);
	assert.deepEqual(errors, []);
	console.log("Quick jump: ranking, direct links, Back, modified click and arrow announcements passed.");
} finally {
	await browser.close();
}
