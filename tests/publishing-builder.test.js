import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { blankManifest, buildManifest, checkManifest, outputName } from "../src/lib/publishing/manifest.js";

function sample() {
	const mod = blankManifest();
	mod.properties.name = "Snow & Ice";
	mod.files = [{relativePath:"A/Main.sql", md5:"a".repeat(32), import:false}];
	mod.actions = [{event:"OnModActivated", action:"UpdateDatabase", file:"A/Main.sql"}];
	return mod;
}

test("Builder validates paths, references and scanned hashes against the same model it serializes", () => {
	const model = sample();
	const scan = {files:structuredClone(model.files)};
	assert.deepEqual(checkManifest(model, scan), []);
	model.files[0].md5 = "b".repeat(32);
	model.files.push({...model.files[0],relativePath:"a\\MAIN.sql"});
	model.actions[0].file = "Missing.sql";
	model.entryPoints.push({type:"InGameUIAddin",file:"Missing.lua"});
	model.dependencies.push({id:model.modId, type:"Mod", title:"Self", minversion:"2", maxversion:"1"});
	const problems = checkManifest(model,scan);
	for (const [section,index] of [["files",0],["files",1],["actions",0],["entry-points",0],["dependencies",0]]) {
		assert.ok(problems.some(issue => issue.section === section && issue.index === index && issue.severity === "error"));
	}
	assert.ok(problems.some(issue => issue.field === "minversion"));
	assert.ok(problems.some(issue => issue.field === "id"));
});

test("Builder escapes content, preserves load order and reports malformed tags and output names", () => {
	const model = sample();
	model.actions.push({event:"OnModActivated",action:"UpdateDatabase",file:"B/Next.sql"});
	model.properties.description = '<a href="">[NEWLINE]&';
	const xml = buildManifest(model);
	assert.ok(xml.includes("Snow &amp; Ice"));
	assert.ok(xml.includes("&lt;a href=&quot;&quot;&gt;[NEWLINE]&amp;"));
	assert.ok(xml.indexOf("A/Main.sql</UpdateDatabase>") < xml.indexOf("B/Next.sql</UpdateDatabase>"));
	assert.equal(outputName(model),"Snow & Ice.modinfo");
	model.filename = "../wrong";
	model.actions[1].action = "Update></Update><Bogus";
	const errors = checkManifest(model);
	assert.ok(errors.some(issue => issue.field === "filename"));
	assert.ok(errors.some(issue => issue.message.includes("action names")));
	assert.ok(!buildManifest(model).includes("<Bogus"));
});

test("a duplicated optional reference is a warning and IDs are compared without case", () => {
	const model = sample();
	const id = "acec3344-c7cc-4ba5-a2c1-f4828edb1038";
	model.dependencies = [{id,type:"Mod",minversion:"0",maxversion:"999",title:"Other"}];
	model.references = [{id:id.toUpperCase(),minversion:"0",maxversion:"999",title:"Other"}];
	const problems = checkManifest(model);
	assert.equal(problems.length,1);
	assert.equal(problems[0].section,"references");
	assert.equal(problems[0].severity,"warning");
});

const baseURL = process.env.PUBLISHING_BASE_URL;
test("Builder and Packager pass the current files between tools and only restore the draft on reload", {skip:!baseURL}, async t => {
	const {chromium} = createRequire(import.meta.url)(process.env.PUBLISHING_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const dir = await mkdtemp(join(tmpdir(),"cmc-mod-"));
	t.after(() => rm(dir,{recursive:true,force:true}));
	await mkdir(join(dir,"A"));
	await writeFile(join(dir,"A/Main.sql"),"SELECT 1;");
	await writeFile(join(dir,"old.zip"),"backup");
	const model = sample();
	model.extraProperties = ["<Extra>Keep this</Extra>"];
	await writeFile(join(dir,"Snow.modinfo"),buildManifest(model));
	const page = await browser.newPage({baseURL, viewport:{width:375,height:810}});
	await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort());
	const button = name => page.getByRole("button",{name});
	const field = name => page.locator('input[data-field="' + name + '"]').first();
	await page.goto("/civ5mod-ziper?section=package#saved");
	await page.locator('[data-section="package"]').waitFor();
	assert.ok(page.url().endsWith("/civ5mod-packager?section=package#saved"));
	await page.goto("/modinfo-builder");
	const folder = page.locator(".builder input[webkitdirectory]");
	await folder.setInputFiles(dir);
	await button(/Update existing/).click();
	await page.getByText(/Scan results/).waitFor();
	await field("authors").fill("A & B");
	await button(/Increase version/).click();
	await button(/Undo/).click();
	assert.equal(await field("version").inputValue(),"1");
	await button(/Redo/).click();
	const [download] = await Promise.all([page.waitForEvent("download"),button(/Download .modinfo/).click()]);
	const xml = await readFile(await download.path(),"utf8");
	assert.ok(xml.includes("<Authors>A &amp; B</Authors>"));
	assert.ok(xml.includes("<Extra>Keep this</Extra>"));
	assert.ok(xml.includes('version="2"'));
	assert.ok(xml.includes(model.modId));
	await button(/Continue to Packager/).click();
	await page.getByText("Ready to build",{exact:true}).waitFor();
	await page.getByText(/2 included · 1 excluded/).waitFor();
	await button(/Edit in .modinfo Builder/).click();
	await page.getByText(/Scan results/).waitFor();
	assert.equal(await field("authors").inputValue(),"A & B");
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await page.reload();
	assert.equal(await field("authors").inputValue(),"A & B");
	assert.equal(await button(/Continue to Packager/).isDisabled(),true);
	await writeFile(join(dir,"A/Main.sql"),"SELECT 2;");
	await folder.setInputFiles(dir);
	await button(/Keep current edits/).click();
	await page.getByText(/1 changed/).waitFor();
	assert.equal(await field("authors").inputValue(),"A & B");
});
