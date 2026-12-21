import { stripPrefix, normalizeIdentifier, normalizeKey, buildFileStem, normalizeDisplayName, sanitizeFileSegment, escapeXml, escapeSqlLiteral } from "./values.js";
import { baselineLeader, leaderProfileSql, personalityColumns } from "./leaderProfile.js";

const SCAFFOLD_CITY_PLACEHOLDER_COUNT = 30;
const SCAFFOLD_SPY_PLACEHOLDER_COUNT = 10;

export function needsExplicitId(name) {
	return Boolean(name?.trim()) && !normalizeIdentifier(name, "");
}

function idSource(name, explicit) {
	return needsExplicitId(name) ? explicit : name;
}

export function createScaffoldIdentity(scaffoldCivilizationName, scaffoldLeaderName, explicit = {}) {
	const civilizationName = normalizeDisplayName(scaffoldCivilizationName, "Custom Civilization");
	const leaderName = normalizeDisplayName(scaffoldLeaderName, "Custom Leader");
	const civType = normalizeKey(idSource(civilizationName, explicit.civ), "CIVILIZATION_", "CUSTOM_CIV");
	const leaderType = normalizeKey(idSource(leaderName, explicit.leader), "LEADER_", "CUSTOM_LEADER");
	const civSuffix = stripPrefix(civType, "CIVILIZATION_") || "CUSTOM_CIV";
	const leaderSuffix = stripPrefix(leaderType, "LEADER_") || "CUSTOM_LEADER";
	const civStem = buildFileStem(civSuffix);
	const leaderStem = buildFileStem(leaderSuffix);
	const fileStem = `${civStem}_${leaderStem}`;
	const folderName = `${sanitizeFileSegment(civilizationName, civStem)} (${sanitizeFileSegment(leaderName, leaderStem)})`;
	const traitType = `TRAIT_${civSuffix}_UA`;

	return {
		civilizationName,
		leaderName,
		civType,
		leaderType,
		civSuffix,
		leaderSuffix,
		civStem,
		leaderStem,
		fileStem,
		folderName,
		traitType,
		traitNameKey: `TXT_KEY_TRAIT_${civSuffix}_UA`,
		traitShortKey: `TXT_KEY_TRAIT_${civSuffix}_UA_SHORT`,
		civDescKey: `TXT_KEY_CIVILIZATION_${civSuffix}_DESC`,
		civShortKey: `TXT_KEY_CIVILIZATION_${civSuffix}_SHORT_DESC`,
		civAdjectiveKey: `TXT_KEY_CIVILIZATION_${civSuffix}_ADJECTIVE`,
		civPediaKey: `TXT_KEY_CIVILIZATION_${civSuffix}_PEDIA`,
		civPediaTag: `TXT_KEY_CIVILOPEDIA_CIVS_${civSuffix}`,
		leaderNameKey: `TXT_KEY_LEADER_${leaderSuffix}`,
		leaderPediaKey: `TXT_KEY_LEADER_${leaderSuffix}_PEDIA`,
		leaderCivilopediaTag: `TXT_KEY_CIVILOPEDIA_LEADERS_${leaderSuffix}`,
		dawnOfManKey: `TXT_KEY_CIV5_DAWN_${civSuffix}_TEXT`,
		iconAtlas: `${civSuffix}_ICON_ATLAS`,
		alphaAtlas: `${civSuffix}_ALPHA_ATLAS`,
		unitFlagAtlas: `${civSuffix}_UNIT_FLAG_ATLAS`,
		playerColor: `PLAYERCOLOR_${civSuffix}`,
		primaryColor: `COLOR_PLAYER_${civSuffix}_ICON`,
		secondaryColor: `COLOR_PLAYER_${civSuffix}_BACKGROUND`,
		leaderSceneFile: `${leaderStem}_Scene.xml`,
		leaderFallbackImage: `${leaderStem}_Diplo.dds`,
		mapImage: `Art/Maps/Map_${fileStem}.dds`,
		dawnImage: `DOM_${fileStem}.dds`,
	};
}

