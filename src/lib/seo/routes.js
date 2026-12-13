import { DEFAULT_ROBOTS, ROUTE_SEO, SITE_LOGO, SITE_NAME, SITE_URL, socialPreview, topLevelSeo } from "./pageMetadata.js";
export { DEFAULT_ROBOTS, SITE_LOGO, SITE_NAME, SITE_URL } from "./pageMetadata.js";

export const SITE_IMAGE = topLevelSeo("/").image;
const MODDED_CIVS_PEDIA_PATH = "/modded-civs-pedia";

const SAME_AS_URLS = ["https://discord.gg/yf8jUXf", "https://old.reddit.com/r/civmoddingcentral/"];

import { BUILTIN_MODDED_CIVS } from "../data/moddedCivsPedia.js";
import { PEDIA_COLLECTIONS } from "../data/pediaCollections.js";
import { buildUniquePages, UNIQUE_INDEX } from "../utils/pediaUniques.js";
import { uniquePageSeo } from "./pediaUniquePage.js";
import { pediaSeoCategories } from "./pediaCategories.js";
import { groupPediaCollections, normalizePediaEntry } from "../utils/moddedCivsPedia.js";
import { sortPediaEntries } from "../utils/pediaSorting.js";
import PEDIA_AUTHOR_PROFILES from "../data/pediaAuthorProfiles.json";

