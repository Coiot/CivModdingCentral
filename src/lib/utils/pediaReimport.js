// Compare only fields supplied by the wiki parser. IDs, slugs, audit metadata
// and CMC-only fields never come from a reimport.
const sections = [
	["Entry", "", ["title", "leader", "summary", "authors"]],
	["Source", "source", ["wikiPageTitle", "workshopUrl", "version", "lastUpdated"]],
	["Civilization", "identity", ["empireName", "adjectives", "capital", "bias", "religion", "government", "culture", "mapLabelsLanguage", "requiredContent"]],
	["Artwork", "presentation", [["mapImage", "mapImageUrl"], "mapImageCaption", ["iconImage", "iconImageUrl"], ["leaderSceneImage", "leaderSceneImageUrl"], "leaderSceneArtCredit"]],
	["Colors", "presentation.colors", ["background", "icon"]],
	["Civilization overview", "overview.civilization", ["title", "url", "body"]],
	["Leader overview", "overview.leader", ["title", "url", "body"]],
	["Dawn of Man", "dawnOfMan", ["blessing", "introduction", "defeat"]],
	["Peace music", "music.peace", ["title", "credit", "url"]],
	["War music", "music.war", ["title", "credit", "url"]],
	["Page details", "", ["nameLists", "credits", "collections", "categories", "navTemplate", "templateRefs", "versionSet"]],
];
const uniqueFields = ["slot", "name", "replaces", ["art", "artUrl"], "artCredit", "body", "civilopedia", "bullets", "footnotes", "templateRefs"];
const copy = value => JSON.parse(JSON.stringify(value));
const at = (entry, path) => path.reduce((value, key) => value?.[key], entry);
const labelOf = key => (key[0].toUpperCase() + key.slice(1)).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/Url\b/i, "URL");
const hasValue = value => value != null && value !== "" && (!Array.isArray(value) || value.length > 0);

export function buildReimportChanges(current, incoming, exported) {
	const changes = [];
	function fields(section, path, before, after, keys) {
		for (const field of keys) {
			const names = Array.isArray(field) ? field : [field];
			const oldValues = names.map(name => before?.[name] ?? "");
			const newValues = names.map(name => after?.[name] ?? "");
			if (!newValues.some(hasValue) || JSON.stringify(oldValues) === JSON.stringify(newValues)) continue;
			changes.push({ section, label: labelOf(names[0]), path, names, before: oldValues, after: newValues });
		}
	}
	for (const [section, prefix, keys] of sections) {
		const path = prefix ? prefix.split(".") : [];
		fields(section, path, at(current, path), at(incoming, path), keys);
	}
	fields("Mod support", ["modSupport"], current.modSupport, incoming.modSupport,
		Object.keys(incoming.modSupport || {}).filter(key => /^[a-z0-9_-]+$/i.test(key) && !Object.hasOwn(Object.prototype, key) && key !== "prototype"));

	const old = current.uniques || [], next = incoming.uniques || [];
	const matches = new Map(), used = new Set();
	// Match names before slots so a reordered table cannot attach art to the wrong unique.
	for (const key of ["name", "slot"]) {
		const norm = item => String(item[key] || "").trim().toLowerCase();
		next.forEach((item, i) => {
			if (matches.has(i) || !norm(item)) return;
			const candidates = old.map((other, j) => !used.has(j) && norm(other) === norm(item) ? j : -1).filter(j => j >= 0);
			if (candidates.length !== 1 || next.filter((other, j) => !matches.has(j) && norm(other) === norm(item)).length !== 1) return;
			matches.set(i, candidates[0]);
			used.add(candidates[0]);
		});
	}
	next.forEach((item, i) => {
		const index = matches.get(i);
		const section = "Unique: " + (item.name || item.slot || i + 1);
		if (index === undefined) changes.push({ section, label: "Add unique", addUnique: true, before: [], after: [item] });
		else {
			const keys = item.slot === "unique component" && old[index].slot ? uniqueFields.filter(field => field !== "slot") : uniqueFields;
			fields(section, ["uniques", index], old[index], item, keys);
		}
	});
	if (!exported) return changes;
	// Ignore differences introduced by rendering and parsing our own markup,
	// such as a derived image URL replacing a manually curated one.
	const unchanged = new Set(buildReimportChanges(current, exported).map(reimportSignature));
	return changes.filter(change => !unchanged.has(reimportSignature(change)));
}

function reimportSignature(change) {
	return JSON.stringify([change.path, change.names, change.addUnique, change.after]);
}

export function applyReimportChanges(current, changes) {
	const entry = copy(current);
	for (const change of changes) {
		if (change.addUnique) {
			entry.uniques.push(copy(change.after[0]));
		} else {
			const target = at(entry, change.path);
			change.names.forEach((key, i) => { target[key] = copy(change.after[i]); });
		}
	}
	return entry;
}

export function formatReimportValues(values) {
	const format = value => {
		if (Array.isArray(value)) return value.map(format).join("\n");
		if (value && typeof value === "object") return Object.entries(value).filter(([, v]) => hasValue(v))
			.map(([key, v]) => labelOf(key) + ": " + format(v)).join("\n");
		return String(value ?? "");
	};
	return values.map(format).filter(Boolean).join("\n") || "Not set";
}
