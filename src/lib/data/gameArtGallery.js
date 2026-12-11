export const gameArtGalleryPath = "/game-art-gallery";

export const gameArtGalleryResource = {
	id: "game-art-gallery",
	label: "Game Art Gallery",
	href: gameArtGalleryPath,
	description: "Explore leader scenes, icons, alpha masks, and artwork.",
	kind: "Gallery",
	status: "Live",
};

export const galleryCategories = ["Leader scenes", "Icons", "Alpha masks", "Artwork", "Interface"];

function slug(name) {
	return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function galleryHref({ category, group, search, item }) {
	const params = new URLSearchParams();
	if (category && category !== galleryCategories[0]) params.set("category", slug(category));
	if (group) params.set("group", slug(group));
	if (search) params.set("q", search);
	if (item) params.set("item", item);
	return params.size ? gameArtGalleryPath + "?" + params : gameArtGalleryPath;
}

export function readGalleryLocation(query, entries) {
	const params = new URLSearchParams(query);
	const categorySlug = params.get("category");
	const category = galleryCategories.find((name) => slug(name) === categorySlug)
		?? galleryCategories.find((name) => entries.some((entry) => entry.category === name))
		?? galleryCategories[0];
	const groupSlug = params.get("group");
	const group = groupSlug ? entries.find((entry) =>
		entry.category === category && entry.group && slug(entry.group) === groupSlug
	)?.group ?? "" : "";
	const item = params.get("item");
	const selected = item ? entries.find((entry) =>
		entry.category === category && (!group || entry.group === group) && entry.id === item
	) ?? null : null;
	return { category, group, search: params.get("q") ?? "", selected };
}
