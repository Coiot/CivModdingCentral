import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { ROUTE_SEO } from "../src/lib/seo/pageMetadata.js";

const baseURL = process.env.QUICK_JUMP_BASE_URL;

test("tool titles share a responsive layout and the home hero stays distinct", { skip: !baseURL }, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());

	await page.goto("/");
	await page.locator(".home-hero h1").waitFor();
	assert.equal(await page.locator(".tool-page").count(), 0);

	const paths = Object.keys(ROUTE_SEO).filter(path => path !== "/");
	paths.push("/guided-planner?view=lanes", "/guided-planner?lane=art", "/guided-planner?lane=art&task=civ-icon");
	let desktopTitle;
	for (const path of paths) {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(path, { waitUntil: "domcontentloaded" });
		const title = page.locator("main h1");
		await title.waitFor();
		const style = await title.evaluate(el => {
			const css = getComputedStyle(el);
			return [css.fontFamily, css.fontSize, css.fontWeight, css.letterSpacing, css.lineHeight];
		});
		desktopTitle ??= style;
		assert.deepEqual(style, desktopTitle, path);
		assert.equal(await page.locator("main .hero, main .page-hero").count(), 0, path);

		await page.setViewportSize({ width: 320, height: 800 });
		await page.evaluate(() => document.fonts.ready);
		assert.ok(await title.evaluate(el => {
			const header = el.closest("header") || el;
			const { left, right } = header.getBoundingClientRect();
			return left >= 0 && right <= innerWidth && header.scrollWidth <= header.clientWidth + 1;
		}), path + " header overflows on mobile");
	}
});
