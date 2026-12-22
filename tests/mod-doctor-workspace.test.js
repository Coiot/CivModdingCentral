import test from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { analyzeModDoctorRecords } from "../src/lib/utils/modDoctor.js";
import { buildFindings, comparisonFor, matchingRows, suggestionFor } from "../src/lib/doctor/findings.js";
import { sourceRefs, contextLines, tokens, findingText } from "../src/lib/doctor/source.js";
import { inspectManifest, addManifestIssue } from "../src/lib/doctor/manifest.js";
import { sampleInput } from "../src/lib/doctor/sample.js";
import { modDoctorLinks } from "../src/lib/data/helpfulLinks.js";
import { fullReport, summaryText } from "../src/lib/doctor/report.js";

function snapshot(records,folderName="") {
	const analysis = analyzeModDoctorRecords(records);
	return { analysis, records, folderName, findings:buildFindings(analysis,folderName), skippedFiles:[],
		scannedTextFileCount:records.length, projectName:folderName || "Game logs" };
}
async function example(before=false) {
	const {project,logs} = sampleInput(before);
	const records = await Promise.all([...project.entries,...logs].map(async ({file,path})=>({
		path:path ? project.name+"/"+path : file.name,
		text:await file.text(),
	})));
	return snapshot(records,project.name);
}

test("sample scans group log occurrences and show the related source separately",async ()=>{
	const scan=await example();
	const [row]=scan.findings;
	assert.equal(row.level,"Error");
	assert.equal(row.count,2);
	assert.equal(row.log,true);
	const refs=sourceRefs(row,scan.records);
	assert.deepEqual(refs.map(r=>[r.path,r.line]),[["Database.log",2],["Database.log",3],[scan.folderName+"/SQL/Trade.sql",2]]);
	assert.match(contextLines(refs[1],row.token,0)[0].text,/15\.2/);
	assert.equal(suggestionFor(row).value,"Civilizations");
	assert(row.tools.some(t=>t.href==="/schema-browser?table=Civilizations&tab=columns"));
	assert.equal(modDoctorLinks(scan.analysis)[0].href,"/schema-browser?table=Civilizations&tab=columns");
	assert.match(findingText(row,refs),/Trade\.sql \(line 2\)/);
	const missing=scan.findings.find(f=>f.category==="Missing file");
	assert(missing.tools.some(t=>t.section==="files"));
	assert(missing.tools.some(t=>t.href.startsWith("/dds-converter?workflow=")));
	assert.deepEqual(sourceRefs(missing,scan.records).map(r=>r.line),[6]);
});

test("the sample comparison tracks all states across renamed version folders",async ()=>{
	const current=await example(), before=await example(true);
	const compare=comparisonFor(before,current);
	assert.equal(compare.rows.filter(r=>r.change==="New").length,2);
	assert.equal(compare.rows.filter(r=>r.change==="Resolved").length,2);
	assert.equal(compare.unchanged,3);
	const reverse=comparisonFor(current,before);
	assert.deepEqual(compare.resolved,reverse.added);
	assert.match(summaryText(current,compare.rows,compare),/2 new, 3 still present, 2 resolved/);
	assert.match(fullReport(current.analysis,compare,before,current.projectName,[],5),/Compared against: Highland Routes \(v 1\)/);
});

test("severity, type, search and review state combine without hiding unreviewed rows",async ()=>{
	const {findings}=await example();
	const filters={type:"Lua",group:"Warning",query:"Routes.LUA",reviewed:new Set(),hideReviewed:true};
	const matches=matchingRows(findings,filters);
	assert.equal(matches.length,1);
	filters.reviewed.add(matches[0].id);
	assert.equal(matchingRows(findings,filters).length,0);
	assert.equal(matchingRows(findings,{...filters,hideReviewed:false}).length,1);
	assert.equal(matchingRows(findings,{...filters,type:"Text",group:"Note",query:"txt_key_courier"}).length,1);
});

test("a partial log or skipped source file cannot resolve a finding",()=>{
	const before=snapshot([{path:"Database.log",text:"no such table: Units"},{path:"Rules.sql",text:"DELETE FROM Units;"}]);
	const after=snapshot([{path:"Database.log",text:"complete tail only",partialLog:true},{path:"Rules.sql",size:2212345}]);
	const comparison=comparisonFor(before,after);
	assert.equal(comparison.comparable,false);
	assert.deepEqual(comparison.resolved,[]);
	assert.equal(comparison.rows.length,0);
	assert.match(comparison.notes.join(" "),/database\.log/);
	assert.match(comparison.notes.join(" "),/skipped/);
});

test("column suggestions use the named table, never a column from an unrelated statement",()=>{
	const records=[{path:"Database.log",text:"no such column: Units.Descripton\nno such table: MyCustomModule"},{path:"Data.sql",text:"INSERT INTO Buildings(Descripton) VALUES ('A');"}];
	const [column,unknown]=snapshot(records).findings;
	assert.equal(column.table,"Units");
	assert.equal(suggestionFor(column).value,"Description");
	assert.equal(sourceRefs(column,records).length,1);
	assert.equal(suggestionFor(unknown),null);
});

