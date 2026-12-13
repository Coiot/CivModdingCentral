import assert from "node:assert/strict";
import test from "node:test";
import { buildScreen, DEFAULT_DATA, FIELDS, SCREEN_DEFINITIONS } from "../src/lib/ui-preview/index.js";
import { STOCK_TEXT_MANIFEST } from "../src/lib/ui-preview/text-metrics.js";
import { acquirePreviewAssets } from "../src/lib/ui-preview/shared-assets.js";
import { contrastRatio, recommendedSize, validateArtwork, validateImage, validateScene } from "../src/lib/ui-preview/validation.js";

function check(screen, data, assets) {
  const { fields } = SCREEN_DEFINITIONS.find(s => s.id === screen);
  const scene = buildScreen({ screen, width: 1280, height: 720, data });
  return validateScene(scene, { ...DEFAULT_DATA, ...data }, fields, assets).map(issue => issue.code);
}

test("unmodified screens fit at the smallest stock desktop resolution", () => {
  for (const screen of SCREEN_DEFINITIONS) assert.deepEqual(check(screen.id, {}), [], screen.id);
});

test("checks use the game's truncation and wrapping rules", () => {
  assert.deepEqual(check("select-civilization", { leaderName: "Long name ".repeat(15) }), ["truncation"]);
  assert.ok(check("select-civilization", { abilityText: "Long description ".repeat(20) }).includes("overflow"));
  assert.ok(check("combat-unit", { unitName: "Long unit ".repeat(15) }).includes("truncation"));
  assert.ok(check("dawn-of-man", { dawnText: "Many lines.[NEWLINE]".repeat(50) }).includes("panel"));
  assert.ok(check("diplomacy", { diplomacyText: "Many lines.[NEWLINE]".repeat(60) }).includes("bounds"));
});

test("a small custom viewport gives one actionable bounds warning", () => {
  const scene = buildScreen({ screen: "game-setup", width: 640, height: 360 });
  const issues = validateScene(scene);
  assert.deepEqual(issues.map(i => i.code), ["bounds"]);
  assert.match(issues[0].message, /larger resolution/);
});

test("markup, icon and missing glyph warnings match the bitmap renderer", () => {
  const assets = { manifest: { ...STOCK_TEXT_MANIFEST, colors: { COLOR_RED: [1, 0, 0, 1] } } };
  const codes = abilityText => check("select-civilization", { abilityText }, assets);
  assert.deepEqual(codes("[[literal] [ICON_GOLD] [COLOR_RED]Red[ENDCOLOR]\n[COLOR:0:0:0:255]Black[/COLOR]"), []);
  for (const content of ["[NEWL", "[NEWLINES]", "[ENDCOLOR]", "[COLOR_RED]", "[COLOR_BAD]test[ENDCOLOR]"]) {
    assert.deepEqual(codes(content), ["markup"], content);
  }
  assert.deepEqual(codes("[ICON_NONSENSE]"), ["icon"]);
  assert.deepEqual(codes("Unknown 🪐"), ["glyph"]);
});

test("contrast is measured only for relevant foreground and background colors", () => {
  assert.equal(contrastRatio("#fff", "#000000"), 21);
  const data = { primaryColor: "#ffffff", iconColor: "#fefefe" };
  assert.deepEqual(check("city-banner", data), ["contrast"]);
  assert.deepEqual(check("game-setup", data), ["contrast"]);
  assert.deepEqual(check("technology-tree", data), []);
});

test("art suggestions cover every field and checks use the actual slot and its fit", () => {
  for (const field of Object.values(FIELDS).filter(f => f.type === "image")) {
    assert.ok(recommendedSize(field.key)?.every(n => n > 0), field.key);
  }
  const codes = (field, stats, slot) => validateImage(field, stats, slot).map(i => i.code);
  assert.deepEqual(codes(FIELDS.unitFlagUrl, { width: 16, height: 16, opaque: true }), ["alpha", "size"]);
  assert.deepEqual(codes(FIELDS.iconUrl, { width: 64, height: 64 }, { width: 32, height: 32 }), []);
  assert.deepEqual(codes(FIELDS.unitArtUrl, { width: 256, height: 512 }), ["aspect"]);
  assert.deepEqual(codes(FIELDS.leaderArtUrl, { width: 1500, height: 1500 }, { width: 1366, height: 768, fit: "cover" }), ["dimensions"]);
  assert.deepEqual(codes(FIELDS.iconUrl, { width: 80, height: 80, invisible: true }), ["invisible"]);
});

test("every active art slot identifies its field even if multiple fields use the same URL", () => {
  const data = Object.fromEntries(Object.values(FIELDS).filter(f => f.type === "image").map(f => [f.key, "blob:shared"]));
  const seen = new Set();
  for (const screen of SCREEN_DEFINITIONS) {
    const states = screen.states.flatMap(s => s.options.map(o => ({ [s.key]: o.value })));
    for (const state of [{}, ...states]) {
      const scene = buildScreen({ screen: screen.id, state, data });
      for (const cmd of scene.commands.filter(c => c.url === "blob:shared")) {
        assert.ok(cmd.imageField in data, cmd.id);
        seen.add(cmd.imageField);
      }
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(data)));
});

test("hidden art slots do not trigger downloads and failed images are identified by field", async () => {
  const data = { alphaIconUrl: "data:image/png;base64,AAAA", buildingArtUrl: "blob:opaque" };
  const calls = [];
  const assets = { loadDynamic: async url => { calls.push(url); throw new Error("bad image"); } };
  const scene = buildScreen({ screen: "city-banner", data, state: { ownership: "foreign" } });
  const issues = await validateArtwork(scene, data, [FIELDS.alphaIconUrl, FIELDS.buildingArtUrl], assets);
  assert.deepEqual(calls, [data.alphaIconUrl]);
  assert.deepEqual(issues.map(i => [i.label, i.code]), [[FIELDS.alphaIconUrl.label, "load"]]);
});

test("multiple preview canvases share one asset load and release after the final owner", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({}) }));
  const a = acquirePreviewAssets(), b = acquirePreviewAssets();
  const assets = await a.loaded;
  assert.equal(assets, await b.loaded);
  assert.equal(fetch.mock.callCount(), 1);
  a.release();
  assert.equal(assets.disposed, false);
  b.release();
  assert.equal(assets.disposed, true);
  const next = acquirePreviewAssets();
  assert.notEqual(await next.loaded, assets);
  next.release();
});

test("one failed preview can retry while another holds the original assets", async t => {
  let failed = true;
  t.mock.method(globalThis, "fetch", async () => ({ ok: !failed, status: 500, json: async () => ({}) }));
  const a = acquirePreviewAssets();
  const assets = await a.loaded;
  assert.equal(assets.errors[0].code, "manifest-load");
  failed = false;
  const retry = acquirePreviewAssets(true);
  assert.deepEqual((await retry.loaded).errors, []);
  assert.equal(assets.disposed, false);
  a.release();
  retry.release();
});

test("diplomacy validates the source DDS size independently of the preview viewport", () => {
  for (const [width, height] of [[1280, 720], [1920, 1080], [3440, 1440], [1024, 1024]]) {
    const slot = { width, height, fit: "cover" };
    assert.deepEqual(validateImage(FIELDS.leaderArtUrl, { width: 1600, height: 900 }, slot), []);
    const issues = validateImage(FIELDS.leaderArtUrl, { width, height }, slot);
    assert.deepEqual(issues.map(x => x.code), ["dimensions"]);
    assert.match(issues[0].message, /1600 × 900/);
  }
});