function slugifySeoValue(value) {
	return String(value || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

function uniqueNonEmpty(values) {
	return [...new Set((values || []).map((value) => String(value || "").trim()).filter(Boolean))];
}

function compactText(value) {
	return String(value || "")
		.replace(/\s+/g, " ")
		.trim();
}

function truncateDescription(value, maxLength = 175) {
	const text = compactText(value);
	if (!text || text.length <= maxLength) {
		return text;
	}
	const truncated = text.slice(0, maxLength - 1);
	const lastSpace = truncated.lastIndexOf(" ");
	return `${(lastSpace > 96 ? truncated.slice(0, lastSpace) : truncated).trim()}...`;
}

function parseLastUpdatedDate(value) {
	const raw = compactText(value);
	if (!raw) {
		return "";
	}
	const parsed = Date.parse(raw);
	if (Number.isNaN(parsed)) {
		return "";
	}
	return new Date(parsed).toISOString();
}

function entryPreviewFacts(entry) {
	return uniqueNonEmpty([
		entry?.leader ? `Leader: ${entry.leader}` : "",
		entry?.identity?.capital ? `Capital: ${entry.identity.capital}` : "",
		entryAuthors(entry).length ? `Author: ${entryAuthors(entry).join(", ")}` : "",
	]);
}

function entryPreviewDescription(entry) {
	const base = compactText(entry?.summary || entry?.overview?.civilization?.body || `Browse the ${entry?.title || "custom civilization"} entry in the Modded Civs Pedia on Civ Modding Central.`);
	const facts = entryPreviewFacts(entry).slice(0, 3);
	return truncateDescription(facts.length ? `${base} ${facts.join(". ")}.` : base);
}

function primaryAuthor(entry) {
	return (entry?.credits || []).find((credit) => /\bauthor\b/i.test(credit?.role || ""))?.name || entry?.credits?.[0]?.name || "Unknown Author";
}

function entryAuthors(entry) {
	const authors = uniqueNonEmpty(entry?.authors);
	if (authors.length) {
		return authors;
	}
	const creditAuthors = uniqueNonEmpty((entry?.credits || []).filter((credit) => /\bauthor\b/i.test(credit?.role || "")).map((credit) => credit?.name));
	if (creditAuthors.length) {
		return creditAuthors;
	}
	const fallback = compactText(primaryAuthor(entry));
	return fallback ? [fallback] : [];
}

function entryPath(entry) {
	return `${MODDED_CIVS_PEDIA_PATH}/civilizations/${slugifySeoValue(entry?.slug || entry?.title)}`;
}

function collectionPath(collection) {
	return `${MODDED_CIVS_PEDIA_PATH}/collection/${slugifySeoValue(collection?.id || collection?.title)}`;
}

function categoryPath(category) {
	return `${MODDED_CIVS_PEDIA_PATH}/category/${slugifySeoValue(category?.id || category?.title)}`;
}

function authorPath(authorName) {
	return `${MODDED_CIVS_PEDIA_PATH}/author/${slugifySeoValue(authorName)}`;
}

function entryAbout(entry) {
	return uniqueNonEmpty([
		entry?.title,
		entry?.leader,
		entry?.identity?.culture,
		entry?.identity?.empireName,
		...(entry?.identity?.religion || []),
		...(entry?.collections || []).map((collection) => collection?.title),
	]);
}

const BUILTIN_PEDIA_ENTRIES = BUILTIN_MODDED_CIVS.map((entry) => normalizePediaEntry(entry));
const BUILTIN_PEDIA_COLLECTIONS = groupPediaCollections(BUILTIN_PEDIA_ENTRIES);
const BUILTIN_PEDIA_CATEGORIES = pediaSeoCategories(BUILTIN_PEDIA_ENTRIES, PEDIA_COLLECTIONS, [
	...PEDIA_AUTHOR_PROFILES.map(profile => profile.name), ...BUILTIN_PEDIA_ENTRIES.flatMap(entryAuthors),
]);
const BUILTIN_PEDIA_AUTHORS = (() => {
	const bySlug = new Map();
	for (const entry of BUILTIN_PEDIA_ENTRIES) {
		for (const authorName of entryAuthors(entry)) {
			const slug = slugifySeoValue(authorName);
			if (!slug) {
				continue;
			}
			const existing = bySlug.get(slug);
			if (existing) {
				existing.entries.push(entry);
				continue;
			}
			const profile = (PEDIA_AUTHOR_PROFILES || []).find((candidate) => slugifySeoValue(candidate?.name) === slug) || null;
			bySlug.set(slug, {
				slug,
				name: authorName,
				blurb: compactText(profile?.blurb),
				links: Array.isArray(profile?.links) ? profile.links.filter((link) => compactText(link?.href) && compactText(link?.label)) : [],
				entries: [entry],
			});
		}
	}
	return [...bySlug.values()]
		.map((author) => ({
			...author,
			entries: sortPediaEntries(author.entries),
		}))
		.sort((left, right) => left.name.localeCompare(right.name));
})();

let builtinUniquePages;

function findPediaEntryByPath(pathname) {
	const normalizedPath = normalizeSeoPath(pathname);
	if (!normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/`)) {
		return null;
	}
	if (
		normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/author/`) ||
		normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/collection/`) ||
		normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/category/`)
	) {
		return null;
	}
	const slug = normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/civilizations/`)
		? normalizedPath.slice(`${MODDED_CIVS_PEDIA_PATH}/civilizations/`.length)
		: normalizedPath.slice(MODDED_CIVS_PEDIA_PATH.length + 1);
	if (!slug) {
		return null;
	}
	return BUILTIN_PEDIA_ENTRIES.find((entry) => slugifySeoValue(entry?.slug || entry?.title) === slug) || null;
}

function findPediaCollectionByPath(pathname) {
	const normalizedPath = normalizeSeoPath(pathname);
	if (!normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/collection/`)) {
		return null;
	}
	const slug = normalizedPath.slice(`${MODDED_CIVS_PEDIA_PATH}/collection/`.length);
	if (!slug) {
		return null;
	}
	return BUILTIN_PEDIA_COLLECTIONS.find((collection) => slugifySeoValue(collection?.id || collection?.title) === slug) || null;
}