test("Lua method and XML block locations point at their own lines",()=>{
	const records=[{path:"Lua.log",text:"Runtime Error: Foo.lua:2: attempt to call method 'GetFaith' (a nil value)"},
		{path:"Foo.lua",text:"local function check(city)\nprint(city:GetFaith())\nend"},
		{path:"Data.xml",text:'<GameData>\n<Buildings>\n<Update><Set Cost="0"/></Update>\n</Buildings>\n</GameData>'}];
	const [lua,xml]=snapshot(records).findings;
	assert.equal(sourceRefs(lua,records)[1].line,2);
	assert.equal(lua.tools[0].href,"/lua-api-explorer?dataset=methods&mode=names&q=GetFaith");
	assert.equal(xml.line,3);
	assert.match(xml.advice.join(" "),/<Where>/);
});

test("evidence tokens preserve literal code and delimiters, including text inside a string",()=>{
	for (const [lang,value] of [["XML",'<Row Name="Example"><Example/></Row>'],["SQL","SELECT 'Example' FROM Example; -- Example"],["Lua",'print("Example") -- Example']]) {
		const parts=tokens(value,lang,"Example");
		assert.equal(parts.map(p=>p.text).join(""),value);
		assert.equal(parts.filter(p=>p.kind==="match").length,value.split("Example").length-1);
	}
});

test("Workshop and direct package scans can select the same manifest issue",()=>{
	const records=[{path:"Mod/Mod.modinfo",text:"<Mod/>"}];
	const {issue}=inspectManifest(records);
	const analysis=analyzeModDoctorRecords(records);
	addManifestIssue(analysis,issue);
	const [row]=buildFindings(analysis);
	assert.equal(row.level,"Error");
	assert.match(row.title,/package root/);
	assert.equal(row.tools[0].section,"source");
	assert.equal(row.id,buildFindings(structuredClone(analysis))[0].id);
});

const baseURL=process.env.PUBLISHING_BASE_URL;
test("Mod Doctor keeps scans through navigation, cancellation and a failed archive read", {skip:!baseURL}, async t=>{
	const require=createRequire(import.meta.url);
	const {chromium}=require(process.env.PUBLISHING_PLAYWRIGHT_PATH || "playwright");
	const browser=await chromium.launch();
	t.after(()=>browser.close());
	const page=await browser.newPage({baseURL,viewport:{width:375,height:810}});
	await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(baseURL).origin ? route.continue() : route.abort());
	const root=page.locator(".mod-doctor-page");
	const button=name=>root.getByRole("button",{name,exact:true});
	await page.goto("/mod-doctor?section=folder");
	await button("Try sample scan").click();
	await button("Copy suggestion").waitFor();
	await button("Show suggested correction").click();
	assert.match(await root.locator(".fix code").innerText(),/INSERT INTO Civilizations/);
	await button("Mark reviewed").click();
	await button("Check load order").click();
	await page.locator('[data-section="actions"]').waitFor();
	await page.goBack();
	await button("Reviewed").waitFor();
	await button("Compare").click();
	await button("Resolved 2").click();
	assert.equal(await root.locator(".finding").count(),2);
	assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
	await button("Scan").click();
	await button("Clear current scan").click();

	// Build a local archive in memory and verify a real 7z round trip.
	const {default: SevenZip}=await import("../src/lib/vendor/7zip/7zr.mjs");
	const zip=await SevenZip({print:()=>{},printErr:()=>{},noInitialRun:true});
	zip.FS.writeFile("/Test.modinfo",'<Mod><Files><File>Art/Missing.dds</File></Files></Mod>');
	assert.equal(zip.callMain(["a","-t7z","/Test.civ5mod","/Test.modinfo"]),0);
	const input=root.locator('input[aria-label="Current package"]');
	const select=buffer=>input.setInputFiles({name:"Test.civ5mod",mimeType:"application/octet-stream",buffer});
	await select(Buffer.from(zip.FS.readFile("/Test.civ5mod")));
	const details=root.locator(".diagnosis h2");
	await details.waitFor();
	assert.match(await details.innerText(),/Missing\.dds/);
	await select(Buffer.from("unreadable"));
	await root.getByRole("alert").waitFor();
	assert.match(await root.getByRole("alert").innerText(),/Previous results have been kept/);
	await button("Dismiss").click();
	await button("Scan details").click();

	// A cancelled selection can still resolve later in the browser.
	await page.evaluate(()=>{window.showOpenFilePicker=()=>new Promise(resolve=>{window.finishPicker=resolve;});});
	await button("Add logs").click();
	await button("Cancel scan").click();
	await page.evaluate(()=>window.finishPicker([{getFile:async()=>new File(["no such table: Example"],"Database.log")}]));
	await root.getByText("Scan cancelled").waitFor();
	assert.match(await details.innerText(),/Missing\.dds/);
});
