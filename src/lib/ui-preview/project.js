import { ARTICLES } from "./reference-data.js";
import { civIconMode } from "./civ-icons.js";
import { DEFAULT_DATA } from "./metadata.js";
import { resolveFandomImageUrl } from "../utils/fandomImages.js";

export const RESOLUTIONS = ["1280x720", "1366x768", "1920x1080", "1920x1200", "2560x1080", "2560x1440", "3440x1440"];
export const DEFAULT_RESOLUTION = "1920x1080";

export function newProject(preset) {
  return {
    preset: preset?.id ?? "",
    baseline: preset?.data ?? {},
    shared: {},
    screens: {},
    states: {},
    resolution: DEFAULT_RESOLUTION,
  };
}

// A screen reset can override shared values on just one screen. The next
// deliberate change to a shared field reunites it across all previews.
const shared = new Set([
  "civName", "leaderName", "abilityName", "abilityText", "iconUrl", "alphaIconUrl",
  "leaderPortraitUrl", "leaderArtUrl", "primaryColor", "iconColor", "mapArtUrl",
  "unitName", "buildingName", "unitArtUrl", "buildingArtUrl", "cityName",
]);
function isShared(id, key) {
  if (id === "civilian-unit" && key === "unitArtUrl") return false;
  if (id === "city-banner" && key === "buildingArtUrl") return false;
  return shared.has(key);
}

export function screenDefaults(project, id) {
  const data = { ...DEFAULT_DATA, ...project.baseline };
  if (id === "civilopedia" && !project.baseline.leaderEntryText) {
    data.leaderEntryText = ARTICLES[data.civName]?.biography ?? "";
  }
  if (id === "technology-tree") data.baseTechnologyName = data.technologyName;
  if (id === "city-banner" && data.productionBuildingArtUrl) {
    data.buildingArtUrl = data.productionBuildingArtUrl;
    data.buildingName = data.productionBuildingName;
  }
  if (id === "civilian-unit") {
    data.unitArtUrl = data.civilianArtUrl ?? "";
    data.unitFlagUrl = data.civilianFlagUrl ?? "";
    data.movement = data.civilianMovement ?? DEFAULT_DATA.movement;
  }
  return data;
}

export function screenData(project, id) {
  const defaults = screenDefaults(project, id);
  const data = { ...defaults };
  for (const [key, value] of Object.entries(project.shared)) {
    if (isShared(id, key)) data[key] = value;
  }
  Object.assign(data, project.screens[id]);
  data.civIconMode = civIconMode(data, defaults);
  return data;
}

export function resolveArtwork(data) {
  const resolved = { ...data };
  for (const [key, value] of Object.entries(data)) {
    if (key.endsWith("Url") && value) resolved[key] = resolveFandomImageUrl(value);
  }
  return resolved;
}

export function editScreen(project, id, patch) {
  const screens = { ...project.screens };
  const common = { ...project.shared };
  for (const [key, value] of Object.entries(patch)) {
    if (isShared(id, key)) {
      common[key] = value;
      for (const [other, overrides] of Object.entries(screens)) {
        if (key in overrides && isShared(other, key)) {
          screens[other] = { ...overrides };
          delete screens[other][key];
        }
      }
    } else {
      screens[id] = { ...screens[id], [key]: value };
    }
  }
  return { ...project, shared: common, screens };
}

export function resetScreen(project, id) {
  const defaults = screenDefaults(project, id);
  const overrides = {};
  for (const key of Object.keys(project.shared)) {
    if (isShared(id, key)) overrides[key] = defaults[key];
  }
  const states = { ...project.states };
  delete states[id];
  return { ...project, states, screens: { ...project.screens, [id]: overrides } };
}

export function history(initial = newProject()) {
  return { current: initial, previous: [], next: [] };
}

export function change(stack, current, field = "", time = Date.now()) {
  const merge = field && stack.field === field && time - stack.time < 650;
  const previous = merge ? stack.previous : [...stack.previous.slice(-49), stack.current];
  return { current, previous, next: [], field, time };
}

export function step(stack, redo = false) {
  const [source, target] = redo ? ["next", "previous"] : ["previous", "next"];
  if (!stack[source].length) return stack;
  return {
    current: stack[source].at(-1),
    [source]: stack[source].slice(0, -1),
    [target]: [...stack[target], stack.current],
  };
}