export function buildScaffoldUnitRecord(kind, displayName, civSuffix, explicitId) {
	const safeName = normalizeDisplayName(displayName, kind === "primary" ? "Unique Unit" : "Second Unique Unit");
	const nameSuffix = normalizeIdentifier(idSource(safeName, explicitId), kind === "primary" ? "UNIQUE_UNIT" : "SECOND_UNIQUE_UNIT");
	const type = `UNIT_${civSuffix}_${nameSuffix}`;
	const defaults = kind === "primary" ? { baseType: "UNIT_SWORDSMAN", unitClassType: "UNITCLASS_SWORDSMAN" } : { baseType: "UNIT_ARCHER", unitClassType: "UNITCLASS_ARCHER" };

	return {
		kind: "unit",
		portrait: kind === "primary" ? 2 : 3,
		flag: kind === "primary" ? 0 : 1,
		displayName: safeName,
		type,
		baseType: defaults.baseType,
		unitClassType: defaults.unitClassType,
		nameKey: `TXT_KEY_${type}`,
		helpKey: `TXT_KEY_${type}_HELP`,
		strategyKey: `TXT_KEY_${type}_STRATEGY`,
		pediaKey: `TXT_KEY_CIV5_${type}_TEXT`,
	};
}

export function buildScaffoldSecondaryUnique(identity, scaffoldSecondUniqueType, scaffoldSecondUniqueName, explicitId) {
	if (scaffoldSecondUniqueType === "unit") {
		return buildScaffoldUnitRecord("secondary", scaffoldSecondUniqueName, identity.civSuffix, explicitId);
	}

	const safeName = normalizeDisplayName(scaffoldSecondUniqueName, "Second Unique");
	const nameSuffix = normalizeIdentifier(idSource(safeName, explicitId), "SECOND_UNIQUE");

	if (scaffoldSecondUniqueType === "building") {
		const type = `BUILDING_${identity.civSuffix}_${nameSuffix}`;
		return {
			kind: "building",
			displayName: safeName,
			type,
			baseType: "BUILDING_MONUMENT",
			buildingClassType: "BUILDINGCLASS_MONUMENT",
			nameKey: `TXT_KEY_${type}`,
			helpKey: `TXT_KEY_${type}_HELP`,
			strategyKey: `TXT_KEY_${type}_STRATEGY`,
			pediaKey: `TXT_KEY_CIV5_${type}_TEXT`,
		};
	}

	const type = `IMPROVEMENT_${identity.civSuffix}_${nameSuffix}`;
	return {
		kind: "improvement",
		displayName: safeName,
		type,
		baseType: "IMPROVEMENT_TRADING_POST",
		buildType: `BUILD_${identity.civSuffix}_${nameSuffix}`,
		baseBuildType: "BUILD_TRADING_POST",
		nameKey: `TXT_KEY_${type}`,
		helpKey: `TXT_KEY_${type}_HELP`,
		pediaKey: `TXT_KEY_CIV5_${type}_TEXT`,
	};
}

function buildNumberedTags(prefix, count) {
	return Array.from({ length: count }, (_, index) => `${prefix}_${String(index + 1).padStart(2, "0")}`);
}

export function stockScaffoldIds(schema) {
	const tables = new Set(["Civilizations", "Leaders", "Traits", "Units", "Buildings", "Improvements", "Builds", "Colors", "PlayerColors", "IconTextureAtlases"]);
	return new Set(schema.tables.filter(t => tables.has(t.name)).flatMap(t => t.rows.map(row => row.Type ?? row.Atlas)));
}

export function nameIdError(name, explicitId) {
	if (!name?.trim()) return "Enter a name.";
	if (needsExplicitId(name) && !/^[a-z0-9]+(?:_[a-z0-9]+)*$/i.test(explicitId?.trim() || "")) {
		return "Enter a database ID using A-Z, numbers, or underscores between words.";
	}
	return "";
}

