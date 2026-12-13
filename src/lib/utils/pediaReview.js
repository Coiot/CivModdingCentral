import { normalizeSearchText } from "./searchText.js";
import { slugifyPediaValue } from "./moddedCivsPedia.js";
import { readerVersionLabels, viewPediaVersion } from "./pediaVersions.js";

export function matchingPediaEntry(entry, entries) {
	const name = normalizeSearchText(entry.title);
	const leader = normalizeSearchText(entry.leader);
	const slug = slugifyPediaValue(entry.slug);
	return entries.find(other => (entry.id && other.id === entry.id) ||
		(slug && slugifyPediaValue(other.slug) === slug) ||
		(name && leader && normalizeSearchText(other.title) === name && normalizeSearchText(other.leader) === leader));
}

export function validPediaUrl(value, artwork = false) {
	if (value == null) return true;
	if (typeof value !== "string") return false;
	value = value.trim();
	if (!value) return true;
	if (artwork && /^\/(?![\/\\])/.test(value)) return true;
	try {
		return ["https:", "http:"].includes(new URL(value).protocol);
	} catch {
		return false;
	}
}

export function pediaFieldErrors(form) {
	const errors = [];
	function add(section, field, message) { errors.push({ section, field, message }); }
	if (!form.title?.trim()) add("core", "title", "Enter a civilization name.");
	if (!form.leader?.trim()) add("core", "leader", "Enter the leader’s name.");
	for (const [key, label] of Object.entries({
		wikiUrl: "Wiki", workshopUrl: "Workshop", directDownload: "Download", iconImageUrl: "Icon",
		mapImageUrl: "Map", leaderSceneImageUrl: "Leader scene", musicPeaceUrl: "Peace theme", musicWarUrl: "War theme",
	})) {
		if (!validPediaUrl(form[key], key.endsWith("ImageUrl"))) {
			add(key.startsWith("music") ? "credits" : "core", key, label + " needs a valid HTTP or HTTPS address.");
		}
	}
	for (const key of ["iconColor", "backgroundColor"]) {
		const color = form[key];
		if (color != null && color !== "" && (typeof color !== "string" || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim()))) {
			add("core", key, "Use a hex color such as #EAA617 for the " + (key === "iconColor" ? "icon." : "background."));
		}
	}
	for (const [i, u] of (form.uniques || []).entries()) {
		if (!u.name?.trim()) add("uniques", "name" + i, "Name unique " + (i+1) + " or remove the empty row.");
		if (!validPediaUrl(u.artUrl, true)) add("uniques", "artUrl" + i, "Check the artwork URL for " + (u.name || "unique " + (i+1)) + ".");
	}
	return errors;
}

export function pediaEntryErrors(entry) {
	const labels = readerVersionLabels(entry.versionSet);
	return (labels.length ? labels : [""]).flatMap(label => {
		const view = viewPediaVersion(entry, label);
		return pediaFieldErrors({
			...view.source, ...view.presentation, title: view.title, leader: view.leader,
			uniques: view.uniques, iconColor: view.presentation?.colors?.icon, backgroundColor: view.presentation?.colors?.background,
			musicPeaceUrl: view.music?.peace?.url, musicWarUrl: view.music?.war?.url,
		}).map(error => ({ ...error, label }));
	});
}
