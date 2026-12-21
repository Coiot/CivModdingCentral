import { schemaHref } from "./siteLinks.js";
import { normalizeSearchText } from "./searchText.js";

export function withSearchIndex(item) {
	const titleIndex = normalizeSearchText(item.title);
	const subtitleIndex = normalizeSearchText(item.subtitle);
	const typeIndex = normalizeSearchText(item.type);
	const keywordIndex = normalizeSearchText((item.keywords || []).join(" "));
	const searchIndex = normalizeSearchText([item.title, item.subtitle, item.type, ...(item.keywords || []), ...(item.identifiers || [])].join(" "));
	return {
		priority: 0,
		searchBoost: 0,
		featured: false,
		resultGroup: "navigate",
		...item,
		toolTerms: item.tool ? normalizeSearchText(item.tool).replace(/^\./, "").split(" ") : null,
		identifierIndex: [item.id, ...(item.identifiers || [])].filter(Boolean).map(normalizeSearchText),
		titleIndex,
		subtitleIndex,
		typeIndex,
		keywordIndex,
		searchIndex,
	};
}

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
	// "DDS unit icons" should find the preset before database rows containing .dds filenames.
	if (!exact && item.toolTerms && terms.length > 1 && coverage === terms.length) {
		const target = terms.filter(term => !item.toolTerms.includes(term.replace(/^\./, "")));
		if (target.length && target.length < terms.length) {
			const name = target.join(" ");
			score += 80;
			if (item.titleIndex === name || item.identifierIndex.includes(name)) score += 80;
			else if (item.titleIndex.includes(name)) score += 45;
		}
	}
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
	// Resolve explicit table views on demand to avoid listing every table multiple times.
	const tableView = query.match(/^(?:schema )?(.+?) (?:table )?(columns|rows|sql|relationships|companions|table)$/);
	const full = [];
	const partial = [];
	for (const item of extendedItems) {
		if (item.type === "Schema Row" && query.length < rowMin) continue;
		if (item.type === "Schema Column" && query.length < columnMin) continue;
		if (tableView && item.type === "Schema Table" && item.titleIndex === tableView[1]) {
			const tab = tableView[2] === "table" ? "rows" : tableView[2];
			const label = tab === "sql" ? "SQL" : tab[0].toUpperCase() + tab.slice(1);
			full.push({
				item: { ...item, href: schemaHref(item.title, tab), title: item.title + " · " + label },
				exact: true, coverage: terms.length, score: item.priority,
			});
			continue;
		}
		const match = scoreItem(item, query, terms);
		if (match) (match.coverage === terms.length ? full : partial).push(match);
	}
	return (full.length ? full : partial)
		.sort((a, b) => Number(b.exact) - Number(a.exact) || b.coverage - a.coverage || b.score - a.score || tieBreak(a.item, b.item))
		.slice(0, limit)
		.map(({ item }) => item);
}