export function scaffoldInputErrors(civName, leaderName, unitName, kind, secondName, stock, explicit = {}) {
	const civ = createScaffoldIdentity(civName, leaderName, explicit);
	const unit = buildScaffoldUnitRecord("primary", unitName, civ.civSuffix, explicit.unit);
	const second = buildScaffoldSecondaryUnique(civ, kind, secondName, explicit.second);
	const errors = {};
	for (const [field, name, ids] of [
		["civ", civName, [civ.civType, civ.traitType, civ.playerColor, civ.primaryColor, civ.secondaryColor, civ.iconAtlas, civ.alphaAtlas, civ.unitFlagAtlas]],
		["leader", leaderName, [civ.leaderType]], ["unit", unitName, [unit.type]], ["second", secondName, [second.type, second.buildType]],
	]) {
		const conflict = ids.find(id => id && stock?.has(id));
		const error = nameIdError(name, explicit[field]);
		if (error) errors[field] = error;
		else if (conflict) errors[field] = `BNW already uses ${conflict}. Choose a different name or ID.`;
	}
	if (unitName?.trim() && secondName?.trim() && unit.type === second.type) {
		errors.unit = errors.second = `Both units generate ${unit.type}. Rename one of them.`;
	}
	return errors;
}

function buildScaffoldCityInsertBlock(identity) {
	const tags = buildNumberedTags(`TXT_KEY_CITY_NAME_${identity.civSuffix}`, SCAFFOLD_CITY_PLACEHOLDER_COUNT);
	return [
		"INSERT INTO Civilization_CityNames (CivilizationType, CityName)",
		"VALUES",
		tags.map((tag, index) => `\t('${escapeSqlLiteral(identity.civType)}', '${tag}')${index === tags.length - 1 ? ";" : ","}`).join("\n"),
	].join("\n");
}

function buildScaffoldSpyInsertBlock(identity) {
	const tags = buildNumberedTags(`TXT_KEY_SPY_NAME_${identity.civSuffix}`, SCAFFOLD_SPY_PLACEHOLDER_COUNT);
	return [
		"INSERT INTO Civilization_SpyNames (CivilizationType, SpyName)",
		"VALUES",
		tags.map((tag, index) => `\t('${escapeSqlLiteral(identity.civType)}', '${tag}')${index === tags.length - 1 ? ";" : ","}`).join("\n"),
	].join("\n");
}

function copyRows(table, key, source, target, columns) {
	return `INSERT INTO ${table} (${key}, ${columns})\nSELECT '${target}', ${columns} FROM ${table} WHERE ${key} = '${source}';`;
}

export function copyUnitSupportSql(source, target) {
	return [
		["Unit_AITypes", "UnitAIType"], ["Unit_ClassUpgrades", "UnitClassType"], ["Unit_Flavors", "FlavorType, Flavor"],
		["Unit_ResourceQuantityRequirements", "ResourceType, Cost"], ["Unit_FreePromotions", "PromotionType"],
		["UnitGameplay2DScripts", "SelectionSound, FirstSelectionSound"],
	].map(([table, columns]) => copyRows(table, "UnitType", source, target, columns)).join("\n\n");
}

export function unitSql(identity, u) {
	const stats = "Class, CombatClass, PrereqTech, Combat, RangedCombat, Range, Cost, FaithCost, RequiresFaithPurchaseEnabled, Moves, DefaultUnitAI, Domain, MilitarySupport, MilitaryProduction, Pillage, ObsoleteTech, GoodyHutUpgradeUnitClass, HurryCostModifier, AdvancedStartCost, XPValueAttack, XPValueDefense, Conscription, UnitArtInfo, MoveRate";
	return [
		`-- Unique unit based on ${u.baseType}; change its inherited stats or promotions below.`,
		`INSERT INTO Units (Type, Description, Help, Civilopedia, Strategy, UnitFlagAtlas, UnitFlagIconOffset, IconAtlas, PortraitIndex, ${stats})\n` +
			`SELECT '${u.type}', '${u.nameKey}', '${u.helpKey}', '${u.pediaKey}', '${u.strategyKey}', '${identity.unitFlagAtlas}', ${u.flag}, '${identity.iconAtlas}', ${u.portrait},\n\t${stats}\nFROM Units WHERE Type = '${u.baseType}';`,
		`INSERT INTO Civilization_UnitClassOverrides (CivilizationType, UnitClassType, UnitType)\nVALUES ('${identity.civType}', '${u.unitClassType}', '${u.type}');`,
		copyUnitSupportSql(u.baseType, u.type),
	].join("\n\n");
}

