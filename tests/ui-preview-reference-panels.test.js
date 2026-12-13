import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { render } from "../src/lib/ui-preview-renderer/index.js";
import { buildScreen } from "../src/lib/ui-preview/index.js";
import { validateScene } from "../src/lib/ui-preview/validation.js";
import { newProject, screenData, editScreen } from "../src/lib/ui-preview/project.js";

const preview = (screen, options = {}) => buildScreen({ screen, width: 1920, height: 1080, ...options });
const get = (scene, id) => scene.commands.find(command => command.id === id);
const box = ({ x, y, width, height }) => [x, y, width, height];

// Bounds from Civ 5 Rebuilt at 1920×1080. These panels anchor to the
// viewport, while the bitmap fonts and individual controls keep their size.
test("Civilopedia centers the fixed columns and sizes article frames from wrapped text", () => {
  const scene = preview("civilopedia");
  assert.deepEqual(box(get(scene, "Article.Portrait")), [739, 126, 256, 256]);
  assert.deepEqual(box(get(scene, "History.Text")), [1000, 239, 415, 232]);
  assert.equal(get(scene, "Section.0.Box.0").y, 524);
  const small = preview("civilopedia", { width: 1280, height: 720, data: { entryText: "History ".repeat(400) } });
  assert.deepEqual(box(get(small, "Article.Portrait")), [419, 126, 256, 256]);
  assert.ok(get(small, "ArticleScroll.Up"));
  assert.equal(validateScene(small).some(i => i.code === "bounds"), false);
  const leader = preview("civilopedia", { state: { article: "leader" }, data: { leaderEntryText: "Biography" } });
  assert.equal(get(leader, "History.Text").text, "Biography");
  assert.ok(get(leader, "GameInfo.Text"));
  assert.equal(get(leader, "UniqueUnits.Box.0"), undefined);
});

test("technology buttons use the BNW grid and an edited name keeps the original location", () => {
  const screen = "technology-tree";
  const project = newProject({ data: { technologyName: "Pottery" } });
  const edited = editScreen(project, screen, { technologyName: "Custom", technologyArtUrl: "blob:technology" });
  const scene = preview(screen, { data: screenData(edited, screen), state: { research: "locked" } });
  assert.deepEqual(box(get(scene, "TECH_AGRICULTURE")), [64, 543, 270, 60]);
  assert.deepEqual(box(get(scene, "Technology")), [430, 271, 270, 60]);
  assert.deepEqual(box(get(scene, "TECH_WRITING")), [796, 339, 270, 60]);
  assert.equal(get(scene, "Technology.Name").text, "Custom");
  assert.equal(get(scene, "Technology.Icon").url, "blob:technology");
  assert.equal(get(scene, "Technology.Lock").text, "[ICON_LOCKED]");
  assert.ok(get(scene, "TECH_POTTERY.TECH_WRITING.Pipe"));
  const rifle = preview(screen, { width: 1280, height: 720 });
  assert.equal(get(rifle, "Technology").x, 640 - 135);
  assert.ok(get(rifle, "Tree.Shuttle").x > 131);
  assert.equal(get(rifle, "Industrial Era.Top").y, 0);
  assert.ok(get(rifle, "Tree.Shuttle").y + 18 <= rifle.height);
});

test("production keeps its summary at the bottom and clips the scrolling list separately", () => {
  for (const height of [720, 1080, 1440]) {
    const scene = preview("production-menu", { height });
    assert.deepEqual(box(get(scene, "UNITS")), [36, 196, 342, 27]);
    assert.equal(get(scene, "UNITS.0.Icon").clip.height, height - 396);
    assert.deepEqual(box(get(scene, "Production.Portrait")), [8, height - 174, 128, 128]);
    assert.equal(!!get(scene, "ProductionScroll.Up"), height === 720);
  }
  const choose = preview("production-menu", { state: { production: "choose" }, data: { population: 1 } });
  assert.ok(get(choose, "UNITS.0.Disabled"));
  assert.equal(get(choose, "Production.Meter"), undefined);
});

test("production meter fills clockwise from noon without clipping subsequent draws", () => {
  const square = createCanvas(20, 20);
  square.getContext("2d").fillRect(0, 0, 20, 20);
  const canvas = createCanvas(24, 20);
  const ctx = canvas.getContext("2d");
  const data = { productionProgress: 0.25 };
  const meter = get(preview("production-menu", { data }), "Production.Meter");
  const assets = { images: new Map([[meter.texture, square]]) };
  const commands = [
    { ...meter, x: 0, y: 0, width: 20, height: 20 },
    { type: "rect", color: "#ffffff", x: 20, y: 0, width: 4, height: 20 },
  ];
  const { errors } = render(ctx, { commands, width: 24, height: 20 }, assets);
  assert.deepEqual(errors, []);
  const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3];
  assert.deepEqual([alpha(15, 5), alpha(5, 5), alpha(15, 15), alpha(22, 15)], [255, 0, 0, 255]);
});
