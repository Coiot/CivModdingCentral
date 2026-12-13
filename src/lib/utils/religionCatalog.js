// Stable public names stay independent of folder versions and punctuation.
const packKeys = {
	"historical-religions-complete-bnw-or-gk-v-45": "historical-religions",
	"grant-s-heathen-religions-v-1": "heathen-religions",
	"lungora-s-religions-v-1": "lungora",
	"australian-religions-v-1": "australian-religions",
	"orangechrisy-s-california-religions-v-1": "california-religions",
	"homusubi-s-japanese-religions-v-1": "japanese-religions",
	"religion-expansion-coiot-edit": "religion-expansion",
	"tibetan-choluk-pack": "tibetan-choluk",
};

export const packKey = pack => packKeys[pack.id] || pack.id;

export function religionHref(pack, religion, tab = "details") {
	const params = new URLSearchParams();
	if (!religion || pack.supplemental) params.set("pack", packKey(pack));
	if (religion) params.set("religion", religion.type);
	if (tab !== "details") params.set("tab", tab);
	return "/religion-support?" + params;
}

// Keep underscores and brackets searchable in literal game identifiers.
export function fold(value) {
	return String(value ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'");
}

export function catalogEntries(packs) {
	const types = new Set();
	return packs.flatMap(pack => pack.religions.map(religion => {
		const fields = [
			["Name", religion.name], ["Type", religion.type], ["CBRX alias", religion.cbrxType],
			["Description key", religion.descriptionKey], ["Civilopedia key", religion.civilopediaKey],
			["Icon string", religion.iconString], ["Icon atlas", religion.iconAtlas],
			["Pack", pack.title], ["Folder", pack.folderName], ["Source file", religion.sourceFile],
			...(religion.iconFiles || []).map(file => ["Icon file", file]),
			["Civilopedia", religion.civilopedia],
		].filter(([, value]) => value).map(([label, value]) => ({ label, value, text: fold(value) }));
		// Preserve the old hash targets, including the second RELIGION_BON.
		const anchor = types.has(religion.type) ? religion.id : religion.type;
		types.add(religion.type);
		return { pack, religion, anchor, fields };
	}));
}

export function matchReligion(entry, query) {
	let best = null;
	for (const { label, text, value } of entry.fields) {
		const index = text.indexOf(query);
		if (index < 0) continue;
		const primary = label === "Name" || label === "Type";
		const score = (text === query ? 100 : index === 0 ? 40 : 0) +
			(primary ? 30 : label === "Civilopedia" ? 0 : 12);
		if (!best || score > best.score) {
			const start = label === "Civilopedia" ? Math.max(0, index - 45) : 0;
			const end = label === "Civilopedia" ? index + query.length + 60 : value.length;
			best = { score, label, excerpt: (start ? "…" : "") + value.slice(start, end) + (end < value.length ? "…" : "") };
		}
	}
	return best;
}

export function searchPacks(entries, query, keys, shelf, favorites, recent) {
	const term = fold(query.trim());
	const groups = new Map();
	for (const entry of entries) {
		const { pack, religion } = entry;
		const key = packKey(pack);
		if (keys.length && !keys.includes(key)) continue;
		if (shelf === "favorites" && !favorites.includes(religion.id)) continue;
		if (shelf === "recent" && !recent.includes(religion.id)) continue;
		const match = term ? matchReligion(entry, term) : null;
		if (term && !match) continue;
		if (!groups.has(key)) groups.set(key, { pack, key, rows: [] });
		groups.get(key).rows.push({ ...entry, match });
	}
	const result = [...groups.values()];
	for (const group of result) {
		if (term) group.rows.sort((a, b) => b.match.score - a.match.score);
		else if (shelf === "recent") group.rows.sort((a, b) => recent.indexOf(a.religion.id) - recent.indexOf(b.religion.id));
	}
	// Promote the pack with the best match without interleaving its entries.
	if (term) result.sort((a, b) => b.rows[0].match.score - a.rows[0].match.score);
	return result;
}
