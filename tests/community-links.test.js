import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { communityGroups, communityHref } from "../src/lib/data/communityLinks.js";
import { buildToolSectionItems } from "../src/lib/utils/quickJumpDestinations.js";
import { quickJumpResults, withSearchIndex } from "../src/lib/utils/quickJumpSearch.js";
import { plannerDeliverables } from "../src/lib/data/guidedPlannerData.js";

test("community links and site search share unique destinations, including Guided Planner sections", () => {
	const groups = communityGroups.map(group => communityHref(group));
	const resources = communityGroups.flatMap(group => group.items);
	const ids = [...communityGroups, ...resources].map(entry => entry.id);
	assert.equal(ids.length, new Set(ids).size);
	assert.equal(resources.length, new Set(resources.map(item => item.url)).size);
	for (const task of plannerDeliverables) {
		const href = task.resourceHrefs?.["community-links"];
		if (href) assert.ok(groups.includes(href), href);
	}
	const index = buildToolSectionItems().map(withSearchIndex);
	for (const group of communityGroups) {
		assert.ok(index.some(item => item.href === communityHref(group)));
		for (const item of group.items) {
			const [top] = quickJumpResults([], index, item.name, { limit: 10 });
			assert.equal(top.href, communityHref(group, item));
			assert.equal(top.title, item.name);
			assert.equal(new URL(item.url).protocol, "https:");
		}
	}
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("community rows support direct URLs, copy, manual fallback and the help checklist", { skip: !baseURL }, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true });
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.addInitScript(() => {
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: async text => {
				if (window.denyCopy) throw new Error("Clipboard denied");
				window.copied = text;
			} },
		});
	});
	await page.goto("/community-links?section=communities&resource=fire-emblem-modding");
	const root = page.locator(".directory-page");
	const current = root.locator(".destination:focus");
	await current.waitFor();
	assert.equal(await current.getAttribute("data-section"), "fire-emblem-modding");
	const entries = communityGroups.flatMap(group => group.items);
	assert.equal(await root.locator(".destination").count(), entries.length);
	for (const item of entries) {
		const row = root.locator('[data-section="' + item.id + '"]');
		assert.equal(await row.getAttribute("href"), item.url);
		assert.equal(await row.getAttribute("target"), "_blank");
		assert.equal(await row.locator(".logo svg, .logo img").count(), 1);
		if (item.id === "cmc-reddit") {
			assert.equal(await row.locator(".logo svg").count(), 1);
		} else if (item.platform === "Discord" || item.platform === "Reddit") {
			const logo = row.locator(".logo img");
			assert.equal(await logo.getAttribute("src"), item.logo);
			assert.ok(await logo.evaluate(async img => {
				await img.decode();
				return img.naturalWidth > 0 && img.naturalWidth === img.naturalHeight;
			}), item.name);
		}
	}
	const copy = root.getByRole("button", { name: "Copy link to Fire Emblem Modding" });
	await copy.click();
	const expected = entries.find(i => i.id === "fire-emblem-modding").url;
	assert.equal(await page.evaluate(() => window.copied), expected);
	await root.getByRole("status").filter({ hasText: "Copied" }).waitFor();
	await page.evaluate(() => window.denyCopy = true);
	await copy.click();
	const manual = root.getByRole("textbox");
	assert.equal(await manual.inputValue(), expected);
	assert.ok(await manual.evaluate(field => field.selectionEnd === field.value.length && field.selectionStart === 0));
	await root.getByRole("button", { name: "Close" }).click();
	await page.goto("/community-links?section=help&resource=unknown");
	await root.locator('[data-section="help"]:focus').waitFor();
	await root.locator("summary").click();
	assert.match(await root.locator("details").innerText(), /required dependencies/);
	for (const width of [320, 390, 920, 1280]) {
		await page.setViewportSize({ width, height: 820 });
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		const positions = await root.locator(".directory-group").evaluateAll(nodes => nodes.map(n => n.offsetTop));
		assert.equal(positions[0] === positions[1], width >= 920);
	}
	await root.locator("details a").click();
	await page.locator('[data-section="logs"]:focus').waitFor();
	assert.equal(new URL(page.url()).search, "?section=logs");
});
