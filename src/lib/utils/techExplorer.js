export const datasets = {
	base: "Base Game",
	enlightenment: "Enlightenment Era",
	cbrx: "CBRX",
};
export function normalizeDataset(dataset) {
	if (dataset === "cbrx-s6") return "cbrx";
	return Object.hasOwn(datasets, dataset) ? dataset : "base";
}

export function researchCost(cost, researchPercent = 100) {
	return Math.floor(Number(cost || 0) * researchPercent / 100);
}
export const layouts = ["grid", "tree", "list"];
export const filters = { q: "", era: "", category: "", domain: "", combat: "", resource: "", path: "", only: "", shelf: "" };
export const categories = {
	units: "Units", buildings: "Buildings", wonders: "Wonders", improvements: "Improvements",
	resources: "Resources", promotions: "Promotions", projects: "Projects", processes: "Processes",
	effects: "Gameplay effects", governments: "Governments", unique: "Unique content",
};
const categoryIds = {
	U: "units", B: "buildings", W: "wonders", N: "wonders", I: "improvements", R: "resources", P: "projects",
	"world-wonders": "wonders", routes: "improvements", actions: "improvements",
	"resources-reveal": "resources", "resources-trade": "resources", "free-promotions": "promotions",
};

export function splitValues(value) {
	return [...new Set((value || "").split(",").filter(Boolean))];
}

export function toggle(values, value) {
	return values.includes(value) ? values.filter(id => id !== value) : [...values, value];
}

export function viewerHref(current, patch) {
	const url = new URL(current);
	for (const [key, value] of Object.entries(patch)) {
		if (key === "hash") url.hash = value || "";
		else if (!value || (key === "dataset" && value === "base")) url.searchParams.delete(key);
		else url.searchParams.set(key, value);
	}
	return url.pathname + url.search + url.hash;
}

export function normalize(value) {
	return String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function trace(start, neighbors) {
	const ids = new Set();
	const queue = [start];
	while (queue.length) {
		const id = queue.pop();
		if (!id || ids.has(id)) continue;
		ids.add(id);
		queue.push(...neighbors(id));
	}
	return ids;
}

export function indexTechs(techs) {
	const byId = new Map(techs.map(t => [t.type, t]));
	for (const tech of techs) tech.leads = [];
	for (const t of techs) {
		for (const ref of [...t.prereqs, ...t.orPrereqs]) {
			byId.get(ref.type)?.leads.push({ type: t.type, label: t.title });
		}
		const groups = [...t.unlockGroups, ...t.supportGroups].filter(g => g.items.length);
		t.groups = groups;
		const tags = new Set();
		const fields = [];
		const add = (value, reason, rank, item) => {
			if (value) fields.push({ text: normalize(value), reason, rank, item });
		};
		add(t.title, "Technology", 0);
		add(t.type, t.type, 1);
		add(t.descriptionKey, t.descriptionKey, 5);
		add(t.eraLabel, t.eraLabel, 5);
		for (const ref of [...t.prereqs, ...t.orPrereqs]) add(ref.label, "Requires " + ref.label, 4);
		t.effects = t.notableEffects.filter(e => !["Tradable", "Ruins tech"].includes(e));
		if (t.effects.length || t.supportCount) tags.add("effects");
		for (const e of t.notableEffects) add(e, "Effect, " + e, 3);
		for (const group of groups) {
			const key = categoryIds[group.id] || group.id;
			if (Object.hasOwn(categories, key)) tags.add(key);
			for (const item of group.items) {
				if (item.government) tags.add("governments");
				if (item.unique || item.government) tags.add("unique");
				const why = group.label + ", " + item.label;
				add(item.label, why, 2, item);
				add(item.rawType, why, 2, item);
				add(item.variant, why + ", " + item.variant, 3, item);
				add(item.government, item.government, 2, item);
				add(item.leaderTitle, item.government || why, 3, item);
				add(item.detail, why, 5, item);
			}
		}
		add(t.help, "Technology description", 6);
		add(t.description, "Description", 6);
		t.tags = [...tags];
		t.fields = fields;
	}
	return techs;
}

export function matchTech(tech, query) {
	let best = null;
	for (const field of tech.fields) {
		if (!field.text.includes(query)) continue;
		const score = field.rank + (field.text === query ? 0 : field.text.startsWith(query) ? 8 : 16);
		if (!best || score < best.score) best = { ...field, score };
	}
	return best;
}

export function unitMatches(id, unit, query, domains, combat, resource) {
	return (!domains.length || domains.includes(unit.domain))
		&& (!combat || combat === unit.combatClass?.type)
		&& (!resource || unit.resources?.some(r => r.type === resource))
		&& (!query || normalize(unit.name).includes(query) || normalize(id).includes(query));
}