function findPediaCategoryByPath(pathname) {
	const normalizedPath = normalizeSeoPath(pathname);
	if (!normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/category/`)) {
		return null;
	}
	const slug = normalizedPath.slice(`${MODDED_CIVS_PEDIA_PATH}/category/`.length);
	if (!slug) {
		return null;
	}
	return BUILTIN_PEDIA_CATEGORIES.find((category) => slugifySeoValue(category?.id || category?.title) === slug) || null;
}

function findPediaAuthorByPath(pathname) {
	const normalizedPath = normalizeSeoPath(pathname);
	if (!normalizedPath.startsWith(`${MODDED_CIVS_PEDIA_PATH}/author/`)) {
		return null;
	}
	const slug = normalizedPath.slice(`${MODDED_CIVS_PEDIA_PATH}/author/`.length);
	if (!slug) {
		return null;
	}
	return BUILTIN_PEDIA_AUTHORS.find((author) => author.slug === slug) || null;
}

function getPediaEntrySeo(pathname) {
	const entry = findPediaEntryByPath(pathname);
	if (!entry) {
		return null;
	}

	const normalizedPath = normalizeSeoPath(pathname);
	const titleBase = entry?.leader ? `${entry.title} (${entry.leader})` : entry.title;
	const description = entryPreviewDescription(entry);
	const keywords = uniqueNonEmpty([
		entry?.title,
		entry?.leader,
		...entryAuthors(entry),
		entry?.identity?.culture,
		...(entry?.collections || []).map((collection) => collection?.title),
		"Civilization V custom civilization",
		"Civ 5 modded civs pedia",
	]).join(", ");
	const dateModified = parseLastUpdatedDate(entry?.source?.lastUpdated);
	const articleTags = uniqueNonEmpty([
		entry?.identity?.culture,
		entry?.identity?.capital,
		...entryAuthors(entry),
		...(entry?.identity?.religion || []),
		...(entry?.collections || []).map((collection) => collection?.title),
	]).slice(0, 8);

	return {
		title: `${titleBase} | Modded Civs Pedia | Civ Modding Central`,
		description,
		keywords,
		pageType: "Article",
		openGraphType: "article",
		pathname: normalizedPath,
		canonical: `${SITE_URL}${normalizedPath}`,
		...socialPreview(normalizedPath, titleBase),
		robots: DEFAULT_ROBOTS,
		dateModified,
		authorName: entryAuthors(entry).join(", "),
		articleAuthor: entryAuthors(entry).join(", "),
		articleSection: "Custom Civilizations",
		articleTags,
		twitterLabel1: "Leader",
		twitterData1: entry?.leader || "",
		twitterLabel2: entry?.identity?.capital || "",
		twitterData2: entry?.identity?.capital || "",
		entry,
		parentPath: MODDED_CIVS_PEDIA_PATH,
		parentName: ROUTE_SEO[MODDED_CIVS_PEDIA_PATH].title.replace(/\s+\|\s+Civ Modding Central$/, ""),
	};
}

function getPediaCollectionSeo(pathname) {
	const collection = findPediaCollectionByPath(pathname);
	if (!collection) {
		return null;
	}

	const normalizedPath = normalizeSeoPath(pathname);
	const description = truncateDescription(
		collection?.blurb ||
			`${collection.entries.length} member civ${collection.entries.length === 1 ? "" : "s"} in the ${collection.title} collection from the Modded Civs Pedia on Civ Modding Central.`,
	);

	return {
		title: `${collection.title} | Modded Civs Pedia | Civ Modding Central`,
		description,
		keywords: uniqueNonEmpty([
			collection?.title,
			...(collection?.aliases || []),
			...collection.entries.slice(0, 8).flatMap((entry) => [entry?.title, entry?.leader]),
			"Civilization V custom civilization collection",
			"Civ 5 modded civs pedia",
		]).join(", "),
		pageType: "CollectionPage",
		openGraphType: "website",
		pathname: normalizedPath,
		canonical: `${SITE_URL}${normalizedPath}`,
		...socialPreview(normalizedPath, collection.title),
		robots: DEFAULT_ROBOTS,
		collection,
		parentPath: MODDED_CIVS_PEDIA_PATH,
		parentName: ROUTE_SEO[MODDED_CIVS_PEDIA_PATH].title.replace(/\s+\|\s+Civ Modding Central$/, ""),
	};
}

function getPediaCategorySeo(pathname) {
	const category = findPediaCategoryByPath(pathname);
	if (!category) {
		return null;
	}

	const normalizedPath = normalizeSeoPath(pathname);
	const description = truncateDescription(`${category.entries.length} civ${category.entries.length === 1 ? "" : "s"} tagged with ${category.title} in the Modded Civs Pedia on Civ Modding Central.`);

	return {
		title: `${category.title} | Modded Civs Pedia | Civ Modding Central`,
		description,
		keywords: uniqueNonEmpty([
			category?.title,
			...category.entries.slice(0, 8).flatMap((entry) => [entry?.title, entry?.leader]),
			"Civilization V custom civilization category",
			"Civ 5 modded civs pedia",
		]).join(", "),
		pageType: "CollectionPage",
		openGraphType: "website",
		pathname: normalizedPath,
		canonical: `${SITE_URL}${normalizedPath}`,
		...socialPreview(normalizedPath, category.title),
		robots: DEFAULT_ROBOTS,
		category,
		parentPath: MODDED_CIVS_PEDIA_PATH,
		parentName: ROUTE_SEO[MODDED_CIVS_PEDIA_PATH].title.replace(/\s+\|\s+Civ Modding Central$/, ""),
	};
}

function getPediaAuthorSeo(pathname) {
	const author = findPediaAuthorByPath(pathname);
	if (!author) {
		return null;
	}

	const normalizedPath = normalizeSeoPath(pathname);
	const description = truncateDescription(
		author.blurb || `Browse ${author.entries.length} modded Civilization V civ${author.entries.length === 1 ? "" : "s"} by ${author.name} in the Modded Civs Pedia on Civ Modding Central.`,
	);

	return {
		title: `${author.name} | Modded Civs Pedia | Civ Modding Central`,
		description,
		keywords: uniqueNonEmpty([author.name, ...author.entries.slice(0, 8).flatMap((entry) => [entry?.title, entry?.leader]), "Civilization V mod author", "Civ 5 modded civs pedia"]).join(", "),
		pageType: "ProfilePage",
		openGraphType: "profile",
		pathname: normalizedPath,
		canonical: `${SITE_URL}${normalizedPath}`,
		...socialPreview(normalizedPath, author.name),
		robots: DEFAULT_ROBOTS,
		author: author.name,
		authorPage: author,
		parentPath: MODDED_CIVS_PEDIA_PATH,
		parentName: ROUTE_SEO[MODDED_CIVS_PEDIA_PATH].title.replace(/\s+\|\s+Civ Modding Central$/, ""),
	};
}

export function normalizeSeoPath(value) {
	const raw = String(value || "").trim();
	if (!raw || raw === "/") {
		return "/";
	}

	const withoutQuery = raw.split("#")[0].split("?")[0] || "/";
	if (withoutQuery === "/") {
		return "/";
	}

	const path = withoutQuery.replace(/\/+$/, "") || "/";
	if (path === "/civ5mod-ziper") return "/civ5mod-packager";
	return path === "/guided-planner-preview" ? "/guided-planner" : path;
}

export function getRouteSeo(pathname) {
	const normalizedPath = normalizeSeoPath(pathname);
	if (normalizedPath === UNIQUE_INDEX || normalizedPath.startsWith(UNIQUE_INDEX + "/")) {
		builtinUniquePages ??= buildUniquePages(BUILTIN_PEDIA_ENTRIES);
		const group = builtinUniquePages.get(normalizedPath);
		if (group) return uniquePageSeo(group);
		return { ...topLevelSeo(MODDED_CIVS_PEDIA_PATH), canonical: SITE_URL + normalizedPath, pathname: normalizedPath };
	}
	const pediaCollectionSeo = getPediaCollectionSeo(normalizedPath);
	if (pediaCollectionSeo) {
		return pediaCollectionSeo;
	}
	const pediaCategorySeo = getPediaCategorySeo(normalizedPath);
	if (pediaCategorySeo) {
		return pediaCategorySeo;
	}
	const pediaAuthorSeo = getPediaAuthorSeo(normalizedPath);
	if (pediaAuthorSeo) {
		return pediaAuthorSeo;
	}
	const pediaSeo = getPediaEntrySeo(normalizedPath);
	if (pediaSeo) {
		return pediaSeo;
	}
	return topLevelSeo(normalizedPath);
}

export function buildStructuredData(pathname) {
	const seo = typeof pathname === "string" ? getRouteSeo(pathname) : pathname;
	const pageName = seo.title.replace(/\s+\|\s+Civ Modding Central$/, "");
	const pageId = `${seo.canonical}#webpage`;
	const graph = [
		{
			"@type": "Organization",
			"@id": `${SITE_URL}/#organization`,
			name: SITE_NAME,
			url: SITE_URL,
			logo: SITE_LOGO,
			sameAs: SAME_AS_URLS,
		},
		{
			"@type": "WebSite",
			"@id": `${SITE_URL}/#website`,
			name: SITE_NAME,
			url: SITE_URL,
			description: ROUTE_SEO["/"].description,
			publisher: { "@id": `${SITE_URL}/#organization` },
		},
	];

	if (seo.pathname !== "/") {
		const breadcrumbItems = [
			{
				"@type": "ListItem",
				position: 1,
				name: "Home",
				item: `${SITE_URL}/`,
			},
		];
		if (seo.parentPath && seo.parentName) {
			breadcrumbItems.push({
				"@type": "ListItem",
				position: 2,
				name: seo.parentName,
				item: `${SITE_URL}${seo.parentPath}`,
			});
			breadcrumbItems.push({
				"@type": "ListItem",
				position: 3,
				name: seo.title.replace(/\s+\|\s+Civ Modding Central$/, ""),
				item: seo.canonical,
			});
		} else {
			breadcrumbItems.push({
				"@type": "ListItem",
				position: 2,
				name: seo.title.replace(/\s+\|\s+Civ Modding Central$/, ""),
				item: seo.canonical,
			});
		}

		graph.push({
			"@type": "BreadcrumbList",
			itemListElement: breadcrumbItems,
		});
	}

	const pageObject = {
		"@type": seo.pageType,
		"@id": pageId,
		name: pageName,
		url: seo.canonical,
		description: seo.description,
		isPartOf: { "@id": `${SITE_URL}/#website` },
		about: "Civilization V modding",
		image: seo.image,
		inLanguage: "en",
		keywords: seo.keywords,
		mainEntityOfPage: seo.canonical,
	};

	if (seo.pageType === "WebApplication" || seo.pageType === "SoftwareApplication") {
		pageObject.applicationCategory = seo.applicationCategory || "DeveloperApplication";
		pageObject.operatingSystem = seo.operatingSystem || (seo.pageType === "WebApplication" ? "Any" : "Windows, macOS, Linux");
		pageObject.isAccessibleForFree = true;
		pageObject.offers = {
			"@type": "Offer",
			price: "0",
			priceCurrency: "USD",
		};
		if (seo.softwareVersion) {
			pageObject.softwareVersion = seo.softwareVersion;
		}
		if (seo.pageType === "WebApplication") {
			pageObject.browserRequirements = "Requires a modern web browser and JavaScript.";
		}
	}

	if (seo.pageType === "Article" && seo.entry) {
		pageObject.author = entryAuthors(seo.entry).map((name) => ({
			"@type": "Person",
			name,
		}));
		pageObject.headline = pageName;
		pageObject.about = entryAbout(seo.entry);
		if (seo.dateModified) {
			pageObject.dateModified = seo.dateModified;
		}
	}

	if (seo.collection) {
		const itemListId = `${seo.canonical}#itemlist`;
		graph.push({
			"@type": "ItemList",
			"@id": itemListId,
			name: `${seo.collection.title} civ entries`,
			itemListOrder: "https://schema.org/ItemListOrderAscending",
			numberOfItems: seo.collection.entries.length,
			itemListElement: seo.collection.entries.map((entry, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: entry?.leader ? `${entry.title} (${entry.leader})` : entry.title,
				url: `${SITE_URL}${entryPath(entry)}`,
			})),
		});
		pageObject.mainEntity = { "@id": itemListId };
		pageObject.about = uniqueNonEmpty([seo.collection.title, "Civilization V custom civilization collection"]);
	}

	if (seo.category) {
		const itemListId = `${seo.canonical}#itemlist`;
		graph.push({
			"@type": "ItemList",
			"@id": itemListId,
			name: `${seo.category.title} civ entries`,
			itemListOrder: "https://schema.org/ItemListOrderAscending",
			numberOfItems: seo.category.entries.length,
			itemListElement: seo.category.entries.map((entry, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: entry?.leader ? `${entry.title} (${entry.leader})` : entry.title,
				url: `${SITE_URL}${entryPath(entry)}`,
			})),
		});
		pageObject.mainEntity = { "@id": itemListId };
		pageObject.about = uniqueNonEmpty([seo.category.title, "Civilization V custom civilization category"]);
	}

	if (seo.authorPage) {
		const personId = `${seo.canonical}#person`;
		const itemListId = `${seo.canonical}#itemlist`;
		graph.push({
			"@type": "Person",
			"@id": personId,
			name: seo.authorPage.name,
			description: seo.authorPage.blurb || undefined,
			image: seo.image,
			sameAs: seo.authorPage.links.map((link) => link.href),
		});
		graph.push({
			"@type": "ItemList",
			"@id": itemListId,
			name: `${seo.authorPage.name} civ entries`,
			itemListOrder: "https://schema.org/ItemListOrderAscending",
			numberOfItems: seo.authorPage.entries.length,
			itemListElement: seo.authorPage.entries.map((entry, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: entry?.leader ? `${entry.title} (${entry.leader})` : entry.title,
				url: `${SITE_URL}${entryPath(entry)}`,
			})),
		});
		pageObject.mainEntity = { "@id": personId };
		pageObject.hasPart = { "@id": itemListId };
		pageObject.about = uniqueNonEmpty([seo.authorPage.name, "Civilization V mod author"]);
	}

	graph.push(pageObject);
	return {
		"@context": "https://schema.org",
		"@graph": graph,
	};
}

