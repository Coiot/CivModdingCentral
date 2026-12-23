import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Run against Vite dev so the lazy JSON imports can be delayed independently.
const base = process.env.TECH_TREE_BASE_URL;
const require = createRequire(import.meta.url);
const tech = "TECH_JFD_CODE_OF_LAWS";
const viewer = "/tech-tree-viewer?source=test&layout=grid";

test("Tech Tree Viewer", { skip: !base && "set TECH_TREE_BASE_URL to a running dev server" }, async (t) => {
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
		assert.equal(href.search, "?source=test&layout=grid&dataset=cbrx");
		await prereq.click();
		await page.waitForFunction((hash) => window.techScrolls.at(-1) === hash.slice(1), href.hash);
		await page.getByRole("button", { name: "Base Game", exact: true }).click();
		await pressed(page, "Base Game");
		assert.equal(new URL(page.url()).search, "?source=test&layout=grid");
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
		const { pending, release } = await holdImport(page, "cbrx-s6-tech-tree.json");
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

	await t.test("Legacy CBRX links use the single dataset across technologies and upgrades", async (t) => {
		const page = await setup(t);
		await page.goto("/tech-tree-viewer?view=upgrades&dataset=cbrx-s6&unit=UNIT_NUCLEAR_SUBMARINE");
		await pressed(page, "CBRX");
		assert.equal(new URL(page.url()).searchParams.get("dataset"), "cbrx");
		assert.equal(await page.getByRole("button", { name: /^CBRX/ }).count(), 1);
		await pressed(page, "Unit upgrade paths");
		const details = page.locator(".unit-details");
		await details.getByRole("heading", { name: "Nuclear Submarine" }).waitFor();
		await details.getByRole("button", { name: "1 Aluminum" }).waitFor();
		const technology = details.locator('a[href*="#TECH_"]');
		const href = await technology.getAttribute("href");
		assert.ok(href.includes("dataset=cbrx#TECH_"), href);
		await technology.click();
		await pressed(page, "Technologies");
		await page.getByRole("dialog", { name: "Technology details" }).getByText(/science on Standard/).waitFor();
		await page.goBack();
		await details.getByRole("heading", { name: "Nuclear Submarine" }).waitFor();
		await pressed(page, "CBRX");
		await page.goto("/tech-tree-viewer?dataset=cbrx#TECH_OPTICS");
		await page.getByRole("dialog", { name: "Technology details" }).getByText(/340 science on Standard/).waitFor();
		await page.evaluate(() => localStorage.setItem("cmc.tree.dataset", JSON.stringify("cbrx-s6")));
		await page.goto("/tech-tree-viewer");
		await pressed(page, "CBRX");
		assert.equal(new URL(page.url()).searchParams.get("dataset"), "cbrx");
		assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("cmc.tree.dataset"))), "cbrx");
	});

	await t.test("CBRX government searches find the wonder at its technology", async (t) => {
		const page = await setup(t);
		await page.goto(viewer + "&dataset=cbrx");
		const search = page.getByRole("searchbox", { name: "Search Techs, Unlocks, Effects" });
		for (const [query, technology, wonder, government, title] of [
			["Taira Chancellorship", "TECH_THEOLOGY", "Itsukushima Shrine", "Taira Chancellorship", "Daijō-daijin"],
			["Prior of the Elders", "TECH_PRINTING_PRESS", "Leaning Tower of Pisa", "Pisan Commune", "Prior of the Elders"],
		]) {
			await search.fill(query);
			const card = page.locator("#" + technology).getByRole("button", { name: wonder + " Unique Government", exact: true });
			await card.hover();
			const panel = page.locator(".dense-preview:popover-open");
			await panel.getByText(government, { exact: true }).waitFor();
			const details = await panel.textContent();
			assert.ok(!details.includes(title));
			assert.doesNotMatch(details, /State name|Political adjective/i);
			await page.keyboard.press("Escape");
		}
	});

	await t.test("unlock details support hover, pinning, keyboard, and touch", async (t) => {
		const page = await setup(t);
		await page.goto(viewer + "&dataset=cbrx");
		const splicer = page.getByRole("button", { name: "Splicer (requires Pholus Mutagen)", exact: true });
		const panel = page.locator(".dense-preview:popover-open");
		await splicer.hover();
		await panel.waitFor();
		assert.match(await panel.textContent(), /Nanomaterials/);
		await splicer.click();
		await page.mouse.move(0, 0);
		assert.equal(await splicer.getAttribute("aria-expanded"), "true");
		await page.keyboard.press("Escape");
		await panel.waitFor({ state: "hidden" });

		await page.getByRole("button", { name: "Base Game", exact: true }).click();
		const cargo = page.locator("#TECH_SAILING").getByRole("button", { name: "Cargo Ship", exact: true });
		await cargo.focus();
		await page.keyboard.press("Enter");
		await panel.getByRole("link", { name: "View schema row" }).waitFor();
		await page.keyboard.press("Tab");
		await page.keyboard.press("Escape");
		assert.ok(await cargo.evaluate(button => document.activeElement === button));
		await panel.waitFor({ state: "hidden" });

		await page.getByRole("button", { name: "Enlightenment Era", exact: true }).click();
		await page.getByRole("button", { name: "Filters", exact: true }).click();
		await cargo.click();
		assert.match(await panel.textContent(), /Cargo Ship/);
		await page.getByRole("button", { name: "All", exact: true }).click();
		await panel.waitFor({ state: "hidden" });

		const mobile = await browser.newContext({ baseURL: base, hasTouch: true, viewport: { width: 390, height: 640 } });
		t.after(() => mobile.close());
		const touch = await mobile.newPage();
		await touch.goto(viewer + "&dataset=cbrx");
		const pasture = touch.getByRole("button", { name: "Pasture", exact: true });
		await pasture.tap();
		const mobilePanel = touch.locator(".dense-preview:popover-open");
		assert.match(await mobilePanel.textContent(), /Cattle, Horses, Sheep/);
		const bounds = await mobilePanel.boundingBox();
		assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390 && bounds.y >= 0 && bounds.y + bounds.height <= 640);
		await mobilePanel.getByRole("button", { name: "Close item details" }).tap();
		await mobilePanel.waitFor({ state: "hidden" });
	});
});
