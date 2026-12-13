import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { recipeLaunchRecipes, wizardCards } from "../src/lib/data/generatorPageData.js";
import { siteResourceGroups } from "../src/lib/data/guidedPlannerData.js";
import { libraryGroups, sampleEntries } from "../src/lib/data/homeLibrary.js";
import { referenceSlug } from "../src/lib/utils/siteLinks.js";
import { ROUTE_SEO } from "../src/lib/seo/pageMetadata.js";

const require = createRequire(import.meta.url);
const resources = siteResourceGroups.flatMap(group => group.items).filter(item => !item.disabled);
const api = require("../src/lib/data/civ-lua-api.json");

test("each live tool has a distinct icon and a registered route", () => {
	assert.equal(new Set(resources.map(item => item.icon)).size, resources.length);
	for (const item of resources) {
		assert.ok(item.icon && item.description && ROUTE_SEO[item.href], item.id);
	}
});

test("library cards have readable titles and point to real examples and tables", () => {
	const [patterns, tables, lua, tools] = libraryGroups(api);
	const schema = require("../src/lib/data/civ-schema.json");
	for (const entry of [...patterns, ...tables, ...lua, ...tools]) {
		assert.ok(entry.title && entry.title !== entry.identifier && entry.copy && entry.action, entry.href);
		const { pathname, searchParams } = new URL(entry.href, "https://example.com");
		assert.ok(ROUTE_SEO[pathname], pathname);
		if (pathname === "/schema-browser") {
			assert.equal(searchParams.get("table"), entry.identifier);
			assert.ok(schema.tables.some(table => table.name === entry.identifier));
		} else if (pathname === "/lua-api-explorer") {
			const event = searchParams.get("dataset") === "game-events";
			const source = (event ? api.gameEvents : api.methods).find(e => e.id === searchParams.get("entry"));
			assert.ok(source, entry.href);
			assert.equal(entry.identifier, event ? "GameEvents." + source.name : source.family + source.callSurface);
		} else if (pathname === "/pattern-library") {
			assert.ok(recipeLaunchRecipes.some(recipe => referenceSlug(recipe.title) === searchParams.get("pattern")), entry.href);
		} else if (pathname === "/template-generators") {
			assert.ok(wizardCards.some(card => referenceSlug(card.title) === searchParams.get("generator")), entry.href);
		}
	}
});

