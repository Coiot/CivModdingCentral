import assert from "node:assert/strict";
import test from "node:test";
import { readLegacyProject } from "../src/lib/utils/civIconProjects.js";

const png = "data:image/png;base64,iVBORw0KGgo=";
const source = { sourceName: "Bhutan.Emblem.PNG", sourceDataUrl: png };
const settings = { version: 2, primaryColor: "#112233", iconScale: 0.4373, iconOffsetX: -1.5 };
const legacy = values => readLegacyProject({
  getItem: key => values[key] ?? null,
});

test("Icon Maker restores the v2 PNG and exact transform together", () => {
  const project = legacy({
    "cmc:civ-icon-maker:settings:v2": JSON.stringify(settings),
    "cmc:civ-icon-maker:source:v2": JSON.stringify({ version: 2, ...source }),
  });
  assert.ok(project.id);
  assert.equal(project.name, "Bhutan.Emblem");
  assert.equal(project.sourceName, source.sourceName);
  assert.equal(project.sourceDataUrl, png);
  assert.deepEqual(project.settings, settings);
});

test("old embedded PNGs migrate separately from the thumbnail listing", () => {
  const project = legacy({
    "cmc:civ-icon-maker:v1": JSON.stringify({ ...source, iconColor: "#fce203" }),
  });
  assert.deepEqual(project.settings, { iconColor: "#fce203" });
  assert.equal(project.sourceDataUrl, png);
});

test("an interrupted old save preserves the readable parts of the draft", () => {
  const onlySettings = legacy({ "cmc:civ-icon-maker:settings:v2": JSON.stringify(settings) });
  assert.deepEqual(onlySettings.settings, settings);
  assert.ok(onlySettings.id);
  assert.equal(onlySettings.sourceDataUrl, "");
  const onlySource = legacy({
    "cmc:civ-icon-maker:settings:v2": "{",
    "cmc:civ-icon-maker:source:v2": JSON.stringify(source),
  });
  assert.equal(onlySource.sourceDataUrl, png);
  assert.equal(legacy({}), null);
});
