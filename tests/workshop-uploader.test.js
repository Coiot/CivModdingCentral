import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { CURRENT_VERSION, releaseUrl, workshopUploaderDownloadCards } from "../src/lib/data/workshopUploaderReleaseData.js";
import { workshopPlatform } from "../src/lib/utils/workshopPlatform.js";

test("the uploader only highlights supported desktop builds", async () => {
	const hints = (platform, architecture, bitness = "64") => ({
		userAgentData: { platform, getHighEntropyValues: async () => ({ architecture, bitness }) },
	});
	assert.equal(await workshopPlatform(hints("macOS", "arm")), "macos");
	assert.equal(await workshopPlatform(hints("macOS", "x86")), null);
	assert.equal(await workshopPlatform(hints("Linux", "arm")), null);
	assert.equal(await workshopPlatform(hints("Windows", "x86", "32")), null);
	assert.equal(await workshopPlatform(hints("Windows", "x86")), "windows");
	assert.equal(await workshopPlatform({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)" }), "linux");
	assert.equal(await workshopPlatform({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }), "windows");
	assert.equal(await workshopPlatform({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)" }), null);
	assert.equal(await workshopPlatform({ userAgent: "Linux x86_64; Android" }), null);
	assert.equal(await workshopPlatform({ ...hints("macOS", "arm"), platform: "MacIntel", maxTouchPoints: 5 }), null);
	assert.equal(await workshopPlatform({ userAgentData: { platform: "macOS", getHighEntropyValues: async () => { throw new Error("denied"); } } }), null);
});

test("GitHub serves the release notes and advertised uploader downloads", { skip: process.env.CHECK_WORKSHOP_RELEASE !== "1" }, async () => {
	const urls = [releaseUrl];
	for (const card of workshopUploaderDownloadCards) {
		if (card.available) urls.push(card.href, ...card.alternatives.map(link => link.href));
	}
	await Promise.all(urls.map(async url => {
		const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) });
		assert.equal(response.status, 200, `${url} returned HTTP ${response.status}`);
	}));
});

const baseURL = process.env.PUBLISHING_BASE_URL;
test("Workshop Uploader downloads, mobile handoff and app preview", { skip: !baseURL }, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.PUBLISHING_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	page.setDefaultTimeout(6500);
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	await page.addInitScript(() => {
		Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => window.copied = value } });
	});
	await page.goto("/workshop-uploader?section=downloads");
	await page.locator('[data-section="downloads"]:focus').waitFor();
	const headings = await page.locator(".workshop-app-page h2").allTextContents();
	assert.deepEqual(headings, ["What the App Facilitates", "Downloads", "Requirements", "Install and Upload Flow", "App Preview", "Troubleshooting", "Helpful Links"]);
	assert.equal(await page.locator(".feature-grid article").count(), 6);
	assert.equal(await page.getByText("Standalone Desktop App", { exact: true }).count(), 0);
	assert.equal(await page.getByRole("link", { name: "Release notes" }).getAttribute("href"), releaseUrl);
	for (const card of workshopUploaderDownloadCards) {
		const article = page.locator('[data-section="' + card.id + '"]');
		const link = article.getByRole("link");
		assert.equal(await link.getAttribute("href"), card.href);
		assert.ok(card.href.includes("/v" + CURRENT_VERSION + "/CMC-Workshop-Uploader-" + CURRENT_VERSION));
		assert.equal((await link.innerText()).trim(), card.actionLabel);
		assert.equal(await link.getAttribute("aria-label"), `${card.actionLabel} for ${card.title} ${card.architecture}`);
		assert.equal(await article.getByText("Test build").count(), card.testBuild ? 1 : 0);
	}
	for (const width of [1440, 1024, 981, 800, 680, 390, 320]) {
		await page.setViewportSize({ width, height: 820 });
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + "px overflow");
		const heights = await page.locator(".workshop-app-button").evaluateAll(links => links.map(a => a.offsetHeight));
		assert.equal(new Set(heights).size, 1, width + "px wrapping");
	}
	const button = name => page.getByRole("button", { name, exact: true });
	const url = new URL("/workshop-uploader?section=downloads", baseURL).href;
	await button("Copy download page link").click();
	assert.equal(await page.evaluate(() => window.copied), url);
	await page.evaluate(() => navigator.clipboard.writeText = async () => { throw new Error("denied"); });
	await button("Link copied").click();
	assert.equal(await page.getByLabel("Copy this link to open on your computer").inputValue(), url);

	const tabs = page.getByRole("tablist", { name: "Workshop Uploader screens" }).getByRole("tab");
	assert.equal(await tabs.count(), 6);
	assert.equal(await tabs.last().innerText(), "Mod Doctor");
	for (const tab of await tabs.all()) {
		await tab.click();
		const panel = page.getByRole("tabpanel", { name: await tab.innerText() });
		await panel.locator("#screen-image").evaluate(img => img.decode());
	}
	assert.equal(await page.locator("#screen-image").getAttribute("src"), "/workshop-screens/doctor.png");
	assert.equal(await page.locator("#workshop-screen").innerText(), "");
	assert.equal(await page.locator("#workshop-screen svg").count(), 0);
	// Rapid changes should show the selected image, even before a pending request completes.
	await tabs.first().click();
	await tabs.nth(3).click();
	await tabs.last().click();
	assert.equal(await page.locator("#workshop-screen img:visible").evaluate(img => new URL(img.currentSrc).pathname), "/workshop-screens/doctor.png");
	await page.keyboard.press("ArrowRight");
	assert.equal(await tabs.first().getAttribute("aria-selected"), "true");
	await button("Enlarge New Upload screenshot").click();
	const dialog = page.getByRole("dialog", { name: "Workshop Uploader screenshots" });
	await dialog.waitFor();
	await button("Next screenshot").click();
	await dialog.getByText("Update Existing", { exact: true }).waitFor();
	assert.equal(await dialog.locator("img").getAttribute("src"), "/workshop-screens/update.png");
	await page.keyboard.press("ArrowLeft");
	await dialog.getByText("New Upload", { exact: true }).waitFor();
	await button("Zoom screenshot").click();
	assert.ok(await dialog.locator(".viewport").evaluate(el => el.scrollWidth > el.clientWidth));
	await button("Fit to window").click();
	await page.keyboard.press("Escape");
	await dialog.waitFor({ state: "hidden" });
	assert.ok(await button("Enlarge New Upload screenshot").evaluate(el => document.activeElement === el));
	const help = page.locator('[data-section="troubleshooting"] details');
	assert.equal(await help.count(), 5);
	for (const entry of await help.all()) {
		await entry.locator("summary").click();
		assert.ok(await entry.locator("p").isVisible());
	}
	const reports = help.last().getByRole("link");
	assert.deepEqual(await reports.evaluateAll(links => links.map(a => a.href)), [
		"https://discord.gg/yf8jUXf",
		"https://www.reddit.com/r/civmoddingcentral/",
	]);
});

