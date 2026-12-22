export const SITE_URL = "https://civmoddingcentral.dev";
export const SITE_NAME = "Civ Modding Central";
export const SITE_LOGO = `${SITE_URL}/icons/apple-touch-icon.png`;
export const DEFAULT_ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";

export const ROUTE_SEO = {
	"/": {
		title: "Learn, Build, and Publish Civilization V Mods | Civ Modding Central",
		description:
			"Start learning Civilization V modding with Civ Modding Central's guided planner, template generators, schema and Lua references, art helpers, packaging tools, and Workshop publishing app.",
		keywords: "Civilization V modding, Civ 5 mod tools, guided planner, template generators, schema browser, Lua API explorer, workshop uploader, Civ Modding Central",
		pageType: "WebPage",
	},
	"/dds-converter": {
		title: "DDS Converter for Civilization V Textures | Civ Modding Central",
		description: "Convert PNG files to DDS for Civilization V interface textures, icon atlases, Strategic View sheets, units, and terrain.",
		keywords: "Civilization V DDS converter, Civ 5 DDS tool, DXT3, DXT5, strategic view, icon atlas",
		pageType: "WebApplication",
		applicationCategory: "DesignApplication",
	},
	"/modinfo-builder": {
		title: ".modinfo Builder for Civilization V Mods | Civ Modding Central",
		description: "Create and edit Civilization V .modinfo files with automatic MD5 generation, file lists, actions, entry points, dependencies, and XML output.",
		keywords: "Civilization V modinfo builder, Civ 5 modinfo tool, md5 generator, mod packaging",
		pageType: "WebApplication",
		applicationCategory: "DeveloperApplication",
	},
	"/civ5mod-packager": {
		title: ".civ5mod Packager for Civilization V Mods | Civ Modding Central",
		description: "Build true .civ5mod archives in the browser for Civilization V mods, including .modinfo hash normalization and legacy 7z compatibility.",
		keywords: "Civilization V civ5mod builder, Civ 5 7z packer, mod archive maker, civ5mod Packager",
		pageType: "WebApplication",
		applicationCategory: "DeveloperApplication",
	},
	"/community-links": {
		title: "Civ V Modding Links and Community Resources | Civ Modding Central",
		description: "Browse community links for Civilization V modding, including Discord servers, Reddit communities, design references, and shared resource hubs.",
		keywords: "Civilization V modding links, Civ 5 Discord, Civ modding resources, community hubs",
		pageType: "CollectionPage",
	},
	"/map-viewer": {
		title: "Civ V Map Viewer and Community Map Browser | Civ Modding Central",
		description: "Browse Civilization V maps with an interactive map viewer for community scenarios, tile inspection, regional context, and shared map exploration.",
		keywords: "Civilization V map viewer, Civ 5 community maps, Civ 5 map browser, scenario maps, tile inspection",
		pageType: "CollectionPage",
	},
	"/tech-tree-viewer": {
		title: "Civ V Tech Tree Viewer and Unlock Reference | Civ Modding Central",
		description: "Browse Civilization V technologies by era with prerequisites, unlock lists, resource reveals, and support effects for planning uniques and progression gates.",
		keywords: "Civilization V tech tree viewer, Civ 5 technology unlocks, Civ 5 tech prerequisites, Civ 5 progression reference",
		pageType: "CollectionPage",
	},
	"/religion-support": {
		title: "Civ V Religion Support and Historical Religions Reference | Civ Modding Central",
		description: "Browse Historical Religions and companion religion packs for Civilization V with grouped religion entries, icon atlas metadata, and Civilopedia support text.",
		keywords: "Civilization V religion support, Civ 5 Historical Religions, Civ 5 religion packs, religion atlas reference, Civ 5 religion icons",
		pageType: "CollectionPage",
	},
	"/pattern-library": {
		title: "Pattern Library for Civ V Modding Workflows | Civ Modding Central",
		description: "Browse our Pattern Library for curated code examples covering the most common tasks and implementations.",
		keywords: "Civilization V pattern library, Civ 5 patterns, dummy building helper, notification builder, persistent data helper",
		pageType: "CollectionPage",
	},
	"/template-generators": {
		title: "Template Generators for Civ V Content Creation | Civ Modding Central",
		description: "Use our starter template to get started with brand new Civ V civ mod that is ready to customize and expand.",
		keywords: "Civilization V template generator, Civ 5 unit template, building template, civilization template, atlas registration builder",
		pageType: "CollectionPage",
	},
	"/guided-planner": {
		title: "Guided Planner for Civilization V Civ Mods and Release Workflow | Civ Modding Central",
		description: "Plan a Civilization V mod at your own pace. Choose a lane for design, gameplay, writing, art, or release, and track your progress with task guides and references.",
		keywords: "Civilization V guided planner, Civ 5 civ mod checklist, civ mod planner, Civ 5 mod workflow, Civilization V mod release planning, civ mod campaign workflow",
		pageType: "CollectionPage",
	},
	"/schema-browser": {
		title: "Civ V Schema Browser and Table Reference | Civ Modding Central",
		description: "Browse the Civilization V database schema with searchable tables, columns, foreign keys, incoming references, and companion table hints.",
		keywords: "Civilization V schema browser, Civ 5 database tables, Civ 5 foreign keys, Buildings table, Units table",
		pageType: "CollectionPage",
	},
	"/lua-api-explorer": {
		title: "Civ V Lua API Explorer and GameEvents Reference | Civ Modding Central",
		description: "Search through Civilization V Lua methods and GameEvents with parameter lists, examples, schema touchpoints, and known gotchas.",
		keywords: "Civilization V Lua API explorer, Civ 5 GameEvents, Civ 5 Lua methods, Player API, City API",
		pageType: "CollectionPage",
	},
	"/mod-doctor": {
		title: "Mod Doctor for Civ V Errors, Compatibility, and DLL Checks | Civ Modding Central",
		description: "Upload a Civilization V mod folder and optional logs to scan for likely SQL, XML, and Lua errors, compatibility risks, duplicate types, and CP, VP, or VMC helper notes.",
		keywords: "Civilization V mod checker, Civ 5 error parser, Database.log triage, xml.log parser, Lua.log parser, Community Patch compatibility, VMC helper, Vox Populi compatibility",
		pageType: "WebApplication",
		applicationCategory: "DeveloperApplication",
	},
	"/modded-civs-pedia": {
		title: "Modded Civs Pedia for Civilization V Custom Civilizations | Civ Modding Central",
		description: "Browse structured entries for custom Civilization V civilizations and convert fandom wiki markup or mod folders into reusable pedia JSON and wiki outputs.",
		keywords: "Civilization V modded civs pedia, Civ 5 custom civilizations database, fandom wiki converter, civ mod folder parser",
		pageType: "CollectionPage",
	},
	"/civ-icon-maker": {
		title: "Civ V Icon Maker and Alpha Atlas Tool | Civ Modding Central",
		description: "Create icons for Civilization V with layered lighting, color controls, and drag positioning. Export icons and alpha masks for your atlas.",
		keywords: "Civilization V icon maker, Civ 5 alpha atlas, civ icon tool",
		pageType: "WebApplication",
		applicationCategory: "DesignApplication",
	},
	"/game-art-gallery": {
		title: "Game Art Gallery | Civ Modding Central",
		description: "Explore Civilization V artwork, icons, alpha masks, and interface textures, and view all 43 leaders in interactive 3D diplomacy scenes.",
		pageType: "CollectionPage",
	},
	"/ui-screen-viewer": {
		title: "UI Screen Helper for Civilization V Interface Mockups | Civ Modding Central",
		description: "Preview civ names, leader art, loading text, city banners, and diplomacy copy across Civilization V style interface screens before final export.",
		keywords: "Civilization V UI screen helper, Civ 5 interface mockup, city banner preview, diplomacy screen helper, loading screen preview",
		pageType: "WebApplication",
		applicationCategory: "DesignApplication",
	},
	"/unit-flag-previewer": {
		title: "UI Screen Helper for Civilization V Interface Mockups | Civ Modding Central",
		description: "Legacy path for the UI Screen Helper page covering civ select, setup, city banner, loading, dawn intro, and diplomacy style previews.",
		keywords: "Civilization V UI screen helper, Civ 5 interface mockup, legacy route",
		pageType: "WebApplication",
		applicationCategory: "DesignApplication",
	},
	"/workshop-uploader": {
		title: "CMC Workshop Uploader for Civilization V Steam Workshop | Civ Modding Central",
		description:
			"Publish and update Civilization V mods on Steam Workshop from Windows, macOS, or Linux. Includes the .modinfo Builder, Mod Doctor, and .civ5mod Packager.",
		keywords: "CMC Workshop Uploader, Civilization V workshop uploader, Civ 5 Steam Workshop desktop app, Windows, macOS, Linux",
		pageType: "SoftwareApplication",
		applicationCategory: "DeveloperApplication",
		operatingSystem: "Windows, macOS, Linux",
		softwareVersion: "0.1.13",
	},
};

export function socialCardPath(pathname) {
	return `/social/cards/${pathname === "/" ? "home" : pathname.slice(1)}.jpg`;
}

export function socialPreview(pathname, title) {
	const revision = Object.hasOwn(ROUTE_SEO, pathname) ? "?v=2" : "";
	return { image: SITE_URL + socialCardPath(pathname) + revision, imageAlt: title.split(" | ")[0] + " | " + SITE_NAME };
}

export function topLevelSeo(normalizedPath) {
	const cardPath = Object.hasOwn(ROUTE_SEO, normalizedPath) ? normalizedPath : "/";
	const routeSeo = ROUTE_SEO[cardPath];

	return {
		...routeSeo,
		pathname: normalizedPath,
		canonical: `${SITE_URL}${normalizedPath}`,
		...socialPreview(cardPath, routeSeo.title),
		openGraphType: routeSeo.pageType === "Article" ? "article" : "website",
		robots: DEFAULT_ROBOTS,
	};
}
