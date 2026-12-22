import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { maps } from "../src/lib/config/maps.js";
import { describeMap, civDefine, mapHref, validDefine } from "../src/lib/map/catalog.js";
import { rowError, normalizeYnaempRows, buildYnaempInsertSql } from "../src/lib/map/ynaemp.js";
import { buildToolSectionItems } from "../src/lib/utils/quickJumpDestinations.js";

test("catalog links select individual maps and preview cells", () => {
	const items = maps.map(describeMap);
	const links = new Set(buildToolSectionItems().map(item => item.href));
	assert.equal(new Set(items.map(m => m.index)).size, maps.length);
	for (const map of items) {
		assert.ok(map.width && map.height && map.thumbnail && links.has(mapHref(map.id)), map.id);
	}
	assert.equal(items.filter(map => map.supported).length, 71);
	assert.equal(mapHref("africa-large","ynaemp"), "/map-viewer?map=africa-large&panel=ynaemp");
});

test("YnAEMP validates complete identifiers, paired coordinates and optional SQL fields", () => {
	assert.equal(civDefine("Côte d'Ivoire"), "CIVILIZATION_COTE_D_IVOIRE");
	assert.ok(!validDefine("CIVILIZATION_"));
	const id = "CIVILIZATION_TEST";
	for (const pair of [["1",""],["","1"],["0","12"],["10","1"],["3.5","2"],["-1","0"]]) {
		assert.ok(rowError(id, ...pair, 10, 12));
	}
	assert.equal(rowError(id, "0","0",10,12), "");
	assert.equal(rowError(id, "","",10,12), "");
	const row = {civilizationType:id, mapPrefix:"AfricaLarge", x:1, y:2, altX:null, altY:null};
	assert.match(buildYnaempInsertSql(normalizeYnaempRows([row])), /1, 2, NULL, NULL, NULL/);
	assert.match(buildYnaempInsertSql(normalizeYnaempRows([{...row, altX:0, altY:1, altCapitalName:"O'Neil"}])), /1, 2, 0, 1, 'O''Neil'/);
});

