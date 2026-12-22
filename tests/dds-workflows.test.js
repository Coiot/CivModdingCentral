import assert from "node:assert/strict";
import test from "node:test";
import { PNG } from "pngjs";
import { handler } from "../netlify/functions/convert-dds.mjs";
import { batchArchive, convertPng } from "../src/lib/utils/ddsConversion.js";
import { settingsFor, planExport, sourceName, suggestedSettings, gallerySettings, initialSettings } from "../src/lib/utils/ddsWorkflows.js";
import { buildDdsSql } from "../src/lib/utils/ddsSql.js";

const plan = (workflow, width, height, saved = {}, encoder = "native") =>
  planExport({ settings:settingsFor(workflow,saved), name:"Test_Civ", info:{width,height} }, encoder);

test("the converter recommends exact screen sizes and rectangular sheet grids without guessing ambiguous roles", () => {
  const settings = settingsFor("icon_bundle");
  const choices = (width, height) => suggestedSettings({width,height},settings);
  assert.equal(choices(1600,900)[0].preset,"diplo-wide");
  assert.equal(choices(972,568)[0].preset,"wonder-splash");
  assert.equal(choices(1600,901).length,0);
  const grid = choices(1024,512)[0];
  assert.deepEqual([grid.cols,grid.rows],[4,2]);
  const options = choices(256,256);
  assert.ok(options.some(c => c.workflow === "icon_sheet"));
  assert.ok(options.some(c => c.workflow === "civ_alpha_bundle"));
  assert.deepEqual(options.filter(c => c.workflow === "sv").map(c => c.preset), ["improvement-sv","resource-sv"]);
  const flags = choices(64,32).find(c => c.workflow === "unit_alpha_bundle");
  assert.deepEqual([flags.cols,flags.rows],[2,1]);
  assert.equal(plan("screen",1920,1080).mismatch,true);
  assert.equal(plan("screen",1600,900).mismatch,false);
});

test("the stock asset type takes precedence over coincidental dimensions", () => {
  assert.equal(gallerySettings({category:"Alpha masks", group:"Civilization emblems", width:128, height:128}).workflow,"civ_alpha_bundle");
  assert.equal(gallerySettings({category:"Leader scenes", width:1896,height:1068}).preset,"diplo-wide");
  assert.equal(gallerySettings({category:"Interface", group:"Strategic map · Resources", width:256,height:256}).preset,"resource-sv");
  const small = gallerySettings({category:"Icons",group:"Leaders",width:64,height:64});
  assert.equal(plan(small.workflow,64,64,small).expected.width,256);
});

test("workflow defaults and saved grids survive preset changes and invalid legacy values", () => {
  assert.deepEqual(initialSettings({workflow:"icon_bundle", atlasRows:3, atlasCols:4, atlasSelectedSizes:[45,64]}),
    settingsFor("icon_bundle", {rows:3,cols:4,sizes:[45,64]}));
  const saved = settingsFor("terrain",{compression:"DXT5"});
  assert.deepEqual(initialSettings({workflow:"terrain",byWorkflow:{terrain:saved}}),saved);
  assert.deepEqual(settingsFor("invalid"),settingsFor("icon_bundle"));
  assert.equal(settingsFor("icon_sheet",{cols:5,rows:5}).rows,1);
  assert.equal(plan("icon_sheet",256,256,{preset:"leaders"}).files.length,3);
  assert.equal(plan("icon_bundle",512,512,{sizes:[]}).issues.length,1);
  assert.equal(plan("civ_alpha_bundle",256,256,{sizes:[64]}).issues.length,1);
  assert.ok(plan("icon_bundle",512,512,{cols:64,rows:64}).issues.length);
});

