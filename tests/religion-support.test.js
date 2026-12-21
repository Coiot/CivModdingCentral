import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { catalogEntries, packKey, religionHref, searchPacks } from "../src/lib/utils/religionCatalog.js";
import { buildReligionItems } from "../src/lib/utils/quickJumpDestinations.js";

const require = createRequire(import.meta.url);
const catalog = require("../src/lib/data/religion-support.json");
const entries = catalogEntries(catalog.packs);
const find = (term, packs = []) => searchPacks(entries, term, packs, "", [], []);

test("religion results stay grouped by source, including the two versions of RELIGION_BON", () => {
	const all = find("");
	assert.deepEqual(all.map(g => g.key), catalog.packs.map(packKey));
	assert.deepEqual(all.flatMap(g => g.rows.map(r => r.religion.id)), entries.map(r => r.religion.id));
	assert.equal(new Set(entries.map(r => r.anchor)).size, catalog.religionCount);
	const bon = entries.filter(e => e.religion.type === "RELIGION_BON");
	assert.equal(bon.length, 2);
	assert.notEqual(...bon.map(e => religionHref(e.pack, e.religion)));
	const links = buildReligionItems(catalog.packs);
	assert.equal(new Set(links.map(row => row.href)).size, catalog.packs.length + entries.length);
	assert.equal(find("", ["tibetan-choluk"]).length, 1);
	assert.equal(find("", ["tibetan-choluk", "historical-religions"]).length, 2);
});

