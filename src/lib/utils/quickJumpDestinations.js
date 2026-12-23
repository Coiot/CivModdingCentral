import { assetHref, galleryGroup, galleryGroupLabel, galleryHref, galleryViews, gameArtGalleryPath } from "../data/gameArtGallery.js";
import { communityGroups, communityHref } from "../data/communityLinks.js";
import { workflows } from "./ddsWorkflows.js";
import { religionHref, packKey } from "./religionCatalog.js";
import { maps } from "../config/maps.js";
import { describeMap, mapHref } from "../map/catalog.js";
import { datasets, researchCost } from "./techExplorer.js";

// Keep the section title and owning tool separate so both are visible and searchable.
function destination(type, title, owner, href, keywords = [], identifiers = []) {
	const [tool, ...details] = Array.isArray(owner) ? owner : [owner];
	const subtitle = [tool, ...details].filter(Boolean).join(", ");
	return { id: "jump-" + href, type, title, subtitle, tool, href, keywords, identifiers, priority: 9 };
}

export function buildToolSectionItems() {
	const items = [];
	function sections(path, page, rows, param = "section") {
		for (const [key, title, ...aliases] of rows) {
			items.push(destination("Section", title, page, path + "?" + new URLSearchParams({ [param]: key }),
				[key, ...aliases], aliases));
		}
	}
	sections("/modinfo-builder", ".modinfo Builder", [
		["source", "Source Scan", "scan source folder", "MD5 hashes", "import manifest"],
		["properties", "Properties", "mod name", "mod ID", "version", "authors", "description"],
		["files", "Files", "VFS", "import into VFS", "file paths", "file list"],
		["actions", "Actions", "OnModActivated", "UpdateDatabase", "UpdateText", "UpdateArt", "ImportFiles", "PlayAudio", "load order"],
		["entry-points", "Entry Points", "EntryPoints", "InGameUIAddin", "FrontEndUIAddin", "CityViewUIAddin", "DiplomacyUIAddin"],
		["dependencies", "Dependencies", "DLC", "required mods", "mod dependencies"],
		["references", "References", "optional mods", "mod references"],
		["output", "Output", "manifest XML", "download modinfo", "save modinfo"],
	]);
	sections("/mod-doctor", "Mod Doctor", [
		["folder", "Scan Mod Folder", "upload current folder", "missing files", "folder scan"],
		["package", "Scan a .civ5mod package", "inspect archive", "validate package", "check package"],
		["logs", "Check Game Logs", "add current logs", "scan logs", "Database.log", "XML.log", "Lua.log", "log errors"],
		["compare", "Compare Logs", "log comparison", "baseline logs", "compare packages", "compare folders", "before and after"],
	]);
	sections("/civ5mod-packager", ".civ5mod Packager", [
		["package", "Build .civ5mod", "package mod", "7z", "archive", "zipper", "package folder"],
	]);
	sections("/workshop-uploader", "Workshop Uploader", [
		["downloads", "Downloads", "desktop app", "Steam Workshop", "download status", "release notes"],
		["macos", "macOS download", "Mac", "Apple Silicon", "DMG"],
		["linux", "Linux download", "AppImage", "Linux x64"],
		["windows", "Windows download", "Windows ZIP", "Windows x64"],
		["requirements", "Requirements", "Steam Cloud", "system requirements"],
		["installation", "Install and Upload Flow", "setup instructions", "install uploader", "publish a mod"],
		["screenshots", "App Preview", "screenshots", "Workshop screens"],
		["troubleshooting", "Troubleshooting", "Steam connection", "upload failed", "publishedfileid", "missing Workshop items"],
	]);
	for (const group of communityGroups) {
		items.push(destination("Section", group.title, "Community Links", communityHref(group), [group.id, ...group.aliases], group.aliases));
		for (const item of group.items) {
			items.push(destination("Community", item.name, ["Community Links", item.platform], communityHref(group, item),
				[group.title, item.description, item.platform, ...item.aliases], item.aliases));
		}
	}
	sections("/map-viewer", "Map Viewer", [
		["edit", "Civilization Pins", "map pins", "edit pins", "start positions"],
		["labels", "Map Labels", "map labels", "tile labels"],
		["notes", "Tile Notes", "map notes", "tile notes"],
		["settings", "Layers & Settings", "map settings", "map visibility", "rendering"],
		["export", "TSL Export", "Export CPU Game", "map export", "export pins", "TSL mod", "SQL export"],
		["ynaemp", "YnAEMP", "YnAEMP Support", "Civilizations_YnAEMP", "true start locations", "TSL", "starting coordinates"],
	], "panel");
	for (const map of maps.map(describeMap)) {
		items.push(destination("Map", map.title, ["Map Viewer", map.group], mapHref(map.id),
			[map.region, map.id, map.prefix, "map " + map.title], [map.title + " map"]));
	}

	for (const [dataset, label] of Object.entries(datasets)) {
		const params = new URLSearchParams({ view: "upgrades" });
		if (dataset !== "base") {
			params.set("dataset", dataset);
			items.push(destination("View", label + " Tech Tree", "Tech Tree Viewer", "/tech-tree-viewer?dataset=" + dataset, ["technologies", "ruleset"]));
		}
		items.push(destination("View", "Unit Upgrade Paths", ["Tech Tree Viewer", label], "/tech-tree-viewer?" + params,
			["upgrades", "unit tree", "military", "upgrade lines"], dataset === "base" ? ["unit upgrades", "upgrade paths"] : []));
	}
	for (const mode of ["tables", "columns", "rows"]) {
		const title = mode[0].toUpperCase() + mode.slice(1);
		items.push(destination("Search", "Schema " + title, "Schema Browser",
			"/schema-browser?mode=" + mode + "&tab=" + (mode === "rows" ? "rows" : "columns"), ["database", "search " + mode]));
	}
	items.push(destination("View", "SQL editor", "Schema Browser", "/schema-browser?table=Units&tab=sql", ["SQLite", "query", "database"], ["Run SQL", "Test SQL"]));
	items.push(destination("Search", "GameEvents", "Lua API Explorer", "/lua-api-explorer?dataset=game-events&mode=names", ["game events", "hooks"], ["Lua hooks", "Game Events"]));
	items.push(destination("Search", "Lua Methods", "Lua API Explorer", "/lua-api-explorer?dataset=methods&mode=names", ["functions", "method names"]));
	return items;
}