test("the output summary matches compression, padded dimensions, markup, and native availability", () => {
  assert.equal(sourceName("Morocco.png"),"Morocco");
  assert.equal(sourceName("Morocco_IconAtlas_32.png"),"Morocco");
  const native = plan("icon_bundle",512,512,{sizes:[45]});
  assert.equal(native.format,"RGBA8");
  assert.equal(native.files[0].width,90);
  assert.equal(native.filename,"Test_Civ_IconAtlas_45.dds");
  assert.equal(native.sqlRows[0].atlas,"TEST_CIV_ICON_ATLAS");
  const js = plan("icon_bundle",512,512,{sizes:[45]},"fallback");
  assert.equal(js.format,"DXT3");
  assert.equal(js.files[0].width,92);
  assert.equal(js.padded,true);
  assert.ok(!js.serviceIssue);
  assert.ok(plan("screen",1600,900,{},"fallback").serviceIssue);
  const sv = plan("sv",128,128);
  assert.ok(sv.mipmaps);
  assert.equal(sv.mipLevels,8);
  assert.equal(plan("sv",256,256,{preset:"resource-sv"}).mipLevels,9);
  assert.equal(sv.filename,"Test_Civ_UnitSV_128.dds");
  assert.equal(plan("screen",1600,900).filename,"Test_Civ.dds");
  assert.equal(plan("terrain",9,11,{compression:"DXT5"}).filename,"Test_Civ.dds");
});

test("unit flags keep the export name by default and can opt in to atlas filenames", () => {
  const workflow = "unit_alpha_bundle";
  const single = plan(workflow,32,32);
  assert.equal(single.filename,"Test_Civ.dds");
  const pair = plan(workflow,64,32,{cols:2});
  assert.equal(pair.filename,"Test_Civ.dds");
  assert.deepEqual(pair.sqlRows,[{atlas:single.atlasName, iconSize:32, filename:pair.filename, iconsPerRow:2, iconsPerColumn:1}]);
  const saved = initialSettings({byWorkflow:{[workflow]:{atlasNaming:true, cols:4, rows:2}}}, "?workflow="+workflow);
  const name = sourceName("Unitflag_Waga_AlphaAtlas_32.PNG",workflow);
  assert.equal(name,"Unitflag_Waga_AlphaAtlas_32");
  const atlas = planExport({settings:saved, name, info:{width:128,height:64}},"native");
  assert.equal(atlas.filename,"Unitflag_Waga_AlphaAtlas_32.dds");
  assert.deepEqual(atlas.issues,[]);
  assert.equal(plan(workflow,32,32,{atlasNaming:true}).filename,"Test_Civ_AlphaAtlas_32.dds");
});

async function convert(name,workflow,size) {
  const settings = settingsFor(workflow,{sizes:[24,32]});
  const file = new Blob([PNG.sync.write(new PNG({width:size,height:size}))]);
  const job = {name,settings,file,info:{width:size,height:size}};
  const output = planExport(job,"fallback");
  assert.deepEqual(output.issues,[]);
  const result = await convertPng(job,output);
  assert.equal(result.name,output.filename);
  return result;
}

test("a mixed batch flattens the service's actual bundles and includes the matching combined SQL", async ({mock}) => {
  mock.method(globalThis,"fetch",async (_url,{body:form}) => {
    const body = new Response(form);
    const response = await handler({httpMethod:"POST", headers:Object.fromEntries(body.headers), isBase64Encoded:true,
      body:Buffer.from(await body.arrayBuffer()).toString("base64")});
    assert.equal(response.statusCode,200);
    return new Response(Buffer.from(response.body,"base64"),{headers:response.headers});
  });
  const pair = [await convert("Flag","unit_alpha_bundle",32),await convert("Civ","civ_alpha_bundle",256)];
  assert.equal(pair[0].name,"Flag.dds");
  const sql = buildDdsSql(pair.flatMap(result => result.rows));
  const archive = Buffer.from(await (await batchArchive(pair,sql)).arrayBuffer());
  const entries = new Map();
  for (let cursor = 0; archive.readUInt32LE(cursor) === 0x04034b50;) {
    const offset = cursor+30+archive.readUInt16LE(cursor+26);
    const end = offset+archive.readUInt32LE(cursor+18);
    entries.set(archive.toString("utf8",cursor+30,offset),archive.subarray(offset,end));
    cursor = end;
  }
  assert.equal(entries.size,4);
  assert.equal(entries.get("IconTextureAtlases.sql").toString(),sql);
  for (const {filename,iconSize} of pair.flatMap(result => result.rows)) {
    assert.equal(entries.get(filename).toString("ascii",0,4),"DDS ");
    assert.equal(entries.get(filename).readUInt32LE(16),iconSize);
    assert.ok(sql.includes(filename));
  }
  await assert.rejects(batchArchive([pair[0],pair[0]],sql), /duplicate/);
});
