import { ARTICLES } from "./reference-data.js";

const text = (key, label, type = "text") => ({ key, label, type });
const number = (key, label, min = 0, max = 100) => ({ key, label, type: "number", min, max });
const choice = (key, label, values, initial = values[0]) => ({
  key, label, options: values.map(value => ({ value, label: value.replaceAll("-", " ") })), default: initial,
});

// BNW Civ5Religions.xml portrait indices in RELIGION_ATLAS_WHITE.
export const RELIGION_PORTRAITS = Object.freeze({
  buddhism: 0, christianity: 1, confucianism: 2, hinduism: 3, islam: 4,
  judaism: 5, shinto: 6, sikhism: 7, taoism: 8, tengriism: 9,
  zoroastrianism: 10, orthodoxy: 12, protestantism: 13,
});
export const religionLabel = value => ({ christianity: "Catholicism", orthodoxy: "Eastern Orthodoxy" })[value] ?? value[0].toUpperCase() + value.slice(1);
const religionChoice = {
  key: "religion", label: "Religion", default: "buddhism",
  options: [...Object.keys(RELIGION_PORTRAITS), "none"].map(value => ({
    value, label: religionLabel(value),
  })),
};

export const DEFAULT_DATA = Object.freeze({
  civName: "Ethiopia", leaderName: "Haile Selassie", abilityName: "Spirit of Adwa",
  abilityText: "Combat bonus (+20%) when fighting units from a Civilization with more Cities than Ethiopia.",
  cityName: "Addis Ababa", population: 5, cityStrength: 24, strength: 34, hp: 100,
  primaryColor: "#02280f", iconColor: "#ff2e2e",
  iconUrl: "", alphaIconUrl: "", leaderPortraitUrl: "", leaderArtUrl: "", dawnArtUrl: "", unitArtUrl: "", buildingArtUrl: "", unitFlagUrl: "", mapArtUrl: "",
  unitName: "Mehal Sefari", civilianName: "Worker", buildingName: "Stele",
  movement: "2/2", rangedStrength: 0, experience: 15, nextLevelExperience: 30,
  productionTurns: 4, growthTurns: 6,
  growthProgress: 0.5, productionProgress: 0.4,
  leaderEntryText: ARTICLES.Ethiopia.biography, entryText: ARTICLES.Ethiopia.overview,
  technologyName: "Rifling", technologyArtUrl: "", productionCost: 225, secondUniqueCost: 40,
  policyName: "Aristocracy", policyText: "+15% [ICON_PRODUCTION] Production when building Wonders. Gain 1 [ICON_HAPPINESS_1] Happiness for every 10 citizens in a city.",
  policyArtUrl: "", adoptedPolicyArtUrl: "", religionDate: "400 BC", religionName: "Eastern Orthodoxy", religionArtUrl: "",
  notificationName: "City growth", notificationText: "A new citizen is ready to work a tile. Open the city to review your assignments.", notificationArtUrl: "",
  wonderQuote: "[NEWLINE]\"Justice is an unassailable fortress, built on the brow of a mountain which cannot be overthrown by the violence of torrents, nor demolished by the force of armies.\"[NEWLINE]- Joseph Addison",
  wonderIconUrl: "", wonderName: "Alhambra", wonderText: "All newly-trained non-air Units in this City receive the [COLOR_POSITIVE_TEXT]Drill I[ENDCOLOR] Promotion, improving [ICON_STRENGTH] combat strength when fighting in [COLOR_POSITIVE_TEXT]ROUGH[ENDCOLOR] Terrain. Provides a free Castle in the city in which it is built. Boosts city [ICON_CULTURE] Culture output by 20%.", wonderArtUrl: "",
  strategicUnitUrl: "", strategicImprovementUrl: "", improvementName: "Farm", score: 584,
  dawnText: "Blessings be upon you, honorable and righteous Emperor of Ethiopia, Haile Selassie. Your legacy as one of Ethiopia's greatest rulers, and as the spiritual leader to the Rastafarian movement, is outshone only by the influence you had on diplomacy and political cooperation throughout the world. In introducing Ethiopia's first written constitution, you planted the seeds of democracy that would take root over the coming years, and your infinitely wise grasp of global affairs secured Ethiopia's place as a charter member of the United Nations. Spearheading efforts to reform and modernize the nation during your reign, you changed the course of Ethiopian history forever.[NEWLINE][NEWLINE]Revered king, your composed demeanor once protected the people from the many conflicts that plague the nations of men, and the kingdom looks to you to assure peace once again. Will you lead the people with courage and authority, moving forward into a new age? Will you build a civilization that stands the test of time?",
  diplomacyText: "A thousand welcomes to our fair nation.  I am Haile Selassie, the Ras Tafari Makonnen and Emperor of Ethiopia, your humble servant.",
});

