import { normalizeSearchText } from "./searchText.js";
import { readerVersionLabels, viewPediaVersion } from "./pediaVersions.js";

function searchFields(entry, label) {
	const primary = [
		entry.title, entry.leader, ...(entry.authors || []),
		...(entry.uniques || []).flatMap(u => [u.name, u.replaces]),
		label,
	];
	const secondary = [
		entry.summary, entry.identity?.culture, entry.identity?.capital, ...(entry.categories || []),
		...(entry.collections || []).map(c => c.title),
		...(entry.credits || []).map(c => [c.name, c.role].filter(Boolean).join(" ")),
		...(entry.uniques || []).flatMap(u => [u.body, ...(u.bullets || [])]),
	];
	return [primary, secondary].flatMap((group, priority) => group.filter(Boolean)
		.map(text => ({ text, priority, key: normalizeSearchText(text) })));
}

// Keep versions separate so a match can link to exactly the content that matched.
export function indexPediaEntry(entry) {
	const versions = readerVersionLabels(entry.versionSet);
	return (versions.length ? versions : [""]).map(label => {
		const view = viewPediaVersion(entry, label);
		const fields = searchFields(view, label);
		return { entry, view, label, fields };
	});
}

export function entrySearchText(entry) {
	return indexPediaEntry(entry).flatMap(row => row.fields.map(field => field.key)).join(" ");
}

export function findPediaMatch(versions, query, author = "") {
	let best = null;
	for (const row of versions) {
		if (author && row.view.authors?.length && !row.view.authors.some(value => normalizeSearchText(value) === author)) continue;
		if (!query) return row;
		// A name on another version takes precedence over a mention in shared prose.
		for (const field of row.fields) {
			if (!field.key.includes(query)) continue;
			const rank = 2 * field.priority + Number(field.key !== query);
			if (!best || rank < best.rank) best = { ...row, matched: field.text, rank };
			if (rank === 0) return best;
		}
	}
	return best;
}

// Translate a normalized match back to the original spelling, including combining accents.
export function highlightPediaMatch(value, query, excerpt = false) {
	const text = String(value || "");
	if (!query) return [text];
	const start = normalizeSearchText(text).indexOf(query);
	if (start < 0) return [text];
	const offsets = [];
	let index = 0;
	let separator = false;
	for (const part of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
		const key = normalizeSearchText(part[0]);
		if (!key) {
			separator = index > 0;
			continue;
		}
		if (separator) offsets[index++] = part.index - 1;
		separator = false;
		for (let i = 0; i < key.length; i++) offsets[index++] = part.index;
		if (index >= start + query.length) {
			const from = offsets[start] ?? 0;
			const to = part.index + part[0].length;
			return [
				excerpt && from > 55 ? "…" + text.slice(from - 50, from) : text.slice(0, from),
				text.slice(from, to),
				excerpt && text.length - to > 75 ? text.slice(to, to + 70) + "…" : text.slice(to),
			];
		}
	}
	return [text];
}
