import { normalizeSearchText } from "./searchText.js";

function scoreItem(item, query, terms) {
	const exact = item.titleIndex === query || item.identifierIndex.includes(query);
	let coverage = 0;
	let score = 0;
	for (const term of terms) {
		if (!exact && !item.searchIndex.includes(term)) continue;
		coverage++;
		if (item.titleIndex.includes(term)) score += 18;
		if (item.keywordIndex.includes(term)) score += 14;
		if (item.subtitleIndex.includes(term)) score += 8;
	}
	if (!coverage) return null;
	if (item.titleIndex.startsWith(query)) score += 80;
	if (item.titleIndex.includes(query)) score += 55;
	if (item.keywordIndex.includes(query)) score += 35;
	if (item.subtitleIndex.includes(query)) score += 28;
	if (item.typeIndex === query) score += 18;
	return { item, exact, coverage, score: score + item.priority + item.searchBoost };
}

export function quickJumpResults(coreItems, extendedItems, rawQuery, { defaultLimit, limit, rowMin, columnMin }) {
	const query = normalizeSearchText(rawQuery);
	const tieBreak = (a, b) => b.priority - a.priority || Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title);
	if (!query) return coreItems.filter((item) => item.featured).sort(tieBreak).slice(0, defaultLimit);

	const terms = [...new Set(query.split(" "))];
	const full = [];
	const partial = [];
	for (const item of extendedItems) {
		if (item.type === "Schema Row" && query.length < rowMin) continue;
		if (item.type === "Schema Column" && query.length < columnMin) continue;
		const match = scoreItem(item, query, terms);
		if (match) (match.coverage === terms.length ? full : partial).push(match);
	}
	return (full.length ? full : partial)
		.sort((a, b) => Number(b.exact) - Number(a.exact) || b.coverage - a.coverage || b.score - a.score || tieBreak(a.item, b.item))
		.slice(0, limit)
		.map(({ item }) => item);
}
