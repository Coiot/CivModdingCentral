import assert from "node:assert/strict";
import test from "node:test";
import presets from "../src/lib/ui-preview/civilizationPresetData.js";
import {
  buildPalettes, colorValues, contrastRatio, filterCivilizations, improveContrast,
  minimumContrast, paletteGroups, paletteKey, readPalettes,
} from "../src/lib/utils/civIconPalettes.js";

const base = {primary:"#1f4f99", symbol:"#f4de9a"};
const original = {primaryColor:"#1c5060", iconColor:"#fbe756"};

test("color formats and one-click contrast corrections use the same ratio as screen previews", () => {
  assert.deepEqual(colorValues("#00FF00"), {rgb:[0,255,0], h:120, s:100, l:50});
  assert.deepEqual(improveContrast(base.primary, base.symbol), base);
  for (const color of ["#000000", "#ffffff", "#777777", "#12576f"]) {
    for (const lockPrimary of [true, false]) {
      const result = improveContrast(color, color, {lockPrimary, lockSymbol:!lockPrimary});
      assert.equal(lockPrimary ? result.primary : result.symbol, color);
      assert.ok(contrastRatio(result.primary, result.symbol) >= minimumContrast);
    }
    assert.deepEqual(improveContrast(color, color, {lockPrimary:true, lockSymbol:true}), {primary:color, symbol:color});
  }
});

test("recommended palettes preserve the original pair and respect independent locks", () => {
  const [first] = buildPalettes("Recommended", base, original);
  assert.deepEqual(first, {label:"Original", primary:original.primaryColor, symbol:original.iconColor});
  for (const group of ["Recommended", "Similar colors", "Complementary", "Randomized"]) {
    const results = buildPalettes(group, base, original, {lockPrimary:true});
    assert.ok(results.length > 1);
    assert.equal(new Set(results.map(paletteKey)).size, results.length);
    assert.ok(results.every(p => p.primary === base.primary));
    const locked = buildPalettes(group, base, original, {lockSymbol:true});
    assert.ok(locked.every(p => p.symbol === base.symbol));
  }
});

test("Recommended offers twelve distinct pairs including adaptive light and dark choices", () => {
  assert.ok(!paletteGroups.includes("High contrast"));
  const accents = new Set();
  for (const original of Object.values(presets)) {
    const base = {primary:original.primaryColor, symbol:original.iconColor};
    const items = buildPalettes("Recommended", base, original);
    assert.equal(items.length, 12, original.civName);
    assert.equal(new Set(items.map(paletteKey)).size, 12);
    for (const item of items.slice(2)) assert.ok(contrastRatio(item.primary, item.symbol) >= minimumContrast);
    for (const label of ["Light field", "Dark field"]) {
      const pair = items.find(item => item.label === label);
      assert.ok(contrastRatio(pair.primary, pair.symbol) >= 4.5);
      accents.add(paletteKey(pair));
    }
  }
  assert.ok(accents.size > 60);
});

test("random palettes remain stable until rerolled and can lock hue and saturation", () => {
  const draw = seed => buildPalettes("Randomized", base, original, {seed, count:4, lockHue:true, lockSaturation:true});
  const first = draw(7);
  assert.equal(first.length, 4);
  assert.deepEqual(first, draw(7));
  assert.notDeepEqual(first, draw(8));
  for (const entry of first) {
    for (const role of ["primary", "symbol"]) {
      const {h,s} = colorValues(entry[role]), source = colorValues(base[role]);
      assert.ok(Math.abs(h - source.h) < 2);
      assert.ok(Math.abs(s - source.s) < 2);
    }
  }
});

test("civilization presets are searchable by civilization or leader, with the correct symbol and background", () => {
  assert.equal(filterCivilizations(presets, "").length, 43);
  const matches = filterCivilizations(presets, "morocco");
  assert.deepEqual(matches, [{label:"Morocco", primary:"#910200", symbol:"#28b350"}]);
  assert.deepEqual(matches, filterCivilizations(presets, "Ahmad al-Mansur"));
});

test("saved palette data rejects bad rows and deduplicates color pairs", () => {
  const valid = {label:"Custom", ...base};
  const copy = {label:"Other", primary:base.primary.toUpperCase(), symbol:base.symbol};
  assert.deepEqual(readPalettes([null, {}, valid, copy, {...valid, symbol:"blue"}, {...valid, label:" "}]), [valid]);
  assert.deepEqual(readPalettes(null), []);
});
