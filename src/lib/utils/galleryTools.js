const isEmblem = (entry) => entry.category === "Alpha masks" && entry.group === "Civilization emblems";
const isUnitFlag = (entry) => entry.category === "Alpha masks" && entry.id.includes("UNIT_FLAG");
const isGalleryPng = (entry) => /^\/gallery-assets\/images\/[a-f0-9]{20}\.png$/.test(entry?.url);

function unitScreen(entry) {
	return ["Civilian units", "Great people"].includes(entry.group) ? "civilian-unit" : "combat-unit";
}

export function galleryImportId() {
	return typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("gallery") || "";
}

export function clearGalleryImport() {
	const url = new URL(window.location.href);
	url.searchParams.delete("gallery");
	window.history.replaceState(window.history.state, "", url);
}

export function galleryPngName(entry) {
	const stem = entry.id.replace(/\.(dds|png)$/i, "").replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "");
	return (stem || "gallery") + ".png";
}

export function galleryToolLinks(entry) {
	if (!isGalleryPng(entry) || entry.category === "Leader scenes") return [];
	const query = new URLSearchParams({ gallery: entry.id });
	const links = [];
	if (isEmblem(entry)) {
		links.push({ href: "/civ-icon-maker?" + query, label: "Civ Icon Maker" });
	}
	if (isUnitFlag(entry)) {
		links.push({ href: "/ui-screen-viewer?screen=" + unitScreen(entry) + "&" + query, label: "Unit Flag Previewer" });
	}
	return links;
}

// Resolve IDs against the local catalog. A shared link never supplies an image URL.
async function lookup(id, signal) {
	const response = await fetch("/gallery-assets/manifest.json", { signal });
	if (!response.ok) throw new Error("Could not load the Game Art Gallery.");
	const entries = await response.json();
	const entry = entries.find((item) => item.id === id);
	if (!isGalleryPng(entry) || entry.category === "Leader scenes") {
		throw new Error("This gallery image is unavailable.");
	}
	return { entry, entries };
}

export async function loadGalleryFile(id, signal, { emblemOnly = false } = {}) {
	const { entry } = await lookup(id, signal);
	if (emblemOnly && !isEmblem(entry)) throw new Error("Choose a civilization emblem from the gallery.");
	const response = await fetch(entry.url, { signal });
	if (!response.ok) throw new Error("Could not load the gallery image.");
	const file = new File([await response.blob()], galleryPngName(entry), { type: "image/png" });
	return { entry, file };
}

export async function loadGalleryFlag(id, signal) {
	const { entry, entries } = await lookup(id, signal);
	if (!isUnitFlag(entry)) throw new Error("Choose a unit flag from the gallery.");
	const portraits = entries.filter((candidate) => {
		if (candidate.category !== "Icons" || !isGalleryPng(candidate)) return false;
		if (entry.gameType && candidate.gameType) return candidate.gameType === entry.gameType;
		return candidate.group === entry.group && candidate.name === entry.name;
	});
	const nameField = unitScreen(entry) === "civilian-unit" ? "civilianName" : "unitName";
	const sample = { [nameField]: entry.name, unitFlagUrl: entry.url };
	if (portraits.length === 1) sample.unitArtUrl = portraits[0].url;
	return sample;
}