function buildingSql(identity, u) {
	const stats = "BuildingClass, Cost, GoldMaintenance, PrereqTech, ArtDefineTag, MinAreaSize, NeverCapture, NukeImmune, ConquestProb, HurryCostModifier, FreeStartEra";
	return [
		`-- Unique building based on ${u.baseType}.`,
		`INSERT INTO Buildings (Type, Description, Help, Civilopedia, Strategy, IconAtlas, PortraitIndex, ${stats})\n` +
			`SELECT '${u.type}', '${u.nameKey}', '${u.helpKey}', '${u.pediaKey}', '${u.strategyKey}', '${identity.iconAtlas}', 3,\n\t${stats}\nFROM Buildings WHERE Type = '${u.baseType}';`,
		`INSERT INTO Civilization_BuildingClassOverrides (CivilizationType, BuildingClassType, BuildingType)\nVALUES ('${identity.civType}', '${u.buildingClassType}', '${u.type}');`,
		copyRows("Building_Flavors", "BuildingType", u.baseType, u.type, "FlavorType, Flavor"),
		copyRows("Building_YieldChanges", "BuildingType", u.baseType, u.type, "YieldType, Yield"),
	].join("\n\n");
}

export function improvementSql(identity, u) {
	return [
		`-- Civ-only improvement based on ${u.baseType}; the Worker action retains the stock button.`,
		"INSERT INTO Improvements (Type, Description, Help, Civilopedia, IconAtlas, PortraitIndex, CivilizationType, SpecificCivRequired, ArtDefineTag, PillageGold, CreatedByGreatPerson)\n" +
			`SELECT '${u.type}', '${u.nameKey}', '${u.helpKey}', '${u.pediaKey}', '${identity.iconAtlas}', 3, '${identity.civType}', 1, ArtDefineTag, PillageGold, CreatedByGreatPerson\nFROM Improvements WHERE Type = '${u.baseType}';`,
		"INSERT INTO Builds (Type, ImprovementType, Description, Help, PrereqTech, Time, Recommendation, OrderPriority, EntityEvent, IconIndex, IconAtlas)\n" +
			`SELECT '${u.buildType}', '${u.type}', '${u.nameKey}', '${u.helpKey}', PrereqTech, Time, Recommendation, OrderPriority, EntityEvent, IconIndex, IconAtlas\nFROM Builds WHERE Type = '${u.baseBuildType}';`,
		copyRows("Unit_Builds", "BuildType", u.baseBuildType, u.buildType, "UnitType"),
		copyRows("BuildFeatures", "BuildType", u.baseBuildType, u.buildType, "FeatureType, PrereqTech, Time, Production, Cost, Remove"),
		...[
			["Improvement_ValidTerrains", "TerrainType"], ["Improvement_Yields", "YieldType, Yield"],
			["Improvement_TechYieldChanges", "TechType, YieldType, Yield"], ["Policy_ImprovementYieldChanges", "PolicyType, YieldType, Yield"],
			["Improvement_Flavors", "FlavorType, Flavor"],
		].map(([table, columns]) => copyRows(table, "ImprovementType", u.baseType, u.type, columns)),
	].join("\n\n");
}