export function buildReligionItems(packs) {
	return packs.flatMap(pack => [
		destination("Religion Pack", pack.title, "Religion Support", religionHref(pack), [pack.folderName, packKey(pack)]),
		...pack.religions.map(row => destination("Religion", row.name,
			["Religion Support", pack.title, row.type], religionHref(pack, row),
			[row.iconAtlas, row.cbrxType], [row.type, row.descriptionKey, row.civilopediaKey, row.iconString])),
	]);
}

export function buildDdsItems() {
	const items = [];
	for (const [workflow, spec] of Object.entries(workflows)) {
		const href = "/dds-converter?workflow=" + workflow;
		items.push(destination("DDS Workflow", spec.label, "DDS Converter", href, [workflow, spec.group, spec.description],
			workflow === "icon_bundle" ? ["DDS icon atlas", "icon atlas"] : []));
		for (const preset of spec.presets ?? []) {
			const size = preset.width ? preset.width + " × " + preset.height : preset.size ? preset.size + " × " + preset.size : "";
			const title = preset.sizes ? preset.label + (spec.single ? " (Single Icon)" : " (Icon Atlas)") : preset.label;
			const aliases = preset.id === "diplo-wide" ? ["leader scene", "static diplomacy"] : [];
			if (preset.sizes) aliases.push(preset.label.replace(/s$/, "") + " icons");
			if (preset.id === "civs") aliases.push("civ icons");
			items.push(destination("DDS Preset", title, ["DDS Converter", spec.label, size],
				href + "&preset=" + preset.id, [workflow, preset.id, spec.group, size.replace(" × ", "x"), ...aliases]));
		}
	}
	return items;
}

