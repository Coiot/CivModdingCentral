import { buildDdsSql } from "../utils/ddsSql.js";
import { escapeXml, escapeSqlLiteral } from "./values.js";
import { leaderMusicSql } from "./leaderMusic.js";
import { buildArtUnitSql, buildArtLandmarkSql } from "./artAssets.js";
import { leaderProfileSql } from "./leaderProfile.js";
import { unitFlagAtlasRow, atlasRow, atlasSizes } from "./civilizationStarter.js";
import {
	createScaffoldIdentity,
	buildScaffoldUnitRecord,
	buildScaffoldSecondaryUnique,
	buildCivilizationScaffoldGameDefinesSql,
	buildCivilizationScaffoldArtSql,
	buildCivilizationScaffoldGameTextXml,
} from "./civilizationStarter.js";
const { IconAtlas: DEFAULT_ICON_ATLAS_SIZES, AlphaAtlas: DEFAULT_ALPHA_ATLAS_SIZES, UnitFlagAtlas: DEFAULT_UNIT_FLAG_ATLAS_SIZES } = atlasSizes;
function buildCivilizationScaffoldDirectoryEntries(identity) {
	const root = identity.folderName;
	const directories = [
		`${root}/`,
		`${root}/Core/`,
		`${root}/Lua/`,
		`${root}/UI/`,
		`${root}/Audio/`,
		`${root}/Art/`,
		`${root}/Art/Features/`,
		`${root}/Art/Icons/`,
		`${root}/Art/Leaderscene/`,
		`${root}/Art/Maps/`,
		`${root}/Art/Models/`,
	];

	return directories.map((name) => ({ name, content: "" }));
}

function buildCivilizationScaffoldZipEntries(identity, primaryUnit, secondaryUnique) {
	const root = identity.folderName;
	return [
		...buildCivilizationScaffoldDirectoryEntries(identity),
		{
			name: `${root}/Core/${identity.fileStem}_GameDefines.sql`,
			content: buildCivilizationScaffoldGameDefinesSql(identity, primaryUnit, secondaryUnique),
		},
		{
			name: `${root}/Core/${identity.fileStem}_GameText.xml`,
			content: buildCivilizationScaffoldGameTextXml(identity, primaryUnit, secondaryUnique),
		},
		{
			name: `${root}/Core/${identity.fileStem}_ArtDefines.sql`,
			content: buildCivilizationScaffoldArtSql(identity, secondaryUnique),
		},
		{
			name: `${root}/Core/${identity.fileStem}_ModSupport.sql`,
			content: buildCivilizationScaffoldModSupportSql(identity),
		},
		{
			name: `${root}/Lua/${identity.fileStem}_Functions.lua`,
			content: buildCivilizationScaffoldLua(identity, primaryUnit, secondaryUnique),
		},
		{
			name: `${root}/Art/Leaderscene/${identity.leaderSceneFile}`,
			content: buildCivilizationScaffoldLeaderSceneXml(identity),
		},
	];
}

