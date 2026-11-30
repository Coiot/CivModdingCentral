import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Run against Vite dev so the lazy JSON imports can be delayed independently.
const base = process.env.TECH_TREE_BASE_URL;
const require = createRequire(import.meta.url);
const tech = "TECH_JFD_CODE_OF_LAWS";
const viewer = "/tech-tree-viewer?source=test";

test("Tech Tree URL navigation", { skip: !base && "set TECH_TREE_BASE_URL to a running dev server" }, async (t) => {
	const { chromium } = require(process.env.TECH_TREE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());

	async function setup(t) {
		const context = await browser.newContext({ baseURL: base });
		t.after(() => context.close());
		await context.route("**/*", (route) =>
			new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
		const page = await context.newPage();
		await page.addInitScript(() => {
			window.techScrolls = [];
			Element.prototype.scrollIntoView = function () { window.techScrolls.push(this.id); };
		});
		return page;
	}

	function pressed(page, name) {
		return page.getByRole("button", { name, exact: true, pressed: true }).waitFor();
	}

	async function holdImport(page, file) {
		const pattern = "**/" + file + "*";
		const { promise, resolve: release } = Promise.withResolvers();
		const pending = page.waitForRequest(pattern);
		await page.route(pattern, async (route) => {
			await promise;
			await route.continue();
		});
		return { pending, release };
	}

	await t.test("CBRX deep link, prerequisite URL, back/forward, and base fallback", async (t) => {
		const page = await setup(t);
		const link = viewer + "&dataset=cbrx#" + tech;
		await page.goto(link);
		await pressed(page, "CBRX");
		await page.waitForFunction((id) => window.techScrolls.at(-1) === id, tech);
		const prereq = page.locator("#" + tech + " a.mini-pill").first();
		const href = new URL(await prereq.evaluate((a) => a.href));
		assert.equal(href.search, "?source=test&dataset=cbrx");
		await prereq.click();
		await page.waitForFunction((hash) => window.techScrolls.at(-1) === hash.slice(1), href.hash);
		await page.getByRole("button", { name: "Base Game", exact: true }).click();
		await pressed(page, "Base Game");
		assert.equal(new URL(page.url()).search, "?source=test");
		assert.equal(new URL(page.url()).hash, href.hash);
		await page.goBack();
		await pressed(page, "CBRX");
		assert.equal(page.url(), href.href);
		await page.goBack();
		await page.waitForFunction((id) => window.techScrolls.at(-1) === id, tech);
		assert.equal(page.url(), new URL(link, base).href);
		await page.goForward();
		await page.waitForFunction((hash) => window.techScrolls.at(-1) === hash.slice(1), href.hash);
		await page.goForward();
		await pressed(page, "Base Game");
		for (const query of ["", "&dataset=constructor"]) {
			await page.goto(viewer + query + "#TECH_AGRICULTURE");
			await pressed(page, "Base Game");
			await page.waitForFunction(() => window.techScrolls.at(-1) === "TECH_AGRICULTURE");
			assert.equal(await page.locator("#" + tech).count(), 0);
		}
	});

	await t.test("router navigation during base loading scrolls only to the latest hash", async (t) => {
		const page = await setup(t);
		const { pending, release } = await holdImport(page, "tech-tree-base-data.json");
		await page.goto(viewer + "#TECH_AGRICULTURE", { waitUntil: "domcontentloaded" });
		await pending;
		await page.evaluate((link) => {
			history.pushState({}, "", link);
			window.dispatchEvent(new PopStateEvent("popstate"));
		}, viewer + "&dataset=cbrx#" + tech);
		release();
		await pressed(page, "CBRX");
		await page.waitForFunction((id) => window.techScrolls.includes(id), tech);
		assert.deepEqual(await page.evaluate(() => window.techScrolls), [tech]);
	});

	await t.test("late overlay cannot undo history navigation or scroll to a stale hash", async (t) => {
		const page = await setup(t);
		const { pending, release } = await holdImport(page, "cbrx-s5-tech-tree.json");
		await page.goto(viewer + "#TECH_AGRICULTURE");
		await page.waitForFunction(() => window.techScrolls.includes("TECH_AGRICULTURE"));
		await page.getByRole("button", { name: "CBRX", exact: true }).click();
		const request = await pending;
		await page.goBack();
		await page.locator("#TECH_AGRICULTURE").waitFor();
		await page.getByRole("button", { name: "Enlightenment Era", exact: true }).click();
		await pressed(page, "Enlightenment Era");
		const scrollCount = await page.evaluate(() => window.techScrolls.length);
		release();
		// Await evaluation of the same module and a render frame after its import settles.
		await page.evaluate(async (url) => {
			await import(url);
			await new Promise(requestAnimationFrame);
		}, request.url());
		await pressed(page, "Enlightenment Era");
		assert.equal(new URL(page.url()).searchParams.get("dataset"), "enlightenment");
		assert.equal(await page.locator("#" + tech).count(), 0);
		assert.equal(await page.evaluate(() => window.techScrolls.length), scrollCount);
	});
});
