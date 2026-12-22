import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PNG } from "pngjs";

// Run against a local Vite frontend configured to call a separate DDS service origin.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.DDS_PLAYWRIGHT_PATH || "playwright");
const base = process.env.DDS_TEST_BASE_URL || "http://127.0.0.1:5200";
const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	page.setDefaultTimeout(10000);
	const errors = [];
	page.on("pageerror", e => errors.push(e.message));
	const status = page.waitForResponse(r => r.url().endsWith("/convert-dds") && r.request().method() === "GET");
	await page.goto(base + "/dds-converter");
	const endpoint = (await status).url();
	assert.notEqual(new URL(endpoint).origin, new URL(base).origin);
	const flow = page.getByRole("combobox", {name:/^Workflow/});
	const upload = page.locator(".dds-file-dropzone input");
	const replace = async file => {
		const [picker] = await Promise.all([
			page.waitForEvent("filechooser"),
			page.getByRole("button",{name:"Replace",exact:true}).click()
		]);
		await picker.setFiles(file);
	};
	const generate = page.getByRole("button", {name:"Convert to DDS", exact:true});
	const dl = page.locator(".dds-download");
	const png = size => ({name:"Artwork.png", mimeType:"image/png", buffer: PNG.sync.write(new PNG({width:size, height:size}))});
	assert.equal(await page.locator(".source a").count(), 0);
	await page.getByRole("button", {name:"Stock artwork",exact:true}).click();
	const stock = page.getByRole("dialog", {name:"Stock artwork"});
	await stock.getByText("12 asset types", {exact:true}).waitFor();
	assert.equal(await stock.getByRole("radio").count(), 12);
	await stock.getByRole("searchbox").fill("Samurai");
	await stock.getByText("3 asset types", {exact:true}).waitFor();
	await stock.getByLabel("Artwork category").selectOption("Alpha masks");
	await stock.getByText("1 asset type", {exact:true}).waitFor();
	await stock.getByRole("heading", {name:"Samurai"}).waitFor();
	await stock.getByRole("button", {name:"Apply settings"}).click();
	assert.equal(await flow.inputValue(), "unit_alpha_bundle");
	await flow.selectOption("unit");
	await upload.setInputFiles({name:"not.png", mimeType:"image/png", buffer:Buffer.from("not a png")});
	await page.getByText("Choose a PNG file with a valid image header.", {exact:true}).first().waitFor();
	assert.equal(await generate.isDisabled(), true);
	const truncated = png(32);
	await replace({...truncated,buffer:truncated.buffer.subarray(0,33)});
	await page.getByText(/Couldn’t decode this PNG/).first().waitFor();
	assert.equal(await generate.isDisabled(), true);
	await flow.selectOption("unit_alpha_bundle");
	await replace(png(32));
	const atlasNaming = page.getByRole("checkbox", {name:"Use atlas filename"});
	assert.equal(await atlasNaming.isChecked(), false);
	await page.getByLabel("Export Name", {exact:true}).fill("Test_Civ");
	const firstDownload = page.waitForEvent("download");
	await generate.click();
	const single = await firstDownload;
	const name = single.suggestedFilename();
	assert.equal(name, "Test_Civ.dds");
	const bytes = await readFile(await single.path());
	assert.equal(bytes.toString("ascii", 0, 4), "DDS ");
	assert.equal(bytes.readUInt32LE(16), 32);
	assert.equal(bytes.readUInt32LE(12), 32);
	assert.equal(await dl.getAttribute("download"), name);
	assert.equal(await page.locator(".dds-history").getAttribute("open"), null);
	assert.ok((await page.getByLabel("Saved SQL", {exact:true}).inputValue()).includes(name));
	assert.match(await page.locator(".dds-meta").allTextContents().then(parts => parts.join(" ")), /Backend: (native|dxtjs)/);

	await atlasNaming.check();
	const [atlas] = await Promise.all([page.waitForEvent("download"), generate.click()]);
	assert.equal(atlas.suggestedFilename(), "Test_Civ_AlphaAtlas_32.dds");
	assert.ok((await page.getByLabel("Saved SQL", {exact:true}).inputValue()).includes(atlas.suggestedFilename()));

	await flow.selectOption("civ_alpha_bundle");
	await dl.waitFor({state:"detached"});
	assert.equal(await page.getByRole("link", { name:"Download again" }).getAttribute("download"), atlas.suggestedFilename());
	await replace(png(256));
	const nextDownload = page.waitForEvent("download");
	await page.getByRole("button",{name:"Generate 6 DDS files"}).click();
	const multi = await nextDownload;
	assert.equal(multi.suggestedFilename(), "Test_Civ_AlphaAtlas_bundle.zip");
	assert.equal((await readFile(await multi.path())).readUInt32LE(0), 0x04034b50);

	let releaseResponse;
	const gate = new Promise(resolve => { releaseResponse = resolve; });
	await page.route(endpoint, async route => {
		const response = await route.fetch();
		await gate;
		await route.fulfill({response}).catch(() => {});
	});
	await page.getByLabel("Export Name", {exact:true}).fill("Superseded");
	const requestStarted = page.waitForRequest(r => r.url() === endpoint && r.method() === "POST");
	const unexpectedDownloads = [];
	const recordDownload = d => unexpectedDownloads.push(d.suggestedFilename());
	page.on("download", recordDownload);
	await page.getByRole("button",{name:"Generate 6 DDS files"}).click();
	await requestStarted;
	const cancelled = page.waitForEvent("requestfailed", r => r.url() === endpoint);
	await page.getByLabel("Export Name", {exact:true}).fill("Replacement");
	releaseResponse();
	await cancelled;
	await page.unrouteAll({behavior:"wait"});
	assert.equal(await dl.count(), 0);
	assert.deepEqual(unexpectedDownloads, []);
	assert.ok(!(await page.getByLabel("Saved SQL", {exact:true}).inputValue()).includes("Superseded"));
	page.off("download", recordDownload);

	await page.route(endpoint, route => route.fulfill({
		status:503, headers:{"access-control-allow-origin":"*"}, json:{error:"Temporary DDS service failure."}
	}), {times:1});
	await page.getByRole("button",{name:"Generate 6 DDS files"}).click();
	await page.getByText("Temporary DDS service failure.", {exact:true}).waitFor();
	assert.equal(await page.getByRole("link",{name:"Download again"}).getAttribute("download"), multi.suggestedFilename());
	const [retry] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("button",{name:"Retry conversion"}).click()
	]);
	assert.equal(retry.suggestedFilename(), "Replacement_AlphaAtlas_bundle.zip");

	await page.getByRole("button",{name:"Remove",exact:true}).click();
	await page.setViewportSize({width:390,height:844});
	await flow.selectOption("icon_bundle");
	const sheet = png(512);
	await upload.setInputFiles({...sheet, name:"Morocco.png"});
	await page.evaluate(bytes => {
		const clipboardData = new DataTransfer();
		clipboardData.items.add(new File([new Uint8Array(bytes)], "Rome.png", {type:"image/png"}));
		window.dispatchEvent(new ClipboardEvent("paste", {clipboardData}));
	}, [...sheet.buffer]);
	const batch = page.getByRole("button", {name:"Convert ready (2)"});
	await batch.waitFor();
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
	const [archive] = await Promise.all([page.waitForEvent("download"), batch.click()]);
	assert.equal(archive.suggestedFilename(), "Civ5_DDS.zip");
	const zipped = await readFile(await archive.path());
	for (const entry of ["IconTextureAtlases.sql","Morocco_IconAtlas_64.dds","Rome_IconAtlas_64.dds"]) {
		assert.ok(zipped.includes(entry), "Missing " + entry);
	}
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
	assert.deepEqual(errors, []);
	console.log("DDS: stock artwork, validation, cross-origin downloads, SQL, metadata, cancellation, retry, paste and mobile batch ZIP passed.");
} finally {
	await browser.close();
}
