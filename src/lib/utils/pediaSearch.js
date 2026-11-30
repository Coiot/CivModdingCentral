import { normalizeSearchText } from "./searchText.js";

export function entrySearchText(entry) {
	return normalizeSearchText(
		[
			entry.title,
			entry.leader,
			...(entry.authors || []),
			entry.summary,
			entry.identity?.culture,
			entry.identity?.capital,
			...(entry.categories || []),
			...(entry.credits || []).map((credit) => `${credit.name} ${credit.role}`),
			...(entry.uniques || []).map((unique) => `${unique.name} ${unique.replaces} ${unique.body} ${(unique.bullets || []).join(" ")}`),
		].join(" "),
	);
}
