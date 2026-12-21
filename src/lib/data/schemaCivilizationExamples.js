import { copyUnitSupportSql } from "../generators/civilizationStarter.js";
import { leaderProfileSql } from "../generators/leaderProfile.js";

// Match the default Civilization Starter project so its art and text keys can
// be used with the walkthrough. Keep the editable parts near the top of each step.
const steps = [
	{
		id: "civ-create",
		table: "Civilizations",
		label: "Create a civilization",
		hint: "Type is the ID other tables use to find your civilization. INSERT adds Shambhala and SELECT borrows the Aztecs’ art styles. Try changing CIVILIZATION_AZTEC to CIVILIZATION_ROME and compare ArtStyleType.",
		script: `-- Add one civ. Give it a new ID and borrow four art settings.
INSERT INTO Civilizations
    (Type, ArtDefineTag, ArtStyleType, ArtStyleSuffix, ArtStylePrefix)
SELECT 'CIVILIZATION_SHAMBHALA',
       ArtDefineTag, ArtStyleType, ArtStyleSuffix, ArtStylePrefix
FROM Civilizations
WHERE Type = 'CIVILIZATION_AZTEC';

-- Connect the text and art files from Civilization Starter.
-- The final WHERE limits these changes to your new civ.
UPDATE Civilizations
SET Description = 'TXT_KEY_CIVILIZATION_SHAMBHALA_DESC',
    ShortDescription = 'TXT_KEY_CIVILIZATION_SHAMBHALA_SHORT_DESC',
    Adjective = 'TXT_KEY_CIVILIZATION_SHAMBHALA_ADJECTIVE',
    Civilopedia = 'TXT_KEY_CIVILIZATION_SHAMBHALA_PEDIA',
    CivilopediaTag = 'TXT_KEY_CIVILOPEDIA_CIVS_SHAMBHALA',
    DefaultPlayerColor = 'PLAYERCOLOR_SHAMBHALA',
    PortraitIndex = 0,
    IconAtlas = 'SHAMBHALA_ICON_ATLAS',
    AlphaIconAtlas = 'SHAMBHALA_ALPHA_ATLAS',
    MapImage = 'Art/Maps/Map_Shambhala_Maitreya.dds',
    DawnOfManQuote = 'TXT_KEY_CIV5_DAWN_SHAMBHALA_TEXT',
    DawnOfManImage = 'DOM_Shambhala_Maitreya.dds',
    SoundtrackTag = 'SHAMBHALA'
WHERE Type = 'CIVILIZATION_SHAMBHALA';`,
		check: `SELECT Type, ArtStyleType, ShortDescription
FROM Civilizations
WHERE Type = 'CIVILIZATION_SHAMBHALA';`,
	},
	{
		id: "civ-leader",
		table: "Leaders",
		label: "Add a leader",
		hint: "Maitreya borrows Washington’s AI personality. Civilization_Leaders pairs the new leader with Shambhala. Try changing Boldness from 7 to 4 and check that Washington stays at 7.",
		script: `-- Give the new leader a custom Boldness score.
INSERT INTO Leaders
    (Type, Boldness, Description, Civilopedia, CivilopediaTag,
     ArtDefineTag, IconAtlas, PortraitIndex,
     VictoryCompetitiveness, WonderCompetitiveness,
     MinorCivCompetitiveness, DiploBalance, WarmongerHate,
     DenounceWillingness, DoFWillingness, Loyalty,
     Neediness, Forgiveness, Chattiness, Meanness)
SELECT 'LEADER_MAITREYA', 7, 'TXT_KEY_LEADER_MAITREYA',
       'TXT_KEY_LEADER_MAITREYA_PEDIA', 'TXT_KEY_CIVILOPEDIA_LEADERS_MAITREYA',
       'Maitreya_Scene.xml', 'SHAMBHALA_ICON_ATLAS', 1,
       VictoryCompetitiveness, WonderCompetitiveness,
       MinorCivCompetitiveness, DiploBalance, WarmongerHate,
       DenounceWillingness, DoFWillingness, Loyalty,
       Neediness, Forgiveness, Chattiness, Meanness
FROM Leaders
WHERE Type = 'LEADER_WASHINGTON';

-- LeaderheadType must match the Type we just added.
INSERT INTO Civilization_Leaders (CivilizationType, LeaderheadType)
VALUES ('CIVILIZATION_SHAMBHALA', 'LEADER_MAITREYA');

${leaderProfileSql("LEADER_MAITREYA")}`,
		check: `SELECT c.CivilizationType, l.Type AS Leader, l.Boldness
FROM Civilization_Leaders AS c
JOIN Leaders AS l ON l.Type = c.LeaderheadType
WHERE l.Type IN ('LEADER_MAITREYA', 'LEADER_WASHINGTON')
ORDER BY l.Type;`,
	},
	{
		id: "civ-trait",
		table: "Traits",
		label: "Design a unique ability",
		hint: "Give Maitreya 15% faster Great Person generation. The ability belongs to the leader, so the test follows Shambhala to Maitreya and then to the trait. Try 25 and update the description in GameText.xml to match.",
		script: `-- A new trait keeps the bonus specific to this leader.
INSERT INTO Traits
    (Type, GreatPeopleRateModifier, Description, ShortDescription)
VALUES
    ('TRAIT_SHAMBHALA_UA', 15,
     'TXT_KEY_TRAIT_SHAMBHALA_UA', 'TXT_KEY_TRAIT_SHAMBHALA_UA_SHORT');

-- This table calls the leader ID LeaderType.
INSERT INTO Leader_Traits (LeaderType, TraitType)
VALUES ('LEADER_MAITREYA', 'TRAIT_SHAMBHALA_UA');`,
		check: `SELECT c.LeaderheadType, t.Type AS Ability,
       t.GreatPeopleRateModifier AS BonusPercent
FROM Civilization_Leaders AS c
JOIN Leader_Traits AS lt ON lt.LeaderType = c.LeaderheadType
JOIN Traits AS t ON t.Type = lt.TraitType
WHERE c.CivilizationType = 'CIVILIZATION_SHAMBHALA';`,
	},
	{
		id: "civ-names",
		table: "Civilization_CityNames",
		label: "Name cities and spies",
		hint: "Put the capital first. Each TXT_KEY points to a name in GameText.xml. To add a fourth city, put a comma after the third row and move the semicolon to the end of the new row.",
		script: `-- In GameText.xml, fill the matching row under Language_en_US.
-- <Row Tag="TXT_KEY_CITY_NAME_SHAMBHALA_01"><Text>Kalapa</Text></Row>
INSERT INTO Civilization_CityNames (CivilizationType, CityName)
VALUES
    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_CITY_NAME_SHAMBHALA_01'),
    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_CITY_NAME_SHAMBHALA_02'),
    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_CITY_NAME_SHAMBHALA_03');

-- Extend both lists and fill in their text before playing.
INSERT INTO Civilization_SpyNames (CivilizationType, SpyName)
VALUES
    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_SPY_NAME_SHAMBHALA_01'),
    ('CIVILIZATION_SHAMBHALA', 'TXT_KEY_SPY_NAME_SHAMBHALA_02');`,
		check: `SELECT Kind, TextKey FROM (
    SELECT 'City' AS Kind, CityName AS TextKey, rowid AS Position
    FROM Civilization_CityNames WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA'
    UNION ALL
    SELECT 'Spy', SpyName, rowid FROM Civilization_SpyNames
    WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA'
)
ORDER BY Kind, Position;`,
	},
	{
		id: "civ-start",
		table: "Civilization_FreeUnits",
		label: "Set starting units and techs",
		hint: "Add the Settler, Palace and Agriculture in three separate tables. Try changing the Settler count from 1 to 2. Check that the Palace and Agriculture still appear once each.",
		script: `-- Count gives the number of units. UnitAIType sets their role.
INSERT INTO Civilization_FreeUnits
    (CivilizationType, UnitClassType, Count, UnitAIType)
VALUES ('CIVILIZATION_SHAMBHALA', 'UNITCLASS_SETTLER', 1, 'UNITAI_SETTLE');

INSERT INTO Civilization_FreeBuildingClasses
    (CivilizationType, BuildingClassType)
VALUES ('CIVILIZATION_SHAMBHALA', 'BUILDINGCLASS_PALACE');

INSERT INTO Civilization_FreeTechs (CivilizationType, TechType)
VALUES ('CIVILIZATION_SHAMBHALA', 'TECH_AGRICULTURE');`,
		check: `SELECT UnitClassType AS StartingItem, Count AS Quantity
FROM Civilization_FreeUnits WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA'
UNION ALL
SELECT BuildingClassType, 1 FROM Civilization_FreeBuildingClasses
WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA'
UNION ALL
SELECT TechType, 1 FROM Civilization_FreeTechs
WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA';`,
	},
	{
		id: "civ-bias",
		table: "Civilization_Start_Region_Priority",
		label: "Choose a start bias",
		hint: "Ask the map generator to favor hills. A start bias is a preference, so terrain can vary. Try REGION_FOREST. The test checks the ID against Regions and returns no rows for a typo.",
		script: `-- Pick a region ID from the Regions table.
INSERT INTO Civilization_Start_Region_Priority
    (CivilizationType, RegionType)
VALUES ('CIVILIZATION_SHAMBHALA', 'REGION_HILLS');`,
		check: `SELECT p.CivilizationType, r.Type AS PreferredRegion
FROM Civilization_Start_Region_Priority AS p
JOIN Regions AS r ON r.Type = p.RegionType
WHERE p.CivilizationType = 'CIVILIZATION_SHAMBHALA';`,
	},
	{
		id: "civ-unit",
		table: "Units",
		label: "Create a unique unit",
		hint: "Replace Shambhala’s Swordsman with the Lotus Guard. Combat + 2 raises its strength from 14 to 16. Try + 3. The override tells the game who gets the new unit, and the last statements keep its upgrades and Iron requirement.",
		script: `-- Copy the Swordsman and give the new unit more strength.
INSERT INTO Units
    (Type, Class, Combat, Cost, Moves, PrereqTech,
     Description, Help, Civilopedia, Strategy,
     UnitFlagAtlas, UnitFlagIconOffset, IconAtlas, PortraitIndex,
     CombatClass, FaithCost, RequiresFaithPurchaseEnabled,
     DefaultUnitAI, Domain, MilitarySupport, MilitaryProduction,
     Pillage, ObsoleteTech, GoodyHutUpgradeUnitClass,
     HurryCostModifier, AdvancedStartCost, XPValueAttack,
     XPValueDefense, Conscription, UnitArtInfo, MoveRate)
SELECT 'UNIT_SHAMBHALA_LOTUS_GUARD', Class, Combat + 2, Cost, Moves, PrereqTech,
       'TXT_KEY_UNIT_SHAMBHALA_LOTUS_GUARD',
       'TXT_KEY_UNIT_SHAMBHALA_LOTUS_GUARD_HELP',
       'TXT_KEY_CIV5_UNIT_SHAMBHALA_LOTUS_GUARD_TEXT',
       'TXT_KEY_UNIT_SHAMBHALA_LOTUS_GUARD_STRATEGY',
       'SHAMBHALA_UNIT_FLAG_ATLAS', 0, 'SHAMBHALA_ICON_ATLAS', 2,
       CombatClass, FaithCost, RequiresFaithPurchaseEnabled,
       DefaultUnitAI, Domain, MilitarySupport, MilitaryProduction,
       Pillage, ObsoleteTech, GoodyHutUpgradeUnitClass,
       HurryCostModifier, AdvancedStartCost, XPValueAttack,
       XPValueDefense, Conscription, UnitArtInfo, MoveRate
FROM Units WHERE Type = 'UNIT_SWORDSMAN';

-- Only Shambhala replaces the default unit for this class.
INSERT INTO Civilization_UnitClassOverrides
    (CivilizationType, UnitClassType, UnitType)
VALUES ('CIVILIZATION_SHAMBHALA', 'UNITCLASS_SWORDSMAN', 'UNIT_SHAMBHALA_LOTUS_GUARD');

-- Related tables still point to the original unit. Copy their rows too.
${copyUnitSupportSql("UNIT_SWORDSMAN", "UNIT_SHAMBHALA_LOTUS_GUARD")}`,
		check: `SELECT u.Type, u.Combat, u.Cost, r.Cost AS Iron
FROM Units AS u
LEFT JOIN Unit_ResourceQuantityRequirements AS r
  ON r.UnitType = u.Type AND r.ResourceType = 'RESOURCE_IRON'
WHERE u.Type = 'UNIT_SWORDSMAN' OR u.Type IN (
    SELECT UnitType FROM Civilization_UnitClassOverrides
    WHERE CivilizationType = 'CIVILIZATION_SHAMBHALA'
      AND UnitClassType = 'UNITCLASS_SWORDSMAN'
)
ORDER BY u.Combat;`,
	},
	{
		id: "civ-building",
		table: "Buildings",
		label: "Create a unique building",
		hint: "Replace the Monument with Kalachakra Hall. Its Culture comes from a separate yield table. Copy that row, then give only the Hall 1 Faith. Try 2 and check that Culture stays at 2.",
		script: `-- Keep the Monument’s cost and maintenance.
INSERT INTO Buildings
    (Type, BuildingClass, Cost, GoldMaintenance, PrereqTech,
     Description, Help, Civilopedia, Strategy, IconAtlas, PortraitIndex,
     ArtDefineTag, MinAreaSize, NeverCapture, NukeImmune,
     ConquestProb, HurryCostModifier, FreeStartEra)
SELECT 'BUILDING_SHAMBHALA_KALACHAKRA_HALL',
       BuildingClass, Cost, GoldMaintenance, PrereqTech,
       'TXT_KEY_BUILDING_SHAMBHALA_KALACHAKRA_HALL',
       'TXT_KEY_BUILDING_SHAMBHALA_KALACHAKRA_HALL_HELP',
       'TXT_KEY_CIV5_BUILDING_SHAMBHALA_KALACHAKRA_HALL_TEXT',
       'TXT_KEY_BUILDING_SHAMBHALA_KALACHAKRA_HALL_STRATEGY',
       'SHAMBHALA_ICON_ATLAS', 3,
       ArtDefineTag, MinAreaSize, NeverCapture, NukeImmune,
       ConquestProb, HurryCostModifier, FreeStartEra
FROM Buildings WHERE Type = 'BUILDING_MONUMENT';

-- Assign the replacement to Shambhala.
INSERT INTO Civilization_BuildingClassOverrides
    (CivilizationType, BuildingClassType, BuildingType)
VALUES ('CIVILIZATION_SHAMBHALA', 'BUILDINGCLASS_MONUMENT',
        'BUILDING_SHAMBHALA_KALACHAKRA_HALL');

-- Keep the original Culture and add Faith.
INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)
SELECT 'BUILDING_SHAMBHALA_KALACHAKRA_HALL', YieldType, Yield
FROM Building_YieldChanges WHERE BuildingType = 'BUILDING_MONUMENT';

INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)
VALUES ('BUILDING_SHAMBHALA_KALACHAKRA_HALL', 'YIELD_FAITH', 1);

-- Give the AI the same priorities as the Monument.
INSERT INTO Building_Flavors (BuildingType, FlavorType, Flavor)
SELECT 'BUILDING_SHAMBHALA_KALACHAKRA_HALL', FlavorType, Flavor
FROM Building_Flavors WHERE BuildingType = 'BUILDING_MONUMENT';`,
		check: `SELECT o.BuildingType, y.YieldType, y.Yield
FROM Civilization_BuildingClassOverrides AS o
JOIN Building_YieldChanges AS y ON y.BuildingType = o.BuildingType
WHERE o.CivilizationType = 'CIVILIZATION_SHAMBHALA'
  AND o.BuildingClassType = 'BUILDINGCLASS_MONUMENT'
ORDER BY y.YieldType;`,
	},
];

