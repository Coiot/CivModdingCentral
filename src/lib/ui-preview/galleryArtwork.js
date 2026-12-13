import { galleryResults, indexGalleryEntry } from "../data/gameArtGallery.js";

const unitPortrait = entry => entry.category === "Icons" && (entry.section === "Units" || entry.group === "Great people");
const unitFlag = entry => entry.category === "Alpha masks" && entry.id.includes("UNIT_FLAG");
const civilianUnit = entry => ["Civilian units", "Great people"].includes(entry.group)
  || /^UNIT_(?:GREAT_\w+|ARTIST|ENGINEER|MERCHANT|MUSICIAN|SCIENTIST|WRITER|WORKER|WORKBOAT|CARAVAN|CARGO_SHIP)$/.test(entry.gameType);
const compatible = {
  iconUrl: entry => entry.group === "Civilizations",
  alphaIconUrl: entry => entry.group === "Civilization emblems",
  leaderPortraitUrl: entry => entry.group === "Leaders",
  leaderArtUrl: entry => entry.category === "Leader scenes",
  dawnArtUrl: entry => entry.group === "Dawn of Man",
  mapArtUrl: entry => entry.group === "Civilization maps",
  unitArtUrl: unitPortrait,
  unitFlagUrl: unitFlag,
  // Some civilizations have a second unique unit or tile improvement.
  buildingArtUrl: entry => unitPortrait(entry) || entry.section === "Buildings & wonders"
    || entry.group === "Tile improvements & routes",
  technologyArtUrl: entry => entry.group === "Technologies",
  policyArtUrl: entry => entry.group === "Social policies" && entry.variant === "Standard",
  adoptedPolicyArtUrl: entry => entry.group === "Social policies" && entry.variant === "Adopted",
  religionArtUrl: entry => entry.group === "Religions",
  notificationArtUrl: entry => entry.group === "Notifications" && entry.width === entry.height
    && !/glow|shine|frame|mask|glass|spin|animation/i.test(entry.name),
  wonderIconUrl: entry => entry.group === "World wonders",
  wonderArtUrl: entry => entry.group === "Wonder illustrations",
  strategicUnitUrl: entry => entry.group === "Strategic map · Units",
  strategicImprovementUrl: entry => entry.group === "Strategic map · Improvements",
};

const galleryImage = /^\/gallery-assets\/images\/[a-f0-9]{20}\.png$/;
let catalog;

// Every image field in the editor shares this on-demand request. A failed
// request clears the cache so Retry can recover without reloading the editor.
export function loadGalleryArtwork() {
  catalog ??= fetch("/gallery-assets/manifest.json").then(async response => {
    if (!response.ok) throw new Error("Gallery unavailable");
    const entries = await response.json();
    return entries.filter(entry => galleryImage.test(entry.url) && galleryImage.test(entry.thumbnail))
      .map(indexGalleryEntry);
  }).catch(error => {
    catalog = undefined;
    throw error;
  });
  return catalog;
}

export function matchingArtwork(entries, key, search = "", civilian = false) {
  if (!Object.hasOwn(compatible, key)) return [];
  let choices = entries.filter(compatible[key]);
  if (civilian && (key === "unitArtUrl" || key === "unitFlagUrl")) choices = choices.filter(civilianUnit);
  return galleryResults(choices, { category: "All art", search });
}
