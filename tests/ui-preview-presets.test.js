import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { indexGalleryEntry } from "../src/lib/data/gameArtGallery.js";
import { loadCivilizationPresets } from "../src/lib/ui-preview/civilizationPresets.js";
import { loadGalleryArtwork, matchingArtwork } from "../src/lib/ui-preview/galleryArtwork.js";
import { FIELDS } from "../src/lib/ui-preview/metadata.js";

const origin = "https://cmc.example";
const presets = await loadCivilizationPresets(origin);
const gallery = JSON.parse(await readFile(new URL("../static/gallery-assets/manifest.json", import.meta.url)));
const entries = gallery.map(indexGalleryEntry);

test("every playable civilization has its own identity, leader speech and stock artwork", () => {
  const scenes = entries.filter(e => e.category === "Leader scenes");
  assert.equal(presets.length, 43);
  assert.deepEqual(presets.map(p => p.name), scenes.map(e => e.civilization).sort());
  for (const key of ["leaderName", "cityName", "abilityName", "abilityText", "entryText", "leaderEntryText", "dawnText", "diplomacyText"]) {
    assert.equal(new Set(presets.map(p => p.data[key])).size, 43, key);
  }
  for (const { id, name, data } of presets) {
    assert.match(data.iconColor, /^#[a-f0-9]{6}$/);
    assert.match(data.primaryColor, /^#[a-f0-9]{6}$/);
    assert.ok(data.strength > 0, name);
    assert.equal(data.leaderArtUrl, origin + scenes.find(e => e.civilization === name).url);
    for (const key of ["iconUrl", "alphaIconUrl", "dawnArtUrl", "mapArtUrl"]) {
      assert.ok(entries.some(e => e.gameType === id && origin + e.url === data[key]), name + " " + key);
    }
  }
});

test("preset text respects expansion changes and distinct kinds of unique bonuses", () => {
  const sample = name => presets.find(p => p.name === name).data;
  assert.equal(sample("Ethiopia").primaryColor, "#02280f");
  assert.equal(sample("Ethiopia").iconColor, "#ff2e2e");
  assert.equal(sample("Ethiopia").buildingName, "Stele");
  assert.equal(sample("Ethiopia").secondUniqueCost, 40);
  assert.equal(sample("Ethiopia").secondUniqueType, "building");
  assert.deepEqual(sample("Ethiopia").technologyPrerequisites.map(t => t.name), ["Economics", "Metallurgy"]);
  assert.equal(sample("Ethiopia").technologySuccessors[0].name, "Steam Power");
  assert.equal(sample("France").abilityName, "City of Light");
  assert.match(sample("Spain").dawnText, /León/);
  assert.match(sample("Arabia").abilityText, /\[ICON_RES_OIL\]/);
  assert.equal(sample("Brazil").buildingName, "Brazilwood Camp");
  assert.equal(sample("Brazil").improvementName, "Brazilwood Camp");
  assert.equal(sample("Brazil").secondUniqueType, "improvement");
  assert.equal(sample("Brazil").productionBuildingName, "Monument");
  assert.equal(sample("Rome").buildingName, "Legion");
  assert.equal(sample("Rome").secondUniqueType, "unit");
  assert.equal(sample("Venice").unitName, "Great Galleass");
  assert.equal(sample("Venice").civilianName, "Merchant of Venice");
  assert.equal(sample("Mongolia").civilianMovement, "5/5");
});

test("technology neighbors and city production fallbacks point to gallery art", () => {
  const techs = matchingArtwork(entries, "technologyArtUrl");
  const buildings = entries.filter(e => e.group === "Buildings");
  for (const { data } of presets) {
    for (const neighbors of [data.technologyPrerequisites, data.technologySuccessors]) {
      assert.ok(neighbors.length <= 2);
      for (const { name, url } of neighbors) {
        assert.ok(techs.some(e => e.url === url && e.name === name), name);
      }
    }
    if (!data.secondUniqueCost) {
      assert.ok(buildings.some(e => origin + e.url === data.productionBuildingArtUrl && e.name === data.productionBuildingName));
    }
  }
});

test("every artwork control has matching gallery choices, including each preset's images", () => {
  for (const { key } of Object.values(FIELDS).filter(f => f.type === "image")) {
    const choices = new Set(matchingArtwork(entries, key).map(e => origin + e.url));
    assert.ok(choices.size > 0 && choices.size < entries.length, key);
    for (const { name, data } of presets) {
      if (data[key]) assert.ok(choices.has(data[key]), name + " " + key);
    }
  }
  assert.equal(matchingArtwork(entries, "policyArtUrl", "aristocracy")[0].variant, "Standard");
  assert.equal(matchingArtwork(entries, "adoptedPolicyArtUrl", "aristocracy")[0].variant, "Adopted");
  assert.equal(matchingArtwork(entries, "leaderPortraitUrl", "ethiopia selassie")[0].name, "Haile Selassie");
  assert.equal(matchingArtwork(entries, "unitFlagUrl", "Keshik", true).length, 0);
  assert.equal(matchingArtwork(entries, "unitFlagUrl", "worker", true)[0].name, "Worker");
  assert.equal(matchingArtwork(entries, "unitArtUrl", "Airship")[0].category, "Icons");
  assert.equal(matchingArtwork(entries, "unitFlagUrl", "Airship")[0].category, "Alpha masks");
});

test("gallery retries failures, shares successful requests and excludes remote image sources", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json([
    gallery[0], { ...gallery[0], url: "https://example.invalid/fake.png" },
    { ...gallery[0], thumbnail: "//other.example.invalid/fake.png" },
  ]));
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await assert.rejects(loadGalleryArtwork(), /unavailable/);
  const [first, second] = await Promise.all([loadGalleryArtwork(), loadGalleryArtwork()]);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(first.length, 1);
  assert.equal(first, second);
});
