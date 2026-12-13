import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { render } from "../src/lib/ui-preview-renderer/index.js";
import { buildScreen } from "../src/lib/ui-preview/index.js";
import { editScreen, newProject, resetScreen, screenData } from "../src/lib/ui-preview/project.js";
import { loadCivilizationPresets } from "../src/lib/ui-preview/civilizationPresets.js";

function commands(project, screen, state) {
  return buildScreen({ screen, data: screenData(project, screen), state }).commands;
}

const colors = { primaryColor: "#021122", iconColor: "#ff55aa" };

test("stock civilization icons use the painted atlas and custom palettes use the same foreground and background across screens", async () => {
  const presets = await loadCivilizationPresets("https://example.test");
  for (const preset of presets) {
    const base = newProject(preset);
    const edited = editScreen(base, "combat-unit", colors);
    for (const screen of ["select-civilization", "game-setup", "dawn-of-man", "diplomacy", "civilopedia", "production-menu", "leader-selection", "scoreboard"]) {
      const stock = commands(base, screen).find(c => c.imageField === "iconUrl");
      assert.equal(stock.url, preset.data.iconUrl);
      assert.equal(stock.tint, undefined);
      const changed = commands(edited, screen);
      const mark = changed.find(c => c.imageField === "alphaIconUrl" && c.tint === colors.iconColor);
      assert.equal(mark.url, preset.data.alphaIconUrl);
      assert.equal(mark.sourceRect, undefined);
      assert.equal(changed.find(c => c.texture === "CivIconBGSizes.dds").tint, colors.primaryColor);
      assert.ok(!changed.some(c => c.url === preset.data.iconUrl));
    }
    const foreign = commands(edited, "city-banner", { ownership: "foreign" }).find(c => c.id === "ForeignCivIcon");
    assert.equal(foreign.url, preset.data.alphaIconUrl);
    assert.equal(foreign.tint, colors.iconColor);
    for (const screen of ["combat-unit", "civilian-unit"]) {
      const unit = commands(edited, screen);
      assert.equal(unit.find(c => c.id === "WorldFlag.Icon").tint, colors.iconColor);
      assert.equal(unit.find(c => c.id === "WorldFlag.Base").tint, colors.primaryColor);
    }
  }
});

test("custom colored images remain intact, and resetting them restores the shared alpha palette", () => {
  const edited = editScreen(newProject(), "diplomacy", { ...colors, alphaIconUrl: "blob:alpha" });
  const custom = editScreen(edited, "game-setup", { iconUrl: "blob:color" });
  const painted = commands(custom, "dawn-of-man").find(c => c.url === "blob:color");
  assert.equal(painted.tint, undefined);
  assert.ok(commands(custom, "diplomacy").some(c => c.url === "blob:alpha" && c.tint === colors.iconColor));
  const withoutPaint = editScreen(custom, "game-setup", { iconUrl: "" });
  assert.ok(commands(withoutPaint, "dawn-of-man").some(c => c.url === "blob:alpha" && c.tint === colors.iconColor));
  const reset = resetScreen(withoutPaint, "dawn-of-man");
  assert.equal(screenData(reset, "dawn-of-man").civIconMode, "stock");
  assert.equal(screenData(reset, "game-setup").civIconMode, "composite");
});

test("a transparent PNG's RGB values do not darken the player color or contaminate the painted image cache", () => {
  const source = createCanvas(2, 1);
  const ctx = source.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1, 1);
  const assets = { images: new Map([["shape", source]]), createCanvas };
  const target = createCanvas(4, 1).getContext("2d");
  const command = { type: "image", texture: "shape", x: 0, y: 0, width: 2, height: 1, tint: colors.iconColor };
  const scene = { width: 4, height: 1, commands: [{ ...command, alphaMask: true }, { ...command, x: 2 }] };
  assert.deepEqual(render(target, scene, assets).errors, []);
  assert.deepEqual([...target.getImageData(0, 0, 4, 1).data], [
    255, 85, 170, 255, 0, 0, 0, 0,
    0, 0, 0, 255, 0, 0, 0, 0,
  ]);
});