export function buildCivilizationScaffoldGameDefinesSql(identity, primaryUnit, secondaryUnique) {
	const templateCivilizationType = "CIVILIZATION_AZTEC";
	return [
		"-- Civilization Starter generated by CMC",
		"-- Replace template rows, art references, and placeholder values before shipping.",
		`-- Template civ for cloning: ${templateCivilizationType}`,
		"",
		"INSERT INTO Traits (Type, Description, ShortDescription)",
		"VALUES",
		`\t('${identity.traitType}', '${identity.traitNameKey}', '${identity.traitShortKey}');`,
		"",
		`INSERT INTO Leaders (Type, Description, Civilopedia, CivilopediaTag, ArtDefineTag, IconAtlas, PortraitIndex, ${personalityColumns.join(", ")})`,
		`SELECT '${identity.leaderType}', '${identity.leaderNameKey}', '${identity.leaderPediaKey}', '${identity.leaderCivilopediaTag}', '${identity.leaderSceneFile}', '${identity.iconAtlas}', 1,`,
		`\t${personalityColumns.join(", ")} FROM Leaders WHERE Type = '${baselineLeader}';`,
		"",
		leaderProfileSql(identity.leaderType),
		"",
		"INSERT INTO Leader_Traits (LeaderType, TraitType)",
		"VALUES",
		`\t('${identity.leaderType}', '${identity.traitType}');`,
		"",
		"-- Stock Aztec city and unit art styles are intentional fallbacks.",
		`-- Supply ${identity.mapImage} and ${identity.dawnImage}; leave narration unset until recorded.`,
		"INSERT INTO",
		"\tCivilizations (Type, Description, ShortDescription, Adjective, Civilopedia, CivilopediaTag, DefaultPlayerColor, ArtDefineTag, ArtStyleType, ArtStyleSuffix, ArtStylePrefix, PortraitIndex, IconAtlas, AlphaIconAtlas, MapImage, DawnOfManQuote, DawnOfManImage, DawnOfManAudio, SoundtrackTag)",
		"SELECT",
		`\t'${identity.civType}', '${identity.civDescKey}', '${identity.civShortKey}', '${identity.civAdjectiveKey}', '${identity.civPediaKey}', '${identity.civPediaTag}', '${identity.playerColor}', ArtDefineTag, ArtStyleType, ArtStyleSuffix, ArtStylePrefix,`,
		`\t0, '${identity.iconAtlas}', '${identity.alphaAtlas}', '${identity.mapImage}', '${identity.dawnOfManKey}', '${identity.dawnImage}', NULL, '${identity.civStem.toUpperCase()}'`,
		"FROM Civilizations",
		`WHERE Type = '${templateCivilizationType}';`,
		"",
		"INSERT INTO Civilization_Leaders (CivilizationType, LeaderheadType)",
		"VALUES",
		`\t('${identity.civType}', '${identity.leaderType}');`,
		"",
		"-- Starter free rows copied from a normal civ shell",
		"INSERT INTO",
		"\tCivilization_FreeBuildingClasses (CivilizationType, BuildingClassType)",
		"SELECT",
		`\t'${identity.civType}',`,
		"\tBuildingClassType",
		"FROM",
		"\tCivilization_FreeBuildingClasses",
		"WHERE",
		`\tCivilizationType = '${templateCivilizationType}';`,
		"",
		"INSERT INTO",
		"\tCivilization_FreeTechs (CivilizationType, TechType)",
		"SELECT",
		`\t'${identity.civType}',`,
		"\tTechType",
		"FROM",
		"\tCivilization_FreeTechs",
		"WHERE",
		`\tCivilizationType = '${templateCivilizationType}';`,
		"",
		"INSERT INTO",
		"\tCivilization_FreeUnits (CivilizationType, UnitClassType, Count, UnitAIType)",
		"SELECT",
		`\t'${identity.civType}',`,
		"\tUnitClassType,",
		"\tCount,",
		"\tUnitAIType",
		"FROM",
		"\tCivilization_FreeUnits",
		"WHERE",
		`\tCivilizationType = '${templateCivilizationType}';`,
		"",
		"-- BEGIN CITY NAMES",
		buildScaffoldCityInsertBlock(identity),
		"-- END CITY NAMES",
		"",
		"-- BEGIN SPY NAMES",
		buildScaffoldSpyInsertBlock(identity),
		"-- END SPY NAMES",
		"",
		unitSql(identity, primaryUnit),
		"",
		secondaryUnique.kind === "unit" ? unitSql(identity, secondaryUnique) : secondaryUnique.kind === "building" ? buildingSql(identity, secondaryUnique) : improvementSql(identity, secondaryUnique),
	].join("\n");
}

