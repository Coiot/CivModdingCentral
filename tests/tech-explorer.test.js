import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { indexTechs, matchTech, normalize, viewerHref } from "../src/lib/utils/techExplorer.js";
import { techLayout, researchPath } from "../src/lib/utils/techLayout.js";

const require = createRequire(import.meta.url);
const raw = require("../src/lib/data/tech-tree-base-data.json");

test("graph layout preserves every technology and prerequisite in both orientations", () => {
	for (const { technologies, prereqs, eras } of [
		{ technologies:raw.tables.Technologies, prereqs:raw.tables.Technology_PrereqTechs, eras:raw.tables.Eras },
		require("../src/lib/data/enlightenment-era-tech-tree.json"),
		require("../src/lib/data/cbrx-s5-tech-tree.json"),
	]) {
		const techs = indexTechs(technologies.map(row => ({
			type: row.Type, gridX:row.GridX, gridY:row.GridY, eraType:row.Era,
			prereqs: prereqs.filter(p => p.TechType === row.Type).map(p => ({type:p.PrereqTech})),
			unlockGroups:[], supportGroups:[], notableEffects:[], orPrereqs:[],
		})));
		const groups = eras.map(era => ({techs:techs.filter(t => t.eraType === era.Type)}));
		const columns = [...new Set(techs.map(t => t.gridX))].sort((a,b) => a-b);
		for (const vertical of [true,false]) {
			const layout = techLayout(groups,vertical);
			for (const [index,x] of columns.entries()) {
				const nodes = layout.nodes.filter(n => n.index === index);
				const expected = techs.filter(t => t.gridX === x).sort((a,b) => a.gridY-b.gridY);
				assert.deepEqual(nodes.map(n => n.tech.type),expected.map(t => t.type));
				assert.equal(new Set(nodes.map(n => vertical ? n.y : n.x)).size,1);
			}
			assert.deepEqual(layout.bands.map(b => b.id),groups.filter(g => g.techs.length).map(g => g.techs[0].eraType));
			assert.equal(layout.edges.length,prereqs.length);
			assert.equal(layout.byId.size,technologies.length);
			assert.equal(new Set(layout.nodes.map(n => n.x+","+n.y)).size,technologies.length);
			assert.ok(layout.nodes.every(n => n.x+layout.width <= layout.w && n.y+layout.height <= layout.h));
			assert.ok(layout.edges.every(e => !e.path.includes("NaN")));
			for (const edge of layout.edges) assert.ok(researchPath(layout,edge.to).has(edge.from));
		}
	}
});

test("technology search explains matches and preserves identifiers, variants and URLs", () => {
	const base = {notableEffects:[], prereqs:[], orPrereqs:[], supportGroups:[], unlockGroups:[]};
	const [archery,wheel] = indexTechs([
		{...base, title:"Archery",type:"TECH_ARCHERY", unlockGroups:[{ id:"units",label:"Units",items:[{label:"Archer",rawType:"UNIT_ARCHER"}] }]},
		{...base, title:"The Wheel",type:"TECH_THE_WHEEL",prereqs:[{type:"TECH_ARCHERY",label:"Archery"}]},
	]);
	assert.ok(matchTech(archery,"archery").score < matchTech(wheel,"archery").score);
	assert.equal(matchTech(wheel,"archery").reason, "Requires Archery");
	assert.equal(matchTech(archery,normalize("UNIT_ARCHER")).item.label,"Archer");
	assert.equal(matchTech(archery,normalize("TECH_ARCHERY")).reason,"TECH_ARCHERY");
	assert.equal(raw.variants.UNIT_BARBARIAN_ARCHER,"CIVILIZATION_BARBARIAN");
	assert.equal(raw.variants.UNIT_INCAN_SLINGER,"CIVILIZATION_INCA");
	assert.equal(viewerHref("https://localhost/tech-tree-viewer?dataset=cbrx&q=test&source=planner",
		{q:"",hash:"TECH_AGRICULTURE"}), "/tech-tree-viewer?dataset=cbrx&source=planner#TECH_AGRICULTURE");
});

