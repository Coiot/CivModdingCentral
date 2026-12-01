import { groupPediaCategories, slugifyPediaValue } from "../utils/moddedCivsPedia.js";
import { sortPediaEntries } from "../utils/pediaSorting.js";

// The catalog and the original static sitemap filtered raw wiki categories
// differently. Keep previously shareable URLs alongside the browsable groups.
export function pediaSeoCategories(entries, collections, authorNames) {
	const browsable = groupPediaCategories(entries);
	const excluded = new Set([
		"all-civilizations", ...browsable.map(group => group.id),
		...authorNames.map(slugifyPediaValue),
		...collections.flatMap(group => [group.title, ...(group.aliases || [])].map(slugifyPediaValue)),
	]);
	const legacy = new Map();
	for (const entry of entries) {
		for (const title of new Set(entry.categories || [])) {
			const id = slugifyPediaValue(title);
			if (!id || excluded.has(id)) continue;
			if (!legacy.has(id)) legacy.set(id, { id, title, entries: [] });
			legacy.get(id).entries.push(entry);
		}
	}
	return [...browsable, ...Array.from(legacy.values(), group => ({ ...group, entries: sortPediaEntries(group.entries) }))];
}