export function buildCivilizationScaffoldArtSql(identity, secondaryUnique) {
	const flagColumns = secondaryUnique.kind === "unit" ? 2 : 1;
	const sheets = [
		[identity.iconAtlas, "IconAtlas", atlasSizes.IconAtlas, 2, 2],
		[identity.alphaAtlas, "AlphaAtlas", atlasSizes.AlphaAtlas, 1, 1],
		[identity.unitFlagAtlas, "UnitFlagAtlas", atlasSizes.UnitFlagAtlas, flagColumns, 1],
	];
	return [
		"-- Placeholder art and color registration",
		"-- Add the DDS files later; the starter only registers the expected names.",
		"-- Portrait sheet (2 x 2, row order): 0 civilization, 1 leader, 2 first unique, 3 second unique.",
		flagColumns === 2 ? "-- Flags (2 x 1): first unit on the left, second unit on the right." : "-- Flag (1 x 1): first unit only.",
		"",
		"INSERT INTO Colors (Type, Red, Green, Blue, Alpha)",
		"VALUES",
		`\t('${identity.primaryColor}', 0.85, 0.85, 0.85, 1.0),`,
		`\t('${identity.secondaryColor}', 0.25, 0.25, 0.25, 1.0);`,
		"",
		"INSERT INTO PlayerColors (Type, PrimaryColor, SecondaryColor, TextColor)",
		"VALUES",
		`\t('${identity.playerColor}', '${identity.primaryColor}', '${identity.secondaryColor}', 'COLOR_PLAYER_WHITE_TEXT');`,
		"",
		"INSERT INTO IconTextureAtlases (Atlas, IconSize, Filename, IconsPerRow, IconsPerColumn)",
		"VALUES",
		sheets.flatMap(([atlas, filename, sizes, cols, rows]) => sizes.map(size =>
			atlasRow(identity, atlas, filename, size, cols, rows)
		)).join(",\n") + ";",
	].join("\n");
}

export const atlasSizes = {
	IconAtlas: [256, 128, 80, 64, 48, 45, 32, 24],
	AlphaAtlas: [128, 80, 64, 48, 32, 24, 16],
	UnitFlagAtlas: [32, 128],
};

export function atlasRow(identity, atlas, sheet, size, columns, rows) {
	return `\t('${atlas}', ${size}, '${identity.civStem}_${sheet}_${size}.dds', ${columns}, ${rows})`;
}

export function unitFlagAtlasRow(identity, size) {
	const atlas = identity.unitFlagAtlas;
	const columns = `(SELECT COALESCE(MAX(UnitFlagIconOffset), 0) + 1 FROM Units WHERE UnitFlagAtlas = '${atlas}')`;
	return atlasRow(identity, atlas, "UnitFlagAtlas", size, columns, 1);
}

