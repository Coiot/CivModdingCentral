import { ARTICLES } from "./reference-data.js";

// Keep game data out of the initial bundle and resolve the gallery paths
// on the current site's origin for the editor's URL fields.
export async function loadCivilizationPresets(origin = location.origin) {
  const { default: presets } = await import("./civilizationPresetData.js");
  return Object.entries(presets).map(([id, preset]) => {
    const data = { ...preset };
    const article = ARTICLES[data.civName];
    if (article?.overview) data.entryText = article.overview;
    if (article?.biography) data.leaderEntryText = article.biography;
    for (const key of Object.keys(data)) {
      if (key.endsWith("Url")) data[key] = new URL(data[key], origin).href;
    }
    return { id, name: data.civName, data };
  });
}
