import { normalizeSearchText } from "./searchText.js";
import { slugifyPediaValue } from "./moddedCivsPedia.js";
import { readerVersionLabels, viewPediaVersion } from "./pediaVersions.js";

export const UNIQUE_INDEX = "/modded-civs-pedia/uniques";
const kinds = {
	unit: ["units", "Unique units"],
	building: ["buildings", "Unique buildings"],
	improvement: ["improvements", "Unique improvements"],
	ability: ["abilities", "Unique abilities"],
	component: ["components", "Other unique components"],
};

function kindOf(unique) {
	const slot = normalizeSearchText(unique.slot).replace(/^unique /, "");
	const marker = normalizeSearchText(unique.replaces);
	if (marker === "unique improvement") return kinds.improvement;
	return Object.hasOwn(kinds, slot) ? kinds[slot] : kinds.component;
}

export function uniqueCategoryPath(unique) {
	const [kind] = kindOf(unique);
	return kind === "abilities" ? null : UNIQUE_INDEX + "/" + kind;
}

export function replacementLinks(unique) {
	const category = uniqueCategoryPath(unique);
	if (!category) return [];
	const links = new Map();
	for (const part of (unique.replaces || "").split("|")) {
		const label = part.trim().replace(/\s+/g, " ");
		const key = normalizeSearchText(label);
		if (!key || /^(?:unique (?:unit|building|improvement)|none|n a|no replacement)$/.test(key)) continue;
		const slug = encodeURIComponent(key.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, ""));
		if (!slug || links.has(slug)) continue;
		links.set(slug, { label, path: category + "/" + slug });
	}
	return [...links.values()];
}

export function buildUniquePages(entries) {
	const pages = new Map();
	function page(path, title, label, parent) {
		if (!pages.has(path)) {
			const group = { path, title, label, parent, children: [], rows: [] };
			pages.set(path, group);
			if (parent) pages.get(parent).children.push(group);
		}
		return pages.get(path);
	}
	const hub = page(UNIQUE_INDEX, "Browse uniques", "Browse uniques", "");
	// Match the catalog when older backups share the same entry ID.
	const byId = new Map(entries.map(entry => [entry.id || entry.slug || entry, entry]));
	for (const entry of byId.values()) {
		const versions = readerVersionLabels(entry.versionSet);
		const shared = new Map();
		for (const version of versions.length ? versions : [""]) {
			const view = viewPediaVersion(entry, version);
			for (const unique of view.uniques || []) {
				if (!unique.name?.trim()) continue;
				const [kind, title] = kindOf(unique);
				if (kind === "abilities") continue;
				const group = page(UNIQUE_INDEX + "/" + kind, title, title, hub.path);
				const links = replacementLinks(unique);
				const key = JSON.stringify([group.path, unique.name, view.title, view.leader, unique.artUrl, unique.body, unique.bullets, links.map(link => link.path).sort()]);
				let row = shared.get(key);
				if (!row) {
					row = {
						unique, title: view.title, leader: view.leader, links, versions: [],
						templateRefs: [...(unique.templateRefs || []), ...(view.templateRefs || [])],
						href: "/modded-civs-pedia/civilizations/" + slugifyPediaValue(entry.slug || entry.title),
					};
					shared.set(key, row);
					group.rows.push(row);
					for (const link of links) {
						const heading = normalizeSearchText(link.label) === "standalone" ? "Standalone " + kind : link.label + " replacements";
						page(link.path, heading, link.label, group.path).rows.push(row);
					}
				}
				if (version && !row.versions.includes(version)) row.versions.push(version);
			}
		}
	}
	for (const group of pages.values()) {
		group.children.sort((a, b) => a.label.localeCompare(b.label, "en"));
		group.rows.sort((a, b) => a.unique.name.localeCompare(b.unique.name, "en") || a.title.localeCompare(b.title, "en"));
	}
	hub.children = Object.values(kinds).map(([kind]) => pages.get(UNIQUE_INDEX + "/" + kind)).filter(Boolean);
	return pages;
}

export function uniqueEntryHref(row, version = row.versions[0]) {
	return version ? row.href + "#" + encodeURIComponent(version.replaceAll(" ", "_")) : row.href;
}
