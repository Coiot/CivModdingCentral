import { normalizeSearchText } from "./searchText.js";

// Keep the picker ordered by the art needed for a civilization mod. Each
// type has one example, even when a search matches many related textures.
const morocco = "CIVILIZATION_MOROCCO";
const leader = "LEADER_AHMAD_ALMANSUR";
const unit = "UNIT_BERBER_CAVALRY";
const improvement = "IMPROVEMENT_KASBAH";
const types = [
  { label: "Civilization icon", category: "Icons", group: "Civilizations", example: morocco },
  { label: "Civilization alpha", category: "Alpha masks", group: "Civilization emblems", example: morocco },
  { label: "Leader portrait", category: "Icons", group: "Leaders", example: leader },
  { label: "Leader scene", category: "Leader scenes", example: leader, aliases: "leaderscene diplomacy" },
  { label: "Civilization map", category: "Artwork", group: "Civilization maps", example: morocco },
  { label: "Dawn of Man", category: "Artwork", group: "Dawn of Man", example: morocco, aliases: "dom loading screen" },
  { label: "Unit portrait", category: "Icons", section: "Units", example: unit, aliases: "unit icon" },
  { label: "Unit flag", category: "Alpha masks", example: unit },
  { label: "Building icon", category: "Icons", group: "Buildings", example: "BUILDING_BAZAAR" },
  { label: "Improvement icon", category: "Icons", group: "Tile improvements & routes", example: improvement },
  { label: "Unit strategic view", category: "Interface", group: "Strategic map · Units", example: unit },
  { label: "Improvement strategic view", category: "Interface", group: "Strategic map · Improvements", example: improvement },
];

function family(type) {
  if (type.category === "Interface") return "Strategic view";
  if (type.category === "Artwork" || type.category === "Leader scenes") return "Screens";
  return type.category;
}

export const stockCategories = ["All types", ...new Set(types.map(family))];

export function indexStockArtwork(gallery) {
  const playable = new Set(gallery.filter(e => e.category === "Leader scenes").map(e => e.civilization));
  const eligible = gallery.filter(e => e.origin !== "Scenario" && e.gameType && e.width && e.height
    && e.id && e.name && (!e.gameType.startsWith("CIVILIZATION_") || playable.has(e.civilization)));
  return types.map(type => {
    const prefix = type.example.split("_")[0] + "_";
    const examples = eligible.filter(e => e.category === type.category && e.gameType.startsWith(prefix)
      && (!type.group || e.group === type.group) && (!type.section || e.section === type.section));
    examples.sort((a,b) => Number(b.gameType === type.example) - Number(a.gameType === type.example));
    return {
      category: family(type),
      examples: examples.map(e => ({
        ...e, label: type.label,
        searchText: [e.searchText, normalizeSearchText(type.label + " " + (type.aliases || "")), e.width + "x" + e.height].join(" "),
      })),
    };
  });
}

export function stockArtworkResults(index, category, search) {
  const term = normalizeSearchText(search.replace(/(\d)\s*[x×]\s*(\d)/gi, "$1x$2"));
  const words = term.split(" ").filter(Boolean);
  const results = [];
  for (const type of index) {
    if (category !== "All types" && category !== type.category) continue;
    const matches = type.examples.filter(e => words.every(word => e.searchText.includes(word)));
    const exact = term && matches.find(e => normalizeSearchText(e.name) === term || normalizeSearchText(e.source) === term);
    if (matches.length) results.push(exact || matches[0]);
  }
  return results;
}
