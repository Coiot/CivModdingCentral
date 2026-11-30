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
  dawnText: "Blessings be upon you, honorable and righteous Emperor of Ethiopia, Haile Selassie. Your legacy as one of Ethiopia's greatest rulers, and as the spiritual leader to the Rastafarian movement, is outshone only by the influence you had on diplomacy and political cooperation throughout the world. In introducing Ethiopia's first written constitution, you planted the seeds of democracy that would take root over the coming years, and your infinitely wise grasp of global affairs secured Ethiopia's place as a charter member of the United Nations. Spearheading efforts to reform and modernize the nation during your reign, you changed the course of Ethiopian history forever.[NEWLINE][NEWLINE]Revered king, your composed demeanor once protected the people from the many conflicts that plague the nations of men, and the kingdom looks to you to assure peace once again. Will you lead the people with courage and authority, moving forward into a new age? Will you build a civilization that stands the test of time?",
  diplomacyText: "A thousand welcomes to our fair nation.  I am Haile Selassie, the Ras Tafari Makonnen and Emperor of Ethiopia, your humble servant.",
});

export const FIELDS = Object.freeze({
  civName: text("civName", "Civilization"), leaderName: text("leaderName", "Leader"),
  abilityName: text("abilityName", "Unique ability"), abilityText: text("abilityText", "Ability description", "textarea"),
  cityName: text("cityName", "City name"), population: number("population", "Population", 1, 999),
  cityStrength: number("cityStrength", "City strength", 0, 999),
  strength: number("strength", "Combat strength", 0, 999), hp: number("hp", "Health (%)"),
  primaryColor: text("primaryColor", "Background (player secondary)", "color"), iconColor: text("iconColor", "Emblem (player primary)", "color"),
  iconUrl: text("iconUrl", "Civilization icon (colored)", "image"), alphaIconUrl: text("alphaIconUrl", "Diplomacy emblem", "image"),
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
  dawnText: text("dawnText", "Dawn of Man narration", "textarea"), diplomacyText: text("diplomacyText", "Leader speech", "textarea"),
});

const identity = ["civName", "leaderName", "abilityName", "abilityText", "iconUrl", "unitArtUrl", "buildingArtUrl"];
const colors = ["primaryColor", "iconColor"];
const definition = (id, label, keys, states) => ({
  id, label, fields: keys.map(key => FIELDS[key]), states,
  defaults: DEFAULT_DATA,
  defaultState: Object.fromEntries(states.map(state => [state.key, state.default])),
});

export const SCREEN_DEFINITIONS = [
  definition("select-civilization", "Select Civilization", [...identity, "leaderPortraitUrl"], [choice("interaction", "Row state", ["normal", "hover"])]),
  definition("game-setup", "Game Setup", [...identity, "leaderPortraitUrl", "mapArtUrl"], [choice("interaction", "Civilization row", ["normal", "hover"])]),
  definition("city-banner", "City Banner", ["cityName", "population", "cityStrength", "hp", ...colors, "iconUrl", "buildingArtUrl", "productionTurns", "growthTurns", "growthProgress", "productionProgress"], [choice("ownership", "Ownership", ["own", "foreign"]), choice("capital", "Capital", ["yes", "no"]), choice("garrison", "Garrison", ["no", "yes"]), religionChoice, choice("rangedStrike", "Ranged strike", ["no", "yes"]), choice("interaction", "Banner state", ["normal", "hover"])]),
  definition("combat-unit", "Combat Unit", ["unitName", "strength", "hp", "movement", "rangedStrength", "experience", "nextLevelExperience", ...colors, "unitArtUrl", "unitFlagUrl"], [choice("panelSize", "Panel size", ["normal", "small"]), choice("activity", "Activity", ["ready", "out-of-moves"]), choice("secondary", "Secondary actions", ["closed", "open"])]),
  definition("civilian-unit", "Civilian Unit", ["civilianName", "hp", "movement", ...colors, "unitArtUrl", "unitFlagUrl"], [choice("panelSize", "Panel size", ["normal", "small"]), choice("activity", "Activity", ["ready", "out-of-moves"])]),
  definition("dawn-of-man", "Dawn of Man / LoadScreen", [...identity, "unitName", "buildingName", "dawnArtUrl", "dawnText"], [choice("phase", "Load state", ["loading", "ready"])]),
  definition("diplomacy", "Static Diplomacy", ["civName", "leaderName", "diplomacyText", "leaderArtUrl", "alphaIconUrl", ...colors], [choice("mood", "Mood", ["neutral", "friendly", "guarded", "hostile", "afraid"]), choice("relationship", "Relationship", ["peace", "war"])]),
];

export const SCREENS = SCREEN_DEFINITIONS;
export const STATE_CHOICES = Object.fromEntries(SCREEN_DEFINITIONS.map(screen => [screen.id, screen.states]));