function buildCivilizationScaffoldModSupportSql(identity) {
	const templateCivilizationType = "CIVILIZATION_AZTEC";
	return [
		"-- Optional, but recommended, mod support scaffold",
		"-- Civilization_JFD_ColonialCityNames",
		"CREATE TABLE",
		"\tIF NOT EXISTS Civilization_JFD_ColonialCityNames (CivilizationType, ColonyName, LinguisticType);",
		"",
		"INSERT INTO",
		"\tCivilization_JFD_ColonialCityNames (CivilizationType, ColonyName)",
		"VALUES",
		`\t('${identity.civType}', 'TXT_KEY_COLONY_NAME_${identity.civSuffix}_01');`,
		"",
		"-- Civilizations_YnAEMP",
		"CREATE TABLE",
		"\tIF NOT EXISTS Civilizations_YnAEMP (CivilizationType, MapPrefix, X, Y, CapitalName, AltX, AltY, AltCapitalName);",
		"",
		"INSERT INTO",
		"\tCivilizations_YnAEMP (CivilizationType, MapPrefix, X, Y, AltX, AltY, AltCapitalName)",
		"VALUES",
		`\t('${identity.civType}', 'AfriAsiaAust', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'AfricaLarge', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'AfriSouthEuro', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Americas', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Apennine', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Asia', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'BritishIsles', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Caribbean', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Cordiform', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'EarthMk3', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'EastAsia', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'EuroLarge', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'EuroLargeNew', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'GreatestEarth', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'IndianOcean', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Mediterranean', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Mesopotamia', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'NorthAtlantic', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'NorthEastAsia', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'NorthWestEurope', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Orient', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'SouthPacific', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Yagem', 0, 0, null, null, null),`,
		`\t('${identity.civType}', 'Yahem', 0, 0, null, null, null);`,
		"",
		"-- Civilizations_YnAEMPRequestedResources",
		"CREATE TABLE",
		"\tIF NOT EXISTS Civilizations_YnAEMPRequestedResources (CivilizationType, MapPrefix, Req1, Yield1, Req2, Yield2, Req3, Yield3, Req4, Yield4, Req5, Yield5, Req6, Yield6);",
		"",
		"INSERT INTO",
		"\tCivilizations_YnAEMPRequestedResources (CivilizationType, MapPrefix, Req1, Yield1, Req2, Yield2, Req3, Yield3, Req4, Yield4, Req5, Yield5, Req6, Yield6)",
		"SELECT",
		`\t'${identity.civType}',`,
		"\tMapPrefix,",
		"\tReq1,",
		"\tYield1,",
		"\tReq2,",
		"\tYield2,",
		"\tReq3,",
		"\tYield3,",
		"\tReq4,",
		"\tYield4,",
		"\tReq5,",
		"\tYield5,",
		"\tReq6,",
		"\tYield6",
		"FROM",
		"\tCivilizations_YnAEMPRequestedResources",
		"WHERE",
		`\tCivilizationType = '${templateCivilizationType}';`,
		"",
		"-- Civilization_JFD_CultureTypes",
		"CREATE TABLE",
		"\tIF NOT EXISTS Civilization_JFD_CultureTypes (CivilizationType, CultureType, SubCultureType, ArtDefineTag, DecisionsTag, DefeatScreenEarlyTag, DefeatScreenMidTag, DefeatScreenLateTag, IdealsTag, SplashScreenTag, SoundtrackTag, UnitDialogueTag);",
		"",
		"INSERT INTO",
		"\tCivilization_JFD_CultureTypes (CivilizationType, CultureType, SplashScreenTag, SoundtrackTag)",
		"VALUES",
		`\t('${identity.civType}', 'JFD_Himalayan', 'JFD_Himalayan', 'JFD_Himalayan');`,
		"",
		"-- Civilization_JFD_Governments",
		"CREATE TABLE",
		"\tIF NOT EXISTS Civilization_JFD_Governments (CivilizationType, GovernmentType, Weight);",
		"",
		"INSERT INTO",
		"\tCivilization_JFD_Governments (CivilizationType, GovernmentType, Weight)",
		"VALUES",
		`\t('${identity.civType}', 'GOVERNMENT_JFD_MONARCHY', 80);`,
		"",
		"-- Civilization_Religions",
		"UPDATE Civilization_Religions",
		"SET",
		"\tReligionType = 'RELIGION_VAJRAYANA'",
		"WHERE",
		`\tCivilizationType = '${identity.civType}'`,
		"\tAND EXISTS (",
		"\t\tSELECT",
		"\t\t\t*",
		"\t\tFROM",
		"\t\t\tReligions",
		"\t\tWHERE",
		"\t\t\tType = 'RELIGION_VAJRAYANA'",
		"\t);",
	].join("\n");
}