test("shuffling prefers new entries and never duplicates a card in a small collection", () => {
	assert.deepEqual(sampleEntries([], 3), []);
	assert.deepEqual(sampleEntries([1, 2, 3], 3, [1, 2]).sort(), [1, 2, 3]);
	assert.deepEqual(sampleEntries([1, 2, 3, 4, 5, 6], 3, [1, 2, 3]).sort(), [4, 5, 6]);
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("Browse All Tools shares the directory icons and supports keyboard and mobile navigation", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.goto("/");
	const trigger = page.getByRole("button", { name: /Browse All Tools/ });
	const menu = page.locator("#primary-navigation");
	const entries = container => container.locator(".surface-card").evaluateAll(links => links.map(link => ({
		href: link.getAttribute("href"),
		icon: link.querySelector(".surface-icon path").getAttribute("d"),
	})));
	await page.locator(".home-resource-directory").waitFor();
	const directory = await entries(page.locator(".home-resource-directory"));
	assert.deepEqual(directory.map(entry => entry.href), resources.map(resource => resource.href));
	assert.ok(directory.every(entry => entry.icon));

	await trigger.press("Enter");
	await menu.waitFor();
	assert.equal(await trigger.getAttribute("aria-expanded"), "true");
	assert.deepEqual(await entries(menu), directory);
	await page.keyboard.press("Tab");
	assert.ok(await menu.locator(":focus").count());
	await page.keyboard.press("Escape");
	await menu.waitFor({ state: "hidden" });
	assert.ok(await trigger.evaluate(button => button === document.activeElement));

	await trigger.click();
	for (const [width, height] of [[1440, 900], [1024, 768], [768, 844], [390, 844], [320, 568]]) {
		await page.setViewportSize({ width, height });
		assert.ok(await menu.evaluate(nav => {
			const rect = nav.getBoundingClientRect();
			return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight
				&& [...nav.querySelectorAll(".surface-card")].every(link => {
					const icon = link.querySelector("svg");
					return icon.getBoundingClientRect().width > 0 && link.scrollWidth <= link.clientWidth + 1;
				});
		}), "Dropdown layout at " + width);
	}
	await menu.locator('a[href="/workshop-uploader"]').click();
	await page.waitForURL("**/workshop-uploader");
	await menu.waitFor({ state: "hidden" });
	await trigger.click();
	assert.equal(await menu.locator("[aria-current]").getAttribute("href"), "/workshop-uploader");
	await menu.getByRole("button", { name: /Close/ }).click();
	assert.equal(await trigger.getAttribute("aria-expanded"), "false");
});

test("homepage navigation, rotating cards, artwork failures and mobile layout", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.goto("/");
	await page.locator(".home-page").waitFor();
	await page.evaluate(() => document.fonts.ready);
	const links = selector => page.locator(selector).evaluateAll(anchors => anchors.map(a => a.getAttribute("href")));
	assert.deepEqual(await links(".surface-card"), resources.map(item => item.href));
	assert.equal(await page.locator(".home-page a[href^='/'][target='_blank']").count(), 0);
	assert.match(await page.locator(".nav-menu-copy").textContent(), new RegExp(resources.length + " Pages"));
	assert.match(await page.locator(".resource-status").textContent(), /Tutorials · Coming Soon/);
	assert.doesNotMatch(await page.locator(".workshop-download-stack").innerText(), /\d\s*(KB|MB|GB)\b/i);
	assert.deepEqual(await links(".release-steps a"), ["/modinfo-builder", "/mod-doctor", "/civ5mod-packager", "/workshop-uploader"]);
	for (const width of [1440, 1024, 768, 390, 320]) {
		await page.setViewportSize({ width, height: 844 });
		for (const section of [".home-curated", ".home-pedia-spotlight"]) {
			const before = await links(section + " > div > a");
			await page.locator(section + " button").click();
			const after = await links(section + " > div > a");
			assert.equal(after.length, section === ".home-curated" ? 4 : 3);
			assert.ok(after.every(href => !before.includes(href)));
		}
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		assert.ok(await page.locator(".curated-card, .surface-card, .pedia-spotlight-card, .curated-card code").evaluateAll(
			cards => cards.every(card => card.scrollWidth <= card.clientWidth + 1)
		), "Card overflow at " + width);
		await page.locator(".spotlight-map").evaluateAll(maps => maps.forEach(map => map.loading = "eager"));
		await page.locator(".spotlight-map").first().waitFor({ state: "detached" });
		assert.ok(await page.locator(".pedia-spotlight-uniques").evaluateAll(rows => rows.every(row =>
			new Set([...row.children].map(child => child.offsetTop)).size === 1
		)));
	}
	await page.locator(".pedia-spotlight-card").first().focus();
	await page.waitForSelector(".pedia-spotlight-icon .initials");
	assert.equal(await page.locator(".pedia-spotlight-uniques").count(), 3);
	const picks = await links(".curated-card, .pedia-spotlight-card");
	await page.locator(".home-onramp a").first().click();
	await page.waitForURL("**/template-generators?generator=civilization-starter");
	await page.getByText("Download starter ZIP", { exact: true }).first().waitFor();
	await page.goBack();
	await page.locator(".home-page").waitFor();
	assert.deepEqual(await links(".curated-card, .pedia-spotlight-card"), picks);
	assert.deepEqual(errors, []);
});

test("spotlight maps fit the card without cropping or covering the header or uniques", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	const fixture = readFileSync(new URL("../static/Ethiopia_Map.png", import.meta.url));
	await page.route("**/*", route => {
		const request = route.request();
		if (new URL(request.url()).origin === new URL(baseURL).origin) return route.continue();
		return request.resourceType() === "image" ? route.fulfill({ contentType: "image/webp", body: fixture }) : route.abort();
	});
	await page.goto("/");
	const maps = page.locator(".spotlight-map");
	await maps.first().waitFor();
	await maps.evaluateAll(images => Promise.all(images.map(image => {
		image.loading = "eager";
		return image.decode();
	})));
	for (const width of [1440, 1024, 768, 390, 320]) {
		await page.setViewportSize({ width, height: 844 });
		assert.ok(await maps.evaluateAll(images => images.length && images.every(image => {
			const card = image.closest(".pedia-spotlight-card");
			const bounds = card.getBoundingClientRect();
			const map = image.getBoundingClientRect();
			const separate = element => {
				const rect = element.getBoundingClientRect();
				return rect.bottom <= map.top || rect.left >= map.right || rect.top >= map.bottom || rect.right <= map.left;
			};
			return getComputedStyle(image).objectFit === "contain" && map.width > 100 && map.height > 100
				&& map.top >= bounds.top && map.bottom <= bounds.bottom && map.left >= bounds.left && map.right <= bounds.right
				&& separate(card.querySelector(".pedia-spotlight-main"))
				&& [...card.querySelectorAll(".unique-portrait")].every(icon => icon.clientWidth > 0 && separate(icon));
		})), "Map layout at " + width);
	}
});