export function buildGalleryViews() {
	const items = [];
	// The main gallery result already opens Leader scenes.
	for (const category of galleryViews) {
		const href = galleryHref({ category });
		if (href !== gameArtGalleryPath) items.push(destination("Gallery", category, "Game Art Gallery", href));
	}
	return items;
}

export function buildGalleryItems(entries) {
	const items = [];
	const groups = new Set();
	const civilizations = new Set();
	for (const entry of entries) {
		for (const category of entry.artGroup ? [entry.category, "Artwork"] : [entry.category]) {
			const group = galleryGroup(entry, category);
			if (!group || groups.has(category + "/" + group)) continue;
			groups.add(category + "/" + group);
			const aliases = group === "Civilization alphas" ? ["civ alphas", "civilization emblems"] : [];
			items.push(destination("Gallery", galleryGroupLabel(group), ["Game Art Gallery", category], galleryHref({ category, group }), aliases));
		}
		if (entry.category === "Leader scenes") {
			items.push(destination("Leader Scene", entry.name, ["Game Art Gallery", entry.civilization], assetHref(entry),
				[entry.gameType, "3D diplomacy", "leaderscene"], [entry.name + " leader scene", entry.civilization + " leader scene"]));
		}
		if (entry.civilization) civilizations.add(entry.civilization);
	}
	for (const civilization of civilizations) {
		items.push(destination("Gallery", civilization + " Artwork", ["Game Art Gallery", "All art"], galleryHref({ category: "All art", civilization })));
	}
	return items;
}

export function buildScreenItems(screens) {
	return screens.map((screen) => ({
		id: `ui-screen-${screen.id}`,
		type: "UI Screen",
		tool: "UI Screen Helper",
		title: screen.label,
		subtitle: "UI Screen Helper",
		href: `/ui-screen-viewer?${new URLSearchParams({ screen: screen.id })}`,
		identifiers: [screen.id],
		keywords: [screen.id, "preview", ...(screen.id === "diplomacy" ? ["leaderscene", "leader scene"] : []), ...screen.fields.map((field) => field.label), ...screen.states.map((state) => state.label)],
		priority: 9,
	}));
}

export function buildPlannerTaskItems(tracks, tasks) {
	const byId = new Map(tasks.map((task) => [task.id, task]));
	return tracks.flatMap((track) => track.deliverableIds.map((id) => {
		const task = byId.get(id);
		return {
			id: `planner-task-${track.id}-${id}`,
			type: "Planner Task",
			title: task.label,
			subtitle: `Guided Planner, ${track.label}`,
			href: `/guided-planner?${new URLSearchParams({ lane: track.id, task: id })}`,
			identifiers: [id],
			keywords: [id, ...(task.aliases ?? []), track.id, task.pillar, task.summary],
			priority: 9,
			preview: { copy: task.summary, meta: [track.label] },
		};
	}));
}

export function buildCbrxTechItems({ technologies, eras, textByTag, researchPercent }) {
	const eraNames = new Map(eras.map((era) => [era.Type, textByTag[era.Description] || era.Description]));
	const format = new Intl.NumberFormat("en-US");
	return technologies.map((tech) => ({
		id: `tech-tree-cbrx-${tech.Type}`,
		type: "Technology",
		title: textByTag[tech.Description] || tech.Description,
		subtitle: `${datasets.cbrx}, ${eraNames.get(tech.Era)}, ${format.format(researchCost(tech.Cost, researchPercent))} science${researchPercent ? " on Standard" : ""}`,
		href: `/tech-tree-viewer?dataset=cbrx#${tech.Type}`,
		identifiers: [tech.Type],
		keywords: [tech.Type, tech.Description, datasets.cbrx, tech.Era],
		priority: 8,
		resultGroup: "content",
	}));
}
