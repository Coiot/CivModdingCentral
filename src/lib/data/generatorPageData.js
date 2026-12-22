import { luaHref, referenceSlug, schemaHref } from "../utils/siteLinks.js";
import { leaderProfileSql } from "../generators/leaderProfile.js";

export const snippetLanguageFilters = [
	{ id: "all", label: "All" },
	{ id: "lua", label: "Lua" },
	{ id: "sql", label: "SQL" },
	{ id: "xml", label: "XML" },
	{ id: "text", label: "Text" },
	{ id: "ini", label: "INI" },
];

export const normalizeSnippetLanguage = (language = "text") => {
	const normalized = String(language).trim().toLowerCase();
	if (normalized === "txt") {
		return "text";
	}
	return normalized || "text";
};

export const exampleSupportsLanguage = (example, activeLanguage = "all") => {
	if (!example || activeLanguage === "all") {
		return Boolean(example);
	}

	const files = example.files?.length ? example.files : [example];
	return files.some((file) => normalizeSnippetLanguage(file?.language || example.language) === activeLanguage);
};

const linkToSchema = (table, note, tab = "columns") => ({
	label: table,
	href: schemaHref(table, tab),
	note,
});

const linkToLua = (label, entryId, dataset, note, hash = "") => ({
	label,
	href: luaHref(entryId, dataset, hash),
	note,
});

const linkToPage = (label, href, note, options = {}) => ({
	label,
	href: href === "/pattern-library" ? "/pattern-library?pattern=" + referenceSlug(label) : href,
	note,
	...options,
});

// const snippetRoleLead = (path, language) => {
// 	const normalizedLanguage = normalizeSnippetLanguage(language);
// 	const normalizedPath = String(path).toLowerCase();
// 	const extension = normalizedPath.split(".").pop() || "";

// 	if (normalizedLanguage === "sql") {
// 		if (normalizedPath.includes("/audio/")) {
// 			return "This SQL file registers the audio database rows and links.";
// 		}

// 		if (normalizedPath.includes("/art/")) {
// 			return "This SQL file registers the art rows that point at imported assets.";
// 		}

// 		if (normalizedPath.includes("/debug/")) {
// 			return "This SQL file is a minimal database probe for proving the file loaded.";
// 		}

// 		if (normalizedPath.includes("/compatibility/")) {
// 			return "This SQL file holds the compatibility patch rows for the external dependency.";
// 		}

// 		if (normalizedPath.includes("/civilizations/") || normalizedPath.includes("/leaders/")) {
// 			return "This SQL file wires the civ, leader, trait, or naming rows into the game database.";
// 		}

// 		if (normalizedPath.includes("/policies/")) {
// 			return "This SQL file defines the policy rows, joins, and payload tables for the unlock.";
// 		}

// 		if (normalizedPath.includes("/units/")) {
// 			return "This SQL file creates or patches the unit rows, class links, and promotions for the pattern.";
// 		}

// 		if (normalizedPath.includes("/buildings/")) {
// 			return "This SQL file creates the building rows and effect tables the pattern depends on.";
// 		}

// 		return "This SQL file is the database payload that creates or patches the gameplay rows.";
// 	}

// 	if (normalizedLanguage === "xml") {
// 		if (normalizedPath.includes("/text/")) {
// 			return "This XML file carries the localized strings the player sees in names, tooltips, and notifications.";
// 		}

// 		if (normalizedPath.includes("/art/")) {
// 			return "This XML file points Civ V at art defs, atlases, or scene assets referenced elsewhere.";
// 		}

// 		return "This XML file handles declarative data wiring that complements the recipe.";
// 	}

// 	if (normalizedLanguage === "lua") {
// 		if (normalizedPath.includes("/ui/") || normalizedPath.includes("/overrides/") || normalizedPath.startsWith("ui/")) {
// 			return "This Lua file runs in the UI context, so it controls panels, addins, or overrides.";
// 		}

// 		if (normalizedPath.includes("/shared/") || normalizedPath.includes("/utilities/")) {
// 			return "This Lua file is a reusable helper module other scripts include rather than a hook on its own.";
// 		}

// 		if (normalizedPath.includes("/config/")) {
// 			return "This Lua file centralizes feature flags or config lookups that other scripts branch on.";
// 		}

// 		if (normalizedPath.includes("/gameplay/")) {
// 			return "This Lua file is the gameplay execution layer: it listens for events and applies the scripted effect.";
// 		}

// 		return "This Lua file is the scripted logic layer for the recipe.";
// 	}

// 	if (extension === "modinfo") {
// 		return "This manifest file tells Civ V which files to import, expose through VFS, and load.";
// 	}

// 	if (normalizedLanguage === "ini" || extension === "ini") {
// 		return "This config file is where you flip the feature on, off, or into a safer debug mode.";
// 	}

// 	if (normalizedPath.includes("/logs/")) {
// 		return "This checklist helps you validate load order and read the right logs before changing code again.";
// 	}

// 	if (normalizedPath.includes("/docs/") || normalizedPath.includes("/project/") || normalizedLanguage === "text") {
// 		return "This reference note is a compact decision guide or checklist for the pattern.";
// 	}

// 	return "Use this file as the supporting reference for the pattern.";
// };

const friendlySnippetNote = (path, language, note = "") => {
	const cleanedNote = String(note).trim();
	if (!cleanedNote) {
		return "";
	}

	return `${cleanedNote}`;
};

const SCAFFOLD_STEM_PLACEHOLDER = "<Civ_Leader>";
const SCAFFOLD_GAME_DEFINES_PATH = `Core/${SCAFFOLD_STEM_PLACEHOLDER}_GameDefines.sql`;
const SCAFFOLD_GAME_TEXT_PATH = `Core/${SCAFFOLD_STEM_PLACEHOLDER}_GameText.xml`;
const SCAFFOLD_ART_DEFINES_PATH = `Core/${SCAFFOLD_STEM_PLACEHOLDER}_ArtDefines.sql`;
const SCAFFOLD_MOD_SUPPORT_PATH = `Core/${SCAFFOLD_STEM_PLACEHOLDER}_ModSupport.sql`;
const SCAFFOLD_FUNCTIONS_PATH = `Lua/${SCAFFOLD_STEM_PLACEHOLDER}_Functions.lua`;

const normalizeScaffoldSnippetPath = (path, language = "") => {
	const normalizedPath = String(path ?? "")
		.trim()
		.replace(/\\/g, "/");
	if (!normalizedPath) {
		return normalizedPath;
	}

	if (normalizedPath.includes("/Core/") || normalizedPath.includes("/Lua/") || normalizedPath.includes("/UI/") || normalizedPath.includes("/Audio/") || normalizedPath.includes("/Art/")) {
		return normalizedPath;
	}

	const fileName = normalizedPath.split("/").pop() ?? normalizedPath;
	const normalizedLanguage = String(language ?? "")
		.trim()
		.toLowerCase();
	const lowerPath = normalizedPath.toLowerCase();
	if (lowerPath.endsWith(".modinfo")) return normalizedPath;

	if (
		normalizedPath === SCAFFOLD_GAME_DEFINES_PATH ||
		normalizedPath === SCAFFOLD_GAME_TEXT_PATH ||
		normalizedPath === SCAFFOLD_ART_DEFINES_PATH ||
		normalizedPath === SCAFFOLD_MOD_SUPPORT_PATH ||
		normalizedPath === SCAFFOLD_FUNCTIONS_PATH
	) {
		return normalizedPath;
	}

	if (normalizedPath.startsWith("Core/")) {
		if (lowerPath.includes("gametext") || lowerPath.includes("text")) {
			return SCAFFOLD_GAME_TEXT_PATH;
		}
		if (lowerPath.includes("artdefine") || lowerPath.includes("art")) {
			return SCAFFOLD_ART_DEFINES_PATH;
		}
		if (lowerPath.includes("modsupport") || lowerPath.includes("support")) {
			return SCAFFOLD_MOD_SUPPORT_PATH;
		}
		return SCAFFOLD_GAME_DEFINES_PATH;
	}

	if (normalizedPath.startsWith("Lua/")) {
		if (normalizedPath.startsWith("Lua/UI/") || normalizedPath.startsWith("Lua/Overrides/")) {
			return `UI/${fileName}`;
		}
		return normalizedPath;
	}

	if (normalizedPath.startsWith("UI/")) {
		return `UI/${fileName}`;
	}

	if (normalizedPath.startsWith("Audio/")) {
		return `Audio/${fileName}`;
	}

	if (normalizedPath.startsWith("Art/")) {
		return normalizedPath;
	}

	if (normalizedPath.startsWith("Project/")) {
		return fileName;
	}

	if (normalizedPath.startsWith("Lua/UI/") || normalizedPath.startsWith("Lua/Overrides/") || normalizedPath.startsWith("UI/")) {
		return `UI/${fileName}`;
	}

	if (normalizedPath.startsWith("Lua/")) {
		return SCAFFOLD_FUNCTIONS_PATH;
	}

	if (normalizedPath.startsWith("Audio/")) {
		return `Audio/${fileName}`;
	}

	if (normalizedPath.startsWith("XML/Art/")) {
		return SCAFFOLD_ART_DEFINES_PATH;
	}

	if (normalizedPath.startsWith("Art/")) {
		return `Art/${fileName}`;
	}

	if (normalizedPath.startsWith("SQL/")) {
		if (lowerPath.includes("art")) {
			return SCAFFOLD_ART_DEFINES_PATH;
		}
		if (lowerPath.includes("support")) {
			return SCAFFOLD_MOD_SUPPORT_PATH;
		}
		return SCAFFOLD_GAME_DEFINES_PATH;
	}

	if (normalizedPath.startsWith("XML/")) {
		return SCAFFOLD_GAME_TEXT_PATH;
	}

	if (normalizedPath.startsWith("Config/")) {
		return fileName;
	}

	if (normalizedLanguage === "lua") {
		return SCAFFOLD_FUNCTIONS_PATH;
	}

	if (normalizedLanguage === "sql") {
		return SCAFFOLD_GAME_DEFINES_PATH;
	}

	if (normalizedLanguage === "xml") {
		return SCAFFOLD_GAME_TEXT_PATH;
	}

	if (normalizedLanguage === "ini") {
		return fileName;
	}

	return normalizedPath;
};

const snippetFile = (path, language, code, note = "", label = "") => {
	const normalizedPath = normalizeScaffoldSnippetPath(path, language);
	return {
		sourcePath: path,
		key: `${normalizedPath}::${String(path ?? "").trim() || String(label ?? "").trim() || String(language ?? "").trim()}`,
		path: normalizedPath,
		language,
		code,
		note: friendlySnippetNote(path, language, note),
		label,
	};
};

