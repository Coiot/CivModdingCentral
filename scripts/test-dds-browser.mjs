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
	const generate = page.getByRole("button", {name:"Convert to DDS", exact:true});
	const dl = page.locator(".dds-download");
	const png = size => ({name:"Artwork.png", mimeType:"image/png", buffer: PNG.sync.write(new PNG({width:size, height:size}))});
	await flow.selectOption("unit");
	await upload.setInputFiles({name:"not.png", mimeType:"image/png", buffer:Buffer.from("not a png")});
	await page.getByText("Choose a PNG file with a valid image header.", {exact:true}).first().waitFor();
	assert.equal(await generate.isDisabled(), true);
	await flow.selectOption("unit_alpha_bundle");
	await upload.setInputFiles(png(32));
	await page.getByLabel("Export Name", {exact:true}).fill("Test_Civ");
	const firstDownload = page.waitForEvent("download");
	await generate.click();
	const single = await firstDownload;
	const name = single.suggestedFilename();
	assert.equal(name, "Test_Civ_AlphaAtlas_32.dds");
	const bytes = await readFile(await single.path());
	assert.equal(bytes.toString("ascii", 0, 4), "DDS ");
	assert.equal(bytes.readUInt32LE(16), 32);
	assert.equal(bytes.readUInt32LE(12), 32);
	assert.equal(await dl.getAttribute("download"), name);
	assert.equal(await page.locator(".dds-history").getAttribute("open"), null);
	assert.ok((await page.getByLabel("Saved SQL", {exact:true}).inputValue()).includes(name));
	assert.match(await page.locator(".dds-meta").allTextContents().then(parts => parts.join(" ")), /Backend: (native|dxtjs)/);

	await flow.selectOption("civ_alpha_bundle");
	await dl.waitFor({state:"detached"});
	await upload.setInputFiles(png(256));
	const nextDownload = page.waitForEvent("download");
	await page.getByRole("button",{name:"Generate DDS Bundle"}).click();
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
	page.on("download", d => unexpectedDownloads.push(d.suggestedFilename()));
	await page.getByRole("button",{name:"Generate DDS Bundle"}).click();
	await requestStarted;
	const cancelled = page.waitForEvent("requestfailed", r => r.url() === endpoint);
	await page.getByLabel("Export Name", {exact:true}).fill("Replacement");
	releaseResponse();
	await cancelled;
	await page.unrouteAll({behavior:"wait"});
	assert.equal(await dl.count(), 0);
	assert.deepEqual(unexpectedDownloads, []);
	assert.ok(!(await page.getByLabel("Saved SQL", {exact:true}).inputValue()).includes("Superseded"));
	assert.deepEqual(errors, []);
	console.log("DDS: header validation, cross-origin DDS/ZIP names, SQL, metadata and stale requests passed.");
} finally {
	await browser.close();
}
