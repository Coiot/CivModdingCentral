import assert from "node:assert/strict";
import test from "node:test";
import { PNG } from "pngjs";
import { iconExportBase, iconFilenames, iconArchive } from "../src/lib/utils/civIconOutput.js";
import { screenImportPatch } from "../src/lib/utils/ddsHandoff.js";
import { buildScreen } from "../src/lib/ui-preview/screens.js";
import { editScreen, newProject, screenData } from "../src/lib/ui-preview/project.js";

test("icon filenames keep one role and one size when reusing previous exports", () => {
	const names = { base: "Morocco", icon: "Morocco_icon_256.png", alpha: "Morocco_alpha_256.png", zip: "Morocco_icons_256.zip" };
	for (const source of ["Morocco.png", "Morocco_civ5_icon_256_icon_256.png", "Morocco_Icon.png", names.icon, names.alpha, names.zip]) {
		assert.deepEqual(iconFilenames(source), names);
	}
	assert.equal(iconExportBase("  .  "), "Civilization");
	assert.equal(iconExportBase("../Tibetan Empire.png"), "Tibetan Empire");
	assert.equal(iconExportBase("A:B.png"), "A_B");
});

test("icon ZIP contains both named 256px PNGs unchanged", async () => {
	function tile(color) {
		const image = new PNG({width:256,height:256});
		image.data.fill(color);
		return new Blob([PNG.sync.write(image)], {type:"image/png"});
	}
	const pair = { icon:tile(80), alpha:tile(255) };
	const names = iconFilenames("Ladakh");
	const zip = await iconArchive(pair, names);
	assert.equal(zip.type, "application/zip");
	const bytes = Buffer.from(await zip.arrayBuffer());
	let cursor = 0;
	for (const role of ["icon", "alpha"]) {
		assert.equal(bytes.readUInt32LE(cursor), 0x04034b50);
		const start = cursor + 30 + bytes.readUInt16LE(cursor + 26);
		assert.equal(bytes.toString("utf8", cursor + 30, start), names[role]);
		const end = start + bytes.readUInt32LE(cursor + 18);
		assert.deepEqual(bytes.subarray(start, end), Buffer.from(await pair[role].arrayBuffer()));
		cursor = end;
	}
	assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
});

test("Icon Maker transfers both tiles and player colors without changing the original screen draft", () => {
	const original = editScreen(newProject(), "select-civilization", { iconUrl: "blob:old", civName: "Ladakh" });
	const incoming = { dataUrl:"blob:painted", alphaDataUrl:"blob:emblem", primaryColor:"#470022", iconColor:"#ddffe1" };
	for (const composite of [false,true]) {
		const project = editScreen(original, "select-civilization", screenImportPatch({...incoming, composite}));
		const setup = screenData(project, "select-civilization");
		assert.equal(setup.civName, "Ladakh");
		assert.equal(setup.civIconMode, composite ? "composite" : "custom");
		const image = composite ? incoming.alphaDataUrl : incoming.dataUrl;
		assert.ok(buildScreen({screen:"select-civilization", data:setup}).commands.some(c => c.url === image));
		const diplomacy = buildScreen({screen:"diplomacy", data:screenData(project, "diplomacy")});
		assert.ok(diplomacy.commands.some(c => c.url === incoming.alphaDataUrl && c.tint === incoming.iconColor));
		assert.ok(diplomacy.commands.some(c => c.tint === incoming.primaryColor));
	}
	assert.deepEqual(original.shared, {iconUrl:"blob:old", civName:"Ladakh"});
});

test("single-file DDS previews still clear the colored icon only when receiving an alpha", () => {
	assert.deepEqual(screenImportPatch({fieldKey:"iconUrl", dataUrl:"blob:icon"}), {iconUrl:"blob:icon"});
	assert.deepEqual(screenImportPatch({fieldKey:"alphaIconUrl", dataUrl:"blob:emblem"}), {iconUrl:"", alphaIconUrl:"blob:emblem"});
	assert.deepEqual(screenImportPatch({fieldKey:"leaderArtUrl", dataUrl:"blob:scene"}), {leaderArtUrl:"blob:scene"});
});