export const recipeLaunchRecipes = [
	{
		title: "Dummy Building Scaffold",
		category: "core-data",
		when: "Define a hidden building to control a city bonus from Lua.",
		replace: "Give the class, building and text keys your own names. Choose the yield and the building gated by the Lua check.",
		mistake: "Keep its class separate. Only include the text file when your rows use its localization keys.",
		test: "Check the Buildings row, grant one copy in a test city, then remove it and compare production.",
		focus: "Hidden proxy setup",
		status: "First Batch",
		copy: "A dummy building gives a city a bonus without appearing in its production menu. In this example, a city with the building gains 1 Production and can build Barracks. Giving the dummy its own building class keeps those effects separate from other buildings.",
		deliverables: [
			"A row in “BuildingClasses” and a matching row in “Buildings” for the hidden building.",
			"A “Building_YieldChanges” row if you want the Production bonus.",
			"A Lua check using “CityCanConstruct” to require the dummy building before a city can build Barracks.",
		],
		example: {
			title: "Hidden building scaffold",
			summary:
				"Modders use dummy buildings as invisible proxies: Lua, decisions, policies, or other gameplay rules add the building behind the scenes, then the game applies whatever effect tables are attached to that building row. Use a dedicated class, keep the row unbuildable, and only add text if the building appears to the player.",
			files: [
				snippetFile(
					"SQL/Buildings/DummyBuilding.sql",
					"sql",
					"INSERT INTO BuildingClasses (Type, DefaultBuilding, Description)\nVALUES\n\t('BUILDINGCLASS_CMC_DUMMY_GARRISON', 'BUILDING_CMC_DUMMY_GARRISON', 'TXT_KEY_BUILDING_CMC_DUMMY_GARRISON');\n\nINSERT INTO Buildings\n\t(Type, BuildingClass, Cost, FaithCost, GreatWorkCount, NeverCapture, NukeImmune, ConquestProb, Description, Help)\nVALUES\n\t('BUILDING_CMC_DUMMY_GARRISON', 'BUILDINGCLASS_CMC_DUMMY_GARRISON', -1, -1, -1, 1, 1, 0, 'TXT_KEY_BUILDING_CMC_DUMMY_GARRISON', 'TXT_KEY_BUILDING_CMC_DUMMY_GARRISON_HELP');\n\nINSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nVALUES\n\t('BUILDING_CMC_DUMMY_GARRISON', 'YIELD_PRODUCTION', 1);",
					"Dedicated building class plus the dummy building row in SQL. This keeps the structural database work in the format most mods prefer for inserts and patches.",
				),
				snippetFile(
					"XML/Text/DummyBuildingText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag=\"TXT_KEY_BUILDING_CMC_DUMMY_GARRISON\" Text=\"Hidden Garrison State\" />\n\t\t<Row Tag=\"TXT_KEY_BUILDING_CMC_DUMMY_GARRISON_HELP\" Text=\"Internal proxy building used for gated city effects.\" />\n\t</Language_en_US>\n</GameData>',
					"Only needed when the dummy row references description or help keys or when you want a visible debug label during testing.",
				),
				snippetFile(
					"Lua/Gameplay/DummyBuildingChecks.lua",
					"lua",
					"local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_GARRISON\nlocal iTarget = GameInfoTypes.BUILDING_BARRACKS\n\nGameEvents.CityCanConstruct.Add(function(iPlayer, iCity, eBuilding)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCity = pPlayer and pPlayer:GetCityByID(iCity)\n\tif pCity and eBuilding == iTarget then\n\t\treturn pCity:GetNumBuilding(iDummy) > 0\n\tend\n\treturn true\nend)",
					"Easy validation pattern that checks whether the hidden proxy is currently present on a city before another effect unlocks.",
				),
			],
		},
		touchpoints: [
			linkToSchema("BuildingClasses", "Dummy buildings with sensitive effects should usually own a dedicated class so the game resolves the intended hidden proxy row.", "rows"),
			linkToSchema("Buildings", "Keep the dummy row unbuildable and explicitly tied to its class so you add it indirectly instead of letting players construct it.", "rows"),
			linkToSchema("Building_YieldChanges", "One example payload table that turns the hidden proxy into a real city effect once the dummy building is present.", "rows"),
			linkToSchema("Civilization_BuildingClassOverrides", "Only use overrides when a civ needs a different member of the same dummy class.", "rows"),
			linkToLua("City:GetNumBuilding", "city-getnumbuilding-178", "methods", "Fast check for whether the hidden proxy is active on the city."),
			linkToLua("GameEvents.CityCanConstruct", "game-event-citycanconstruct-22", "gameEvents", "Typical gate hook for testing whether the hidden proxy should unlock another action."),
			linkToPage("Dynamic Dummy Building Updater", "/pattern-library", "Natural next step when the hidden proxy stops being static and starts syncing with changing city state."),
			linkToPage(
				"Dummy Policy / Dummy Building Tradeoff",
				"/pattern-library",
				"Use this to decide whether a hidden policy should affect the whole empire or a dummy building should affect one city.",
			),
		],
	},
	{
		title: "Trait / Leader / Civ Wiring",
		category: "core-data",
		when: "Connect a new civilization to its leader and trait.",
		replace: "Set the civilization, leader and trait IDs to match the rows in your mod. Supply the trait description and short name.",
		mistake: "A valid trait row alone gives no civilization its effect.",
		test: "Follow both joins from your civilization ID to its trait and test a second civilization as a control.",
		focus: "Core civ package joins",
		status: "First Batch",
		copy: "Wire a custom trait into the actual leader and civilization package instead of stopping at the “Traits” row. This is the repetitive join work almost every civ mod has to repeat before any trait effect actually reaches gameplay.",
		deliverables: [
			"Trait definition plus one starter trait effect table.",
			"“Leader_Traits” and “Civilization_Leaders” link rows that actually wire the trait into the civ package.",
			"Matching game text for the trait name and help copy.",
		],
		example: {
			title: "Trait + civ package scaffold",
			summary: "Define the trait, attach it to the leader, then attach the leader to the civilization so the effect chain is complete.",
			files: [
				snippetFile(
					"SQL/Civilizations/MaritimeCompactTrait.sql",
					"sql",
					"INSERT INTO Traits (Type, Description, ShortDescription)\nVALUES\n\t('TRAIT_CMC_MARITIME_COMPACT', 'TXT_KEY_TRAIT_CMC_MARITIME_COMPACT', 'TXT_KEY_TRAIT_CMC_MARITIME_COMPACT_SHORT');\n\nINSERT INTO Trait_YieldChanges (TraitType, YieldType, Yield)\nVALUES\n\t('TRAIT_CMC_MARITIME_COMPACT', 'YIELD_GOLD', 1);\n\nINSERT INTO Leader_Traits (LeaderType, TraitType)\nVALUES\n\t('LEADER_CMC_NAVARCH', 'TRAIT_CMC_MARITIME_COMPACT');\n\nINSERT INTO Civilization_Leaders (CivilizationType, LeaderheadType)\nVALUES\n\t('CIVILIZATION_CMC_ATLAS', 'LEADER_CMC_NAVARCH');",
					"Minimal trait package showing the row that defines the trait, one effect table, and the two joins that actually bind it to a civ.",
				),
				snippetFile(
					"XML/Text/MaritimeCompactTraitText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_TRAIT_CMC_MARITIME_COMPACT" Text="Maritime Compact" />\n\t\t<Row Tag="TXT_KEY_TRAIT_CMC_MARITIME_COMPACT_SHORT" Text="+1 [ICON_GOLD] Gold from coastal trade starters." />\n\t</Language_en_US>\n</GameData>',
					"Trait text companion file so the trait row does not ship with unresolved text keys.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Traits", "Core trait row where the trait key and text references start.", "rows"),
			linkToSchema("Trait_YieldChanges", "One of the common starter effect tables for custom trait bonuses.", "rows"),
			linkToSchema("Leader_Traits", "Join table that binds the trait to a leader.", "rows"),
			linkToSchema("Civilization_Leaders", "Join table that makes the civilization actually use the leader carrying the trait.", "rows"),
			linkToSchema("Leaders", "Validate that the target leader row already exists before wiring the trait.", "rows"),
			{
				label: "Civilization Starter",
				href: "/template-generators?generator=civilization-starter",
				note: "Use the template generator when you want these core trait, leader, and civ joins emitted as part of a full civ starter bundle instead of wiring them by hand.",
			},
		],
	},
	{
		title: "Unique Replacement Setup",
		category: "core-data",
		when: "Give a civilization a replacement for a standard unit.",
		replace: "Choose the original unit and its class together. Set your replacement’s stats, portrait index and text keys.",
		mistake: "Keep the original unit class when you change the type.",
		test: "Open production for the target civilization and a neighbor. Only the target should see the replacement.",
		focus: "UU / UB overrides",
		status: "First Batch",
		copy: "Clone a base unit or building, wire it into the civilization override table, and attach any free promotions or text keys in one pass. This is one of the most repeated bits of civ modding.",
		deliverables: [
			"Base row pattern for a unique unit or building.",
			"“Civilization_UnitClassOverrides” or “Civilization_BuildingClassOverrides” rows.",
			"Optional free promotion and text scaffolding for the replacement row.",
		],
		example: {
			title: "Unique unit replacement scaffold",
			summary: "Clone the base unit with SQL “SELECT”, then override the civ’s unit class link and attach any starter promotion rows.",
			files: [
				snippetFile(
					"SQL/Civilizations/AtlasLongbow.sql",
					"sql",
					"INSERT INTO Units\n\t(Type, Class, CombatClass, PrereqTech, Combat, RangedCombat, Range, Cost, Moves, DefaultUnitAI, Domain, Description, Help, Civilopedia, Strategy, MilitarySupport, MilitaryProduction, Pillage, ObsoleteTech, GoodyHutUpgradeUnitClass, XPValueAttack, XPValueDefense, UnitArtInfo, UnitFlagAtlas, UnitFlagIconOffset, IconAtlas, PortraitIndex)\nSELECT\n\t'UNIT_CMC_ATLAS_LONGBOW', Class, CombatClass, PrereqTech, Combat + 1, RangedCombat + 2, Range, Cost, Moves, DefaultUnitAI, Domain,\n\t'TXT_KEY_UNIT_CMC_ATLAS_LONGBOW', 'TXT_KEY_UNIT_CMC_ATLAS_LONGBOW_HELP', 'TXT_KEY_CIV5_UNIT_CMC_ATLAS_LONGBOW_TEXT', Strategy,\n\tMilitarySupport, MilitaryProduction, Pillage, ObsoleteTech, GoodyHutUpgradeUnitClass, XPValueAttack, XPValueDefense,\n\tUnitArtInfo, UnitFlagAtlas, UnitFlagIconOffset, IconAtlas, PortraitIndex\nFROM Units\nWHERE Type = 'UNIT_ARCHER';\n\nINSERT INTO Civilization_UnitClassOverrides (CivilizationType, UnitClassType, UnitType)\nVALUES\n\t('CIVILIZATION_CMC_ATLAS', 'UNITCLASS_ARCHER', 'UNIT_CMC_ATLAS_LONGBOW');\n\nINSERT INTO Unit_FreePromotions (UnitType, PromotionType)\nVALUES\n\t('UNIT_CMC_ATLAS_LONGBOW', 'PROMOTION_DRILL_1');",
					"Copy a base unit, register the civilization’s replacement, and optionally give it a free promotion.",
				),
				snippetFile(
					"XML/Text/AtlasLongbowText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_UNIT_CMC_ATLAS_LONGBOW" Text="Atlas Longbow" />\n\t\t<Row Tag="TXT_KEY_UNIT_CMC_ATLAS_LONGBOW_HELP" Text="A ranged replacement with stronger opening volleys." />\n\t\t<Row Tag="TXT_KEY_CIV5_UNIT_CMC_ATLAS_LONGBOW_TEXT" Text="TODO: Add Civilopedia entry." />\n\t</Language_en_US>\n</GameData>',
					"Text file for the replacement row after the SQL clone swaps the description and help keys.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Base table for cloning and retuning the replacement row.", "rows"),
			linkToSchema("UnitClasses", "Validate the class being overridden before attaching the unique row.", "rows"),
			linkToSchema("Civilization_UnitClassOverrides", "Core civ override table for unique units.", "rows"),
			linkToSchema("Civilization_BuildingClassOverrides", "Same pattern when the replacement is a unique building instead of a unit.", "rows"),
			linkToSchema("Unit_FreePromotions", "Starter place to attach a free promotion to the replacement unit.", "rows"),
			{
				label: "Civilization Starter",
				href: "/template-generators?generator=civilization-starter",
				note: "The template generator already lays out the civ unique base; use this recipe when you want to deepen or customize the replacement rows beyond the starter output.",
			},
		],
	},
	{
		title: "Promotion Chain Setup",
		category: "core-data",
		when: "Require an earlier promotion before a later one becomes available.",
		replace: "Name both promotions and update the prerequisite, combat class and Lua gate together.",
		mistake: "Check the allowed combat classes as well as the promotion prerequisite.",
		test: "Level an eligible unit twice and compare the choices before and after the first promotion.",
		focus: "Promotion trees",
		status: "First Batch",
		copy: "Define a custom promotion line, restrict it to the correct unit combats, optionally seed it onto a unit, and add a Lua gate when the normal promotion path needs extra rules.",
		deliverables: [
			"Promotion rows with text keys and basic metadata.",
			"“UnitPromotions_UnitCombats” and optional “Unit_FreePromotions” wiring.",
			"Lua veto pattern for promotions that need custom rules beyond the database tables.",
		],
		example: {
			title: "Two step promotion chain",
			summary: "Define promotions in SQL and use join tables to restrict them by combat class. Add Lua only for rules the database cannot express.",
			files: [
				snippetFile(
					"SQL/Units/VolleyPromotionChain.sql",
					"sql",
					"INSERT INTO UnitPromotions (Type, Description, Help, Sound, CannotBeChosen)\nVALUES\n\t('PROMOTION_CMC_VOLLEY_I', 'TXT_KEY_PROMOTION_CMC_VOLLEY_I', 'TXT_KEY_PROMOTION_CMC_VOLLEY_I_HELP', 'AS2D_IF_LEVELUP', 0),\n\t('PROMOTION_CMC_VOLLEY_II', 'TXT_KEY_PROMOTION_CMC_VOLLEY_II', 'TXT_KEY_PROMOTION_CMC_VOLLEY_II_HELP', 'AS2D_IF_LEVELUP', 0);\n\nINSERT INTO UnitPromotions_UnitCombats (PromotionType, UnitCombatType)\nVALUES\n\t('PROMOTION_CMC_VOLLEY_I', 'UNITCOMBAT_ARCHER'),\n\t('PROMOTION_CMC_VOLLEY_II', 'UNITCOMBAT_ARCHER');\n\nINSERT INTO Unit_FreePromotions (UnitType, PromotionType)\nVALUES\n\t('UNIT_CMC_ATLAS_LONGBOW', 'PROMOTION_CMC_VOLLEY_I');",
					"A promotion chain with combat class restrictions and an optional free promotion for a custom unit.",
				),
				snippetFile(
					"XML/Text/VolleyPromotionText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_PROMOTION_CMC_VOLLEY_I" Text="Volley I" />\n\t\t<Row Tag="TXT_KEY_PROMOTION_CMC_VOLLEY_I_HELP" Text="+10% ranged strength when attacking from open terrain." />\n\t\t<Row Tag="TXT_KEY_PROMOTION_CMC_VOLLEY_II" Text="Volley II" />\n\t\t<Row Tag="TXT_KEY_PROMOTION_CMC_VOLLEY_II_HELP" Text="+15% ranged strength when attacking from open terrain." />\n\t</Language_en_US>\n</GameData>',
					"Promotion text should ship with the promotion rows so help text is visible immediately in-game.",
				),
				snippetFile(
					"Lua/Gameplay/PromotionGate.lua",
					"lua",
					"GameEvents.CanHavePromotion.Add(function(iPlayer, iUnit, ePromotion)\n\tif ePromotion == GameInfoTypes.PROMOTION_CMC_VOLLEY_II then\n\t\tlocal pPlayer = Players[iPlayer]\n\t\tlocal pUnit = pPlayer and pPlayer:GetUnitByID(iUnit)\n\t\treturn pUnit and pUnit:GetExperience() >= 30\n\tend\n\treturn true\nend)",
					"Promotion veto hook for chains that need scenario or experience checks beyond the normal database links.",
				),
			],
		},
		touchpoints: [
			linkToSchema("UnitPromotions", "Core promotion rows, text keys, and visible metadata.", "rows"),
			linkToSchema("UnitPromotions_UnitCombats", "Restrict the promotion to the correct combat classes.", "rows"),
			linkToSchema("Unit_FreePromotions", "Seed the chain onto a specific unit when it should start with the first promotion.", "rows"),
			linkToLua("GameEvents.CanHavePromotion", "game-event-canhavepromotion-5", "gameEvents", "Gate promotions when the database rows alone are not enough."),
		],
	},
	{
		title: "SaveData Cooldown / Once Per City / Once Per Player",
		category: "state-safety",
		when: "Prevent a reward from repeating within a turn or after a reload.",
		replace: "Use a save key unique to this mod. Set the delay in turns and the reward given to the capital.",
		mistake: "Include both owner and city IDs when the limit is per city.",
		test: "Trigger twice in one turn, reload, then advance a turn. Check the reward count at each step.",
		focus: "Persistent state",
		status: "First Batch",
		copy: "Persist turn markers and scoped keys so a reward, trigger, or scripted effect only fires once per turn, once per city, or once per player instead of retriggering every time the hook runs.",
		deliverables: [
			"Namespaced save keys for player and city scope.",
			"Turn-based cooldown checks using “Game.GetGameTurn()”.",
			"An example that grants a reward once per turn or once per city.",
		],
		example: {
			title: "One reward per city each turn",
			summary: "Store the last processed turn per city, then bail early if the effect already fired this turn.",
			files: [
				snippetFile(
					"Lua/Shared/Cooldowns.lua",
					"lua",
					'local ModData = Modding.OpenSaveData()\nlocal KEY_PREFIX = "CMC_MyMod_"\n\nlocal function cityKey(iPlayer, iCity, suffix)\n\treturn string.format("%sP%d_C%d_%s", KEY_PREFIX, iPlayer, iCity, suffix)\nend\n\nlocal function canProcessCityThisTurn(iPlayer, iCity, suffix)\n\tlocal turn = Game.GetGameTurn()\n\tlocal key = cityKey(iPlayer, iCity, suffix)\n\treturn (ModData.GetValue(key) or -1) ~= turn\nend\n\nlocal function markCityProcessed(iPlayer, iCity, suffix)\n\tModData.SetValue(cityKey(iPlayer, iCity, suffix), Game.GetGameTurn())\nend\n\nCMCCooldowns = {\n\tcanProcessCityThisTurn = canProcessCityThisTurn,\n\tmarkCityProcessed = markCityProcessed,\n}',
					"Store cooldowns by player, city, and turn so each city can claim its reward only once per turn.",
				),
				snippetFile(
					"Lua/Gameplay/CapitalTurnReward.lua",
					"lua",
					'include("Cooldowns")\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pCapital then\n\t\treturn\n\tend\n\tif not CMCCooldowns.canProcessCityThisTurn(iPlayer, pCapital:GetID(), "CapitalReward") then\n\t\treturn\n\tend\n\n\tCMCCooldowns.markCityProcessed(iPlayer, pCapital:GetID(), "CapitalReward")\n\tprint("[CMC_MyMod] Granted capital reward on turn", Game.GetGameTurn(), "for player", iPlayer)\nend)',
					"Award a bonus to the capital once per turn and save the last turn it was granted.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Run a check once each turn."),
			linkToLua("Game.GetGameTurn", "game-getgameturn-80", "methods", "Record the last turn you processed to prevent duplicate rewards."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Use the capital as the target when a reward applies to just one city."),
			linkToPage("Once per Trigger Guard", "/pattern-library", "Use this alongside saved cooldown keys when the same gameplay event can fire multiple times inside one broader action."),
			linkToPage("Table Saver / Loader for SaveData", "/pattern-library", "Step up to this when one or two flat keys turn into a real structured state bundle."),
		],
	},
	{
		title: "Policy / Branch Attachment",
		category: "core-data",
		when: "Attach a policy to an existing branch and define its effects.",
		replace: "Choose the policy branch, grid position and prerequisite. Match the name and help keys in your text file.",
		mistake: "Use the branch type in the policy row and the policy type in effect rows.",
		test: "Adopt the policy in a test game and compare the affected yield with the previous turn.",
		focus: "Policy package wiring",
		status: "Common Recipe",
		copy: "Attach a new policy to the right branch, wire its prereqs, and add the actual gameplay payload rows that make the policy matter once unlocked.",
		deliverables: [
			"Policy row with branch placement and text keys.",
			"Prereq links and starter effect rows such as coastal yields or free promotions.",
			"Attach policies without editing several policy tables by hand each time.",
		],
		example: {
			title: "Coastal policy attachment",
			summary: "Start with the “Policies” row, wire it to a branch, then add the actual payload tables that the unlock should grant.",
			files: [
				snippetFile(
					"SQL/Policies/TidalDoctrine.sql",
					"sql",
					"INSERT INTO Policies (Type, Description, Civilopedia, Help, PolicyBranchType, GridX, GridY, CultureCost)\nVALUES\n\t('POLICY_CMC_TIDAL_DOCTRINE', 'TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE', 'TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE_PEDIA', 'TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE_HELP', 'POLICY_BRANCH_EXPLORATION', 2, 1, -1);\n\nINSERT INTO Policy_PrereqPolicies (PolicyType, PrereqPolicy)\nVALUES\n\t('POLICY_CMC_TIDAL_DOCTRINE', 'POLICY_NAVIGATION_SCHOOL');\n\nINSERT INTO Policy_CoastalCityYieldChanges (PolicyType, YieldType, Yield)\nVALUES\n\t('POLICY_CMC_TIDAL_DOCTRINE', 'YIELD_GOLD', 2);\n\nINSERT INTO Policy_FreePromotionUnitCombats (PolicyType, PromotionType, UnitCombatType)\nVALUES\n\t('POLICY_CMC_TIDAL_DOCTRINE', 'PROMOTION_DRILL_1', 'UNITCOMBAT_MELEE');",
					"Branch placement, prereq, city yield payload, and optional promotion payload in one file.",
				),
				snippetFile(
					"XML/Text/TidalDoctrineText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE" Text="Tidal Doctrine" />\n\t\t<Row Tag="TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE_HELP" Text="+2 [ICON_GOLD] Gold in coastal cities and free Drill I for melee recruits." />\n\t\t<Row Tag="TXT_KEY_POLICY_CMC_TIDAL_DOCTRINE_PEDIA" Text="TODO: Add policy history and strategy text." />\n\t</Language_en_US>\n</GameData>',
					"Text rows for the policy name, help text, and Civilopedia entry.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Policies", "Core policy row with branch placement, text keys, and grid position.", "rows"),
			linkToSchema("PolicyBranchTypes", "Validate the branch receiving the new policy.", "rows"),
			linkToSchema("Policy_PrereqPolicies", "Attach prerequisite policy links without editing the branch manually.", "rows"),
			linkToSchema("Policy_CoastalCityYieldChanges", "Start here to give coastal cities policy bonuses.", "rows"),
			linkToSchema("Policy_FreePromotionUnitCombats", "Attach a promotion payload to selected unit combats.", "rows"),
			linkToPage("Free Promotion From Building / Policy / Trait", "/pattern-library", "Use this when a policy also affects combat classes or promotions."),
		],
	},
	{
		title: "Decision / Event Reward",
		category: "rewards-feedback",
		when: "Grant several benefits when a technology becomes available.",
		replace: "Set the trigger technology, unit type and notification keys. Change the reward in the grant function.",
		mistake: "Decide which team members qualify before giving the reward.",
		test: "Research the target technology and check the granted benefits and notification once, including after reload.",
		focus: "Reward scripting",
		status: "Common Recipe",
		copy: "Bundle the common ‘if condition passes, grant X’ workflow: yields, units, hidden buildings, cooldown markers, and a notification so the player knows the reward actually fired.",
		deliverables: [
			"Starter reward hook with a clear trigger and release path.",
			"Grant gold, spawn a unit, or apply an effect through a hidden building.",
			"Cooldown persistence plus notification text in one repeatable scaffold.",
		],
		example: {
			title: "Tech reward payload",
			summary: "Use a tech trigger as the condition, then grant a mixed reward payload only once when the state flips on.",
			files: [
				snippetFile(
					"Lua/Gameplay/TechRewardPayload.lua",
					"lua",
					'include("Cooldowns")\nlocal iRewardUnit = GameInfoTypes.UNIT_ARCHER\nlocal iRewardBuilding = GameInfoTypes.BUILDING_CMC_DUMMY_GARRISON\nlocal iRewardTech = GameInfoTypes.TECH_WRITING\n\nGameEvents.TeamSetHasTech.Add(function(eTeam, eTech, bValue)\n\tif not bValue or eTech ~= iRewardTech then\n\t\treturn\n\tend\n\n\tfor iPlayer = 0, GameDefines.MAX_CIV_PLAYERS - 1 do\n\t\tlocal pPlayer = Players[iPlayer]\n\t\tif pPlayer and pPlayer:IsAlive() and pPlayer:GetTeam() == eTeam then\n\t\t\tlocal pCapital = pPlayer:GetCapitalCity()\n\t\t\tif pCapital and CMCCooldowns.canProcessCityThisTurn(iPlayer, pCapital:GetID(), \"WritingReward\") then\n\t\t\t\tCMCCooldowns.markCityProcessed(iPlayer, pCapital:GetID(), \"WritingReward\")\n\t\t\t\tpPlayer:ChangeGold(100)\n\t\t\t\tpCapital:SetNumRealBuilding(iRewardBuilding, 1)\n\t\t\t\tpPlayer:InitUnit(iRewardUnit, pCapital:GetX(), pCapital:GetY())\n\t\t\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, Locale.ConvertTextKey(\"TXT_KEY_NOTIFICATION_CMC_WRITING_REWARD\"), Locale.ConvertTextKey(\"TXT_KEY_NOTIFICATION_CMC_WRITING_REWARD_SHORT\"), pCapital:GetX(), pCapital:GetY())\n\t\t\tend\n\t\tend\n\tend\nend)',
					"Mixed reward payload showing a real trigger, persistent cooldown, dummy building grant, unit spawn, and player notification.",
				),
				snippetFile(
					"XML/Text/TechRewardPayloadText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_NOTIFICATION_CMC_WRITING_REWARD" Text="Writing unlocked your scripted reward package." />\n\t\t<Row Tag="TXT_KEY_NOTIFICATION_CMC_WRITING_REWARD_SHORT" Text="Scripted Reward" />\n\t</Language_en_US>\n</GameData>',
					"Notification text for the reward payload so the player can see the grant resolve in-game.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.TeamSetHasTech", "game-event-teamsethastech-81", "gameEvents", "Reliable trigger when the reward is tied to a tech unlock."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Common anchor city when the reward resolves to one city."),
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Surface the resolved reward to the player."),
			linkToSchema("Buildings", "Hidden reward markers usually land through a dummy building row.", "rows"),
			linkToSchema("Units", "Spawned rewards still need valid unit rows and text.", "rows"),
			linkToPage("Cooldown + Notification Combo", "/pattern-library", "Use this to save the trigger state and notify the player when the effect fires."),
			linkToPage("Unit Spawn Workflow", "/pattern-library", "Natural companion when the reward package includes a spawned unit that needs setup beyond one bare “InitUnit” call."),
			linkToPage(
				"Dummy Building Scaffold",
				"/pattern-library",
				"Use this first when the reward package includes a hidden building proxy and the building row itself still needs to be scaffolded.",
			),
		],
	},
	{
		title: "SQL Merge / Delete Pattern",
		category: "core-data",
		when: "Patch rows that may already be supplied by another mod.",
		replace: "Target a specific building and yield. Narrow every WHERE clause before running a delete.",
		mistake: "Match every identifying column before deleting an existing row.",
		test: "Load with and without the other mod and query the patched rows in each database.",
		focus: "Compatibility SQL",
		status: "Common Recipe",
		copy: "Use safe compatibility SQL patterns when you need to patch base game, DLC, or modded rows without assuming every referenced row exists in every load order.",
		deliverables: [
			"“UPDATE”, “DELETE”, and “INSERT OR REPLACE” starter patterns.",
			"“WHERE EXISTS” acts as a safety check against missing rows or missing DLC content.",
			"A compact reference for compatibility edits that do not rely on blind row replacement.",
		],
		example: {
			title: "Compatibility patch block",
			summary: "Guard changes with “WHERE EXISTS”, patch existing rows with “UPDATE”, and remove conflicting rows explicitly when needed.",
			files: [
				snippetFile(
					"SQL/Compatibility/BalancePatch.sql",
					"sql",
					"UPDATE Buildings\nSET Cost = Cost + 15\nWHERE Type = 'BUILDING_WATERMILL';\n\nINSERT OR REPLACE INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nSELECT 'BUILDING_WATERMILL', 'YIELD_FOOD', 3\nWHERE EXISTS (SELECT 1 FROM Buildings WHERE Type = 'BUILDING_WATERMILL');\n\nDELETE FROM Unit_FreePromotions\nWHERE UnitType = 'UNIT_ARCHER'\n\tAND PromotionType = 'PROMOTION_DRILL_1'\n\tAND EXISTS (SELECT 1 FROM Units WHERE Type = 'UNIT_ARCHER');\n\nINSERT INTO Civilization_UnitClassOverrides (CivilizationType, UnitClassType, UnitType)\nSELECT 'CIVILIZATION_CMC_ATLAS', 'UNITCLASS_ARCHER', 'UNIT_CMC_ATLAS_LONGBOW'\nWHERE EXISTS (SELECT 1 FROM Civilizations WHERE Type = 'CIVILIZATION_CMC_ATLAS')\n\tAND EXISTS (SELECT 1 FROM Units WHERE Type = 'UNIT_CMC_ATLAS_LONGBOW');",
					"Check for existing rows before updating, deleting, or merging data.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Buildings", "Common first patch target for compatibility adjustments.", "rows"),
			linkToSchema("Building_YieldChanges", "Typical merge table when patching building effects.", "rows"),
			linkToSchema("Unit_FreePromotions", "Common delete target when compatibility requires removing inherited bonuses.", "rows"),
			linkToSchema("Civilization_UnitClassOverrides", "Guard civ override inserts so they only run when both the civ and replacement row exist.", "rows"),
		],
	},
	{
		title: "Unit Spawn Helper",
		category: "units-promotions",
		when: "Create a unit at a capital or at a plot chosen by another helper.",
		replace: "Choose a unit and promotion. Pass a player and the intended spawn location to the helper.",
		mistake: "Check the returned unit before assigning a name or promotion.",
		test: "Try a valid destination and a missing one. Check for an extra unit after each call.",
		variants: ["Capital spawn", "Chosen plot"],
		focus: "Spawn + setup",
		status: "Common Recipe",
		copy: "Resolve the destination city or plot, spawn a unit, apply the starter setup, and notify the player. This pattern gets rewritten constantly in event rewards, decisions, scenarios, and unique mechanics.",
		deliverables: [
			"Spawn pattern anchored to a city or known plot.",
			"Optional setup steps for damage, experience, promotions, and naming.",
			"Notification stub so the spawned unit is visible to the player immediately.",
		],
		example: {
			title: "Spawn helper variants",
			summary: "Start at the capital for a fixed destination. Use the second example if you already picked a safe tile.",
			files: [
				snippetFile(
					"Lua/Gameplay/SpawnRewardUnit.lua",
					"lua",
					'local iUnitType = GameInfoTypes.UNIT_ARCHER\nlocal iPromotion = GameInfoTypes.PROMOTION_DRILL_1\nlocal iPlayer = Game.GetActivePlayer()\nlocal pPlayer = Players[iPlayer]\nlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\nif pPlayer and pCapital then\n\tlocal pUnit = pPlayer:InitUnit(iUnitType, pCapital:GetX(), pCapital:GetY())\n\tif pUnit then\n\t\tpUnit:SetExperience(15)\n\t\tpUnit:SetDamage(10)\n\t\tpUnit:SetHasPromotion(iPromotion, true)\n\t\tpUnit:SetName(\"Atlas Vanguard\")\n\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, \"A reward unit has been deployed in your capital.\", \"Reinforcements Arrived\", pCapital:GetX(), pCapital:GetY())\n\tend\nend',
					"Set the unit’s position, experience, promotion, and name, then notify the player.",
				),
				snippetFile(
					"Lua/Gameplay/SpawnRewardUnitOnPlot.lua",
					"lua",
					'local iUnitType = GameInfoTypes.UNIT_ARCHER\n\nlocal function spawnOnResolvedPlot(pPlayer, pPlot)\n\tif not pPlayer or not pPlot then\n\t\treturn nil\n\tend\n\tlocal pUnit = pPlayer:InitUnit(iUnitType, pPlot:GetX(), pPlot:GetY())\n\tif pUnit then\n\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, \"A reward unit arrived on the chosen plot.\", \"Reinforcements Arrived\", pPlot:GetX(), pPlot:GetY())\n\tend\n\treturn pUnit\nend',
					"Use this version when another helper has already found a legal plot. It creates the unit and notifies the player.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Stable city anchor for spawn helpers and reward units."),
			linkToLua("Player:InitUnit", "player-initunit-614", "methods", "Both versions use this method to create the unit at a city or a chosen plot."),
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Notify the player once the unit is actually spawned."),
			linkToSchema("Units", "Validate the spawned unit row and text keys.", "rows"),
			linkToSchema("UnitPromotions", "Promotion rows the helper may seed onto the spawned unit.", "rows"),
			linkToPage("Plot Search Pattern", "/pattern-library", "Useful companion when the spawn helper should consume a resolved legal plot instead of assuming the city tile is always safe."),
			{
				label: "Unit Created Post-Spawn Setup",
				href: "/pattern-library",
				note: "Natural follow-up when every spawned unit needs the same normalization pass for promotions, naming, or tracked state.",
			},
		],
	},
	{
		title: "Building Grant / Remove Lua Helper",
		category: "city-event-hooks",
		when: "Keep a city’s hidden building in sync with a changing condition.",
		replace: "Set the hidden building IDs and the condition for adding or clearing a copy.",
		mistake: "Always handle the transition back to zero copies.",
		test: "Compare two cities with opposite conditions and run the update twice.",
		variants: ["Coastal bonus", "Occupation cleanup"],
		focus: "City building state",
		status: "Common Recipe",
		copy: "Check each city and add or remove a dummy building as its conditions change. For example, a bonus might apply only to the capital, coastal cities, or cities that follow a religion.",
		deliverables: [
			"City loop pattern for syncing hidden or visible buildings.",
			"Clear condition block for grants versus removals.",
			"A check that removes hidden buildings when a city no longer qualifies.",
		],
		example: {
			title: "Grant or remove variants",
			summary: "Use the same check to add a building when a city qualifies or remove it after a change in occupation or puppet status.",
			files: [
				snippetFile(
					"Lua/Gameplay/SyncCoastalDummy.lua",
					"lua",
					"local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_GARRISON\n\nlocal function syncCity(pCity)\n\tif not pCity then\n\t\treturn\n\tend\n\tlocal shouldHave = pCity:IsCoastal(10) and not pCity:IsPuppet()\n\tpCity:SetNumRealBuilding(iDummy, shouldHave and 1 or 0)\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tsyncCity(pCity)\n\tend\nend)",
					"Loop through cities and update their hidden buildings as conditions change.",
				),
				snippetFile(
					"Lua/Gameplay/ClearOccupiedDummy.lua",
					"lua",
					"local iDummy = GameInfoTypes.BUILDING_CMC_OCCUPATION_PROXY\n\nlocal function syncOccupiedState(pCity)\n\tif not pCity then\n\t\treturn\n\tend\n\tlocal shouldHave = pCity:IsOccupied() and not pCity:IsPuppet()\n\tpCity:SetNumRealBuilding(iDummy, shouldHave and 1 or 0)\nend",
					"Use this version to remove hidden buildings when a city changes hands or its occupation ends.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Simple recurring sync hook when city state may change from turn to turn."),
			linkToLua("City:GetNumBuilding", "city-getnumbuilding-178", "methods", "Useful for validation checks before and after the sync runs."),
			linkToLua("City:SetNumRealBuilding", "city-setnumrealbuilding-355", "methods", "Direct write helper used by both the grant and cleanup variants."),
			linkToSchema("Buildings", "The granted or removed row still needs a valid building definition.", "rows"),
			linkToSchema("BuildingClasses", "Assign each hidden building to the class its effects use.", "rows"),
			linkToPage("City Capture Follow-Up", "/pattern-library", "Useful companion when the remove example is really part of a broader conquest cleanup flow."),
		],
	},
	{
		title: "Requirements Gate Pattern",
		category: "map-targeting",
		when: "Decide whether a building or unit is available.",
		replace: "Replace the test for technology, religion or Golden Age with your requirement. Restrict the check to your building.",
		mistake: "Return true for unrelated types. Avoid granting rewards during an eligibility check.",
		test: "Compare an eligible and an ineligible city or player, then check an unrelated production choice.",
		variants: ["Coast and technology", "City religion", "Golden Age"],
		focus: "Eligibility checks",
		status: "Common Recipe",
		copy: "Package the common gate logic modders keep reusing: only in the capital, only in coastal cities, only after a tech, only during a special state, or only when another system already exists.",
		deliverables: [
			"A compact gate callback with early returns.",
			"Separate checks for cities and teams that you can combine as needed.",
			"References for the tables or hooks behind common capital, coastal, and tech gates.",
		],
		example: {
			title: "Gate variants by state type",
			summary: "Choose which conditions to check for the city, religion, or player.",
			files: [
				snippetFile(
					"Lua/Gameplay/ConstructRequirements.lua",
					"lua",
					"local iTargetBuilding = GameInfoTypes.BUILDING_CMC_HARBOR_OFFICE\nlocal iRequiredTech = GameInfoTypes.TECH_COMPASS\n\nGameEvents.PlayerCanConstruct.Add(function(iPlayer, eBuilding)\n\tif eBuilding ~= iTargetBuilding then\n\t\treturn true\n\tend\n\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tlocal pTeam = pPlayer and Teams[pPlayer:GetTeam()]\n\tif not pCapital or not pCapital:IsCoastal(10) then\n\t\treturn false\n\tend\n\tif not pTeam or not pTeam:IsHasTech(iRequiredTech) then\n\t\treturn false\n\tend\n\treturn true\nend)",
					"Starter gate callback for a building that should only unlock once the capital is coastal and the team owns the required tech.",
				),
				snippetFile(
					"Lua/Gameplay/ReligionRequirements.lua",
					"lua",
					`local iTargetBuilding = GameInfoTypes.BUILDING_CMC_CONVERSION_SHRINE

GameEvents.CityCanConstruct.Add(function(iPlayer, iCity, eBuilding)
	if eBuilding ~= iTargetBuilding then
		return true
	end

	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	local eReligion = pCity and pCity:GetReligiousMajority()
	return eReligion and eReligion >= 0
end)`,
					"Use this version when the city must have a majority religion.",
				),
				snippetFile(
					"Lua/Gameplay/GoldenAgeRequirements.lua",
					"lua",
					`local iTargetUnit = GameInfoTypes.UNIT_CMC_FESTIVAL_GUARD

GameEvents.PlayerCanTrain.Add(function(iPlayer, eUnit)
	if eUnit ~= iTargetUnit then
		return true
	end

	local pPlayer = Players[iPlayer]
	return pPlayer and pPlayer:GetGoldenAgeTurns() > 0
end)`,
					"Check the requirement on the player before continuing.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerCanConstruct", "game-event-playercanconstruct-62", "gameEvents", "Apply a construction rule across the whole empire."),
			linkToLua(
				"GameEvents.CityCanConstruct",
				"game-event-citycanconstruct-22",
				"gameEvents",
				"Check a condition in one city, such as its majority religion.",
			),
			linkToLua("GameEvents.PlayerCanTrain", "game-event-playercantrain-70", "gameEvents", "Useful when the gate variant applies to units instead of buildings."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Check whether the city is the capital."),
			linkToLua("Team:IsHasTech", "team-ishastech-110", "methods", "Check the team’s technologies before unlocking an effect."),
			linkToSchema("Buildings", "Validate the gated building row and its prerequisite keys.", "rows"),
			linkToSchema("Technologies", "Use the tech row behind the gate for display text and downstream unlock relationships.", "rows"),
			linkToPage(
				"Holy City / Largest City Reward Resolver",
				"/pattern-library",
				"Good companion when the gate starts by resolving a specific city target instead of only checking the active player.",
			),
			linkToPage("Religion / Belief Condition Check", "/pattern-library", "Add this when the gate grows beyond capital, coastal, and tech checks into religion requirements."),
		],
	},
	{
		title: "Audio Hook Setup",
		category: "setup-debug",
		when: "Register an audio clip and include it in the mod.",
		replace: "Set the sound ID, script ID and filename. Replace the example mod GUID and use the same asset path in the manifest.",
		mistake: "Keep the database sound name consistent with the imported asset.",
		test: "Load the mod, check the sound and script rows, then play the cue and check the audio log.",
		focus: "Sound pipeline",
		status: "Common Recipe",
		copy: "Register sound rows, wire the audio file into the project actions, and keep the modinfo import expectations clear so custom sound effects or music cues actually load.",
		deliverables: [
			"Starter audio database rows for sound IDs and 2D script hooks.",
			"A mod action split for database updates plus imported audio files.",
			"References for the main Civ V audio tables involved in custom sound setup.",
		],
		example: {
			title: "Custom audio scaffold",
			summary: "Add the database rows first, then make sure the actual audio asset is imported and available to the game.",
			files: [
				snippetFile(
					"SQL/Audio/EventSting.sql",
					"sql",
					"INSERT INTO Audio_Sounds (SoundID, Filename, LoadType)\nVALUES\n\t('SND_CMC_EVENT_STING', 'CMC_Event_Sting', 'DynamicResident');\n\nINSERT INTO Audio_2DSounds (ScriptID, SoundID, SoundType, MinVolume, MaxVolume, IsMusic)\nVALUES\n\t('AS2D_CMC_EVENT_STING', 'SND_CMC_EVENT_STING', 'GAME_SFX', 45, 45, 0);",
					"Minimal audio rows for a custom scripted sound and its 2D script hook.",
				),
				snippetFile(
					".modinfo",
					"xml",
					'<Mod id="11111111-1111-1111-1111-111111111111" version="1">\n\t<Files>\n\t\t<File import="1">Audio/CMC_Event_Sting.ogg</File>\n\t\t<File import="0">SQL/Audio/EventSting.sql</File>\n\t</Files>\n\t<Actions>\n\t\t<OnModActivated>\n\t\t\t<UpdateDatabase>SQL/Audio/EventSting.sql</UpdateDatabase>\n\t\t</OnModActivated>\n\t\t<OnModActivated>\n\t\t\t<ImportFiles>Audio/CMC_Event_Sting.ogg</ImportFiles>\n\t\t\t<PlayAudio>Audio/CMC_Event_Sting.ogg</PlayAudio>\n\t\t</OnModActivated>\n\t</Actions>\n</Mod>',
					"Direct “.modinfo” version of the audio wiring: the SQL is updated once, and the sound file is imported from the same manifest instead of relying on a separate editor view.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Audio_Sounds", "Core sound row where the filename and load type are registered.", "rows"),
			linkToSchema("Audio_2DSounds", "2D script table that maps the sound row to a script ID the game can call.", "rows"),
			linkToSchema("Audio_ScriptTypes", "Match your custom sound to an existing script type.", "rows"),
			linkToPage(".modinfo Builder", "/modinfo-builder?section=files", "Mark the audio files for import into VFS."),
			{
				label: "Art + Audio Setup",
				href: "/template-generators?generator=art-audio-setup",
				note: "Use the generator when the audio work is part of a civ identity pass with colors, atlases, and leader music rather than a one-off scripted sound.",
			},
			{
				label: "Leader / Civ Music Setup",
				href: "/pattern-library",
				note: "Read the music specific companion when your mod needs leader peace and war themes instead of a one-off sound effect.",
			},
		],
	},
	{
		title: "Leader / Civ Music Setup",
		category: "setup-debug",
		when: "Give a leader separate peace and war tracks.",
		replace: "Use your leader ID suffix in both music scripts. Match the peace and war filenames to the files in your manifest.",
		mistake: "Use the same leader identifier across the music scripts and civilization setup.",
		test: "Open diplomacy at peace and again at war. Verify that each state selects its own track.",
		focus: "Music pipeline",
		status: "Common Recipe",
		copy: "Add leader peace and war themes with the hardcoded “ScriptID” naming Civ V expects, then set a “SoundtrackTag” so the civ falls back to an appropriate generic music pool after those intro tracks finish.",
		deliverables: [
			"SQL rows for leader peace and war music in “Audio_Sounds” and “Audio_2DSounds”.",
			"A “SoundtrackTag” update so the civilization keeps using a matching background music family after the leader tracks end.",
			"A “.modinfo” reminder for importing both music files and marking them for VFS through either direct manifest edits or the “.modinfo Builder”.",
		],
		example: {
			title: "Leader music + soundtrack fallback",
			summary: "Register the peace and war files first, match the “ScriptID” to the leader name, then point the civ at an existing soundtrack family for its longer form in-game music.",
			files: [
				snippetFile(
					"SQL/Audio/NavarchMusic.sql",
					"sql",
					"INSERT INTO Audio_Sounds (SoundID, Filename, LoadType)\nVALUES\n\t('SND_LEADER_MUSIC_CMC_NAVARCH_PEACE', 'NavarchPeace', 'DynamicResident'),\n\t('SND_LEADER_MUSIC_CMC_NAVARCH_WAR', 'NavarchWar', 'DynamicResident');\n\nINSERT INTO Audio_2DSounds (ScriptID, SoundID, SoundType, MinVolume, MaxVolume, IsMusic)\nVALUES\n\t('AS2D_LEADER_MUSIC_CMC_NAVARCH_PEACE', 'SND_LEADER_MUSIC_CMC_NAVARCH_PEACE', 'GAME_MUSIC', 120, 120, 1),\n\t('AS2D_LEADER_MUSIC_CMC_NAVARCH_WAR', 'SND_LEADER_MUSIC_CMC_NAVARCH_WAR', 'GAME_MUSIC', 80, 80, 1);\n\nUPDATE Civilizations\nSET SoundtrackTag = 'England'\nWHERE Type = 'CIVILIZATION_CMC_ATLAS';",
					"Match the “ScriptID” suffix to the leader ID. For “LEADER_CMC_NAVARCH”, use “AS2D_LEADER_MUSIC_CMC_NAVARCH_PEACE” and “AS2D_LEADER_MUSIC_CMC_NAVARCH_WAR”.",
				),
				snippetFile(
					".modinfo",
					"xml",
					'<Mod id="22222222-2222-2222-2222-222222222222" version="1">\n\t<Files>\n\t\t<File import="1">Audio/NavarchPeace.mp3</File>\n\t\t<File import="1">Audio/NavarchWar.mp3</File>\n\t\t<File import="0">SQL/Audio/NavarchMusic.sql</File>\n\t</Files>\n\t<Actions>\n\t\t<OnModActivated>\n\t\t\t<UpdateDatabase>SQL/Audio/NavarchMusic.sql</UpdateDatabase>\n\t\t</OnModActivated>\n\t</Actions>\n</Mod>',
					"Keep the manifest simple: import the music files through the “.modinfo” file, then let the SQL handle the peace and war “ScriptID” rows. The “Filename” values in SQL should still match the file names without path or extension.",
				),
				snippetFile(
					"Docs/MusicImportChecklist.txt",
					"text",
					"1. Add “Audio/NavarchPeace.mp3” and “Audio/NavarchWar.mp3” to your mod.\n2. In the “.modinfo” file, or in the “.modinfo Builder”, mark both files for import / VFS.\n3. Make sure the SQL “Filename” values match the file names without “.mp3” or “.ogg”.\n4. Rebuild, start a game with the civ, and test both peace and war states.",
					"Small checklist for the pieces that usually fail first: manifest import flags, filename matching, and war/peace testing.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Audio_Sounds", "Register the actual peace and war file names here before the game can play them.", "rows"),
			linkToSchema("Audio_2DSounds", "Match each leader’s “ScriptID” to the corresponding sound row.", "rows"),
			linkToSchema("Civilizations", "Use “SoundtrackTag” when you want the civ to borrow an existing soundtrack family after the leader music ends.", "rows"),
			linkToPage(".modinfo Builder", "/modinfo-builder?section=files", "Check that the music files are marked for import."),
			{
				label: "Art + Audio Setup",
				href: "/template-generators?generator=art-audio-setup",
				note: "Use the generator when you want the leader music rows emitted alongside civ colors, atlas registration, and the rest of the ArtDefines identity bundle.",
			},
			{
				label: "Audio Hook Setup",
				href: "/pattern-library",
				note: "Check the audio recipe for sound rows and import actions before troubleshooting the names of leader music files.",
			},
		],
	},
	{
		title: "Per-Turn City Scanner",
		category: "city-event-hooks",
		when: "Run an effect for eligible cities at the start of a player’s turn.",
		replace: "Put your city condition inside the loop and limit the scan to eligible players.",
		mistake: "Use the callback player. Avoid scanning every player inside each turn callback.",
		test: "Log the owner and city IDs for one turn and confirm that each qualifying city appears once.",
		focus: "Recurring city loops",
		status: "Lua Pattern",
		copy: "Check each city once per turn. Skip invalid players and players who have been eliminated, then test whether the city is a capital, coastal, occupied, or a puppet.",
		deliverables: [
			"Safe “PlayerDoTurn” scaffold with alive and city checks.",
			"City filter block for capital, coastal, occupied, and puppet states.",
			"A clean place to apply yields, dummy buildings, or notifications once per turn.",
		],
		example: {
			title: "Turn-based city scan",
			summary: "Check the player first, then filter cities by their current conditions.",
			files: [
				snippetFile(
					"Lua/Gameplay/PerTurnCityScanner.lua",
					"lua",
					'GameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() or pPlayer:IsMinorCiv() or pPlayer:IsBarbarian() then\n\t\treturn\n\tend\n\n\tfor pCity in pPlayer:Cities() do\n\t\tlocal isCapital = pCity:IsCapital()\n\t\tlocal isCoastal = pCity:IsCoastal(10)\n\t\tlocal isOccupied = pCity:IsOccupied()\n\t\tlocal isPuppet = pCity:IsPuppet()\n\t\tif isCapital and isCoastal and not isOccupied and not isPuppet then\n\t\t\tprint("[CMC] Coastal capital passed turn scan", iPlayer, pCity:GetName())\n\t\tend\n\tend\nend)',
					"A basic turn scanner with separate checks for common city conditions.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Run this hook to update each city in turn."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Often paired with scanners when one city needs special treatment."),
			linkToSchema("Buildings", "After scanning the cities each turn, add or update the building effect.", "rows"),
		],
	},
	{
		title: "Once per Trigger Guard",
		category: "state-safety",
		when: "Limit an effect to a particular player, city or turn.",
		replace: "Use a distinct save key for each reward and choose whether the guard belongs to a player or a city.",
		mistake: "A shared key can suppress a valid second reward.",
		test: "Call the guard twice for one target and once for a different target. Save and reload to check persistence.",
		variants: ["Player and turn", "Individual city"],
		focus: "Scoped persistence",
		status: "Lua Pattern",
		copy: "Write small SaveData helpers to limit a trigger to once per game, era, player turn, or city.",
		deliverables: [
			"Namespaced key helpers for player, city, and global scopes.",
			"Checks that stop the script before it runs expensive gameplay logic.",
			"Examples that run once per game or once per turn.",
		],
		example: {
			title: "Trigger safety check variants",
			summary: "Build the save key in one helper. Choose whether the trigger can fire once per game, once per player turn, or once per city.",
			files: [
				snippetFile(
					"Lua/Shared/TriggerGuards.lua",
					"lua",
					'local ModData = Modding.OpenSaveData()\nlocal PREFIX = "CMC_TRIGGER_"\n\nlocal function playerKey(iPlayer, suffix)\n\treturn string.format("%sP%d_%s", PREFIX, iPlayer, suffix)\nend\n\nlocal function onceEver(iPlayer, suffix)\n\tlocal key = playerKey(iPlayer, suffix)\n\tif ModData.GetValue(key) then\n\t\treturn false\n\tend\n\tModData.SetValue(key, 1)\n\treturn true\nend\n\nlocal function oncePerPlayerTurn(iPlayer, suffix)\n\tlocal key = playerKey(iPlayer, suffix)\n\tlocal turn = Game.GetGameTurn()\n\tif ModData.GetValue(key) == turn then\n\t\treturn false\n\tend\n\tModData.SetValue(key, turn)\n\treturn true\nend\n\nCMCTriggerGuards = {\n\tonceEver = onceEver,\n\toncePerPlayerTurn = oncePerPlayerTurn,\n}',
					"Include this file for checks that run once per game or once per player turn.",
				),
				snippetFile(
					"Lua/Shared/CityTriggerGuards.lua",
					"lua",
					'local ModData = Modding.OpenSaveData()\nlocal PREFIX = "CMC_TRIGGER_"\n\nlocal function cityKey(iPlayer, iCity, suffix)\n\treturn string.format("%sP%d_C%d_%s", PREFIX, iPlayer, iCity, suffix)\nend\n\nlocal function oncePerCity(iPlayer, iCity, suffix)\n\tlocal key = cityKey(iPlayer, iCity, suffix)\n\tif ModData.GetValue(key) then\n\t\treturn false\n\tend\n\tModData.SetValue(key, 1)\n\treturn true\nend\n\nCMCCityTriggerGuards = {\n\toncePerCity = oncePerCity,\n}',
					"Use this version to let each city trigger the effect once.",
				),
			],
		},
		touchpoints: [
			linkToLua("Game.GetGameTurn", "game-getgameturn-80", "methods", "Use the turn number to track whether a trigger has fired this turn or era."),
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Run a check once during each player’s turn."),
			linkToPage("City Tracking Table", "/pattern-library", "Use this if you already track each city and need a separate limit for each one."),
		],
	},
	{
		title: "Holy City / Largest City Reward Resolver",
		category: "city-event-hooks",
		when: "Choose one destination city for a reward.",
		replace: "Choose the city selection rule and the fallback to use if it finds no eligible city.",
		mistake: "Handle players with no cities and ties in population.",
		test: "Compare the selected city with and without the preferred destination available.",
		variants: ["Holy city first", "Largest stable city", "Capital or coast"],
		focus: "Reward destination selection",
		status: "Lua Pattern",
		copy: "Choose the reward city in one helper before applying the effect. It can select the holy city, the largest city, or a fallback.",
		deliverables: [
			"Helper that chooses between a holy city, the largest eligible city, or a final fallback city.",
			"Single return path for reward code, notifications, or building grants.",
			"Choose a city by religion and find a fallback if it cannot receive the reward.",
		],
		example: {
			title: "Resolver variants by fallback style",
			summary:
				"Keep the reward code separate so you can change how you choose the city. Try the holy city, the largest city, the capital, or a coastal city.",
			files: [
				snippetFile(
					"Lua/Gameplay/ResolveTargetCity.lua",
					"lua",
					"local function isReligionAnchorCity(pPlayer, pCity)\n\tlocal eReligion = pPlayer and pPlayer:GetReligionCreatedByPlayer()\n\treturn pCity and eReligion and eReligion >= 0 and pCity:IsHolyCityForReligion(eReligion)\nend\n\nlocal function resolveTargetCity(pPlayer)\n\tif not pPlayer then\n\t\treturn nil\n\tend\n\n\tfor pCity in pPlayer:Cities() do\n\t\tif isReligionAnchorCity(pPlayer, pCity) then\n\t\t\treturn pCity\n\t\tend\n\tend\n\n\tlocal pLargestCity = nil\n\tfor pCity in pPlayer:Cities() do\n\t\tif not pCity:IsOccupied() and (not pLargestCity or pCity:GetPopulation() > pLargestCity:GetPopulation()) then\n\t\t\tpLargestCity = pCity\n\t\tend\n\tend\n\tif pLargestCity then\n\t\treturn pLargestCity\n\tend\n\n\tfor pCity in pPlayer:Cities() do\n\t\treturn pCity\n\tend\n\treturn nil\nend\n\nreturn resolveTargetCity",
					"Single resolver that prefers a religion anchor, then the largest stable city, then the first valid fallback city.",
				),
				snippetFile(
					"Lua/Gameplay/ResolveLargestStableCity.lua",
					"lua",
					`local function resolveLargestStableCity(pPlayer)
	if not pPlayer then
		return nil
	end

	local pLargestCity = nil
	for pCity in pPlayer:Cities() do
		if not pCity:IsOccupied() and (not pLargestCity or pCity:GetPopulation() > pLargestCity:GetPopulation()) then
			pLargestCity = pCity
		end
	end
	return pLargestCity
end

return resolveLargestStableCity`,
					"Population first variant. Use this when the mechanic has nothing to do with religion and just wants the empire's biggest stable city.",
				),
				snippetFile(
					"Lua/Gameplay/ResolveCapitalOrCoastalCity.lua",
					"lua",
					`local function resolveCapitalOrCoastalCity(pPlayer)
	if not pPlayer then
		return nil
	end

	local pCapital = pPlayer:GetCapitalCity()
	if pCapital and not pCapital:IsOccupied() then
		return pCapital
	end

	for pCity in pPlayer:Cities() do
		if pCity:IsCoastal(10) and not pCity:IsOccupied() then
			return pCity
		end
	end

	for pCity in pPlayer:Cities() do
		return pCity
	end
	return nil
end

return resolveCapitalOrCoastalCity`,
					"Use the capital or a coastal city when location matters more than religion.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Religions", "Start with the religion the player founded or its holy city.", "rows"),
			linkToSchema("Civilization_Religions", "Useful when the reward destination should line up with the civilization’s religion setup.", "rows"),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Check the capital before looking for a coastal city."),
			linkToPage(
				"Religion / Belief Condition Check",
				"/pattern-library",
				"Use this when a religion or belief determines which city to try first.",
			),
		],
	},
	{
		title: "Trade Route Conditional Reward Router",
		category: "rewards-feedback",
		when: "Reward a trade route only when its destination meets a condition.",
		replace: "Set the route domain, participants and reward. Decide whether domestic routes qualify.",
		mistake: "Check the direction and domain of each route.",
		test: "Compare one qualifying route with a route in the opposite direction and an expired route.",
		focus: "Route state as a trigger",
		status: "Lua Pattern",
		copy: "Use this when a trade route or city connection should unlock a reward only if extra conditions also hold. Common cases are internal sea connections, routes that carry religious pressure, or routes to specific foreign civs. Resolve the route or connection first, then route the effect into one small reward helper.",
		deliverables: [
			"Check active trade routes each turn so expired routes stop granting rewards.",
			"A clean branch for internal versus international route logic and religion or diplomacy side conditions.",
			"A reusable reward helper for gold, faith, notifications, or city follow-up effects once the route qualifies.",
		],
		example: {
			title: "Reward internal sea routes that carry your religion",
			summary: "This example scans the active trade routes, checks for internal sea routes, then grants Faith if the destination city is adding pressure for the religion founded by the player.",
			files: [
				snippetFile(
					"Lua/Gameplay/TradeRouteConditionalReward.lua",
					"lua",
					'include("TriggerGuards")\n\nlocal function rewardQualifiedRoute(pPlayer, pOriginCity, pDestCity)\n\tif not pPlayer or not pOriginCity or not pDestCity then\n\t\treturn\n\tend\n\tpPlayer:ChangeFaith(4)\n\tpPlayer:AddNotification(\n\t\tNotificationTypes.NOTIFICATION_GENERIC,\n\t\tstring.format("%s sent a qualified sea route to %s.", pOriginCity:GetName(), pDestCity:GetName()),\n\t\t"Trade Route Reward",\n\t\tpDestCity:GetX(),\n\t\tpDestCity:GetY()\n\t)\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal eReligion = pPlayer and pPlayer:GetReligionCreatedByPlayer()\n\tif not pPlayer or eReligion == -1 or not CMCTriggerGuards.oncePerPlayerTurn(iPlayer, "TradeRouteFaith") then\n\t\treturn\n\tend\n\n\tfor _, route in ipairs(pPlayer:GetTradeRoutes()) do\n\t\tif route.FromID == iPlayer and route.ToID == iPlayer and route.Domain == DomainTypes.DOMAIN_SEA then\n\t\t\tlocal pOriginCity = route.FromCity\n\t\t\tlocal pDestCity = route.ToCity\n\t\t\tif pDestCity and pDestCity:GetNumTradeRoutesAddingPressure(eReligion) > 0 then\n\t\t\t\trewardQualifiedRoute(pPlayer, pOriginCity, pDestCity)\n\t\t\tend\n\t\tend\n\tend\nend)',
					"Route state recipe that turns an active route plus a religion condition into one reward handoff instead of scattering the checks across multiple files.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:GetTradeRoutes", "player-gettraderoutes-547", "methods", "Primary runtime surface for iterating the player's active trade routes."),
			linkToLua(
				"City:GetNumTradeRoutesAddingPressure",
				"city-getnumtraderoutesaddingpressure-194",
				"methods",
				"Useful when the route reward depends on religion pressure actually being added to the destination city.",
			),
			linkToLua(
				"Player:IsCapitalConnectedToCity",
				"player-iscapitalconnectedtocity-636",
				"methods",
				"Use this for connections between cities rather than individual caravan or cargo ship routes.",
			),
			linkToPage("Religion / Belief Condition Check", "/pattern-library", "Read this next when the route bonus depends on belief ownership or more detailed religion filters."),
		],
	},
	{
		title: "Great Work / Slot State Resolver",
		category: "city-event-hooks",
		when: "Read the state of a Great Work slot before awarding a city bonus.",
		replace: "Choose the building class owning the slots. Check the slot count you need before applying the effect.",
		mistake: "Check that the building exists before looking up its slots.",
		test: "Move a Great Work into the target building, then move it out and compare the next turn.",
		focus: "Great Work aware city logic",
		status: "Lua Pattern",
		copy: "Use this when a city bonus depends on whether a Great Work slot is filled, which building holds the work, or whether a theming bonus is active. Resolve the slot state in one helper and hand that result to the reward logic instead of scattering building class checks throughout the mechanic.",
		deliverables: [
			"A helper that checks whether a target building class is holding Great Works and how many slots are filled.",
			"Separate checks for a theming bonus and a filled slot.",
			"A city reward or sync example that reacts only when the Great Work state is valid.",
		],
		example: {
			title: "Reward filled Great Work slots in a target building",
			summary: "This example checks whether the city's Museum is holding a Great Work and grants a small Culture reward only while the slot is filled.",
			files: [
				snippetFile(
					"Lua/Gameplay/GreatWorkSlotResolver.lua",
					"lua",
					"local iMuseumClass = GameInfoTypes.BUILDINGCLASS_MUSEUM\n\nlocal function resolveGreatWorkState(pCity, iBuildingClass)\n\tif not pCity then\n\t\treturn nil\n\tend\n\treturn {\n\t\tfilled = pCity:GetNumGreatWorksInBuilding(iBuildingClass),\n\t\thasAny = pCity:IsHoldingGreatWork(iBuildingClass),\n\t\ttheming = pCity:GetThemingBonus(iBuildingClass),\n\t}\nend\n\nlocal function rewardFilledMuseum(pPlayer, pCity)\n\tlocal state = resolveGreatWorkState(pCity, iMuseumClass)\n\tif not state or not state.hasAny then\n\t\treturn\n\tend\n\tpPlayer:ChangeJONSCulture(2 + math.max(0, state.theming))\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\trewardFilledMuseum(pPlayer, pCity)\n\tend\nend)",
					"Check which building holds the Great Work, how many slots are filled, and whether a theming bonus applies.",
				),
			],
		},
		touchpoints: [
			linkToLua("City:GetNumGreatWorksInBuilding", "city-getnumgreatworksinbuilding-186", "methods", "Use this to count filled slots in one target building class."),
			linkToLua("City:IsHoldingGreatWork", "city-isholdinggreatwork-300", "methods", "Fast yes or no check when the mechanic only cares whether a building is currently holding any Great Work."),
			linkToLua("City:GetThemingBonus", "city-getthemingbonus-253", "methods", "Check this when the reward scales with the theming bonus."),
			linkToSchema("Buildings", "Keep the building class lookup aligned with the building that owns the slot or theming mechanic.", "rows"),
		],
	},
	{
		title: "Worked vs Unworked Resource / Plot Scanner",
		category: "map-targeting",
		when: "Distinguish resources worked by citizens from other nearby resources.",
		replace: "Edit the resource set and the radius. Decide whether only worked plots qualify.",
		mistake: "A tile inside a radius can belong to a different city.",
		test: "Move a citizen onto and off a resource and compare both counts.",
		focus: "City plot state differences",
		status: "Lua Pattern",
		copy: "Use this when a mechanic cares whether a resource or improvement is merely present in the city's workable ring, actually being worked by a citizen, or deliberately left idle. This is common for uniques that pay one reward when the plot is unworked and a different reward when the same plot is worked.",
		deliverables: [
			"Loop through the plots a city can work using the city index.",
			"A clean split between worked and unworked counts for the same resource or improvement target.",
			"A city reward example that changes output depending on how those plots are being used right now.",
		],
		example: {
			title: "Count worked and unworked edible resources",
			summary: "This example counts Sheep, Cattle, and Deer in the city's ring, then pays one reward for worked plots and another for unworked plots.",
			files: [
				snippetFile(
					"Lua/Gameplay/WorkedUnworkedResourceScan.lua",
					"lua",
					"local TRACKED_RESOURCES = {\n\t[GameInfoTypes.RESOURCE_SHEEP] = true,\n\t[GameInfoTypes.RESOURCE_COW] = true,\n\t[GameInfoTypes.RESOURCE_DEER] = true,\n}\n\nlocal function scanTrackedPlots(pCity)\n\tlocal worked = 0\n\tlocal unworked = 0\n\tfor i = 0, pCity:GetNumCityPlots() - 1 do\n\t\tlocal pPlot = pCity:GetCityIndexPlot(i)\n\t\tif pPlot and pCity:CanWork(pPlot) then\n\t\t\tlocal eResource = pPlot:GetResourceType(pCity:GetTeam())\n\t\t\tif TRACKED_RESOURCES[eResource] then\n\t\t\t\tif pCity:IsWorkingPlot(pPlot) then\n\t\t\t\t\tworked = worked + 1\n\t\t\t\telse\n\t\t\t\t\tunworked = unworked + 1\n\t\t\t\tend\n\t\t\tend\n\t\tend\n\tend\n\treturn worked, unworked\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tlocal worked, unworked = scanTrackedPlots(pCity)\n\t\tif worked > 0 then\n\t\t\tpPlayer:ChangeJONSCulture(worked)\n\t\tend\n\t\tif unworked > 0 then\n\t\t\tpPlayer:ChangeGold(unworked * 2)\n\t\tend\n\tend\nend)",
					"City ring scanner for mechanics that pay one reward when a tracked plot is worked and a different reward when it is only present in range.",
				),
			],
		},
		touchpoints: [
			linkToLua("City:GetCityIndexPlot", "city-getcityindexplot-106", "methods", "Primary way to iterate a city's workable ring without a wider map scan."),
			linkToLua("City:IsWorkingPlot", "city-isworkingplot-330", "methods", "Core distinction when the reward changes based on whether a citizen is actually assigned to that plot."),
			linkToLua("City:CanWork", "city-canwork-26", "methods", "Useful early gate before counting a plot toward the mechanic."),
			linkToSchema("Resources", "Reference the concrete resource rows behind the tracked plot types.", "rows"),
		],
	},
	{
		title: "Nearby Improvement Threshold / Cluster Bonus",
		category: "map-targeting",
		when: "Turn on a bonus once enough improvements surround a city.",
		replace: "Choose the improvement, scan radius, minimum count and building that carries the bonus.",
		mistake: "Count each plot once and decide whether pillaged improvements qualify.",
		test: "Add the last qualifying tile, check the bonus, then remove the tile and check again.",
		focus: "Nearby count unlocks",
		status: "Lua Pattern",
		copy: "Use this when a city or unit should gain something only after enough matching improvements or resources exist nearby. The pattern is to count qualifying plots in a radius, compare against a threshold, then hand the result into one reward or sync helper.",
		deliverables: [
			"A city centered scan that counts matching plots within a chosen radius.",
			"A threshold gate that switches a reward on only after the count is high enough.",
			"A reusable sync example for granting a city bonus when the nearby cluster is present and removing it when the cluster falls apart.",
		],
		example: {
			title: "Grant a city bonus for three nearby unique improvements",
			summary: "This example counts qualifying unique improvements within three tiles of the city and turns on a hidden bonus only when the threshold reaches three or more.",
			files: [
				snippetFile(
					"Lua/Gameplay/NearbyImprovementThreshold.lua",
					"lua",
					"local iImprovement = GameInfoTypes.IMPROVEMENT_CMC_ABBAIGH\nlocal iDummy = GameInfoTypes.BUILDING_CMC_ABBAIGH_CLUSTER_DUMMY\nlocal iRadius = 3\nlocal iThreshold = 3\n\nlocal function countNearbyImprovements(pCity)\n\tif not pCity then\n\t\treturn 0\n\tend\n\tlocal iCount = 0\n\tfor i = 0, pCity:GetNumCityPlots() - 1 do\n\t\tlocal pPlot = pCity:GetCityIndexPlot(i)\n\t\tif pPlot and pPlot:GetOwner() == pCity:GetOwner() and Map.PlotDistance(pCity:GetX(), pCity:GetY(), pPlot:GetX(), pPlot:GetY()) <= iRadius then\n\t\t\tif pPlot:GetImprovementType() == iImprovement and not pPlot:IsImprovementPillaged() then\n\t\t\t\tiCount = iCount + 1\n\t\t\tend\n\t\tend\n\tend\n\treturn iCount\nend\n\nlocal function syncClusterBonus(pCity)\n\tlocal iCount = countNearbyImprovements(pCity)\n\tpCity:SetNumRealBuilding(iDummy, iCount >= iThreshold and 1 or 0)\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tsyncClusterBonus(pCity)\n\tend\nend)",
					"Threshold count recipe for uniques that unlock only after enough nearby matching improvements exist around the city.",
				),
			],
		},
		touchpoints: [
			linkToLua("City:GetCityIndexPlot", "city-getcityindexplot-106", "methods", "Use this to scan plots in the city's ring before applying the threshold rule."),
			linkToLua("City:GetNumCityPlots", "city-getnumcityplots-180", "methods", "Check plots around the city without scanning the entire map."),
			linkToLua("Map.PlotDistance", "map-plotdistance-32", "methods", "Simple radius check when the mechanic wants a nearby threshold rather than any plot in the city's full workable ring."),
			linkToSchema("Improvements", "Reference the concrete improvement rows behind the threshold condition.", "rows"),
		],
	},
	{
		title: "Religious Pressure Scalar",
		category: "city-event-hooks",
		when: "Scale an effect with the pressure of two religions.",
		replace: "Set the religion condition and pressure multiplier. Check the pressure units expected by your ruleset.",
		mistake: "Handle a city with no majority or no founded religion.",
		test: "Compare a city with one religion to a contested city and inspect both pressure values.",
		focus: "Pressure as an input value",
		status: "Lua Pattern",
		copy: "Use this when religious pressure itself should be turned into yields, XP, training speed, or city effects. Instead of checking only majority religion, read the pressure numbers directly and convert that live amount into the bonus you want.",
		deliverables: [
			"A helper that resolves own religion and foreign religion pressure for a city.",
			"A scalar function that converts pressure into a reward amount or threshold result.",
			"A city example that treats pressure as a changing input instead of a simple yes or no religion gate.",
		],
		example: {
			title: "Convert foreign pressure into Faith and own pressure into Culture",
			summary: "This example reads the city's founded religion pressure, compares it with the majority religion pressure, and turns those values into different rewards each turn.",
			files: [
				snippetFile(
					"Lua/Gameplay/ReligiousPressureScalar.lua",
					"lua",
					"local function getPressureState(pPlayer, pCity)\n\tif not pPlayer or not pCity then\n\t\treturn nil\n\tend\n\tlocal eFoundedReligion = pPlayer:GetReligionCreatedByPlayer()\n\tlocal eMajorityReligion = pCity:GetReligiousMajority()\n\tlocal iOwnPressure = eFoundedReligion ~= -1 and pCity:GetPressurePerTurn(eFoundedReligion) or 0\n\tlocal iMajorityPressure = eMajorityReligion ~= -1 and pCity:GetPressurePerTurn(eMajorityReligion) or 0\n\tlocal iForeignPressure = eMajorityReligion ~= -1 and eMajorityReligion ~= eFoundedReligion and iMajorityPressure or 0\n\treturn {\n\t\town = iOwnPressure,\n\t\tforeign = iForeignPressure,\n\t}\nend\n\nlocal function applyPressureRewards(pPlayer, pCity)\n\tlocal pressure = getPressureState(pPlayer, pCity)\n\tif not pressure then\n\t\treturn\n\tend\n\tif pressure.own > 0 then\n\t\tpPlayer:ChangeJONSCulture(math.floor(pressure.own / 10))\n\tend\n\tif pressure.foreign > 0 then\n\t\tpPlayer:ChangeFaith(math.floor(pressure.foreign / 10))\n\tend\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tapplyPressureRewards(pPlayer, pCity)\n\tend\nend)",
					"Pressure scaling recipe that treats own and foreign pressure as numeric inputs and converts them into different rewards.",
				),
			],
		},
		touchpoints: [
			linkToLua("City:GetPressurePerTurn", "city-getpressureperturn-204", "methods", "Primary way to read the actual pressure amount for one religion in a city."),
			linkToLua(
				"City:GetReligiousMajority",
				"city-getreligiousmajority-233",
				"methods",
				"Use this when the scalar should compare founded religion pressure against the city's current majority religion.",
			),
			linkToLua("Player:GetReligionCreatedByPlayer", "player-getreligioncreatedbyplayer-490", "methods", "Needed when the pressure scalar should key off the religion founded by the player."),
			linkToPage(
				"Religion / Belief Condition Check",
				"/pattern-library",
				"Read this first when the mechanic still needs a belief or founded religion gate before pressure is converted into value.",
			),
		],
	},
	{
		title: "Foreign Continent / Landmass Gate",
		category: "map-targeting",
		when: "Restrict a founding bonus to a different landmass.",
		replace: "Choose the reference plot, then grant the reward only for a different landmass.",
		mistake: "Check for a capital before comparing land areas.",
		test: "Found one city on the capital’s continent and another on an island.",
		focus: "Checks for plots on other landmasses",
		status: "Lua Pattern",
		copy: "Use this when a mechanic should behave differently on a foreign continent or overseas landmass. In Civ V Lua, the practical runtime gate is usually land area rather than a richer continent system, so the pattern is to compare the city or plot area against the capital's home area and treat different land areas as foreign landmass logic.",
		deliverables: [
			"A helper that resolves the player's home land area from the capital or first city.",
			"A city or plot gate that checks whether the target is on a different land area from the home core.",
			"A starter initialization example for overseas settles, foreign landmass rewards, or alternate spawn logic.",
		],
		example: {
			title: "Grant an overseas settle bonus on a foreign landmass",
			summary: "This example treats a newly founded city as overseas if it is on a different land area from the capital and grants a bonus only in that case.",
			files: [
				snippetFile(
					"Lua/Gameplay/ForeignLandmassGate.lua",
					"lua",
					'local function getHomeAreaID(pPlayer)\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tlocal pCapitalPlot = pCapital and pCapital:Plot()\n\treturn pCapitalPlot and pCapitalPlot:GetArea() or -1\nend\n\nlocal function isOnForeignLandmass(pPlayer, pCity)\n\tif not pPlayer or not pCity then\n\t\treturn false\n\tend\n\tlocal iHomeArea = getHomeAreaID(pPlayer)\n\tlocal pCityPlot = pCity:Plot()\n\treturn iHomeArea ~= -1 and pCityPlot and pCityPlot:GetArea() ~= iHomeArea\nend\n\nGameEvents.PlayerCityFounded.Add(function(iPlayer, iX, iY)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pPlayer or not pCity or not isOnForeignLandmass(pPlayer, pCity) then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(100)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "An overseas settlement triggered its foreign-landmass reward.", pCity:GetName(), iX, iY)\nend)',
					"Foreign landmass gate for overseas settles and other mechanics that should trigger only when the city is off the player's home land area.",
				),
			],
		},
		touchpoints: [
			linkToLua("Plot:GetArea", "plot-getarea-30", "methods", "Core runtime landmass proxy when the mechanic wants to know if two plots belong to different land areas."),
			linkToLua("City:Area", "city-area-5", "methods", "Useful city counterpart when the mechanic starts from the city instead of the plot."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Common home area anchor for deciding whether a later city or plot is overseas."),
			linkToPage("City Founded Initialization", "/pattern-library", "Closest companion when the landmass gate should feed into city start bonuses or setup work right after founding."),
		],
	},
	{
		title: "Foreign City Effect Host",
		category: "city-event-hooks",
		when: "Apply a conditional bonus inside another player’s city.",
		replace: "Set the eligible owner, influence threshold and building placed in foreign cities.",
		mistake: "Clean up the host effect when ownership or influence changes.",
		test: "Inspect a foreign city before and after crossing the influence threshold.",
		focus: "Placing or syncing effects inside another civ's city",
		status: "Lua Pattern",
		copy: "Use this when your civ's mechanic lives in somebody else's city instead of your own. The usual pattern is to scan foreign cities that meet an influence, tourism, religion, or diplomacy rule, then host the effect there through a dummy building, pressure pulse, resistance tweak, or some other local change.",
		deliverables: [
			"A foreign city scanner that resolves which outside cities are valid hosts for the effect.",
			"A sync helper that applies or removes the hosted city effect without leaving stale state behind.",
			"A starter example for influence, religion, or tourism foreign city mechanics.",
		],
		example: {
			title: "Place a hidden building in influential foreign cities",
			summary: "This example gives a civ a hosted effect in foreign cities once it becomes influential over that civ, then removes the effect if influence is lost later.",
			files: [
				snippetFile(
					"Lua/Gameplay/ForeignCityEffectHost.lua",
					"lua",
					"local iDummyBuilding = GameInfoTypes.BUILDING_CMC_FOREIGN_CITY_HOST\n\nlocal function shouldHostEffect(pOwner, iForeignPlayer)\n\treturn pOwner:GetInfluenceLevel(iForeignPlayer) >= InfluenceLevelTypes.INFLUENCE_LEVEL_INFLUENTIAL\nend\n\nlocal function syncHostedEffectForPair(pOwner, pForeignPlayer)\n\tlocal bHost = shouldHostEffect(pOwner, pForeignPlayer:GetID())\n\tfor pCity in pForeignPlayer:Cities() do\n\t\tpCity:SetNumRealBuilding(iDummyBuilding, bHost and 1 or 0)\n\tend\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pOwner = Players[iPlayer]\n\tif not pOwner or not pOwner:IsAlive() or pOwner:IsMinorCiv() or pOwner:IsBarbarian() then\n\t\treturn\n\tend\n\tfor iOtherPlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do\n\t\tlocal pForeignPlayer = Players[iOtherPlayer]\n\t\tif pForeignPlayer and pForeignPlayer:IsAlive() and iOtherPlayer ~= iPlayer and pForeignPlayer:GetTeam() ~= pOwner:GetTeam() then\n\t\t\tsyncHostedEffectForPair(pOwner, pForeignPlayer)\n\t\tend\n\tend\nend)",
					"Foreign city host pattern. Replace the dummy building payload with the exact effect that should live inside qualifying outside cities.",
				),
			],
		},
		touchpoints: [
			linkToLua(
				"Player:GetInfluenceLevel",
				"player-getinfluencelevel-292",
				"methods",
				"Simple threshold gate when the hosted foreign city effect should turn on at a specific tourism influence level.",
			),
			linkToLua("Player:GetInfluenceOn", "player-getinfluenceon-294", "methods", "Use this if the hosted effect should scale from raw influence amount instead of a named level."),
			linkToLua(
				"Player:GetTourismModifierWith",
				"player-gettourismmodifierwith-544",
				"methods",
				"Useful when the foreign city host depends on route, religion, or open borders tourism context.",
			),
			linkToPage("Dynamic Dummy Building Updater", "/pattern-library", "Best companion when the hosted effect itself is implemented through a local dummy building sync."),
		],
	},
	{
		title: "Adjacency Aura / Shared Bonus Network",
		category: "units-promotions",
		when: "Give nearby friendly units a temporary promotion.",
		replace: "Set source and recipient promotions. Check team ownership and the distance used for the aura.",
		mistake: "Keep the source promotion separate from the granted one.",
		test: "Move a unit beside the source, then away. Verify the promotion appears and disappears.",
		focus: "Spatial bonuses between nearby units or plots",
		status: "Lua Pattern",
		copy: "Use this when one unit, plot, or improvement should project a local bonus onto nearby recipients. The core loop is to detect qualifying neighbors, count or validate the aura source, then grant and strip the bonus cleanly as units move around the map.",
		deliverables: [
			"An adjacency resolver that checks whether a target is inside the aura network.",
			"A sync pass that grants the bonus only while the target remains in range of a valid source.",
			"A reusable scaffold for embarked movement auras, adjacent combat buffs, and networked support bonuses.",
		],
		example: {
			title: "Grant an aura promotion to adjacent friendly units",
			summary: "This example gives nearby friendly units a temporary promotion whenever they stand next to a qualifying aura source unit.",
			files: [
				snippetFile(
					"Lua/Gameplay/AdjacencyAuraNetwork.lua",
					"lua",
					"local iAuraSourcePromotion = GameInfoTypes.PROMOTION_CMC_AURA_SOURCE\nlocal iAuraBonusPromotion = GameInfoTypes.PROMOTION_CMC_AURA_BONUS\n\nlocal function hasAdjacentAuraSource(pUnit)\n\tlocal pPlot = pUnit and pUnit:GetPlot()\n\tif not pPlot then\n\t\treturn false\n\tend\n\tfor iDirection = 0, DirectionTypes.NUM_DIRECTION_TYPES - 1 do\n\t\tlocal pAdjacentPlot = Map.PlotDirection(pPlot:GetX(), pPlot:GetY(), iDirection)\n\t\tif pAdjacentPlot then\n\t\t\tfor i = 0, pAdjacentPlot:GetNumUnits() - 1 do\n\t\t\t\tlocal pAdjacentUnit = pAdjacentPlot:GetUnit(i)\n\t\t\t\tif pAdjacentUnit and pAdjacentUnit:GetOwner() == pUnit:GetOwner() and pAdjacentUnit:IsHasPromotion(iAuraSourcePromotion) then\n\t\t\t\t\treturn true\n\t\t\t\tend\n\t\t\tend\n\t\tend\n\tend\n\treturn false\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pUnit in pPlayer:Units() do\n\t\tlocal bShouldHaveAura = hasAdjacentAuraSource(pUnit)\n\t\tpUnit:SetHasPromotion(iAuraBonusPromotion, bShouldHaveAura)\n\tend\nend)",
					"Adjacency aura sync that grants a shared bonus only while a friendly aura source remains next to the recipient unit.",
				),
			],
		},
		touchpoints: [
			linkToLua(
				"Unit:IsFriendlyUnitAdjacent",
				"unit-isfriendlyunitadjacent-276",
				"methods",
				"Fast builtin check when the aura only cares whether some friendly unit is adjacent, not which exact unit it is.",
			),
			linkToLua("Unit:GetAdjacentModifier", "unit-getadjacentmodifier-100", "methods", "Helpful reference for mechanics that want to mirror or inspect existing adjacency style combat bonuses."),
			linkToSchema("UnitPromotions", "Use promotions as the cleanest temporary carrier for adjacency aura effects on units.", "rows"),
			linkToPage("Promotion Grant / Strip Logic", "/pattern-library", "Natural companion when the aura network needs a reusable promotion sync helper."),
		],
	},
	{
		title: "Pillage Mechanics",
		category: "units-promotions",
		when: "React to pillaged improvements around a city.",
		replace: "Choose the improvement or tile condition, the affected city and the effect to apply after pillaging.",
		mistake: "Recalculate the total after repairs instead of accumulating damage each turn.",
		test: "Pillage one improvement and repair it. Check the city’s marker count on both turns.",
		focus: "Reading and reacting to damaged plots",
		status: "Lua Pattern",
		copy: "Use this when a mechanic keys off whether plots are pillaged. The common structure is to scan owned territory or a city ring, count pillaged improvements and routes, then convert that damage state into rewards, penalties, attrition, or restoration logic.",
		deliverables: [
			"A helper that detects pillaged improvements and routes.",
			"A city or territory scan that converts pillage count into a live effect.",
			"A starter example for pillage rewards, damaged land penalties, or repair mechanics.",
		],
		example: {
			title: "Turn pillaged plots into a city penalty and recovery hook",
			summary: "This example counts pillaged plots in a city's workable ring and mirrors that total into a dummy building penalty that shrinks as repairs are completed.",
			files: [
				snippetFile(
					"Lua/Gameplay/PillageStateMechanics.lua",
					"lua",
					"local iDummyBuilding = GameInfoTypes.BUILDING_CMC_PILLAGE_PRESSURE\n\nlocal function countPillagedPlots(pCity)\n\tlocal iCount = 0\n\tfor iPlot = 0, pCity:GetNumCityPlots() - 1 do\n\t\tlocal pPlot = pCity:GetCityIndexPlot(iPlot)\n\t\tif pPlot and (pPlot:IsImprovementPillaged() or pPlot:IsRoutePillaged()) then\n\t\t\tiCount = iCount + 1\n\t\tend\n\tend\n\treturn iCount\nend\n\nlocal function syncPillagePenalty(pCity)\n\tpCity:SetNumRealBuilding(iDummyBuilding, countPillagedPlots(pCity))\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tsyncPillagePenalty(pCity)\n\tend\nend)",
					"Pillage scanner that turns damaged plots into a local effect and naturally updates as workers repair the land.",
				),
			],
		},
		touchpoints: [
			linkToLua("Plot:IsImprovementPillaged", "plot-isimprovementpillaged-122", "methods", "Primary improvement damage check for pillage mechanics."),
			linkToLua("Plot:IsRoutePillaged", "plot-isroutepillaged-147", "methods", "Needed when roads and railroads should count alongside improvements."),
			linkToLua("Unit:GetPillageChange", "unit-getpillagechange-202", "methods", "Useful when the recipe wants to scale rewards around pillage performance on the unit side too."),
			linkToPage(
				"Worked vs Unworked Resource / Plot Scanner",
				"/pattern-library",
				"Closest sibling when the mechanic needs a city ring plot scan, but the condition is damaged state instead of worked state.",
			),
		],
	},
	{
		title: "City Output Conversion Pattern",
		category: "city-event-hooks",
		when: "Convert part of a city’s current yield into another benefit.",
		replace: "Choose the source yield, rate and destination. Keep the conversion in the same units as the source.",
		mistake: "Check the units and rounding of the yield before applying the ratio.",
		test: "Log the source yield and compare the result with a hand calculation for two cities.",
		focus: "Turning one live city yield into another effect",
		status: "Lua Pattern",
		copy: "Use this when a city's current output should be partially converted into something else. Instead of hard coding a flat reward, read the city's live yield rate, scale it, then route the result into Production, Culture, Food, or some other destination each turn or on a trigger.",
		deliverables: [
			"A conversion helper that reads a city's current source yield and computes a scaled amount.",
			"A destination payload that spends or mirrors that value somewhere else without hard coded constants.",
			"Convert yields each turn, share them between cities, or adjust them when a threshold is reached.",
		],
		example: {
			title: "Convert part of Culture output into Production",
			summary: "This example reads each city's live Culture output, converts 25% of it into Production, and pushes that amount into the city's current build each turn.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityOutputConversion.lua",
					"lua",
					"local function getConvertedOutput(pCity)\n\tlocal iCultureRate = pCity:GetYieldRate(YieldTypes.YIELD_CULTURE)\n\treturn math.floor(iCultureRate * 0.25)\nend\n\nlocal function applyConversion(pCity)\n\tlocal iBonusProduction = getConvertedOutput(pCity)\n\tif iBonusProduction > 0 then\n\t\tpCity:ChangeProduction(iBonusProduction)\n\tend\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tapplyConversion(pCity)\n\tend\nend)",
					"Live city output conversion pattern. Swap the source yield, ratio, and destination payload to build other remapping mechanics.",
				),
			],
		},
		touchpoints: [
			linkToLua("City:GetYieldRate", "city-getyieldrate-273", "methods", "Preferred runtime source when the conversion should read the city's current full output for a yield."),
			linkToLua("City:GetYieldRateTimes100", "city-getyieldratetimes100-275", "methods", "Use this instead when the recipe needs fractional precision before rounding the converted result."),
			linkToLua("City:GetBaseYieldRate", "city-getbaseyieldrate-83", "methods", "Useful when the mechanic should convert only base city output and ignore temporary modifiers."),
			linkToPage("Yield Burst Helper", "/pattern-library", "Good companion when the converted value should be routed outward as a reward instead of directly changing city production."),
		],
	},
	{
		title: "Tech Unlock Listener",
		category: "city-event-hooks",
		when: "Respond to the completion of a technology or group of technologies.",
		replace: "Use a single technology ID or edit the list. Replace the example response inside the team loop.",
		mistake: "Team research can affect multiple players. Filter the technology before processing rewards.",
		test: "Research a matching and an unrelated technology and log each reward.",
		variants: ["Single technology", "Naval technologies"],
		focus: "Tech reactions",
		status: "Lua Pattern",
		copy: "React cleanly when a team gains a technology, then route that state change into a reward, a building sync, or a notification without duplicating the same unlock safety check everywhere.",
		deliverables: [
			"“TeamTechResearched” listener with a single target tech check.",
			"Find the players who belong to the team.",
			"A starter place to hang rewards, dummy buildings, or messages once the unlock lands.",
		],
		example: {
			title: "Tech listener variants",
			summary: "Use one version when a single named tech matters, then a second version when the real payload should branch by whole tech family or threshold.",
			files: [
				snippetFile(
					"Lua/Gameplay/TechUnlockListener.lua",
					"lua",
					'local iTargetTech = GameInfoTypes.TECH_COMPASS\n\nGameEvents.TeamTechResearched.Add(function(eTeam, eTech, iChange)\n\tif eTech ~= iTargetTech or (iChange or 0) <= 0 then\n\t\treturn\n\tend\n\tfor iPlayer = 0, GameDefines.MAX_CIV_PLAYERS - 1 do\n\t\tlocal pPlayer = Players[iPlayer]\n\t\tif pPlayer and pPlayer:IsAlive() and pPlayer:GetTeam() == eTeam then\n\t\t\tprint("[CMC] Team researched target tech for player", iPlayer)\n\t\tend\n\tend\nend)',
					"Compact unlock listener that keys off “TeamTechResearched” and only runs the payload path when the chosen tech is newly added.",
				),
				snippetFile(
					"Lua/Gameplay/NavalTechUnlockListener.lua",
					"lua",
					'local NAVAL_TECHS = {\n\t[GameInfoTypes.TECH_COMPASS] = true,\n\t[GameInfoTypes.TECH_ASTRONOMY] = true,\n}\n\nGameEvents.TeamTechResearched.Add(function(eTeam, eTech, iChange)\n\tif not NAVAL_TECHS[eTech] or (iChange or 0) <= 0 then\n\t\treturn\n\tend\n\tprint("[CMC] Naval tech unlocked for team", eTeam, eTech)\nend)',
					"Use this version when several related technologies should unlock the same reward.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.TeamTechResearched", "game-event-teamtechresearched-82", "game-events", "React when a team finishes researching a technology."),
			linkToLua("Team:IsHasTech", "team-ishastech-110", "methods", "Useful when the listener feeds into later gate checks."),
			linkToSchema("Technologies", "Validate the tech row and any downstream unlock text or prerequisites.", "rows"),
			linkToPage("Requirements Gate Pattern", "/pattern-library", "Natural companion when the researched tech should later open or close a gate instead of only firing an immediate reward."),
		],
	},
	{
		title: "Promotion Grant / Strip Logic",
		category: "units-promotions",
		when: "Add or remove a promotion while a unit meets a condition.",
		replace: "Choose the promotion and the eligibility rule. Remove only a promotion your script manages.",
		mistake: "Avoid stripping a permanent promotion granted by another source.",
		test: "Change the condition twice and check that the promotion follows it.",
		variants: ["Conditional grant", "Garrison check"],
		focus: "Dynamic promotions",
		status: "Lua Pattern",
		copy: "Add or remove promotions as conditions change, such as terrain, religion, era, or nearby buildings.",
		deliverables: [
			"Central helper that flips a promotion on or off from a boolean condition.",
			"Example unit loop or targeted unit update path.",
			"Schema references for the promotion rows and eligible unit combats.",
		],
		example: {
			title: "Promotion sync variants",
			summary: "Use one helper to add or remove a promotion. Change the condition to check terrain, a garrison, or another requirement.",
			files: [
				snippetFile(
					"Lua/Gameplay/PromotionSync.lua",
					"lua",
					"local iPromotion = GameInfoTypes.PROMOTION_CMC_VOLLEY_I\n\nlocal function syncPromotion(pUnit, shouldHave)\n\tif not pUnit then\n\t\treturn\n\tend\n\tpUnit:SetHasPromotion(iPromotion, shouldHave and true or false)\nend\n\nlocal function refreshUnit(pUnit)\n\tlocal pPlot = pUnit and pUnit:GetPlot()\n\tlocal shouldHave = pPlot and not pPlot:IsHills()\n\tsyncPromotion(pUnit, shouldHave)\nend",
					"One helper for setting or stripping a promotion when a live condition changes.",
				),
				snippetFile(
					"Lua/Gameplay/GarrisonPromotionSync.lua",
					"lua",
					`local iPromotion = GameInfoTypes.PROMOTION_CMC_GARRISON_GUARD

local function refreshGarrisonPromotion(pUnit)
	if not pUnit then
		return
	end
	local pPlot = pUnit:GetPlot()
	local pCity = pPlot and pPlot:GetPlotCity()
	local shouldHave = pCity and pCity:GetOwner() == pUnit:GetOwner()
	pUnit:SetHasPromotion(iPromotion, shouldHave and true or false)
end`,
					"Use this version to check whether the unit is garrisoned in a friendly city.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CanHavePromotion", "game-event-canhavepromotion-5", "gameEvents", "Use the event when the game needs to veto the promotion path entirely."),
			linkToSchema("UnitPromotions", "Promotion rows that the Lua helper is toggling on or off.", "rows"),
			linkToSchema("UnitPromotions_UnitCombats", "Keep the dynamic promotion aligned with the unit combats it is meant to affect.", "rows"),
			linkToPage("Unit Promoted Trigger", "/pattern-library", "Use this to trigger a reward or record a change after a promotion."),
		],
	},
	{
		title: "Dynamic Dummy Building Updater",
		category: "city-event-hooks",
		when: "Mirror a changing quantity with a hidden building count.",
		replace: "Choose the hidden building and replace the function that computes the desired count for each city.",
		mistake: "Write the current total rather than adding it again every turn.",
		test: "Run twice with a fixed count and once with zero. Check the building count each time.",
		focus: "Live building sync",
		status: "Lua Pattern",
		copy: "Recalculate the number of hidden buildings as conditions change. A city may lose its bonus if its religion or the state of the empire changes.",
		deliverables: [
			"Single sync function that calculates the correct building count.",
			"A recurring or event-driven caller that keeps the dummy row accurate.",
			"Schema references for the building class and effect rows attached to the dummy.",
		],
		example: {
			title: "Update the dummy building count",
			summary: "Calculate the live count, then write that count directly so the hidden proxy stays in sync with the current city state.",
			files: [
				snippetFile(
					"Lua/Gameplay/DynamicDummyUpdater.lua",
					"lua",
					"local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_GARRISON\n\nlocal function updateDummy(pCity)\n\tif not pCity then\n\t\treturn\n\tend\n\tlocal count = 0\n\tif pCity:IsCoastal(10) then\n\t\tcount = count + 1\n\tend\n\tif pCity:IsCapital() then\n\t\tcount = count + 1\n\tend\n\tpCity:SetNumRealBuilding(iDummy, count)\nend",
					"Dummy building updater that derives the hidden count from current city state instead of static grants.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Buildings", "The hidden proxy row that is being dynamically synced.", "rows"),
			linkToSchema("BuildingClasses", "Keep the dummy row on the right class while its count changes.", "rows"),
			linkToSchema("Building_YieldChanges", "Effect table that actually turns the hidden proxy into gameplay value.", "rows"),
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Common recurring hook when the sync should refresh from changing city state each turn."),
			linkToLua("City:SetNumRealBuilding", "city-setnumrealbuilding-355", "methods", "Core write helper when the computed dummy count needs to be applied back onto the city."),
			linkToPage(
				"Dummy Building Scaffold",
				"/pattern-library?pattern=dummy-building-scaffold",
				"Useful companion when the updater is syncing a hidden building carrier you have not scaffolded yet.",
			),
		],
	},
	{
		title: "Trait Driven Lua Effect",
		category: "city-event-hooks",
		when: "Apply one Lua effect to any leader with a particular trait.",
		replace: "Set the trait ID, then put your effect inside the eligible player branch.",
		mistake: "Resolve the actual leader and trait before starting a city loop.",
		test: "Compare leaders with and without the trait on the same turn.",
		focus: "Trait checks in code",
		status: "Lua Pattern",
		copy: "Check whether the current civ or leader carries the intended trait, then branch the Lua effect from that trait key instead of hardcoding one civilization type everywhere.",
		deliverables: [
			"Find the trait that controls the effect.",
			"A simple hook showing how to bail out for civs without the trait.",
			"Schema references for the trait and its leader setup.",
		],
		example: {
			title: "Turn effect that requires a trait",
			summary: "Trait checks make the mechanic portable if multiple civs or leaders may share the same scripted effect later.",
			files: [
				snippetFile(
					"Lua/Gameplay/TraitDrivenEffect.lua",
					"lua",
					"local TRAIT_TYPE = 'TRAIT_CMC_MARITIME_COMPACT'\n\nlocal function playerHasTrait(pPlayer)\n\tlocal leaderType = GameInfo.Leaders[pPlayer:GetLeaderType()] and GameInfo.Leaders[pPlayer:GetLeaderType()].Type\n\treturn leaderType and GameInfo.Leader_Traits{LeaderType = leaderType, TraitType = TRAIT_TYPE}() ~= nil\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() or not playerHasTrait(pPlayer) then\n\t\treturn\n\tend\n\tprint('[CMC] Trait-driven effect ran for player', iPlayer)\nend)",
					"Turn effect scaffold that branches from trait ownership instead of a hardcoded civilization type.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Traits", "Central trait row that the Lua logic should key off.", "rows"),
			linkToSchema("Leader_Traits", "Join table for resolving whether the current leader carries the trait.", "rows"),
			linkToSchema("Civilization_Leaders", "Useful when tracing the trait all the way back to the civilization package.", "rows"),
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Use this to run an effect each turn for players with the trait."),
		],
	},
	{
		title: "Unit Upgrade Carryover",
		category: "units-promotions",
		when: "Transfer tracked state from a unit to its upgrade.",
		replace: "Choose which state belongs to the new unit and which values should be discarded on upgrade.",
		mistake: "Use the old ID to read state and the new ID to store it.",
		test: "Upgrade a tracked unit and verify that only the new ID retains its state.",
		focus: "Upgrade persistence",
		status: "Lua Pattern",
		copy: "Preserve promotions, names, or custom state across upgrades so special units do not silently lose their scripted identity when they advance to the next class.",
		deliverables: [
			"Save names, markers, or promotions before upgrading a unit.",
			"A “UnitUpgraded” reapply block for the new unit.",
			"Schema references for the upgrade class and promotion rows involved.",
		],
		example: {
			title: "Upgrade carryover note",
			summary: "Store the custom state before the upgrade resolves, then reapply it when “UnitUpgraded” hands you the new unit ID.",
			files: [
				snippetFile(
					"Lua/Gameplay/UnitUpgradeCarryover.lua",
					"lua",
					"local upgradeState = {}\n\nlocal function rememberUnit(pUnit)\n\tif not pUnit then\n\t\treturn\n\tend\n\tupgradeState[pUnit:GetID()] = {\n\t\tname = pUnit:GetNameNoDesc(),\n\t\txp = pUnit:GetExperience(),\n\t}\nend\n\nlocal function restoreUnit(pUnit, state)\n\tif not pUnit or not state then\n\t\treturn\n\tend\n\tif state.name and state.name ~= '' then\n\t\tpUnit:SetName(state.name)\n\tend\n\tpUnit:SetExperience(math.max(pUnit:GetExperience(), state.xp or 0))\nend\n\nGameEvents.UnitUpgraded.Add(function(iPlayer, iOldUnit, iNewUnit, bGoodyHut)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pUnit = pPlayer and pPlayer:GetUnitByID(iNewUnit)\n\tlocal state = upgradeState[iOldUnit]\n\tif not pUnit or not state then\n\t\treturn\n\tend\n\trestoreUnit(pUnit, state)\n\tupgradeState[iOldUnit] = nil\nend)",
					"Core pattern for remembering custom unit state and restoring it through the “UnitUpgraded” event once the new unit exists.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.UnitUpgraded", "game-event-unitupgraded-89", "game-events", "Restore custom unit data after an upgrade."),
			linkToSchema("Unit_ClassUpgrades", "Upgrade chain table to verify which target class the special unit is entering.", "rows"),
			linkToSchema("UnitPromotions", "Check which promotions the upgraded unit should receive again.", "rows"),
			linkToSchema("Units", "Validate both the source and upgraded unit rows.", "rows"),
		],
	},
	{
		title: "Religion / Belief Condition Check",
		category: "map-targeting",
		when: "Check a local majority, a holy city or ownership of a belief.",
		replace: "Set the relevant religion or belief and pick where to check it, such as the city or founder.",
		mistake: "A majority in one city does not imply that its owner founded the religion.",
		test: "Compare the holy city with a converted city under another player.",
		variants: ["City majority", "Holy city", "Belief ownership"],
		focus: "Religion gates",
		status: "Lua Pattern",
		copy: "Keep common religion checks together. Does the city follow a religion? Is it a holy city? Does the player have the belief needed for the reward?",
		deliverables: [
			"Check the city’s religion and handle cases where it has none.",
			"Look up belief effects for ordinary cities and holy cities.",
			"A clean place to hand off into rewards, dummy buildings, or restrictions.",
		],
		example: {
			title: "Religion gate variants",
			summary:
				"Check the city’s majority religion, its holy city status, and the player’s beliefs separately before applying the reward.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityMajorityReligionGate.lua",
					"lua",
					"local function cityPassesReligionGate(pCity)\n\tif not pCity then\n\t\treturn false, nil\n\tend\n\tlocal eReligion = pCity:GetReligiousMajority()\n\tif eReligion == nil or eReligion == -1 then\n\t\treturn false, nil\n\tend\n\treturn true, eReligion\nend",
					"Starter gate for mechanics that should only run in cities with an active majority religion, while also returning the resolved religion ID for follow-up reward logic.",
				),
				snippetFile(
					"Lua/Gameplay/HolyCityReligionGate.lua",
					"lua",
					"local function cityIsHolyCityForFounder(pPlayer, pCity)\n\tif not pPlayer or not pCity then\n\t\treturn false, nil\n\tend\n\tlocal eReligion = pPlayer:GetReligionCreatedByPlayer()\n\tif not eReligion or eReligion <= 0 then\n\t\treturn false, nil\n\tend\n\tlocal pHolyCity = Game.GetHolyCityForReligion(eReligion, pPlayer:GetID())\n\tif not pHolyCity then\n\t\treturn false, eReligion\n\tend\n\treturn pHolyCity:GetID() == pCity:GetID(), eReligion\nend",
					"Use this when the mechanic should only open in the founder's holy city instead of any city that happens to follow the religion.",
				),
				snippetFile(
					"Lua/Gameplay/BeliefOwnershipGate.lua",
					"lua",
					"local function religionOwnsBelief(eReligion, eBelief)\n\tif not eReligion or eReligion <= 0 or not eBelief then\n\t\treturn false\n\tend\n\tfor _, beliefID in pairs(Game.GetBeliefsInReligion(eReligion) or {}) do\n\t\tif beliefID == eBelief then\n\t\t\treturn true\n\t\tend\n\tend\n\treturn false\nend\n\nlocal function playerOwnsBelief(pPlayer, eBelief)\n\tif not pPlayer then\n\t\treturn false, nil\n\tend\n\tlocal eReligion = pPlayer:GetReligionCreatedByPlayer()\n\tif not eReligion or eReligion <= 0 then\n\t\treturn false, nil\n\tend\n\treturn religionOwnsBelief(eReligion, eBelief), eReligion\nend",
					"Belief variant for cases where the civ must actually own a specific belief before a special reward path, dummy building, or restriction should activate.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Religions", "Base religion table behind city and civ religion checks.", "rows"),
			linkToSchema("Beliefs", "Check which beliefs grant a reward or impose a restriction.", "rows"),
			linkToSchema("Belief_HolyCityYieldChanges", "Look up the bonuses a holy city receives.", "rows"),
			linkToSchema("Belief_CityYieldChanges", "Look up the effects of beliefs on individual cities.", "rows"),
			linkToLua("City:GetReligiousMajority", "city-getreligiousmajority-233", "methods", "Check the majority religion before updating a city’s dummy buildings."),
			linkToLua(
				"Player:GetReligionCreatedByPlayer",
				"player-getreligioncreatedbyplayer-490",
				"methods",
				"Find the religion the player founded before checking its holy city or beliefs.",
			),
			linkToLua(
				"Game.GetHolyCityForReligion",
				"game-getholycityforreligion-94",
				"methods",
				"Use this when the gate should only pass for the founder's holy city rather than every converted city.",
			),
			linkToLua("Game.GetBeliefsInReligion", "game-getbeliefsinreligion-58", "methods", "Useful when the gate should open only if the founded religion owns a specific belief."),
			linkToLua("GameEvents.ReligionFounded", "game-event-religionfounded-76", "gameEvents", "Use the founded hook when the condition gate should only open from the one-time founder moment."),
			linkToLua("GameEvents.CityConvertsReligion", "game-event-cityconvertsreligion-29", "gameEvents", "Use the conversion hook to check again when a city’s majority religion changes."),
			linkToPage("Religion Support", "/religion-support", "Useful reference when the gate logic needs a quick lookup for religion names, text keys, and support metadata."),
		],
	},
	{
		title: "Plot Search Pattern",
		category: "map-targeting",
		when: "Find a suitable plot before placing a unit or improvement.",
		replace: "Choose whether the plot must fit a unit or improvement. Adjust the distance and terrain tests.",
		mistake: "A missing candidate is a valid result. Handle it before changing the map.",
		test: "Test a clear area and a completely blocked area.",
		variants: ["Unit placement", "Improvement placement"],
		focus: "Valid placement",
		status: "Lua Pattern",
		copy: "Search outward from a city or unit until you find a legal plot for a spawn, improvement, or map effect. This avoids the common bug where scripts try to place things on an invalid tile and silently fail.",
		deliverables: [
			"A search within a radius that checks each candidate plot.",
			"A stable fallback order for plots around a city.",
			"Schema references for the units or improvements that will use the chosen plot.",
		],
		example: {
			title: "Plot search variants",
			summary: "Use one search shape for unit placement and another for improvement stamping so the validity rule stays tied to the actual job.",
			files: [
				snippetFile(
					"Lua/Gameplay/FindValidPlot.lua",
					"lua",
					"local function findNearestValidPlot(pCity, maxRadius)\n\tlocal pOrigin = pCity and Map.GetPlot(pCity:GetX(), pCity:GetY())\n\tif not pOrigin then\n\t\treturn nil\n\tend\n\tfor radius = 1, maxRadius do\n\t\tfor dx = -radius, radius do\n\t\t\tfor dy = -radius, radius do\n\t\t\t\tlocal pPlot = Map.PlotXYWithRangeCheck(pOrigin:GetX(), pOrigin:GetY(), dx, dy, radius)\n\t\t\t\tif pPlot and not pPlot:IsWater() and not pPlot:IsCity() and not pPlot:IsMountain() then\n\t\t\t\t\treturn pPlot\n\t\t\t\tend\n\t\t\tend\n\t\tend\n\tend\n\treturn nil\nend",
					"Find the nearest legal land tile within a radius, excluding mountains and cities.",
				),
				snippetFile(
					"Lua/Gameplay/FindImprovementCandidate.lua",
					"lua",
					`local function findImprovementCandidate(pCity, maxRadius)
	local pOrigin = pCity and Map.GetPlot(pCity:GetX(), pCity:GetY())
	if not pOrigin then
		return nil
	end
	for radius = 1, maxRadius do
		for dx = -radius, radius do
			for dy = -radius, radius do
				local pPlot = Map.PlotXYWithRangeCheck(pOrigin:GetX(), pOrigin:GetY(), dx, dy, radius)
				if pPlot and not pPlot:IsWater() and not pPlot:IsCity() and not pPlot:IsMountain() and pPlot:GetImprovementType() == -1 and pPlot:GetResourceType(-1) == -1 then
					return pPlot
				end
			end
		end
	end
	return nil
end`,
					"Use this version to find empty land where you can place an improvement.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Spawn helpers usually feed the resolved plot into a unit creation call.", "rows"),
			linkToSchema("Builds", "Improvement or worker patterns often pair the plot search with a build choice.", "rows"),
			linkToSchema("Improvements", "Check that the tile is still empty and can accept the improvement.", "rows"),
			linkToPage(
				"Nearest Valid Plot Finder",
				"/pattern-library",
				"Use the stricter follow-up recipe when the placement rules need fallback ordering and failure handling instead of a tiny starter loop.",
			),
		],
	},
	{
		title: "Distance + Closest Resolver",
		category: "map-targeting",
		when: "Find the closest city or unit matching a condition.",
		replace: "Keep the distance helper and pass your own starting plot, candidates and domain in the calling file.",
		mistake: "Use hex distance and handle an empty candidate list.",
		test: "Place two candidates at different distances and remove the nearer one.",
		focus: "Spatial queries",
		status: "Lua Pattern",
		copy: "Use one helper to measure distances and find the closest city, unit, or plot. Reuse it to limit the search radius or pick a tile for a reward.",
		deliverables: [
			"Measure the distance between two plots or between a city and a plot.",
			"Nearest match loop for cities, units, or any other collection with coordinates.",
			"A reusable scaffold for 'closest valid X' queries with a filter callback.",
		],
		example: {
			title: "Measure distance and find the nearest target",
			summary: "Keep the raw distance math in small helpers, then reuse the same nearest match loop for cities, units, or filtered plots.",
			files: [
				snippetFile(
					"Lua/Gameplay/DistanceHelpers.lua",
					"lua",
					"local function distanceBetweenPlots(pPlotA, pPlotB)\n\tif not pPlotA or not pPlotB then\n\t\treturn nil\n\tend\n\treturn Map.PlotDistance(pPlotA:GetX(), pPlotA:GetY(), pPlotB:GetX(), pPlotB:GetY())\nend\n\nlocal function distanceFromPlotToCity(pPlot, pCity)\n\tif not pPlot or not pCity then\n\t\treturn nil\n\tend\n\treturn Map.PlotDistance(pPlot:GetX(), pPlot:GetY(), pCity:GetX(), pCity:GetY())\nend\n\nlocal function findClosestCity(pPlayer, pOriginPlot, predicate)\n\tlocal bestCity = nil\n\tlocal bestDistance = nil\n\tif not pPlayer or not pOriginPlot then\n\t\treturn nil, nil\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tif not predicate or predicate(pCity) then\n\t\t\tlocal distance = distanceFromPlotToCity(pOriginPlot, pCity)\n\t\t\tif distance and (bestDistance == nil or distance < bestDistance) then\n\t\t\t\tbestCity = pCity\n\t\t\t\tbestDistance = distance\n\t\t\tend\n\t\tend\n\tend\n\treturn bestCity, bestDistance\nend\n\nlocal function findClosestUnit(pPlayer, pOriginPlot, predicate)\n\tlocal bestUnit = nil\n\tlocal bestDistance = nil\n\tif not pPlayer or not pOriginPlot then\n\t\treturn nil, nil\n\tend\n\tfor pUnit in pPlayer:Units() do\n\t\tif not predicate or predicate(pUnit) then\n\t\t\tlocal pUnitPlot = pUnit:GetPlot()\n\t\t\tlocal distance = distanceBetweenPlots(pOriginPlot, pUnitPlot)\n\t\t\tif distance and (bestDistance == nil or distance < bestDistance) then\n\t\t\t\tbestUnit = pUnit\n\t\t\t\tbestDistance = distance\n\t\t\tend\n\t\tend\n\t\tend\n\treturn bestUnit, bestDistance\nend\n\n-- Example usages:\n-- local pNearestCity, cityDistance = findClosestCity(pPlayer, pOriginPlot, function(pCity)\n-- \treturn pCity:IsCoastal(10)\n-- end)\n--\n-- local pNearestUnit, unitDistance = findClosestUnit(pPlayer, pOriginPlot, function(pUnit)\n-- \treturn pUnit:GetDomainType() == DomainTypes.DOMAIN_LAND\n-- end)\n\nCMCDistance = {\n\tdistanceBetweenPlots = distanceBetweenPlots,\n\tdistanceFromPlotToCity = distanceFromPlotToCity,\n\tfindClosestCity = findClosestCity,\n\tfindClosestUnit = findClosestUnit,\n}",
					"Reusable helper file for plot distance, distance to a city, nearest city, and nearest unit. Swap the predicate to turn 'closest of X' into 'closest coastal city', 'closest damaged unit', or any other filtered target.",
				),
				snippetFile(
					"Lua/Gameplay/DistanceExamples.lua",
					"lua",
					'include("DistanceHelpers")\nlocal iPlayer = Game.GetActivePlayer()\nlocal pPlayer = Players[iPlayer]\nlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\nlocal pOriginPlot = pCapital and Map.GetPlot(pCapital:GetX(), pCapital:GetY())\n\nif pPlayer and pOriginPlot then\n\tlocal pCoastalCity, coastalDistance = CMCDistance.findClosestCity(pPlayer, pOriginPlot, function(pCity)\n\t\treturn pCity:IsCoastal(10)\n\tend)\n\n\tlocal pLandUnit, unitDistance = CMCDistance.findClosestUnit(pPlayer, pOriginPlot, function(pUnit)\n\t\treturn pUnit:GetDomainType() == DomainTypes.DOMAIN_LAND\n\tend)\n\n\tprint("[CMC] Closest coastal city", pCoastalCity and pCoastalCity:GetName(), coastalDistance)\n\tprint("[CMC] Closest land unit", pLandUnit and pLandUnit:GetName(), unitDistance)\nend',
					"Example consumer showing distance to the nearest coastal city and nearest land unit from the capital tile.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Convenient source city when the origin tile or comparison city is the capital."),
			linkToSchema("Units", "Useful when the closest target is a unit type or when the query should filter to specific units.", "rows"),
			linkToSchema("Civilization_CityNames", "City examples often start from a city collection even when the real goal is spatial filtering.", "rows"),
			linkToLua("Map.PlotDistance", "map-plotdistance-32", "methods", "Measure the distance between two plots."),
		],
	},
	{
		title: "Strategic / Luxury Resource Spawn",
		category: "map-targeting",
		when: "Place a resource after checking terrain and ownership.",
		replace: "Choose the resource, deposit size and improvement. Restrict the search to valid terrain.",
		mistake: "Avoid replacing an existing resource unintentionally.",
		test: "Test an empty valid tile and an occupied tile. Compare resource type and quantity.",
		focus: "Map resource placement",
		status: "Lua Pattern",
		copy: "Spawn a strategic or luxury resource onto a valid plot after you have already resolved the target tile. This is useful for event rewards, map scripts, effects from improvements, or one-off scripted discoveries.",
		deliverables: [
			"Plot resource placement scaffold.",
			"Optional improvement pairing when the resource should appear with worked infrastructure.",
			"A clean validity block before the resource is written to the map.",
		],
		example: {
			title: "Spawn iron on a resolved plot",
			summary: "Resolve the plot first, verify that it is legal, then write the resource and optional improvement in one place.",
			files: [
				snippetFile(
					"Lua/Gameplay/SpawnResource.lua",
					"lua",
					"local iIron = GameInfoTypes.RESOURCE_IRON\nlocal iMine = GameInfoTypes.IMPROVEMENT_MINE\n\nlocal function spawnResourceOnPlot(pPlot, iResource, quantity)\n\tif not pPlot or pPlot:IsCity() or pPlot:IsMountain() or pPlot:IsWater() then\n\t\treturn false\n\tend\n\tpPlot:SetResourceType(iResource, quantity or 1)\n\treturn true\nend\n\nlocal function grantIronDeposit(pPlot)\n\tif spawnResourceOnPlot(pPlot, iIron, 2) then\n\t\tpPlot:SetImprovementType(iMine)\n\t\treturn true\n\tend\n\treturn false\nend",
					"Check whether the chosen plot can hold the resource, then add it with an optional improvement.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Resources", "Validate the strategic or luxury resource row before writing it to the map.", "rows"),
			linkToSchema("ResourceClasses", "Useful when the reward should only target a strategic or luxury class of resource.", "rows"),
			linkToSchema("Resource_QuantityTypes", "Reference the normal quantity expectations for placed resources.", "rows"),
			linkToSchema("Improvements", "Often paired with resource placement when the script should also add the workable improvement.", "rows"),
			linkToLua("Plot:SetResourceType", "plot-setresourcetype-179", "methods", "Place a resource on the selected plot."),
		],
	},
	{
		title: "Unit Spawn Workflow",
		category: "units-promotions",
		when: "Spawn a unit at a city or move to a nearby valid plot.",
		replace: "Set the unit type and the starting city. Choose what happens if the nearest plot is occupied.",
		mistake: "Check for a valid plot before applying post spawn effects.",
		test: "Test once at a clear city and once with a blocked destination.",
		variants: ["City anchor", "Nearby fallback"],
		focus: "Basic unit creation",
		status: "Lua Pattern",
		copy: "Spawn a unit from a known city or plot, then immediately do the usual follow-up work: damage, experience, promotions, custom naming, and player feedback. This is the smaller baseline pattern before more specialized unit reward scripts.",
		deliverables: [
			"“InitUnit” style creation scaffold from a city or chosen plot.",
			"Optional setup for promotions, damage, or names after the unit appears.",
			"A notification path so the player can see the created unit resolve.",
		],
		example: {
			title: "Spawn workflow variants",
			summary: "Start with a unit in the city. Use the second version if you need a safer tile nearby.",
			files: [
				snippetFile(
					"Lua/Gameplay/SpawnUnitWorkflow.lua",
					"lua",
					'local iUnitType = GameInfoTypes.UNIT_SPEARMAN\nlocal iPromotion = GameInfoTypes.PROMOTION_DRILL_1\n\nlocal function spawnGuardUnit(pPlayer, pCity)\n\tif not pPlayer or not pCity then\n\t\treturn nil\n\tend\n\tlocal pUnit = pPlayer:InitUnit(iUnitType, pCity:GetX(), pCity:GetY())\n\tif not pUnit then\n\t\treturn nil\n\tend\n\tpUnit:SetHasPromotion(iPromotion, true)\n\tpUnit:SetDamage(5)\n\tpUnit:SetName(\"City Guard\")\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, \"A guard unit has been raised.\", \"Unit Spawned\", pCity:GetX(), pCity:GetY())\n\treturn pUnit\nend',
					"Create the unit, configure it, and notify the player.",
				),
				snippetFile(
					"Lua/Gameplay/SpawnUnitWithFallbackPlot.lua",
					"lua",
					`local iUnitType = GameInfoTypes.UNIT_SPEARMAN

local function findSpawnPlotAroundCity(pCity, maxRadius)
	local pOrigin = pCity and Map.GetPlot(pCity:GetX(), pCity:GetY())
	if not pOrigin then
		return nil
	end
	for radius = 0, maxRadius do
		for dx = -radius, radius do
			for dy = -radius, radius do
				local pPlot = Map.PlotXYWithRangeCheck(pOrigin:GetX(), pOrigin:GetY(), dx, dy, radius)
				if pPlot and not pPlot:IsWater() and not pPlot:IsCity() and not pPlot:IsMountain() then
					return pPlot
				end
			end
		end
	end
	return pOrigin
end

local function spawnUnitWithFallback(pPlayer, pCity)
	local pSpawnPlot = findSpawnPlotAroundCity(pCity, 2)
	if not pPlayer or not pSpawnPlot then
		return nil
	end
	return pPlayer:InitUnit(iUnitType, pSpawnPlot:GetX(), pSpawnPlot:GetY())
end`,
					"Use this version to find a safe tile near the city when the city tile itself may be unsuitable.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Validate the unit row that the script will create.", "rows"),
			linkToSchema("UnitClasses", "Useful when the unit type is chosen from or compared against a class.", "rows"),
			linkToSchema("UnitPromotions", "Promotion rows commonly attached right after the unit spawns.", "rows"),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Use the capital as the starting point for the new unit."),
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Show the player where the spawned unit appeared."),
			linkToPage(
				"Plot Search Pattern",
				"/pattern-library",
				"Useful companion when the fallback spawn version should first resolve a legal nearby tile instead of always using the city coordinates.",
			),
			{
				label: "Unit Spawn Helper",
				href: "/pattern-library",
				note: "Use the focused companion when the same spawn pattern should be reduced to one reliable anchor and a tighter helper surface.",
			},
			{
				label: "Unit Created Post-Spawn Setup",
				href: "/pattern-library",
				note: "Use this when every new unit needs the same setup.",
			},
		],
	},
	{
		title: "Unit Tracking Table",
		category: "state-safety",
		when: "Remember data for individual units during play.",
		replace: "Store only the fields needed by the effect. Include the player ID in each unit key.",
		mistake: "A unit ID is scoped to its owner. Clean stale entries after removal.",
		test: "Track units from two owners and remove one. Inspect the remaining keys.",
		focus: "Runtime unit state",
		status: "Lua Pattern",
		copy: "Track units in a Lua table keyed by owner and unit ID so custom state survives across repeated hook calls. This is useful for tagging scripted units, cooldown ownership, remembered promotions, or cleanup jobs.",
		deliverables: ["Composite unit key helper so rows do not collide across players.", "A tracking table for custom unit state.", "A cleanup pattern for dead or missing units."],
		example: {
			title: "Track scripted units by owner + id",
			summary: "Use a composite key instead of a bare unit ID, then clean dead entries during a recurring pass.",
			files: [
				snippetFile(
					"Lua/Gameplay/TrackedUnits.lua",
					"lua",
					"local trackedUnits = {}\n\nlocal function unitKey(iPlayer, iUnit)\n\treturn string.format('%d:%d', iPlayer, iUnit)\nend\n\nlocal function trackUnit(iPlayer, pUnit, data)\n\tif not pUnit then\n\t\treturn\n\tend\n\ttrackedUnits[unitKey(iPlayer, pUnit:GetID())] = data or {}\nend\n\nlocal function getTrackedUnit(iPlayer, iUnit)\n\treturn trackedUnits[unitKey(iPlayer, iUnit)]\nend\n\nlocal function pruneTrackedUnits()\n\tfor key, entry in pairs(trackedUnits) do\n\t\tlocal iPlayer, iUnit = string.match(key, '^(%d+):(%d+)$')\n\t\tlocal pPlayer = Players[tonumber(iPlayer)]\n\t\tlocal pUnit = pPlayer and pPlayer:GetUnitByID(tonumber(iUnit))\n\t\tif not pUnit then\n\t\t\ttrackedUnits[key] = nil\n\t\tend\n\tend\nend\n\nreturn {\n\ttrackUnit = trackUnit,\n\tgetTrackedUnit = getTrackedUnit,\n\tpruneTrackedUnits = pruneTrackedUnits,\n}",
					"Track flags and other state for each unit so you can clean them up later.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Tracked runtime state usually refers back to a real unit row and type.", "rows"),
			linkToSchema("UnitPromotions", "Common companion data when tracked units gain or lose scripted promotion state.", "rows"),
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Convenient recurring hook for pruning dead tracked units or updating tracked state."),
		],
	},
	{
		title: "City Tracking Table",
		category: "state-safety",
		when: "Track a city across repeated callbacks.",
		replace: "Choose the city data to store and decide whether it follows the city when ownership changes.",
		mistake: "Recheck the owner after capture before resolving a saved city ID.",
		test: "Save two cities, capture one and check both lookups.",
		focus: "Runtime city state",
		status: "Lua Pattern",
		copy: "Use the player ID and city ID together to track a city in Lua. This lets you record rewards that fire once per city, progress, or pending cleanup.",
		deliverables: ["Composite city key helper.", "A table for tracking flags or other data for each city.", "A recurring cleanup or refresh pattern for removed or transferred cities."],
		example: {
			title: "Track city progression state",
			summary: "City IDs are unique only within a player’s empire. Store both IDs and look up the city again when reading the saved data.",
			files: [
				snippetFile(
					"Lua/Gameplay/TrackedCities.lua",
					"lua",
					"local trackedCities = {}\n\nlocal function cityKey(iPlayer, iCity)\n\treturn string.format('%d:%d', iPlayer, iCity)\nend\n\nlocal function trackCity(iPlayer, pCity, data)\n\tif not pCity then\n\t\treturn\n\tend\n\ttrackedCities[cityKey(iPlayer, pCity:GetID())] = data or {}\nend\n\nlocal function getTrackedCity(iPlayer, iCity)\n\treturn trackedCities[cityKey(iPlayer, iCity)]\nend\n\nlocal function pruneTrackedCities()\n\tfor key in pairs(trackedCities) do\n\t\tlocal iPlayer, iCity = string.match(key, '^(%d+):(%d+)$')\n\t\tlocal pPlayer = Players[tonumber(iPlayer)]\n\t\tlocal pCity = pPlayer and pPlayer:GetCityByID(tonumber(iCity))\n\t\tif not pCity then\n\t\t\ttrackedCities[key] = nil\n\t\tend\n\tend\nend\n\nreturn {\n\ttrackCity = trackCity,\n\tgetTrackedCity = getTrackedCity,\n\tpruneTrackedCities = pruneTrackedCities,\n}",
					"Track each city using both its owner’s ID and its city ID.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Common place to refresh or prune tracked city state."),
			linkToSchema("Buildings", "Tracked city state often drives whether a city should receive a building effect.", "rows"),
			linkToSchema("Civilization_CityNames", "Useful when city scripts need to compare or report on known city identities.", "rows"),
		],
	},
	{
		title: "Religious Unit Handling",
		category: "units-promotions",
		when: "Create a religious unit with the intended religious affiliation.",
		replace: "Set the religious unit type and the religion it should carry. Check how many spreads it receives.",
		mistake: "Check the source city’s religion before moving the unit.",
		test: "Spawn in a converted city and check the unit’s religion after placement.",
		focus: "Faith unit gotchas",
		status: "Lua Pattern",
		copy: "Religious units need city context that already carries the intended religion. A common gotcha is that the unit only picks up the religion correctly if it is spawned in a city that already has that religion first, rather than being created on an arbitrary tile and expected to inherit it later.",
		deliverables: [
			"A spawn flow that resolves the source city before the unit is created.",
			"A clear gotcha note about religion inheritance on spawned religious units.",
			"Religion schema references for belief and religion setup behind the unit logic.",
		],
		example: {
			title: "Spawn in religion city, then relocate",
			summary: "Resolve a city that already has the intended religion, spawn the unit there first so it inherits the right religious state, then move it to the real destination plot afterward.",
			files: [
				snippetFile(
					"Lua/Gameplay/ReligiousUnitSpawn.lua",
					"lua",
					"local iMissionary = GameInfoTypes.UNIT_MISSIONARY\n\nlocal function findReligionCity(pPlayer)\n\tfor pCity in pPlayer:Cities() do\n\t\tlocal religion = pCity:GetReligiousMajority()\n\t\tif religion and religion ~= -1 then\n\t\t\treturn pCity, religion\n\t\tend\n\tend\n\treturn nil, nil\nend\n\nlocal function spawnMissionaryAtTarget(pPlayer, pTargetPlot)\n\tlocal pCity, religion = findReligionCity(pPlayer)\n\tif not pCity or not pTargetPlot then\n\t\treturn nil, nil\n\tend\n\n\t-- Important gotcha: spawn the religious unit in the city that already has the religion first.\n\t-- If you create it directly on an arbitrary target tile, you can end up with a unit that does not carry the intended religion state.\n\tlocal pUnit = pPlayer:InitUnit(iMissionary, pCity:GetX(), pCity:GetY())\n\tif not pUnit then\n\t\treturn nil, religion\n\tend\n\n\tpUnit:SetXY(pTargetPlot:GetX(), pTargetPlot:GetY())\n\treturn pUnit, religion\nend",
					"Create a religious unit in a city that follows the religion, then move it to the chosen plot.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Religious units still start from normal unit rows and type definitions.", "rows"),
			linkToSchema("Religions", "Religion rows behind the city religious context the unit should inherit.", "rows"),
			linkToSchema("Beliefs", "Belief mechanics often determine why the religious unit is being created in the first place.", "rows"),
			linkToSchema("Belief_EraFaithUnitPurchase", "Check which units the player can purchase with faith.", "rows"),
			linkToLua("Player:InitUnit", "player-initunit-614", "methods", "Create a religious unit at the chosen coordinates."),
			{
				label: "Religion / Belief Condition Check",
				href: "/pattern-library",
				note: "Use this to check religion or belief requirements before creating the unit.",
			},
		],
	},
	{
		title: "Cooldown + Notification Combo",
		category: "rewards-feedback",
		when: "Notify the player only when a timed reward is available.",
		replace: "Set the save key, delay and message. Show the notification only after granting the reward.",
		mistake: "Keep the notification and the grant under the same cooldown check.",
		test: "Trigger twice during the cooldown and once after it expires. Count the notifications.",
		focus: "Safe player feedback",
		status: "Lua Pattern",
		copy: "Combine the two things that usually belong together: a persisted cooldown so the effect only fires on the intended cadence, and a notification so the player sees when it actually resolved.",
		deliverables: [
			"Cooldown guard plus notification call in the same scaffold.",
			"A clear place to stamp the turn before or after the reward path.",
			"Text and coordinate handling that can be reused across multiple mechanics.",
		],
		example: {
			title: "Notification with a cooldown",
			summary: "Check the cooldown first, stamp it, then notify the player only when the gated effect really fires.",
			files: [
				snippetFile(
					"Lua/Gameplay/CooldownNotification.lua",
					"lua",
					'include("TriggerGuards")\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pCapital or not CMCTriggerGuards.oncePerPlayerTurn(iPlayer, "CapitalPulse") then\n\t\treturn\n\tend\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your capital pulse resolved this turn.", "Capital Pulse", pCapital:GetX(), pCapital:GetY())\nend)',
					"Track a cooldown and notify the player when a recurring effect fires.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Use this hook to check the cooldown and send the notification."),
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Tell the player when the effect takes place."),
			linkToLua("Game.GetGameTurn", "game-getgameturn-80", "methods", "Back the cooldown stamp with the current turn."),
			{
				label: "SaveData Cooldown / Once Per City / Once Per Player",
				href: "/pattern-library",
				note: "Use the SaveData recipe for separate keys for each player or city.",
			},
			{
				label: "Notification Utility Wrapper",
				href: "/pattern-library",
				note: "Use the notification helper to reach one player, all players, or only those who have met the relevant civilization.",
			},
		],
	},
	{
		title: "City Capture / Found / Construct Hooks",
		category: "city-event-hooks",
		when: "Choose the correct point in a city’s lifecycle for a check or change.",
		replace: "Choose one city event and replace the example action with your own city effect.",
		mistake: "Keep construction checks free of side effects. Founding and capture happen separately.",
		test: "Try construction, founding and capture and log which callback runs for each.",
		variants: ["Construction check", "City founded", "City captured"],
		focus: "City lifecycle hooks",
		status: "Lua Pattern",
		copy: "Keep city lifecycle logic grouped by when the city is being founded, captured, or asked to construct something. The safe data you can read varies by hook, so the recipe should make that explicit.",
		deliverables: [
			"Hooks for founding and capturing cities and checking construction requirements.",
			"Notes on when to check an event immediately and when to update the city on the next turn.",
			"Schema references for the building and city rows these hooks often affect.",
		],
		example: {
			title: "City lifecycle hook map",
			summary: "Split city lifecycle logic by when the game is asking a question, when a city is founded, and when ownership changes after capture.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityLifecycleHooks.lua",
					"lua",
					"local iTarget = GameInfoTypes.BUILDING_CMC_HARBOR_OFFICE\n\nGameEvents.CityCanConstruct.Add(function(iPlayer, iCity, eBuilding)\n\tif eBuilding ~= iTarget then\n\t\treturn true\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCity = pPlayer and pPlayer:GetCityByID(iCity)\n\treturn pCity and not pCity:IsOccupied()\nend)",
					"Check whether the city can start construction before the building enters production.",
				),
				snippetFile(
					"Lua/Gameplay/CityFoundedHooks.lua",
					"lua",
					'local iDummy = GameInfoTypes.BUILDING_CMC_FOUNDING_MARKER\n\nGameEvents.PlayerCityFounded.Add(function(iPlayer, iPlotX, iPlotY)\n\tlocal pPlot = Map.GetPlot(iPlotX, iPlotY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pCity then\n\t\treturn\n\tend\n\tpCity:SetNumRealBuilding(iDummy, 1)\n\tprint("Initialized founded city:", pCity:GetName())\nend)',
					"Run the initial setup as soon as the new city exists on the map.",
				),
				snippetFile(
					"Lua/Gameplay/CityCaptureHooks.lua",
					"lua",
					'local iOccupiedDummy = GameInfoTypes.BUILDING_CMC_OCCUPATION_STATE\n\nGameEvents.CityCaptureComplete.Add(function(iOldPlayer, bCapital, iPlotX, iPlotY, iCity, iOldPop, bConquest)\n\tlocal pPlot = Map.GetPlot(iPlotX, iPlotY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pCity then\n\t\treturn\n\tend\n\tif bConquest then\n\t\tpCity:SetNumRealBuilding(iOccupiedDummy, 0)\n\t\tprint("Post-capture cleanup for:", pCity:GetName(), bCapital, iOldPop)\n\tend\nend)',
					"After a capture, clear obsolete effects and apply the new owner’s effects.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityCanConstruct", "game-event-citycanconstruct-22", "gameEvents", "Use this hook when local conditions should prevent construction."),
			linkToLua("GameEvents.PlayerCanConstruct", "game-event-playercanconstruct-62", "gameEvents", "Apply the restriction to the whole empire."),
			linkToSchema("Buildings", "Most city lifecycle hooks eventually gate or react to a building row.", "rows"),
			linkToSchema("Civilization_CityNames", "Use this hook to name or initialize a new city.", "rows"),
			{
				label: "City Founded Initialization",
				href: "/pattern-library",
				note: "Read this next when the lifecycle branch you care about is immediate one-time setup right after founding.",
			},
			{
				label: "City Capture Follow-Up",
				href: "/pattern-library",
				note: "Use this after a conquest to reset the city’s effects for its new owner.",
			},
			{
				label: "City Constructed / Project Created Trigger",
				href: "/pattern-library",
				note: "Use the completion hook for effects that should fire after a building or project is finished.",
			},
		],
	},
	{
		title: "Yield Burst Helper",
		category: "rewards-feedback",
		when: "Grant one yield or several benefits immediately.",
		replace: "Choose the amounts, destination and notification text for each resource granted.",
		mistake: "Keep a single trigger responsible for the payout.",
		test: "Record balances before and after one call. Check the exact difference.",
		variants: ["Single yield", "Multiple yields"],
		focus: "Immediate rewards",
		status: "Lua Pattern",
		copy: "Reuse the same helpers to grant instant rewards such as gold, culture, science, or faith and notify the player.",
		deliverables: [
			"Single helper for awarding one or more burst yields.",
			"A starter notification path that reports the burst cleanly.",
			"A place to add descriptions for rewards that vary by condition or amount.",
		],
		example: {
			title: "Yield burst variants",
			summary: "Start with one yield and add others only if the reward needs them.",
			files: [
				snippetFile(
					"Lua/Gameplay/YieldBurst.lua",
					"lua",
					"local function grantGoldBurst(pPlayer, amount, pCity)\n\tif not pPlayer or amount <= 0 then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(amount)\n\tif pCity then\n\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, string.format('You gained %d [ICON_GOLD] Gold.', amount), 'Yield Burst', pCity:GetX(), pCity:GetY())\n\tend\nend",
					"Baseline burst helper for an immediate gold reward plus a simple notification path.",
				),
				snippetFile(
					"Lua/Gameplay/MixedYieldBurst.lua",
					"lua",
					"local function grantMixedBurst(pPlayer, goldAmount, cultureAmount, pCity)\n\tif not pPlayer then\n\t\treturn\n\tend\n\tif (goldAmount or 0) > 0 then\n\t\tpPlayer:ChangeGold(goldAmount)\n\tend\n\tif (cultureAmount or 0) > 0 then\n\t\tpPlayer:ChangeJONSCulture(cultureAmount)\n\tend\n\tif pCity then\n\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, string.format('You gained %d [ICON_GOLD] Gold and %d [ICON_CULTURE] Culture.', goldAmount or 0, cultureAmount or 0), 'Yield Burst', pCity:GetX(), pCity:GetY())\n\tend\nend",
					"Use this when one trigger should grant several yields at once.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Most burst rewards should still tell the player what just happened."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Convenient coordinate anchor when the burst came from the capital."),
			linkToPage("Yield Reward With Scaled Era Output", "/pattern-library", "Use this to increase the reward with each era."),
		],
	},
	{
		title: "Player / Team Lookup Safety",
		category: "state-safety",
		when: "Resolve a player, team or city safely before using it.",
		replace: "Pass the player or city ID from your callback and use the returned objects only after the checks.",
		mistake: "An ID can outlive the object it referred to.",
		test: "Test a valid lookup and a missing owner or city. Check the Lua log for errors.",
		variants: ["Player and team", "City owner"],
		focus: "Defensive Lua",
		status: "Lua Pattern",
		copy: "Check the player, team, and player type in one place. Handle missing players and teams, eliminated players, barbarians, and minor civilizations.",
		deliverables: [
			"Defensive player and team resolver block.",
			"Reusable checks for living players, minor civilizations, barbarians, and observers.",
			"A template that can be pasted into any event before the actual mechanic runs.",
		],
		example: {
			title: "Lookup safety variants",
			summary: "Use one resolver for player plus team lookups, then a second resolver when the mechanic starts from a city and needs to validate the owner chain safely.",
			files: [
				snippetFile(
					"Lua/Gameplay/SafeLookups.lua",
					"lua",
					"local function getLiveMajorPlayerAndTeam(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() or pPlayer:IsMinorCiv() or pPlayer:IsBarbarian() then\n\t\treturn nil, nil\n\tend\n\tlocal pTeam = Teams[pPlayer:GetTeam()]\n\tif not pTeam then\n\t\treturn nil, nil\n\tend\n\treturn pPlayer, pTeam\nend\n\nreturn getLiveMajorPlayerAndTeam",
					"Check that the player and team exist before running gameplay logic.",
				),
				snippetFile(
					"Lua/Gameplay/SafeCityOwnerLookup.lua",
					"lua",
					"local function getSafeCityAndOwner(iPlayer, iCity)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() or pPlayer:IsMinorCiv() or pPlayer:IsBarbarian() then\n\t\treturn nil, nil\n\tend\n\tlocal pCity = pPlayer:GetCityByID(iCity)\n\tif not pCity then\n\t\treturn nil, nil\n\tend\n\treturn pPlayer, pCity\nend\n\nreturn getSafeCityAndOwner",
					"When an event gives you a city ID, confirm that both the owner and the city exist before continuing.",
				),
			],
		},
		touchpoints: [
			linkToLua("Team:IsHasTech", "team-ishastech-110", "methods", "One of the common team checks that benefits from a safe team resolver."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Typical next step once the player lookup is confirmed safe."),
			linkToLua(
				"Player:GetCityByID",
				"player-getcitybyid-146",
				"methods",
				"Use this to find the owner when the event gives you a city.",
			),
		],
	},
	{
		title: "Mod Configuration Toggle",
		category: "state-safety",
		when: "Let players enable or disable a scripted feature.",
		replace: "Give the option a distinct name. Set its default and use the same name in the consuming script.",
		mistake: "Load the configuration before the consuming script.",
		test: "Run with the setting on, then off. Only the enabled run should apply the effect.",
		focus: "Feature flags",
		status: "Lua Pattern",
		copy: "Read one config or saved option up front, then branch the feature behavior from that flag instead of scattering hardcoded booleans across multiple gameplay files.",
		deliverables: [
			"Single toggle read path for a feature flag.",
			"A safety check that turns the mechanic on or off before any deeper work runs.",
			"A clear handoff point between mod setup and gameplay logic.",
		],
		example: {
			title: "Simple feature flag",
			summary: "Centralize the toggle, then exit early when the feature is off.",
			files: [
				snippetFile(
					"Lua/Config/FeatureToggle.lua",
					"lua",
					'local ModData = Modding.OpenSaveData()\nlocal KEY = "CMC_EnableCapitalPulse"\n\nlocal function isEnabled()\n\tlocal value = ModData.GetValue(KEY)\n\treturn value == nil and true or value == 1\nend\n\nCMCFeatureToggle = {\n\tisEnabled = isEnabled,\n}',
					"A helper that saves whether a feature is enabled.",
				),
				snippetFile(
					"Lua/Gameplay/FeatureToggleConsumer.lua",
					"lua",
					'include("FeatureToggle")\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tif not CMCFeatureToggle.isEnabled() then\n\t\treturn\n\tend\n\tprint("[CMC] Feature toggle allowed the turn effect to run for player", iPlayer)\nend)',
					"Gameplay consumer that exits immediately when the feature is disabled.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Use this to turn a feature on or off for the whole mod."),
			linkToPage(".modinfo Builder", "/modinfo-builder?section=actions", "Check which files load when the mod is enabled."),
			{ label: "Log & Debug Triage", href: "/pattern-library", note: "Feature flags are easier to validate when the logging and debug path is already in place." },
			{
				label: "Mod Detection / Compatibility Toggle",
				href: "/pattern-library",
				note: "Check which mods are active if the feature depends on a companion mod.",
			},
		],
	},
	{
		title: "City Trained Trigger",
		category: "units-promotions",
		when: "React when a city trains or buys a specific unit.",
		replace: "Set the unit type, promotion and any building granted to the training city.",
		mistake: "Resolve the unit from its owner and ID before checking its type.",
		test: "Train the target unit and another type. Check the promotion and the city marker.",
		focus: "Unit completion reactions",
		status: "Archive Pattern",
		copy: "Use this when you want something to happen right after a city trains a unit. Common uses are giving the unit a promotion, turning on a dummy building in the city, giving a small reward, or showing a notification.",
		deliverables: [
			"A “GameEvents.CityTrained” scaffold that resolves the city and unit safely.",
			"Grant promotions, add dummy buildings, or award yields after a unit finishes training.",
			"Schema references for unit rows, promotions, and city data tables.",
		],
		example: {
			title: "Promote and notify on trained unit",
			summary: "This example watches for a newly trained Spearman, gives it Drill I, turns on a city dummy building, and notifies the player.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityTrainedTrigger.lua",
					"lua",
					'local iTrackedUnit = GameInfoTypes.UNIT_SPEARMAN\nlocal iPromotion = GameInfoTypes.PROMOTION_DRILL_1\nlocal iDummy = GameInfoTypes.BUILDING_DUMMY_TRAINED_SPEARMAN\n\nGameEvents.CityTrained.Add(function(iPlayer, iCity, iUnit)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCity = pPlayer and pPlayer:GetCityByID(iCity)\n\tlocal pUnit = pPlayer and pPlayer:GetUnitByID(iUnit)\n\tif not pCity or not pUnit or pUnit:GetUnitType() ~= iTrackedUnit then\n\t\treturn\n\tend\n\tpUnit:SetHasPromotion(iPromotion, true)\n\tpCity:SetNumRealBuilding(iDummy, 1)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your Spearman starts with Drill I.", "City Trained Trigger", pCity:GetX(), pCity:GetY())\nend)',
					"Starter “CityTrained” reaction that modifies the new unit, marks the city, and surfaces the result to the player.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityTrained", "game-event-citytrained-33", "gameEvents", "Primary hook for reacting right after a city completes unit training."),
			linkToSchema("Units", "Validate or filter the trained unit row before applying follow-up logic.", "rows"),
			linkToSchema("UnitPromotions", "Common follow-up payload when new units should start with or earn scripted promotions.", "rows"),
			linkToSchema("Buildings", "Useful when the trained unit should flip a city dummy building or other marker state.", "rows"),
			{
				label: "Promotion on Train / Promotion on Create",
				href: "/pattern-library",
				note: "Use this if the same promotion applies to units created by scripts and units trained in cities.",
			},
		],
	},
	{
		title: "Unit Death / Prekill Payload",
		category: "units-promotions",
		when: "Clean up unit state or reward the player who defeated it.",
		replace: "Set the eligible dying unit and recipient. Choose the prekill phase that has the data your effect needs.",
		mistake: "Handle removal without a killer and guard against repeated callbacks.",
		test: "Compare a combat loss with a disband. Check that only the intended reward fires.",
		focus: "Rewards when a unit dies",
		status: "Archive Pattern",
		copy: "Use this when you want something to happen before a unit is removed from the map. It is good for death rewards, cleanup, small area effects, or clearing tracked data.",
		deliverables: [
			"A “UnitPrekill” hook scaffold that only acts on the first callback while the dying unit still exists.",
			"A clean branch for yield bursts, spawned aftermath units, or cleanup of tracked data.",
			"Schema references for units, promotions, and any tables mirrored by the death effect.",
		],
		example: {
			title: "Death payout and cleanup",
			summary: "This example clears tracked state on the first callback only and only pays out if the reported killer player is usable.",
			files: [
				snippetFile(
					"Lua/Gameplay/UnitPrekillPayload.lua",
					"lua",
					'local trackedUnits = trackedUnits or {}\n\nGameEvents.UnitPrekill.Add(function(iPlayer, iUnit, iUnitType, iX, iY, bDelay, iByPlayer)\n\tif not bDelay then\n\t\treturn\n\tend\n\n\ttrackedUnits[string.format(\'%d:%d\', iPlayer, iUnit)] = nil\n\n\tif iByPlayer == -1 then\n\t\treturn\n\tend\n\n\tlocal pKiller = Players[iByPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tif pKiller and pPlot then\n\t\tpKiller:ChangeGold(15)\n\t\tpKiller:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "A defeated enemy yielded spoils.", "Unit Prekill Payload", iX, iY)\n\tend\nend)',
					"Prekill scaffold that does its work on the live unit callback, clears tracked state first, and treats killer resolution as optional rather than guaranteed.",
				),
			],
		},
		touchpoints: [
			linkToLua(
				"GameEvents.UnitPrekill",
				"game-event-unitprekill-86",
				"gameEvents",
				"Use prekill when the unit and its plot data still need to be resolved before removal, but gate your logic to the first callback.",
			),
			linkToSchema("Units", "Typical filter table when only some unit types should trigger the payload.", "rows"),
			linkToSchema("UnitPromotions", "Check the promotion rows for markers or promotions removed when a unit dies.", "rows"),
			{ label: "Yield Burst Helper", href: "/pattern-library", note: "Use this to award gold, culture, or another yield just before a unit dies." },
		],
	},
	{
		title: "Unit Created Post-Spawn Setup",
		category: "units-promotions",
		when: "Initialize a unit returned by your own spawn code.",
		replace: "Call spawnAndTrack with your player, unit type and coordinates. Change the promotion and fields recorded for the new unit.",
		mistake: "Call the helper after each scripted spawn. Stock BNW has no general UnitCreated game callback.",
		test: "Run the spawn helper once and check the new unit’s promotion and tracking key.",
		focus: "Spawn normalization",
		status: "Archive Pattern",
		copy: "Apply a promotion and record the creation turn for units spawned by your Lua script. Stock Brave New World has no general GameEvents.UnitCreated hook.",
		deliverables: [
			"A helper that returns the unit created by Player:InitUnit.",
			"A safe place to seed promotions, names, and tracked state for your scripted spawns.",
			"A handoff pattern to more specialized spawn logic when only some unit types matter.",
		],
		example: {
			title: "Set up newly created unit state",
			summary: "This example gives each unit created by the helper Drill I and stores the turn when it was created.",
			files: [
				snippetFile(
					"Lua/Gameplay/UnitCreatedSetup.lua",
					"lua",
					"local iPromotion = GameInfoTypes.PROMOTION_DRILL_1\nlocal trackedUnits = {}\n\nlocal function spawnAndTrack(pPlayer, unitType, x, y)\n\tif not pPlayer or not unitType then return end\n\tlocal pUnit = pPlayer:InitUnit(unitType, x, y)\n\tif not pUnit then return end\n\tpUnit:SetHasPromotion(iPromotion, true)\n\tlocal key = string.format('%d:%d', pPlayer:GetID(), pUnit:GetID())\n\ttrackedUnits[key] = { createdTurn = Game.GetGameTurn() }\n\treturn pUnit\nend",
					"Call spawnAndTrack in place of InitUnit in your own script. Use CityTrained for units produced in cities.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:InitUnit", "player-initunit-614", "methods", "Work directly with the returned unit."),
			linkToLua("GameEvents.CityTrained", "game-event-citytrained-33", "game-events", "Set up new units when a city finishes training them."),
			linkToSchema("Units", "Filter unit types before applying the shared setup to new units.", "rows"),
			linkToSchema("UnitPromotions", "Common row family for the first scripted changes applied after creation.", "rows"),
			{ label: "Unit Tracking Table", href: "/pattern-library", note: "Useful companion when newly created units should be tracked for later cleanup or identity checks." },
			{
				label: "Promotion on Train / Promotion on Create",
				href: "/pattern-library",
				note: "Use this when promotions for units created by scripts should also apply to trained units.",
			},
		],
	},
	{
		title: "City Founded Initialization",
		category: "city-event-hooks",
		when: "Give a newly founded city its initial state or a founding reward.",
		replace: "Choose the starting building or replace the founding reward and notification.",
		mistake: "Resolve the city from the founding coordinates.",
		test: "Found a city and capture another. Only the new settlement should trigger this path.",
		variants: ["Starting building", "Founding reward"],
		focus: "Setup for new cities",
		status: "Archive Pattern",
		copy: "Give a new city a free building, apply a hidden bonus, or notify the player on its first turn.",
		deliverables: [
			"A “PlayerCityFounded” scaffold that resolves the founded city from the plot.",
			"Starter city payloads for buildings, notifications, or tracked flags.",
			"Check the tables for city names, buildings, and other data used when a city is founded.",
		],
		example: {
			title: "Options for newly founded cities",
			summary: "One example adds a dummy building when the city is founded. The other grants an immediate reward.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityFoundedInit.lua",
					"lua",
					'local iDummy = GameInfoTypes.BUILDING_DUMMY_NEW_CITY_BONUS\n\nGameEvents.PlayerCityFounded.Add(function(iPlayer, iX, iY)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pPlayer or not pCity then\n\t\treturn\n\tend\n\tpCity:SetNumRealBuilding(iDummy, 1)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your new city starts with its bonus proxy.", pCity:GetName(), iX, iY)\nend)',
					"Add a dummy building and notify the player as soon as the city is founded.",
				),
				snippetFile(
					"Lua/Gameplay/CityFoundedReward.lua",
					"lua",
					'GameEvents.PlayerCityFounded.Add(function(iPlayer, iX, iY)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pPlayer or not pCity then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(25)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your new city received a founding reward.", pCity:GetName(), iX, iY)\nend)',
					"Reward variant. Use this when founding should immediately pay out a one-time reward instead of only stamping persistent city state.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerCityFounded", "game-event-playercityfounded-71", "gameEvents", "Primary hook for one-time city initialization right after founding."),
			linkToSchema("Buildings", "Common city payload when founding should grant a dummy or free building.", "rows"),
			linkToSchema("Civilization_CityNames", "Useful when the founding setup also needs city name aware logic or debugging.", "rows"),
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Tell the player what changed when the city was founded."),
			linkToPage("Yield Burst Helper", "/pattern-library", "Use this to give an immediate reward when a city is founded."),
			{
				label: "City Capture / Found / Construct Hooks",
				href: "/pattern-library",
				note: "See the overview for other events in the life of a city.",
			},
		],
	},
	{
		title: "City Capture Follow-Up",
		category: "city-event-hooks",
		when: "Clean up inherited markers or reward a change of ownership.",
		replace: "Connect the old and new owner markers to your buildings or replace the capture reward.",
		mistake: "Resolve the city from its plot. The fifth callback argument is the new owner.",
		test: "Capture a city and inspect the old and new owner effects.",
		variants: ["Transfer markers", "Capture reward"],
		focus: "Cleanup after conquest",
		status: "Archive Pattern",
		copy: "Use this after a city is captured. It is a good place to remove old proxies, add new owner proxies, give a conquest reward, or show a message.",
		deliverables: [
			"A “CityCaptureComplete” scaffold that resolves the captured city from the conquest plot.",
			"A cleanup block for old owner state and a setup block for new owner state.",
			"Schema references for building proxies and city conquest data tables.",
		],
		example: {
			title: "Capture follow-up variants",
			summary: "One version resets the city’s effects. The other rewards the new owner immediately.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityCaptureFollowUp.lua",
					"lua",
					'local iOldMarker = GameInfoTypes.BUILDING_DUMMY_OLD_OWNER_MARKER\nlocal iNewMarker = GameInfoTypes.BUILDING_DUMMY_NEW_OWNER_MARKER\n\nGameEvents.CityCaptureComplete.Add(function(iOldOwner, bIsCapital, iX, iY, iNewOwner)\n\tlocal pPlayer = Players[iNewOwner]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pPlayer or not pCity then\n\t\treturn\n\tend\n\tpCity:SetNumRealBuilding(iOldMarker, 0)\n\tpCity:SetNumRealBuilding(iNewMarker, 1)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your captured city was updated.", pCity:GetName(), iX, iY)\nend)',
					"Capture follow-up scaffold for clearing stale city proxies and applying the new owner’s conquest state.",
				),
				snippetFile(
					"Lua/Gameplay/CityCaptureReward.lua",
					"lua",
					'GameEvents.CityCaptureComplete.Add(function(iOldOwner, bIsCapital, iX, iY, iNewOwner)\n\tlocal pPlayer = Players[iNewOwner]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tlocal pCity = pPlot and pPlot:GetPlotCity()\n\tif not pPlayer or not pCity then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(bIsCapital and 100 or 40)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Your conquest yielded an immediate reward.", pCity:GetName(), iX, iY)\nend)',
					"Use this version to reward the new owner when the city falls.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityCaptureComplete", "game-event-citycapturecomplete-27", "gameEvents", "Clear old effects and apply the new owner’s settings when a city changes hands."),
			linkToSchema("Buildings", "Check dummy buildings and other hidden markers after a capture.", "rows"),
			linkToSchema("BuildingClasses", "Check which building class to use when resetting the city’s hidden effects.", "rows"),
			linkToPage("Yield Burst Helper", "/pattern-library", "Use this to award a conquest bonus while resetting the city’s effects."),
			{ label: "Building Grant / Remove Lua Helper", href: "/pattern-library", note: "Useful companion when capture cleanup mostly consists of city building state changes." },
			{
				label: "City Capture / Found / Construct Hooks",
				href: "/pattern-library",
				note: "Go back to the lifecycle overview when capture cleanup is just one branch in a broader city hook package.",
			},
		],
	},
	{
		title: "Build Finished Trigger",
		category: "map-targeting",
		when: "Respond once when workers complete a particular improvement.",
		replace: "Set the completed improvement ID. Change the reward applied to the builder or plot.",
		mistake: "Guard against repeated completion reports for the same plot.",
		test: "Finish a Mine and check the gold change once. Repeat with a different improvement.",
		focus: "Tile completion hooks",
		status: "Archive Pattern",
		copy: "Use this when something should happen after a worker finishes a build on a tile. Good uses are small rewards, resource reveals, or placing a follow-up effect nearby.",
		deliverables: [
			"Use “BuildFinished” to detect when a worker completes an improvement.",
			"A clear split between validating the finished improvement result and applying the resulting effect.",
			"Schema references for builds, improvements, and plot resources that the effect may touch.",
		],
		example: {
			title: "Reward a completed mine",
			summary: "This example dedupes the duplicate callback and gives 10 gold when a Mine improvement finishes.",
			files: [
				snippetFile(
					"Lua/Gameplay/BuildFinishedTrigger.lua",
					"lua",
					'local save = Modding.OpenSaveData()\nlocal iMine = GameInfoTypes.IMPROVEMENT_MINE\n\nGameEvents.BuildFinished.Add(function(iPlayer, iX, iY, eImprovement)\n\tif eImprovement ~= iMine then\n\t\treturn\n\tend\n\n\tlocal sKey = string.format("BuildFinished_%d_%d_%d_%d_%d", Game.GetGameTurn(), iPlayer, iX, iY, eImprovement)\n\tif save:GetValue(sKey) then\n\t\treturn\n\tend\n\tsave:SetValue(sKey, 1)\n\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tif not pPlayer or not pPlot then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(10)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "A finished build yielded a bonus.", "Build Finished Trigger", iX, iY)\nend)',
					"Check which improvement was completed and ignore duplicate events before granting the reward.",
				),
			],
		},
		touchpoints: [
			linkToLua(
				"GameEvents.BuildFinished",
				"game-event-buildfinished-1",
				"gameEvents",
				"Primary hook for reacting when a finished improvement result lands on the plot, but remember it can fire twice.",
			),
			linkToSchema("Builds", "Cross-check the originating worker action here when the finished improvement row alone is not enough context.", "rows"),
			linkToSchema("Improvements", "Primary filter table because the hook reports the finished improvement row now on the plot.", "rows"),
			linkToSchema("Resources", "Common follow-up when build completion should reveal or place a nearby resource.", "rows"),
			linkToLua("Plot:SetResourceType", "plot-setresourcetype-179", "methods", "Useful follow-up when the finished build should reveal or place a resource directly onto the plot."),
			linkToPage(
				"Plot Search Pattern",
				"/pattern-library?pattern=plot-search-pattern",
				"Best companion when the build reward needs to search for a nearby legal plot instead of mutating the finished tile directly.",
			),
			linkToPage("Map Viewer", "/map-viewer", "Check the terrain, features, resources, or starting region where the worker finished the build."),
		],
	},
	{
		title: "Policy Adoption Trigger",
		category: "city-event-hooks",
		when: "Apply an effect when a player adopts a policy or opens a branch.",
		replace: "Choose a policy ID or branch ID and replace the adoption reward.",
		mistake: "Policy IDs and branch IDs belong to different tables.",
		test: "Open the branch and adopt a policy in it. Log which action produces the effect.",
		variants: ["Policy adopted", "Branch opened"],
		focus: "Scripted policy rewards",
		status: "Archive Pattern",
		copy: "Use this when adopting a policy should do more than the database rows can handle. Good uses are one-time rewards, free units, cooldown stamps, or notifications.",
		deliverables: [
			"A “PlayerAdoptPolicy” and “PlayerAdoptPolicyBranch” scaffold with clean filtering.",
			"A one-time reward branch for units, dummy buildings, or yield bursts.",
			"Schema references for the policy, branch, and policy data tables involved.",
		],
		example: {
			title: "Reward a specific policy adoption",
			summary: "Use the first handler for one policy row and the second when the reward should come from opening the branch itself.",
			files: [
				snippetFile(
					"Lua/Gameplay/PolicyAdoptionTrigger.lua",
					"lua",
					'local iPolicy = GameInfoTypes.POLICY_OLIGARCHY\n\nGameEvents.PlayerAdoptPolicy.Add(function(iPlayer, iPolicyType)\n\tif iPolicyType ~= iPolicy then\n\t\treturn\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pPlayer or not pCapital then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(50)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Oligarchy granted 50 gold.", "Policy Adopted", pCapital:GetX(), pCapital:GetY())\nend)',
					"Add a one-time scripted reward when the player adopts a policy.",
				),
				snippetFile(
					"Lua/Gameplay/PolicyBranchTrigger.lua",
					"lua",
					'local iHonorBranch = GameInfoTypes.POLICY_BRANCH_HONOR\n\nGameEvents.PlayerAdoptPolicyBranch.Add(function(iPlayer, iBranchType)\n\tif iBranchType ~= iHonorBranch then\n\t\treturn\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pPlayer or not pCapital then\n\t\treturn\n\tend\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "Honor opened a branch-level reward.", "Policy Branch Adopted", pCapital:GetX(), pCapital:GetY())\nend)',
					"Use this version to grant the reward when the player opens a policy branch.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerAdoptPolicy", "game-event-playeradoptpolicy-58", "gameEvents", "Main hook for one-off scripted reactions to policy adoption."),
			linkToLua(
				"GameEvents.PlayerAdoptPolicyBranch",
				"game-event-playeradoptpolicybranch-59",
				"gameEvents",
				"Use this hook to reward unlocking a whole branch.",
			),
			linkToSchema("Policies", "Core policy row to filter against before applying any scripted reward.", "rows"),
			linkToSchema("PolicyBranchTypes", "Look up the policy branch that triggers the reward.", "rows"),
		],
	},
	{
		title: "Great Person Expended Reaction",
		category: "rewards-feedback",
		when: "Reward the use of a particular Great Person.",
		replace: "Set the Great Person type and decide what the expending player receives.",
		mistake: "The callback identifies the unit type. The original unit may already be gone.",
		test: "Consume the matching Great Person and compare the reward with an unrelated type.",
		focus: "GP aftermath",
		status: "Archive Pattern",
		copy: "Use this when spending a Great Person should also trigger a second effect. Good uses are extra rewards, saved state, or a follow-up notification that does not need the exact map tile.",
		deliverables: [
			"A “GreatPersonExpended” scaffold that resolves the expended unit row from the hook payload.",
			"Grant a reward, notify the player, or update saved data after a Great Person is spent.",
			"A reminder to pair the hook with UnitPrekill when the followup effect really needs map location.",
		],
		example: {
			title: "Reward a Great Person expenditure",
			summary: "This example gives Golden Age points when a Great Engineer is used and anchors the notification on the capital because the hook does not provide location data.",
			files: [
				snippetFile(
					"Lua/Gameplay/GreatPersonExpendedReaction.lua",
					"lua",
					'local iGreatEngineer = GameInfoTypes.UNIT_ENGINEER\n\nGameEvents.GreatPersonExpended.Add(function(iPlayer, eUnit)\n\tif eUnit ~= iGreatEngineer then\n\t\treturn\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pPlayer then\n\t\treturn\n\tend\n\tpPlayer:ChangeGoldenAgeProgressMeter(100)\n\tif pCapital then\n\t\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "A Great Person triggered a follow-up reward.", "Great Person Expended", pCapital:GetX(), pCapital:GetY())\n\tend\nend)',
					"Use this for one-time rewards that depend only on the player and the type of Great Person spent.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.GreatPersonExpended", "game-event-greatpersonexpended-48", "gameEvents", "Primary hook for scripted aftermath once a Great Person is consumed."),
			linkToLua("GameEvents.UnitPrekill", "game-event-unitprekill-86", "gameEvents", "Pair this with the prekill hook if you also need the plot or details of the individual unit."),
			linkToSchema("Units", "Filter against the specific Great Person unit rows that should trigger the reaction.", "rows"),
			linkToSchema("UnitClasses", "Useful when the scripted reward should care about GP class rather than one exact unit row.", "rows"),
			linkToSchema("Specialists", "Check this when Great Person effects also depend on specialist rates or the city’s current state.", "rows"),
		],
	},
	{
		title: "Golden Age Active Effect Sync",
		category: "rewards-feedback",
		when: "Activate a hidden city bonus during a Golden Age.",
		replace: "Name the hidden building and class, choose the yield and match the Lua lookup to the SQL.",
		mistake: "Clear the marker when the Golden Age ends.",
		test: "Check city counts one turn before, during and after a Golden Age.",
		focus: "Golden Age only effects",
		status: "Common Recipe",
		copy: "Use this when a bonus should exist only while the player is currently inside a Golden Age. The common pattern is to check `GetGoldenAgeTurns() > 0`, sync a hidden city carrier while the state is active, and remove it cleanly as soon as the Golden Age ends.",
		deliverables: [
			"A recurring Golden Age state check with one clear helper that decides whether the effect should be on or off.",
			"A city sync loop that grants and removes the hidden payload without stacking duplicates.",
			"Schema references for the hidden building row and the effect tables that actually carry the temporary bonus.",
		],
		example: {
			title: "Turn on a Golden Age only city bonus",
			summary: "This example grants a hidden building to every owned city only while the player has Golden Age turns remaining.",
			files: [
				snippetFile(
					"SQL/Buildings/GoldenAgeCarrier.sql",
					"sql",
					"INSERT INTO BuildingClasses (Type, DefaultBuilding, Description)\nVALUES\n\t('BUILDINGCLASS_CMC_GOLDEN_AGE_STUDIO_DUMMY', 'BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY', 'TXT_KEY_BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY');\n\nINSERT INTO Buildings\n\t(Type, BuildingClass, Cost, FaithCost, GreatWorkCount, NeverCapture, NukeImmune, ConquestProb, Description, Help)\nVALUES\n\t('BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY', 'BUILDINGCLASS_CMC_GOLDEN_AGE_STUDIO_DUMMY', -1, -1, -1, 1, 1, 0, 'TXT_KEY_BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY', 'TXT_KEY_BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY_HELP');\n\nINSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nVALUES\n\t('BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY', 'YIELD_CULTURE', 2);",
					"Use a hidden building for a city bonus that lasts only during a Golden Age. Give it a dedicated class.",
				),
				snippetFile(
					"Lua/Gameplay/GoldenAgeEffectSync.lua",
					"lua",
					"local iDummy = GameInfoTypes.BUILDING_CMC_GOLDEN_AGE_STUDIO_DUMMY\n\nlocal function syncGoldenAgeCityEffects(pPlayer)\n\tif not pPlayer or not pPlayer:IsAlive() or pPlayer:IsMinorCiv() or pPlayer:IsBarbarian() then\n\t\treturn\n\tend\n\tlocal shouldHaveBonus = pPlayer:GetGoldenAgeTurns() > 0\n\tfor pCity in pPlayer:Cities() do\n\t\tpCity:SetNumRealBuilding(iDummy, shouldHaveBonus and 1 or 0)\n\tend\nend\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tsyncGoldenAgeCityEffects(Players[iPlayer])\nend)",
					"Recurring state sync for temporary Golden Age bonuses. This is the safe pattern when the effect must disappear immediately after the Golden Age ends.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Reliable recurring hook for checking whether the player is currently in a Golden Age."),
			linkToSchema("Buildings", "Define a building row for each hidden city effect that lasts only during a Golden Age.", "rows"),
			linkToSchema("Building_YieldChanges", "One example payload table for the temporary effect once the hidden carrier is present.", "rows"),
			linkToPage("Dynamic Dummy Building Updater", "/pattern-library", "Closest companion when the temporary bonus depends on more city state than only Golden Age status."),
		],
	},
	{
		title: "Golden Age Progress Meter Reward",
		category: "rewards-feedback",
		when: "Grant progress toward a Golden Age on building completion.",
		replace: "Set the progress amount and grant condition. Change the message to show the actual points awarded.",
		mistake: "Confirm the target building before updating the meter.",
		test: "Finish the target building and compare the meter before and after completion.",
		focus: "Granting Golden Age points",
		status: "Common Recipe",
		copy: "Use this when a unique ability, building, or scripted trigger should add Golden Age points to the progress meter instead of directly starting a Golden Age. The key is to isolate one event as the reward handoff point and call `ChangeGoldenAgeProgressMeter` there.",
		deliverables: [
			"A narrow reward hook that filters the exact event or object that should pay out Golden Age points.",
			"A reusable helper for adding Golden Age meter progress and anchoring a notification to the relevant city or plot.",
			"Schema references for the building, unit, or other row that represents the unique reward source.",
		],
		example: {
			title: "Grant Golden Age points from a completed unique building",
			summary: "This example adds 75 Golden Age points when a tracked building finishes construction in one of your cities.",
			files: [
				snippetFile(
					"Lua/Gameplay/GoldenAgeProgressReward.lua",
					"lua",
					'local iRewardBuilding = GameInfoTypes.BUILDING_CMC_SOLAR_COURT\nlocal iRewardAmount = 75\n\nlocal function grantGoldenAgeProgress(pPlayer, pCity, amount)\n\tif not pPlayer or not pCity or amount <= 0 then\n\t\treturn\n\tend\n\tpPlayer:ChangeGoldenAgeProgressMeter(amount)\n\tpPlayer:AddNotification(\n\t\tNotificationTypes.NOTIFICATION_GENERIC,\n\t\tstring.format(\"%s granted %i Golden Age points.\", pCity:GetName(), amount),\n\t\t\"Golden Age Progress\",\n\t\tpCity:GetX(),\n\t\tpCity:GetY()\n\t)\nend\n\nGameEvents.CityConstructed.Add(function(iPlayer, iCity, eBuilding)\n\tif eBuilding ~= iRewardBuilding then\n\t\treturn\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCity = pPlayer and pPlayer:GetCityByID(iCity)\n\tgrantGoldenAgeProgress(pPlayer, pCity, iRewardAmount)\nend)',
					"Focused Golden Age point reward pattern for uniques that should fill the meter when a tracked building, project, or other event resolves.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityConstructed", "game-event-cityconstructed-28", "game-events", "Run an effect when a city completes a building."),
			linkToSchema("Buildings", "Track the exact building row that should award Golden Age points.", "rows"),
			linkToPage("Great Person Expended Reaction", "/pattern-library", "Closest companion when the reward source is a spent Great Person instead of a city event."),
			linkToPage("Notification Utility Wrapper", "/pattern-library", "Useful follow-up when multiple Golden Age progress sources should reuse the same notification helper."),
		],
	},
	{
		title: "Tourism Yield Wiring",
		category: "core-data",
		when: "Attach Tourism to a building or improvement in a ruleset that defines YIELD_TOURISM. Stock Brave New World does not include this yield row.",
		replace: "Use building and improvement IDs that exist in your ruleset. Update the values and matching help text.",
		mistake: "Check the yield types supported by your ruleset before using these rows.",
		test: "Inspect both yield tables and verify the displayed Tourism in a test game.",
		focus: "YIELD_TOURISM effects",
		status: "Common Recipe",
		copy: "This example requires a compatible ruleset that supports Tourism through standard yield tables. Verify the yield in your database and check that your game core applies it to buildings and plots.",
		deliverables: [
			"A direct building Tourism example using `Building_YieldChanges`.",
			"A direct improvement Tourism example using `Improvement_Yields`.",
			"Schema references for the rows that own the Tourism output and the table that actually stores the yield data.",
		],
		example: {
			title: "Tourism from buildings and improvements",
			summary: "This example adds Tourism directly through the yield tables instead of routing it through a separate hidden carrier.",
			files: [
				snippetFile(
					"SQL/Tourism/DirectTourismYields.sql",
					"sql",
					"INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nVALUES\n\t('BUILDING_MUSEUM', 'YIELD_TOURISM', 2);\n\nINSERT INTO Improvement_Yields (ImprovementType, YieldType, Yield)\nVALUES\n\t('IMPROVEMENT_LANDMARK', 'YIELD_TOURISM', 1);",
					"Add Tourism to buildings and improvements.",
				),
				snippetFile(
					"XML/Text/DirectTourismYieldsText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_BUILDING_CMC_MUSEUM_HELP" Text="[COLOR_POSITIVE_TEXT]+2[ENDCOLOR] [ICON_TOURISM] Tourism from the building itself." />\n\t\t<Row Tag="TXT_KEY_CMC_LANDMARK_TOURISM_NOTE" Text="[ICON_BULLET] Landmarks can also carry direct Tourism through Improvement_Yields." />\n\t</Language_en_US>\n</GameData>',
					"Update the help text to match the Tourism values.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Building_YieldChanges", "Most direct building Tourism patches live here.", "rows"),
			linkToSchema("Improvement_Yields", "Most direct improvement Tourism patches live here.", "rows"),
			linkToSchema("Buildings", "The building row defines the description, prerequisites, and name players see.", "rows"),
			linkToSchema("Improvements", "Use the improvement row when Tourism belongs on a tile itself rather than on a city building.", "rows"),
		],
	},
	{
		title: "Direct Tile Yield Tables",
		category: "map-targeting",
		when: "Apply a flat or proportional yield change to a plot.",
		replace: "Set the improvement and yield. Choose a fixed bonus or a percentage of current output.",
		mistake: "Clear old extra yield before recalculating a percentage. Verify yield support in your ruleset.",
		test: "Finish the improvement and repeat the update. The bonus should not compound.",
		variants: ["Flat bonus", "Percentage bonus"],
		focus: "Plot yields without dummy buildings",
		status: "Common Recipe",
		copy: "Use this when the tile itself should change during gameplay and the effect should live on the plot rather than on a city dummy building. Database rows define the baseline improvement, but runtime changes need Lua. The main pattern is to resolve the plot, decide what its bonus should be right now, and write that value with `Game.SetPlotExtraYield`.",
		deliverables: [
			"A build finished scaffold for applying a new extra yield directly to the finished plot.",
			"Read the tile’s current yield and add a percentage of that yield as a bonus.",
			"A resync pattern reminder so the plot bonus can be recalculated if the improvement is removed, pillaged, or otherwise changes state later.",
		],
		example: {
			title: "Apply runtime tile yields to a unique improvement",
			summary:
				"The first file adds a flat Culture yield directly to plots that finish your unique improvement. The second file scales the plot's current Culture yield by 50% and writes the extra amount back onto that same tile.",
			files: [
				snippetFile(
					"Lua/Gameplay/UniqueImprovementExtraYield.lua",
					"lua",
					"local iImprovement = GameInfoTypes.IMPROVEMENT_CMC_SUN_GARDEN\nlocal iCulture = YieldTypes.YIELD_CULTURE\nlocal iCultureBonus = 2\n\nlocal function applyUniqueImprovementBonus(pPlot)\n\tif not pPlot then\n\t\treturn\n\tend\n\n\tlocal iX = pPlot:GetX()\n\tlocal iY = pPlot:GetY()\n\tif pPlot:GetImprovementType() == iImprovement and not pPlot:IsImprovementPillaged() then\n\t\tGame.SetPlotExtraYield(iX, iY, iCulture, iCultureBonus)\n\telse\n\t\tGame.SetPlotExtraYield(iX, iY, iCulture, 0)\n\tend\nend\n\nGameEvents.BuildFinished.Add(function(iPlayer, iX, iY, eImprovement)\n\tif eImprovement ~= iImprovement then\n\t\treturn\n\tend\n\tapplyUniqueImprovementBonus(Map.GetPlot(iX, iY))\nend)",
					"Grant a tile bonus when the unique improvement is complete. Repeating the call writes the same value, so the bonus does not stack.",
				),
				snippetFile(
					"Lua/Gameplay/UniqueImprovementPercentYield.lua",
					"lua",
					"local iImprovement = GameInfoTypes.IMPROVEMENT_CMC_SUN_GARDEN\nlocal iYield = YieldTypes.YIELD_CULTURE\nlocal iPercent = 50\n\nlocal function syncPercentYieldBonus(pPlot)\n\tif not pPlot then\n\t\treturn\n\tend\n\n\tlocal iX = pPlot:GetX()\n\tlocal iY = pPlot:GetY()\n\tGame.SetPlotExtraYield(iX, iY, iYield, 0)\n\n\tif pPlot:GetImprovementType() ~= iImprovement or pPlot:IsImprovementPillaged() then\n\t\treturn\n\tend\n\n\tlocal iBaseYield = pPlot:GetYield(iYield)\n\tlocal iExtraYield = math.floor(iBaseYield * iPercent / 100)\n\tGame.SetPlotExtraYield(iX, iY, iYield, iExtraYield)\nend\n\nGameEvents.BuildFinished.Add(function(iPlayer, iX, iY, eImprovement)\n\tif eImprovement == iImprovement then\n\t\tsyncPercentYieldBonus(Map.GetPlot(iX, iY))\n\tend\nend)\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tif not pPlayer or not pPlayer:IsAlive() then\n\t\treturn\n\tend\n\tfor pCity in pPlayer:Cities() do\n\t\tfor i = 0, pCity:GetNumCityPlots() - 1 do\n\t\t\tlocal pPlot = pCity:GetCityIndexPlot(i)\n\t\t\tif pPlot and pPlot:GetOwner() == iPlayer and pPlot:GetImprovementType() == iImprovement then\n\t\t\t\tsyncPercentYieldBonus(pPlot)\n\t\t\tend\n\t\tend\n\tend\nend)",
					"Clear the previous bonus, read the tile’s current Culture output, then add the new percentage bonus. Recalculate each turn to account for changes to the base yield.",
				),
			],
		},
		touchpoints: [
			linkToLua("Game.SetPlotExtraYield", "game-setplotextrayield-251", "methods", "Set extra yield on one map tile."),
			linkToLua("Plot:GetYield", "plot-getyield-90", "methods", "Use this when the runtime bonus should scale from the tile's current output instead of using a flat amount."),
			linkToLua(
				"GameEvents.BuildFinished",
				"game-event-buildfinished-1",
				"gameEvents",
				"Natural first hook when the effect should appear as soon as the unique improvement result lands on the map.",
			),
			linkToSchema("Improvements", "The improvement row still defines which tile state should receive the scripted runtime yield.", "rows"),
			linkToSchema("Builds", "Cross check Builds only when the worker action matters separately from the finished improvement result.", "rows"),
		],
	},
	{
		title: "Unit Movement / Entered Tile Trigger",
		category: "map-targeting",
		when: "Trigger a reward when a unit enters a particular improvement.",
		replace: "Choose the tile or improvement condition and the effect applied on entry.",
		mistake: "Movement callbacks can fire many times. Check the plot before paying.",
		test: "Move onto the target improvement and then to an ordinary plot. Compare the two results.",
		focus: "Effects triggered by movement",
		status: "Archive Pattern",
		copy: "Use this when you want a unit entering a tile to trigger an effect. Good uses are terrain rewards, fort checks, border checks, discoveries, or scripted danger zones.",
		deliverables: [
			"A “UnitSetXY” scaffold with plot resolution and fast early exits.",
			"A clean predicate path for improvements, resources, owner checks, or region checks.",
			"A handoff pattern for movement rewards, discoveries, or status effects.",
		],
		example: {
			title: "Reward entering a target improvement",
			summary: "This example gives 5 gold when one of your units walks onto a Fort tile.",
			files: [
				snippetFile(
					"Lua/Gameplay/UnitSetXYTrigger.lua",
					"lua",
					'local iTargetImprovement = GameInfoTypes.IMPROVEMENT_FORT\n\nGameEvents.UnitSetXY.Add(function(iPlayer, iUnit, iX, iY)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pPlot = Map.GetPlot(iX, iY)\n\tif not pPlayer or not pPlot or pPlot:GetImprovementType() ~= iTargetImprovement then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(5)\n\tpPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "A unit entered a tracked tile.", "Entered Tile Trigger", iX, iY)\nend)',
					"Check the plot a unit enters for a specific improvement before applying the effect.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.UnitSetXY", "game-event-unitsetxy-88", "gameEvents", "Run a check when a unit enters a tile."),
			linkToSchema("Improvements", "Common filter table when movement effects care about forts, customs houses, or other improvements.", "rows"),
			linkToSchema("Resources", "Useful when a movement effect should only trigger on or near specific resource plots.", "rows"),
			{ label: "Distance + Closest Resolver", href: "/pattern-library", note: "Find the nearest city or another target after a unit moves." },
		],
	},
	{
		title: "Promotion on Train / Promotion on Create",
		category: "units-promotions",
		when: "Apply one promotion rule to trained units and scripted spawns.",
		replace: "Call spawnWithPromotion from your spawning code and update the shared helper to select eligible units and promotions.",
		mistake: "Register CityTrained once and also call the helper from your own spawn code.",
		test: "Train one unit and create another with the helper. Check both promotion lists.",
		focus: "Promotions for new units",
		status: "Archive Pattern",
		copy: "Use this when new units should start with the same scripted promotion whether they were trained in a city or spawned by Lua.",
		deliverables: [
			"A paired train/create promotion scaffold.",
			"A narrow place to resolve the promotion from unit type, combat class, or owner state.",
			"Look up promotions and the tables that grant free promotions to units.",
		],
		example: {
			title: "Seed promotions on train or create",
			summary: "Give Drill I to new units trained in cities or created by Lua.",
			files: [
				snippetFile(
					"Lua/Gameplay/PromotionOnNewUnit.lua",
					"lua",
					"local iPromotion = GameInfoTypes.PROMOTION_DRILL_1\n\nlocal function applyNewUnitPromotion(pPlayer, pUnit)\n\tif not pPlayer or not pUnit then\n\t\treturn\n\tend\n\tpUnit:SetHasPromotion(iPromotion, true)\nend\n\nGameEvents.CityTrained.Add(function(iPlayer, iCity, iUnit)\n\tlocal pPlayer = Players[iPlayer]\n\tapplyNewUnitPromotion(pPlayer, pPlayer and pPlayer:GetUnitByID(iUnit))\nend)\n\nlocal function spawnWithPromotion(pPlayer, unitType, x, y)\n\tif not pPlayer or not unitType then return end\n\tlocal pUnit = pPlayer:InitUnit(unitType, x, y)\n\tapplyNewUnitPromotion(pPlayer, pUnit)\n\treturn pUnit\nend",
					"Call spawnWithPromotion for your own spawns. CityTrained covers city production. Stock Brave New World has no general GameEvents.UnitCreated hook.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityTrained", "game-event-citytrained-33", "gameEvents", "Assign promotions when a city finishes training a unit."),
			linkToLua("Player:InitUnit", "player-initunit-614", "methods", "Apply promotions to the unit returned by a scripted spawn."),
			linkToSchema("UnitPromotions", "Core promotion rows referenced by the initial seeding logic.", "rows"),
			linkToSchema("Unit_FreePromotions", "Helpful comparison surface when the same effect could be handled in data instead of Lua.", "rows"),
			{
				label: "City Trained Trigger",
				href: "/pattern-library",
				note: "Use this if only units trained in cities should receive the effect.",
			},
			{
				label: "Unit Created Post-Spawn Setup",
				href: "/pattern-library",
				note: "Read the spawn companion when scripted units need the same normalization pass after they appear.",
			},
			{
				label: "Promotion Grant / Strip Logic",
				href: "/pattern-library",
				note: "Use this to grant or remove a promotion as conditions change.",
			},
		],
	},
	{
		title: "Notification Utility Wrapper",
		category: "shared-helpers",
		when: "Reuse notification formatting across several rewards.",
		replace: "Set the message, summary, recipient and optional map coordinates at each call site.",
		mistake: "Load the helper in the same Lua context as its caller.",
		test: "Trigger the consumer once and check the message, player and map location.",
		focus: "Reusable player feedback",
		status: "Utility Pattern",
		copy: "Share one helper for local messages, global announcements, and popup alerts. You can limit messages to players who have met the relevant civilization.",
		deliverables: [
			"A helper for local and global notifications that can filter by diplomatic contact.",
			"Optional serial message handling for more visible alerts.",
			"A clean call surface that gameplay files can reuse instead of duplicating notification boilerplate.",
		],
		example: {
			title: "Local or world notification helper",
			summary: "The first file is the shared helper. The second file shows a real use: telling the human player when the capital gets a free reward.",
			files: [
				snippetFile(
					"Lua/Utilities/NotificationUtils.lua",
					"lua",
					"function Player.SendNotification(player, notificationType, description, descriptionShort, global, data1, data2, unitID, data3, metOnly, includesSerialMessage)\n\tlocal notificationID = NotificationTypes[notificationType]\n\tlocal teamID = player:GetTeam()\n\tdata1 = data1 or -1\n\tdata2 = data2 or -1\n\tunitID = unitID or -1\n\tdata3 = data3 or -1\n\tif global then\n\t\tif (metOnly and Teams[Game.GetActiveTeam()]:IsHasMet(teamID)) or (not metOnly) then\n\t\t\tPlayers[Game.GetActivePlayer()]:AddNotification(notificationID, description, descriptionShort, data1, data2, unitID, data3)\n\t\t\tif includesSerialMessage and description then\n\t\t\t\tEvents.GameplayAlertMessage(description)\n\t\t\tend\n\t\tend\n\telse\n\t\tif not player:IsHuman() then\n\t\t\treturn\n\t\tend\n\t\tif (metOnly and Teams[Game.GetActiveTeam()]:IsHasMet(teamID)) or (not metOnly) then\n\t\t\tplayer:AddNotification(notificationID, description, descriptionShort, data1, data2, unitID, data3)\n\t\t\tif includesSerialMessage and description then\n\t\t\t\tEvents.GameplayAlertMessage(description)\n\t\t\tend\n\t\tend\n\tend\nend",
					"Send local or global notifications, check which players have met, and optionally show an alert.",
				),
				snippetFile(
					"Lua/Gameplay/NotificationExample.lua",
					"lua",
					'include("NotificationUtils")\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pPlayer or not pCapital or not pPlayer:IsHuman() then\n\t\treturn\n\tend\n\tPlayer.SendNotification(pPlayer, "NOTIFICATION_GENERIC", "Your capital got a small bonus this turn.", pCapital:GetName(), false, pCapital:GetX(), pCapital:GetY())\nend)',
					"Real use example: a turn-based capital message using the shared helper instead of calling “AddNotification” directly in every file.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Underlying notification call the wrapper should centralize."),
			{
				label: "Localized Building + Notification Text",
				href: "/pattern-library",
				note: "Notification helpers are much cleaner when their text keys, markup, and coordinates are already wired cleanly.",
			},
			{
				label: "Cooldown + Notification Combo",
				href: "/pattern-library",
				note: "Check the saved cooldown or turn limit before sending a notification.",
			},
		],
	},
	{
		title: "Trait Helper / IsTraitActive",
		category: "shared-helpers",
		when: "Check a trait in several different gameplay scripts.",
		replace: "Use your trait ID in the consuming script. Keep the helper available in the same Lua context.",
		mistake: "Keep the trait identifier consistent with the leader mapping.",
		test: "Log the result for one matching leader and one other leader.",
		focus: "Scripts that check traits",
		status: "Utility Pattern",
		copy: "Use one helper for trait checks so your gameplay files can simply ask if a player has a trait or if any civ in the game is using that trait.",
		deliverables: [
			"A “HasTrait” helper that checks one player.",
			"An “IsTraitActive” helper that checks all major civilizations.",
			"One place to use the Community Patch method “Player:HasTrait” when available.",
		],
		example: {
			title: "Trait utility pair",
			summary: "The first file is the helper. The second file shows a real use: only players with a seafaring trait get a small coastal turn bonus.",
			files: [
				snippetFile(
					"Lua/Utilities/TraitUtils.lua",
					"lua",
					'function HasTrait(player, traitID)\n\tif player:IsMinorCiv() or player:IsBarbarian() then\n\t\treturn false\n\tend\n\tif Player.HasTrait then\n\t\treturn player:HasTrait(traitID)\n\tend\n\tlocal leaderType = GameInfo.Leaders[player:GetLeaderType()].Type\n\tlocal traitType = GameInfo.Traits[traitID].Type\n\tfor row in GameInfo.Leader_Traits("LeaderType = \'" .. leaderType .. "\' AND TraitType = \'" .. traitType .. "\'") do\n\t\treturn true\n\tend\n\treturn false\nend\n\nfunction IsTraitActive(traitID)\n\tfor slotID = 0, GameDefines.MAX_MAJOR_CIVS - 1 do\n\t\tlocal slotPlayer = Players[slotID]\n\t\tlocal slotStatus = PreGame.GetSlotStatus(slotID)\n\t\tif (slotStatus == SlotStatus.SS_TAKEN or slotStatus == SlotStatus.SS_COMPUTER) and HasTrait(slotPlayer, traitID) then\n\t\t\treturn true\n\t\tend\n\tend\n\treturn false\nend',
					"Check one player for a trait or search all players for it.",
				),
				snippetFile(
					"Lua/Gameplay/TraitHelperExample.lua",
					"lua",
					'include("TraitUtils")\nlocal iTrait = GameInfoTypes.TRAIT_OCEAN_MOVEMENT\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pPlayer or not pCapital or not HasTrait(pPlayer, iTrait) or not pCapital:IsCoastal(10) then\n\t\treturn\n\tend\n\tpPlayer:ChangeGold(5)\nend)',
					"Give 5 gold to a civilization with a seafaring trait and a coastal capital.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Traits", "Central trait rows that the helper resolves against.", "rows"),
			linkToSchema("Leader_Traits", "Join table behind fallback trait resolution when “Player:HasTrait” is unavailable.", "rows"),
			linkToSchema("Civilization_Leaders", "Useful when tracing the trait all the way through the civ package during debugging.", "rows"),
			{ label: "Trait Driven Lua Effect", href: "/pattern-library", note: "Use the helper recipe first, then plug it into recurring or event-driven trait mechanics." },
			{
				label: "Free Promotion From Building / Policy / Trait",
				href: "/pattern-library",
				note: "Use this if buildings and policies can also grant the promotion.",
			},
		],
	},
	{
		title: "Mod Detection / Compatibility Toggle",
		category: "state-safety",
		when: "Enable a feature only when a companion mod is active.",
		replace: "Replace the mod ID and version check with the dependency you support. Choose the fallback when it is absent.",
		mistake: "Use the companion’s actual identifier and load the detection helper first.",
		test: "Compare the same action with the companion mod enabled and disabled.",
		focus: "Detecting active mods",
		status: "Utility Pattern",
		copy: "Use this when part of your mod should only run if another mod is active. It keeps compatibility code in one place and avoids silent failures.",
		deliverables: [
			"Helpers that scan “Modding.GetActivatedMods()” for known IDs.",
			"Keep the SQL, Lua, or UI changes needed for compatibility together.",
			"A safer alternative to assuming CP, VMC, or other ecosystem mods are always present.",
		],
		example: {
			title: "Helpers for detecting active mods",
			summary: "The first file checks if a mod is active. The second file shows a real use: only run a bonus if Community Patch is loaded.",
			files: [
				snippetFile(
					"Lua/Utilities/CompatibilityToggles.lua",
					"lua",
					"local function isModActive(modID)\n\tfor _, mod in pairs(Modding.GetActivatedMods()) do\n\t\tif mod.ID == modID then\n\t\t\treturn true\n\t\tend\n\tend\n\treturn false\nend\n\nfunction Game_IsCPActive()\n\treturn isModActive('d1b6328c-ff44-4b0d-aad7-c657f83610cd')\nend\n\nfunction Game_IsVMCActive()\n\treturn isModActive('d1b6328c-ff44-4b0d-aad7-c657f83610cd')\nend",
					"Check which mods are active before applying compatibility changes.",
				),
				snippetFile(
					"Lua/Gameplay/CompatibilityExample.lua",
					"lua",
					'include("CompatibilityToggles")\n\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tif not Game_IsCPActive() then\n\t\treturn\n\tend\n\tlocal pPlayer = Players[iPlayer]\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif pPlayer and pCapital then\n\t\tpPlayer:ChangeGold(1)\n\tend\nend)',
					"Real use example: only give the tiny turn bonus when Community Patch is active.",
				),
			],
		},
		touchpoints: [
			linkToPage(".modinfo Builder", "/modinfo-builder?section=references", "List optional mods that the feature can use."),
			{
				label: "Compatibility Pack / Reference-Heavy ModInfo",
				href: "/pattern-library",
				note: "Use a heavy “.modinfo” recipe when the compatibility layer also needs References, Dependencies, or Blocks.",
			},
			{
				label: "Mod Configuration Toggle",
				href: "/pattern-library",
				note: "Pair it with the config toggle companion when activation should depend on both another mod being present and a local feature flag being enabled.",
			},
		],
	},
	{
		title: "Fastest / Strongest Trainable Unit Resolver",
		category: "units-promotions",
		when: "Choose an eligible unit by speed or combat strength.",
		replace: "Set the combat class and choose the speed or strength comparison that fits your reward.",
		mistake: "Check availability before comparing candidates. Account for an empty list.",
		test: "Compare the chosen type before and after unlocking another unit.",
		focus: "Dynamic unit selection",
		status: "Utility Pattern",
		copy: "Use this when you want the game to pick the best unit the player can train right now instead of always using one fixed unit type.",
		deliverables: [
			"A “fastest” resolver keyed by “Moves” and “CanTrain”.",
			"A “strongest” resolver keyed by “Combat” and “CanTrain”.",
			"A shared pattern for filtering by one or more combat classes and optionally ignoring resources.",
		],
		example: {
			title: "Pick the best current military unit",
			summary: "The first file finds the best unit. The second file shows a real use: spawn the strongest melee unit in the capital.",
			files: [
				snippetFile(
					"Lua/Utilities/TrainableUnitResolvers.lua",
					"lua",
					'function GetFastestMilitaryUnit(pPlayer, bIgnoreResources, ...)\n\tlocal best = { Moves = 0 }\n\tfor _, combatType in pairs(arg) do\n\t\tfor row in GameInfo.Units("CombatClass = \'" .. combatType .. "\'") do\n\t\t\tif pPlayer:CanTrain(row.ID, bIgnoreResources) and row.Moves > best.Moves then\n\t\t\t\tbest = row\n\t\t\tend\n\t\tend\n\tend\n\treturn best.ID\nend\n\nfunction GetStrongestMilitaryUnit(pPlayer, bIgnoreResources, ...)\n\tlocal best = { Combat = 0 }\n\tfor _, combatType in pairs(arg) do\n\t\tfor row in GameInfo.Units("CombatClass = \'" .. combatType .. "\'") do\n\t\t\tif pPlayer:CanTrain(row.ID, bIgnoreResources) and row.Combat > best.Combat then\n\t\t\t\tbest = row\n\t\t\tend\n\t\tend\n\tend\n\treturn best.ID\nend',
					"Find the fastest or strongest military unit a player can currently train in each combat class.",
				),
				snippetFile(
					"Lua/Gameplay/TrainableUnitResolverExample.lua",
					"lua",
					'include("TrainableUnitResolvers")\n\nlocal function spawnBestMeleeUnit(pPlayer)\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tif not pCapital then\n\t\treturn\n\tend\n\tlocal iUnitType = GetStrongestMilitaryUnit(pPlayer, true, "UNITCOMBAT_MELEE")\n\tif iUnitType then\n\t\tpPlayer:InitUnit(iUnitType, pCapital:GetX(), pCapital:GetY())\n\tend\nend',
					"Real use example: choose the strongest trainable melee unit and spawn it in the capital.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.PlayerCanTrain", "game-event-playercantrain-70", "gameEvents", "Useful companion when the best trainable unit also depends on scripted veto or allowance logic."),
			linkToSchema("Units", "Primary candidate pool when resolving the best current unit.", "rows"),
			linkToSchema("UnitCombatInfos", "Useful when the resolver should stay scoped to specific combat classes.", "rows"),
			{ label: "Unit Spawn Workflow", href: "/pattern-library", note: "Natural consumer when the resolved unit should be spawned as a reward instead of only inspected." },
		],
	},
	{
		title: "Great Person Rate Calculator",
		category: "shared-helpers",
		when: "Inspect the rate modifiers for a Great Person type.",
		replace: "Choose a Great Person class and matching specialist. Use your own city as the source.",
		mistake: "Keep city and player modifiers in their proper scopes.",
		test: "Compare two cities with different modifiers and check the reported totals.",
		focus: "GP modifier math",
		status: "Utility Pattern",
		copy: "Use one helper to add up Great Person rate bonuses instead of rebuilding that math in several files. This is useful when you want to inspect or display GP progress.",
		deliverables: [
			"Gather Great Person rate modifiers for the player and the city.",
			"Branch points for GP type specific modifiers such as writers, engineers, or scientists.",
			"A cleaner base for later mechanics that need to inspect or display GP generation state.",
		],
		example: {
			title: "Summarize a GP rate modifier stack",
			summary: "The first file gathers the GP rate bonus. The second file shows a real use: print the Engineer rate bonus in the capital.",
			files: [
				snippetFile(
					"Lua/Utilities/GreatPersonRateCalculator.lua",
					"lua",
					"function City_GetGreatPeopleUnitRateModifier(pPlayer, pCity, pSpecialistInfo)\n\tlocal iPlayerMod = pPlayer:GetGreatPeopleRateModifier()\n\tlocal iPolicyMod = pPlayer:GetPolicyGreatPeopleRateModifier()\n\tlocal iCityMod = pCity:GetGreatPeopleRateModifier()\n\tlocal iWorldCongressMod = 0\n\tlocal iGoldenAgeMod = 0\n\tif pSpecialistInfo.GreatPeopleUnitClass == 'UNITCLASS_ENGINEER' then\n\t\tiPlayerMod = iPlayerMod + pPlayer:GetGreatEngineerRateModifier()\n\t\tiPolicyMod = iPolicyMod + pPlayer:GetPolicyGreatEngineerRateModifier()\n\tend\n\tif pPlayer:GetGoldenAgeTurns() > 0 and pPlayer.GetGoldenAgeGreatEngineerRateModifier then\n\t\tiGoldenAgeMod = pPlayer:GetGoldenAgeGreatEngineerRateModifier() or 0\n\tend\n\treturn iPlayerMod + iPolicyMod + iCityMod + iWorldCongressMod + iGoldenAgeMod\nend",
					"Combine Great Person rate modifiers using the same calculation as the archive utilities.",
				),
				snippetFile(
					"Lua/Gameplay/GreatPersonRateExample.lua",
					"lua",
					'include("GreatPersonRateCalculator")\n\nlocal function printEngineerRate(pPlayer)\n\tlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\n\tlocal pSpecialistInfo = GameInfo.Specialists.SPECIALIST_ENGINEER\n\tif not pCapital or not pSpecialistInfo then\n\t\treturn\n\tend\n\tprint("Capital engineer rate bonus:", City_GetGreatPeopleUnitRateModifier(pPlayer, pCapital, pSpecialistInfo))\nend',
					"Real use example: inspect the capital’s Engineer rate bonus with the shared helper.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Specialists", "Great Person rate math usually starts from the specialist or GP class being examined.", "rows"),
			linkToSchema("Policies", "Policy GP modifiers often feed directly into the combined rate calculation.", "rows"),
			linkToSchema("Units", "Useful when translating specialist GP classes back into concrete Great Person unit rows.", "rows"),
		],
	},
	{
		title: "Plot Iterators / Radius Scan",
		category: "map-targeting",
		when: "Search outward through the rings around a city.",
		replace: "Include the iterator library used by your mod and set the center plot, radius and traversal order.",
		mistake: "Include PlotIterators.lua before calling its iterator.",
		test: "Log the plotted coordinates for one ring, including a city by the map edge.",
		focus: "Preferred area scanning utility",
		status: "Infrastructure Pattern",
		copy: "Prefer “PlotIterators.lua” when you need to scan tiles around a city or unit. It is a common Civ V utility, it reads more clearly than custom nested loops, and it gives a stable scan order.",
		deliverables: [
			"A “PlotAreaSpiralIterator” example for radius scanning around a city or unit.",
			"A clear note that “PlotIterators.lua” is the preferred shared utility for this pattern.",
			"A clean predicate branch for filtering water, mountains, cities, improvements, or owned tiles.",
		],
		example: {
			title: "Preferred spiral scan around a city",
			summary: "This example starts from a city and looks outward for the first valid land tile. It uses “PlotIterators.lua” instead of a custom radius loop.",
			files: [
				snippetFile(
					"Lua/Gameplay/PlotIteratorScan.lua",
					"lua",
					'include("PlotIterators")\n\nlocal function findNearestValidPlot(pCity, radius)\n\tlocal pOrigin = pCity and Map.GetPlot(pCity:GetX(), pCity:GetY())\n\tif not pOrigin then\n\t\treturn nil\n\tend\n\tfor pPlot in PlotAreaSpiralIterator(pOrigin, radius, SECTOR_NORTH, DIRECTION_CLOCKWISE, DIRECTION_OUTWARDS, CENTRE_EXCLUDE) do\n\t\tif pPlot and not pPlot:IsWater() and not pPlot:IsCity() and not pPlot:IsMountain() then\n\t\t\treturn pPlot\n\t\tend\n\tend\n\treturn nil\nend',
					"Preferred common utility for radius scans. Use the iterator helper instead of custom nested “dx”/“dy” loops whenever possible.",
				),
			],
		},
		touchpoints: [
			{ label: "Plot Search Pattern", href: "/pattern-library", note: "Use the older loop recipe only as a fallback; “PlotIterators.lua” is the cleaner shared utility for most radius scans." },
			{ label: "Distance + Closest Resolver", href: "/pattern-library", note: "Use this to compare distances or find the nearest target within the search radius." },
			linkToLua("Map.PlotXYWithRangeCheck", "map-plotxywithrangecheck-33", "methods", "Find a plot within a given radius."),
		],
	},
	{
		title: "CityInfoStack UI Injection",
		category: "setup-debug",
		when: "Add a marker to the city screen with CityInfoStack.",
		replace: "Provide your control template and icon. Update the condition that decides whether to show the marker.",
		mistake: "Load the shared stack and register the addin in the correct UI context.",
		test: "Open two cities in sequence. Verify the marker refreshes for the selected city.",
		focus: "Adding to the city screen",
		status: "Setup Pattern",
		copy: "Use this when you want to add a small icon or panel to the city screen without replacing the whole screen. It is the safer choice when your UI should live beside other mods.",
		deliverables: [
			"A CityInfoStack registration flow that pushes addins through “LuaEvents.CityInfoStackDataRefresh”.",
			"Refresh the city screen when your data changes.",
			"A clearer separation between additive city UI and full UI overrides.",
		],
		example: {
			title: "Register an addin for city information",
			summary: "This example adds one small city marker to the shared CityInfoStack and refreshes it when the city screen updates.",
			files: [
				snippetFile(
					"Lua/UI/GenericCityInfoAddin.lua",
					"lua",
					'include("CityInfoStack")\n\nLuaEvents.CityInfoStackDataRefresh.Add(function(tCityInfoAddins, tEventsToHook)\n\ttable.insert(tCityInfoAddins, {\n\t\tKey = "GENERIC_CITY_MARKER",\n\t\tSortOrder = 25,\n\t})\n\ttable.insert(tEventsToHook, Events.SerialEventCityInfoDirty)\nend)\n\nLuaEvents.CityInfoStackDirty.Add(function(key, pInstance)\n\tif key ~= "GENERIC_CITY_MARKER" then\n\t\treturn\n\tend\n\tpInstance.IconFrame:SetHide(false)\n\tpInstance.Icon:SetTexture("GenericAtlas256.dds")\n\tpInstance.Icon:SetToolTipString("Example city marker from a modular CityInfoStack addin.")\nend)',
					"Connect a CityInfoStack addin to the shared refresh and dirty events while keeping the original city screen.",
				),
			],
		},
		touchpoints: [
			{ label: "VFS / UI Include Setup", href: "/pattern-library", note: "You still need the UI files imported and loaded in the correct UI context before the CityInfoStack addin can render." },
			linkToPage(".modinfo Builder", "/modinfo-builder?section=entry-points", "Register a UI file as an InGameUIAddin entry point."),
		],
	},
	{
		title: "UI Override Packaging",
		category: "setup-debug",
		when: "Replace an existing UI file with a custom version.",
		replace: "Replace the manifest GUID and paths. Use the original interface filename and include your complete edited file.",
		mistake: "Use the exact original filename. Two overrides can compete for the same file.",
		test: "Open the target screen and check the load message in Lua.log.",
		focus: "Replacement UI files",
		status: "Setup Pattern",
		copy: "Use this when you are fully replacing a Firaxis UI file. Override files need the real Firaxis filenames, VFS import, and the correct context, so they should be packaged more carefully than normal UI addins.",
		deliverables: [
			"Check the filenames, matching XML and Lua pairs, and VFS import settings for replacement files.",
			"A split between additive UI addins and full overrides so modders choose the right packaging model.",
			"A starter “.modinfo” action example for override files and paired textures.",
		],
		example: {
			title: "Override a Firaxis UI context",
			summary: "The first file shows the VFS packaging. The second file shows a simple real override of “CultureOverview.lua”.",
			files: [
				snippetFile(
					".modinfo",
					"xml",
					'<Mod id="33333333-3333-3333-3333-333333333333" version="1">\n\t<Files>\n\t\t<File import="1">Lua/Overrides/CultureOverview.lua</File>\n\t\t<File import="1">Lua/Overrides/CultureOverview.xml</File>\n\t\t<File import="1">Lua/Overrides/Images/CityStatePopupTop500.dds</File>\n\t</Files>\n\t<Actions>\n\t\t<OnModActivated>\n\t\t\t<ImportIntoVFS>Lua/Overrides/CultureOverview.lua</ImportIntoVFS>\n\t\t\t<ImportIntoVFS>Lua/Overrides/CultureOverview.xml</ImportIntoVFS>\n\t\t\t<ImportIntoVFS>Lua/Overrides/Images/CityStatePopupTop500.dds</ImportIntoVFS>\n\t\t</OnModActivated>\n\t</Actions>\n</Mod>',
					"Replacement UI files still need the real Firaxis filenames, but this version shows the wiring directly in the “.modinfo” manifest so you can edit the action rows in the file itself.",
				),
				snippetFile(
					"Lua/Overrides/CultureOverview.lua",
					"lua",
					'include("IconSupport")\nprint("Custom CultureOverview loaded")\n\nfunction RefreshData()\n\tprint("Culture overview refresh from override")\nend',
					"An example file that replaces or extends the Culture Overview screen.",
				),
			],
		},
		touchpoints: [
			linkToPage(".modinfo Builder", "/modinfo-builder?section=files", "Check the import settings for replacement UI files."),
			{ label: "VFS / UI Include Setup", href: "/pattern-library", note: "Check when to use an addin and when to import a replacement file through VFS." },
			linkToPage("UI Addin vs UI Override Decision Guide", "/pattern-library", "Decide whether to add a widget or replace a game screen."),
		],
	},
	{
		title: "Compatibility Pack / Reference-Heavy ModInfo",
		category: "setup-debug",
		when: "Declare dependencies, optional companions and conflicts in a manifest.",
		replace: "Replace all sample GUIDs, version limits, file paths and dependencies with those of the installed mods.",
		mistake: "Replace the sample mod IDs and versions with the actual ones.",
		test: "Check the manifest with Mod Doctor, then compare activation with and without the dependency.",
		focus: "Large integration “.modinfo”",
		status: "Setup Pattern",
		copy: "Use in “.modinfo” when your mod is really a compatibility layer. This lets you list required mods, optional companion mods, blocked conflicts, and any reload flags in one place.",
		deliverables: [
			"A “.modinfo” template with “Dependencies”, “References”, and “Blocks” for compatibility.",
			"Examples of reload flags for packs that add art and UI files.",
			"A cleaner pattern for documenting hard requirements, optional companions, and blocked conflicts in one manifest.",
		],
		example: {
			title: "Compatibility manifest with multiple references",
			summary: "This example shows a compatibility pack that needs one art mod, supports Community Patch, and blocks one known conflict.",
			files: [
				snippetFile(
					".modinfo",
					"xml",
					'<Mod id="00000000-0000-0000-0000-000000000000" version="1">\n\t<Properties>\n\t\t<ReloadAudioSystem>1</ReloadAudioSystem>\n\t\t<ReloadLandmarkSystem>1</ReloadLandmarkSystem>\n\t\t<ReloadStrategicViewSystem>1</ReloadStrategicViewSystem>\n\t\t<ReloadUnitSystem>1</ReloadUnitSystem>\n\t</Properties>\n\t<Dependencies>\n\t\t<Mod id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" minversion="0" maxversion="999" title="Required Art Pack" />\n\t</Dependencies>\n\t<References>\n\t\t<Mod id="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" minversion="0" maxversion="999" title="Community Patch" />\n\t\t<Mod id="cccccccc-cccc-cccc-cccc-cccccccccccc" minversion="0" maxversion="999" title="Optional Companion Pack" />\n\t</References>\n\t<Blocks>\n\t\t<Mod id="dddddddd-dddd-dddd-dddd-dddddddddddd" minversion="0" maxversion="999" title="Known Conflict Mod" />\n\t</Blocks>\n</Mod>',
					"A compact manifest based on an archived compatibility pack with several mod references.",
				),
			],
		},
		touchpoints: [
			linkToPage(".modinfo Builder", "/modinfo-builder?section=dependencies", "List the mods and DLC that must load first."),
			{
				label: "Mod Detection / Compatibility Toggle",
				href: "/pattern-library",
				note: "Combine compatibility declarations in the manifest with checks for active mods when Lua behavior also changes.",
			},
			{
				label: "Log & Debug Triage",
				href: "/pattern-library",
				note: "Compare logs with a working setup to verify a manifest that integrates several mods.",
			},
		],
	},
	{
		title: "Log & Debug Triage",
		category: "setup-debug",
		when: "Separate existing game warnings from errors in your mod.",
		replace: "Use your own Lua context and log marker. Match the setting names in your local config.ini.",
		mistake: "Keep a clean baseline and restart after changing the logging settings.",
		test: "Load with and without your mod and compare the first new line in each log.",
		focus: "Logs and tooling",
		status: "Support Recipe",
		copy: "Give modders a repeatable order of operations when Lua stops firing, text keys fail to resolve, or XML appears to load but never affects gameplay. Start by turning on database validation and logging, then compare a baseline run without your mod against the first turn where your mod actually loads.",
		deliverables: [
			"Config and FireTuner reminders before testing begins, with what each switch actually does.",
			"Logs check for Lua, XML, SQL, localization, and VFS, plus which log to read first.",
			"A symptom map that separates bad data from bad load context.",
		],
		example: {
			title: "Minimal debug baseline",
			summary:
				"Enable validation and logs first, then do one baseline game load without your mod so you know which errors belong to Firaxis or DLC. After that, enable your mod, press Next so it loads, and only chase the new messages.",
			files: [
				snippetFile(
					"config.ini",
					"ini",
					"; config.ini\n; Validates the game database whenever XML or SQL changes it.\nValidateGameDatabase = 1\n\n; Turns on log file output in ...\\My Games\\Sid Meier's Civilization 5\\Logs.\nLoggingEnabled = 1\n\n; Exposes extra Lua debug helpers that make investigation easier.\nEnableLuaDebugLibrary = 1\n\n; Allows FireTuner / tuner inspection when you need live state checks.\nEnableTuner = 1",
					"Baseline switches before troubleshooting. “ValidateGameDatabase” catches bad references early, “LoggingEnabled” writes the log files, “EnableLuaDebugLibrary” helps Lua inspection, and “EnableTuner” opens live debugging tools.",
				),
				snippetFile(
					"Logs/DebugReadOrder.txt",
					"text",
					"1. Run Civ once with every required mod enabled except the mod you are debugging.\n2. Start a game, play the first turn, exit, and treat those log messages as baseline noise for your setup.\n3. Run Civ again, enable your mod, press Next so the mod loads, then compare the new log messages.\n4. Read database.log first for SQL/XML update failures and invalid references.\n5. Read xml.log next for XML parsing, localization tag, and validation issues.\n6. Read lua.log for runtime errors and your own print() traces.",
					"Short debugging loop adapted from the CivFanatics logging guide.",
				),
				snippetFile(
					"Lua/Gameplay/TraceHooks.lua",
					"lua",
					'print("[CMC_MyMod] Loaded gameplay hook file on turn", Game.GetGameTurn())\nGameEvents.PlayerDoTurn.Add(function(iPlayer)\n\tprint("[CMC_MyMod] PlayerDoTurn", iPlayer, Game.GetGameTurn())\nend)',
					"Minimal recurring trace file for proving gameplay Lua is loading and firing. These messages should show up in “lua.log” once “LoggingEnabled = 1” is active.",
				),
			],
		},
		touchpoints: [
			linkToPage("Mod Doctor", "/mod-doctor?section=compare", "Compare logs from runs with and without your mod."),
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Simple recurring hook for proving that gameplay Lua is actually loading."),
			linkToLua("Game.GetGameTurn", "game-getgameturn-80", "methods", "Small timing helper that makes logs much easier to compare across turns."),
			linkToPage(".modinfo Builder", "/modinfo-builder?section=actions", "Check the load order and actions for your files."),
			linkToPage(
				"Why My Mod Loaded But Did Nothing",
				"/pattern-library",
				"Natural follow-up when the logs stay quiet and the symptom is a mod that appears enabled but never actually changes gameplay.",
			),
		],
	},
	{
		title: "VFS / UI Include Setup",
		category: "setup-debug",
		when: "Connect database actions and imported UI scripts in one project.",
		replace: "Set your mod GUID, asset paths and include name. Make each path match the file on disk.",
		mistake: "A file listed in the manifest may still need an action or an entry point.",
		test: "Check the database row and the UI log message independently.",
		focus: "Project wiring",
		status: "Support Recipe",
		copy: "Assign the correct project action to SQL updates, localization files, UI scripts, and icons so each loads in the right place.",
		deliverables: [
			"Checklist for files that belong in VFS versus database updates.",
			"UI include patterns and file placement guardrails.",
			"A starter action split that prevents common ‘it loaded into the wrong context’ mistakes.",
		],
		example: {
			title: "Mod action split",
			summary: "SQL database updates, localization XML, and VFS imports should be explicit instead of hidden behind one catch-all action.",
			files: [
				snippetFile(
					"SQL/Buildings/FloatingArchives.sql",
					"sql",
					"INSERT INTO BuildingClasses (Type, DefaultBuilding, Description)\nVALUES\n\t('BUILDINGCLASS_FLOATING_ARCHIVES', 'BUILDING_FLOATING_ARCHIVES', 'TXT_KEY_BUILDING_FLOATING_ARCHIVES');\n\nINSERT INTO Buildings\n\t(Type, BuildingClass, Cost, GoldMaintenance, PrereqTech, Description, Help)\nVALUES\n\t('BUILDING_FLOATING_ARCHIVES', 'BUILDINGCLASS_FLOATING_ARCHIVES', 120, 0, 'TECH_WRITING', 'TXT_KEY_BUILDING_FLOATING_ARCHIVES', 'TXT_KEY_BUILDING_FLOATING_ARCHIVES_HELP');\n\nINSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nVALUES\n\t('BUILDING_FLOATING_ARCHIVES', 'YIELD_SCIENCE', 2);",
					"Starter SQL database file for the gameplay rows referenced by the mod actions below.",
				),
				snippetFile(
					".modinfo",
					"xml",
					'<Mod id="44444444-4444-4444-4444-444444444444" version="1">\n\t<Files>\n\t\t<File import="0">SQL/Buildings/FloatingArchives.sql</File>\n\t\t<File import="0">XML/Text/FloatingArchivesText.xml</File>\n\t\t<File import="1">UI/CMC_StatusPanel.lua</File>\n\t\t<File import="1">UI/CMC_StatusPanel.xml</File>\n\t\t<File import="1">Art/CMC_Atlas256.dds</File>\n\t</Files>\n\t<Actions>\n\t\t<OnModActivated>\n\t\t\t<UpdateDatabase>SQL/Buildings/FloatingArchives.sql</UpdateDatabase>\n\t\t\t<UpdateDatabase>XML/Text/FloatingArchivesText.xml</UpdateDatabase>\n\t\t</OnModActivated>\n\t\t<OnModActivated>\n\t\t\t<ImportIntoVFS>UI/CMC_StatusPanel.lua</ImportIntoVFS>\n\t\t\t<ImportIntoVFS>UI/CMC_StatusPanel.xml</ImportIntoVFS>\n\t\t\t<ImportIntoVFS>Art/CMC_Atlas256.dds</ImportIntoVFS>\n\t\t</OnModActivated>\n\t</Actions>\n</Mod>',
					"Keep SQL updates, localization XML, and VFS imports in one “.modinfo” file. Use the “.modinfo Builder” to set them up.",
				),
				snippetFile(
					"UI/CMC_StatusPanel.lua",
					"lua",
					'include("IconSupport")\n\nfunction RefreshStatusPanel()\n\tprint("[CMC_StatusPanel] UI file loaded through VFS")\nend',
					"Minimal UI include target that proves the VFS import path is working.",
				),
			],
		},
		touchpoints: [
			linkToSchema("IconTextureAtlases", "Atlas registration rows only work if the textures are imported correctly."),
			linkToPage(".modinfo Builder", "/modinfo-builder?section=files", "Mark UI files for import into VFS."),
		],
	},
	{
		title: "Localized Building + Notification Text",
		category: "setup-debug",
		when: "Use localized building text in a notification.",
		replace: "Match the building ID to the SQL definition. Edit the localization strings and notification arguments.",
		mistake: "Match every localization key and parameter to its caller.",
		test: "Trigger the notification and verify the actual city name appears in the text.",
		focus: "Starter text + feedback",
		status: "Common Recipe",
		copy: "Start with one practical text pack that covers a building name, building help, and a matching notification. This gives you a reusable pattern for text keys, markup, and feedback for players without splitting the basics across multiple recipes.",
		deliverables: [
			"A grouped “Language_en_US” file with building and notification text keys.",
			"Examples for “ICON”, “COLOR”, “NEWLINE”, and parameter placeholders in real gameplay text.",
			"A notification call that turns those text keys into visible in-game feedback with map coordinates.",
		],
		example: {
			title: "Building text + completion notification",
			summary: "Write the building text keys first, then call them from Lua with a real city name and a real map anchor.",
			files: [
				snippetFile(
					"XML/Text/FloatingArchivesText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_BUILDING_FLOATING_ARCHIVES" Text="Floating Archives" />\n\t\t<Row Tag="TXT_KEY_BUILDING_FLOATING_ARCHIVES_HELP" Text="[COLOR_POSITIVE_TEXT]+2[ENDCOLOR] [ICON_RESEARCH] Science from the main building row.[NEWLINE]Extra text can be layered in later." />\n\t\t<Row Tag="TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES" Text="[COLOR_CYAN_TEXT]{1_CityName}[ENDCOLOR] completed the [COLOR_POSITIVE_TEXT]Floating Archives[ENDCOLOR].[NEWLINE]{2_Num} [ICON_RESEARCH] Science is now available from the building." />\n\t\t<Row Tag="TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES_SHORT" Text="Floating Archives completed" />\n\t\t<Row Tag="TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES_TIP" Text="[ICON_BULLET] {1_CityName} now benefits from the archive.[NEWLINE][ICON_BULLET] Open the city screen to inspect the new science output." />\n\t</Language_en_US>\n</GameData>',
					"Single text pack that handles the building name, help text, and the notification copy a player will actually see in game.",
				),
				snippetFile(
					"Lua/Gameplay/NotifyFloatingArchives.lua",
					"lua",
					'local function notifyFloatingArchives(pPlayer, pCity, scienceYield)\n\tif not pPlayer or not pCity then\n\t\treturn\n\tend\n\n\tlocal summary = Locale.ConvertTextKey("TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES_SHORT")\n\tlocal body = Locale.ConvertTextKey("TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES", pCity:GetName(), scienceYield or 2)\n\tlocal tooltip = Locale.ConvertTextKey("TXT_KEY_NOTIFICATION_FLOATING_ARCHIVES_TIP", pCity:GetName())\n\n\tpPlayer:AddNotification(\n\t\tNotificationTypes.NOTIFICATION_GENERIC,\n\t\tbody .. "[NEWLINE][NEWLINE]" .. tooltip,\n\t\tsummary,\n\t\tpCity:GetX(),\n\t\tpCity:GetY(),\n\t\t0,\n\t\t-1\n\t)\nend\n\nlocal iPlayer = Game.GetActivePlayer()\nlocal pPlayer = Players[iPlayer]\nlocal pCapital = pPlayer and pPlayer:GetCapitalCity()\nnotifyFloatingArchives(pPlayer, pCapital, 2)',
					"Practical notification call that consumes localized strings, plugs in real values, and anchors the result to the relevant city.",
				),
			],
		},
		touchpoints: [
			linkToLua("Player:AddNotification", "player-addnotification-5", "methods", "Notification call site that consumes the localized strings."),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Convenient way to anchor notification coordinates to the relevant city."),
			linkToSchema("Buildings", "Keep the visible building text aligned with the gameplay row that owns the description and help keys."),
			linkToPage("Notification Utility Wrapper", "/pattern-library", "Use this next when the text is ready but the mod now wants a reusable notification helper instead of one inline call."),
		],
	},
	{
		title: "Building Class Override Pattern",
		category: "core-data",
		when: "Give one civilization an alternative building of the same class.",
		replace: "Set the civilization, base building, class and replacement together. Match the help text to the new stats.",
		mistake: "Keep the original class mapping for other civilizations.",
		test: "Compare production choices for the target civilization and a control.",
		focus: "Safe class replacement",
		status: "Common Recipe",
		copy: "Replace a vanilla building through its class link instead of rewriting every downstream reference to a brand new type. The building class stays stable, the civilization points that class at the replacement row, and other tables that key off the class keep working.",
		deliverables: [
			"Copy the original building row and keep its building class.",
			"A civilization override row that swaps the class member cleanly.",
			"Text rows for the replacement building’s name, help, and Civilopedia copy.",
		],
		example: {
			title: "Replacement for the Library class",
			summary: "Clone the base building first, keep the “BUILDINGCLASS_LIBRARY” link, then let the civilization override redirect only that civ to the new member.",
			files: [
				snippetFile(
					"SQL/Civilizations/AtlasArchivesOverride.sql",
					"sql",
					`INSERT INTO Buildings
	(Type, BuildingClass, Cost, GoldMaintenance, PrereqTech, SpecialistType, SpecialistCount, Description, Help, Civilopedia, ArtDefineTag, MinAreaSize, ConquestProb, HurryCostModifier, IconAtlas, PortraitIndex)
SELECT
	'BUILDING_CMC_ATLAS_ARCHIVES',
	BuildingClass,
	Cost,
	GoldMaintenance,
	PrereqTech,
	SpecialistType,
	SpecialistCount,
	'TXT_KEY_BUILDING_CMC_ATLAS_ARCHIVES',
	'TXT_KEY_BUILDING_CMC_ATLAS_ARCHIVES_HELP',
	'TXT_KEY_CIV5_BUILDINGS_CMC_ATLAS_ARCHIVES_TEXT',
	ArtDefineTag,
	MinAreaSize,
	ConquestProb,
	HurryCostModifier,
	'CMC_ATLAS_ARCHIVES_ATLAS',
	0
FROM Buildings
WHERE Type = 'BUILDING_LIBRARY';

INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)
VALUES
	('BUILDING_CMC_ATLAS_ARCHIVES', 'YIELD_SCIENCE', 1);

INSERT INTO Civilization_BuildingClassOverrides (CivilizationType, BuildingClassType, BuildingType)
VALUES
	('CIVILIZATION_CMC_ATLAS', 'BUILDINGCLASS_LIBRARY', 'BUILDING_CMC_ATLAS_ARCHIVES');`,
					"Core override pattern: keep the library class stable, put the custom row in that class, then let the civ override point to it.",
				),
				snippetFile(
					"XML/Text/AtlasArchivesText.xml",
					"xml",
					`<GameData>
	<Language_en_US>
		<Row Tag="TXT_KEY_BUILDING_CMC_ATLAS_ARCHIVES" Text="Atlas Archives" />
		<Row Tag="TXT_KEY_BUILDING_CMC_ATLAS_ARCHIVES_HELP" Text="+1 [ICON_RESEARCH] Science and a stronger Civilopedia identity than the base Library." />
		<Row Tag="TXT_KEY_CIV5_BUILDINGS_CMC_ATLAS_ARCHIVES_TEXT" Text="A replacement for the Library that keeps the same class hook while changing the civ-facing payload." />
	</Language_en_US>
</GameData>`,
					"Replacement text file after the SQL clone swaps the visible strings away from the base building.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Buildings", "Base table for cloning the replacement row while keeping the original class relationship.", "rows"),
			linkToSchema("BuildingClasses", "The class is the stable contract other tables tend to depend on.", "rows"),
			linkToSchema("Civilization_BuildingClassOverrides", "Primary table for swapping the class member only for the intended civilization.", "rows"),
			linkToSchema("Building_YieldChanges", "One example payload table that can diverge from the base building once the override is in place.", "rows"),
		],
	},
	{
		title: "Civilopedia + Art Define Wiring",
		category: "core-data",
		when: "Wire a unit’s text, atlas, flag and art references together.",
		replace: "Match the unit ID, art reference, atlas and text keys across the three files.",
		mistake: "Match the icon atlas name and portrait index across all files.",
		test: "Open the Civilopedia entry, then place the unit and inspect its flag and model.",
		focus: "Unit presentation stack",
		status: "Common Recipe",
		copy: "Hook the visible side of a new unit together in one pass: gameplay row, text rows, portrait atlases, flag atlas references, and the art define records that decide which model and strategic view assets the game actually draws.",
		deliverables: [
			"A unit row with Civilopedia, strategy, icon atlas, and portrait references.",
			"Matching text rows so the gameplay row never ships with unresolved text keys.",
			"Art define and atlas records that make the unit show up correctly in UI and on the map.",
		],
		example: {
			title: "Unit row + art define bundle",
			summary: "Start from the unit row that references text and atlases, then add the icon and art define records that satisfy those references.",
			files: [
				snippetFile(
					"SQL/Units/AtlasSkirmisher.sql",
					"sql",
					`INSERT INTO Units
	(Type, Class, CombatClass, PrereqTech, Combat, RangedCombat, Range, Cost, Moves, DefaultUnitAI, Domain, Description, Help, Civilopedia, Strategy, UnitArtInfo, UnitFlagAtlas, UnitFlagIconOffset, IconAtlas, PortraitIndex)
SELECT
	'UNIT_CMC_ATLAS_SKIRMISHER',
	Class,
	CombatClass,
	PrereqTech,
	Combat,
	RangedCombat + 2,
	Range,
	Cost,
	Moves,
	DefaultUnitAI,
	Domain,
	'TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER',
	'TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER_HELP',
	'TXT_KEY_CIV5_UNIT_CMC_ATLAS_SKIRMISHER_TEXT',
	'TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER_STRATEGY',
	'ART_DEF_UNIT_CMC_ATLAS_SKIRMISHER',
	'CMC_ATLAS_UNIT_FLAG_ATLAS',
	0,
	'CMC_ATLAS_UNIT_ATLAS',
	0
FROM Units
WHERE Type = 'UNIT_CROSSBOWMAN';`,
					"Gameplay row with the exact text, icon, and art define references that the other files below need to satisfy.",
				),
				snippetFile(
					"XML/Art/AtlasSkirmisherArt.xml",
					"xml",
					`<GameData>
	<IconTextureAtlases>
		<Row Atlas="CMC_ATLAS_UNIT_ATLAS" IconSize="256" Filename="AtlasSkirmisher_256.dds" IconsPerRow="1" IconsPerColumn="1" />
		<Row Atlas="CMC_ATLAS_UNIT_FLAG_ATLAS" IconSize="32" Filename="AtlasSkirmisherFlag_32.dds" IconsPerRow="1" IconsPerColumn="1" />
	</IconTextureAtlases>
	<ArtDefine_UnitInfos>
		<Row Type="ART_DEF_UNIT_CMC_ATLAS_SKIRMISHER" DamageStates="1" Formation="DefaultCavalry" />
	</ArtDefine_UnitInfos>
	<ArtDefine_UnitInfoMemberInfos>
		<Row UnitInfoType="ART_DEF_UNIT_CMC_ATLAS_SKIRMISHER" UnitMemberInfoType="ART_DEF_UNIT_MEMBER_CMC_ATLAS_SKIRMISHER" NumMembers="2" />
	</ArtDefine_UnitInfoMemberInfos>
	<ArtDefine_StrategicView>
		<Row StrategicViewType="ART_DEF_UNIT_CMC_ATLAS_SKIRMISHER" TileType="Unit" Asset="sv_AtlasSkirmisher.dds" />
	</ArtDefine_StrategicView>
</GameData>`,
					"Define the atlases and artwork used by the unit’s icon, flag, model, and Strategic View image.",
				),
				snippetFile(
					"XML/Text/AtlasSkirmisherText.xml",
					"xml",
					`<GameData>
	<Language_en_US>
		<Row Tag="TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER" Text="Atlas Skirmisher" />
		<Row Tag="TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER_HELP" Text="A ranged field unit with stronger opening fire and cleaner art wiring than a placeholder clone." />
		<Row Tag="TXT_KEY_CIV5_UNIT_CMC_ATLAS_SKIRMISHER_TEXT" Text="Civilopedia copy for the Atlas Skirmisher." />
		<Row Tag="TXT_KEY_UNIT_CMC_ATLAS_SKIRMISHER_STRATEGY" Text="Use this as the strategy note shown in the Civilopedia and production picker." />
	</Language_en_US>
</GameData>`,
					"Text file for the strings most modders forget to wire until the unit already exists in the database.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Gameplay row that references the visible text, atlas, and art define keys.", "rows"),
			linkToSchema("IconTextureAtlases", "Portrait and flag atlas registration must match the atlas names used by the unit row.", "rows"),
			linkToSchema("ArtDefine_UnitInfos", "Main art record linked from “UnitArtInfo” on the unit row.", "rows"),
			linkToSchema("ArtDefine_UnitInfoMemberInfos", "Connects the unit art define to the actual member model definition.", "rows"),
			linkToSchema("ArtDefine_StrategicView", "Icon used on the Strategic View map.", "rows"),
			{
				label: "Art + Audio Setup",
				href: "/template-generators?generator=art-audio-setup",
				note: "Use the generator when you want the civ colors, atlas rows, leader audio, and unit art define scaffolding emitted together before refining the presentation by hand.",
			},
			linkToPage("Civ Icon Maker", "/civ-icon-maker", "Adjust the portrait or civilization colors before registering the atlas."),
			linkToPage("DDS Converter", "/dds-converter?workflow=unit_alpha_bundle", "Convert a unit flag or flag sheet to DDS and get the matching SQL registration."),
			linkToPage("UI Screen Helper", "/ui-screen-viewer?screen=combat-unit", "Preview the unit flag at game size before DDS conversion."),
		],
	},
	{
		title: "Dummy Policy / Dummy Building Tradeoff",
		category: "core-data",
		when: "Choose between a permanent player effect and a city specific marker.",
		replace: "Use your policy for an empire effect or your hidden building for a city effect. Define the chosen row first.",
		mistake: "Choose the scope before installing either implementation.",
		test: "Test two cities owned by one player. Check whether the bonus covers the intended scope.",
		variants: ["Empire policy", "City building"],
		focus: "Hidden effects for an empire or a single city",
		status: "Common Recipe",
		copy: "Choose the hidden carrier that matches the mechanic before you write the effect tables. Dummy policies are better when the state is empirewide. Dummy buildings are better when the state belongs to one city, a subset of cities, or a live city count you expect to sync over time.",
		deliverables: [
			"A plain-language checklist for when a hidden policy or hidden building is the better carrier.",
			"A minimal dummy policy row for empirewide state.",
			"Define a dummy building and grant it to a city with Lua.",
		],
		example: {
			title: "Empirewide flag vs city marker",
			summary: "Use the checklist first, then look at the two smallest possible examples side by side.",
			files: [
				snippetFile(
					"Docs/DummyPolicyVsDummyBuilding.txt",
					"text",
					`1. Use a dummy policy when the effect belongs to the whole player and should not vary by city.
2. Use a dummy building when the effect belongs to one city, some cities, or a city count that changes.
3. Use a dummy building when the effect table already hangs off Buildings.
4. Use a dummy policy when the mechanic really behaves like a hidden empirewide switch.
5. If you keep writing city loops to emulate a policy, it probably wants a building instead.`,
					"Quick decision guide for the fork modders hit all the time.",
				),
				snippetFile(
					"SQL/Policies/DummyPolicy.sql",
					"sql",
					`INSERT INTO Policies (Type, Description, Help, Civilopedia, PortraitIndex, IconAtlas)
VALUES
	('POLICY_CMC_DUMMY_NAVAL_STATE', 'TXT_KEY_POLICY_CMC_DUMMY_NAVAL_STATE', 'TXT_KEY_POLICY_CMC_DUMMY_NAVAL_STATE_HELP', 'TXT_KEY_POLICY_CMC_DUMMY_NAVAL_STATE_TEXT', 0, 'CMC_POLICY_ATLAS');`,
					"Minimal hidden policy row. The important part is the carrier choice, not the exact effect table attached afterward.",
				),
				snippetFile(
					"Lua/Gameplay/ApplyDummyBuilding.lua",
					"lua",
					`local iDummyBuilding = GameInfoTypes.BUILDING_CMC_DUMMY_HARBOR_STATE

local function syncHarborMarker(pCity)
	if not pCity then
		return
	end
	local shouldHave = pCity:IsCoastal(10) and not pCity:IsPuppet()
	pCity:SetNumRealBuilding(iDummyBuilding, shouldHave and 1 or 0)
end`,
					"Use a hidden building when only one city should receive the effect.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Policies", "Use a hidden policy when the state belongs to the player rather than a specific city.", "rows"),
			linkToSchema("Buildings", "Use a hidden building when the effect should live on a city and integrate with building tables.", "rows"),
			linkToSchema("BuildingClasses", "Dummy buildings usually want their own class so their hidden state resolves cleanly.", "rows"),
			{ label: "Dynamic Dummy Building Updater", href: "/pattern-library", note: "Use this to update a city’s hidden effects when conditions change." },
		],
	},
	{
		title: "One-Time Initialization on First Turn",
		category: "state-safety",
		when: "Run initialization once at the beginning of a game.",
		replace: "Give the initialization flag a unique key and put the starting grant inside the guarded block.",
		mistake: "Store a persistent marker after successful setup.",
		test: "Start a game and reload the initial save. Confirm the setup runs once.",
		focus: "Safe startup bootstrapping",
		status: "Common Recipe",
		copy: "Run your setup exactly once when the game actually starts instead of assuming a file load means gameplay state is ready. This is useful for seeding dummy buildings, scanning majors, caching map state, or granting the initial version of a civ mechanic.",
		deliverables: [
			"A one-time save key that survives reloads.",
			"Wait until gameplay starts before running the initial setup.",
			"A starter payload block for city markers, notifications, or cached values.",
		],
		example: {
			title: "Setup on the first turn",
			summary: "Check the save key first, wait for turn zero, then perform the setup and mark it done immediately.",
			files: [
				snippetFile(
					"Lua/Gameplay/FirstTurnInit.lua",
					"lua",
					`local ModData = Modding.OpenSaveData()
local KEY = "CMC_FIRST_TURN_INIT_DONE"
local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_NEW_CITY_BONUS

local function runInitialSetup()
	for iPlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
		local pPlayer = Players[iPlayer]
		local pCapital = pPlayer and pPlayer:IsAlive() and pPlayer:GetCapitalCity()
		if pCapital then
			pCapital:SetNumRealBuilding(iDummy, 1)
		end
	end
	ModData.SetValue(KEY, 1)
end

GameEvents.PlayerDoTurn.Add(function(iPlayer)
	if iPlayer ~= Game.GetActivePlayer() or Game.GetGameTurn() > 0 then
		return
	end
	if ModData.GetValue(KEY) then
		return
	end
	runInitialSetup()
end)`,
					"One-time bootstrap that waits until the first real turn, seeds the starting state, and never runs again after the save key is set.",
				),
			],
		},
		touchpoints: [
			{ label: "SaveData Cooldown / Once Per City / Once Per Player", href: "/pattern-library", note: "Good companion when the one-time init grows into multiple scoped save keys." },
			linkToLua("GameEvents.PlayerDoTurn", "game-event-playerdoturn-72", "gameEvents", "Safe recurring hook for checking whether the live game state is ready."),
			linkToLua("Game.GetGameTurn", "game-getgameturn-80", "methods", "Simple way to gate the setup to the first playable turn."),
			linkToSchema("Buildings", "Use this when the first turn adds a hidden building to a city.", "rows"),
		],
	},
	{
		title: "Yield Reward With Scaled Era Output",
		category: "rewards-feedback",
		when: "Scale a reward with the receiving player’s era.",
		replace: "Choose the base reward and how much it grows per era. Set the resource you want to grant.",
		mistake: "Use the recipient’s era and check the starting multiplier.",
		test: "Compare one trigger in two eras and verify the calculated amounts.",
		focus: "Rewards based on player progress",
		status: "Common Recipe",
		copy: "Grant a yield with a formula that respects era, game speed, or empire size so the reward stays relevant beyond the Ancient Era. This is a practical pattern for decisions, events, unique powers, and quests.",
		deliverables: [
			"A reward helper that scales by current era and optional city count.",
			"Adjust the reward for game speed.",
			"Return the exact amount to display in the reward notification.",
		],
		example: {
			title: "Gold reward by era",
			summary: "Calculate the multiplier first, then grant the final yield in one place so the event hook stays readable.",
			files: [
				snippetFile(
					"Lua/Gameplay/ScaledYieldReward.lua",
					"lua",
					`local function getCityCount(pPlayer)
	local count = 0
	for _ in pPlayer:Cities() do
		count = count + 1
	end
	return count
end

local function grantScaledGold(pPlayer, baseAmount)
	local pTeam = pPlayer and Teams[pPlayer:GetTeam()]
	local era = pTeam and pTeam:GetCurrentEra() or 0
	local cityCount = pPlayer and getCityCount(pPlayer) or 1
	local speedRow = GameInfo.GameSpeeds[Game.GetGameSpeedType()]
	local speedScale = speedRow and (speedRow.TrainPercent / 100) or 1
	local total = math.floor((baseAmount + era * 15 + cityCount * 5) * speedScale)
	pPlayer:ChangeGold(total)
	return total
end

GameEvents.PlayerDoTurn.Add(function(iPlayer)
	local pPlayer = Players[iPlayer]
	if not pPlayer or not pPlayer:IsAlive() or pPlayer:IsMinorCiv() then
		return
	end
	local reward = grantScaledGold(pPlayer, 20)
	print("[CMC] Scaled gold reward granted:", iPlayer, reward)
end)`,
					"Scale rewards by era and empire size in decisions, events, or turn updates.",
				),
			],
		},
		touchpoints: [
			linkToSchema("GameSpeeds", "Use the game speed multipliers if a fixed reward feels too small on Marathon or too large on Quick.", "rows"),
			linkToSchema("Eras", "Check the order of the eras before scaling a reward by the current era.", "rows"),
			{ label: "Decision / Event Reward", href: "/pattern-library", note: "Use this recipe when the scaled yield is only one part of a larger reward bundle." },
		],
	},
	{
		title: "Great Person Spawn + Placement Fallback",
		category: "units-promotions",
		when: "Find a safe fallback when a Great Person cannot appear at the capital.",
		replace: "Choose a Great Person type and origin city. Decide how to handle an occupied spawn plot.",
		mistake: "Handle the case where there is no capital or no valid destination.",
		test: "Block the first candidate and confirm the helper selects a legal alternative.",
		focus: "Safe GP creation",
		status: "Common Recipe",
		copy: "Spawn a Great Person near the intended city, but keep a fallback path when the target plot is blocked. This avoids losing the reward just because the capital tile is full or the preferred plot is invalid.",
		deliverables: [
			"A preferred spawn attempt around the target city.",
			"A fallback path that walks nearby plots until it finds a safe tile.",
			"A clear return value so later reward code knows where the unit actually landed.",
		],
		example: {
			title: "Spawn a Great Person near the capital",
			summary: "Try the capital first, then search outward until you find a plot the unit can legally enter.",
			files: [
				snippetFile(
					"Lua/Gameplay/SpawnGreatPersonFallback.lua",
					"lua",
					`local iGreatArtist = GameInfoTypes.UNIT_ARTIST

local function findFallbackPlot(pPlayer, pCity)
	if not pPlayer or not pCity then
		return nil
	end
	local pOrigin = Map.GetPlot(pCity:GetX(), pCity:GetY())
	for radius = 0, 3 do
		for dx = -radius, radius do
			for dy = -radius, radius do
				local pPlot = Map.PlotXYWithRangeCheck(pOrigin:GetX(), pOrigin:GetY(), dx, dy, radius)
				if pPlot and not pPlot:IsMountain() and not pPlot:IsWater() then
					return pPlot
				end
			end
		end
	end
	return pOrigin
end

local function spawnGreatPerson(pPlayer)
	local pCapital = pPlayer and pPlayer:GetCapitalCity()
	local pTargetPlot = findFallbackPlot(pPlayer, pCapital)
	if not pCapital or not pTargetPlot then
		return nil, nil
	end
	local pUnit = pPlayer:InitUnit(iGreatArtist, pTargetPlot:GetX(), pTargetPlot:GetY())
	return pUnit, pTargetPlot
end`,
					"Minimal spawn helper that prefers the capital area but still returns a legal fallback tile when the ideal spot is occupied.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Units", "Use the unit row to confirm the Great Person type you are spawning and any special domain constraints.", "rows"),
			linkToLua("Player:GetCapitalCity", "player-getcapitalcity-141", "methods", "Most common anchor for a Great Person reward when no other city is specified."),
			{ label: "Nearest Valid Plot Finder", href: "/pattern-library", note: "Use the plot search recipe for stricter fallback rules." },
		],
	},
	{
		title: "Free Promotion From Building / Policy / Trait",
		category: "units-promotions",
		when: "Grant a training promotion from a building, policy or trait.",
		replace: "Set the grant condition and promotion. Restrict it to the unit classes that should receive it.",
		mistake: "Combine the sources before modifying the trained unit.",
		test: "Train with no qualifying source, one source and overlapping sources.",
		focus: "Promotions with requirements",
		status: "Common Recipe",
		copy: "Grant a promotion from the condition that actually matters: a city building, an adopted policy, or a civ trait. This keeps the unit logic readable when the database alone cannot express the whole rule cleanly.",
		deliverables: [
			"A helper that checks the promotion source once.",
			"Check buildings, policies, and traits together when a city trains a unit.",
			"A promotion grant path that modders can expand without scattering the same checks across multiple files.",
		],
		example: {
			title: "Promotion from multiple sources",
			summary: "Resolve the source conditions first, then grant the promotion once when a city finishes training the unit.",
			files: [
				snippetFile(
					"Lua/Gameplay/PromotionFromSources.lua",
					"lua",
					`local iPromotion = GameInfoTypes.PROMOTION_DRILL_1
local iSourceBuilding = GameInfoTypes.BUILDING_BARRACKS
local iSourcePolicy = GameInfoTypes.POLICY_HONOR
local iTraitType = "TRAIT_CMC_MARITIME_COMPACT"

local function playerHasTrait(pPlayer)
	local leader = GameInfo.Leaders[pPlayer:GetLeaderType()]
	return leader and GameInfo.Leader_Traits{LeaderType = leader.Type, TraitType = iTraitType}() ~= nil
end

local function shouldGrantPromotion(pPlayer, pCity)
	return (pCity and pCity:GetNumBuilding(iSourceBuilding) > 0)
		or (pPlayer and pPlayer:HasPolicy(iSourcePolicy))
		or (pPlayer and playerHasTrait(pPlayer))
end

GameEvents.CityTrained.Add(function(iPlayer, iCity, iUnit)
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	local pUnit = pPlayer and pPlayer:GetUnitByID(iUnit)
	if not pUnit or not shouldGrantPromotion(pPlayer, pCity) then
		return
	end
	pUnit:SetHasPromotion(iPromotion, true)
end)`,
					"Single training helper that can answer ‘why does this unit get the promotion?’ without duplicating three different checks everywhere.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityTrained", "game-event-citytrained-33", "gameEvents", "Natural hook when the promotion should appear on units as soon as the city finishes them."),
			linkToSchema("UnitPromotions", "Promotion row the helper ultimately grants.", "rows"),
			linkToSchema("Buildings", "Building source when the promotion comes from a city structure.", "rows"),
			linkToSchema("Policies", "Policy source when the bonus turns on empirewide after adoption.", "rows"),
			linkToSchema("Leader_Traits", "Trait source when the bonus belongs to a civilization package rather than a building or policy.", "rows"),
			{
				label: "Promotion Grant / Strip Logic",
				href: "/pattern-library",
				note: "Use the stateful companion when the promotion should be refreshed, removed, or rechecked later instead of granted once at creation time.",
			},
			{
				label: "Trait Helper / IsTraitActive",
				href: "/pattern-library",
				note: "Use the shared trait helper to check the civilization’s trait.",
			},
		],
	},
	{
		title: "On City Growth Trigger",
		category: "city-event-hooks",
		when: "Respond to population growth or a particular threshold.",
		replace: "Choose the city growth threshold or handle every increase. Replace the notification with your effect.",
		mistake: "Check the direction of the population change before awarding a bonus.",
		test: "Grow through the threshold and then lose population. Check which change triggers the reward.",
		variants: ["Any growth", "Milestone only"],
		focus: "Population milestone reactions",
		status: "Common Recipe",
		copy: "React at the exact moment a city’s population changes instead of scanning every city every turn. This is the cleanest starting point for growth rewards, threshold checks, and updates to individual cities.",
		deliverables: [
			"A “SetPopulation” listener that compares old and new values directly.",
			"Find the city whose population changed using its plot.",
			"A clean place to attach rewards, notifications, or dummy building sync when the threshold is crossed.",
		],
		example: {
			title: "Growth hook variants",
			summary: "Use the same population hook for two cases. One rewards any growth and the other rewards specific milestones.",
			files: [
				snippetFile(
					"Lua/Gameplay/AnyGrowthTrigger.lua",
					"lua",
					`GameEvents.SetPopulation.Add(function(iX, iY, iOldValue, iNewValue)
	if iNewValue <= iOldValue then
		return
	end
	local pPlot = Map.GetPlot(iX, iY)
	local pCity = pPlot and pPlot:GetPlotCity()
	if not pCity then
		return
	end
	local iPlayer = pCity:GetOwner()
	local pPlayer = Players[iPlayer]
	if not pPlayer then
		return
	end
	pPlayer:ChangeGold(5)
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " grew to population " .. iNewValue .. ".", "City Growth Trigger", iX, iY)
end)`,
					"Use this version to grant a small reward or effect each time the city grows.",
				),
				snippetFile(
					"Lua/Gameplay/GrowthMilestoneTrigger.lua",
					"lua",
					`GameEvents.SetPopulation.Add(function(iX, iY, iOldValue, iNewValue)
	if iNewValue <= iOldValue or iNewValue % 5 ~= 0 then
		return
	end
	local pPlot = Map.GetPlot(iX, iY)
	local pCity = pPlot and pPlot:GetPlotCity()
	if not pCity then
		return
	end
	local pPlayer = Players[pCity:GetOwner()]
	if not pPlayer then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " reached population " .. iNewValue .. ".", "City Growth Trigger", iX, iY)
end)`,
					"Use this version to reward a milestone, such as every fifth citizen or a specific population.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.SetPopulation", "game-event-setpopulation-78", "game-events", "React when the population of a city changes."),
			{ label: "Dynamic Dummy Building Updater", href: "/pattern-library", note: "Good companion when city growth should change a hidden building count rather than only print or notify." },
			linkToSchema("Buildings", "Common payload target when a growth threshold should turn on a dummy building or a real city reward.", "rows"),
			linkToPage("Yield Burst Helper", "/pattern-library", "Use this if each new citizen grants an immediate reward."),
		],
	},
	{
		title: "City Constructed / Project Created Trigger",
		category: "city-event-hooks",
		when: "Distinguish a finished building from a completed project.",
		replace: "Choose a building or project ID and replace the example completion reward.",
		mistake: "Compare the supplied type with the correct table for the callback.",
		test: "Complete a building and a project. Log the type and owner for each.",
		variants: ["Building completed", "Project completed"],
		focus: "City events after purchases and project completion",
		status: "Common Recipe",
		copy: "Use the city completion hooks that fire after a building or project actually lands. These are better teaching examples than generic lifecycle summaries because they show the city ID, the completed payload, and the easiest follow-up work in one place.",
		deliverables: [
			"Run “CityConstructed” logic when a building is finished.",
			"A “CityCreated” scaffold for project completion reactions using the city ID from the hook.",
			"Find the city with “GetCityByID” in both handlers.",
		],
		example: {
			title: "Completion hook variants",
			summary: "Use the same city lookup for both examples. Handle completed buildings and completed projects separately.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityConstructedTrigger.lua",
					"lua",
					`local iGuildhall = GameInfoTypes.BUILDING_CMC_GUILDHALL

GameEvents.CityConstructed.Add(function(iPlayer, iCity, eBuilding, bGold, bFaithOrCulture)
	if eBuilding ~= iGuildhall then
		return
	end
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	if not pCity then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " completed the Guildhall.", "City Constructed", pCity:GetX(), pCity:GetY())
end)`,
					"Grant the reward when the city finishes a building.",
				),
				snippetFile(
					"Lua/Gameplay/CityCreatedTrigger.lua",
					"lua",
					`local iApollo = GameInfoTypes.PROJECT_APOLLO_PROGRAM

GameEvents.CityCreated.Add(function(iPlayer, iCity, eProject, bGold, bFaithOrCulture)
	if eProject ~= iApollo then
		return
	end
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	if not pCity then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " completed Apollo Program.", "Project Created", pCity:GetX(), pCity:GetY())
end)`,
					"Use this example when the reward depends on a completed project.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.CityConstructed", "game-event-cityconstructed-28", "game-events", "Run an effect when a city completes a building."),
			linkToLua("GameEvents.CityCreated", "game-event-citycreated-30", "game-events", "Identify the city and player that completed a project."),
			linkToLua("Player:GetCityByID", "player-getcitybyid-146", "methods", "The safest way to resolve the city from the hook payload before applying the follow-up effect."),
			linkToSchema("Buildings", "Check this when a specific building triggers the effect.", "rows"),
			linkToSchema("Projects", "Useful when the completion logic keys off a world or team project instead of a building row.", "rows"),
		],
	},
	{
		title: "War / Peace Transition Hooks",
		category: "rewards-feedback",
		when: "Apply a state when war starts and clean it up when peace returns.",
		replace: "Check both teams, then apply your own effect at the start or end of a war.",
		mistake: "Check both parties before changing player state.",
		test: "Declare war, make peace and verify the state is removed.",
		focus: "Diplomatic state changes",
		status: "Common Recipe",
		copy: "React when teams enter or leave war without polling diplomacy state every turn. This is a good starter pattern for temporary dummy markers, effects that last for the war, or notifications that only care about the transition itself.",
		deliverables: [
			"A paired “DeclareWar” and “MakePeace” scaffold.",
			"Find the major civilizations on each team so they can receive the effect.",
			"A simple state flip example for when the mechanic should turn on at war and turn off at peace.",
		],
		example: {
			title: "War start and Peace end variants",
			summary: "Separate the effects that begin with war from the cleanup that runs when peace returns.",
			files: [
				snippetFile(
					"Lua/Gameplay/DeclareWarHook.lua",
					"lua",
					`local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_WAR_STATE

local function getMajorPlayerForTeam(eTeam)
	for iPlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
		local pPlayer = Players[iPlayer]
		if pPlayer and pPlayer:IsAlive() and pPlayer:GetTeam() == eTeam then
			return pPlayer
		end
	end
	return nil
end

local function setCapitalMarker(pPlayer, amount)
	local pCapital = pPlayer and pPlayer:GetCapitalCity()
	if pCapital then
		pCapital:SetNumRealBuilding(iDummy, amount)
	end
end

GameEvents.DeclareWar.Add(function(eFromTeam, eToTeam)
	setCapitalMarker(getMajorPlayerForTeam(eFromTeam), 1)
	setCapitalMarker(getMajorPlayerForTeam(eToTeam), 1)
end)`,
					"Activate a hidden marker or send a notification when the teams go to war.",
				),
				snippetFile(
					"Lua/Gameplay/MakePeaceHook.lua",
					"lua",
					`local iDummy = GameInfoTypes.BUILDING_CMC_DUMMY_WAR_STATE

local function getMajorPlayerForTeam(eTeam)
	for iPlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
		local pPlayer = Players[iPlayer]
		if pPlayer and pPlayer:IsAlive() and pPlayer:GetTeam() == eTeam then
			return pPlayer
		end
	end
	return nil
end

local function setCapitalMarker(pPlayer, amount)
	local pCapital = pPlayer and pPlayer:GetCapitalCity()
	if pCapital then
		pCapital:SetNumRealBuilding(iDummy, amount)
	end
end

GameEvents.MakePeace.Add(function(eFromTeam, eToTeam)
	setCapitalMarker(getMajorPlayerForTeam(eFromTeam), 0)
	setCapitalMarker(getMajorPlayerForTeam(eToTeam), 0)
end)`,
					"Remove wartime effects when the teams make peace.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.DeclareWar", "game-event-declarewar-34", "game-events", "Start an effect when two teams go to war."),
			linkToLua("GameEvents.MakePeace", "game-event-makepeace-50", "game-events", "End a wartime effect when two teams make peace."),
			linkToSchema("Buildings", "Common carrier when war or peace state should flip a hidden city proxy.", "rows"),
			{ label: "Player / Team Lookup Safety", href: "/pattern-library", note: "Useful companion when the team event needs a safer player resolver before applying the effect." },
		],
	},
	{
		title: "City Bought Plot Trigger",
		category: "map-targeting",
		when: "Handle a new border tile or grant a purchase reward.",
		replace: "Choose the tile change or owner reward. Check the acquisition flags for your intended purchase type.",
		mistake: "Check the purchase flags before using the supplied plot coordinates.",
		test: "Compare natural border growth with buying a tile using gold.",
		variants: ["Change the tile", "Reward the player"],
		focus: "Border expansion reactions",
		status: "Common Recipe",
		copy: "React when a city buys a tile instead of trying to infer border expansion from later map state. This is a practical place for one-time rewards, improvement placement, or plot purchase rules unique to a civilization.",
		deliverables: [
			"A “CityBoughtPlot” scaffold with city resolution and defensive handling of the returned plot coordinates.",
			"A city lookup using “GetCityByID” so the purchase stays tied to the correct owner city.",
			"A split between safe reward logic for any purchase and direct tile mutation only when the coordinates are trustworthy.",
		],
		example: {
			title: "Options for purchased plots",
			summary:
				"One example changes plots acquired without gold, where the coordinates are more reliable. The other rewards the city for every purchase and leaves the terrain unchanged.",
			files: [
				snippetFile(
					"Lua/Gameplay/CityBoughtPlotTrigger.lua",
					"lua",
					`local iLandmark = GameInfoTypes.IMPROVEMENT_LANDMARK

GameEvents.CityBoughtPlot.Add(function(iPlayer, iCity, iPlotX, iPlotY, bGold, bFaithOrCulture)
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	if bGold or not pPlayer or not pCity then
		return
	end
	local pPlot = Map.GetPlot(iPlotX, iPlotY)
	if not pPlot or pPlot:IsWater() or pPlot:GetImprovementType() ~= -1 then
		return
	end
	pPlot:SetImprovementType(iLandmark)
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " improved its newly purchased tile.", "City Bought Plot", iPlotX, iPlotY)
end)`,
					"Change the tile only if the city acquired it without gold. This reduces the risk of changing the city tile by mistake.",
				),
				snippetFile(
					"Lua/Gameplay/CityBoughtPlotReward.lua",
					"lua",
					`GameEvents.CityBoughtPlot.Add(function(iPlayer, iCity, iPlotX, iPlotY, bGold, bFaithOrCulture)
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	if not pPlayer or not pCity then
		return
	end
	pPlayer:ChangeGold(15)
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " earned a border-expansion reward.", "City Bought Plot", pCity:GetX(), pCity:GetY())
end)`,
					"Reward the city without changing the tile. This also works for plots bought with gold.",
				),
			],
		},
		touchpoints: [
			linkToLua(
				"GameEvents.CityBoughtPlot",
				"game-event-cityboughtplot-17",
				"gameEvents",
				"Best hook when the effect should happen exactly on a tile purchase, but be careful with the returned plot coordinates on gold buys.",
			),
			linkToLua("Player:GetCityByID", "player-getcitybyid-146", "methods", "Resolve the owner city from the hook before attaching the reward or marker."),
			linkToLua("Plot:SetImprovementType", "plot-setimprovementtype-172", "methods", "Useful when a trusted purchased tile should immediately gain a scripted improvement or marker."),
			linkToSchema("Improvements", "Check which improvement to place on the purchased tile.", "rows"),
			linkToPage(
				"Yield Burst Helper",
				"/pattern-library?pattern=yield-burst-helper",
				"Use this to reward the player directly when a city acquires a plot.",
			),
			linkToPage("Map Viewer", "/map-viewer", "Check the terrain or inspect the tile the city acquired."),
		],
	},
	{
		title: "Religion Founded / Conversion Hooks",
		category: "city-event-hooks",
		when: "Respond to founding a religion or to a city changing majority.",
		replace: "Use the founding player or converted city as appropriate. Match the religion ID before applying your reward.",
		mistake: "A conversion can happen repeatedly. Keep founding rewards separate.",
		test: "Found a religion, then convert a second city. Log both callbacks.",
		variants: ["Religion founded", "City converted"],
		focus: "Effects triggered by religion",
		status: "Common Recipe",
		copy: "Use religion events to respond when a religion is founded or a city changes its majority religion. This avoids checking every city each turn.",
		deliverables: [
			"Use “ReligionFounded” to reward the founder or record who founded the religion.",
			"Use “CityConvertsReligion” to detect changes to the majority religion.",
			"Check the city’s current religion with “GetReligiousMajority” before applying the effect.",
		],
		example: {
			title: "Religion hook variants",
			summary: "A religion is founded once, but a city can convert many times. Use a separate hook for each event.",
			files: [
				snippetFile(
					"Lua/Gameplay/ReligionFoundedHook.lua",
					"lua",
					`GameEvents.ReligionFounded.Add(function(iPlayer, iCity, eReligion, eBelief1, eBelief2, eBelief3, eBelief4, eBelief5)
	local pPlayer = Players[iPlayer]
	local pCity = pPlayer and pPlayer:GetCityByID(iCity)
	if not pPlayer or not pCity then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " founded a religion.", "Religion Founded", pCity:GetX(), pCity:GetY())
end)`,
					"Use this for rewards tied to founding a religion or to its holy city.",
				),
				snippetFile(
					"Lua/Gameplay/CityConvertsReligionHook.lua",
					"lua",
					`GameEvents.CityConvertsReligion.Add(function(iPlayer, eReligion, iPlotX, iPlotY)
	local pPlayer = Players[iPlayer]
	local pPlot = Map.GetPlot(iPlotX, iPlotY)
	local pCity = pPlot and pPlot:GetPlotCity()
	if not pPlayer or not pCity or pCity:GetReligiousMajority() ~= eReligion then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pCity:GetName() .. " converted to a new majority religion.", "City Converts Religion", iPlotX, iPlotY)
end)`,
					"Run the effect again whenever the city’s majority religion changes.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.ReligionFounded", "game-event-religionfounded-76", "gameEvents", "Use this to reward the founder when a religion is established."),
			linkToLua("GameEvents.CityConvertsReligion", "game-event-cityconvertsreligion-29", "gameEvents", "Respond when the majority religion changes in a city."),
			linkToLua("Player:GetCityByID", "player-getcitybyid-146", "methods", "Useful for the founding variant where the hook payload gives a city ID instead of direct city coordinates."),
			linkToLua("City:GetReligiousMajority", "city-getreligiousmajority-233", "methods", "Validate the city’s current majority religion before firing the city payload."),
			linkToSchema("Religions", "Reference row family for the religion IDs moving through the hook payload.", "rows"),
			linkToPage("Religion Support", "/religion-support", "Look up religion names, text keys, and support packs."),
			linkToPage(
				"Religion / Belief Condition Check",
				"/pattern-library?pattern=religion-belief-condition-check",
				"Check beliefs or the majority religion before rewarding a city.",
			),
		],
	},
	{
		title: "Minor Friends / Allies Change Trigger",
		category: "rewards-feedback",
		when: "React when a city state changes its relationship with a major player.",
		replace: "Choose the relationship threshold and update the effect when the relationship is gained or lost.",
		mistake: "Check whether the relationship was gained or lost.",
		test: "Cross the friendship and alliance thresholds in both directions.",
		variants: ["Friendship changed", "Alliance changed"],
		focus: "City-state relationship swings",
		status: "Common Recipe",
		copy: "React when a player becomes friends with or allies a city-state, or loses that status, without recomputing influence thresholds by hand. This is a practical hook for one-time influence rewards, notifications, or scripted CS support bonuses.",
		deliverables: [
			"A paired “MinorFriendsChanged” and “MinorAlliesChanged” scaffold.",
			"Distinguish gaining a status from losing it.",
			"A city-state/player resolve pattern that can attach rewards to the player who crossed the threshold.",
		],
		example: {
			title: "Friend and ally threshold variants",
			summary: "Handle friendship and alliance changes separately so each can grant a different reward.",
			files: [
				snippetFile(
					"Lua/Gameplay/MinorFriendsChangedHook.lua",
					"lua",
					`GameEvents.MinorFriendsChanged.Add(function(iMinor, iPlayer, bGainedLost, iOldValue, iNewValue)
	local pPlayer = Players[iPlayer]
	local pMinor = Players[iMinor]
	if not pPlayer or not pMinor or not bGainedLost then
		return
	end
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "You became friends with " .. pMinor:GetName() .. ".", "Minor Friends Changed", -1, -1)
end)`,
					"Grant a smaller reward when a player becomes a friend of a city-state.",
				),
				snippetFile(
					"Lua/Gameplay/MinorAlliesChangedHook.lua",
					"lua",
					`GameEvents.MinorAlliesChanged.Add(function(iMinor, iPlayer, bGainedLost, iOldValue, iNewValue)
	local pPlayer = Players[iPlayer]
	local pMinor = Players[iMinor]
	if not pPlayer or not pMinor then
		return
	end
	if bGainedLost then
		pPlayer:ChangeGold(40)
		pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, "You are now allied with " .. pMinor:GetName() .. ".", "Minor Allies Changed", -1, -1)
	end
end)`,
					"Give a larger or different reward when a player becomes an ally.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.MinorFriendsChanged", "game-event-minorfriendschanged-53", "gameEvents", "Trigger a one-time reward or message when friendship status changes."),
			linkToLua("GameEvents.MinorAlliesChanged", "game-event-minorallieschanged-52", "gameEvents", "Handle a change in alliance status."),
			linkToSchema("MinorCivilizations", "Reference city-state rows when the reward logic should filter or classify the minor civ involved.", "rows"),
			linkToPage(
				"Notification Utility Wrapper",
				"/pattern-library?pattern=notification-utility-wrapper",
				"Decide which city-state messages to show locally and which to send to all players.",
			),
			linkToPage(
				"Yield Reward With Scaled Era Output",
				"/pattern-library?pattern=yield-reward-with-scaled-era-output",
				"Pair it with this when friendship or alliance should pay out a scaled yield instead of a flat reward.",
			),
		],
	},
	{
		title: "Unit Promoted Trigger",
		category: "units-promotions",
		when: "Grant a reward or remember a unit’s promotion history.",
		replace: "Set the promotion that triggers the check and the reward or tracking key.",
		mistake: "Filter the promotion before granting another effect.",
		test: "Promote a unit and compare the result with a different promotion.",
		variants: ["Promotion reward", "Track promotion"],
		focus: "Effects when a unit earns a promotion",
		status: "Common Recipe",
		copy: "React when a unit earns a promotion instead of trying to infer promotion state from later combat or movement hooks. This is a good starter pattern for follow-up rewards, chained promotions, or updates to saved unit data that only matter after the promotion lands.",
		deliverables: [
			"A “UnitPromoted” scaffold that resolves the promoted unit safely.",
			"A branch keyed off the exact promotion that was chosen.",
			"A follow-up effect that modifies the same unit after the promotion applies.",
		],
		example: {
			title: "Promotion trigger variants",
			summary: "Use one version for chained promotion rewards, then a second when the important reaction is saved state or a notification rather than another promotion.",
			files: [
				snippetFile(
					"Lua/Gameplay/UnitPromotedTrigger.lua",
					"lua",
					`local iTrackedPromotion = GameInfoTypes.PROMOTION_DRILL_1
local iBonusPromotion = GameInfoTypes.PROMOTION_MORALE

GameEvents.UnitPromoted.Add(function(iPlayer, iUnit, ePromotion)
	if ePromotion ~= iTrackedPromotion then
		return
	end
	local pPlayer = Players[iPlayer]
	local pUnit = pPlayer and pPlayer:GetUnitByID(iUnit)
	if not pUnit then
		return
	end
	pUnit:SetHasPromotion(iBonusPromotion, true)
	pPlayer:AddNotification(NotificationTypes.NOTIFICATION_GENERIC, pUnit:GetName() .. " earned a follow-up bonus.", "Unit Promoted", pUnit:GetX(), pUnit:GetY())
end)`,
					"Wait until the promotion takes effect before awarding an extra bonus to the same unit.",
				),
				snippetFile(
					"Lua/Gameplay/UnitPromotedTracker.lua",
					"lua",
					"local promotedUnits = promotedUnits or {}\n\nGameEvents.UnitPromoted.Add(function(iPlayer, iUnit, ePromotion)\n\tpromotedUnits[string.format('%d:%d', iPlayer, iUnit)] = {\n\t\tpromotion = ePromotion,\n\t\tturn = Game.GetGameTurn(),\n\t}\nend)",
					"Tracking variant. Use this when the promotion event should mark runtime state for later logic instead of always granting another immediate bonus.",
				),
			],
		},
		touchpoints: [
			linkToLua("GameEvents.UnitPromoted", "game-event-unitpromoted-87", "game-events", "React when a unit gains a promotion."),
			linkToLua("Unit:SetHasPromotion", "unit-sethaspromotion-349", "methods", "Common follow-up method when the promoted unit should immediately gain a chained bonus promotion."),
			linkToSchema("UnitPromotions", "Reference the exact promotion rows used by the trigger and the follow-up effect.", "rows"),
			linkToPage(
				"Unit Tracking Table",
				"/pattern-library?pattern=unit-tracking-table",
				"Useful companion when the promotion event should mark runtime state for later mechanics instead of only granting an immediate bonus.",
			),
			{ label: "Promotion Grant / Strip Logic", href: "/pattern-library", note: "Use this if the effect depends on conditions after promotion." },
		],
	},
	{
		title: "Nearest Valid Plot Finder",
		category: "map-targeting",
		when: "Find the nearest plot matching a reusable rule.",
		replace: "Pass your own origin plot and eligibility test. Pick a maximum search radius.",
		mistake: "Limit the search and handle a missing result.",
		test: "Reject the nearest tile and verify the next candidate. Repeat with every tile blocked.",
		focus: "Placement resolution",
		status: "Common Recipe",
		copy: "Find the closest legal plot for a unit, improvement, or effect without sprinkling raw plot checks everywhere. This is the missing glue between ‘I know the origin city’ and ‘I have a safe target tile.’",
		deliverables: ["A reusable helper that finds the nearest valid plot.", "A filter predicate where the mod decides what ‘valid’ means.", "A result pattern that returns the best plot or “nil” cleanly."],
		example: {
			title: "Nearest land tile outside the mountains",
			summary: "Pass an origin plot and a predicate into one helper so the search rules stay reusable.",
			files: [
				snippetFile(
					"Lua/Utilities/NearestValidPlot.lua",
					"lua",
					`local function nearestValidPlot(pOrigin, maxRadius, predicate)
	if not pOrigin then
		return nil
	end
	for radius = 0, maxRadius do
		for dx = -radius, radius do
			for dy = -radius, radius do
				local pPlot = Map.PlotXYWithRangeCheck(pOrigin:GetX(), pOrigin:GetY(), dx, dy, radius)
				if pPlot and (not predicate or predicate(pPlot)) then
					return pPlot
				end
			end
		end
	end
	return nil
end

local function isSafeLandPlot(pPlot)
	return pPlot and not pPlot:IsWater() and not pPlot:IsMountain() and not pPlot:IsCity()
end`,
					"Reusable search helper plus one concrete filter predicate for a very common placement rule.",
				),
			],
		},
		touchpoints: [
			{ label: "Plot Search Pattern", href: "/pattern-library", note: "Read this first if the placement rule is still a custom one-off loop rather than a reusable helper." },
			{ label: "Distance + Closest Resolver", href: "/pattern-library", note: "Pair it with this when the search also needs distance comparison or tie-breaking logic." },
			{ label: "Map Viewer", href: "/map-viewer", note: "Use the viewer to check which plots your rules accept or reject." },
		],
	},
	{
		title: "Table Saver / Loader for SaveData",
		category: "state-safety",
		when: "Persist a group of values in a single save record.",
		replace: "Give each saved table its own key. Store stable IDs and simple values that can be reconstructed on load.",
		mistake: "Use a distinct key and check which value types the serializer accepts.",
		test: "Save, reload and compare the restored values including false and zero.",
		focus: "Structured persistence",
		status: "Common Recipe",
		copy: "Save and restore Lua tables to track lists, thresholds, or collections for each player without managing a separate save key for every value.",
		deliverables: [
			"A serializer for a small numeric table shape.",
			"A loader that rebuilds the table from one SaveData value.",
			"A naming pattern that keeps the save key easy to inspect and migrate later.",
		],
		example: {
			title: "SaveData table wrapper",
			summary: "Serialize the table into one string, store it under one key, then rebuild it when the gameplay file loads again.",
			files: [
				snippetFile(
					"Lua/Utilities/TableSaveUtils.lua",
					"lua",
					`local ModData = Modding.OpenSaveData()

local function saveNumberTable(key, values)
	local chunks = {}
	for index, value in ipairs(values) do
		chunks[#chunks + 1] = string.format("%d:%d", index, value)
	end
	ModData.SetValue(key, table.concat(chunks, ";"))
end

local function loadNumberTable(key)
	local raw = ModData.GetValue(key)
	local values = {}
	if not raw or raw == "" then
		return values
	end
	for pair in string.gmatch(raw, "[^;]+") do
		local index, value = string.match(pair, "^(%d+):(%-?%d+)$")
		if index and value then
			values[tonumber(index)] = tonumber(value)
		end
	end
	return values
end

return {
	saveNumberTable = saveNumberTable,
	loadNumberTable = loadNumberTable,
}`,
					"Minimal serializer/loader pair for the common case where modders need a small ordered numeric table to survive reloads.",
				),
			],
		},
		touchpoints: [
			{ label: "SaveData Cooldown / Once Per City / Once Per Player", href: "/pattern-library", note: "Start there when a single key is enough and the data never needs table structure." },
			{ label: "Once per Trigger Guard", href: "/pattern-library", note: "Use this when the same helper stores a table and tracks triggers." },
			{ label: "On City Growth Trigger", href: "/pattern-library", note: "Track several values for each city as its population grows." },
		],
	},
	{
		title: "UI Addin vs UI Override Decision Guide",
		category: "setup-debug",
		when: "Decide whether to add an independent UI panel or replace a game file.",
		replace: "Replace the sample GUID and file paths. Use only the registration method for your chosen interface approach.",
		mistake: "Use one manifest approach for the feature and keep the actual game filenames for an override.",
		test: "Open the target screen and verify that the chosen script loads once.",
		variants: ["UI addin", "UI override"],
		focus: "UI packaging choices",
		status: "Common Recipe",
		copy: "Decide whether the feature should plug into an existing Firaxis screen or fully replace one. Many UI bugs come from choosing the wrong packaging model before the “.modinfo” or VFS wiring is even written.",
		deliverables: [
			"A short decision checklist for addins versus overrides.",
			"One “.modinfo” example using an “InGameUIAddin” entry point.",
			"One override example using VFS import and the original Firaxis filename path.",
		],
		example: {
			title: "Addin or override?",
			summary: "Use the checklist first, then compare the manifest shape of an addin with the manifest shape of a full override.",
			files: [
				snippetFile(
					"Docs/UIAddinVsOverride.txt",
					"text",
					`1. Use an addin when your feature can sit beside Firaxis UI without owning the whole screen.
2. Use an override when you must replace the actual Firaxis file and keep the original filename.
3. If another mod should be able to coexist with yours, prefer an addin first.
4. If the feature only needs one panel, icon, or hook, it probably is not an override.
5. If you need the original context to load your file automatically, you probably are in override territory.`,
					"Decision guide for the packaging choice that causes a lot of avoidable UI debugging later.",
				),
				snippetFile(
					".modinfo",
					"xml",
					`<Mod id="55555555-5555-5555-5555-555555555555" version="1">
	<Files>
		<File import="1">Lua/UI/GenericCityInfoAddin.lua</File>
	</Files>
	<EntryPoints>
		<EntryPoint type="InGameUIAddin" file="Lua/UI/GenericCityInfoAddin.lua">
			<Name>CMC City Info Addin</Name>
			<Description>Adds one extra city-info widget without replacing the whole screen.</Description>
		</EntryPoint>
	</EntryPoints>
</Mod>`,
					"Import one file and declare an entry point for the addin. The original Firaxis screen stays in place.",
				),
				snippetFile(
					".modinfo",
					"xml",
					`<Mod id="66666666-6666-6666-6666-666666666666" version="1">
	<Files>
		<File import="1">Lua/Overrides/CultureOverview.lua</File>
		<File import="1">Lua/Overrides/CultureOverview.xml</File>
	</Files>
	<Actions>
		<OnModActivated>
			<ImportIntoVFS>Lua/Overrides/CultureOverview.lua</ImportIntoVFS>
			<ImportIntoVFS>Lua/Overrides/CultureOverview.xml</ImportIntoVFS>
		</OnModActivated>
	</Actions>
</Mod>`,
					"Import the override files through VFS using the filenames and context expected by the original Firaxis screen.",
				),
			],
		},
		touchpoints: [
			{ label: "CityInfoStack UI Injection", href: "/pattern-library", note: "Read this when the answer is ‘addin’ and the UI only needs to contribute one modular widget." },
			{ label: "UI Override Packaging", href: "/pattern-library", note: "Read this when the answer is ‘override’ and the original Firaxis filenames matter." },
			linkToPage(".modinfo Builder", "/modinfo-builder?section=entry-points", "Register UI entry points for the mod."),
		],
	},
	{
		title: "Why My Mod Loaded But Did Nothing",
		category: "setup-debug",
		when: "Trace a mod that activates without showing the intended changes.",
		replace: "Replace the example building and text key with a row you expect to change. Add a distinct log marker to your script.",
		mistake: "Check file loading separately from the condition inside the event.",
		test: "Check the proof row and the Lua log separately, then remove the probes before release.",
		focus: "Silent failure debugging",
		status: "Common Recipe",
		copy: "Check why a mod appears in the game but has no effect. Look for data loaded in the wrong context, a Lua file that never ran, or a database update that matched no rows.",
		deliverables: [
			"Check logs, loading context, and incorrect keys in that order.",
			"A minimal proof file for gameplay Lua and a minimal proof row for database updates.",
			"A short symptom checklist that separates ‘loaded’ from ‘actually applied.’",
		],
		example: {
			title: "Loaded but inactive checklist",
			summary: "Use small test snippets to confirm which files load. Once you find the failure, inspect the relevant gameplay files.",
			files: [
				snippetFile(
					"Logs/LoadedButInactiveChecklist.txt",
					"text",
					`1. Confirm the SQL or XML file is actually listed in the \`.modinfo\` actions you think it is.
2. Confirm the Lua file is imported into the right context instead of only sitting in the mod folder.
3. Compare the target type key in SQL/XML against the actual database row name.
4. Add one obvious debug notification or \`print()\` line to prove the file loaded.
5. If the mod loads but nothing changes, assume wrong context or wrong key before assuming the game ignored you.`,
					"Targeted checklist for the common ‘the mod is enabled but the mechanic never appears’ failure mode.",
				),
				snippetFile(
					"Lua/Gameplay/ProofOfLoad.lua",
					"lua",
					`print("[CMC] ProofOfLoad.lua executed")

GameEvents.PlayerDoTurn.Add(function(iPlayer)
	print("[CMC] PlayerDoTurn proof hook", iPlayer, Game.GetGameTurn())
end)`,
					"Minimal proof file that tells you whether gameplay Lua is loading at all before you debug the real mechanic.",
				),
				snippetFile(
					"SQL/Debug/ProofRow.sql",
					"sql",
					`UPDATE Buildings
SET Help = 'TXT_KEY_BUILDING_FLOATING_ARCHIVES_HELP'
WHERE Type = 'BUILDING_FLOATING_ARCHIVES';`,
					"Minimal proof row for the database side. If even this does not change anything, the file probably never applied or targeted the wrong key.",
				),
			],
		},
		touchpoints: [
			{ label: "Mod Doctor", href: "/mod-doctor?section=folder", note: "Scan the mod folder for missing files referenced by the manifest, then check the logs for failed updates." },
			{ label: "Log & Debug Triage", href: "/pattern-library", note: "Review the order for checking logs, then return here if the game reports no errors." },
			{ label: "VFS / UI Include Setup", href: "/pattern-library", note: "Check how the file loads if the gameplay row looks correct." },
			{ label: "Schema Browser", href: "/schema-browser?mode=rows&tab=rows", note: "Check the exact type keys and target rows when a SQL update looks valid but changes nothing." },
		],
	},
];

// A manifest's file paths must also be the paths shown on the companion examples.
const manifestPaths = new Set(recipeLaunchRecipes.flatMap(recipe =>
	recipe.example.files.filter(file => file.path.endsWith(".modinfo"))
		.flatMap(file => Array.from(file.code.matchAll(/<File\b[^>]*>([^<]+)<\/File>/g), match => match[1]))
));
for (const recipe of recipeLaunchRecipes) {
	for (const file of recipe.example.files) {
		if (manifestPaths.has(file.sourcePath)) file.path = file.sourcePath;
	}
}

const tuningDefaults = {
	leaderType: "LEADER_MAITREYA",
	personality: {
		VictoryCompetitiveness: 7,
		WonderCompetitiveness: 4,
		MinorCivCompetitiveness: 6,
		Boldness: 9,
		DiploBalance: 6,
		WarmongerHate: 3,
		DenounceWillingness: 8,
		DoFWillingness: 4,
		Loyalty: 3,
		Neediness: 4,
		Forgiveness: 3,
		Chattiness: 6,
		Meanness: 7,
	},
	majorBiases: {
		MAJOR_CIV_APPROACH_WAR: 7,
		MAJOR_CIV_APPROACH_HOSTILE: 6,
		MAJOR_CIV_APPROACH_DECEPTIVE: 7,
		MAJOR_CIV_APPROACH_GUARDED: 4,
		MAJOR_CIV_APPROACH_AFRAID: 2,
		MAJOR_CIV_APPROACH_FRIENDLY: 5,
		MAJOR_CIV_APPROACH_NEUTRAL: 6,
	},
	minorBiases: {
		MINOR_CIV_APPROACH_IGNORE: 4,
		MINOR_CIV_APPROACH_FRIENDLY: 3,
		MINOR_CIV_APPROACH_PROTECTIVE: 4,
		MINOR_CIV_APPROACH_CONQUEST: 7,
		MINOR_CIV_APPROACH_BULLY: 8,
	},
	flavorValues: {
		FLAVOR_OFFENSE: 4,
		FLAVOR_DEFENSE: 5,
		FLAVOR_CITY_DEFENSE: 5,
		FLAVOR_MILITARY_TRAINING: 4,
		FLAVOR_RECON: 5,
		FLAVOR_RANGED: 4,
		FLAVOR_MOBILE: 6,
		FLAVOR_NAVAL: 3,
		FLAVOR_NAVAL_RECON: 3,
		FLAVOR_NAVAL_GROWTH: 2,
		FLAVOR_NAVAL_TILE_IMPROVEMENT: 3,
		FLAVOR_AIR: 3,
		FLAVOR_ANTIAIR: 5,
		FLAVOR_EXPANSION: 4,
		FLAVOR_GROWTH: 7,
		FLAVOR_TILE_IMPROVEMENT: 8,
		FLAVOR_INFRASTRUCTURE: 5,
		FLAVOR_PRODUCTION: 5,
		FLAVOR_GOLD: 5,
		FLAVOR_SCIENCE: 6,
		FLAVOR_CULTURE: 9,
		FLAVOR_HAPPINESS: 10,
		FLAVOR_GREAT_PEOPLE: 8,
		FLAVOR_WONDER: 6,
		FLAVOR_RELIGION: 9,
		FLAVOR_DIPLOMACY: 6,
		FLAVOR_SPACESHIP: 3,
		FLAVOR_WATER_CONNECTION: 3,
		FLAVOR_NUKE: 4,
		FLAVOR_USE_NUKE: 4,
		FLAVOR_ESPIONAGE: 4,
		FLAVOR_AIRLIFT: 3,
		FLAVOR_I_TRADE_DESTINATION: 5,
		FLAVOR_I_TRADE_ORIGIN: 5,
		FLAVOR_I_SEA_TRADE_ROUTE: 3,
		FLAVOR_I_LAND_TRADE_ROUTE: 6,
		FLAVOR_ARCHAEOLOGY: 6,
		FLAVOR_AIR_CARRIER: 3,
	},
};

export const wizardCards = [
	{
		title: "Civilization Starter",
		stage: "Skeleton Kit",
		copy: "Start a Civ V project with a leader, two uniques, and a stock BNW AI profile. The bundle includes SQL, game text, Lua, a leader scene, and folders for your artwork.",
		asks: ["Civilization name", "Leader name", "Primary unique unit name", "Required second unique type + name"],
		outputs: [
			"ZIP bundle with “Core”, “Lua”, and “Art/Leaderscene” starter files",
			"“GameDefines”, “GameText”, “ArtDefines”, and “ModSupport” skeletons",
			"SQL and text sections for the second unique",
		],
		example: {
			title: "Civilization Starter",
			summary: "Starter bundle with generic scaffold of core files in a downloadable ZIP.",
			preview: {
				interactiveKind: "civilization-scaffold",
				formDefaults: {
					civilizationName: "Shambhala",
					leaderName: "Maitreya",
					primaryUniqueUnitName: "Lotus Guard",
					secondUniqueType: "building",
					secondUniqueName: "Kalachakra Hall",
				},
				resultNote: "One ZIP scaffold with the base file tree and generic placeholder content.",
				steps: [
					{
						title: "Civilization identity",
						copy: "Set the civ and leader names that drive the generated keys.",
						fields: [
							{ label: "Civilization name", value: "Shambhala" },
							{ label: "Leader name", value: "Maitreya" },
						],
					},
					{
						title: "Unique loadout",
						copy: "Pick the mandatory unique unit and the required second unique.",
						fields: [
							{ label: "Primary unique", value: "Unit: Lotus Guard" },
							{ label: "Second unique", value: "Building: Kalachakra Hall" },
						],
					},
					{
						title: "Output bundle",
						copy: "Package the core file tree for download.",
						fields: [
							{ label: "Root folder", value: "Shambhala (Maitreya)" },
							{ label: "Files", values: ["Core/*", "Lua/*", "Art/Leaderscene/*"] },
						],
					},
				],
			},
			files: [
				snippetFile(
					"Shambhala (Maitreya)/Core/Shambhala_Maitreya_GameDefines.sql",
					"sql",
					"INSERT INTO Traits (Type, Description, ShortDescription)\nVALUES\n\t('TRAIT_SHAMBHALA_UA', 'TXT_KEY_TRAIT_SHAMBHALA_UA', 'TXT_KEY_TRAIT_SHAMBHALA_UA_SHORT');\n\nINSERT INTO Leaders (Type, Description, Civilopedia, CivilopediaTag, ArtDefineTag, IconAtlas, PortraitIndex)\nVALUES\n\t('LEADER_MAITREYA', 'TXT_KEY_LEADER_MAITREYA', 'TXT_KEY_LEADER_MAITREYA_PEDIA', 'TXT_KEY_CIVILOPEDIA_LEADERS_MAITREYA', 'Maitreya_Scene.xml', 'SHAMBHALA_ICON_ATLAS', 1);\n\n-- Additional civ shell, unique rows, and naming lists generated in the scaffold bundle.",
					"Core SQL file from the scaffold bundle.",
				),
				snippetFile(
					"Shambhala (Maitreya)/Core/Shambhala_Maitreya_GameText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_CIVILIZATION_SHAMBHALA_DESC"><Text>Shambhala</Text></Row>\n\t\t<Row Tag="TXT_KEY_LEADER_MAITREYA"><Text>Maitreya</Text></Row>\n\t\t<Row Tag="TXT_KEY_UNIT_SHAMBHALA_LOTUS_GUARD"><Text>Lotus Guard</Text></Row>\n\t</Language_en_US>\n</GameData>',
					"Names are filled in; descriptions and history are left for the author.",
				),
				snippetFile(
					"Shambhala (Maitreya)/Lua/Shambhala_Maitreya_Functions.lua",
					"lua",
					"local civType = GameInfoTypes.CIVILIZATION_ATLAS_EMPIRE\nlocal leaderType = GameInfoTypes.LEADER_MAITREYA\nlocal traitType = GameInfoTypes.TRAIT_ATLAS_EMPIRE_UA\nlocal primaryUniqueUnitType = GameInfoTypes.UNIT_ATLAS_EMPIRE_ATLAS_GUARD\nlocal secondaryUniqueBuildingType = GameInfoTypes.BUILDING_ATLAS_EMPIRE_ATLAS_HALL\n\nlocal function isScaffoldCiv(player)\n\treturn player and player:IsAlive() and player:GetCivilizationType() == civType\nend\n\n-- TODO: Add civilization ability and unique behavior here.\n",
					"Starter Lua shell with civ, leader, trait, and unique references already wired.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Civilizations", "Core civ shell the scaffold clones and rewires around the generated civ keys.", "rows"),
			linkToSchema("Civilization_Leaders", "Binds the generated leader into the civ package.", "rows"),
			linkToSchema("Leader_Traits", "Attaches the generated trait to the generated leader.", "rows"),
			linkToSchema("Civilization_UnitClassOverrides", "Primary unique unit override table emitted by the scaffold.", "rows"),
			linkToSchema("Civilization_BuildingClassOverrides", "Used only when the optional second unique is a building.", "rows"),
			linkToSchema("Improvements", "Needed when the optional second unique is a tile improvement instead of a building or unit.", "rows"),
			linkToPage(
				"Trait / Leader / Civ Wiring",
				"/pattern-library",
				"See how the civilization, leader, trait, and text rows in the starter fit together.",
			),
			linkToPage(
				"Unique Replacement Setup",
				"/pattern-library",
				"Check the class and override rows when adding a unique unit or building.",
			),
			linkToPage(
				"Dummy Building Scaffold",
				"/pattern-library",
				"Use a hidden building when a trait grants yields, flags, or modifiers to a city.",
			),
			// { label: "Lua API Explorer", href: "/lua-api-explorer", note: "Use it to inspect the nearby player, city, plot, and team helpers the scaffold Lua will usually lean on first." },
			{ label: "Map Viewer", href: "/map-viewer?panel=ynaemp", note: "Choose a starting tile and check its coordinates for YnAEMP." },
		],
	},
	{
		title: "City + Spy Naming",
		stage: "List Builder",
		copy: "Paste your city and spy names, one per line. The generator pairs each name with a text key so Civ V can display it in game. Put your capital first in the city list.",
		asks: ["Civilization ID from the Starter or your own project", "City names, ideally 30 or more", "At least 10 spy names for release"],
		outputs: [
			"SQL rows for “Civilization_CityNames” and “Civilization_SpyNames”",
			"Matching “Language_en_US” XML rows for every name",
			"Ready to paste into GameDefines.sql and GameText.xml",
		],
		example: {
			title: "City + Spy naming",
			summary: "Ordered SQL rows plus matching text keys.",
			preview: {
				interactiveKind: "naming-pack",
				formDefaults: {
					civilizationType: "CIVILIZATION_SHAMBHALA",
					cityNames: ["Kalapa"],
					spyNames: ["Lhamo"],
				},
				resultNote: "Replace the matching CITY NAMES and SPY NAMES blocks in GameDefines.sql and GameText.xml.",
				steps: [
					{
						title: "Civilization identity",
						copy: "Set the civ key.",
						fields: [
							{ label: "Civilization type", value: "CIVILIZATION_SHAMBHALA" },
							{ label: "Target starter files", value: "*_GameDefines.sql / *_GameText.xml" },
						],
					},
					{
						title: "City list",
						copy: "One city per line.",
						fields: [{ label: "Cities", values: ["Kalapa", "Meru Gate", "Lotus Terrace", "Snow Lion Hold"] }],
					},
					{
						title: "Spy list",
						copy: "One spy per line.",
						fields: [{ label: "Spies", values: ["Tenzin", "Pema", "Dorje", "Lhamo"] }],
					},
				],
			},
			files: [
				snippetFile(
					"Core/<Civ_Leader>_GameDefines.sql",
					"sql",
					"INSERT INTO Civilization_CityNames (CivilizationType, CityName)\nVALUES\n\t('CIVILIZATION_ATLAS', 'TXT_KEY_CITY_NAME_ATLAS_HARBOR'),\n\t('CIVILIZATION_ATLAS', 'TXT_KEY_CITY_NAME_ATLAS_STONEWATCH');\n\nINSERT INTO Civilization_SpyNames (CivilizationType, SpyName)\nVALUES\n\t('CIVILIZATION_ATLAS', 'TXT_KEY_SPY_NAME_ATLAS_0'),\n\t('CIVILIZATION_ATLAS', 'TXT_KEY_SPY_NAME_ATLAS_1');",
					"Replace the marked city and spy inserts in GameDefines.sql.",
				),
				snippetFile(
					"Core/<Civ_Leader>_GameText.xml",
					"xml",
					'<GameData>\n\t<Language_en_US>\n\t\t<Row Tag="TXT_KEY_CITY_NAME_ATLAS_HARBOR" Text="Atlas Harbor" />\n\t\t<Row Tag="TXT_KEY_CITY_NAME_ATLAS_STONEWATCH" Text="Stonewatch" />\n\t\t<Row Tag="TXT_KEY_SPY_NAME_ATLAS_0" Text="Mira" />\n\t\t<Row Tag="TXT_KEY_SPY_NAME_ATLAS_1" Text="Sable" />\n\t</Language_en_US>\n</GameData>',
					"Replace only the marked naming rows inside Language_en_US in GameText.xml.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Civilization_CityNames", "City name table the generator should populate.", "rows"),
			linkToSchema("Civilization_SpyNames", "Spy name table the generator should populate.", "rows"),
			{
				label: "Civilization Starter",
				href: "/template-generators?generator=civilization-starter",
				note: "The naming rows are meant to drop into the starter’s GameDefines and GameText files rather than live as a standalone bundle.",
			},
			{
				label: "UI Screen Helper",
				href: "/ui-screen-viewer?screen=city-banner",
				note: "Check how a localized city name fits on the city banner.",
			},
		],
	},
	{
		title: "Leader Behavior Tuning",
		stage: "Personality Tuning",
		copy: "Choose a Civ V leader as a starting point, then adjust how your leader treats rivals and city-states. Use flavor scores to set priorities for research, production and growth.",
		asks: [
			"Your leader’s database ID",
			"A starting profile and personality scores",
			"Diplomatic preferences for major civilizations and city-states",
			"Flavor scores for the leader’s priorities",
		],
		outputs: [
			"SQL to update “Leaders” in GameDefines.sql",
			"Rows for “Leader_MajorCivApproachBiases”",
			"Rows for “Leader_MinorCivApproachBiases”",
			"“Leader_Flavors” rows for every flavor score",
		],
		example: {
			title: "Leader CPU tuning bundle",
			summary: "One SQL patch for leader values, bias tables, and the full flavor matrix.",
			preview: {
				interactiveKind: "leader-personality",
				formDefaults: tuningDefaults,
				resultNote: "Replace the marked leader profile in GameDefines.sql with this block.",
				steps: [
					{
						title: "Leader Name",
						copy: "Pick the leader row this CPU patch should update.",
						fields: [{ label: "Leader Name", value: "LEADER_MAITREYA" }],
					},
					{
						title: "Leader Personality",
						copy: "Tune the diplomacy weights.",
						fields: [
							{ label: "Boldness", value: "9" },
							{ label: "DoF vs Denounce", value: "4 / 8" },
							{ label: "Warmonger hate", value: "3" },
						],
					},
					{
						title: "Approach Biases",
						copy: "Set stances toward major civilizations and city-states.",
						fields: [
							{ label: "Major civ top bias", value: "War" },
							{ label: "Minor civ top bias", value: "Bully" },
						],
					},
					{
						title: "Flavor Priorities",
						copy: "Set the full “Leader_Flavors” matrix the same way you set the bias tables.",
						fields: [{ label: "Highest flavors", values: ["FLAVOR_GREAT_PEOPLE=10", "FLAVOR_CULTURE=9", "FLAVOR_RELIGION=9"] }],
					},
				],
			},
			files: [
				{
					label: "Leader Profile SQL",
					language: "sql",
					code: leaderProfileSql(tuningDefaults.leaderType, { personality: tuningDefaults.personality, major: tuningDefaults.majorBiases, minor: tuningDefaults.minorBiases, flavors: tuningDefaults.flavorValues }),
					note: "In a Civilization Starter project, use this SQL to replace the block from BEGIN LEADER PROFILE through END LEADER PROFILE in your GameDefines file. In an existing mod, apply the patch after the leader is defined.",
				},
			],
		},
		touchpoints: [
			linkToSchema("Leaders", "Core leader row with personality values and icon atlas reference.", "rows"),
			linkToSchema("Leader_MajorCivApproachBiases", "Diplomatic stances toward major civilizations.", "rows"),
			linkToSchema("Leader_MinorCivApproachBiases", "City-state diplomatic stance table.", "rows"),
			linkToSchema("Leader_Flavors", "Flavor weights that shape build and strategic priorities.", "rows"),
			linkToPage(
				"Trait Driven Lua Effect",
				"/pattern-library?pattern=trait-driven-lua-effect",
				"Useful companion when CPU tuning is only part of a broader leader mechanic that still needs scripted trait logic.",
			),
		],
	},
	{
		title: "Art + Audio Setup",
		stage: "Art Defines",
		copy: "Build ArtDefines.sql so Civ V knows which colors, icons and music to use for your civilization. Enter your settings here or reuse colors from Icon Maker and atlas settings from DDS Converter.",
		asks: [
			"Civilization and leader names",
			"Background and icon colors, atlas sizes and grid dimensions",
			"Peace and war track filenames without extensions",
			"Optional art settings for a unit, improvement or feature",
		],
		outputs: [
			"SQL rows for “Colors”, “PlayerColors” and “IconTextureAtlases”",
			"Leader music rows for “Audio_Sounds” and “Audio_2DSounds”",
			"Optional rows to reuse an existing unit model for your unique unit",
			"Optional landmark or feature art rows with strategic view support",
		],
		example: {
			title: "Art + audio identity bundle",
			summary: "Starter ArtDefines output with shared civ colors, atlas registration, leader music, and optional art rows.",
			preview: {
				interactiveKind: "art-audio-bundle",
				formDefaults: {
					civilizationName: "Shambhala",
					leaderName: "Maitreya",
					unitName: "Lotus Guard",
					unitBaseArtType: "ART_DEF_UNIT_WW1_INFANTRY",
					unitBaseMemberType: "ART_DEF_UNIT_MEMBER_WW1_INFANTRY",
					unitModelFile: "shambhala_lotus_guard.fxsxml",
					landmarkName: "Lotus Sanctuary",
					landmarkKind: "improvement",
					landmarkModelFile: "shambhala_lotus_sanctuary.fxsxml",
					landmarkStrategicAsset: "shambhala_lotus_sanctuary_sref.dds",
				},
				resultNote: "Replace the Starter's ArtDefines.sql and load it after GameDefines.sql. Keep the Starter atlas layout unless your DDS sheets use a different one.",
				steps: [
					{
						title: "Identity assets",
						copy: "Set civ identity rows, atlas registration, and shared colors.",
						fields: [
							{ label: "Civilization name", value: "Shambhala" },
							{ label: "Leader name", value: "Maitreya" },
						],
					},
					{
						title: "Leader audio",
						copy: "Register peace and war tracks for the leader scene.",
						fields: [{ label: "Audio bundle", values: ["Audio_Sounds", "Audio_2DSounds"] }],
					},
					{
						title: "Unit art",
						copy: "Clone a base unit art define chain for one unique unit.",
						fields: [{ label: "Unit art clone", value: "WW1 Infantry -> Lotus Guard" }],
					},
					{
						title: "Landmark / feature art",
						copy: "Optionally scaffold improvement or feature art rows.",
						fields: [{ label: "Landmark type", value: "Improvement" }],
					},
				],
			},
			files: [
				snippetFile(
					"Core/<Civ_Leader>_ArtDefines.sql",
					"sql",
					"-- Colors\nINSERT INTO Colors (Type, Red, Green, Blue, Alpha)\nVALUES\n\t('COLOR_PLAYER_SHAMBHALA_ICON', 0.12, 0.31, 0.60, 1),\n\t('COLOR_PLAYER_SHAMBHALA_BACKGROUND', 0.96, 0.87, 0.60, 1);\n\n-- Audio_Sounds\nINSERT INTO Audio_Sounds (SoundID, Filename, LoadType)\nVALUES\n\t('SND_LEADER_MUSIC_SHAMBHALA_MAITREYA_PEACE', 'Shambhala_Maitreya_Peace', 'DynamicResident'),\n\t('SND_LEADER_MUSIC_SHAMBHALA_MAITREYA_WAR', 'Shambhala_Maitreya_War', 'DynamicResident');",
					"Add the audio rows and edit existing color rows in ArtDefines.sql.",
				),
			],
		},
		touchpoints: [
			linkToSchema("Colors", "Civ color rows that feed PlayerColors and icon tint usage.", "rows"),
			linkToSchema("PlayerColors", "Hooks the civ color pair into the main civ row.", "rows"),
			linkToSchema("IconTextureAtlases", "Atlas registration uses the same shapes chosen in the DDS converter.", "rows"),
			linkToSchema("Audio_Sounds", "Leader peace and war sound IDs and filenames.", "rows"),
			linkToSchema("Audio_2DSounds", "Leader music script rows that bind the sound IDs.", "rows"),
			linkToSchema("ArtDefine_UnitInfos", "Main unit art entry copied for a unique unit.", "rows"),
			linkToSchema("ArtDefine_Landmarks", "Art rows for improvements and features such as landmarks.", "rows"),
			linkToSchema("ArtDefine_StrategicView", "Strategic view rows for units, improvements, or features.", "rows"),
			linkToPage(
				"Civilopedia + Art Define Wiring",
				"/pattern-library",
				"Keep the art and icons in the Civilopedia in sync with the generated rows.",
			),
			linkToPage("Audio Hook Setup", "/pattern-library", "Use this when the art bundle's leader music rows need to expand into a fuller audio registration and playback workflow."),
			linkToPage("Leader / Civ Music Setup", "/pattern-library", "Connect the generated peace and war music to the leader’s diplomacy scene."),
			{ label: "Civ Icon Maker", href: "/civ-icon-maker", note: "Saved civ colors carry directly into the generated Colors and PlayerColors rows." },
			{ label: "DDS Converter", href: "/dds-converter?workflow=icon_bundle", note: "Choose the grid and sizes for your icon atlas." },
			linkToPage(".modinfo Builder", "/modinfo-builder?section=files", "Check import settings for the art and audio files."),
		],
	},
];

export const guardrails = [
	{
		title: "Real schema tables only",
		copy: "Generators should only emit rows for confirmed Civ V tables like ‘Civilization_CityNames’, ‘Civilization_SpyNames’, ‘Leaders’, ‘Leader_Traits’, and ‘IconTextureAtlases’, not guessed structures.",
		source: "Schema Browser",
	},
	{
		title: "Text keys ship with data",
		copy: "If a generator emits “TXT_KEY_” references, it should also emit the matching ‘Language_en_US’ rows in the same pass.",
		source: "Schema Browser + localization workflow",
	},
	{
		title: "Scaffolds should stay generic",
		copy: "Use the names the author supplies. Leave history, ability descriptions, and other unwritten text for them to complete.",
		source: "Land of Snows scaffold pattern",
	},
	{
		title: "Leader behavior stays split cleanly",
		copy: "Leader builders should keep the “Leaders” row and “Leader_Traits” link in XML, then emit approach biases and flavor weights in separate SQL blocks that are easy to retune.",
		source: "Leaders + Leader_Traits + leader bias tables",
	},
	{
		title: "Starter ZIPs should skip mod packaging",
		copy: "The civ starter should stop at base project files and avoid bundling “.modinfo” or “Credits.txt”, since those are usually edited separately once the core shell is stable.",
		source: "Land of Snows project layout",
	},
];

export const implementationStages = [
	{
		label: "Stage 1",
		title: "Ship the civ starter first",
		copy: "The biggest time saver is one downloadable civ starter bundle that covers the folder layout, core SQL shell, blank text, and starter Lua all at once.",
	},
	{
		label: "Stage 2",
		title: "Keep leader tuning separate",
		copy: "Leader CPU values still deserve their own focused builder so behavior tuning can happen without touching the full civilization shell each time.",
	},
	{
		label: "Stage 3",
		title: "Expand into compatibility later",
		copy: "After setting up the civilization and leader, add compatibility with other mods.",
	},
];

export const internalCrossLinks = [
	{
		title: "Schema Browser",
		copy: "Best source for validating that generated rows target real Civ V tables and columns before they ever leave the wizard.",
		links: [{ label: "Open Schema Browser", href: "/schema-browser" }],
		planned: ["Naming table hints", "Links to leader bias tables", "Links to text tables"],
	},
	{
		title: "Civ Icon Maker",
		copy: "Existing art tool that should hand atlas filenames and portrait expectations directly into the registration builder.",
		links: [{ label: "Open Civ Icon Maker", href: "/civ-icon-maker" }],
		planned: ["Atlas handoff", "Portrait index handoff"],
	},
	{
		title: "DDS Converter",
		copy: "Use the converter to check that generated atlas rows match the texture files.",
		links: [{ label: "Open DDS Converter", href: "/dds-converter" }],
		planned: ["File sizes", "Filename handoff"],
	},
	{
		title: "ModInfo Builder",
		copy: "Once the data and art packs are generated, packaging should continue into the site’s existing build and project wiring tools.",
		links: [{ label: "ModInfo Builder", href: "/modinfo-builder" }],
		planned: ["Generated files", "Split XML + SQL action reminders"],
	},
];

export const datasetNotes = [
	"Schema snapshot includes 1,663 “Civilization_CityNames” rows and 430 “Civilization_SpyNames” rows for pattern checking and output validation.",
	"Schema snapshot also includes 44 “Leaders”, 301 “Leader_MajorCivApproachBiases”, 215 “Leader_MinorCivApproachBiases”, and 1,659 “Leader_Flavors” rows for bias and flavor pattern checking.",
	"Archived mods show how to organize names in SQL or XML, register atlases in XML, and split leader setup between XML and SQL.",
];

export const internalDocLanes = [
	{
		title: "Gameplay Hook Docs",
		copy: "Internal docs for event families, callback signatures, return behavior, and when to use GameEvents, Events, or LuaEvents.",
		links: [
			{ label: "Pattern Library", href: "/pattern-library" },
			{ label: "Lua API Explorer", href: "/lua-api-explorer" },
			{ label: "Template Generators", href: "/template-generators" },
		],
		planned: ["GameEvents workbook import", "Events import"],
	},
	{
		title: "Data Model Docs",
		copy: "Internal guides to table relationships, related tables, and type lookups in the Schema Browser.",
		links: [
			{ label: "Schema Browser", href: "/schema-browser" },
			{ label: "ModInfo Builder", href: "/modinfo-builder" },
			{ label: "Community Links", href: "/community-links" },
		],
		planned: ["Methods workbook import", "Type constant index"],
	},
	{
		title: "Text and UI Docs",
		copy: "Internal guides for localization, text markup, notifications, and UI include patterns so the team can keep examples up to date in one place.",
		links: [
			{ label: "Pattern Library", href: "/pattern-library" },
			{ label: "Community Links", href: "/community-links" },
		],
		planned: ["Localization docs", "Markup guide"],
	},
	{
		title: "Project Setup Docs",
		copy: "Internal guides for VFS, project actions, debug logging, and common failure patterns that can reference both recipes and first-party browsers.",
		links: [
			{ label: "ModInfo Builder", href: "/modinfo-builder" },
			{ label: "Template Generators", href: "/template-generators" },
		],
		planned: ["Debug playbook", "VFS guide"],
	},
];

export const authoringDatasets = [
	{
		title: "GameEvents workbook",
		value: "89 entries",
		copy: "Local workbook that lists the callbacks used in event recipes and starter hook generators.",
	},
	{
		title: "Methods workbook",
		value: "2,310 signatures",
		copy: "Local API index spanning 12 method families available for example snippets, parameter hints, and method generator output.",
	},
];

export const firstShipPrinciples = [
	"Ship recipes that reduce repeated setup work before building giant end-to-end project wizards.",
	"Move the durable knowledge into first-party docs so the team can revise examples without depending on external sites.",
	"Bias toward generators that help modders verify correctness: event routing, VFS wiring, localization, persistence, and logging.",
];
