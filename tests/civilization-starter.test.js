import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { wizardCards } from "../src/lib/data/generatorPageData.js";
import { buildZipBlob } from "../src/lib/map/zip.js";
import {
	createScaffoldIdentity, buildScaffoldUnitRecord, buildScaffoldSecondaryUnique, stockScaffoldIds, scaffoldInputErrors, unitFlagAtlasRow,
	buildCivilizationScaffoldGameDefinesSql, buildCivilizationScaffoldArtSql, buildCivilizationScaffoldGameTextXml,
} from "../src/lib/generators/civilizationStarter.js";
import { leaderMusicSql } from "../src/lib/generators/leaderMusic.js";
import { buildArtUnitSql, buildArtLandmarkSql } from "../src/lib/generators/artAssets.js";
import { leaderProfileSql } from "../src/lib/generators/leaderProfile.js";

const checker = fileURLToPath(new URL("./fixtures/check-civilization-starter.py", import.meta.url));
const defaults = wizardCards.find(c => c.example.preview.interactiveKind === "leader-personality").example.preview.formDefaults;
for (const kind of ["building", "unit", "improvement"]) {
	test(`BNW loads the starter with second unique: ${kind}`, () => {
		const civ = createScaffoldIdentity("King's Land & Sea", kind === "unit" ? "LEADER_TEST_MAITREYA" : "Maitreya");
		const unit = buildScaffoldUnitRecord("primary", "Lotus <Guard>", civ.civSuffix);
		const second = buildScaffoldSecondaryUnique(civ, kind, "Jewel -- of Dawn");
		const result = spawnSync("python3", [checker], {
			encoding: "utf8",
			input: JSON.stringify({
				civ, unit, second,
				game: buildCivilizationScaffoldGameDefinesSql(civ, unit, second),
				text: buildCivilizationScaffoldGameTextXml(civ, unit, second),
				art: buildCivilizationScaffoldArtSql(civ, second),
				flagRow: unitFlagAtlasRow(civ, 32),
				unitArt: buildArtUnitSql({ unitType: unit.type, artDefType: "ART_DEF_UNIT_TEST_GUARD", memberType: "ART_DEF_UNIT_MEMBER_TEST_GUARD",
					baseArtType: "ART_DEF_UNIT_WW1_INFANTRY", baseMemberType: "ART_DEF_UNIT_MEMBER_WW1_INFANTRY",
					modelFile: "King's Guard.fxsxml", strategicAsset: "King's Guard.dds" }),
				landmarkArt: buildArtLandmarkSql({ kind: "improvement", type: "ART_DEF_IMPROVEMENT_TEST_SHRINE", displayName: "Queen's Shrine",
					modelFile: "Queen's Shrine.fxsxml", strategicAsset: "Queen's Shrine.dds", scale: 0.12 }),
				music: leaderMusicSql(civ, "King's Peace", "War Theme"),
				tuning: leaderProfileSql(civ.leaderType, { personality: defaults.personality, major: defaults.majorBiases, minor: defaults.minorBiases, flavors: defaults.flavorValues }),
			}),
		});
		assert.equal(result.status, 0, result.error?.message || result.stderr);
	});
}

test("starter rejects duplicate normalized units and stock identifiers", () => {
	const stock = stockScaffoldIds(JSON.parse(readFileSync(new URL("../src/lib/data/civ-schema.json", import.meta.url))));
	const errors = scaffoldInputErrors("Aztec", "Washington", "Snow Guard", "unit", "Snow-Guard", stock);
	assert.match(errors.civ, /CIVILIZATION_AZTEC/);
	assert.match(errors.leader, /LEADER_WASHINGTON/);
	assert.match(errors.unit, /UNIT_AZTEC_SNOW_GUARD/);
	assert.equal(errors.unit, errors.second);
	assert.deepEqual(scaffoldInputErrors("Shambhala", "Maitreya", "Guard", "building", "Guard", stock), {});
	assert.ok(scaffoldInputErrors("", "Maitreya", "Guard", "building", "Hall", stock).civ);
});

test("Unicode starter paths survive a ZIP reader round trip", async () => {
	const name = "Ü (Chögyal)/Core/Test.sql";
	const bytes = Buffer.from(await buildZipBlob([{ name, content: "SELECT 1;" }]).arrayBuffer());
	assert.ok(bytes.readUInt16LE(6) & 0x800);
	const r = spawnSync("python3", ["-c", "import sys,zipfile,io; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); assert z.read(sys.argv[1]) == b'SELECT 1;'", name], { input: bytes });
	assert.equal(r.status, 0, String(r.stderr));
});

test("accent folding affects database keys, not localized names", () => {
	const civ = createScaffoldIdentity("Ü-Tsang", "Chögyal", { civ: "IGNORED", leader: "IGNORED" });
	assert.equal(civ.civType, "CIVILIZATION_U_TSANG");
	assert.equal(civ.leaderType, "LEADER_CHOGYAL");
	assert.equal(civ.folderName, "Ü-Tsang (Chögyal)");
	assert.equal(createScaffoldIdentity("Ü-Tsang", "Cho\u0308gyal").leaderType, civ.leaderType);
});

test("native-script names require a valid ID for every generated component", () => {
	const names = ["བོད་", "松贊干布", "兵", "building", "寺"];
	const ids = { civ: "bod", leader: "songtsen", unit: "guard", second: "temple" };
	assert.deepEqual(Object.keys(scaffoldInputErrors(...names, null)), Object.keys(ids));
	assert.deepEqual(scaffoldInputErrors(...names, null, ids), {});
	assert.ok(scaffoldInputErrors(...names, null, { ...ids, civ: "བོད་" }).civ);
	assert.match(scaffoldInputErrors(...names, new Set(["LEADER_SONGTSEN"]), ids).leader, /LEADER_SONGTSEN/);
	const civ = createScaffoldIdentity(names[0], names[1], ids);
	const unit = buildScaffoldUnitRecord("primary", names[2], civ.civSuffix, ids.unit);
	const second = buildScaffoldSecondaryUnique(civ, names[3], names[4], ids.second);
	assert.equal(civ.leaderType, "LEADER_SONGTSEN");
	assert.equal(unit.type, "UNIT_BOD_GUARD");
	assert.equal(second.type, "BUILDING_BOD_TEMPLE");
	const xml = buildCivilizationScaffoldGameTextXml(civ, unit, second);
	for (const n of [names[0], names[1], names[2], names[4]]) assert.ok(xml.includes(`<Text>${n}</Text>`));
});