test("App Preview keeps the selected screen when a request fails or finishes late", { skip: !baseURL }, async t => {
	const { chromium } = createRequire(import.meta.url)(process.env.PUBLISHING_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	page.setDefaultTimeout(6500);
	let failDoctor = true;
	let releaseBuilder;
	const hold = new Promise(resolve => { releaseBuilder = resolve; });
	await page.route("**/*", async route => {
		const url = new URL(route.request().url());
		if (url.origin !== new URL(baseURL).origin) return route.abort();
		if (url.pathname === "/workshop-screens/builder.png") await hold;
		if (url.pathname === "/workshop-screens/doctor.png" && failDoctor) {
			failDoctor = false;
			return route.abort();
		}
		return route.continue();
	});
	await page.goto("/workshop-uploader?section=screenshots", { waitUntil: "domcontentloaded" });
	const panel = page.locator("#workshop-screen");
	await page.getByRole("tab", { name: ".modinfo Builder" }).click();
	await panel.getByText("Loading .modinfo Builder…").waitFor();
	await page.getByRole("tab", { name: "Mod Doctor" }).click();
	await panel.getByRole("button", { name: "Try Again" }).click();
	await panel.locator("#screen-image").evaluate(img => img.decode());
	releaseBuilder();
	await panel.locator('img[src$="/builder.png"]').evaluate(img => img.decode());
	assert.equal(await panel.locator("img:visible").getAttribute("src"), "/workshop-screens/doctor.png");
});
