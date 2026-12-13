import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = (name) => readFileSync(new URL("../src/lib/components/" + name + ".svelte", import.meta.url), "utf8");

test("retained contextual eyebrows keep their original classes and wording", () => {
  for (const [name, markup] of [
    ["Navbar", '<p class="brand-overline uppercase">Community Web Hub</p>'],
    ["Navbar", '<p class="nav-group-panel-kicker">Your full civ modding toolkit</p>'],
    ["GuidedPlanner", '<span class="track-kicker">{lane.kicker}</span>'],
    ["GuidedPlanner", '<p class="eyebrow">After Release</p>'],
  ]) assert.ok(component(name).includes(markup), name + ": " + markup);
});

test("catalog headings retain eyebrow styling without redundant titles", () => {
  const source = component("ModdedCivsPedia");
  const catalog = source.slice(source.indexOf('{#if activeView === "catalog"}'), source.indexOf('{:else if activeView === "converter"}'));
  for (const text of ["Collections", "Categories"]) assert.ok(catalog.includes('<h3 class="eyebrow">' + text + "</h3>"));
  assert.ok(catalog.includes('<p class="eyebrow">Recently Added</p>'));
  assert.ok(!catalog.includes("Browse Events and Packs"));
  assert.ok(!catalog.includes("Browse Tags and Themes"));
});

test("Pedia outputs and editors retain their field and operation labels", () => {
  const source = component("ModdedCivsPedia");
  for (const text of ["Pedia JSON", "Fandom Wiki Output", "Core", "Lore", "Uniques", "Named Lists", "Misc. Extras", "Slot", "List Title"]) {
    assert.ok(source.includes('<span class="eyebrow">' + text + "</span>"), text);
  }
  for (const text of ["Collection Editor", "Collection", "Category", "Fandom Export", "Entry Editor", "Peace Theme"]) {
    assert.ok(source.includes('<p class="eyebrow">' + text + "</p>"), text);
  }
});

test("approved redundant headings are consolidated", () => {
  assert.doesNotMatch(component("GuidedPlanner"), /Focus Lanes|Tasks by Group/);
  assert.ok(!component("HomePage").includes('<p class="eyebrow">Civilization</p>'));
  assert.ok(component("CommunityLinks").includes("<h1>Community Links</h1>"));
  assert.ok(!component("PatternLibrary").includes(">Selected Pattern</span>"));
  assert.ok(!component("SchemaBrowser").includes(">Selected table</p>"));
  const lua = component("LuaApiExplorer");
  assert.ok(lua.includes('<nav class="ref-tabs" aria-label="On this page">'));
  assert.ok(lua.includes("<h3>Related Lua and tools</h3>"));
  assert.ok(lua.includes("<h3>Related database tables</h3>"));
  assert.ok(component("UnitFlagPreviewer").includes("<h2>{selected.label}</h2>"));
});

test("artwork and file labels retain their original eyebrow treatments", () => {
  assert.ok(component("HomePage").includes('<span class="workshop-kicker">Standalone App</span>'));
  assert.ok(!component("HomePage").includes("standalone-badge"));
  assert.ok(component("SnippetExample").includes('<span class="snippet-tabs-kicker uppercase">{isRecipeVariant ? "Recipe Files" : isWizardVariant ? "Generated Files" : "Included Files"}</span>'));
  assert.ok(component("PatternLibrary").includes('<span class="recipe-toolbar-kicker">Pattern Type</span>'));
  const pedia = component("ModdedCivsPedia");
  const card = pedia.slice(pedia.indexOf("{#snippet catalogCard("), pedia.indexOf("{/snippet}", pedia.indexOf("{#snippet catalogCard(")));
  assert.match(card, /\{#each view\.uniques as unique\}[\s\S]*<span class="eyebrow">\{unique\.slot \|\| "Unique"\}<\/span>/);
});