function buildCivilizationScaffoldLua(identity, primaryUnit, secondaryUnique) {
	const primaryUniqueComment = `${primaryUnit.displayName} unique unit`;
	const secondaryUniqueComment = `${secondaryUnique.displayName} ${secondaryUnique.kind} unique`;
	const uniqueLines = [
		`local civilizationType = GameInfoTypes.${identity.civType}`,
		`local leaderType = GameInfoTypes.${identity.leaderType}`,
		`local traitType = GameInfoTypes.${identity.traitType}`,
		`local primaryUniqueUnitType = GameInfoTypes.${primaryUnit.type}`,
	];

	if (secondaryUnique?.kind === "unit") {
		uniqueLines.push(`local secondaryUniqueUnitType = GameInfoTypes.${secondaryUnique.type}`);
	} else if (secondaryUnique?.kind === "building") {
		uniqueLines.push(`local secondaryUniqueBuildingType = GameInfoTypes.${secondaryUnique.type}`);
	} else if (secondaryUnique?.kind === "improvement") {
		uniqueLines.push(`local secondaryUniqueImprovementType = GameInfoTypes.${secondaryUnique.type}`);
		uniqueLines.push(`local secondaryUniqueBuildType = GameInfoTypes.${secondaryUnique.buildType}`);
	}

	return [
		"-- Utility function to check if player has trait",
		"function HasTrait(player, traitID)",
		"\tif Player.HasTrait then",
		"\t\treturn player:HasTrait(traitID)",
		"\telse",
		"\t\tlocal leaderRow = GameInfo.Leaders[player:GetLeaderType()]",
		"\t\tlocal leaderTypeName = leaderRow and leaderRow.Type",
		"\t\tlocal traitTypeName = GameInfo.Traits[traitID] and GameInfo.Traits[traitID].Type",
		"\t\tif leaderTypeName and traitTypeName then",
		'\t\t\tfor row in GameInfo.Leader_Traits("LeaderType = \'" .. leaderTypeName .. "\' AND TraitType = \'" .. traitTypeName .. "\'") do',
		"\t\t\t\treturn true",
		"\t\t\tend",
		"\t\tend",
		"\tend",
		"\treturn false",
		"end",
		"",
		...uniqueLines,
		"",
		"local function isActive(player)",
		"\treturn player and player:IsAlive() and player:GetCivilizationType() == civilizationType",
		"end",
		"",
		"local function isTraitActive(player)",
		"\treturn player and HasTrait(player, traitType)",
		"end",
		"",
		"-- TODO: Add the civilization ability logic here.",
		`-- TODO: Add the ${primaryUniqueComment} hooks here.`,
		secondaryUnique ? `-- TODO: Add the ${secondaryUniqueComment} hooks here.` : "-- TODO: Add a second unique later if the design changes.",
		"",
		"GameEvents.PlayerDoTurn.Add(function(iPlayer)",
		"\tlocal player = Players[iPlayer]",
		"\tif not isActive(player) or not isTraitActive(player) then",
		"\t\treturn",
		"\tend",
		"",
		"\t-- Placeholder execution point for UA logic.",
		"end)",
	].join("\n");
}

function buildCivilizationScaffoldLeaderSceneXml(identity) {
	return `<LeaderScene FallbackImage="${escapeXml(identity.leaderFallbackImage)}"/>`;
}

const starterFiles = [
	["game-defines", "Game defines", "Civilization, leader, trait, naming lists and unique rows."],
	["game-text", "Game text", "Add history, ability text, city names and spy names."],
	["art-defines", "Art defines", "Replace the example colors and atlas rows with your art settings."],
	["mod-support", "Mod support", "Optional compatibility with other mods."],
	["functions", "Functions", "Add your trait logic inside the Lua checks."],
	["leader-scene", "Leader scene", "Place the fallback DDS image beside the scene XML."],
];

export function starterModel(starter) {
	const { civ, leader, unit, kind, second, ids } = starter;
	const identity = createScaffoldIdentity(civ, leader, ids);
	const primary = buildScaffoldUnitRecord("primary", unit, identity.civSuffix, ids.unit);
	const secondary = buildScaffoldSecondaryUnique(identity, kind, second, ids.second);
	return { identity, primary, secondary };
}

export function starterFilesFor({ identity, primary, secondary }) {
	const zipEntries = buildCivilizationScaffoldZipEntries(identity, primary, secondary);
	const files = zipEntries
		.filter((entry) => !entry.name.endsWith("/"))
		.map(({ name, content }, index) => {
			const [id, tab, note] = starterFiles[index];
			return { path: name, code: content, language: name.split(".").at(-1), id, tab, note };
		});
	return { zipEntries, files };
}

export function leaderFiles(stem, leaderType, tuning) {
	return {
		files: [
			{
				id: "game-defines",
				tab: "Game defines",
				language: "sql",
				path: "Core/" + stem + "_GameDefines.sql",
				code: leaderProfileSql(leaderType, tuning),
				note: "Replace the BEGIN LEADER PROFILE through END LEADER PROFILE block. In an existing mod, apply this SQL after defining the leader.",
			},
		],
	};
}

function buildInsertBlock(normalizedCivilizationType, tableName, columnName, entries) {
	if (!entries.length) {
		return `-- Add ${columnName === "CityName" ? "city" : "spy"} names in the wizard to emit ${tableName} rows.`;
	}

	const lines = [`INSERT INTO ${tableName} (CivilizationType, ${columnName})`, "VALUES"];
	lines.push(
		entries
			.map(
				(entry, index) =>
					`\t('${escapeSqlLiteral(normalizedCivilizationType)}', '${escapeSqlLiteral(entry.tag)}')${index === entries.length - 1 ? ";" : ","}`,
			)
			.join("\n"),
	);
	return lines.join("\n");
}

