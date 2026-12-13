<script>
	import { hasLocalSearch } from "../utils/shortcuts.js";
	import { luaHref, referenceSlug, resourceSurfaceClass, schemaHref } from "../utils/siteLinks.js";
	import { loadGalleryArtwork } from "../ui-preview/galleryArtwork.js";
	import { plannerDeliverables, plannerTracks, siteResourceForHref } from "../data/guidedPlannerData.js";
	import Icon from "./ReferenceIcon.svelte";
	import "./resourceColors.css";
	import { gameArtGalleryResource } from "../data/gameArtGallery.js";
	import { normalizeSearchText as normalizeText } from "../utils/searchText.js";
	import { quickJumpResults, withSearchIndex } from "../utils/quickJumpSearch.js";
	import { tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import { fade } from "svelte/transition";
	import { buildCbrxTechItems, buildDdsItems, buildGalleryItems, buildGalleryViews, buildPlannerTaskItems, buildReligionItems, buildScreenItems, buildToolSectionItems } from "../utils/quickJumpDestinations.js";
	import { BUILTIN_MODDED_CIVS } from "../data/moddedCivsPedia.js";
	import PEDIA_AUTHOR_PROFILES from "../data/pediaAuthorProfiles.json";
	import { PEDIA_COLLECTIONS } from "../data/pediaCollections.js";
	import { groupPediaCategories, groupPediaCollections, normalizePediaEntry } from "../utils/moddedCivsPedia.js";

	let { currentPath = "/", onOpen = () => {}, onJump = () => {} } = $props();

	const MAX_RESULTS = 15;
	const DEFAULT_RESULTS = 6;
	const ROW_SEARCH_MIN_LENGTH = 3;
	const COLUMN_SEARCH_MIN_LENGTH = 3;
	const PRIMARY_ROW_KEYS = ["Type", "Tag", "Name", "Description", "ShortDescription", "CivilizationType", "LeaderheadType", "BuildingType", "UnitType", "TraitType", "PolicyType", "PromotionType"];
	const PRIORITY_SCHEMA_TABLES = new Set(["Buildings", "Units", "Civilizations", "Improvements", "Technologies", "UnitPromotions"]);

	function pediaSlug(value) {
		return String(value || "")
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "");
	}

	function pediaEntryHref(entry) {
		return `/modded-civs-pedia/civilizations/${pediaSlug(entry?.slug || entry?.title)}`;
	}

	function pediaCollectionHref(collection) {
		return `/modded-civs-pedia/collection/${pediaSlug(collection?.id || collection?.title)}`;
	}

	function pediaCategoryHref(category) {
		return `/modded-civs-pedia/category/${pediaSlug(category?.id || category?.title)}`;
	}

	function pediaAuthorHref(authorName) {
		return `/modded-civs-pedia/author/${pediaSlug(authorName)}`;
	}

	function schemaColumnHref(table, columnName) {
		const params = new URLSearchParams({
			table,
			tab: "columns",
			columnFilter: columnName,
		});
		return `/schema-browser?${params.toString()}`;
	}

	function compactText(value, maxLength = 120) {
		const text = String(value || "").trim();
		return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
	}

	function stringifyValue(value) {
		if (value === null || value === undefined) {
			return "";
		}
		if (typeof value === "string") {
			return value;
		}
		if (typeof value === "number" || typeof value === "boolean") {
			return String(value);
		}
		return JSON.stringify(value);
	}

	function rowPrimaryValue(row) {
		for (const key of PRIMARY_ROW_KEYS) {
			const value = stringifyValue(row?.[key]);
			if (value) {
				return value;
			}
		}
		return (
			Object.values(row || {})
				.map((value) => stringifyValue(value))
				.find(Boolean) || "Row"
		);
	}

	function rowSecondaryValue(row, primaryValue) {
		for (const [key, rawValue] of Object.entries(row || {})) {
			const value = stringifyValue(rawValue);
			if (!value || value === primaryValue) {
				continue;
			}
			return `${key}: ${compactText(value, 72)}`;
		}
		return "";
	}

	function rowSearchText(tableName, row) {
		return [tableName, ...Object.entries(row || {}).flatMap(([key, value]) => [key, stringifyValue(value)])].join(" ");
	}

	function schemaTableKeywords(table) {
		return [...new Set((table.columns || []).map((column) => column.name).filter(Boolean))];
	}

	function formatIdentifier(value, prefixes = []) {
		const normalized = String(value || "").trim();
		if (!normalized) {
			return "";
		}

		let next = normalized;
		for (const prefix of prefixes) {
			if (next.startsWith(prefix)) {
				next = next.slice(prefix.length);
				break;
			}
		}

		return next
			.toLowerCase()
			.replace(/_/g, " ")
			.replace(/\b\w/g, (letter) => letter.toUpperCase());
	}

	function resolveTextTag(value, textByTag) {
		if (!value) {
			return "";
		}
		return textByTag[value] || formatIdentifier(value, ["TXT_KEY_", "TECH_", "ERA_"]);
	}

	function buildPreviewMeta(...parts) {
		return parts.filter(Boolean).map((part) => String(part));
	}

	function ensureUniqueItemIds(items) {
		const seen = new Map();
		return (items || []).map((item) => {
			const baseId = String(item?.id || "").trim() || "quick-jump-item";
			const nextCount = (seen.get(baseId) || 0) + 1;
			seen.set(baseId, nextCount);
			if (nextCount === 1) {
				return item;
			}
			return {
				...item,
				id: `${baseId}--${nextCount}`,
			};
		});
	}

	function uniqueNonEmpty(values) {
		return [...new Set((values || []).map((value) => String(value || "").trim()).filter(Boolean))];
	}

	function pediaEntryAuthors(entry) {
		const explicitAuthors = uniqueNonEmpty(entry?.authors);
		if (explicitAuthors.length) {
			return explicitAuthors;
		}
		const creditAuthors = uniqueNonEmpty((entry?.credits || []).filter((credit) => /\bauthor\b/i.test(credit?.role || "")).map((credit) => credit?.name));
		if (creditAuthors.length) {
			return creditAuthors;
		}
		const fallbackAuthor = String(entry?.credits?.[0]?.name || "").trim();
		return fallbackAuthor ? [fallbackAuthor] : [];
	}

	function pediaEntryCollections(entry) {
		const byId = new Map();
		for (const collection of entry?.collections || []) {
			const id = String(collection?.id || collection?.title || "").trim();
			const title = String(collection?.title || collection?.id || "").trim();
			if (!id || !title || byId.has(id)) {
				continue;
			}
			byId.set(id, { id, title });
		}
		return [...byId.values()];
	}

	function pediaCategoryKey(value) {
		return normalizeText(value);
	}

	function pediaCollectionAliasKeys(collection) {
		return uniqueNonEmpty([collection?.title, ...(collection?.aliases || [])]).map((value) => pediaCategoryKey(value));
	}

	function pediaCollectionsForEntry(entry, collectionDefinitions) {
		const byId = new Map();
		for (const collection of pediaEntryCollections(entry)) {
			byId.set(collection.id, collection);
		}

		const haystack = pediaCategoryKey([entry?.summary, ...(entry?.categories || []), entry?.source?.wikiPageTitle].filter(Boolean).join(" "));
		for (const collection of collectionDefinitions || []) {
			const matches = pediaCollectionAliasKeys(collection).some((alias) => alias && haystack.includes(alias));
			if (!matches) {
				continue;
			}
			const id = String(collection?.id || collection?.title || "").trim();
			const title = String(collection?.title || collection?.id || "").trim();
			if (id && title && !byId.has(id)) {
				byId.set(id, { id, title });
			}
		}

		return [...byId.values()];
	}

	function buildPediaEntryItems(entries, collectionDefinitions) {
		return ensureUniqueItemIds(
			entries.map((entry) => {
				const authors = pediaEntryAuthors(entry);
				const collections = pediaCollectionsForEntry(entry, collectionDefinitions);
				const uniqueNames = uniqueNonEmpty((entry?.uniques || []).map((unique) => unique?.name)).slice(0, 3);
				const title = entry?.leader ? `${entry.title} (${entry.leader})` : entry?.title || "Pedia Entry";
				const summary = compactText(entry?.summary || entry?.overview?.civilization?.body || "Browse this custom civilization entry.", 180);
				return withSearchIndex({
					id: `pedia-entry-${pediaSlug(entry?.id || entry?.slug || entry?.title)}`,
					type: "Pedia Entry",
					identifiers: [entry?.id, entry?.slug, entry?.title, entry?.leader],
					title,
					subtitle: compactText([authors[0], entry?.identity?.culture, collections[0]?.title].filter(Boolean).join(" · ") || entry?.leader || "Custom civilization", 120),
					href: pediaEntryHref(entry),
					keywords: [
						entry?.title,
						entry?.leader,
						entry?.summary,
						entry?.identity?.culture,
						entry?.identity?.government,
						...(entry?.identity?.religion || []),
						...authors,
						...(entry.credits || []).map((credit) => credit.name),
						...collections.map((collection) => collection.title),
						...(entry?.categories || []),
						...uniqueNames,
					],
					priority: 8,
					resultGroup: "navigate",
					preview: {
						copy: summary,
						meta: buildPreviewMeta(authors[0]),
						details: [...uniqueNames, ...collections.slice(0, 2).map((collection) => `Collection: ${collection.title}`)].slice(0, 4),
					},
				});
			}),
		);
	}

	function buildPediaCollectionItems(collections) {
		return ensureUniqueItemIds(
			collections.map((collection) =>
				withSearchIndex({
					id: `pedia-collection-${pediaSlug(collection?.id || collection?.title)}`,
					type: "Pedia Collection",
					title: collection?.title || "Collection",
					subtitle: `${collection?.entries?.length || 0} member civ${collection?.entries?.length === 1 ? "" : "s"}`,
					href: pediaCollectionHref(collection),
					keywords: [collection?.title, ...(collection?.aliases || []), ...uniqueNonEmpty((collection?.entries || []).flatMap((entry) => [entry?.title, entry?.leader]))],
					priority: 7,
					resultGroup: "navigate",
					preview: {
						copy: compactText(collection?.blurb || `${collection?.entries?.length || 0} civs grouped under this collection.`, 180),
						meta: buildPreviewMeta("Collection", `${collection?.entries?.length || 0} civs`),
						details: (collection?.entries || [])
							.slice(0, 3)
							.map((entry) => (entry?.leader ? `${entry.title} (${entry.leader})` : entry.title))
							.filter(Boolean),
					},
				}),
			),
		);
	}

	function buildPediaCategoryItems(categories) {
		return ensureUniqueItemIds(
			categories.map((category) =>
				withSearchIndex({
					id: `pedia-category-${pediaSlug(category?.id || category?.title)}`,
					type: "Pedia Category",
					title: category?.title || "Category",
					subtitle: `${category?.entries?.length || 0} tagged civ${category?.entries?.length === 1 ? "" : "s"}`,
					href: pediaCategoryHref(category),
					keywords: [category?.title, ...uniqueNonEmpty((category?.entries || []).flatMap((entry) => [entry?.title, entry?.leader]))],
					priority: 6,
					resultGroup: "navigate",
					preview: {
						copy: `${category?.entries?.length || 0} civ${category?.entries?.length === 1 ? "" : "s"} tagged with ${category?.title || "this category"}.`,
						meta: buildPreviewMeta("Category", `${category?.entries?.length || 0} civs`),
						details: (category?.entries || [])
							.slice(0, 3)
							.map((entry) => (entry?.leader ? `${entry.title} (${entry.leader})` : entry.title))
							.filter(Boolean),
					},
				}),
			),
		);
	}

	function buildPediaAuthorItems(entries, authorProfiles = []) {
		const byAuthor = new Map();
		for (const entry of entries) {
			for (const authorName of pediaEntryAuthors(entry)) {
				const key = pediaSlug(authorName);
				if (!key) {
					continue;
				}
				const profile = (authorProfiles || []).find((candidate) => pediaSlug(candidate?.name) === key) || null;
				if (!byAuthor.has(key)) {
					byAuthor.set(key, {
						name: authorName,
						blurb: String(profile?.blurb || "").trim(),
						entries: [],
					});
				}
				byAuthor.get(key).entries.push(entry);
			}
		}

		return ensureUniqueItemIds(
			[...byAuthor.values()]
				.sort((left, right) => left.name.localeCompare(right.name))
				.map((author) =>
					withSearchIndex({
						id: `pedia-author-${pediaSlug(author.name)}`,
						type: "Pedia Author",
						title: author.name,
						subtitle: `${author.entries.length} modded civ${author.entries.length === 1 ? "" : "s"}`,
						href: pediaAuthorHref(author.name),
						keywords: [author.name, author.blurb, ...uniqueNonEmpty(author.entries.flatMap((entry) => [entry?.title, entry?.leader, ...(entry?.categories || [])]))],
						priority: 10,
						resultGroup: "navigate",
						preview: {
							copy: compactText(author.blurb || `Browse ${author.entries.length} civ${author.entries.length === 1 ? "" : "s"} by ${author.name}.`, 180),
							meta: buildPreviewMeta("Author", `${author.entries.length} civs`),
							details: author.entries
								.slice(0, 3)
								.map((entry) => (entry?.leader ? `${entry.title} (${entry.leader})` : entry.title))
								.filter(Boolean),
						},
					}),
				),
		);
	}

	const PEDIA_BASE_ENTRIES = (BUILTIN_MODDED_CIVS || []).map((entry) => normalizePediaEntry(entry));
	const PEDIA_BASE_AUTHOR_ITEMS = buildPediaAuthorItems(PEDIA_BASE_ENTRIES, PEDIA_AUTHOR_PROFILES || []);

	const PAGE_ITEMS = [
		{
			id: "page-guided-planner",
			type: "Planner",
			title: "Guided Planner",
			subtitle: "Plan a civilization from concept to release, one lane at a time.",
			href: "/guided-planner",
			keywords: ["planner", "campaign", "workflow", "checklist", "release"],
			featured: true,
			priority: 12,
			preview: {
				copy: "Plan a civ mod in smaller steps, keep project progress saved, and move from blueprint to release without losing focus.",
				meta: buildPreviewMeta("Workflow", "Project tracking", "Saved in this browser"),
				details: ["Tracks deliverables by type", "Exports projects and checklists"],
			},
		},
		{
			id: "page-template-generators",
			type: "Generator",
			title: "Template Generators",
			subtitle: "Starter builders and reusable mod setup bundles.",
			href: "/template-generators",
			keywords: ["template generators", "generator", "new civ", "starter"],
			featured: true,
			priority: 11,
			preview: {
				copy: "Open the generator backlog and jump into reusable starters for common setup work.",
				meta: buildPreviewMeta("Scaffold builders", "Preset outputs"),
				details: ["Civilization starter bundle", "Naming, art, and tuning generators"],
			},
		},
		{
			id: "page-pattern-library",
			type: "Pattern",
			title: "Pattern Library",
			subtitle: "Repeatable setup recipes for Civ V data and Lua work.",
			href: "/pattern-library",
			keywords: ["pattern library", "recipes", "lua patterns", "data patterns"],
			featured: true,
			priority: 11,
			preview: {
				copy: "Browse repeatable recipes for dummy buildings, civ wiring, triggers, rewards, and common Civ V implementation patterns.",
				meta: buildPreviewMeta("Cookbook", "Data + Lua"),
				details: ["Core data patterns", "Lua gameplay patterns", "Setup and debug playbooks"],
			},
		},
		{
			id: "page-schema-browser",
			type: "Schema",
			title: "Schema Browser",
			subtitle: "Inspect Civ V tables, columns, and row data.",
			href: "/schema-browser",
			keywords: ["schema browser", "database", "tables", "rows", "columns"],
			featured: true,
			priority: 11,
			preview: {
				copy: "Inspect the Civ V database with searchable tables, columns, row data, and relationship views.",
				meta: buildPreviewMeta("367 tables", "Rows and columns"),
				details: ["Quick filters for tables and row data", "Row inspector and relationship panels", "Deep links to individual rows and columns"],
			},
		},
		{
			id: "page-lua-api-explorer",
			type: "Lua API",
			title: "Lua API Explorer",
			subtitle: "Browse methods, GameEvents, schema references, and examples.",
			href: "/lua-api-explorer",
			keywords: ["lua api", "methods", "gameevents", "hooks"],
			featured: true,
			priority: 11,
			preview: {
				copy: "Browse Civ V methods and GameEvents with signatures, notes, schema references, and authored examples.",
				meta: buildPreviewMeta("Methods", "GameEvents"),
				details: ["Filter by family or scope", "Jump to exact doc sections", "See related schema tables and patterns"],
			},
		},
		{
			id: "page-modded-civs-pedia",
			type: "Reference",
			title: "Modded Civs Pedia",
			subtitle: "Browse custom civilizations and convert fandom pages or mod folders into pedia entries.",
			href: "/modded-civs-pedia",
			keywords: ["modded civs", "pedia", "custom civilizations", "fandom wiki", "converter"],
			priority: 10,
			preview: {
				copy: "Browse structured entries for custom civs and generate both site JSON and fandom wiki markup from source content.",
				meta: buildPreviewMeta("Reference database", "Wiki + folder converter"),
				details: ["Built-in sample entries", "Wiki markup conversion", "Reads XML first in mod folders"],
			},
		},
		{
			id: "page-tech-tree-viewer",
			type: "Viewer",
			title: "Tech Tree Viewer",
			subtitle: "Browse eras, prerequisites, unlocks, and support effects.",
			href: "/tech-tree-viewer",
			keywords: ["tech tree", "technology viewer", "unlocks", "prerequisites", "eras"],
			featured: true,
			priority: 10,
			preview: {
				copy: "Inspect the full Civ V technology tree by era and see what each tech unlocks or modifies before placing uniques.",
				meta: buildPreviewMeta("81 technologies", "Grouped by era"),
				details: ["Prerequisite chains", "Unit, building, and route unlocks", "Improvement and support modifiers"],
			},
		},
		{
			id: "page-map-viewer",
			type: "Viewer",
			title: "Map Viewer",
			subtitle: "Inspect tiles, edit civilization pins and export starting locations.",
			href: "/map-viewer",
			identifiers: ["interactive map viewer", "map"],
			keywords: ["interactive map", "terrain", "resources", "coordinates"],
			priority: 12,
		},
		{
			id: "page-religion-support",
			type: "Reference",
			title: "Religion Support",
			subtitle: "Browse religion packs, icon atlases, and pedia support entries.",
			href: "/religion-support",
			keywords: ["religion support", "historical religions", "religions", "belief packs", "icon atlas"],
			featured: true,
			priority: 9,
			preview: {
				copy: "Compare religion choices from Historical Religions and companion packs with grouped pack sections, icon metadata, and localized pedia text.",
				meta: buildPreviewMeta("Religion packs", "Civilopedia"),
				details: ["Grouped by source pack", "Atlas and portrait index lookup", "Civilopedia text and key references"],
			},
		},
		{
			id: "page-upload-mod",
			type: "Publish",
			title: "Workshop Uploader",
			subtitle: "Publish or update a mod on Steam Workshop.",
			href: "/workshop-uploader",
			keywords: ["upload mod", "upload", "publish", "steam workshop", "workshop uploader"],
			featured: true,
			priority: 10,
			preview: {
				copy: "Use our desktop upload flow for new Workshop releases and mod updates.",
				meta: buildPreviewMeta("Publish", "Steam Workshop"),
				details: ["Upload or update a mod", "Desktop downloads for macOS, Windows, and Linux"],
			},
		},
		{
			id: "page-mod-doctor",
			type: "Tool",
			title: "Mod Doctor",
			subtitle: "Scan a mod folder and Civ V logs for errors.",
			href: "/mod-doctor",
			keywords: ["troubleshoot", "debug", "missing files", "compatibility", "Database.log", "xml.log", "Lua.log"],
			preview: {
				copy: "Check files referenced by your mod and compare findings across two runs.",
				meta: buildPreviewMeta("Tool", "Troubleshooting"),
				details: ["Scan a local mod folder", "Compare baseline and current logs"],
			},
			priority: 9,
		},
		{
			id: "page-modinfo-builder",
			type: "Publish",
			title: ".modinfo Builder",
			subtitle: "Create and edit the manifest before packaging or upload.",
			href: "/modinfo-builder",
			identifiers: ["modinfo", ".modinfo", "manifest"],
			keywords: ["modinfo", "manifest"],
			preview: {
				copy: "Build a modinfo manifest for your Workshop upload.",
				meta: buildPreviewMeta("Publish", "Steam Workshop"),
				details: ["Presets for common modinfo fields", "Fills in fields from your mod folder"],
			},
			priority: 9,
		},
		{
			id: "page-civ5mod-packager",
			type: "Publish",
			title: ".civ5mod Packager",
			subtitle: "Review a mod folder and build a .civ5mod archive.",
			href: "/civ5mod-packager",
			keywords: ["civ5mod", "7z", "package", "archive", "ziper", "zipper", "7z builder"],
			preview: {
				copy: "Package a proper Civ V archive for your Workshop upload.",
				meta: buildPreviewMeta("Publish", "Steam Workshop"),
				details: ["Formats properly for Civ V Workshop uploads"],
			},
			priority: 9,
		},
		{
			id: "page-dds-converter",
			type: "Art & UI",
			title: "DDS Converter",
			subtitle: "Convert PNG files into Civ V DDS outputs.",
			href: "/dds-converter",
			keywords: ["dds", "texture", "atlas", "convert png"],
			preview: {
				copy: "Convert PNGs to DDS with Civ V mipmaps and formats.",
				meta: buildPreviewMeta("Convert", "PNG to DDS"),
				details: ["Presets for common batch conversions"],
			},
			priority: 8,
		},
		{
			id: "page-civ-icon-maker",
			type: "Art & UI",
			title: "Civ Icon Maker",
			subtitle: "Create civilization icons and export alpha masks for the game UI.",
			href: "/civ-icon-maker",
			keywords: ["icon maker", "civ icon", "alpha atlas", "leader icon"],
			priority: 8,
		},
		{
			id: gameArtGalleryResource.id,
			type: "Art & UI",
			title: gameArtGalleryResource.label,
			subtitle: gameArtGalleryResource.description,
			href: gameArtGalleryResource.href,
			identifiers: ["leader scenes", "leader scene viewer", "gallery"],
			keywords: ["leader scenes", "leader scene viewer", "game art", "icons", "alpha masks", "artwork", "gallery"],
			priority: 8,
		},
		{
			id: "page-ui-screen-viewer",
			type: "Art & UI",
			title: "UI Screen Helper",
			subtitle: "Preview artwork, text, and colors on Civilization V screens.",
			href: "/ui-screen-viewer",
			keywords: ["unit flag previewer", "city banner", "dawn of man", "diplomacy", "game setup"],
			priority: 8,
		},
		{
			id: "page-community-links",
			type: "Community",
			title: "Community Links",
			subtitle: "Jump to Discords, hubs, and shared Civ V modding references.",
			href: "/community-links",
			keywords: ["community", "discord", "links", "resources"],
			priority: 7,
		},
		...buildToolSectionItems(),
		...buildGalleryViews(),
		...buildDdsItems(),
	].map(withSearchIndex);

	function buildGeneratorItems(wizardCards) {
		return wizardCards.map((card) =>
			withSearchIndex({
				id: `generator-${referenceSlug(card.title)}`,
				type: "Generator",
				title: card.title,
				subtitle: compactText(card.copy, 120),
				href: `/template-generators?generator=${referenceSlug(card.title)}`,
				keywords: [card.stage, ...(card.asks || []), ...(card.outputs || [])],
				priority: 8,
				featured: card.title === "Civilization Starter",
				preview: {
					copy: compactText(card.copy, 180),
					meta: buildPreviewMeta(card.stage, `${card.asks?.length || 0} inputs`, `${card.outputs?.length || 0} outputs`),
					details: [...(card.asks || []).slice(0, 2), ...(card.outputs || []).slice(0, 2)].map((item) => compactText(item, 96)),
				},
			}),
		);
	}

	function buildPatternItems(recipeLaunchRecipes) {
		return recipeLaunchRecipes.map((recipe) =>
			withSearchIndex({
				id: `pattern-${referenceSlug(recipe.title)}`,
				type: "Pattern",
				title: recipe.title,
				subtitle: compactText(recipe.focus || recipe.copy, 120),
				href: `/pattern-library?pattern=${referenceSlug(recipe.title)}`,
				keywords: [recipe.focus, recipe.status, recipe.copy, ...(recipe.deliverables || [])],
				priority: 8,
				featured: recipe.title === "Dummy Building Scaffold" || recipe.title === "Trait / Leader / Civ Wiring",
				preview: {
					copy: compactText(recipe.copy, 180),
					meta: buildPreviewMeta(recipe.focus, recipe.status),
					details: (recipe.deliverables || []).slice(0, 3).map((item) => compactText(item, 96)),
				},
			}),
		);
	}

	function buildLuaMethodItems(luaData) {
		return luaData.methods.map((entry) =>
			withSearchIndex({
				id: `lua-method-${entry.id}`,
				type: "Lua Method",
				identifiers: [entry.id, entry.family + entry.callSurface],
				title: entry.methodName,
				subtitle: compactText(entry.summary || entry.displaySignature, 120),
				href: luaHref(entry.id, "methods", "lua-doc-signature"),
				keywords: [
					entry.family,
					entry.callSurface,
					entry.returnType,
					entry.displaySignature,
					...(entry.schemaTables || []),
					...(entry.parameters || []).flatMap((param) => [param.name, param.type, param.raw]),
				],
				priority: 7,
				resultGroup: "content",
				preview: {
					copy: compactText(entry.displaySignature, 180),
					meta: buildPreviewMeta(entry.family, entry.returnType, `${entry.parameterCount} params`),
					details: [compactText(entry.summary, 96), ...(entry.schemaTables || []).slice(0, 2).map((table) => `Schema: ${table}`)].filter(Boolean),
				},
			}),
		);
	}

	function buildLuaEventItems(luaData) {
		return luaData.gameEvents.map((entry) =>
			withSearchIndex({
				id: `lua-event-${entry.id}`,
				type: "GameEvent",
				identifiers: [entry.id, entry.name],
				title: `GameEvents.${entry.name}`,
				subtitle: compactText(entry.summary || entry.displaySignature, 120),
				href: luaHref(entry.id, "game-events", "lua-doc-signature"),
				keywords: ["Lua", "hook", entry.scope, entry.displaySignature, ...(entry.schemaTables || []), ...(entry.parameters || []).flatMap((param) => [param.name, param.type, param.raw])],
				priority: 7,
				resultGroup: "content",
				preview: {
					copy: compactText(entry.displaySignature, 180),
					meta: buildPreviewMeta(entry.scope, `${entry.parameterCount} params`, `${entry.schemaTables?.length || 0} schema links`),
					details: [compactText(entry.summary, 96), ...(entry.schemaTables || []).slice(0, 2).map((table) => `Schema: ${table}`)].filter(Boolean),
				},
			}),
		);
	}

	function buildSchemaTableItems(schemaData) {
		return schemaData.tables.map((table) =>
			withSearchIndex({
				id: `schema-table-${table.name}`,
				type: "Schema Table",
				title: table.name,
				subtitle: `${table.rowCount} rows · ${table.columnCount} columns`,
				href: schemaHref(table.name),
				keywords: ["schema", "table", ...schemaTableKeywords(table)],
				priority: PRIORITY_SCHEMA_TABLES.has(table.name) ? 10 : 6,
				featured: table.name === "Traits" || table.name === "Buildings" || table.name === "Civilizations",
				preview: {
					copy: `${table.name} has ${table.rowCount} rows, ${table.columnCount} columns, and ${table.foreignKeyCount} outgoing foreign keys in the local snapshot.`,
					meta: buildPreviewMeta(`${table.rowCount} rows`, `${table.columnCount} columns`, `${table.foreignKeyCount} refs`),
					details: (table.columns || []).slice(0, 4).map((column) => `${column.name} · ${column.type}`),
				},
			}),
		);
	}

	function buildSchemaColumnItems(schemaData) {
		return schemaData.tables.flatMap((table) =>
			(table.columns || []).map((column) =>
				withSearchIndex({
					id: `schema-column-${table.name}-${column.name}`,
					type: "Schema Column",
					identifiers: [column.name],
					title: `${table.name}.${column.name}`,
					subtitle: `${column.type}${column.primaryKey ? " · primary key" : column.notNull ? " · not null" : ""}`,
					href: schemaColumnHref(table.name, column.name),
					keywords: [table.name, column.name, column.type, column.defaultValue, column.primaryKey ? "primary key" : "", column.notNull ? "not null" : ""],
					priority: 4,
					searchBoost: PRIORITY_SCHEMA_TABLES.has(table.name) ? 42 : 0,
					resultGroup: "content",
					preview: {
						copy: `${column.name} is a ${column.type} column on ${table.name}.`,
						meta: buildPreviewMeta(table.name, column.primaryKey ? "Primary key" : "", column.notNull ? "Not null" : ""),
						details: [column.defaultValue !== null && column.defaultValue !== undefined && column.defaultValue !== "" ? `Default: ${column.defaultValue}` : ""].filter(Boolean),
					},
				}),
			),
		);
	}

	function buildSchemaRowItems(schemaData) {
		return schemaData.tables.flatMap((table) =>
			(table.rows || []).map((row, index) => {
				const primaryValue = rowPrimaryValue(row);
				const secondaryValue = rowSecondaryValue(row, primaryValue);
				return withSearchIndex({
					id: `schema-row-${table.name}-${index}`,
					type: "Schema Row",
					identifiers: [primaryValue],
					title: `${table.name} · ${compactText(primaryValue, 72)}`,
					subtitle: secondaryValue || `Row ${index + 1} in ${table.name}`,
					href: schemaHref(table.name, "rows", primaryValue, index),
					keywords: [table.name, rowSearchText(table.name, row)],
					priority: 2,
					searchBoost: PRIORITY_SCHEMA_TABLES.has(table.name) ? 56 : 0,
					resultGroup: "content",
					preview: {
						copy: `${primaryValue} in ${table.name}.`,
						meta: buildPreviewMeta(table.name, `Row ${index + 1}`),
						details: Object.entries(row || {})
							.filter(([, value]) => stringifyValue(value))
							.slice(0, 4)
							.map(([key, value]) => `${key}: ${compactText(stringifyValue(value), 72)}`),
					},
				});
			}),
		);
	}

	function buildTechTreeItems(schemaData, textByTag) {
		const technologyRows = schemaData.tables.find((table) => table.name === "Technologies")?.rows || [];
		const eraRows = schemaData.tables.find((table) => table.name === "Eras")?.rows || [];
		const eraByType = Object.fromEntries(eraRows.map((row) => [row.Type, row]));

		return technologyRows.map((row) => {
			const eraRow = eraByType[row.Era] || null;
			const title = resolveTextTag(row.Description, textByTag);
			const help = resolveTextTag(row.Help, textByTag);
			const eraLabel = eraRow ? resolveTextTag(eraRow.Description, textByTag) : formatIdentifier(row.Era, ["ERA_"]);
			return withSearchIndex({
				id: `tech-tree-${row.Type}`,
				type: "Technology",
				identifiers: [row.Type],
				title,
				subtitle: `Base Game · ${eraLabel} · ${row.Cost} science · G ${row.GridX},${row.GridY}`,
				href: `/tech-tree-viewer#${row.Type}`,
				keywords: [row.Type, row.Description, row.Help, row.Civilopedia, row.Quote, eraLabel, help],
				priority: 9,
				featured: row.Type === "TECH_AGRICULTURE" || row.Type === "TECH_WRITING" || row.Type === "TECH_RADIO",
				resultGroup: "content",
				preview: {
					copy: compactText(help || resolveTextTag(row.Civilopedia, textByTag), 180),
					meta: buildPreviewMeta(eraLabel, `${row.Cost} science`, `Grid ${row.GridX},${row.GridY}`),
					details: [row.Type, help ? compactText(help, 96) : "", row.Quote ? compactText(resolveTextTag(row.Quote, textByTag), 96) : ""].filter(Boolean),
				},
			});
		});
	}

	let currentHref = $state("");
	const mobile = new MediaQuery("(max-width: 799px)");
	let isOpen = $state(false);
	let expandedId = $state(null);
	let query = $state("");
	let activeIndex = $state(0);
	let announcement = $state("");
	let triggerButtonEl = $state();
	let dialogEl = $state();
	let searchInputEl = $state();
	let resultsEl = $state();
	let indexLoading = $state(false);
	let indexReady = $state(false);
	let indexError = $state("");
	let coreJumpItems = $state.raw([...PAGE_ITEMS, ...PEDIA_BASE_AUTHOR_ITEMS]);
	let extendedJumpItems = $state.raw([...PAGE_ITEMS, ...PEDIA_BASE_AUTHOR_ITEMS]);
	let galleryItems = $state.raw([]);
	const searchableItems = $derived([...extendedJumpItems, ...galleryItems]);

	function isTypingTarget(target) {
		return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
	}

	function shortcutLabel() {
		if (typeof navigator === "undefined") {
			return "Ctrl K";
		}
		return /mac|iphone|ipad/i.test(navigator.platform) ? "Cmd K" : "Ctrl K";
	}

	// Resolve only the visible matches, including nested Pedia pages and tool sections.
	function presentResult(item) {
		const resource = siteResourceForHref(item.href);
		const page = resource?.href === item.href;
		return {
			...item,
			icon: resource?.icon || "search",
			surface: resourceSurfaceClass(resource?.href),
			owner: page ? resource.groupLabel : resource?.label,
			type: page ? resource.kind : item.type,
			subtitle: page ? resource.description : item.subtitle,
		};
	}

	const results = $derived(quickJumpResults(coreJumpItems, searchableItems, query, {
		defaultLimit: DEFAULT_RESULTS, limit: MAX_RESULTS, rowMin: ROW_SEARCH_MIN_LENGTH, columnMin: COLUMN_SEARCH_MIN_LENGTH,
	}).map(presentResult));

	const resolvedActiveIndex = $derived(results.length ? Math.min(activeIndex, results.length - 1) : 0);
	const activePreviewItem = $derived(results[resolvedActiveIndex] ?? null);

	async function focusSearch() {
		await tick();
		searchInputEl?.focus();
		searchInputEl?.select?.();
	}

	// The gallery catalog is optional and never blocks the rest of search.
	let loadingGallery = false;
	async function ensureGalleryLoaded() {
		if (loadingGallery || galleryItems.length) return;
		loadingGallery = true;
		try {
			galleryItems = buildGalleryItems(await loadGalleryArtwork()).map(withSearchIndex);
		} catch {
			// The next search can retry if the catalog was unavailable.
		} finally {
			loadingGallery = false;
		}
	}

	async function ensureIndexLoaded() {
		if (indexReady || indexLoading) {
			return;
		}

		indexLoading = true;
		indexError = "";

		try {
			const [generatorModule, schemaModule, luaModule, civTextModule, screenModule, cbrxModule, religionModule] = await Promise.all([
				import("../data/generatorPageData.js"),
				import("../data/civ-schema.json"),
				import("../data/civ-lua-api.json"),
				import("../data/civ-text-en-us.json"),
				import("../ui-preview/metadata.js"),
				import("../data/cbrx-s5-tech-tree.json"),
				import("../data/religion-support.json"),
			]);
			const generatorItems = buildGeneratorItems(generatorModule.wizardCards || []);
			const patternItems = buildPatternItems(generatorModule.recipeLaunchRecipes || []);
			const luaMethodItems = buildLuaMethodItems(luaModule.default);
			const luaEventItems = buildLuaEventItems(luaModule.default);
			const schemaTableItems = buildSchemaTableItems(schemaModule.default);
			const schemaColumnItems = buildSchemaColumnItems(schemaModule.default);
			const schemaRowItems = buildSchemaRowItems(schemaModule.default);
			const techTreeItems = buildTechTreeItems(schemaModule.default, civTextModule.default || {});
			const { packs, religionCount } = religionModule.default;
			const pages = PAGE_ITEMS.map(page => page.id === "page-religion-support"
				? { ...page, preview: { ...page.preview, meta: buildPreviewMeta(religionCount + " entries", packs.length + " packs") } }
				: page);
			const directItems = [
				...buildReligionItems(packs),
				...buildScreenItems(screenModule.SCREEN_DEFINITIONS),
				...buildPlannerTaskItems(plannerTracks, plannerDeliverables),
				...buildCbrxTechItems(cbrxModule.default),
			].map(withSearchIndex);
			const pediaCollectionDefinitions = PEDIA_COLLECTIONS || [];
			const pediaEntryItems = buildPediaEntryItems(PEDIA_BASE_ENTRIES, pediaCollectionDefinitions);
			const pediaCollectionItems = buildPediaCollectionItems(groupPediaCollections(PEDIA_BASE_ENTRIES));
			const pediaCategoryItems = buildPediaCategoryItems(groupPediaCategories(PEDIA_BASE_ENTRIES));

			coreJumpItems = [...pages, ...PEDIA_BASE_AUTHOR_ITEMS, ...generatorItems, ...patternItems, ...techTreeItems, ...directItems, ...luaMethodItems, ...luaEventItems, ...schemaTableItems];
			extendedJumpItems = [...coreJumpItems, ...schemaColumnItems, ...schemaRowItems];
			extendedJumpItems = [...extendedJumpItems, ...pediaEntryItems, ...pediaCollectionItems, ...pediaCategoryItems];
			indexReady = true;
		} catch {
			indexError = "Couldn’t load the full search index.";
		} finally {
			indexLoading = false;
		}
	}

	function openPalette(initialQuery = "") {
		onOpen();
		currentHref = currentPath + window.location.search + window.location.hash;
		query = initialQuery;
		activeIndex = 0;
		announcement = "";
		expandedId = null;
		isOpen = true;
		void ensureIndexLoaded();
		void ensureGalleryLoaded();
		void focusSearch();
	}

	function closePalette() {
		isOpen = false;
		void tick().then(() => triggerButtonEl?.focus({ preventScroll: true }));
	}

	function resetSelection() {
		activeIndex = 0;
		announcement = "";
		expandedId = null;
		resultsEl.scrollTop = 0;
	}

	async function togglePreview(button, index) {
		activeIndex = index;
		const id = results[index].id;
		expandedId = expandedId === id ? null : id;
		await tick();
		button.closest(".quick-jump-item")?.scrollIntoView({ block: "nearest" });
	}

	function activateItem(item) {
		if (!item) return;
		closePalette();
		onJump(item.href, { reveal: true });
	}

	function selectAdjacent(delta) {
		if (!results.length) return;
		activeIndex = (resolvedActiveIndex + delta + results.length) % results.length;
		const item = results[activeIndex];
		announcement = `${item.title}, ${item.type}. ${item.subtitle}. ${activeIndex + 1} of ${results.length}.`;
		dialogEl?.querySelectorAll(".quick-jump-item-button")[activeIndex]?.scrollIntoView({ block: "nearest" });
	}

	function focusableDialogElements() {
		if (!dialogEl) {
			return [];
		}
		return Array.from(dialogEl.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])")).filter(
			(element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true",
		);
	}

	function trapDialogFocus(event) {
		if (event.key !== "Tab") {
			return;
		}
		const focusable = focusableDialogElements();
		if (!focusable.length) {
			event.preventDefault();
			searchInputEl?.focus?.();
			return;
		}
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	}

	function handlePaletteKeyDown(event) {
		if (event.isComposing) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			selectAdjacent(1);
			return;
		}
		if (event.key === "ArrowUp") {
			event.preventDefault();
			selectAdjacent(-1);
			return;
		}
		if (event.key === "Enter") {
			event.preventDefault();
			activateItem(results[resolvedActiveIndex]);
		}
	}

	function handleWindowKeyDown(event) {
		if (event.defaultPrevented || event.target.closest?.("dialog:modal")) return;
		const lowerKey = event.key.toLowerCase();
		const wantsShortcut = (event.metaKey || event.ctrlKey) && lowerKey === "k";
		const wantsSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !hasLocalSearch(currentPath);

		if (!isOpen && (wantsShortcut || (wantsSlash && !isTypingTarget(event.target)))) {
			event.preventDefault();
			openPalette();
			return;
		}

		if (!isOpen) return;
		if (event.key === "Escape") {
			event.preventDefault();
			closePalette();
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeyDown} />

{#snippet previewDetails(item)}
	{#if !mobile.current || (item.preview?.copy && item.preview.copy !== item.subtitle)}
		<p>{item.preview?.copy || item.subtitle}</p>
	{/if}
	{#if item.preview?.meta?.length}
		<div class="quick-jump-preview-meta">
			{#each item.preview.meta as meta}
				<span>{meta}</span>
			{/each}
		</div>
	{/if}
	{#if item.preview?.details?.length}
		<ul class="quick-jump-preview-list">
			{#each item.preview.details as detail}
				<li>{detail}</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div class="quick-jump relative">
	<button bind:this={triggerButtonEl} type="button" class="quick-jump-trigger" aria-label="Open quick jump" onclick={() => openPalette()}>
		<svg class="quick-jump-trigger-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true">
			<path
				d="M208 80C137.3 80 80 137.3 80 208s57.3 128 128 128s128-57.3 128-128S278.7 80 208 80zM0 208C0 93.1 93.1 0 208 0s208 93.1 208 208c0 45.1-14.3 86.8-38.6 120.9l124.9 124.9c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L332.1 374.2C298.8 398.7 255.8 416 208 416C93.1 416 0 322.9 0 208z"
			/>
		</svg>
		<span class="quick-jump-trigger-label uppercase">Search</span>
		<kbd class="quick-jump-trigger-shortcut">{shortcutLabel()}</kbd>
	</button>

	{#if isOpen}
		<div class="quick-jump-overlay" role="presentation" onclick={(event) => event.target === event.currentTarget && closePalette()} transition:fade={{ duration: 140 }}>
			<div bind:this={dialogEl} class="quick-jump-dialog" role="dialog" aria-modal="true" aria-label="Quick jump" tabindex="-1" onkeydown={trapDialogFocus}>
				<div class="quick-jump-header">
					<div class="quick-jump-input-wrap">
						<Icon name="search" size={21} />
						<input
							bind:this={searchInputEl}
							class="quick-jump-input"
							type="search"
							aria-label="Search tools and resources"
							aria-describedby="quick-jump-hint"
							bind:value={query}
							oninput={resetSelection}
							placeholder={mobile.current ? "Search CMC" : "Search tools, sections, and game data"}
							autocomplete="off"
							onkeydown={handlePaletteKeyDown}
						/>
					</div>
					<button class="quick-jump-close" type="button" aria-label="Close search" onclick={closePalette}>
						Close
					</button>
				</div>
				<div class="sr-only" role="status" aria-atomic="true">{announcement}</div>
				<div class="quick-jump-toolbar">
					<h2>{query.trim() ? "Search results" : "Suggested"}</h2>
					<div id="quick-jump-hint" class="quick-jump-hint">
						<span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span>
						<span><kbd>Enter</kbd> Open</span>
						<span><kbd>Esc</kbd> Close</span>
					</div>
				</div>
				{#if indexLoading || indexError}
					<div class="quick-jump-message" role="status">
						{#if indexError}
							{indexError} <button onclick={ensureIndexLoaded}>Try Again</button>
						{:else}
							Loading more search results…
						{/if}
					</div>
				{/if}
				<div class="quick-jump-body" class:has-preview={activePreviewItem && !mobile.current}>
					<ul class="quick-jump-results" bind:this={resultsEl}>
						{#each results as item, index (item.id)}
							<li class={["quick-jump-item", item.surface]}>
								<a
									href={item.href}
									aria-current={currentHref === item.href ? "location" : undefined}
									class="quick-jump-item-button"
									class:is-active={index === resolvedActiveIndex}
									onmousemove={() => activeIndex = index}
									onfocus={() => activeIndex = index}
									onclick={(event) => {
										if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
										event.preventDefault();
										activateItem(item);
									}}
								>
									<span class="result-icon"><Icon name={item.icon} size={21} /></span>
									<span class="result-text">
										<span class="result-heading">
											<span class="quick-jump-item-title">{item.title}</span>
											<span class="quick-jump-item-meta">{item.type}</span>
											{#if currentHref === item.href}<span class="current-result">Current</span>{/if}
										</span>
										<span class="quick-jump-item-subtitle">{item.subtitle}</span>
									</span>
								</a>
								{#if mobile.current && item.preview}
									<button
										type="button"
										class="preview-toggle"
										aria-label={"Preview " + item.title}
										aria-expanded={expandedId === item.id}
										onclick={event => togglePreview(event.currentTarget, index)}
									>
										<Icon name={expandedId === item.id ? "up" : "down"} size={19} />
									</button>
									{#if expandedId === item.id}
										<div class="mobile-preview">{@render previewDetails(item)}</div>
									{/if}
								{/if}
							</li>
						{:else}
							{#if !indexLoading}
								<li class="quick-jump-empty" role="status">
									<strong>No matches found</strong>
									Try a tool name, a civilization, or a shorter search.
								</li>
							{/if}
						{/each}
					</ul>
					{#if activePreviewItem && !mobile.current}
						{@const item = activePreviewItem}
						<aside class={["quick-jump-preview", item.surface]} aria-label="Selected result preview">
							<div class="preview-heading">
								<span class="result-icon"><Icon name={item.icon} size={25} /></span>
								<span>{item.owner || item.type}</span>
							</div>
							<h3 class="quick-jump-preview-title">{item.title}</h3>
							{@render previewDetails(item)}
						</aside>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.quick-jump-message button { color:var(--accent-soft); font-weight:800; text-decoration:underline; background:none; border:0; cursor:pointer; }

	.quick-jump-trigger {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		block-size: 2.2rem;
		color: var(--ink);
		background: transparent;
		border: 1px solid color-mix(in oklch, var(--ink) 22%, transparent);
		border-radius: 999px;
		padding: 0.25rem 0.55rem;
		cursor: pointer;
		transition:
			border-color 0.2s ease,
			color 0.2s ease,
			background 0.2s ease;
	}

	.quick-jump-trigger:hover {
		color: var(--accent);
		border-color: color-mix(in oklch, var(--accent) 70%, transparent);
		background: color-mix(in oklch, var(--accent) 12%, transparent);
	}

	.quick-jump-trigger-icon {
		inline-size: 0.9rem;
		block-size: 0.9rem;
		fill: currentColor;
	}

	.quick-jump-trigger-label {
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-box: trim-both cap alphabetic;
	}

	.quick-jump-trigger-shortcut {
		border: 1px solid color-mix(in oklch, var(--ink) 24%, transparent);
		border-radius: 6px;
		color: color-mix(in oklch, var(--muted-ink) 78%, white 22%);
		background: color-mix(in oklch, var(--control-bg) 90%, black 10%);
		font-size: 0.65rem;
		font-weight: 700;
		padding: 0.08rem 0.35rem;
	}

	.quick-jump-overlay {
		position: fixed;
		inset: 0;
		z-index: 70;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		background: #070606bd;
		padding: clamp(1rem, 8dvh, 5rem) 1rem 1rem;
	}

	.quick-jump-dialog {
		display: flex;
		flex-direction: column;
		inline-size: min(60rem, 100%);
		max-block-size: 100%;
		gap: .9rem;
		padding: 1.1rem;
		border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--panel-border));
		border-radius: 1.1rem;
		background:
			radial-gradient(ellipse at top right, color-mix(in srgb, var(--accent) 9%, transparent), transparent 48%),
			#171616;
		box-shadow: 0 1rem 4rem #000a;
	}

	.quick-jump-header,
	.quick-jump-input-wrap,
	.quick-jump-toolbar,
	.quick-jump-hint,
	.preview-heading {
		display: flex;
		align-items: center;
		gap: .75rem;
	}

	.quick-jump-input-wrap {
		flex: 1;
		min-inline-size: 0;
		padding-inline: .9rem;
		color: var(--muted-ink);
		background: var(--input-bg);
		border: 1px solid var(--panel-border);
		border-radius: .75rem;
	}
	.quick-jump-input-wrap:focus-within {
		color: var(--accent-soft);
		border-color: var(--accent-soft);
	}
	.quick-jump-input {
		flex: 1;
		min-inline-size: 0;
		field-sizing: fixed;
		color: var(--ink);
		color-scheme: dark;
		background: transparent;
		border: none;
		outline: none;
		font-size: 1.05rem;
		font-weight: 600;
		padding-block: .75rem;
	}
	.quick-jump-input::placeholder { color: var(--muted-ink); font-weight: 400; }
	.quick-jump-close {
		display: grid;
		place-items: center;
		min-block-size: 2.75rem;
		padding-inline: .75rem;
		font-size: .88rem;
		font-weight: 700;
		background: var(--control-bg);
		border: 1px solid var(--panel-border);
		border-radius: .7rem;
		cursor: pointer;
	}

	.quick-jump-toolbar { justify-content: space-between; }
	.quick-jump-toolbar h2 {
		font: 700 1.08rem/1.25 var(--font-heading);
	}
	.quick-jump-hint, .quick-jump-message {
		color: var(--muted-ink);
		font-size: .8rem;
	}
	.quick-jump-hint kbd {
		border: 1px solid var(--panel-border);
		border-radius: .3rem;
		background: var(--control-bg);
		color: var(--ink);
		font: 700 .72rem var(--font-body);
		padding: .12rem .35rem;
	}

	.quick-jump-body {
		display: grid;
		min-block-size: 0;
		gap: 1rem;
		grid-template-columns: minmax(0, 1fr);
	}
	.quick-jump-body.has-preview {
		grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
	}
	.quick-jump-results, .quick-jump-preview {
		overflow-y: auto;
		overscroll-behavior: contain;
		overflow-wrap: anywhere;
		scrollbar-width: thin;
	}
	.quick-jump-results {
		list-style: none;
		display: grid;
		align-content: start;
		gap: .5rem;
		scroll-padding-block: .3rem;
	}
	.quick-jump-item {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		border-radius: .8rem;
		background: color-mix(in srgb, var(--surface-panel) 90%, #282222);
		border: 1px solid color-mix(in srgb, var(--surface-border) 65%, var(--panel-border));
	}
	.quick-jump-item-button,
	.quick-jump-item-button:hover {
		display: flex;
		align-items: center;
		gap: .75rem;
		border: 0;
		background: none;
		margin: 0;
		border-radius: inherit;
		padding: .7rem .8rem;
		transform: none;
		text-shadow: none;
		font-weight: 400;
	}
	.quick-jump-item:has(.is-active),
	.quick-jump-preview {
		background:
			radial-gradient(ellipse at top right, color-mix(in srgb, var(--surface-highlight) 16%, transparent), transparent 65%),
			color-mix(in srgb, var(--surface-panel) 88%, #231d1b);
	}
	.quick-jump-item:has(.is-active) {
		border-color: var(--surface-highlight);
		box-shadow: inset 0 0 0 1px var(--surface-highlight);
	}
	.quick-jump-item-button:focus-visible {
		outline: 2px solid var(--surface-highlight-strong);
		outline-offset: -3px;
	}
	.result-icon {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 2.35rem;
		aspect-ratio: 1;
		border-radius: .65rem;
		background: color-mix(in srgb, var(--surface-highlight) 14%, transparent);
		color: var(--surface-highlight-strong);
	}
	.result-text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: .2rem;
	}
	.result-heading {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: .25rem .6rem;
	}
	.quick-jump-item-title {
		font: 700 .96rem/1.3 var(--font-heading);
	}
	.quick-jump-item-meta, .quick-jump-preview-meta span {
		font-size: .72rem;
		font-weight: 800;
		line-height: 1.45;
		color: var(--surface-highlight-strong);
		background: color-mix(in srgb, var(--surface-highlight) 10%, transparent);
		border-radius: .35rem;
		padding: .1rem .42rem;
	}
	.current-result { color: var(--surface-highlight-strong); font-size: .75rem; font-weight: 700; }
	.quick-jump-item-subtitle {
		color: var(--muted-ink);
		font-size: .85rem;
		line-height: 1.4;
	}
	.quick-jump-empty {
		display: grid;
		justify-items: center;
		gap: .3rem;
		text-align: center;
		padding: 1.5rem .5rem;
		color: var(--muted-ink);
		font-size: .9rem;
	}
	.quick-jump-empty strong { font-size: 1rem; color: var(--ink); }

	.quick-jump-preview {
		align-self: start;
		max-block-size: 100%;
		border: 1px solid color-mix(in srgb, var(--surface-highlight) 35%, var(--surface-border));
		border-radius: .9rem;
		padding: 1.1rem;
		color: var(--muted-ink);
		font-size: .92rem;
	}
	.preview-heading {
		color: var(--surface-highlight-strong);
		font-size: .8rem;
		font-weight: 800;
		letter-spacing: .06em;
		text-transform: uppercase;
	}
	.preview-heading .result-icon { inline-size: 2.75rem; }
	.quick-jump-preview-title {
		color: var(--ink);
		font: 700 1.3rem/1.3 var(--font-heading);
		margin-block: .95rem .5rem;
	}
	.quick-jump-preview-meta {
		display: flex;
		flex-wrap: wrap;
		gap: .4rem;
		margin-block-start: .9rem;
	}
	.quick-jump-preview-list {
		border-block-start: 1px solid color-mix(in srgb, var(--surface-highlight) 24%, transparent);
		margin-block-start: 1rem;
		padding: .9rem 0 0 1.1rem;
		display: grid;
		gap: .45rem;
		font-size: .85rem;
	}
	.quick-jump-preview-list li::marker { color: var(--surface-highlight-strong); }

	@media (max-width: 799px) {
		.quick-jump-trigger {
			inline-size: 2.2rem;
			justify-content: center;
			padding: 0.25rem;
			border-color: transparent;
		}
		.quick-jump-trigger-label,
		.quick-jump-trigger-shortcut,
		.quick-jump-hint { display: none; }
		.quick-jump-overlay { padding: .65rem; }
		.quick-jump-dialog { padding: .75rem; gap: .75rem; }
		.preview-toggle {
			width: 2.75rem;
			height: 2.75rem;
			display: grid;
			place-items: center;
			border: 0;
			border-radius: .6rem;
			background: transparent;
			color: var(--surface-highlight-strong);
			cursor: pointer;
		}
		.mobile-preview {
			grid-column: 1 / -1;
			padding: .7rem;
			border-top: 1px solid var(--surface-border);
			color: var(--muted-ink);
			font-size: .85rem;
		}
		.quick-jump-header, .quick-jump-input-wrap { gap: .5rem; }
		.quick-jump-input-wrap { padding-inline: .6rem; }
		.quick-jump-input { font-size: 1rem; }
		.quick-jump-item-button, .quick-jump-item-button:hover { padding: .65rem; gap: .6rem; }
		.quick-jump-item:has(.preview-toggle) .quick-jump-item-button { padding-inline-end: 0; }
		.quick-jump-item-title { font-size: .9rem; }
		.quick-jump-item-subtitle { font-size: .81rem; }
		.result-icon { inline-size: 2rem; }
	}
</style>
