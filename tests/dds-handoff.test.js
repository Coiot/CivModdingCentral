import test from "node:test";
import assert from "node:assert/strict";
import { ddsPreviewTarget, openArtGenerator } from "../src/lib/utils/ddsHandoff.js";
import { SCREEN_DEFINITIONS, buildScreen } from "../src/lib/ui-preview/index.js";

test("DDS preview links use visible artwork slots on the destination screen", () => {
	for (const [workflow, ids] of Object.entries({
		screen: ["diplo-wide", "map-load", "dom-standard", "wonder-splash"],
		icon_sheet: ["units", "buildings", "leaders", "civs", "techs"],
		icon_bundle: ["units", "buildings", "leaders", "civs", "techs"],
		sv: ["unit-sv", "improvement-sv"],
		unit_alpha_bundle: [null], civ_alpha_bundle: [null], religion_alpha_bundle: [null],
	})) {
		for (const preset of ids) {
			const { screenId, fieldKey } = ddsPreviewTarget(workflow, preset);
			const definition = SCREEN_DEFINITIONS.find(screen => screen.id === screenId);
			assert.ok(definition.fields.some(field => field.key === fieldKey && field.type === "image"));
			const data = { [fieldKey]: "blob:dds-handoff" };
			const result = buildScreen({ screen: screenId, data });
			assert.ok(result.commands.some(cmd => cmd.imageField === fieldKey && cmd.url === data[fieldKey]), workflow + " " + preset);
		}
	}
});

test("DDS never previews a whole multi-cell sheet as a single icon or an unsupported slot", () => {
	assert.equal(ddsPreviewTarget("icon_bundle", "units", 1, 2), null);
	assert.equal(ddsPreviewTarget("civ_alpha_bundle", undefined, 2, 1), null);
	assert.equal(ddsPreviewTarget("screen", "era-change"), null);
	assert.equal(ddsPreviewTarget("sv", "resource-sv"), null);
	assert.equal(ddsPreviewTarget("icon_bundle", "mixed-core"), null);
	assert.equal(ddsPreviewTarget("terrain"), null);
});

test("Art + Audio rejects an empty, incomplete or conflicting transfer before opening a new tab", async () => {
	const row = { atlas: "CIV_ICON_ATLAS", iconSize: 64, filename: "Civ_IconAtlas_64.dds", iconsPerRow: 4, iconsPerColumn: 3 };
	await assert.rejects(openArtGenerator([]), /Choose an atlas/);
	await assert.rejects(openArtGenerator([{ ...row, iconsPerRow: 0 }]), /incomplete/);
	await assert.rejects(openArtGenerator([row, { ...row, filename: "Conflict.dds" }]), /CIV_ICON_ATLAS 64 px conflict/);
});