export function combinedCivilizationSql(edits = {}) {
	return steps.map(({ id, label, script }, i) =>
		`-- ${i + 1}. ${label}\n${edits[id]?.script ?? script}`
	).join("\n\n");
}

const group = "Build a new civilization";
export const civilizationExamples = [
	...steps.map((step, i) => ({
		...step, group, label: `${i + 1}. ${step.label}`,
		// A lesson can be opened directly, even if another draft has errors.
		setup: steps.slice(0, i).map((previous) => previous.script).join("\n\n"),
	})),
	{
		id: "civ-all",
		table: "Civilizations",
		group,
		label: "All steps in one script",
		hint: "Run all eight steps together and check your changes in the results. If a value shows NULL, check the IDs in that step. If you renamed Shambhala, change the civilization ID in the test query too.",
		script: combinedCivilizationSql(),
		check: `-- Change this ID if you renamed your civilization.
WITH civ AS (
    SELECT Type, ArtStyleType FROM Civilizations
    WHERE Type = 'CIVILIZATION_SHAMBHALA'
)
-- UNION ALL stacks the results of each check in one table.
SELECT '1. Civilization' AS Step, Type AS ID, ArtStyleType AS Details
FROM civ
UNION ALL
SELECT '2. Leader', l.Type, 'Boldness ' || l.Boldness
FROM civ
LEFT JOIN Civilization_Leaders AS cl ON cl.CivilizationType = civ.Type
LEFT JOIN Leaders AS l ON l.Type = cl.LeaderheadType
UNION ALL
SELECT '3. Ability', t.Type, t.GreatPeopleRateModifier || '% Great Person rate'
FROM civ
LEFT JOIN Civilization_Leaders AS cl ON cl.CivilizationType = civ.Type
LEFT JOIN Leader_Traits AS lt ON lt.LeaderType = cl.LeaderheadType
LEFT JOIN Traits AS t ON t.Type = lt.TraitType
UNION ALL
SELECT '4. Names', n.CityName, 'City'
FROM civ LEFT JOIN Civilization_CityNames AS n ON n.CivilizationType = civ.Type
UNION ALL
SELECT '4. Names', s.SpyName, 'Spy'
FROM civ LEFT JOIN Civilization_SpyNames AS s ON s.CivilizationType = civ.Type
UNION ALL
SELECT '5. Start', u.UnitClassType, 'Count ' || u.Count
FROM civ LEFT JOIN Civilization_FreeUnits AS u ON u.CivilizationType = civ.Type
UNION ALL
SELECT '5. Start', b.BuildingClassType, 'Free building'
FROM civ LEFT JOIN Civilization_FreeBuildingClasses AS b ON b.CivilizationType = civ.Type
UNION ALL
SELECT '5. Start', t.TechType, 'Free tech'
FROM civ LEFT JOIN Civilization_FreeTechs AS t ON t.CivilizationType = civ.Type
UNION ALL
SELECT '6. Start bias', r.Type, 'Preferred region'
FROM civ
LEFT JOIN Civilization_Start_Region_Priority AS p ON p.CivilizationType = civ.Type
LEFT JOIN Regions AS r ON r.Type = p.RegionType
UNION ALL
SELECT '7. Unique unit', u.Type, 'Strength ' || u.Combat
FROM civ
LEFT JOIN Civilization_UnitClassOverrides AS o ON o.CivilizationType = civ.Type
LEFT JOIN Units AS u ON u.Type = o.UnitType AND u.Class = o.UnitClassType
UNION ALL
SELECT '8. Unique building', b.Type, y.Yield || ' ' || y.YieldType
FROM civ
LEFT JOIN Civilization_BuildingClassOverrides AS o ON o.CivilizationType = civ.Type
LEFT JOIN Buildings AS b ON b.Type = o.BuildingType AND b.BuildingClass = o.BuildingClassType
LEFT JOIN Building_YieldChanges AS y ON y.BuildingType = b.Type;`,
	},
];
