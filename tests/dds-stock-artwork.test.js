import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { indexGalleryEntry } from "../src/lib/data/gameArtGallery.js";
import { indexStockArtwork, stockArtworkResults } from "../src/lib/utils/ddsStockArtwork.js";
import { gallerySettings, settingsFor, planExport } from "../src/lib/utils/ddsWorkflows.js";

const catalog = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
const index = indexStockArtwork(catalog.map(indexGalleryEntry));
const results = (search = "", category = "All types") => stockArtworkResults(index, category, search);

test("stock artwork shows one usable example per core civilization asset type", () => {
  const examples = results();
  assert.equal(examples.length, 12);
  assert.equal(new Set(examples.map(e => e.label)).size, 12);
  assert.deepEqual(examples.map(e => gallerySettings(e).workflow), [
    "icon_bundle", "civ_alpha_bundle", "icon_bundle", "screen", "screen", "screen",
    "icon_bundle", "unit_alpha_bundle", "icon_bundle", "icon_bundle", "sv", "sv",
  ]);
  for (const group of index) {
    for (const entry of group.examples) {
      assert.notEqual(entry.origin, "Scenario");
      assert.ok(gallerySettings(entry), entry.id);
    }
  }
  assert.deepEqual(results(""), examples);
  assert.deepEqual(results("A Bar at the Folies"), []);
  assert.deepEqual(results("Nine-slice panels"), []);
});

test("stock search swaps examples within types and keeps the correct converter dimensions", () => {
  assert.deepEqual(results("Samurai").map(e => e.label), ["Unit portrait", "Unit flag", "Unit strategic view"]);
  assert.equal(results("Samurai", "Alpha masks")[0].name, "Samurai");
  assert.equal(results("1600 × 900")[0].label, "Leader scene");
  assert.equal(results("Archer", "Icons")[0].name, "Archer");
  const map = results("Sweden map", "Screens")[0];
  const choice = gallerySettings(map);
  assert.equal(map.height, 410);
  const settings = settingsFor(choice.workflow, choice);
  const plan = planExport({name: "Test", info: map, settings}, "native");
  assert.equal(plan.expected.height, 412);
  assert.equal(plan.expected.width, 360);
});