export const FIELDS = Object.freeze({
  civName: text("civName", "Civilization"), leaderName: text("leaderName", "Leader"),
  abilityName: text("abilityName", "Unique ability"), abilityText: text("abilityText", "Ability description", "textarea"),
  cityName: text("cityName", "City name"), population: number("population", "Population", 1, 999),
  cityStrength: number("cityStrength", "City strength", 0, 999),
  strength: number("strength", "Combat strength", 0, 999), hp: number("hp", "Health (%)"),
  primaryColor: text("primaryColor", "Background (player secondary)", "color"), iconColor: text("iconColor", "Alpha color (player primary)", "color"),
  iconUrl: text("iconUrl", "Civilization icon (colored)", "image"), alphaIconUrl: text("alphaIconUrl", "Civilization alpha", "image"),
  leaderPortraitUrl: text("leaderPortraitUrl", "Leader portrait", "image"), leaderArtUrl: text("leaderArtUrl", "Leader scene", "image"),
  dawnArtUrl: text("dawnArtUrl", "Dawn of Man art", "image"), unitArtUrl: text("unitArtUrl", "Unit portrait", "image"),
  buildingArtUrl: text("buildingArtUrl", "Building portrait", "image"), unitFlagUrl: text("unitFlagUrl", "Unit flag", "image"),
  mapArtUrl: text("mapArtUrl", "Civilization map art", "image"),
  unitName: text("unitName", "Combat unit"), civilianName: text("civilianName", "Civilian unit"), buildingName: text("buildingName", "Unique building"),
  movement: text("movement", "Movement"), rangedStrength: number("rangedStrength", "Ranged strength", 0, 999),
  experience: number("experience", "Experience", 0, 999), nextLevelExperience: number("nextLevelExperience", "Next level", 1, 999),
  productionTurns: number("productionTurns", "Production turns", 0, 999),
  growthTurns: number("growthTurns", "Growth turns", 0, 999), growthProgress: number("growthProgress", "Growth progress", 0, 1),
  productionProgress: number("productionProgress", "Production progress", 0, 1),
  leaderEntryText: text("leaderEntryText", "Leader biography", "textarea"), entryText: text("entryText", "Civilopedia description", "textarea"),
  technologyName: text("technologyName", "Technology"), technologyArtUrl: text("technologyArtUrl", "Technology icon", "image"),
  productionCost: number("productionCost", "Unit production cost", 1, 99999),
  secondUniqueCost: number("secondUniqueCost", "Second unique cost", 0, 99999),
  policyName: text("policyName", "Policy"), policyText: text("policyText", "Policy effect", "textarea"),
  policyArtUrl: text("policyArtUrl", "Policy icon", "image"), adoptedPolicyArtUrl: text("adoptedPolicyArtUrl", "Adopted policy icon", "image"),
  religionDate: text("religionDate", "Founding date"),
  religionName: text("religionName", "Religion name"), religionArtUrl: text("religionArtUrl", "Religion symbol", "image"),
  notificationName: text("notificationName", "Notification title"), notificationText: text("notificationText", "Notification message", "textarea"),
  notificationArtUrl: text("notificationArtUrl", "Notification icon", "image"),
  wonderIconUrl: text("wonderIconUrl", "Wonder icon", "image"), wonderQuote: text("wonderQuote", "Wonder quote", "textarea"),
  wonderName: text("wonderName", "Wonder"), wonderText: text("wonderText", "Wonder description", "textarea"),
  wonderArtUrl: text("wonderArtUrl", "Wonder illustration", "image"),
  strategicUnitUrl: text("strategicUnitUrl", "Strategic unit symbol", "image"),
  strategicImprovementUrl: text("strategicImprovementUrl", "Strategic improvement symbol", "image"),
  improvementName: text("improvementName", "Improvement"), score: number("score", "Score", 0, 999999),
  dawnText: text("dawnText", "Dawn of Man narration", "textarea"), diplomacyText: text("diplomacyText", "Leader speech", "textarea"),
});

const identity = ["primaryColor", "iconColor", "alphaIconUrl", "civName", "leaderName", "abilityName", "abilityText", "iconUrl", "unitArtUrl", "buildingArtUrl"];
const colors = ["primaryColor", "iconColor"];
const definition = (id, label, keys, states) => ({
  id, label, fields: keys.map(key => FIELDS[key]), states,
  defaults: DEFAULT_DATA,
  defaultState: Object.fromEntries(states.map(state => [state.key, state.default])),
});

