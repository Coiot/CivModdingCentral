const uiToolPaths = new Set(["/game-art-gallery", "/dds-converter", "/civ-icon-maker", "/ui-screen-viewer", "/unit-flag-previewer", "/text-screen-viewer"]);

export function referenceSlug(title) {
	return String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function schemaHref(table, tab = "rows", rowFilter, rowIndex) {
	const params = new URLSearchParams({ table, tab });
	if (rowFilter) params.set("rowFilter", rowFilter);
	if (rowIndex != null) params.set("rowIndex", String(rowIndex));
	return "/schema-browser?" + params;
}

export function luaHref(entry, dataset = "methods", hash = "") {
	// The source catalog calls this collection gameEvents. The Explorer uses game-events in URLs.
	if (dataset === "gameEvents") dataset = "game-events";
	return "/lua-api-explorer?" + new URLSearchParams({ dataset, entry }) + (hash ? "#" + hash : "");
}

export function isUiToolLink(href) {
	const path = String(href || "").split(/[?#]/, 1)[0].replace(/\/$/, "");
	return uiToolPaths.has(path);
}

export function resourceSurfaceClass(href) {
	return href === "/modded-civs-pedia" ? "is-pedia" : linkSurfaceClass(href);
}

export function linkSurfaceClass(href) {
	const value = String(href || "");
	if (value.includes("/schema-browser")) return "is-schema";
	if (value.includes("/lua-api-explorer")) return "is-lua";
	if (value.includes("/pattern-library")) return "is-pattern";
	if (value.includes("/template-generators")) return "is-generator";
	if (value.includes("/guided-planner")) return "is-planner";
	if (value.includes("/workshop-uploader") || value.includes("/modinfo-builder") || value.includes("/civ5mod-packager")) return "is-publish";
	if (isUiToolLink(value)) return "is-ui";
	if (value.includes("/religion-support") || value.includes("/map-viewer") || value.split(/[?#]/, 1)[0] === "/mod-doctor") return "is-support";
	return "is-tool";
}

export function linkSurfaceLabel(href) {
	const value = String(href || "");
	if (value.includes("/schema-browser")) return "Schema";
	if (value.includes("/lua-api-explorer")) return "Lua";
	if (value.includes("/pattern-library")) return "Pattern";
	if (value.includes("/template-generators")) return "Generator";
	if (value.includes("/guided-planner")) return "Planner";
	if (value.includes("/workshop-uploader") || value.includes("/modinfo-builder") || value.includes("/civ5mod-packager")) return "Publish";
	if (isUiToolLink(value)) return "UI";
	if (value.includes("/religion-support") || value.includes("/map-viewer") || value.split(/[?#]/, 1)[0] === "/mod-doctor") return "Support";
	return "Tool";
}