export function namingFiles(scaffoldStemLabel, normalizedCivilizationType, cityEntries, spyEntries) {
	const textLines = ['<?xml version="1.0" encoding="utf-8" ?>', "<GameData>", "\t<Language_en_US>"];
	if (!cityEntries.length && !spyEntries.length) {
		textLines.push("\t\t<!--City Names-->");
		textLines.push("\t\t<!-- Add names in the generator to emit localization rows. -->");
		textLines.push("\t\t<!--Spy Names-->");
		textLines.push("\t\t<!-- Add names in the generator to emit localization rows. -->");
	} else {
		textLines.push("\t\t<!--City Names-->");
		for (const entry of cityEntries) {
			textLines.push(`\t\t<Row Tag="${escapeXml(entry.tag)}" Text="${escapeXml(entry.text)}" />`);
		}

		textLines.push("\t\t<!--Spy Names-->");
		for (const entry of spyEntries) {
			textLines.push(`\t\t<Row Tag="${escapeXml(entry.tag)}" Text="${escapeXml(entry.text)}" />`);
		}
	}

	textLines.push("\t</Language_en_US>", "</GameData>");

	return {
		files: [
			{
				id: "game-defines",
				tab: "Game defines",
				path: `Core/${scaffoldStemLabel}_GameDefines.sql`,
				language: "sql",
				code: [
					"-- City names",
					buildInsertBlock(normalizedCivilizationType, "Civilization_CityNames", "CityName", cityEntries),
					"",
					"-- Spy names",
					buildInsertBlock(normalizedCivilizationType, "Civilization_SpyNames", "SpyName", spyEntries),
				].join("\n"),
				note: "Replace the inserts between the matching CITY NAMES and SPY NAMES markers in GameDefines.sql.",
			},
			{
				id: "game-text",
				tab: "Game text",
				path: `Core/${scaffoldStemLabel}_GameText.xml`,
				language: "xml",
				code: textLines.join("\n"),
				note: "Copy only the Row elements into the matching CITY NAMES and SPY NAMES blocks inside Language_en_US.",
			},
		],
	};
}

function parseIntegerList(value, fallback = []) {
	const parsed = String(value || "")
		.split(",")
		.map((entry) => Number.parseInt(entry.trim(), 10))
		.filter((entry) => Number.isFinite(entry) && entry > 0);
	return parsed.length ? parsed : fallback;
}

function hexToRgbFraction(color, fallback = "#000000") {
	const normalized = String(color || fallback)
		.trim()
		.replace(/^#/, "");
	const expanded =
		normalized.length === 3
			? normalized
					.split("")
					.map((part) => `${part}${part}`)
					.join("")
			: normalized;
	if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
		return hexToRgbFraction(fallback, "#000000");
	}

	const value = Number.parseInt(expanded, 16);
	return {
		red: Number((((value >> 16) & 255) / 255).toFixed(2)),
		green: Number((((value >> 8) & 255) / 255).toFixed(2)),
		blue: Number(((value & 255) / 255).toFixed(2)),
	};
}

function rgbFractionToHsl({ red, green, blue }) {
	const max = Math.max(red, green, blue);
	const min = Math.min(red, green, blue);
	const lightness = (max + min) / 2;
	const delta = max - min;

	if (delta === 0) {
		return { hue: 0, saturation: 0, lightness: Math.round(lightness * 100) };
	}

	const saturation = delta / (1 - Math.abs(2 * lightness - 1));
	let hue;

	if (max === red) {
		hue = ((green - blue) / delta) % 6;
	} else if (max === green) {
		hue = (blue - red) / delta + 2;
	} else {
		hue = (red - green) / delta + 4;
	}

	return {
		hue: Math.round((hue * 60 + 360) % 360),
		saturation: Math.round(saturation * 100),
		lightness: Math.round(lightness * 100),
	};
}

export function parseHexColorValue(value) {
	const normalized = String(value || "")
		.trim()
		.replace(/^#/, "");
	if (!normalized) {
		return null;
	}
	const expanded =
		normalized.length === 3
			? normalized
					.split("")
					.map((part) => `${part}${part}`)
					.join("")
			: normalized;
	if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
		return null;
	}
	return `#${expanded.toLowerCase()}`;
}