export const SCREEN_DEFINITIONS = [
  definition("select-civilization", "Select Civilization", [...identity, "leaderPortraitUrl"], [choice("interaction", "Row state", ["normal", "hover"])]),
  definition("game-setup", "Game Setup", [...identity, "leaderPortraitUrl", "mapArtUrl"], [choice("interaction", "Civilization row", ["normal", "hover"])]),
  definition("city-banner", "City Banner", ["cityName", "population", "cityStrength", "hp", ...colors, "alphaIconUrl", "buildingArtUrl", "productionTurns", "growthTurns", "growthProgress", "productionProgress"], [choice("ownership", "Ownership", ["own", "foreign"]), choice("capital", "Capital", ["yes", "no"]), choice("garrison", "Garrison", ["no", "yes"]), religionChoice, choice("rangedStrike", "Ranged strike", ["no", "yes"]), choice("interaction", "Banner state", ["normal", "hover"])]),
  definition("combat-unit", "Combat Unit", ["unitName", "strength", "hp", "movement", "rangedStrength", "experience", "nextLevelExperience", ...colors, "unitArtUrl", "unitFlagUrl"], [choice("panelSize", "Panel size", ["normal", "small"]), choice("activity", "Activity", ["ready", "out-of-moves"]), choice("secondary", "Secondary actions", ["closed", "open"])]),
  definition("civilian-unit", "Civilian Unit", ["civilianName", "hp", "movement", ...colors, "unitArtUrl", "unitFlagUrl"], [choice("panelSize", "Panel size", ["normal", "small"]), choice("activity", "Activity", ["ready", "out-of-moves"])]),
  definition("dawn-of-man", "Dawn of Man / LoadScreen", [...identity, "unitName", "buildingName", "dawnArtUrl", "dawnText"], [choice("phase", "Load state", ["loading", "ready"])]),
  definition("diplomacy", "Static Diplomacy", ["civName", "leaderName", "diplomacyText", "leaderArtUrl", "alphaIconUrl", ...colors], [choice("mood", "Mood", ["neutral", "friendly", "guarded", "hostile", "afraid"]), choice("relationship", "Relationship", ["peace", "war"])]),
  definition("civilopedia", "Civilopedia Entry", [...identity, "leaderPortraitUrl", "unitName", "buildingName", "entryText", "leaderEntryText"], [choice("article", "Article", ["civilization", "leader"])]),
  definition("technology-tree", "Technology Tree", ["technologyName", "unitName", "technologyArtUrl", "unitArtUrl"], [choice("research", "Research status", ["available", "researching", "completed", "unavailable", "locked"])]),
  definition("production-menu", "Production Menu", ["population", "growthTurns", "growthProgress", "iconUrl", "alphaIconUrl", ...colors, "cityName", "unitName", "buildingName", "productionCost", "secondUniqueCost", "productionProgress", "productionTurns", "unitArtUrl", "buildingArtUrl"], [choice("production", "Selected item", ["unit", "second-unique", "choose"])]),
  definition("social-policies", "Social Policies", ["civName", "leaderName", "policyName", "policyText", "policyArtUrl", "adoptedPolicyArtUrl"], [choice("policyStatus", "Policy status", ["available", "adopted", "locked", "unopened"]), choice("policyView", "Policy view", ["standard", "advanced"]), choice("interaction", "Policy detail", ["normal", "hover"])]),
  definition("religion-selection", "Religion Selection", ["religionName", "religionDate", "religionArtUrl"], [choice("religionStatus", "Religion status", ["choose-symbol", "available", "founded", "choose-belief"])]),
  definition("leader-selection", "Leader Selection", ["leaderName", "civName", "leaderPortraitUrl", "iconUrl", "alphaIconUrl", ...colors], [choice("interaction", "Leader dropdown", ["closed", "open", "random"])]),
  definition("notifications", "Notification Panel", ["notificationName", "notificationText", "cityName", "notificationArtUrl"], [choice("display", "Notification detail", ["expanded", "compact", "hover"])]),
  definition("wonder-completion", "Wonder Completion", ["wonderName", "wonderQuote", "wonderText", "wonderArtUrl", "wonderIconUrl"], [choice("splash", "Splash timing", ["settled", "opening", "midway"])]),
  definition("strategic-map", "Strategic Map", ["cityName", "unitName", "improvementName", ...colors, "strategicUnitUrl", "strategicImprovementUrl"], [choice("icons", "Icon mode", ["all", "none", "units", "resources", "improvements"]), choice("activity", "Unit activity", ["ready", "out-of-moves"])]),
  definition("scoreboard", "Scoreboard", ["civName", "leaderName", "score", ...colors, "iconUrl", "alphaIconUrl"], [choice("player", "Player", ["met", "at-war", "local", "unmet"]), choice("opponents", "Other players", ["known", "unmet"])]),
];

export const SCREENS = SCREEN_DEFINITIONS;
export const STATE_CHOICES = Object.fromEntries(SCREEN_DEFINITIONS.map(screen => [screen.id, screen.states]));

// Ignore retired choices from drafts made with earlier preview layouts.
export function screenState(definition, saved = {}) {
  return Object.fromEntries(definition.states.map(({ key, options, default: fallback }) =>
    [key, options.some(option => option.value === saved[key]) ? saved[key] : fallback]));
}
