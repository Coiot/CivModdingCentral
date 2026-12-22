import { normalizeSearchText } from "../utils/searchText.js";

export const gameArtGalleryPath = "/game-art-gallery";

export const gameArtGalleryResource = {
	id: "game-art-gallery",
	label: "Game Art Gallery",
	href: gameArtGalleryPath,
	description: "Study leader scenes, icons, alpha masks, and interface textures.",
	icon: "image",
	tags: ["Art", "Icons"],
	kind: "Gallery",
	status: "Live",
};

export const galleryCategories = ["Leader scenes", "Icons", "Alpha masks", "Artwork", "Interface"];
export const galleryViews = ["All art", ...galleryCategories, "Favorites"];
export const galleryOrigins = ["Base game", "Gods & Kings", "Brave New World", "DLC", "Scenario"];

function slug(name) {
	return normalizeSearchText(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function galleryHref({ category, group, search, origin, civilization, item }) {
	const params = new URLSearchParams();
	if (category && category !== galleryCategories[0]) params.set("category", slug(category));
	if (group) params.set("group", slug(group));
	if (search) params.set("q", search);
	if (origin) params.set("origin", slug(origin));
	if (civilization) params.set("civ", slug(civilization));
	if (item) params.set("item", item);
	return params.size ? gameArtGalleryPath + "?" + params : gameArtGalleryPath;
}

export function assetHref(entry) {
	return galleryHref({ category: entry.category, group: galleryGroup(entry, entry.category), item: entry.id });
}

export function galleryGroup(entry, category) {
	// The original manifest group is also used by the DDS and UI tools.
	if (entry.group === "Civilization emblems") return "Civilization alphas";
	return category === "Artwork" && entry.artGroup ? entry.artGroup : entry.group;
}

export function galleryGroupLabel(group) {
	return group.replace("Strategic map · ", "Strategic map — ");
}

function inCategory(entry, category) {
	return entry.category === category || (category === "Artwork" && Boolean(entry.artGroup));
}

export function readGalleryLocation(query, entries) {
	const params = new URLSearchParams(query);
	const categorySlug = params.get("category");
	const category = galleryViews.find((name) => slug(name) === categorySlug)
		?? galleryCategories.find((name) => entries.some((entry) => entry.category === name))
		?? galleryCategories[0];
	const requestedGroup = params.get("group");
	const groupSlug = requestedGroup === "civilization-emblems" ? "civilization-alphas" : requestedGroup;
	const groupEntry = groupSlug ? entries.find((entry) =>
		inCategory(entry, category) && slug(galleryGroup(entry, category) || "") === groupSlug
	) : null;
	const group = groupEntry ? galleryGroup(groupEntry, category) : "";
	const item = params.get("item");
	const selected = item ? entries.find((entry) =>
		(!galleryCategories.includes(category) || inCategory(entry, category))
		&& (!group || galleryGroup(entry, category) === group) && entry.id === item
	) ?? null : null;
	const location = { category, group, search: params.get("q") ?? "", selected };
	const origin = galleryOrigins.find((name) => slug(name) === params.get("origin"));
	const civ = params.get("civ");
	const civilization = civ && entries.find((entry) => entry.civilization && slug(entry.civilization) === civ)?.civilization;
	if (origin) location.origin = origin;
	if (civilization) location.civilization = civilization;
	return location;
}

const iconSections = {
	"Civilizations & people": ["Civilizations", "Leaders", "Great people", "Citizens & specialists", "Cities & city-states"],
	"Units": ["Aircraft & missiles", "Armored units", "Civilian units", "Gunpowder units", "Helicopters", "Melee units",
		"Mounted units", "Naval units", "Ranged units", "Recon units", "Siege units", "Scenario & extra unit portraits"],
	"Buildings & wonders": ["Buildings", "World wonders", "National wonders", "Wonders", "Buildings & wonder atlas extras", "Projects"],
	"Research & culture": ["Technologies", "Social policies", "Religions"],
	"World map": ["Natural wonders", "Resources", "Terrain & features", "Terrain & improvements", "Tile improvements & routes"],
};

export function gallerySection(entry) {
	if (entry.category !== "Icons") return entry.section || "";
	return Object.keys(iconSections).find((section) => iconSections[section].includes(entry.group)) ?? "Gameplay & interface";
}

export function indexGalleryEntry(entry) {
	const section = gallerySection(entry);
	const searchText = normalizeSearchText([
		entry.id, entry.name, entry.category, section, entry.group, galleryGroup(entry, entry.category), entry.detail, entry.source,
		entry.artist, entry.artGroup, entry.civilization, entry.variant, entry.gameType, entry.origin, ...(entry.aliases ?? []),
	].join(" "));
	return { ...entry, section, searchText };
}

export function galleryResults(entries, { category, group, search, civilization, origin }, favorites) {
	const words = normalizeSearchText(search).split(" ").filter(Boolean);
	return entries.filter((entry) => {
		if (category === "Favorites" && !favorites.has(entry.id)) return false;
		if (category !== "All art" && category !== "Favorites" && !inCategory(entry, category)) return false;
		return (!group || galleryGroup(entry, category) === group) && (!origin || entry.origin === origin)
			&& (!civilization || entry.civilization === civilization)
			&& words.every((word) => entry.searchText.includes(word));
	});
}

export function relatedArtwork(selected, entries) {
	const matches = [];
	const collection = [];
	for (const entry of entries) {
		if (entry.id === selected.id) continue;
		const sameType = selected.gameType && selected.gameType === entry.gameType;
		const sameImage = selected.url === entry.url;
		const alternate = selected.source === entry.source && !selected.atlas && !entry.atlas;
		const policyPair = selected.group === "Social policies" && entry.group === selected.group && entry.name === selected.name;
		if (sameType || sameImage || alternate || policyPair) matches.push(entry);
		else if (selected.civilization && selected.civilization === entry.civilization) collection.push(entry);
	}
	return [...matches, ...collection];
}