const baseURL = process.env.QUICK_JUMP_BASE_URL;
test("Map Viewer browser, navigation, isolated local pin edits and exports", {skip: !baseURL}, async t => {
	const {chromium} = createRequire(import.meta.url)(process.env.QUICK_JUMP_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({baseURL, viewport:{width:1440,height:940}, serviceWorkers:"block"});
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	page.setDefaultTimeout(6000);
	await page.route("**/*", route => {
		const request = route.request();
		if (request.method() !== "GET" || new URL(request.url()).origin !== new URL(baseURL).origin) return route.abort();
		return route.continue();
	});
	const button = name => page.getByRole("button",{name,exact:true});
	const tab = name => page.getByRole("tab",{name,exact:true}).click();
	const select = async (x,y) => {
		await page.locator(".viewport").click({position:{x,y}});
		await page.mouse.move(0,0);
	};
	const ready = async title => {
		await page.getByRole("heading",{name:title,exact:true}).waitFor();
		await page.locator(".status-transition").waitFor({state:"hidden"});
		await page.locator(".viewport").waitFor();
	};
	await page.goto("/map-viewer?map=cbrx");
	await ready("CBRX S5");
	await page.locator(".change-map").click();
	await page.getByLabel("Search maps").fill("Africa Large");
	assert.deepEqual(await page.locator(".map-card strong").allTextContents(), ["Africa Large", "Central Africa Large"]);
	await button("Favorite Africa Large").click();
	await button("Favorites").click();
	await page.locator(".map-card a").click();
	await ready("Africa Large");
	assert.equal(new URL(page.url()).search,"?map=africa-large");
	await page.goBack();
	await ready("CBRX S5");
	await page.goForward();
	await ready("Africa Large");
	await select(650,300);
	const tile = page.locator(".tile-pin-inspector h3");
	const initial = await tile.innerText();
	await page.keyboard.press("ArrowRight");
	assert.notEqual(await tile.innerText(), initial);
	assert.equal(new URL(page.url()).search,"?map=africa-large");
	const zoom = page.getByLabel("Zoom percentage");
	await zoom.fill("240");
	await zoom.press("Enter");
	await page.locator(".overview").waitFor();
	const center = () => page.locator(".viewport").evaluate(el => {
		const map = el.querySelector(".map-world").getBoundingClientRect();
		const box = el.getBoundingClientRect();
		return [(box.x + box.width / 2 - map.x) / map.width, (box.y + box.height / 2 - map.y) / map.height];
	});
	await page.locator(".overview").click({position:{x:69, y:67}});
	const before = await center();
	await page.locator(".tools-trigger").click();
	await page.waitForFunction(() => document.querySelector(".viewport").clientWidth < 1100);
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
	const after = await center();
	assert.ok(after.every((point, index) => Math.abs(point - before[index]) < .005));
	await button("Fit").click();
	await page.getByPlaceholder("Civilization, leader or author").fill("ralpachen");
	await page.locator(".pedia-results button").first().click();
	assert.equal(await page.getByLabel("Capital",{exact:true}).inputValue(),"Lhasa");
	await select(400,320);
	await page.getByRole("dialog", { name: "Discard pin changes?" }).getByRole("button", { name: "Keep Editing" }).click();
	assert.equal(await page.getByLabel("Capital",{exact:true}).inputValue(),"Lhasa");
	await button("Add Pin (Local)").click();
	await page.locator(".tile-choices button").first().click();
	await button("Move").click();
	await select(420,370);
	await button("Move pin (Local)").click();
	await button("Undo pin edit").click();
	await button("Redo pin edit").click();
	const pins = await page.evaluate(() => JSON.parse(localStorage.getItem("cmc-map:africa-large:pins-local")));
	assert.equal(pins.length,1);
	assert.equal(await tile.innerText(), "Tile " + pins[0].col + ", " + pins[0].row);
	await tab("TSL Export");
	await page.getByText("Ready to export",{exact:true}).waitFor();
	await button("Lua").click();
	await button("Copy Lua").waitFor();
	await button(".modinfo").click();
	assert.match(await page.locator("pre code").textContent(),/TSLs\.lua/);
	const download = page.waitForEvent("download");
	await button("Download ZIP").click();
	const data = readFileSync(await (await download).path()).toString("utf8");
	assert.match(data,/TSLs\.lua/);
	assert.doesNotMatch(data,/TSLs_updated/);
	await page.getByLabel("Export pins").selectOption("shared");
	assert.ok(await button("Download SQL").isDisabled());

	await tab("YnAEMP");
	const chooseMap = async (picker, title) => {
		await button(picker).click();
		await page.getByLabel("Search maps").fill(title);
		await page.locator(".map-card a").filter({has:page.getByText(title,{exact:true})}).click();
		await ready(title);
	};
	await page.evaluate(() => Object.defineProperty(navigator,"clipboard", {
		value: {writeText:async text => { window.testCopy = text; }}
	}));
	assert.equal(await page.getByLabel("CivilizationType",{exact:true}).count(), 0);
	await button("Copy X, Y").click();
	assert.equal(await page.evaluate(() => window.testCopy), pins[0].col + ", " + pins[0].row);
	await button("Add to list").click();
	await chooseMap("Choose map for coordinates", "CBRX S5");
	await select(400,320);
	await button("Add to list").click();
	await page.locator(".viewport").press("ArrowRight");
	await button("Update list").click();
	assert.equal(await page.locator(".quick-point").count(),2);
	const cbrxCoords = (await tile.innerText()).replace("Tile ", "").replace(", ", "\t");
	await button("Copy list").click();
	assert.equal(await page.evaluate(() => window.testCopy), "AfricaLarge\t" + pins[0].col + "\t" + pins[0].row + "\nCBRX S5\t" + cbrxCoords);
	await page.reload();
	await ready("CBRX S5");
	await button("Remove CBRX S5 coordinates").click();
	await page.locator(".quick-point button").first().click();
	await ready("Africa Large");
	assert.equal(await tile.innerText(), "Tile " + pins[0].col + ", " + pins[0].row);
	await button("YnAEMP SQL").click();
	const id = page.getByLabel("CivilizationType", {exact:true});
	await id.fill("CIVILIZATION_");
	assert.ok(await button("Save current tile").isDisabled());
	await id.fill("CIVILIZATION_EXAMPLE");
	await page.getByText("Alternate start (optional)").click();
	await page.getByLabel("Alt X").fill("0");
	assert.ok(await button("Save current tile").isDisabled());
	await page.getByLabel("Alt X").fill("");
	await button("Save current tile").click();
	await page.locator(".saved-start").waitFor();
	assert.match(await page.getByLabel("Session SQL").textContent(), /NULL, NULL, NULL/);
	await chooseMap("Supported maps", "Americas");
	assert.equal(await id.inputValue(),"CIVILIZATION_EXAMPLE");
	await page.locator(".saved-start button").first().click();
	await ready("Africa Large");
	assert.equal(await tile.innerText(), "Tile " + pins[0].col + ", " + pins[0].row);
	assert.equal(new URL(page.url()).search,"?map=africa-large&panel=ynaemp");
	await button("Clear session").click();
	await page.getByRole("dialog", { name: "Clear saved rows?" }).getByRole("button", {name:"Cancel"}).click();
	assert.equal(await page.locator(".saved-start").count(),1);
	await page.reload();
	await ready("Africa Large");
	await page.locator(".saved-start").waitFor();
	assert.match(await page.getByLabel("Session SQL").textContent(), /NULL, NULL, NULL/);
	// Simulate imported legacy data in this disposable profile, including an out-of-bounds pin.
	await page.evaluate(pin => {
		localStorage.setItem("cmc-map:africa-large:pins-local", JSON.stringify([
			pin, {...pin, id:"other", col:18, row:19},
			{...pin, id:"invalid", col:77, row:29, civ:"Test", gameDefineName:"CIVILIZATION_TEST"},
		]));
	}, pins[0]);
	await page.goto("/map-viewer?map=africa-large&panel=export");
	await ready("Africa Large");
	assert.equal(await page.locator(".flagged").count(), 3);
	await page.getByRole("button", {name:/Duplicate.*18, 19/}).click();
	assert.equal(await tile.innerText(), "Tile 18, 19");
	await tab("TSL Export");
	await page.getByRole("button", {name:/Outside map/}).click();
	await select(430,350);
	await button("Move pin (Local)").click();
	await tab("TSL Export");
	assert.equal(await page.locator(".flagged").count(), 2);
	await tab("YnAEMP");
	for (const [width,height] of [[390,844],[320,720],[844,390]]) {
		await page.setViewportSize({width,height});
		await page.locator(".map-shell.compact").waitFor();
		assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
	}
	await button("Close map tools").click();
	await button("Fullscreen").click();
	await page.locator(".map-shell.fullscreen").waitFor();
	await button("Exit fullscreen").click();
	assert.deepEqual(errors,[]);
});
