import { civilizationExamples } from "./schemaCivilizationExamples.js";

// Each check is separate from the SQL a modder will copy.
export const generalSqlExamples = [
	{
		id: "units-by-era",
		table: "Units",
		group: "Look up game data",
		label: "Find units unlocked by Ancient techs",
		hint: "Change ERA_ANCIENT to another era. Joining on DefaultUnit skips unique replacements and barbarian variants.",
		script: `SELECT u.Type, u.Cost, u.PrereqTech
FROM Units AS u
JOIN UnitClasses AS c ON c.DefaultUnit = u.Type
JOIN Technologies AS t ON t.Type = u.PrereqTech
WHERE t.Era = 'ERA_ANCIENT'
ORDER BY u.Cost, u.Type;`,
	},
	{
		id: "unique-units",
		table: "Civilization_UnitClassOverrides",
		group: "Look up game data",
		label: "Find Rome’s unique units",
		hint: "Look up which standard units the Ballista and Legion replace. Swap in another civilization’s Type to check its overrides.",
		script: `SELECT o.UnitType, c.DefaultUnit AS Replaces
FROM Civilization_UnitClassOverrides AS o
JOIN UnitClasses AS c ON c.Type = o.UnitClassType
WHERE o.CivilizationType = 'CIVILIZATION_ROME'
  AND o.UnitType IS NOT NULL
ORDER BY o.UnitType;`,
	},
	{
		id: "leader-trait",
		table: "Civilization_Leaders",
		group: "Look up game data",
		label: "Trace a civilization to its trait",
		hint: "Follow Egypt’s leader to the trait key you would use in a mod. The two tables use different names for the leader column.",
		script: `SELECT c.CivilizationType, c.LeaderheadType, t.TraitType
FROM Civilization_Leaders AS c
JOIN Leader_Traits AS t ON t.LeaderType = c.LeaderheadType
WHERE c.CivilizationType = 'CIVILIZATION_EGYPT';`,
	},
	{
		id: "archer-cost",
		table: "Units",
		group: "Change existing values",
		label: "Change Archer cost",
		hint: "Raise production cost from 40 to 45. Filtering by Type leaves unique Archers alone. Use SET Cost = 45 for a fixed price.",
		script: `UPDATE Units
SET Cost = Cost + 5
WHERE Type = 'UNIT_ARCHER';`,
		check: `SELECT Type, Cost FROM Units
WHERE Type = 'UNIT_ARCHER';`,
	},
	{
		id: "granary-wheat",
		table: "Building_ResourceYieldChanges",
		group: "Change existing values",
		label: "Boost Wheat at the Granary",
		hint: "Match the building, resource and yield together. Wheat gains one Food while Bananas and Deer stay at one.",
		script: `UPDATE Building_ResourceYieldChanges
SET Yield = Yield + 1
WHERE BuildingType = 'BUILDING_GRANARY'
  AND ResourceType = 'RESOURCE_WHEAT'
  AND YieldType = 'YIELD_FOOD';`,
		check: `SELECT ResourceType, Yield AS Food
FROM Building_ResourceYieldChanges
WHERE BuildingType = 'BUILDING_GRANARY'
  AND YieldType = 'YIELD_FOOD'
ORDER BY ResourceType;`,
	},
	{
		id: "mine-production",
		table: "Improvement_TechYieldChanges",
		group: "Change existing values",
		label: "Improve Mines at Chemistry",
		hint: "Set the extra Production from Chemistry to two. The Mine’s base yield and the bonuses for Quarries and Manufactories stay the same.",
		script: `UPDATE Improvement_TechYieldChanges
SET Yield = 2
WHERE ImprovementType = 'IMPROVEMENT_MINE'
  AND TechType = 'TECH_CHEMISTRY'
  AND YieldType = 'YIELD_PRODUCTION';`,
		check: `SELECT ImprovementType, Yield AS ExtraProduction
FROM Improvement_TechYieldChanges
WHERE TechType = 'TECH_CHEMISTRY'
  AND YieldType = 'YIELD_PRODUCTION'
ORDER BY ImprovementType;`,
	},
	{
		id: "wonder-bonus",
		table: "Traits",
		group: "Change existing values",
		label: "Adjust Egypt’s wonder bonus",
		hint: "Raise the wonder production bonus from 20% to 25%. This changes every leader with this trait. Update the ability text separately.",
		script: `UPDATE Traits
SET WonderProductionModifier = 25
WHERE Type = 'TRAIT_WONDER_BUILDER';`,
		check: `SELECT Type, WonderProductionModifier
FROM Traits
WHERE Type = 'TRAIT_WONDER_BUILDER';`,
	},
	{
		id: "policy-faith",
		table: "Policy_BuildingClassYieldChanges",
		group: "Change existing values",
		label: "Boost Faith from Organized Religion",
		hint: "Use IN to adjust two building classes at once. Organized Religion now gives two extra Faith to Shrines and Temples, including their replacements.",
		script: `UPDATE Policy_BuildingClassYieldChanges
SET YieldChange = 2
WHERE PolicyType = 'POLICY_ORGANIZED_RELIGION'
  AND BuildingClassType IN ('BUILDINGCLASS_SHRINE', 'BUILDINGCLASS_TEMPLE')
  AND YieldType = 'YIELD_FAITH';`,
		check: `SELECT BuildingClassType, YieldChange AS ExtraFaith
FROM Policy_BuildingClassYieldChanges
WHERE PolicyType = 'POLICY_ORGANIZED_RELIGION'
  AND YieldType = 'YIELD_FAITH'
ORDER BY BuildingClassType;`,
	},
	{
		id: "barbarian-xp",
		table: "Defines",
		group: "Change existing values",
		label: "Raise the barbarian XP cap",
		hint: "Raise the experience cap for fighting barbarians from 30 to 60. Global settings in Defines use Name as their key.",
		script: `UPDATE Defines
SET Value = 60
WHERE Name = 'BARBARIAN_MAX_XP_VALUE';`,
		check: `SELECT Name, Value FROM Defines
WHERE Name = 'BARBARIAN_MAX_XP_VALUE';`,
	},
	{
		id: "warrior-promotion",
		table: "Unit_FreePromotions",
		group: "Add or remove effects",
		label: "Give Warriors Drill I",
		hint: "Grant a free melee promotion. NOT EXISTS prevents duplicates if another mod already grants this promotion.",
		script: `INSERT INTO Unit_FreePromotions (UnitType, PromotionType)
SELECT 'UNIT_WARRIOR', 'PROMOTION_DRILL_1'
WHERE NOT EXISTS (
    SELECT 1 FROM Unit_FreePromotions
    WHERE UnitType = 'UNIT_WARRIOR'
      AND PromotionType = 'PROMOTION_DRILL_1'
);`,
		check: `SELECT UnitType, PromotionType FROM Unit_FreePromotions
WHERE UnitType = 'UNIT_WARRIOR'
ORDER BY PromotionType;`,
	},
	{
		id: "free-tech",
		table: "Civilization_FreeTechs",
		group: "Add or remove effects",
		label: "Start Rome with Mining",
		hint: "Add Mining alongside Rome’s starting Agriculture. Use a civilization key and a technology key in both parts of the insert.",
		script: `INSERT INTO Civilization_FreeTechs (CivilizationType, TechType)
SELECT 'CIVILIZATION_ROME', 'TECH_MINING'
WHERE NOT EXISTS (
    SELECT 1 FROM Civilization_FreeTechs
    WHERE CivilizationType = 'CIVILIZATION_ROME'
      AND TechType = 'TECH_MINING'
);`,
		check: `SELECT CivilizationType, TechType FROM Civilization_FreeTechs
WHERE CivilizationType = 'CIVILIZATION_ROME'
ORDER BY TechType;`,
	},
	{
		id: "library-culture",
		table: "Building_YieldChanges",
		group: "Add or remove effects",
		label: "Add Culture to the Library class",
		hint: "Select by building class to include the Paper Maker and Royal Library. Skip any building that already has a flat Culture yield.",
		script: `INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)
SELECT b.Type, 'YIELD_CULTURE', 1
FROM Buildings AS b
WHERE b.BuildingClass = 'BUILDINGCLASS_LIBRARY'
  AND NOT EXISTS (
      SELECT 1 FROM Building_YieldChanges AS y
      WHERE y.BuildingType = b.Type
        AND y.YieldType = 'YIELD_CULTURE'
  );`,
		check: `SELECT b.Type, COALESCE(y.Yield, 0) AS Culture
FROM Buildings AS b
LEFT JOIN Building_YieldChanges AS y
  ON y.BuildingType = b.Type AND y.YieldType = 'YIELD_CULTURE'
WHERE b.BuildingClass = 'BUILDINGCLASS_LIBRARY'
ORDER BY b.Type;`,
	},
	{
		id: "swordsman-iron",
		table: "Unit_ResourceQuantityRequirements",
		group: "Add or remove effects",
		label: "Remove the Swordsman’s Iron requirement",
		hint: "Delete only the Swordsman’s Iron row. A LEFT JOIN keeps the unit visible with zero Iron so you can check that the Legion still needs one.",
		script: `DELETE FROM Unit_ResourceQuantityRequirements
WHERE UnitType = 'UNIT_SWORDSMAN'
  AND ResourceType = 'RESOURCE_IRON';`,
		check: `SELECT u.Type, COALESCE(r.Cost, 0) AS IronRequired
FROM Units AS u
LEFT JOIN Unit_ResourceQuantityRequirements AS r
  ON r.UnitType = u.Type AND r.ResourceType = 'RESOURCE_IRON'
WHERE u.Class = 'UNITCLASS_SWORDSMAN'
ORDER BY u.Type;`,
	},
	{
		id: "rome-bowman",
		table: "Civilization_UnitClassOverrides",
		group: "Reuse existing game data",
		label: "Give Rome the Babylonian Bowman",
		hint: "Look up the unit’s class to replace Rome’s Archer. Keep any existing override for that class. For a custom unit, load its Units row first.",
		script: `INSERT INTO Civilization_UnitClassOverrides
    (CivilizationType, UnitClassType, UnitType)
SELECT 'CIVILIZATION_ROME', u.Class, u.Type
FROM Units AS u
WHERE u.Type = 'UNIT_BABYLONIAN_BOWMAN'
  AND NOT EXISTS (
      SELECT 1 FROM Civilization_UnitClassOverrides AS o
      WHERE o.CivilizationType = 'CIVILIZATION_ROME'
        AND o.UnitClassType = u.Class
  );`,
		check: `SELECT UnitClassType, UnitType
FROM Civilization_UnitClassOverrides
WHERE CivilizationType = 'CIVILIZATION_ROME'
ORDER BY UnitClassType;`,
	},
	{
		id: "copy-yields",
		table: "Building_ResourceYieldChanges",
		group: "Reuse existing game data",
		label: "Copy Granary bonuses to the Water Mill",
		hint: "Copy every resource bonus in one statement. The Granary keeps its bonuses, so a city with both buildings can benefit from both.",
		script: `INSERT INTO Building_ResourceYieldChanges
    (BuildingType, ResourceType, YieldType, Yield)
SELECT 'BUILDING_WATERMILL', g.ResourceType, g.YieldType, g.Yield
FROM Building_ResourceYieldChanges AS g
WHERE g.BuildingType = 'BUILDING_GRANARY'
  AND NOT EXISTS (
      SELECT 1 FROM Building_ResourceYieldChanges AS w
      WHERE w.BuildingType = 'BUILDING_WATERMILL'
        AND w.ResourceType = g.ResourceType
        AND w.YieldType = g.YieldType
  );`,
		check: `SELECT ResourceType, YieldType, Yield
FROM Building_ResourceYieldChanges
WHERE BuildingType = 'BUILDING_WATERMILL'
ORDER BY ResourceType, YieldType;`,
	},
];

export const sqlExamples = [...civilizationExamples, ...generalSqlExamples];
