import assert from "node:assert/strict";
import test from "node:test";
import { recommendDdsPreset } from "../src/lib/utils/ddsPresets.js";

test("a mismatched screen gets an exact recommendation until the user selects it", () => {
	const png = { width: 523, height: 300 };
	assert.equal(recommendDdsPreset("screen", png, "diplo-wide")?.id, "city-state-bg");
	assert.equal(recommendDdsPreset("screen", png, "city-state-bg"), null);
});

test("pending, rotated, and near-match dimensions do not suggest a screen", () => {
	for (const png of [null, { width: 300, height: 523 }, { width: 523, height: 301 }]) {
		assert.equal(recommendDdsPreset("screen", png, "diplo-wide"), null);
	}
});

test("SV recommends the unique square size, not one of two equivalent sizes", () => {
	assert.equal(recommendDdsPreset("sv", { width: 128, height: 128 }, "resource-sv")?.id, "unit-sv");
	assert.equal(recommendDdsPreset("sv", { width: 128, height: 256 }, "resource-sv"), null);
	assert.equal(recommendDdsPreset("sv", { width: 256, height: 256 }, "unit-sv"), null);
});

test("dimensions never suggest a preset from another workflow", () => {
	const screen = { width: 360, height: 412 };
	const sv = { width: 128, height: 128 };
	assert.equal(recommendDdsPreset("sv", screen, "unit-sv"), null);
	assert.equal(recommendDdsPreset("screen", sv, "map-load"), null);
	for (const workflow of ["icon_sheet", "icon_bundle", "unit_alpha_bundle", "civ_alpha_bundle", "religion_alpha_bundle", "terrain", "unit", "ui"]) {
		assert.equal(recommendDdsPreset(workflow, screen, "mixed-core"), null);
		assert.equal(recommendDdsPreset(workflow, sv, "mixed-core"), null);
	}
});