const baseURL = process.env.TECH_TREE_BASE_URL;
test("technology and unit browsing in the viewer", { skip:!baseURL }, async t => {
	const {chromium} = require(process.env.TECH_TREE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	async function open(url, width=1280) {
		const page = await browser.newPage({baseURL, viewport:{width,height:840},hasTouch:width<600});
		page.setDefaultTimeout(5000);
		await page.route("**/*",r => new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort());
		await page.goto("/tech-tree-viewer"+url);
		return page;
	}
	const button = (page,name) => page.getByRole("button",{name,exact:true});

	async function checkArtwork(page, cards, icons) {
		await page.locator(cards).first().waitFor();
		await page.evaluate(() => document.fonts.ready);
		const errors = await page.locator(cards).evaluateAll((elements, selector) => {
			const errors = [];
			for (const card of elements) {
				const box = card.getBoundingClientRect();
				const art = [...card.querySelectorAll(selector)];
				if (!art.length || card.scrollWidth > card.clientWidth+1 || card.scrollHeight > card.clientHeight+1) errors.push(card.id);
				for (const icon of art) {
					const rect = icon.getBoundingClientRect();
					if (rect.width < 1 || Math.abs(rect.width - rect.height) > 1 ||
						rect.left < box.left-1 || rect.right > box.right+1 || rect.top < box.top-1 || rect.bottom > box.bottom+1) {
						errors.push(card.id+" "+icon.className);
					}
				}
			}
			return errors;
		},icons);
		assert.deepEqual(errors,[]);
	}

	await t.test("portraits and unlocks stay square and inside cards through zoom and layout changes",async () => {
		const page = await open("?layout=tree");
		const icons = ".portrait, .node-icons .dense-item-icon";
		await checkArtwork(page,".node",icons);
		const sailing = page.locator("#TECH_SAILING");
		assert.equal(await sailing.locator(".node-icons .dense-item-icon").count(),4);
		assert.match(await sailing.locator(".remaining").innerText(),/^\+\d+$/);
		await button(page,"Zoom in").click();
		await checkArtwork(page,".node",icons);
		await button(page,"Vertical").click();
		await button(page,"Zoom out").click();
		await page.setViewportSize({width:320,height:760});
		await checkArtwork(page,".node",icons);
		await button(page,"Grid").click();
		await checkArtwork(page,".tech-card",".tech-art, .dense-item-icon");
		const groups = await page.locator(".tech-card .group").evaluateAll(rows => rows.map(row => ({
			total: Number(row.querySelector(".group-name b").textContent),
			visible: row.querySelectorAll(".dense-item-row").length,
		})));
		assert.ok(groups.some(group => group.total > 6));
		assert.ok(groups.every(group => group.total === group.visible));
		await button(page,"List").click();
		await checkArtwork(page,".list .tech-card",".tech-art");
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	});

	await t.test("unit paths reserve space for a second row as its cards come into view",async () => {
		const page = await open("?view=upgrades&dataset=cbrx",390);
		await checkArtwork(page,".unit",".portrait");
		const chart = page.locator(".chart").first();
		const warrior = page.locator("#upgrade-UNIT_WARRIOR");
		assert.equal((await chart.boundingBox()).height,(await warrior.boundingBox()).height);
		const branch = page.locator("#upgrade-UNIT_FRENCH_FOREIGNLEGION");
		await branch.focus();
		await page.waitForFunction(() => {
			const unit = document.querySelector("#upgrade-UNIT_FRENCH_FOREIGNLEGION");
			return unit.getBoundingClientRect().bottom <= unit.closest(".chart").getBoundingClientRect().bottom + 1;
		});
		assert.ok((await chart.boundingBox()).height >= 2*(await warrior.boundingBox()).height);
	});

	await t.test("search, filters, exact matches, prerequisites and history",async () => {
		const page = await open("?layout=grid");
		const search = page.getByRole("searchbox",{name:"Search Techs, Unlocks, Effects"});
		assert.equal(await button(page,"Filters").getAttribute("aria-expanded"),"false");
		await button(page,"Filters").click();
		await button(page,"Ancient").click();
		await button(page,"Units").click();
		await button(page,"Filters (2)").click();
		assert.equal(await page.locator(".filters").count(),0);
		await search.fill("archery");
		await page.getByRole("option",{name:/Archery Technology/}).first().waitFor();
		await search.press("ArrowDown");
		await search.press("Enter");
		await page.locator(".inspector h2").getByText("Archery").waitFor();
		assert.match(await page.locator(".inspector").innerText(),/Barbarian/);
		const from = page.url();
		await page.locator(".inspector").getByText("Agriculture",{exact:true}).click();
		await page.locator(".inspector h2").getByText("Agriculture").waitFor();
		assert.equal(await search.inputValue(),"");
		await page.goBack();
		await page.locator(".inspector h2").getByText("Archery").waitFor();
		assert.equal(page.url(),from);
		assert.equal(await search.inputValue(),"archery");
		await page.keyboard.press("Escape");
		await button(page,"Favorite Archery").click();
		await button(page,"Clear filters").click();
		await button(page,"☆ Favorites").click();
		await page.reload();
		await page.locator("#TECH_ARCHERY").waitFor();
		assert.equal(await page.locator(".tech-card").count(),1);
	});

	await t.test("tree controls and layout preferences", async () => {
		const page = await open("");
		await page.getByRole("button",{name:"Tree",exact:true,pressed:true}).waitFor();
		const jump = page.getByLabel("Jump to era");
		await jump.selectOption("ERA_POSTMODERN");
		await button(page,"Next era").click();
		await page.waitForFunction(() => document.querySelector(".band.current")?.title === "Information Era");
		assert.equal(await jump.inputValue(),"ERA_FUTURE");
		await button(page,"Zoom in").click();
		await button(page,"Reset view").click();
		await button(page,"100%").waitFor();
		assert.equal(await jump.inputValue(),"ERA_ANCIENT");
		await page.locator(".node#TECH_WRITING").click();
		assert.ok(await page.locator(".viewport path.lit").count()>0);
		assert.ok(await page.locator(".node.dim").count()>0);
		await button(page,"Vertical").click();
		await button(page,"Fullscreen").click();
		await button(page,"Fit to view").click();
		await button(page,"Exit fullscreen").click();
		await button(page,"List").click();
		await page.locator(".list #TECH_WRITING").waitFor();
		await page.goto("/tech-tree-viewer");
		await page.locator(".list .tech-card").first().waitFor();
		await button(page,"Collapse all").click();
		assert.equal(await page.locator(".tech-card").count(),0);
		await button(page,"Expand all").click();
		assert.equal(await page.locator(".tech-card").count(),81);
	});

	await t.test("legacy unit links preserve the selection and branch filters without comparison",async () => {
		const page = await open("?view=upgrades&unit=UNIT_LONGSWORDSMAN&compare=UNIT_LONGSWORDSMAN,UNIT_RIFLEMAN");
		await page.locator(".unit-details").waitFor();
		assert.equal(new URL(page.url()).searchParams.has("compare"),false);
		assert.equal(await page.getByRole("button",{name:/compare/i}).count(),0);
		assert.equal(await page.getByRole("button",{name:/^Copy (path )?link$/i}).count(),0);
		await button(page,"Copy UNIT_LONGSWORDSMAN").waitFor();
		await button(page,"Filters").click();
		await button(page,"Hide unrelated branches").click();
		assert.equal(await page.locator("#upgrade-UNIT_FRENCH_FOREIGNLEGION").count(),0);
		await page.reload();
		await page.locator("#upgrade-UNIT_LONGSWORDSMAN[aria-expanded=true]").waitFor();
		assert.equal(await button(page,"Filters (1)").getAttribute("aria-expanded"),"false");
		assert.equal(await page.locator("#upgrade-UNIT_FRENCH_FOREIGNLEGION").count(),0);
		await page.locator(".unit-details").getByText("Steel",{exact:true}).click();
		await page.locator(".inspector h2").getByText("Steel").waitFor();
		await button(page,"Copy link").waitFor();
		await page.locator(".inspector").getByRole("button",{name:"Longswordsman",exact:true}).click();
		await page.getByText("View upgrade path",{exact:false}).first().click();
		await page.locator("#upgrade-UNIT_LONGSWORDSMAN[aria-expanded=true]").waitFor();
	});

	await t.test("shared CBRX columns show the specific era on each exception",async () => {
		const page = await open("?dataset=cbrx&layout=tree&flow=vertical",390);
		await page.locator(".node#TECH_RAILROAD").waitFor();
		for (const [id,peer,era] of [["RAILROAD","ELECTRICITY","Modern"],["ECOSOPHY","MEMETICS","Future"]]) {
			const card = page.locator("#TECH_"+id);
			assert.ok((await card.innerText()).includes(era+" · "));
			assert.equal((await card.boundingBox()).y,(await page.locator("#TECH_"+peer).boundingBox()).y);
		}
		const view = await page.locator(".viewport").boundingBox();
		const band = await page.locator(".bands").boundingBox();
		const start = await page.locator("#TECH_SAILING").boundingBox();
		assert.ok(start.x >= band.x + band.width && start.x + start.width <= view.x + view.width);
	});

	await t.test("tree unlock buttons and technology details open independently without moving the map",async () => {
		const page = await open("?layout=tree&dataset=cbrx");
		const card = page.locator("#TECH_SAILING");
		const workBoat = card.getByRole("button",{name:"Work Boat",exact:true});
		const item = page.locator(".dense-preview:popover-open");
		const details = page.locator(".inspector:popover-open");
		await workBoat.waitFor();
		await button(page,"Fullscreen").click();
		await button(page,"Zoom in").click();
		await workBoat.scrollIntoViewIfNeeded();
		const bounds = await card.boundingBox();
		const url = page.url();
		await workBoat.click();
		await item.getByRole("heading",{name:"Work Boat"}).waitFor();
		assert.equal(await details.count(),0);
		assert.equal(page.url(),url);
		assert.deepEqual(await card.boundingBox(),bounds);
		await button(page,"Close item details").click();
		// Click the visible part of the zoomed card without Playwright scrolling it into view.
		const heading = await card.locator(".node-heading").boundingBox();
		await page.mouse.click(heading.x + heading.width * .7,heading.y + heading.height * .7);
		await details.getByRole("heading",{name:"Sailing"}).waitFor();
		assert.equal(new URL(page.url()).hash,"#TECH_SAILING");
		assert.deepEqual(await card.boundingBox(),bounds);
		await details.getByRole("button",{name:"Work Boat",exact:true}).click();
		await item.waitFor();
		await page.keyboard.press("Escape");
		assert.equal(await item.count(),0);
		assert.equal(await details.count(),1);
		await page.keyboard.press("Escape");
		assert.equal(await details.count(),0);
		assert.equal(page.url(),url);
		assert.deepEqual(await card.boundingBox(),bounds);
		await button(page,"Exit fullscreen").click();
	});

	await t.test("grid and list details keep the card in place and dismiss on outside click",async () => {
		const page = await open("?layout=grid");
		for (const mode of ["Grid","List"]) {
			await button(page,mode).click();
			const card = page.locator("#TECH_AGRICULTURE");
			const open = card.locator(".open-tech");
			await open.scrollIntoViewIfNeeded();
			const bounds = await card.boundingBox();
			await open.click();
			const details = page.locator(".inspector:popover-open");
			await details.waitFor();
			assert.deepEqual(await card.boundingBox(),bounds);
			const box = await details.boundingBox();
			assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1280 && box.y + box.height <= 840);
			await page.mouse.click(3,3);
			await details.waitFor({state:"hidden"});
			assert.deepEqual(await card.boundingBox(),bounds);
		}
	});

	await t.test("touch opens a tree item popover or a modal technology dialog",async () => {
		const page = await open("?dataset=cbrx&layout=tree&flow=vertical",390);
		const card = page.locator("#TECH_SAILING");
		const icon = card.getByRole("button",{name:"Work Boat",exact:true});
		await icon.scrollIntoViewIfNeeded();
		const bounds = await card.boundingBox();
		await icon.tap();
		await page.locator(".dense-preview:popover-open h4").getByText("Work Boat").waitFor();
		assert.equal(await page.locator(".inspector").count(),0);
		await button(page,"Close item details").tap();
		await card.locator(".node-heading").tap();
		await page.locator("dialog.inspector:modal").waitFor();
		await page.touchscreen.tap(4,4);
		await page.locator(".inspector").waitFor({state:"hidden"});
		assert.deepEqual(await card.boundingBox(),bounds);
	});

	await t.test("clipboard failures open a copy dialog without dismissing technology details", async () => {
		for (const width of [1280, 390]) {
			const page = await open("?layout=grid", width);
			await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
			await page.locator("#TECH_ARCHERY .open-tech").click();
			const panel = page.getByRole("dialog", { name: "Technology details" });
			await button(panel, "Copy TECH_ARCHERY").click();
			const dialog = page.getByRole("dialog", { name: "Copy identifier" });
			assert.equal(await dialog.getByRole("textbox", { name: "Selected text" }).inputValue(), "TECH_ARCHERY");
			if (width === 390) await page.keyboard.press("Escape");
			else await button(dialog, "Close").click();
			await dialog.waitFor({ state: "hidden" });
			await panel.waitFor();
			await page.close();
		}
	});

	await t.test("mobile layout, detail sheet and unit filters",async () => {
		const page = await open("?dataset=cbrx&layout=grid",390);
		await page.locator(".open-tech").first().tap();
		const bounds = await page.locator(".inspector").boundingBox();
		assert.ok(bounds.y>0 && bounds.y+bounds.height <= 840);
		await button(page,"Close technology details").tap();
		await button(page,"Unit upgrade paths").tap();
		await button(page,"Filters").tap();
		await page.getByLabel("Strategic resource").selectOption("RESOURCE_NANOMAT");
		assert.ok(await page.locator(".unit.match").count()>0);
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth));
	});
});
