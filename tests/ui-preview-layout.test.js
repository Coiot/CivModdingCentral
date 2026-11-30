import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildScreen, DEFAULT_DATA, FIELDS, SCREEN_DEFINITIONS } from "../src/lib/ui-preview/index.js";
import { createLayout, GRID_STYLES, measureStockText } from "../src/lib/ui-preview/layout.js";
import { STOCK_TEXT_MANIFEST } from "../src/lib/ui-preview/text-metrics.js";
import { findEntry, layoutBitmapText } from "../src/lib/ui-preview-renderer/text.js";

const scene = (screen, data = {}, state = {}, assets) => buildScreen({ screen, width: 1920, height: 1080, data, state }, assets);
const get = (result, id) => result.commands.find(command => command.id === id);

test("every screen has complete editor metadata and a stable object contract", () => {
  assert.equal(SCREEN_DEFINITIONS.length, 7);
  for (const definition of SCREEN_DEFINITIONS) {
    const result = scene(definition.id);
    assert.ok(Array.isArray(result.commands));
    assert.equal(result.label, definition.label);
    assert.equal(result.width, 1920);
    assert.equal(result.height, 1080);
    assert.ok(result.accessibleText.length);
    for (const field of definition.fields) {
      assert.ok(FIELDS[field.key]);
      assert.notEqual(definition.defaults[field.key], undefined);
    }
    const ids = result.commands.map(command => command.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test("every offered state produces a distinct primitive list", () => {
  for (const definition of SCREEN_DEFINITIONS) for (const state of definition.states) {
    const outputs = state.options.map(option => JSON.stringify(scene(definition.id, {}, { [state.key]: option.value }).commands));
    assert.equal(new Set(outputs).size, outputs.length, `${definition.id}: ${state.key}`);
  }
});

test("every state combination references textures present in the extracted manifest", () => {
  const manifest = JSON.parse(readFileSync(new URL("../static/ui-preview/manifest.json", import.meta.url), "utf8"));
  const missing = new Map();
  for (const definition of SCREEN_DEFINITIONS) {
    const variants = definition.states.reduce((states, field) => states.flatMap(state =>
      field.options.map(option => ({ ...state, [field.key]: option.value }))), [{}]);
    // Health colors and ranged rows are data-dependent, not state-menu options.
    for (const state of variants) for (const hp of [100, 67, 66, 33, 0]) {
      for (const command of scene(definition.id, { hp, rangedStrength: 20 }, state, { manifest }).commands) {
        const references = [!command.url && command.texture, !command.maskUrl && command.maskTexture].filter(Boolean);
        for (const texture of references) {
          if (!findEntry(manifest.textures, texture) && !missing.has(texture)) {
            missing.set(texture, `${definition.id}, ${command.id}, hp=${hp}, state=${JSON.stringify(state)}`);
          }
        }
      }
    }
  }
  assert.deepEqual([...missing], [], `Missing extracted textures:\n${[...missing].map(([texture, context]) => `${texture}: ${context}`).join("\n")}`);
});

test("all states and viewport sizes produce finite, nonnegative dimensions", () => {
  for (const definition of SCREEN_DEFINITIONS) for (const [width, height] of [[390, 844], [1024, 768], [1920, 1080], [2560, 1440]]) {
    for (const state of [{}, ...definition.states.flatMap(field => field.options.map(option => ({ [field.key]: option.value })))]) {
      for (const command of buildScreen({ screen: definition.id, width, height, state }).commands) {
        for (const key of ["x", "y", "width", "height"]) assert.ok(Number.isFinite(command[key]), `${command.id}.${key}`);
        assert.ok(command.width >= 0 && command.height >= 0, command.id);
      }
    }
  }
});

test("invalid numeric fields and viewport values never leak NaN or infinity", () => {
  for (const value of ["", "bad", undefined, null, NaN, Infinity, -Infinity, -200, 1000000]) {
    const data = Object.fromEntries(Object.values(FIELDS).filter(field => field.type === "number").map(field => [field.key, value]));
    for (const definition of SCREEN_DEFINITIONS) {
      const result = buildScreen({ screen: definition.id, width: value, height: value, data });
      for (const command of result.commands) for (const geometry of [command, command.clip, command.sourceRect].filter(Boolean)) {
        for (const key of ["x", "y", "width", "height"]) assert.ok(Number.isFinite(geometry[key]), `${definition.id}: ${command.id}.${key}`);
      }
    }
  }
});

test("stock Ethiopia defaults use source text, colors, combat strength and separate slots", () => {
  assert.equal(DEFAULT_DATA.primaryColor, "#02280f");
  assert.equal(DEFAULT_DATA.iconColor, "#ff2e2e");
  assert.match(DEFAULT_DATA.dawnText, /^Blessings be upon you/);
  assert.match(DEFAULT_DATA.diplomacyText, /^A thousand welcomes/);
  assert.equal(get(scene("combat-unit"), "UnitStatStrength").text, "34");
  assert.equal(get(scene("city-banner"), "CityStrength").text, "24");
  for (const key of ["iconUrl", "alphaIconUrl", "leaderPortraitUrl", "leaderArtUrl", "dawnArtUrl", "unitArtUrl", "buildingArtUrl", "unitFlagUrl", "mapArtUrl"]) assert.equal(DEFAULT_DATA[key], "");
});

test("raw markup survives layout and renderer owns all line breaking", () => {
  const text = "[COLOR_RED]One[ENDCOLOR][NEWLINE][ICON_CAPITAL] Two";
  const l = createLayout(100, 100);
  const label = l.label("test", text, 0, 0, 50, 18, { wrap: true, leadingOffset: -5 });
  assert.equal(label.text, text);
  const measured = layoutBitmapText(text, "TwCenMT18", { manifest: STOCK_TEXT_MANIFEST, wrapWidth: 50, leadingOffset: -5 });
  assert.equal(label.height, measured.height);
  assert.equal(measureStockText(text), layoutBitmapText(text, "TwCenMT18", { manifest: STOCK_TEXT_MANIFEST }).width);
});

test("loaded layout metrics determine speech geometry", () => {
  const assets = { layoutText: () => ({ height: 123 }), measureText: () => 80 };
  const result = scene("diplomacy", {}, {}, assets);
  assert.equal(get(result, "LeaderSpeech").height, 123);
  assert.equal(get(result, "LeaderSpeechFrame.0").y, 1080 - 40 - 167);
});

test("owned city banner uses measured width plus 60 and foreign plus 10", () => {
  const assets = { measureText: () => 100 };
  assert.equal(get(scene("city-banner", {}, { religion: "none" }, assets), "CityBannerBackground").width, 160);
  assert.equal(get(scene("city-banner", {}, { ownership: "foreign", religion: "none" }, assets), "CityBannerBackground").width, 110);
  assert.equal(get(scene("city-banner", {}, {}, assets), "CityName").text, "[ICON_CAPITAL]ADDIS ABABA");
});

test("city banner centers labels and draws individual stock state sprites", () => {
  const result = scene("city-banner", { population: 19, unitFlagUrl: "blob:combat" }, { interaction: "hover", garrison: "yes", rangedStrike: "yes" });
  const c = id => get(result, id);
  for (const id of ["CityPopulation", "CityName"]) {
    assert.equal(c(id).verticalAlign, "center");
    assert.equal(c(id).y + c(id).height / 2, 539);
  }
  assert.equal(c("GlowLeft").x + c("GlowLeft").width, c("CityBannerButtonGlow").x);
  assert.equal(c("GlowRight").y, c("CityBannerButtonBase").y);
  assert.equal(c("WorldFlag.Icon").url, "blob:combat");
  assert.equal(c("WorldFlag.Base").tint, DEFAULT_DATA.primaryColor);
  assert.deepEqual(c("CityRangeStrikeButton").sourceRect, { x: 0, y: 0, width: 64, height: 64 });
  assert.equal(c("ReligiousIcon").accessibleLabel, "Buddhism");
  assert.deepEqual(c("ReligiousIcon").sourceRect, { x: 0, y: 0, width: 32, height: 32 });
  const protestant = scene("city-banner", {}, { religion: "protestantism" });
  assert.deepEqual(get(protestant, "ReligiousIcon").sourceRect, { x: 96, y: 64, width: 32, height: 32 });
  assert.equal(get(protestant, "ReligiousIconShadow").x, get(protestant, "ReligiousIcon").x + 1);
});

test("city health is hidden at full health and uses stock threshold colors", () => {
  assert.equal(get(scene("city-banner"), "CityBannerHealthBar"), undefined);
  for (const [hp, color] of [[67, "#00ff00"], [66, "#ffff00"], [33, "#ff0000"]]) {
    const bar = get(scene("city-banner", { hp }), "CityBannerHealthBar");
    assert.equal(bar.color, color);
    assert.equal(bar.width, hp * .98);
  }
});

test("loading and ready differ by artwork, activation and 226px slide", () => {
  const loading = scene("dawn-of-man"), ready = scene("dawn-of-man", {}, { phase: "ready" });
  assert.ok(get(loading, "DawnImage"));
  assert.equal(get(ready, "DawnImage"), undefined);
  assert.equal(get(loading, "ActivateButton.label"), undefined);
  assert.ok(get(ready, "ActivateButton.label"));
  assert.equal(get(loading, "BlackGrid.0").x - get(ready, "BlackGrid.0").x, 226);
});

test("upload slots do not reuse unrelated art or atlas crops", () => {
  const data = Object.fromEntries(["iconUrl", "alphaIconUrl", "leaderPortraitUrl", "leaderArtUrl", "dawnArtUrl", "unitArtUrl", "buildingArtUrl", "unitFlagUrl", "mapArtUrl"].map(key => [key, `blob:${key}`]));
  const setup = scene("game-setup", data), dawn = scene("dawn-of-man", data), unit = scene("combat-unit", data);
  for (const [result, id, key] of [[setup, "Civilization.Portrait", "leaderPortraitUrl"], [setup, "Civilization.Bonus0", "unitArtUrl"], [setup, "Civilization.Bonus1", "buildingArtUrl"], [setup, "Civilization.Bonus2", "iconUrl"], [setup, "LargeMapImage", "mapArtUrl"], [dawn, "DawnImage", "dawnArtUrl"], [unit, "UnitIcon", "unitFlagUrl"]]) {
    assert.equal(get(result, id).url, data[key]);
    assert.equal(get(result, id).sourceRect, undefined);
  }
});

test("metadata exposes only screen-relevant names and art slots", () => {
  const keys = id => SCREEN_DEFINITIONS.find(screen => screen.id === id).fields.map(field => field.key);
  for (const id of ["select-civilization", "game-setup"]) {
    assert.ok(!keys(id).includes("unitName"));
    assert.ok(!keys(id).includes("buildingName"));
    assert.ok(!keys(id).includes("leaderArtUrl"));
    assert.ok(keys(id).includes("leaderPortraitUrl"));
  }
  assert.ok(!keys("city-banner").includes("productionName"));
  assert.ok(!keys("city-banner").includes("strength"));
  assert.ok(keys("city-banner").includes("cityStrength"));
  assert.ok(!keys("dawn-of-man").includes("leaderArtUrl"));
  assert.ok(!keys("dawn-of-man").includes("leaderPortraitUrl"));
  assert.ok(keys("dawn-of-man").includes("unitName"));
  assert.ok(keys("dawn-of-man").includes("buildingName"));
  assert.ok(keys("game-setup").includes("mapArtUrl"));
  for (const key of ["mapType", "mapSize", "difficulty", "gameSpeed"]) assert.ok(!keys("game-setup").includes(key));
  const civilian = SCREEN_DEFINITIONS.find(s => s.id === "civilian-unit");
  assert.deepEqual(civilian.states.find(s => s.key === "activity").options.map(o => o.value), ["ready", "out-of-moves"]);
  assert.ok(!scene("civilian-unit").commands.some(c => /^(Worker|Secondary|Action\.(farm|road|route))/.test(c.id)));
  assert.ok(keys("diplomacy").includes("alphaIconUrl"));
  assert.ok(!keys("diplomacy").includes("iconUrl"));
});

test("map upload overrides only the map source and does not inherit an atlas crop", () => {
  const stock = scene("game-setup"), custom = scene("game-setup", { mapArtUrl: "blob:map" });
  assert.equal(get(stock, "LargeMapImage").url, undefined);
  assert.equal(get(custom, "LargeMapImage").url, "blob:map");
  assert.equal(get(custom, "LargeMapImage").sourceRect, undefined);
  assert.deepEqual(custom.commands.filter(c => c.id !== "LargeMapImage"), stock.commands.filter(c => c.id !== "LargeMapImage"));
});

test("leader portraits, leader scenes and colored/alpha emblems are isolated", () => {
  const data = { leaderPortraitUrl: "blob:portrait", leaderArtUrl: "blob:scene", iconUrl: "blob:color", alphaIconUrl: "blob:alpha" };
  const setup = scene("game-setup", data), diplo = scene("diplomacy", data);
  assert.equal(get(setup, "Civilization.Portrait").url, "blob:portrait");
  assert.equal(get(setup, "Civilization.Bonus2").url, "blob:color");
  assert.equal(get(diplo, "LeaderScene").url, "blob:scene");
  assert.equal(get(diplo, "ThemSymbolShadow").url, "blob:alpha");
  assert.equal(get(diplo, "ThemSymbolShadow").tint, undefined);
  assert.equal(get(scene("game-setup", { leaderArtUrl: "blob:scene" }), "Civilization.Portrait").url, undefined);
  assert.equal(get(scene("diplomacy", { leaderPortraitUrl: "blob:portrait", iconUrl: "blob:color" }), "LeaderScene").url, undefined);
  assert.equal(get(scene("diplomacy", { iconUrl: "blob:color" }), "ThemSymbolShadow").url, undefined);
});

test("shared defaults preserve distinct stock city and combat strengths", () => {
  assert.equal(get(scene("combat-unit", { ...DEFAULT_DATA }), "UnitStatStrength").text, "34");
  assert.equal(get(scene("city-banner", { ...DEFAULT_DATA }), "CityStrength").text, "24");
  assert.equal(get(scene("city-banner", { strength: 50 }), "CityStrength").text, "24");
  assert.equal(get(scene("combat-unit", { cityStrength: 50 }), "UnitStatStrength").text, "34");
});

test("sample actions use sourced 8-column atlas indices and dim when out of moves", () => {
  const expected = { move: 9, sleep: 4, fortify: 1 };
  for (const [id, keys] of [["combat-unit", ["move", "sleep", "fortify"]], ["civilian-unit", ["move", "sleep"]]]) {
    for (const panelSize of ["normal", "small"]) {
      const ready = scene(id, {}, { panelSize, secondary: "open" });
      const disabled = scene(id, {}, { panelSize, secondary: "open", activity: "out-of-moves" });
      for (const key of keys) {
        const icon = get(ready, `Action.${key}.Icon`), dimmed = get(disabled, `Action.${key}.Icon`);
        assert.equal(icon.texture, "UnitActions.dds");
        assert.deepEqual(icon.sourceRect, { x: expected[key] % 8 * 64, y: Math.floor(expected[key] / 8) * 64, width: 64, height: 64 });
        assert.equal(icon.width, panelSize === "small" ? 45 : 64);
        assert.equal(icon.opacity, 1);
        assert.equal(dimmed.opacity, .4);
        assert.equal(dimmed.disabled, true);
      }
    }
  }
});

test("Dawn paragraphs are left-aligned while titles stay centered", () => {
  const result = scene("dawn-of-man");
  assert.equal(get(result, "Quote").align, "left");
  assert.equal(get(result, "BonusDescription").align, "left");
  assert.equal(get(result, "Leader").align, "center");
  assert.equal(get(result, "BonusTitle").align, "center");
  assert.equal(get(scene("game-setup"), "ScreenTitle").text, "SET UP GAME");
  assert.equal(get(scene("select-civilization"), "ScreenTitle").text, "SELECT CIVILIZATION");
});

test("diplomacy uses the manifest stock static fallback unless scene art is supplied", () => {
  const assets = { manifest: { defaults: { ethiopia: { leaderScene: { texture: "resolved-leader.dds" } } } } };
  assert.equal(get(scene("diplomacy", {}, {}, assets), "LeaderScene").texture, "resolved-leader.dds");
  assert.equal(get(scene("diplomacy"), "LeaderScene").texture, "Haile_Selassie.dds");
  assert.equal(get(scene("diplomacy"), "LeaderScene").url, undefined);
  assert.equal(get(scene("diplomacy", { leaderArtUrl: "blob:scene" }, {}, assets), "LeaderScene").url, "blob:scene");
});

test("resolved manifest atlas crop and exact stock float colors take precedence", () => {
  const assets = { manifest: { defaults: { ethiopia: { colors: { primary: [1,.1802,.1802,1], secondary: [.00664,.1563,.0586,1] }, leaderPortrait: { sizes: { 128: { texture: "resolved.dds", sourceRect: [1,2,128,128] } } } } } } };
  assert.equal(get(scene("game-setup", {}, {}, assets), "Civilization.Portrait").texture, "resolved.dds");
  assert.deepEqual(get(scene("city-banner", {}, {}, assets), "CityBannerBackground").tint, [.00664,.1563,.0586,1]);
});

test("BNW style inheritance uses expansion grid regions, not base 70px corners", () => {
  assert.deepEqual(GRID_STYLES.detail.parts[0], [0,0,74,60]);
  assert.deepEqual(GRID_STYLES.detail.parts[7], [70,70,1,70]);
});

test("packed BNW unit-panel frame retains its 256px pixel dimensions", () => {
  const panel = get(scene("combat-unit"), "UnitPanel");
  assert.equal(panel.width, 256);
  assert.equal(panel.height, 256);
  assert.deepEqual(panel.sourceRect, { x: 0, y: 0, width: 256, height: 256 });
});

test("civilian and military world flags use separate source sheets and health variants", () => {
  assert.equal(get(scene("combat-unit"), "WorldFlag.Base").texture, "UnitFlagBase.dds");
  assert.equal(get(scene("civilian-unit"), "WorldFlag.Base").texture, "UnitFlagCiv.dds");
  assert.equal(get(scene("combat-unit"), "WorldFlag.Selected").sourceRect.x, 0);
  assert.equal(get(scene("combat-unit", { hp: 50 }), "WorldFlag.Selected").sourceRect.x, 64);
  assert.equal(get(scene("combat-unit", { unitFlagUrl: "blob:flag" }), "WorldFlag.Icon").url, "blob:flag");
});

test("builders do not mutate caller input and reject unknown screens", () => {
  const input = { screen: "city-banner", data: Object.freeze({ hp: "25" }), state: Object.freeze({ ownership: "foreign" }) };
  assert.deepEqual(buildScreen(input), buildScreen(input));
  assert.equal(input.data.hp, "25");
  assert.throws(() => buildScreen({ screen: "unknown" }), RangeError);
});
