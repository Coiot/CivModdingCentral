import test from "node:test";
import assert from "node:assert/strict";
import { newProject, change, editScreen, history, resetScreen, screenData, step } from "../src/lib/ui-preview/project.js";

test("health, movement and flags stay with the edited unit or city", () => {
  const preset = { id: "custom", data: {
    unitFlagUrl: "unit", unitArtUrl: "portrait", civilianArtUrl: "worker", civilianFlagUrl: "tools",
    movement: "3/4", civilianMovement: "1/2", buildingArtUrl: "building", productionBuildingArtUrl: "monument",
  }};
  const base = newProject(preset);
  const combat = editScreen(base, "combat-unit", { hp: 20, unitArtUrl: "new", movement: "0/4", unitFlagUrl: "new flag" });
  const city = editScreen(combat, "city-banner", { hp: 45, buildingArtUrl: "stable" });
  const project = editScreen(city, "civilian-unit", { hp: 95, unitArtUrl: "artist" });
  assert.equal(screenData(base, "city-banner").buildingArtUrl, "monument");
  assert.equal(screenData(project, "city-banner").hp, 45);
  assert.equal(screenData(project, "city-banner").unitFlagUrl, "unit");
  assert.equal(screenData(project, "civilian-unit").movement, "1/2");
  assert.equal(screenData(project, "civilian-unit").unitFlagUrl, "tools");
  assert.equal(screenData(project, "combat-unit").hp, 20);
  assert.equal(screenData(project, "combat-unit").unitArtUrl, "new");
  assert.equal(screenData(project, "civilian-unit").unitArtUrl, "artist");
  assert.equal(screenData(project, "dawn-of-man").unitArtUrl, "new");
  assert.equal(screenData(project, "dawn-of-man").buildingArtUrl, "building");
  assert.equal(screenData(base, "combat-unit").hp, 100);
});

test("resetting a screen restores that preset alone until a shared field changes again", () => {
  const base = newProject({ id: "test", data: { civName: "Portugal" } });
  const project = editScreen(base, "game-setup", { civName: "Lisbon", iconUrl: "icon" });
  const reset = resetScreen({ ...project, states: { diplomacy: { mood: "hostile" }, "game-setup": { interaction: "hover" } } }, "diplomacy");
  assert.equal(screenData(reset, "diplomacy").civName, "Portugal");
  assert.equal(screenData(reset, "game-setup").civName, "Lisbon");
  assert.equal(screenData(reset, "dawn-of-man").iconUrl, "icon");
  assert.deepEqual(reset.states, { "game-setup": { interaction: "hover" } });
  const shared = editScreen(reset, "select-civilization", { civName: "Custom" });
  assert.equal(screenData(shared, "diplomacy").civName, "Custom");
});

test("typing coalesces by screen and field, undo/redo preserves artwork and new edits fork history", () => {
  const initial = history();
  const edit = change(initial, editScreen(initial.current, "combat-unit", { unitName: "A" }), "combat-unit:unitName", 10);
  const typed = change(edit, editScreen(edit.current, "combat-unit", { unitName: "AB" }), "combat-unit:unitName", 50);
  assert.equal(typed.previous.length, 1);
  const art = "data:image/png;base64,test";
  const uploaded = change(typed, editScreen(typed.current, "combat-unit", { unitFlagUrl: art }));
  const undo = step(uploaded);
  assert.equal(undo.current, typed.current);
  assert.equal(step(undo).current, initial.current);
  assert.equal(screenData(step(undo, true).current, "combat-unit").unitFlagUrl, art);
  const reset = change(undo, newProject());
  assert.equal(step(reset, true), reset);
});