export function buildCivilizationScaffoldGameTextXml(identity, primaryUnit, secondaryUnique) {
	const secondaryCommentLabel = secondaryUnique.kind === "unit" ? "SECOND UNIQUE UNIT" : secondaryUnique.kind === "building" ? "SECOND UNIQUE BUILDING" : "SECOND UNIQUE IMPROVEMENT";
	const names = new Map([
		[identity.civDescKey, identity.civilizationName], [identity.civShortKey, identity.civilizationName],
		[identity.civAdjectiveKey, identity.civilizationName], [`${identity.civPediaTag}_HEADING_1`, "History"],
		[identity.leaderNameKey, identity.leaderName], [identity.leaderCivilopediaTag, identity.leaderName],
		[`${identity.leaderCivilopediaTag}_NAME`, identity.leaderName],
		[primaryUnit.nameKey, primaryUnit.displayName], [secondaryUnique.nameKey, secondaryUnique.displayName],
	]);
	const sections = [
		{
			comment: "CIVILIZATION",
			rows: [identity.civAdjectiveKey, identity.civDescKey, identity.civShortKey, identity.civPediaKey, `${identity.civPediaTag}_HEADING_1`, `${identity.civPediaTag}_TEXT_1`],
		},
		{
			comment: "TRAIT",
			rows: [identity.traitNameKey, identity.traitShortKey],
		},
		{
			comment: "LEADER",
			rows: [identity.leaderNameKey, identity.leaderPediaKey, identity.leaderCivilopediaTag],
		},
		{
			comment: "LEADER CIVILOPEDIA",
			rows: [
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_NAME`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_LIVED`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_SUBTITLE`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TITLES_1`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_HEADING_1`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TEXT_1`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_HEADING_2`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TEXT_2`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_HEADING_3`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TEXT_3`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_HEADING_4`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TEXT_4`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_HEADING_5`,
				`TXT_KEY_CIVILOPEDIA_LEADERS_${identity.leaderSuffix}_TEXT_5`,
			],
		},
		{
			comment: "FIRST UNIQUE UNIT",
			rows: [primaryUnit.nameKey, primaryUnit.helpKey, primaryUnit.strategyKey, primaryUnit.pediaKey],
		},
		{
			comment: secondaryCommentLabel,
			rows: [secondaryUnique.nameKey, secondaryUnique.helpKey, ...(secondaryUnique.strategyKey ? [secondaryUnique.strategyKey] : []), secondaryUnique.pediaKey],
		},
		{
			comment: "CITY NAMES",
			rows: buildNumberedTags(`TXT_KEY_CITY_NAME_${identity.civSuffix}`, SCAFFOLD_CITY_PLACEHOLDER_COUNT),
		},
		{
			comment: "COLONIAL CITY NAMES",
			rows: [`TXT_KEY_COLONY_NAME_${identity.civSuffix}_01`],
		},
		{
			comment: "SPY NAMES",
			rows: buildNumberedTags(`TXT_KEY_SPY_NAME_${identity.civSuffix}`, SCAFFOLD_SPY_PLACEHOLDER_COUNT),
		},
		{
			comment: "DOM",
			rows: [identity.dawnOfManKey],
		},
	];

	const lines = ['<?xml version="1.0" encoding="utf-8" ?>', "<GameData>", "    <Language_en_US>"];
	for (const section of sections) {
		const naming = ["CITY NAMES", "SPY NAMES"].includes(section.comment);
		lines.push(`        <!-- ${naming ? "BEGIN " : ""}${section.comment} -->`);
		for (const tag of section.rows) {
			lines.push(`        <Row Tag="${escapeXml(tag)}">`);
			lines.push(`            <Text>${escapeXml(names.get(tag) ?? "")}</Text>`);
			lines.push("        </Row>");
		}
		if (naming) lines.push(`        <!-- END ${section.comment} -->`);
	}
	lines.push("    </Language_en_US>", "", "    <!-- Custom diplomacy: uncomment one complete block and fill in its Text. Leave unused responses commented for stock dialogue. -->");
	for (const [suffix, response = suffix] of [
		["FIRSTGREETING", "FIRST_GREETING"], ["DEFEATED"], ["ATTACKED_HOSTILE"],
		["DEC_FRIENDSHIP", "WORK_WITH_US"], ["DENOUNCE", "WORK_AGAINST_SOMEONE"], ["DENOUNCE_FRIEND", "AI_DOF_BACKSTAB"],
		["DOW_GENERIC"], ["EXPANSION_SERIOUS_WARNING"], ["GREETING_HOSTILE_HELLO"], ["GREETING_NEUTRAL_HELLO"],
		["GREETING_POLITE_HELLO"], ["HOSTILE_AGGRESSIVE_MILITARY_WARNING"],
	]) {
		const tag = `TXT_KEY_LEADER_${identity.leaderSuffix}_${suffix}_1`;
		lines.push("    <!--", "    <Language_en_US>", `        <Row Tag="${tag}"><Text></Text></Row>`, "    </Language_en_US>",
			"    <Diplomacy_Responses>", `        <Row LeaderType="${identity.leaderType}" ResponseType="RESPONSE_${response}" Response="${tag}" Bias="1" />`,
			"    </Diplomacy_Responses>", "    -->");
	}
	lines.push("</GameData>");

	return lines.join("\n");
}
