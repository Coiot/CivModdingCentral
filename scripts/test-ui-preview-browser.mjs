import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { FIELDS, SCREEN_DEFINITIONS } from "../src/lib/ui-preview/metadata.js";

// Playwright is optional; point UI_PREVIEW_PLAYWRIGHT_PATH at an installed package.
const require = createRequire(import.meta.url);
const playwright = require(process.env.UI_PREVIEW_PLAYWRIGHT_PATH || "playwright");
const base = process.env.UI_PREVIEW_BASE_URL || "http://127.0.0.1:5177";
const output = resolve(process.env.UI_PREVIEW_SHOTS || "/tmp/cmc-ui-preview-checks");
await mkdir(output, { recursive: true });
async function bounded(operation, timeout, message) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), timeout);
    })]);
  } finally { clearTimeout(timer); }
}

for (const name of (process.env.UI_PREVIEW_BROWSERS || "chromium,firefox,webkit").split(",")) {
  console.log(`${name}: starting browser`);
  const browser = await playwright[name].launch({ headless: process.env.UI_PREVIEW_HEADED !== "1", timeout: 30000 });
  try {
    const page = await bounded(browser.newPage({ viewport: { width: 1440, height: 1050 }, deviceScaleFactor: 2 }), 30000, `${name}: browser failed to create a page before timeout`);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const [task, screen] of [["map", "game-setup"], ["leaderscene", "diplomacy"]]) {
      await page.goto(`${base}/guided-planner?lane=presentation&task=${task}`);
      const reference = page.locator(`main a[href="/ui-screen-viewer?screen=${screen}"]`);
      await reference.waitFor();
      await page.goto(new URL(await reference.getAttribute("href"), base).href);
      await page.locator(`#screen-tab-${screen}[aria-selected="true"]`).waitFor();
    }
    await page.goto(`${base}/ui-screen-viewer?from=test&screen=unknown`);
    await page.locator(`#screen-tab-${SCREEN_DEFINITIONS[0].id}[aria-selected="true"]`).waitFor();
    await page.waitForFunction(() => {
      const region = document.querySelector(".screen-viewport");
      return region && !region.classList.contains("unavailable");
    }, null, { timeout: 60000 });
    const canvas = page.locator(".game-preview canvas");
    const draw = async () => {
      await page.waitForTimeout(300);
      assert.deepEqual(await page.locator(".preview-error").allTextContents(), []);
      return canvas.evaluate(element => element.toDataURL("image/png"));
    };
    for (const screen of SCREEN_DEFINITIONS) {
      await page.getByRole("tab", { name: screen.label, exact: true }).click();
      assert.equal(new URL(page.url()).searchParams.get("screen"), screen.id);
      assert.equal(new URL(page.url()).searchParams.get("from"), "test");
      const image = await draw();
      assert(await canvas.evaluate(element => {
        const pixels = element.getContext("2d").getImageData(0, 0, element.width, element.height).data;
        let visible = 0;
        for (let i = 0; i < pixels.length; i += 64) if (pixels[i] > 20 || pixels[i + 1] > 20 || pixels[i + 2] > 20) visible++;
        return visible > 500;
      }), `${name}: ${screen.id} is blank`);
      await writeFile(`${output}/${name}-${screen.id}-canvas.png`, Buffer.from(image.split(",")[1], "base64"));
      await page.screenshot({ path: `${output}/${name}-${screen.id}.png` });
      if (screen.id === "city-banner") {
        const stats = page.locator("summary").filter({ hasText: "City stats and progress" });
        const population = page.getByLabel("Population", { exact: true });
        assert.equal(await population.isVisible(), false);
        await stats.click();
        const original = await population.inputValue();
        await population.fill("19");
        await stats.click();
        assert.notEqual(await draw(), image, "Collapsed stats must still affect the banner");
        await stats.click();
        assert.equal(await population.inputValue(), "19");
        await population.fill(original);
        await stats.click();
        assert.equal(await page.getByLabel("Religion", { exact: true }).isVisible(), false);
        await page.locator("summary").filter({ hasText: "Banner appearance" }).click();
      }
      for (const state of screen.states) {
        for (const option of state.options) {
          await page.getByRole("combobox", { name: state.label, exact: true }).selectOption(option.value);
          const stateImage = await draw();
          if (option.value !== state.default) assert.notEqual(stateImage, image, `${screen.id}: ${state.key} has no visual effect`);
        }
        await page.getByRole("combobox", { name: state.label, exact: true }).selectOption(state.default);
      }
      await page.getByRole("combobox", { name: "Resolution", exact: true }).selectOption("1366x768");
      await draw();
      assert.equal(await canvas.evaluate(element => element.width), 1366);
      await page.screenshot({ path: `${output}/${name}-${screen.id}-1366.png` });
      await page.getByRole("combobox", { name: "Resolution", exact: true }).selectOption("1920x1080");
      console.log(`${name}: ${screen.id} and states passed`);
    }
    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}px overflow`);
      await page.screenshot({ path: `${output}/${name}-${width}.png` });
    }
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.getByLabel("Zoom", { exact: true }).selectOption("100");
    assert.equal(await canvas.evaluate(element => Math.round(element.getBoundingClientRect().width)), 1920);
    assert.equal(await canvas.evaluate(element => element.width), 1920, "DPR must not change native game pixels");
    await page.getByLabel("Zoom", { exact: true }).selectOption("0");
    for (const resolution of ["1366x768", "2560x1440", "1920x1080"]) {
      await page.getByRole("combobox", { name: "Resolution", exact: true }).selectOption(resolution);
      await draw();
      assert.equal(await canvas.evaluate(element => element.width), Number(resolution.split("x")[0]));
    }
    await page.getByRole("tab", { name: "Select Civilization", exact: true }).click();
    const before = await draw();
    await page.locator("summary").filter({ hasText: "Artwork" }).click();
    await page.getByLabel(`Upload ${FIELDS.iconUrl.label}`, { exact: true }).setInputFiles({
      name: "test.png", mimeType: "image/png", buffer: Buffer.from(await canvas.evaluate(element => {
        const test = document.createElement("canvas"); test.width = test.height = 64;
        const ctx = test.getContext("2d"); ctx.fillStyle = "#ff00ff"; ctx.fillRect(0, 0, 64, 64);
        return test.toDataURL().split(",")[1];
      }), "base64")
    });
    assert.notEqual(await draw(), before, "Uploaded artwork must affect the preview");
    await page.getByRole("button", { name: "Reset project", exact: true }).click();
    assert.equal(await draw(), before, "Reset must restore the stock sample");
    const imageInput = page.getByLabel(FIELDS.iconUrl.label, { exact: true });
    await imageInput.fill(`${base}/__missing-ui-preview-test__.png`);
    await page.getByRole("alert").filter({ hasText: "Preview unavailable" }).waitFor();
    await imageInput.fill("");
    assert.equal(await draw(), before, "Clearing a failed URL must recover without reloading");
    await page.getByRole("tab", { name: "Select Civilization", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByRole("tab", { name: "Game Setup", exact: true }).getAttribute("aria-selected"), "true");
    assert.equal(new URL(page.url()).searchParams.get("screen"), "game-setup");
    await page.goBack();
    await page.locator("#screen-tab-select-civilization[aria-selected=true]").waitFor();
    await page.goForward();
    await page.locator("#screen-tab-game-setup[aria-selected=true]").waitFor();
    const label = name => page.getByLabel(name, { exact: true });
    const button = name => page.getByRole("button", { name, exact: true });
    const tab = id => page.locator("#screen-tab-" + id).click();
    await label("Civilization preset").selectOption("CIVILIZATION_MOROCCO");
    assert.equal(await label("Civilization").inputValue(), "Morocco");
    await label("Civilization").fill("Custom sample");
    await tab("select-civilization");
    assert.equal(await label("Civilization").inputValue(), "Custom sample");
    await button("Reset screen").click();
    assert.equal(await label("Civilization").inputValue(), "Morocco");
    await tab("game-setup");
    assert.equal(await label("Civilization").inputValue(), "Custom sample");
    await button("Undo").click();
    await button("Redo").click();
    await tab("combat-unit");
    await label("Health (%)").fill("38");
    await tab("civilian-unit");
    assert.equal(await label("Health (%)").inputValue(), "100");
    await label("Health (%)").fill("72");
    await tab("combat-unit");
    assert.equal(await label("Health (%)").inputValue(), "38");
    await label("Resolution").selectOption("custom");
    await label("Custom width").fill("1440");
    await label("Custom width").press("Tab");
    await label("Custom height").fill("900");
    await label("Custom height").press("Tab");
    await draw();
    assert.deepEqual(await canvas.evaluate(c => [c.width, c.height]), [1440, 900]);
    await button("Guides").click();
    await label("Safe area").check();
    await page.locator(".game-preview rect.safe").waitFor();
    await button("Resolutions").click();
    await page.waitForFunction(() => document.querySelectorAll("article .screen-viewport:not(.unavailable) canvas").length === 8);
    await button("All screens").click();
    await page.waitForFunction(n => document.querySelectorAll("article .screen-viewport:not(.unavailable) canvas").length === n, SCREEN_DEFINITIONS.length);
    await page.locator("article a").filter({ hasText: "Scoreboard" }).click();
    await page.locator("#screen-tab-scoreboard[aria-selected=true]").waitFor();
    await button("My presets").click();
    await label("Preset name").fill("Workspace sample");
    await button("Save preset").click();
    await button("Load").waitFor();
    await button("Close presets").click();
    await page.getByText("Draft saved locally", { exact: true }).waitFor();
    await page.reload();
    await page.getByText("Draft restored", { exact: true }).waitFor();
    assert.equal(await label("Civilization").inputValue(), "Custom sample");
    await button("Reset project").click();
    assert.equal(await label("Civilization").inputValue(), "Ethiopia");
    await button("My presets").click();
    await button("Load").click();
    await page.getByRole("dialog", { name: "My presets" }).waitFor({ state: "hidden" });
    assert.equal(await label("Civilization").inputValue(), "Custom sample");
    await button("My presets").click();
    await button("Delete").click();
    const deletion = page.getByRole("dialog", { name: "Delete preset?" });
    await deletion.getByRole("button", { name: "Cancel" }).click();
    await button("Load").waitFor();
    await button("Delete").click();
    await deletion.getByRole("button", { name: "Delete Preset" }).click();
    await button("Load").waitFor({ state: "detached" });
    await button("Close presets").click();
    await draw();
    console.log(`${name}: presets, isolated edits, guides, comparison views and drafts passed`);
    assert.deepEqual(errors, [], "No browser exceptions");
    console.log(`${name}: uploads, recovery, keyboard, DPR, resolutions and responsive checks passed`);
  } finally { await browser.close(); }
}
console.log(`Screenshots: ${output}`);