test("religion search ranks exact names and identifiers and explains hidden matches", () => {
	assert.equal(find("Shinto")[0].rows[0].religion.type, "RELIGION_SHINTO");
	assert.equal(find("choluk")[0].key, "tibetan-choluk");
	assert.equal(find("bon")[0].rows[0].religion.name, "Bön");
	const row = find("txt_key_religion_fornsidr_00")[0].rows[0];
	assert.equal(row.match.label, "Description key");
	assert.equal(row.religion.cbrxType, "RELIGION_IRMINISM");
	assert.equal(find(row.religion.civilopediaKey)[0].rows[0].match.label, "Civilopedia key");
	const excerpt = find("mountain")[0].rows.find(r => r.match.label === "Civilopedia").match.excerpt;
	assert.match(excerpt, /mountain/i);
	assert.ok(excerpt.length < 150);
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("Religions Support browser flows", { skip: !baseURL }, async t => {
	const { chromium } = require(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	async function open(url = "", width = 1366) {
		const context = await browser.newContext({ baseURL, viewport: { width, height: 830 }, hasTouch: width < 600 });
		t.after(() => context.close());
		await context.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
		const page = await context.newPage();
		page.setDefaultTimeout(6000);
		await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async s => window.copied = s } }));
		await page.goto("/religion-support" + url);
		await page.locator(".religion-card").first().waitFor();
		return page;
	}
	const button = (page, name) => page.getByRole("button", { name, exact: true });
	const closed = page => page.locator(".religion-dialog[open]").waitFor({ state:"hidden" });

	await t.test("pack navigation, views, descriptions and keyboard lookup", async () => {
		const page = await open();
		const jump = page.getByLabel("Jump to pack");
		assert.equal(await page.locator(".pack-panel").count(), catalog.packs.length);
		assert.equal(await page.locator(".religion-card").count(), entries.length);
		assert.equal(await page.locator(".pack-buttons").count(), 0);
		await button(page, "Next pack").click();
		assert.equal(await jump.inputValue(), "heathen-religions");
		await button(page, "List").click();
		assert.equal(await jump.inputValue(), "heathen-religions");
		await button(page, "Previous pack").click();
		await button(page, "Collapse all").click();
		assert.equal(await page.locator(".religion-card").count(), 0);
		await button(page, "Expand all").click();
		await button(page, "Filters").click();
		await page.getByLabel("Show descriptions").check();
		await button(page, "Filters").click();
		await page.goto("/religion-support");
		await page.locator(".list .religion-card .summary").first().waitFor();
		await page.keyboard.press("/");
		const search = page.getByRole("searchbox", { name:"Search religions, packs and text" });
		assert.ok(await search.evaluate(input => document.activeElement === input));
		await search.fill("Shinto");
		assert.equal(await page.locator(".quick-jump-dialog").count(), 0);
		assert.equal(await page.locator(".entry-name").first().innerText(), "Shinto");
		await search.press("ArrowDown");
		await search.press("Enter");
		await page.locator("dialog[open] h2").getByText("Shinto", { exact:true }).waitFor();
		await button(page,"Next religion").click();
		assert.notEqual(await page.locator("dialog h2").innerText(), "Shinto");
		await page.keyboard.press("ArrowLeft");
		assert.equal(await page.locator("dialog h2").innerText(), "Shinto");
		await page.keyboard.press("Escape");
		await closed(page);
		assert.equal(await search.inputValue(), "Shinto");
		await search.press("Escape");
		assert.equal(await search.inputValue(), "");
		await search.fill("no matching religion whatsoever");
		await button(page,"Show all religions").click();
		assert.equal(await page.locator(".religion-card").count(), entries.length);
	});

	await t.test("copy actions, aliases, links, Back and saved collections", async () => {
		const page = await open();
		const card = page.locator("#RELIGION_ALDSIDOHR");
		assert.doesNotMatch(await card.innerText(), /RELIGION_IRMINISM/);
		await card.locator(".identifier").click();
		assert.equal(await page.evaluate(() => window.copied), "RELIGION_ALDSIDOHR");
		assert.equal(await page.locator("dialog[open]").count(), 0);
		await card.locator(".star").click();
		await card.locator(".open-entry").click();
		const panel = page.locator("dialog[open]");
		await button(panel, "Copy RELIGION_IRMINISM").click();
		assert.equal(await page.evaluate(() => window.copied), "RELIGION_IRMINISM");
		await button(panel, "Icon data").click();
		await button(panel, "Copy link").click();
		assert.equal(await page.evaluate(() => window.copied), baseURL + "/religion-support?religion=RELIGION_ALDSIDOHR&tab=artwork");
		await button(panel, "Details").click();
		await panel.locator(".related").click();
		await panel.getByText("Irminism", { exact:true }).waitFor();
		await page.goBack();
		await closed(page);
		await page.reload();
		await page.locator(".collection button").first().click();
		assert.equal(await page.locator(".religion-card").count(), 1);
		await button(page, "Recent").click();
		assert.equal(await page.locator(".religion-card").count(), 2);
	});

	await t.test("clipboard failures open a copy dialog without dismissing religion details", async () => {
		const page = await open("?religion=RELIGION_SHINTO", 390);
		await page.evaluate(() => {
			navigator.clipboard.writeText = async () => { throw new Error("Clipboard unavailable"); };
		});
		const panel = page.locator(".religion-dialog");
		await button(panel, "Copy link").click();
		const dialog = page.getByRole("dialog", { name: "Copy link" });
		const field = dialog.getByRole("textbox", { name: "Selected text" });
		assert.equal(await field.inputValue(), baseURL + "/religion-support?religion=RELIGION_SHINTO");
		assert.ok(await field.evaluate(input => document.activeElement === input && input.selectionEnd - input.selectionStart === input.value.length));
		await page.keyboard.press("Escape");
		await dialog.waitFor({ state: "hidden" });
		assert.equal(await panel.getAttribute("open"), "");
	});

	await t.test("touch lookup, supplemental links and temporary UI Screen Helper preview", async () => {
		const page = await open("", 390);
		const input = page.locator(".lookup input");
		await input.tap();
		await input.fill("choluk");
		await page.locator("#religion-option-0").tap();
		await button(page, "Copy link").tap();
		const link = await page.evaluate(() => window.copied);
		assert.match(link, /pack=tibetan-choluk&religion=RELIGION_BON/);
		await page.goto(link);
		await page.locator("dialog[open] .detail-title").getByText(/Chöluk/).waitFor();
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		assert.equal((await page.locator("dialog[open]").boundingBox()).height, 830);
		const [helper] = await Promise.all([page.waitForEvent("popup"), button(page, "Preview in UI Screen Helper").tap()]);
		await helper.locator(".dds-preview").getByText(/from Religions Support/).waitFor();
		assert.equal(await helper.getByLabel("Religion name", { exact:true }).inputValue(), "Bon");
		await helper.locator(".preview-surface:not([aria-busy=true]) canvas").first().waitFor();
		assert.match(await helper.locator(".screen-text p").textContent(), /Bon/);
		await button(helper, "Dismiss preview").click();
		assert.notEqual(await helper.getByLabel("Religion name", { exact:true }).inputValue(), "Bon");
		await helper.close();
		await button(page, "Close religion details").tap();
		await closed(page);
		await page.setViewportSize({width:320,height:720});
		await button(page, "List").tap();
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	});

	await t.test("site search opens the selected pack and religion on this same page", async () => {
		const page = await open();
		for (const [query, href] of [["Choluk", "?pack=tibetan-choluk"], ["Shinto", "?religion=RELIGION_SHINTO"]]) {
			await button(page, "Open quick jump").click();
			await page.locator(".quick-jump-input").fill(query);
			await page.locator('.quick-jump-results a[href="/religion-support' + href + '"]').click();
			if (query === "Choluk") assert.equal(await page.locator(".pack-panel").count(), 1);
			else await page.locator("dialog[open] h2").getByText("Shinto", {exact:true}).waitFor();
		}
	});
});