function normalizeHexColorValue(value, fallback = "#000000") {
	return parseHexColorValue(value) || parseHexColorValue(fallback) || "#000000";
}

export function buildArtColorDisplay(value, fallback) {
	const hex = normalizeHexColorValue(value, fallback);
	const rgb = hexToRgbFraction(hex, fallback);
	const hsl = rgbFractionToHsl(rgb);
	return {
		hex,
		rgb: `rgb(${Math.round(rgb.red * 255)}, ${Math.round(rgb.green * 255)}, ${Math.round(rgb.blue * 255)})`,
		hsl: `hsl(${hsl.hue} ${hsl.saturation}% ${hsl.lightness}%)`,
	};
}

function buildArtIdentitySql(identity, art, fields) {
	const importedRows = art.useImported && art.imported.length ? art.imported : null;
	const primary = hexToRgbFraction(art.primary, "#1f4f99");
	const secondary = hexToRgbFraction(art.secondary, "#f4de9a");
	const iconSizes = parseIntegerList(art.sizes, DEFAULT_ICON_ATLAS_SIZES);
	const alphaSizes = parseIntegerList(art.alpha, DEFAULT_ALPHA_ATLAS_SIZES);
	const unitFlagSizes = parseIntegerList(art.flags, DEFAULT_UNIT_FLAG_ATLAS_SIZES);
	const uiSizes = parseIntegerList(art.uiSizes, [45, 64]);
	const atlasRows = Math.max(1, Number.parseInt(art.rows, 10) || 2);
	const atlasCols = Math.max(1, Number.parseInt(art.cols, 10) || 2);
	const lines = [
		leaderMusicSql(identity, fields.peace, fields.war),
		"",
		"-- Colors",
		"INSERT INTO",
		"\tColors (Type, Red, Green, Blue, Alpha)",
		"VALUES",
		`\t('${identity.secondaryColor}', ${primary.red}, ${primary.green}, ${primary.blue}, 1),`,
		`\t('${identity.primaryColor}', ${secondary.red}, ${secondary.green}, ${secondary.blue}, 1);`,
		"",
		"-- PlayerColors",
		"INSERT INTO",
		"\tPlayerColors (Type, PrimaryColor, SecondaryColor, TextColor)",
		"VALUES",
		`\t('${identity.playerColor}', '${identity.primaryColor}', '${identity.secondaryColor}', 'COLOR_PLAYER_WHITE_TEXT');`,
		"",
	];
	if (importedRows) {
		lines.push(buildDdsSql(importedRows));
		return lines.join("\n");
	}
	lines.push(
		"-- IconTextureAtlases",
		"-- Load GameDefines.sql first: the flag sheet width follows the registered unit flag offsets.",
		"INSERT INTO",
		"\tIconTextureAtlases (Atlas, IconSize, Filename, IconsPerRow, IconsPerColumn)",
		"VALUES",
	);
	const atlasRowsSql = [
		...alphaSizes.map((size) => atlasRow(identity, identity.alphaAtlas, "AlphaAtlas", size, 1, 1)),
		...iconSizes.map((size) => atlasRow(identity, identity.iconAtlas, "IconAtlas", size, atlasCols, atlasRows)),
		...unitFlagSizes.map((size) => unitFlagAtlasRow(identity, size)),
		...(art.ui ? uiSizes.map((size) => `\t('${identity.uiAtlas}', ${size}, '${identity.fileStem}_UIAtlas_${size}.dds', 1, 1)`) : []),
	];
	lines.push(`${atlasRowsSql.map((row, index) => `${row}${index === atlasRowsSql.length - 1 ? ";" : ","}`).join("\n")}`);
	return lines.join("\n");
}

export function artFiles({ identity, fields, unit, landmark }, art) {
	const code = [
		buildArtIdentitySql(identity, art, fields),
		...(art.unitArt ? [buildArtUnitSql(unit)] : []),
		...(art.landmarkArt ? [buildArtLandmarkSql(landmark)] : []),
	].join("\n\n");
	return {
		files: [
			{
				id: "art-defines",
				tab: "Art defines",
				language: "sql",
				path: "Core/" + identity.fileStem + "_ArtDefines.sql",
				code,
				note: "Replace the starter ArtDefines.sql with this file. Load it after GameDefines.sql.",
			},
		],
	};
}