export function getStructuredDataJson(pathname) {
	return JSON.stringify(buildStructuredData(pathname), null, 2);
}

function updateMetaTag(id, content) {
	const element = typeof document !== "undefined" ? document.getElementById(id) : null;
	if (!element || typeof content !== "string") {
		return;
	}
	element.setAttribute("content", content);
}

export function applyDocumentSeo(pathname) {
	if (typeof document === "undefined") {
		return;
	}

	const seo = getRouteSeo(pathname);
	document.title = seo.title;
	updateMetaTag("meta-description", seo.description);
	updateMetaTag("meta-keywords", seo.keywords);
	updateMetaTag("meta-robots", seo.robots);
	updateMetaTag("meta-author", seo.authorName || seo.author || "");
	updateMetaTag("meta-og-type", seo.openGraphType || "website");
	updateMetaTag("meta-og-url", seo.canonical);
	updateMetaTag("meta-og-title", seo.title);
	updateMetaTag("meta-og-description", seo.description);
	updateMetaTag("meta-og-image", seo.image);
	updateMetaTag("meta-og-image-alt", seo.imageAlt || "");
	updateMetaTag("meta-article-author", seo.articleAuthor || "");
	updateMetaTag("meta-article-section", seo.articleSection || "");
	updateMetaTag("meta-article-tag", Array.isArray(seo.articleTags) ? seo.articleTags.join(", ") : "");
	updateMetaTag("meta-article-modified-time", seo.dateModified || "");
	updateMetaTag("meta-twitter-title", seo.title);
	updateMetaTag("meta-twitter-description", seo.description);
	updateMetaTag("meta-twitter-image", seo.image);
	updateMetaTag("meta-twitter-image-alt", seo.imageAlt || "");
	updateMetaTag("meta-twitter-label1", seo.twitterLabel1 || "");
	updateMetaTag("meta-twitter-data1", seo.twitterData1 || "");
	updateMetaTag("meta-twitter-label2", seo.twitterLabel2 || "");
	updateMetaTag("meta-twitter-data2", seo.twitterData2 || "");

	const canonical = document.getElementById("canonical-url");
	if (canonical) {
		canonical.setAttribute("href", seo.canonical);
	}

	const structuredData = document.getElementById("structured-data");
	if (structuredData) {
		structuredData.textContent = getStructuredDataJson(seo);
	}
}
