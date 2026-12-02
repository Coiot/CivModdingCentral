import { splitFandomVersions, versionFields, versionOverrides, viewPediaVersion } from "./pediaVersions.js";
import { MODDED_CIVS_PEDIA_FORMAT_VERSION } from "../data/moddedCivsPediaConstants.js";
import { exportPediaGameTokens, getPediaInlineIconByGameToken, getPediaInlineIconByTemplate, importFandomIconMarkup, pediaIconMarkup, resolvePediaInlineIconRef } from "../data/pediaInlineIcons.js";
import { PEDIA_COLLECTIONS } from "../data/pediaCollections.js";
import { comparePediaEntriesByTitle } from "./pediaSorting.js";
import { resolveFandomImageUrl, resolvePediaArtwork } from "./fandomImages.js";

const FANDOM_TEMPLATE_NAMES = {
	infobox: ["Infobox civs", "Civs"],
	modSupport: ["Mod Support Infobox", "InfoBox Mods"],
};

const FANDOM_TEMPLATE_BASE_URL = "https://civilization-v-customisation.fandom.com/wiki/Template:";

const KNOWN_COLLECTION_TEMPLATES = {
	DarkDaysNav: {
		id: "dark-days",
		title: "Dark Days Collection",
		sourceTemplate: "DarkDaysNav",
		colors: {
			background: "#470202",
			accent: "#f26707",
		},
		members: [
			"Romania (Nicolae Ceausescu)",
			"Las Californias (Junipero Serra)",
			"Panama (Manuel Noriega)",
			"Utetera (Tippu Tip)",
			"Shining Path (Chairman Gonzalo)",
			"Peru (Alberto Fujimori)",
			"South Africa (PW Botha)",
			"Bolivia (Melgarejo)",
			"Norway (Vidkun Quisling)",
			"Bornu (Rabih az-Zubayr)",
			"Austria (Engelbert Dollfuss)",
			"Abkhazia (Vladislav Ardzinba)",
			"Manchukuo (Puyi)",
			"Romania (Ion Antonescu)",
			"Equatorial Guinea (Francisco Macias Nguema)",
			"El Limon (Leonor)",
			"Argentina (Jorge Rafael Videla)",
			"France (Catherine de Medici)",
			"East India Company (Robert Clive)",
			"German East Africa (Paul von Lettow-Vorbeck)",
			"New Spain (Hernan Cortes)",
			"New Castile (Francisco Pizzaro)",
			"Kampuchea (Pol Pot)",
			"Ukraine (Stepan Bandera)",
		],
	},
};

const IGNORED_PEDIA_CATEGORY_KEYS = new Set(["all civilizations"]);

const VANILLA_RELIGION_TYPES = new Set([
	"RELIGION_BUDDHISM",
	"RELIGION_CHRISTIANITY",
	"RELIGION_CONFUCIANISM",
	"RELIGION_HINDUISM",
	"RELIGION_ISLAM",
	"RELIGION_JUDAISM",
	"RELIGION_ORTHODOXY",
	"RELIGION_PROTESTANTISM",
	"RELIGION_SHINTO",
	"RELIGION_SIKHISM",
	"RELIGION_TAOISM",
	"RELIGION_ZOROASTRIANISM",
]);

const DEFAULT_ENTRY = {
	id: "",
	slug: "",
	kind: "civilization",
	title: "",
	leader: "",
	authors: [],
	summary: "",
	source: {
		type: "",
		wikiPageTitle: "",
		wikiUrl: "",
		workshopUrl: "",
		directDownload: "",
		version: "",
		lastUpdated: "",
		modFolderName: "",
	},
	identity: {
		empireName: "",
		adjectives: "",
		capital: "",
		bias: "",
		religion: [],
		government: [],
		culture: "",
		mapLabelsLanguage: "",
		requiredContent: [],
	},
	presentation: {
		mapImage: "",
		mapImageUrl: "",
		mapImageCaption: "",
		iconImage: "",
		iconImageUrl: "",
		leaderSceneImage: "",
		leaderSceneImageUrl: "",
		leaderSceneArtCredit: "",
		colors: {
			background: "",
			icon: "",
		},
	},
	overview: {
		civilization: {
			title: "",
			url: "",
			body: "",
		},
		leader: {
			title: "",
			body: "",
		},
	},
	dawnOfMan: {
		blessing: "",
		introduction: "",
		defeat: "",
	},
	templateRefs: [],
	uniques: [],
	collections: [],
	nameLists: [],
	music: {
		peace: {
			title: "",
			credit: "",
			url: "",
		},
		war: {
			title: "",
			credit: "",
			url: "",
		},
	},
	modSupport: {},
	credits: [],
	categories: [],
	navTemplate: "",
	issues: [],
	meta: {
		formatVersion: MODDED_CIVS_PEDIA_FORMAT_VERSION,
		createdAt: "",
		updatedAt: "",
		unresolvedTemplates: [],
	},
};

export function slugifyPediaValue(value) {
	return String(value || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

export function formatIdentifier(value) {
	return String(value || "")
		.trim()
		.replace(/^TXT_KEY_/, "")
		.replace(/^CIVILIZATION_/, "")
		.replace(/^LEADER_/, "")
		.replace(/^TRAIT_/, "")
		.replace(/^UNIT_/, "")
		.replace(/^BUILDING_/, "")
		.replace(/^IMPROVEMENT_/, "")
		.replace(/_/g, " ")
		.toLowerCase()
		.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function stripCivFormatting(value) {
	return cleanText(
		String(value || "")
			.replace(/\\r\\n/g, "\n")
			.replace(/\\n/g, "\n")
			.replace(/\\r/g, "\n")
			.replace(/\[COLOR_[^\]]+]\]?/gi, "")
			.replace(/\[ENDCOLOR]/gi, "")
			.replace(/\[NEWLINE]/gi, "\n")
			.replace(/\s+\n/g, "\n")
			.replace(/\n{3,}/g, "\n\n"),
	);
}

function cloneDefaultEntry() {
	return JSON.parse(JSON.stringify(DEFAULT_ENTRY));
}

function withIssues(entry, issues) {
	entry.issues = [...new Set((issues || []).filter(Boolean))];
	return entry;
}

function ensureArray(value) {
	if (Array.isArray(value)) {
		return value;
	}
	if (value === null || value === undefined || value === "") {
		return [];
	}
	return [value];
}

function cleanText(value) {
	return String(value || "")
		.replace(/\r/g, "")
		.trim();
}

function normalizeDiacritics(value) {
	return cleanText(value)
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "");
}

function collectionTitleKey(value) {
	return normalizeDiacritics(stripWikiMarkup(value))
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function categoryTitleKey(value) {
	return normalizeDiacritics(cleanText(value))
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function buildFandomTemplateUrl(templateName, wikiUrl = "") {
	const normalizedName = cleanText(templateName);
	if (!normalizedName) {
		return "";
	}
	const base = fandomBaseUrl(wikiUrl);
	return `${base}/wiki/Template:${encodeURIComponent(normalizedName.replace(/^Template:/i, ""))}`;
}

function extractTemplateInvocations(source) {
	const templateNames = new Set();
	for (const match of String(source || "").matchAll(/\{\{\s*([^|}\n]+?)(?=[|}])/g)) {
		const templateName = cleanText(match[1].replace(/^Template:/i, ""));
		if (templateName) {
			templateNames.add(templateName);
		}
	}
	return [...templateNames];
}

function normalizeCollectionEntry(collection, fallbackTemplateName = "") {
	const source = collection || {};
	const title = cleanText(source.title);
	const sourceTemplate = cleanText(source.sourceTemplate || fallbackTemplateName);
	return {
		id: cleanText(source.id) || slugifyPediaValue(title || sourceTemplate),
		title,
		sourceTemplate,
		aliases: ensureArray(source.aliases)
			.map((alias) => cleanText(alias))
			.filter(Boolean),
		colors: {
			background: cleanText(source?.colors?.background),
			accent: cleanText(source?.colors?.accent),
		},
		imageURL: resolveFandomImageUrl(cleanText(source?.imageURL)),
		blurb: cleanText(source?.blurb),
		links: ensureArray(source?.links)
			.map((link) => ({
				label: cleanText(link?.label),
				href: cleanText(link?.href),
			}))
			.filter((link) => link.label && link.href),
		members: ensureArray(source.members)
			.map((member) => cleanText(member))
			.filter(Boolean),
	};
}

function resolveCollectionTemplates(templateNames) {
	const collections = [];
	for (const templateName of ensureArray(templateNames)) {
		const known = KNOWN_COLLECTION_TEMPLATES[cleanText(templateName)];
		if (!known) {
			continue;
		}
		collections.push(normalizeCollectionEntry(known, templateName));
	}
	return collections;
}

function parseCollectionTemplateSource(source) {
	const collections = [];
	const tableBlocks = [...String(source || "").matchAll(/\{\|[\s\S]*?\|\}/g)];
	for (const match of tableBlocks) {
		const block = cleanText(match[0]);
		const titleMatch = block.match(/!\s*colspan="?\d+"?[\s\S]*?\|\s*([^{}\n|]+?)\s*(?:\{\{edit\|([^}]+)\}\})?\s*$/im);
		const membersMatch = block.match(/<center>\s*([\s\S]*?)\s*<\/center>/i);
		if (!titleMatch || !membersMatch) {
			continue;
		}
		const title = stripWikiMarkup(titleMatch[1]);
		const sourceTemplate = cleanText(titleMatch[2]).replace(/^template:/i, "");
		const background = cleanText(block.match(/background:\s*([^;|"]+)/i)?.[1] || "");
		const accent = cleanText(block.match(/(?:border|color):\s*([^;|"]+)/i)?.[1] || "");
		const members = [...membersMatch[1].matchAll(/\[\[([^|\]]+)(?:\|[^\]]+)?]]/g)].map((memberMatch) => stripWikiMarkup(memberMatch[1])).filter(Boolean);
		if (!title || !members.length) {
			continue;
		}
		collections.push(
			normalizeCollectionEntry({
				id: slugifyPediaValue(title),
				title,
				sourceTemplate,
				colors: {
					background,
					accent,
				},
				members,
			}),
		);
	}
	return collections;
}

function mergeCollectionEntries(collections) {
	const byId = new Map();
	for (const collection of ensureArray(collections)) {
		const normalized = normalizeCollectionEntry(collection);
		if (!normalized.id) {
			continue;
		}
		const existing = byId.get(normalized.id);
		if (!existing) {
			byId.set(normalized.id, normalized);
			continue;
		}
		byId.set(normalized.id, {
			...existing,
			title: existing.title || normalized.title,
			sourceTemplate: existing.sourceTemplate || normalized.sourceTemplate,
			imageURL: existing.imageURL || normalized.imageURL,
			blurb: existing.blurb || normalized.blurb,
			links: [...existing.links, ...normalized.links].filter((link, index, array) => array.findIndex((candidate) => candidate.label === link.label && candidate.href === link.href) === index),
			colors: {
				background: existing.colors.background || normalized.colors.background,
				accent: existing.colors.accent || normalized.colors.accent,
			},
			aliases: [...new Set([...(existing.aliases || []), ...(normalized.aliases || [])])],
			members: [...new Set([...existing.members, ...normalized.members])],
		});
	}
	return [...byId.values()];
}

function entryPageTitle(entry) {
	const title = cleanText(entry?.title);
	const leader = cleanText(entry?.leader);
	return leader ? `${title} (${leader})` : title;
}

function memberMatchesEntry(member, entry) {
	const memberText = stripWikiMarkup(member);
	const memberKey = collectionTitleKey(memberText);
	const entryKey = collectionTitleKey(entryPageTitle(entry));
	if (memberKey && entryKey && memberKey === entryKey) {
		return true;
	}

	const memberLeaderMatch = memberText.match(/^(.*)\(([^)]+)\)\s*$/);
	if (!memberLeaderMatch) {
		return false;
	}

	const memberTitleKey = collectionTitleKey(memberLeaderMatch[1]);
	const memberLeaderKey = collectionTitleKey(memberLeaderMatch[2]);
	const entryTitleKey = collectionTitleKey(entry?.title);
	const entryLeaderKey = collectionTitleKey(entry?.leader);

	return Boolean(
		memberLeaderKey &&
		entryLeaderKey &&
		memberLeaderKey === entryLeaderKey &&
		entryTitleKey &&
		(memberTitleKey === entryTitleKey || entryTitleKey.includes(memberTitleKey) || memberTitleKey.includes(entryTitleKey)),
	);
}

function collectionMembershipForEntry(collections, entry) {
	return mergeCollectionEntries(collections)
		.filter((collection) => collection.members.some((member) => memberMatchesEntry(member, entry)))
		.map((collection) => ({
			id: collection.id,
			title: collection.title,
			sourceTemplate: collection.sourceTemplate,
			blurb: collection.blurb,
			links: collection.links,
			colors: collection.colors,
		}));
}

function textContainsCollection(text, collection) {
	const haystack = collectionTitleKey(text);
	if (!haystack) {
		return false;
	}
	const candidates = [collection.title, ...(collection.aliases || [])].map((candidate) => collectionTitleKey(candidate)).filter(Boolean);
	return candidates.some((candidate) => haystack.includes(candidate));
}

function inferCollectionsFromText(entry) {
	const textSources = [cleanText(entry?.summary), ...(entry?.categories || []), cleanText(entry?.source?.wikiPageTitle)].filter(Boolean).join("\n");

	return PEDIA_COLLECTIONS.filter((collection) => textContainsCollection(textSources, collection)).map((collection) => normalizeCollectionEntry(collection));
}

export function inferCollectionsForEntry(entry) {
	const explicitCollections = ensureArray(entry?.collections).map((collection) => normalizeCollectionEntry(collection));
	const templateCollections = resolveCollectionTemplates(cleanText(entry?.navTemplate));
	const memberCollections = collectionMembershipForEntry(templateCollections, entry);
	const textCollections = inferCollectionsFromText(entry);
	return mergeCollectionEntries([...textCollections, ...memberCollections, ...explicitCollections]).map((collection) => ({
		id: collection.id,
		title: collection.title,
		sourceTemplate: collection.sourceTemplate,
		imageURL: collection.imageURL,
		blurb: collection.blurb,
		links: collection.links,
		colors: collection.colors,
	}));
}

export function groupPediaCollections(entries) {
	const grouped = new Map();
	for (const entry of ensureArray(entries)) {
		for (const collection of inferCollectionsForEntry(entry)) {
			if (!grouped.has(collection.id)) {
				grouped.set(collection.id, {
					...collection,
					entries: [],
				});
			}
			grouped.get(collection.id).entries.push(entry);
		}
	}
	return [...grouped.values()]
		.map((collection) => ({
			...collection,
			entries: [...collection.entries].sort(comparePediaEntriesByTitle),
		}))
		.sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")));
}

function categoryMatchesCollection(category) {
	return PEDIA_COLLECTIONS.some((collection) => textContainsCollection(category, collection));
}

function categoryMatchesAuthor(category, entry) {
	const categoryKey = categoryTitleKey(category);
	if (!categoryKey) {
		return false;
	}
	const authorNames = [...ensureArray(entry?.authors), ...deriveAuthorsFromCredits(entry?.credits)].map((author) => categoryTitleKey(author)).filter(Boolean);
	return authorNames.includes(categoryKey);
}

export function inferBrowsableCategoriesForEntry(entry) {
	const byKey = new Map();
	for (const category of ensureArray(entry?.categories)) {
		const title = cleanText(category);
		const key = categoryTitleKey(title);
		if (!title || !key) {
			continue;
		}
		if (IGNORED_PEDIA_CATEGORY_KEYS.has(key)) {
			continue;
		}
		if (categoryMatchesAuthor(title, entry)) {
			continue;
		}
		if (categoryMatchesCollection(title)) {
			continue;
		}
		if (!byKey.has(key)) {
			byKey.set(key, {
				id: slugifyPediaValue(title),
				title,
			});
		}
	}
	return [...byKey.values()].sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")));
}

export function groupPediaCategories(entries) {
	const grouped = new Map();
	for (const entry of ensureArray(entries)) {
		for (const category of inferBrowsableCategoriesForEntry(entry)) {
			if (!grouped.has(category.id)) {
				grouped.set(category.id, {
					...category,
					entries: [],
				});
			}
			grouped.get(category.id).entries.push(entry);
		}
	}
	return [...grouped.values()]
		.map((category) => ({
			...category,
			entries: [...category.entries].sort(comparePediaEntriesByTitle),
		}))
		.sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")));
}

function normalizeInlineTemplateName(value) {
	return cleanText(value).replace(/^Template:/i, "").replace(/_/g, " ");
}

function inlineTemplateLabel(templateName) {
	const normalizedName = normalizeInlineTemplateName(templateName);
	const icon = getPediaInlineIconByTemplate(normalizedName);
	if (icon?.label) {
		return icon.label;
	}
	if (/ Icon$/i.test(normalizedName)) {
		return cleanText(normalizedName.replace(/ Icon$/i, ""));
	}
	return "";
}

function canonicalInlineTemplateName(templateName) {
	const normalizedName = normalizeInlineTemplateName(templateName);
	const icon = getPediaInlineIconByTemplate(normalizedName);
	return icon?.canonicalTemplate || icon?.template || normalizedName;
}

function normalizeInlineWikiTemplates(value, wikiUrl = "") {
	const refs = [];
	const addRef = (templateName) => {
		const normalizedName = normalizeInlineTemplateName(templateName);
		if (normalizedName === "!") {
			return { token: "|", label: "" };
		}
		if (normalizedName.toLowerCase() === "edit") {
			return { token: " ", label: "" };
		}
		const label = inlineTemplateLabel(normalizedName);
		if (!label) {
			return { token: " ", label: "" };
		}
		const icon = getPediaInlineIconByTemplate(normalizedName);
		const canonicalTemplate = canonicalInlineTemplateName(normalizedName);
		const href = icon?.href || buildFandomTemplateUrl(canonicalTemplate, wikiUrl);
		if (href && !refs.some((ref) => ref.href === href)) {
			refs.push({
				label: icon?.label || label,
				template: canonicalTemplate,
				href,
				imageUrl: icon?.imageUrl || "",
			});
		}
		return { token: icon ? pediaIconMarkup(icon) : `{{${canonicalTemplate}}}`, label };
	};
	const text = importFandomIconMarkup(value)
		.replace(/\{\{\s*([^{}|]+?)(?:\|[^{}]*)?\}\}/g, (match, templateName) => {
			const ref = addRef(templateName);
			return !getPediaInlineIconByTemplate(templateName) && ref.label ? match : ref.token;
		})
		.replace(/\[(ICON_[A-Z0-9_]+)]/gi, (match, token) => {
			const icon = getPediaInlineIconByGameToken(token);
			if (!icon) return match;
			return icon.nativeOnly ? pediaIconMarkup(icon) : addRef(icon.canonicalTemplate).token;
		});

	return {
		text: text.replace(/[ \t]{2,}/g, " "),
		refs,
	};
}

function extractInlineTemplateRefs(value, wikiUrl = "") {
	return normalizeTemplateRefs(normalizeInlineWikiTemplates(value, wikiUrl).refs);
}

function stripWikiMarkup(value) {
	const normalizedTemplates = normalizeInlineWikiTemplates(value);
	return cleanText(
		String(normalizedTemplates.text || "")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/\[\[File:[^\]]+]]/gi, "")
			.replace(/\[\[([^|\]]+)\|([^\]]+)]]/g, "$2")
			.replace(/\[\[([^\]]+)]]/g, "$1")
			.replace(/\[(https?:\/\/[^\s]+)\s+([^\]]+)]/g, "$2")
			.replace(/'''(.+?)'''/g, "$1")
			.replace(/''(.+?)''/g, "$1")
			.replace(/&nbsp;/gi, " ")
			.replace(/&ndash;/gi, "-")
			.replace(/&#160;/g, " ")
			.replace(/<[^>]+>/g, "")
			.replace(/[ \t]{2,}/g, " ")
			.replace(/\s+\n/g, "\n")
			.replace(/\n{3,}/g, "\n\n"),
	);
}

function normalizeTemplateRefs(refs) {
	const byKey = new Map();
	for (const ref of ensureArray(refs)
		.map((item) =>
			resolvePediaInlineIconRef({
				label: cleanText(item?.label),
				template: cleanText(item?.template),
				href: cleanText(item?.href),
				imageUrl: cleanText(item?.imageUrl),
			}),
		)
		.filter((item) => item.label && item.href)) {
		const key = cleanText(ref.template) || cleanText(ref.href);
		if (!key || byKey.has(key)) {
			continue;
		}
		byKey.set(key, ref);
	}
	return [...byKey.values()];
}

function extractInlineRefContents(value) {
	const refs = [];
	const text = String(value || "").replace(/<ref(?:\s[^>]*)?>([\s\S]*?)<\/ref>/gi, (match, content) => {
		const note = cleanText(content);
		if (note) {
			refs.push(note);
		}
		return " ";
	});
	return {
		text,
		refs,
	};
}

function stripLeadingInfoboxTemplate(source) {
	const raw = String(source || "");
	const block = extractTemplateBlock(raw, FANDOM_TEMPLATE_NAMES.infobox);
	if (!block) {
		return raw;
	}
	const startIndex = raw.indexOf(block);
	if (startIndex === -1) {
		return raw;
	}
	return raw.slice(0, startIndex) + raw.slice(startIndex + block.length);
}

function stripLeadingWikiNoise(value) {
	return cleanText(
		String(value || "")
			.replace(/^\s*\{\{Infobox civs[\s\S]*?\}\}\s*/i, "")
			.replace(/^\s*\{\{([^}|]+?)(?:\|[^}]*)?\}\}\s*/g, (match, templateName) => {
				return inlineTemplateLabel(templateName) ? match : "";
			})
			.replace(/^\s*\|[^\n]*\n?/gm, "")
			.replace(/^\s*Adds the\s+/i, "Adds the ")
			.replace(/\n{3,}/g, "\n\n"),
	);
}

export function sanitizePediaProse(value) {
	return stripWikiMarkup(stripLeadingWikiNoise(stripCivFormatting(value)));
}

function stripSqlString(value) {
	return cleanText(
		String(value || "")
			.replace(/^N?'/, "")
			.replace(/'$/, "")
			.replace(/''/g, "'"),
	);
}

function escapeRegex(value) {
	return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fandomBaseUrl(wikiUrl) {
	try {
		const parsed = new URL(cleanText(wikiUrl) || "https://civilization-v-customisation.fandom.com");
		return `${parsed.protocol}//${parsed.host}`;
	} catch {
		return "https://civilization-v-customisation.fandom.com";
	}
}

function buildFandomFileRedirectUrl(fileName, wikiUrl = "") {
	const normalized = cleanText(fileName);
	if (!normalized || !/\.(png|jpg|jpeg|webp|gif|svg)$/i.test(normalized)) {
		return "";
	}
	return resolveFandomImageUrl(`${fandomBaseUrl(wikiUrl)}/wiki/Special:Redirect/file/${encodeURIComponent(normalized)}`);
}

function extractTemplateBlock(source, templateNames) {
	const names = ensureArray(templateNames);
	for (const templateName of names) {
		const namePattern = templateName.split(" ").map(escapeRegex).join("[ _]+");
		const pattern = new RegExp(`\\{\\{\\s*(?:Template:)?${namePattern}\\s*(?=[|}])`, "i");
		const startIndex = source.search(pattern);
		if (startIndex === -1) {
			continue;
		}
		let depth = 0;
		for (let index = startIndex; index < source.length - 1; index += 1) {
			const pair = source.slice(index, index + 2);
			if (pair === "{{") {
				depth += 1;
				index += 1;
				continue;
			}
			if (pair === "}}") {
				depth -= 1;
				index += 1;
				if (depth === 0) {
					return source.slice(startIndex, index + 1);
				}
			}
		}
	}
	return "";
}

function parseTemplateParams(block) {
	// A pipe inside a link or nested template belongs to that value.
	const body = block.slice(2, -2);
	const params = Object.create(null);
	let depth = 0;
	let start = 0;
	for (let index = 0; index <= body.length; index++) {
		const pair = body.slice(index, index + 2);
		if (pair === "{{" || pair === "[[") {
			depth++;
			index++;
		} else if (pair === "}}" || pair === "]]") {
			depth = Math.max(depth - 1, 0);
			index++;
		} else if (index === body.length || (body[index] === "|" && depth === 0)) {
			const part = body.slice(start, index);
			const equals = part.indexOf("=");
			if (start && equals > 0) {
				params[cleanText(part.slice(0, equals)).toLowerCase()] = cleanText(part.slice(equals + 1));
			}
			start = index + 1;
		}
	}
	return params;
}

function extractSection(source, titles) {
	const wanted = ensureArray(titles).map(title => title.toLowerCase());
	const headings = [...source.matchAll(/^==(?!=)([^\n]+?)(?<![=])==[ \t]*$/gm)];
	const index = headings.findIndex(heading => wanted.includes(stripWikiMarkup(heading[1]).replace(/:$/, "").trim().toLowerCase()));
	if (index < 0) return "";
	return source.slice(headings[index].index + headings[index][0].length, headings[index + 1]?.index).trim();
}

function parseNamedOverviewBlocks(section) {
	const blocks = [];
	const headings = [...section.matchAll(/^(={3,})[ \t]*(.+?)[ \t]*\1[ \t]*$/gm)];
	for (const [index, match] of headings.entries()) {
		const heading = match[2];
		const title = stripWikiMarkup(heading);
		if (match[1] !== "===" || /^Dawn of Man$/i.test(title)) continue;
		const url = cleanText(heading.match(/\[(https?:\/\/[^\s\]]+)/i)?.[1]);
		blocks.push({ title, url, body: stripWikiMarkup(section.slice(match.index + match[0].length, headings[index + 1]?.index)) });
	}
	return blocks;
}

function wikiFileCaption(fileMarkup) {
	const args = (fileMarkup || "").slice(2, -2).split("|").slice(1);
	return cleanText(args.filter(arg => arg.trim() && !/^(?:[a-z-]+\s*=|(?:\d+x?)?\d*px$|thumb(?:nail)?$|frame(?:less)?$|border$|left$|right$|cent(?:er|re)$|none$|upright$)/i.test(arg.trim())).at(-1));
}

function parseDawnOfMan(section, wikiUrl = "") {
	const dawnBlock = section.match(/={3,4}\s*(?:'''|''|)?\s*Dawn of Man\s*(?:'''|''|)?\s*={3,4}([\s\S]*?)(?=\n={2,4}\s*[^=\n][^\n]*={2,4}|\n\{\||$)/i)?.[1] || "";
	const image = dawnBlock.match(/\[\[File:([^|\]]+)/i)?.[1] || "";
	const artCredit = wikiFileCaption(dawnBlock.match(/\[\[File:[^\]]*]]/i)?.[0]);
	const withoutFiles = cleanText(dawnBlock.replace(/\[\[File:[\s\S]*?\]\]\s*/gi, ""));
	const dialogue = { introduction: [], defeat: [] };
	const labels = [...withoutFiles.matchAll(/'{2,3}\s*(Introduction|Defeat)(?:\s+\((Audio|Text)\))?\s*:?\s*'{2,3}/gi)];
	for (const [i, label] of labels.entries()) {
		const line = normalizeDawnOfManText(withoutFiles.slice(label.index + label[0].length, labels[i + 1]?.index));
		if (line) dialogue[label[1].toLowerCase()].push(label[2] ? `${label[2]}: ${line}` : line);
	}
	const blessingSource = withoutFiles.slice(0, labels[0]?.index);
	return {
		image: cleanText(image),
		imageUrl: buildFandomFileRedirectUrl(image, wikiUrl),
		artCredit,
		blessing: stripWikiMarkup(blessingSource),
		introduction: dialogue.introduction.join("\n"),
		defeat: dialogue.defeat.join("\n"),
	};
}

function normalizeDawnOfManText(value) {
	return stripWikiMarkup(value)
		.replace(/^\s*(?::\s*)+/, "")
		.trim();
}

function parseStandaloneIconImage(source, wikiUrl = "", excludedFiles = []) {
	const excluded = new Set(
		ensureArray(excludedFiles)
			.map((file) => cleanText(file).toLowerCase())
			.filter(Boolean),
	);
	const strategySection = extractSection(source, "Strategy");
	const strategyImage = cleanText(strategySection.match(/\[\[File:([^|\]]+)/i)?.[1] || "");
	if (strategyImage && !excluded.has(strategyImage.toLowerCase())) {
		return {
			file: strategyImage,
			url: buildFandomFileRedirectUrl(strategyImage, wikiUrl),
		};
	}

	const standaloneMatches = [...source.matchAll(/^\s*\[\[File:([^|\]]+)(?:[^\]]*)\]\]\s*$/gim)];
	for (const match of standaloneMatches) {
		const file = cleanText(match[1]);
		if (!file || excluded.has(file.toLowerCase())) {
			continue;
		}
		return {
			file,
			url: buildFandomFileRedirectUrl(file, wikiUrl),
		};
	}

	return {
		file: "",
		url: "",
	};
}

function parseCollapsibleLists(section) {
	const lists = [];
	const headers = [...section.matchAll(/\|\s*class="mw-collapsible[\s\S]*?\|\s*'''([^']+)'''/g)];
	for (let index = 0; index < headers.length; index += 1) {
		const header = headers[index];
		const rowStart = header.index ?? 0;
		const nextRowStart = headers[index + 1]?.index ?? -1;
		const tableEnd = section.indexOf("\n|}", rowStart);
		const rowEndCandidates = [nextRowStart, tableEnd].filter((value) => value !== -1).sort((left, right) => left - right);
		const rowEnd = rowEndCandidates[0] ?? section.length;
		const rowBlock = section.slice(rowStart, rowEnd);
		const contentMatch = rowBlock.match(/<div class="mw-collapsible-content">\s*([\s\S]*?)(?=\s*<\/div>\s*$|\s*\|-\s*\n\|\s*class="mw-collapsible|\s*$)/i);
		if (!contentMatch) {
			continue;
		}
		const items = contentMatch[1]
			.split("\n")
			.map((line) => cleanText(line.replace(/^[:*#]\s*/, "").replace(/<\/?div[^>]*>/gi, "")))
			.filter((line) => {
				if (!line) {
					return false;
				}
				if (/^\|[-}]/.test(line)) {
					return false;
				}
				if (/^class\s*=/.test(line)) {
					return false;
				}
				return true;
			});
		lists.push({
			title: cleanText(header[1]),
			items,
		});
	}
	// Older tables put numbered names immediately below a bold cell label.
	for (const match of section.matchAll(/^\|?[ \t]*'''(City List|Spy List)'''[ \t]*\n((?:[\*#][^\n]*(?:\n|$))+)/gim)) {
		const items = match[2].split("\n").map(line => line.replace(/^[*#]\s*/, "").trim()).filter(Boolean);
		if (items.length && !lists.some(list => list.title.toLowerCase() === match[1].toLowerCase())) lists.push({ title: match[1], items });
	}
	return lists;
}

function parseMusic(section) {
	const tracks = [{ title: "", credit: "", url: "" }, { title: "", credit: "", url: "" }];
	// Keep empty cells in position. A war-only link belongs to the second column.
	for (const row of section.split(/^\|-.*$/m)) {
		const cells = row.split("\n").filter(line => /^\|(?![}-])/.test(line))
			.flatMap(line => line.slice(1).split("||"));
		cells.slice(0, 2).forEach((cell, column) => {
			const text = cell.trim();
			const link = text.match(/^\[(https?:\/\/[^\s\]]+)/i);
			if (link) {
				tracks[column].url = link[1];
			} else if (text && !text.startsWith("[")) {
				const parts = text.match(/^"?'''(.*?)'''"?(?:\s+by(?:\s+(.*))?)?$/i)
					|| text.match(/^(?:(.*?)\s+)?by(?:\s+(.*))?$/i);
				tracks[column].title = stripWikiMarkup(parts ? parts[1] : text);
				tracks[column].credit = stripWikiMarkup(parts?.[2]);
			}
		});
	}
	return { peace: tracks[0], war: tracks[1] };
}

function parseCredits(section) {
	const credits = [];
	for (const rawLine of String(section || "").split("\n")) {
		const line = cleanText(rawLine.replace(/\u00a0/g, " "));
		if (!line.startsWith("*")) {
			continue;
		}
		const match = line.match(/^\*\s*''(.+?)'':?\s*(.*)$/) || line.match(/^\*\s*([^:[\]{}<>]+?):\s+(.+)$/);
		if (!match) {
			continue;
		}
		const name = cleanText(match[1].replace(/:$/, ""));
		const role = stripWikiMarkup(match[2].replace(/,$/, ""));
		if (!name || !role) {
			continue;
		}
		credits.push({ name, role });
	}
	return mergeCreditsByName(credits);
}

function parseWorkshopTable(section) {
	const field = label => {
		const pattern = new RegExp(`^\\|[ \\t]*${label}:[ \\t]*(.*?)[ \\t]*$(?:\\n\\|(?![-}])([^\\n]*))?`, "im");
		const match = section.match(pattern);
		return stripWikiMarkup(match?.[1] || match?.[2]);
	};
	return {
		workshopUrl: cleanText(section.match(/\[(https?:\/\/steamcommunity\.com\/(?:sharedfiles|workshop)\/filedetails\/\?[^\s\]]*\bid=\d+[^\s\]]*)[^\]]*Steam Workshop[^\]]*]/i)?.[1]),
		version: field("Latest Version"),
		lastUpdated: field("Last Updated"),
	};
}

function parseCategories(source) {
	return [...source.matchAll(/\[\[Category:([^\]]+)]]/g)].map((match) => cleanText(match[1]));
}

function parseRequirements(source) {
	return [...source.matchAll(/This mod requires ([^.]+)\./gi)].map((match) => stripWikiMarkup(match[1]));
}

function parseSupportFlags(block, issues) {
	const legacy = /^\{\{\s*(?:Template:)?Infobox[ _]Mods/i.test(block);
	const legacyKeys = {
		first: "civivtraits", second: "cbp", third: "culdiv", fourth: "ethnicunits", fifth: "eandd",
		sixth: "exce", seventh: "maplabels", ninth: "sovereignty", tenth: "uci", eleventh: "wftw", twelfth: "ynaemp",
	};
	const flags = {};
	for (const [key, value] of Object.entries(parseTemplateParams(block))) {
		if (!value.trim()) continue;
		// The legacy wiki template uses "eight" for both Mercenaries and Piety.
		// Its source cannot establish the author's intent for either field.
		const name = legacy ? (Object.hasOwn(legacyKeys, key) && legacyKeys[key]) : key;
		if (!name || !/^(?:yes|no|true|false)$/i.test(value)) {
			issues.push(`Check mod support manually: ${key} = ${value}`);
			continue;
		}
		flags[name] = /^(?:yes|true)$/i.test(value);
	}
	return flags;
}

function knownTemplateName(templateName) {
	const normalizedName = normalizeInlineTemplateName(templateName);
	return (
		FANDOM_TEMPLATE_NAMES.infobox.some((name) => name.toLowerCase() === normalizedName.toLowerCase()) ||
		FANDOM_TEMPLATE_NAMES.modSupport.some((name) => name.toLowerCase() === normalizedName.toLowerCase()) ||
		Boolean(KNOWN_COLLECTION_TEMPLATES[normalizedName]) ||
		Boolean(getPediaInlineIconByTemplate(normalizedName)) ||
		normalizedName.toLowerCase() === "edit"
	);
}

function parseAuthorSummary(source) {
	const cleanedSource = stripLeadingInfoboxTemplate(source)
		.replace(/^\{\|[^\n]*wikia-infobox[^\n]*\n[\s\S]*?^\|}/m, "")
		.replace(/^(?:'{2,3})?\[https?:\/\/steamcommunity\.com[^\n]+$/gim, "");
	const lead = cleanedSource.split(/^(?:==|\[\[Category:|\{\|)/im, 1)[0].replace(/^This mod requires [^\n]+\.\s*$/gim, "").trim();
	const summary = sanitizePediaProse(extractInlineRefContents(lead).text);
	const authoredBy = summary.match(/\b(?:is|are)\s+(?:a\s+)+(?:custom\s+civili[sz]ation(?:\s+mod)?|mod)\s+(?:(?:created|made)\s+)?by\s+([^.]+?)(?=,?\s+with\b|,\s+(?:produced|based|released)\b|\.|$)/i)?.[1] || "";
	const contributorLine = summary.match(/with contributions from ([^.]+)\./i)?.[1] || "";
	return {
		summary,
		authors: cleanText(authoredBy)
			.replace(/\band\b/gi, ",")
			.split(",")
			.map((part) => cleanText(part))
			.filter(Boolean),
		contributors: contributorLine
			.replace(/\band\b/gi, ",")
			.split(",")
			.map((part) => cleanText(part))
			.filter(Boolean),
	};
}

function summaryCredits(authorSummary) {
	const credits = [...(authorSummary?.authors || []).map((name) => ({ name, role: "Author" })), ...(authorSummary?.contributors || []).map((name) => ({ name, role: "Contributor" }))];
	return mergeCreditsByName(credits);
}

function isOfficialCivilizationSummary(summary) {
	return /^[^.!?\n]+?\b(?:is|are)\s+(?:an?\s+)?(?:playable\s+)?civili[sz]ation\s+(?:(?:available|playable|included)\s+)?in\s+(?:vanilla\s+)?(?:Sid Meier['’]s\s+)?Civilization V(?=\s*(?:[.!?\n]|$))/i.test(summary);
}

function parseCreditsText(text) {
	const credits = [];
	const lines = String(text || "").split("\n");
	let currentName = "";

	for (const rawLine of lines) {
		const line = cleanText(rawLine);
		if (!line || /^-+$/.test(line) || /^--\s*credits/i.test(line) || /^(DateCreated|Author):/i.test(line) || /^https?:\/\//i.test(line)) {
			continue;
		}

		const nameMatch = line.match(/^([^:]+):$/);
		if (nameMatch) {
			currentName = cleanText(nameMatch[1]);
			continue;
		}

		if (!currentName) {
			continue;
		}

		credits.push({
			name: currentName,
			role: line,
		});
	}

	return mergeCreditsByName(credits);
}

function parseSpecialThanksCredits(value) {
	return mergeCreditsByName(
		cleanText(value)
			.split(/,(?![^()]*\))/)
			.map((part) => cleanText(part.replace(/\band\b/gi, ",")))
			.flatMap((part) =>
				part
					.split(",")
					.map((item) => cleanText(item))
					.filter(Boolean)
					.map((item) => ({
						name: item,
						role: "Special Thanks",
					})),
			),
	);
}

function mergeCreditsByName(credits) {
	const merged = new Map();

	for (const credit of credits || []) {
		const name = cleanText(credit?.name);
		const role = cleanText(credit?.role);
		if (!name || !role) {
			continue;
		}

		if (!merged.has(name)) {
			merged.set(name, []);
		}

		const roles = merged.get(name);
		if (!roles.includes(role)) {
			roles.push(role);
		}
	}

	return [...merged.entries()].map(([name, roles]) => ({
		name,
		role: roles.join(", "),
	}));
}

function buildEntryId(title, leader) {
	const base = slugifyPediaValue(`${title}-${leader}`) || slugifyPediaValue(title) || "modded-civ";
	return `civ-${base}`;
}

function deriveAuthorsFromCredits(credits) {
	const normalizedCredits = ensureArray(credits);
	const explicitAuthors = normalizedCredits
		.filter((credit) => /\bauthor\b/i.test(cleanText(credit?.role)))
		.map((credit) => cleanText(credit?.name))
		.filter(Boolean);

	if (explicitAuthors.length) {
		return [...new Set(explicitAuthors)];
	}

	if (normalizedCredits.length === 1) {
		const onlyCreditName = cleanText(normalizedCredits[0]?.name);
		return onlyCreditName ? [onlyCreditName] : [];
	}

	return [];
}

function buildFolderEntryIdentity({ title, leader, civType, leaderType, modId, folderName }) {
	const baseSlug = slugifyPediaValue(`${title}-${leader}`) || slugifyPediaValue(title) || slugifyPediaValue(civType) || slugifyPediaValue(folderName) || "modded-civ";

	const identitySeed = cleanText(civType) || cleanText(modId) || cleanText(leaderType) || `${title}-${leader}`;

	return {
		id: `civ-${slugifyPediaValue(identitySeed) || baseSlug}`,
		slug: baseSlug,
	};
}

function normalizeReplacementLabel(value) {
	return cleanText(
		String(value || "")
			.replace(/^TXT_KEY_/, "")
			.replace(/[_-]+/g, " ")
			.toLowerCase(),
	);
}

function buildReplacementKindLookup(schema) {
	const lookup = new Map();
	const slotByTableName = new Map([
		["Units", "unique unit"],
		["Buildings", "unique building"],
		["Improvements", "unique improvement"],
	]);

	for (const [tableName, slot] of slotByTableName.entries()) {
		const table = schema?.tables?.find((entry) => entry?.name === tableName);
		for (const row of table?.rows || []) {
			const type = cleanText(row?.Type);
			if (!type) {
				continue;
			}
			for (const candidate of [type, formatIdentifier(type)]) {
				const normalized = normalizeReplacementLabel(candidate);
				if (normalized && !lookup.has(normalized)) {
					lookup.set(normalized, slot);
				}
			}
		}
	}

	return lookup;
}

let replacementKindLookupPromise;

async function getReplacementKindLookup() {
	if (!replacementKindLookupPromise) {
		replacementKindLookupPromise = import("../data/civ-schema.json", { with: { type: "json" } }).then((module) => buildReplacementKindLookup(module.default || module)).catch(() => new Map());
	}
	return replacementKindLookupPromise;
}

async function parseUniqueAttributes(section, wikiUrl, civInfoParams) {
	const replacementKindLookup = await getReplacementKindLookup();
	const declaredSlots = new Map();
	for (const [param, value] of Object.entries(civInfoParams)) {
		const kind = param.match(/^unique(unit|building|improvement)\d*$/i)?.[1];
		if (kind && value) declaredSlots.set(normalizeReplacementLabel(stripWikiMarkup(value)), `unique ${kind}`);
	}
	const inferUniqueSlot = (index, replaces, name) => {
		if (index === 0) {
			return "unique ability";
		}
		return declaredSlots.get(normalizeReplacementLabel(name))
			|| replacementKindLookup.get(normalizeReplacementLabel(replaces))
			|| replacementKindLookup.get(normalizeReplacementLabel(name))
			|| "unique component";
	};

	const table = section.match(/^\{\|[^\n]*\bclass=["'][^"']*\b(?:article-table|wikitable)\b[^"']*["'][^\n]*\n([\s\S]*?)^\|}/im)?.[1] || "";
	// Some pages append a rework of the vanilla leader inside the same table.
	const primary = table.split(/^\|-[^\n]*\n![^\n]*\bChanges to\b/im)[0];
	// A first data row can start directly after the table caption.
	const uniqueTable = "\n" + primary.replace(/^\|\+[^\n]*\n(?=!\s*\[\[File:)/i, "|-\n") + "\n|}";
	const rowPattern = /\n\|-([^\n]*)\n([\s\S]*?)(?=\n\|-|\n\|\}\s*$)/g;
	const uniques = [];
	let match = rowPattern.exec(uniqueTable);
	let index = 0;
	while (match) {
		const slot = match[1].match(/\bdata-cmc-slot="([a-z ]+)"/i)?.[1];
		const rawBlock = cleanText(match[2]);
		const refExtraction = extractInlineRefContents(rawBlock);
		const blockWithoutRefs = refExtraction.text;
		const art = cleanText(blockWithoutRefs.match(/\[\[File:([^|\]]+)/i)?.[1] || "");
		const artCredit = wikiFileCaption(blockWithoutRefs.match(/\[\[File:[^\]]*]]/i)?.[0]);
		const withoutFile = blockWithoutRefs.replace(/\[\[File:[\s\S]*?\]\]/gi, "");
		const subheading = withoutFile.match(/^={3,4}\s*(.+?)\s*={3,4}[ \t]*$/m);
		const headingMatch = subheading || withoutFile.match(/'''(.+?)'''(?:\s*\(((?:\[\[[^\]]*]]|[^)[\n])+?)\))?/i)
			|| withoutFile.match(/^[!|]\s*(\[https?:\/\/[^\n\]]+])(?:\s*\(([^\n)]+)\))?/m);
		const heading = subheading ? subheading[1].match(/^(.*?)(?:\s+\((.+)\))?$/)
			: headingMatch?.[1].match(/^(.*?)\s+\((\[\[.+?]])\)$/);
		const name = stripWikiMarkup(heading?.[1] || headingMatch?.[1]);
		const replacementLine = withoutFile.match(/^Replaces[ \t]+(.+)$/im);
		const replacement = heading?.[2] || headingMatch?.[2] || replacementLine?.[1] || "";
		const replaces = stripWikiMarkup(replacement.replace(/\[\[([^|\]]+)\|[^\]]+]]/g, "$1"));
		const withoutHeading = withoutFile.replace(headingMatch?.[0] || "", "").replace(replacementLine?.[0] || "", "");
		const withoutCellMarkup = withoutHeading
			.replace(/^\|\s*(?:style|class|rowspan|colspan)=[^\n|]*\|/gim, "")
			.replace(/^![^\n]*scope="col"[^\n]*$/gm, "")
			.replace(/^[|!]/gm, "")
			.replace(/<br\s*\/?>/gi, "\n");
		const [description, civilopedia] = withoutCellMarkup.split(/^'''Civilopedia:\s*'''[ \t]*/im, 2);
		const content = stripWikiMarkup(stripCivFormatting(description))
			.replace(/^[ \t]*\[ICON_BULLET\][ \t]*/gim, "* ");
		const footnotes = refExtraction.refs.map((ref) => stripWikiMarkup(ref)).filter(Boolean);
		const lines = content
			.split("\n")
			.map((line) => cleanText(line))
			.filter(Boolean);
		const bulletMarker = /^(?:\*+|-(?!\d))\s*/;
		const bulletLines = lines.filter(line => bulletMarker.test(line)).map(line => cleanText(line.replace(bulletMarker, "")));
		const bullets = bulletLines;
		const nonBulletLines = lines.filter(line => !bulletMarker.test(line));
		const textBody = nonBulletLines.join(" ");
		if (!name && !art && !textBody && !bullets.length) {
			match = rowPattern.exec(uniqueTable);
			continue;
		}
		uniques.push({
			slot: slot || inferUniqueSlot(index, replaces, name),
			name,
			replaces,
			art,
			artUrl: buildFandomFileRedirectUrl(art, wikiUrl),
			artCredit,
			body: textBody,
			civilopedia: stripWikiMarkup(civilopedia),
			bullets,
			footnotes,
			templateRefs: extractInlineTemplateRefs(withoutCellMarkup, wikiUrl),
		});
		index += 1;
		match = rowPattern.exec(uniqueTable);
	}
	return uniques;
}

export async function createPediaEntryFromWikiMarkup(markup, options = {}) {
	const source = cleanText(markup);
	const group = splitFandomVersions(source);
	if (!group || group.warning) {
		const entry = await parseWikiEntry(source, options);
		if (group?.warning) entry.issues.push(group.warning);
		return entry;
	}

	const entries = await Promise.all(group.choices.map(({ label, markup: branch }) => {
		// Some pages keep credits below the tabs but explicitly label them as rework-only.
		const suffix = group.suffix.replace(/^==\s*Full Credits List \(Rework\)\s*==([\s\S]*?)(?=^==[^=]|^\{\{[^|}]+[Nn]av}}|^\[\[Category:|(?![\s\S]))/im,
			(_, body) => /rework/i.test(label) ? `== Full Credits List ==${body}` : "");
		return parseWikiEntry([group.prefix, branch, suffix].join("\n"), options);
	}));
	const [base, ...others] = entries;
	base.versionSet = {
		scope: group.scope, baseLabel: group.choices[0].label,
		alternatives: others.map((entry, i) => ({ label: group.choices[i + 1].label, overrides: versionOverrides(base, entry, group.scope) })),
	};
	const sharedIssues = new Set(base.issues);
	others.forEach((entry, i) => {
		for (const issue of entry.issues) {
			if (!sharedIssues.has(issue)) base.issues.push(`${group.choices[i + 1].label}: ${issue}`);
		}
	});
	return base;
}

async function parseWikiEntry(markup, options) {
	let source = importFandomIconMarkup(cleanText(markup).replace(/<!--(?!ICON_[A-Z0-9_]+-->)[\s\S]*?-->/gi, ""));
	const issues = [];
	// Earlier CMC downloads ended the infobox with one brace on the culture line.
	if (source.startsWith("{{Infobox civs") && !extractTemplateBlock(source, FANDOM_TEMPLATE_NAMES.infobox)) {
		const repaired = source.replace(/^(\|traits =\n\|culture= [^{}\n]*)}(?!})/m, "$1}}\n");
		if (repaired !== source) {
			source = repaired;
			issues.push("Recovered a missing infobox brace from an older CMC export.");
		}
	}
	const entry = cloneDefaultEntry();

	if (!source) {
		return withIssues(entry, ["Paste fandom wiki markup before converting."]);
	}

	const civInfoParams = parseTemplateParams(extractTemplateBlock(source, FANDOM_TEMPLATE_NAMES.infobox));
	const modSupportBlock = extractTemplateBlock(source, FANDOM_TEMPLATE_NAMES.modSupport);
	const overviewSection = extractSection(source, "Overview");

	const musicSection = extractSection(source, "Music");
	const generalCreditsSection = extractSection(source, ["Full Credits List", "Full Credits", "Credits"]);
	const revisionCreditsSection = extractSection(source, "Full Credits List (JFD Revision)");
	const creditsSection = generalCreditsSection || revisionCreditsSection;
	const overviewBlocks = parseNamedOverviewBlocks(overviewSection);
	const dawnOfMan = parseDawnOfMan(source, options.wikiUrl || "");
	const authorSummary = parseAuthorSummary(source);
	const leadIdentity = authorSummary.summary.match(/^([^\n.]+?),?\s+(?:led by|lead by|under)\s+([^\n]+?),?\s+(?:is|are)\s+(?:a\s+)+(?:custom civili[sz]ation|mod)\b/i);
	const primaryNames = [civInfoParams.title, overviewBlocks[0]?.title, leadIdentity?.[1]].filter(Boolean);
	const uniqueTitles = ["Unique Attributes", "Unique Trait and Components", "Unique Components, and Trait"];
	for (const name of primaryNames) {
		uniqueTitles.push(`Unique Attributes (${name})`);
	}
	const uniqueAttributesSection = extractSection(source, uniqueTitles);
	const workshopTable = parseWorkshopTable(creditsSection);
	if (!workshopTable.workshopUrl) {
		const pageWorkshop = parseWorkshopTable(source);
		workshopTable.workshopUrl = pageWorkshop.workshopUrl;
		workshopTable.version ||= pageWorkshop.version;
		workshopTable.lastUpdated ||= pageWorkshop.lastUpdated;
	}
	const invokedTemplateNames = extractTemplateInvocations(source);
	const templateCollections = mergeCollectionEntries([...parseCollectionTemplateSource(source), ...resolveCollectionTemplates(invokedTemplateNames)]);

	const standaloneIcon = parseStandaloneIconImage(source, options.wikiUrl || "", [civInfoParams.image, dawnOfMan.image]);

	entry.title = stripWikiMarkup(civInfoParams.title || leadIdentity?.[1] || overviewBlocks[0]?.title || options.title || "");
	entry.leader = stripWikiMarkup(civInfoParams.leader || leadIdentity?.[2] || overviewBlocks[1]?.title || options.leader || "");
	entry.id = buildEntryId(entry.title, entry.leader);
	entry.slug = slugifyPediaValue(`${entry.title}-${entry.leader}`) || slugifyPediaValue(entry.title || entry.id);
	entry.summary = authorSummary.summary;
	entry.source = {
		...entry.source,
		type: "wiki",
		wikiPageTitle: entry.title,
		wikiUrl: options.wikiUrl || "",
		workshopUrl: workshopTable.workshopUrl,
		version: workshopTable.version,
		lastUpdated: workshopTable.lastUpdated,
	};
	entry.identity = {
		...entry.identity,
		empireName: stripWikiMarkup(civInfoParams.empire_name),
		adjectives: stripWikiMarkup(civInfoParams.adjectives),
		capital: stripWikiMarkup(civInfoParams.capital),
		bias: stripWikiMarkup(civInfoParams.bias),
		religion: stripWikiMarkup(civInfoParams.religion)
			.split("\n")
			.map((item) => cleanText(item))
			.filter(Boolean),
		government: stripWikiMarkup(civInfoParams.government)
			.split("\n")
			.map((item) => cleanText(item))
			.filter(Boolean),
		culture: stripWikiMarkup(civInfoParams.culture),
		mapLabelsLanguage: stripWikiMarkup(civInfoParams.maplabelslanguage),
		requiredContent: parseRequirements(source),
	};
	entry.presentation = {
		...entry.presentation,
		mapImage: cleanText(civInfoParams.image),
		mapImageUrl: buildFandomFileRedirectUrl(civInfoParams.image, options.wikiUrl || ""),
		mapImageCaption: stripWikiMarkup(civInfoParams.imagecaption),
		iconImage: cleanText(source.match(/\[\[File:([^|\]]+)\|frameless/i)?.[1] || standaloneIcon.file),
		iconImageUrl: buildFandomFileRedirectUrl(source.match(/\[\[File:([^|\]]+)\|frameless/i)?.[1] || standaloneIcon.file, options.wikiUrl || ""),
		leaderSceneImage: dawnOfMan.image,
		leaderSceneImageUrl: dawnOfMan.imageUrl,
		leaderSceneArtCredit: dawnOfMan.artCredit,
		colors: {
			background: cleanText(civInfoParams.bgcolour),
			icon: cleanText(civInfoParams.iconcolour),
		},
	};
	entry.overview = {
		civilization: overviewBlocks[0] || entry.overview.civilization,
		leader: overviewBlocks[1] || entry.overview.leader,
	};
	entry.dawnOfMan = {
		blessing: dawnOfMan.blessing,
		introduction: dawnOfMan.introduction,
		defeat: dawnOfMan.defeat,
	};
	entry.uniques = await parseUniqueAttributes(uniqueAttributesSection, options.wikiUrl || "", civInfoParams);
	entry.templateRefs = extractInlineTemplateRefs(source, options.wikiUrl || "");
	entry.nameLists = parseCollapsibleLists([uniqueAttributesSection, extractSection(source, "List of Cities")].join("\n"));
	// Multi-civ pages may put both city lists under the second leader's section.
	if (!entry.nameLists.length && primaryNames.length) {
		const cityTitles = primaryNames.map(name => `city list (${name.toLowerCase()})`);
		entry.nameLists = parseCollapsibleLists(source).filter(list => cityTitles.includes(list.title.toLowerCase()));
	}
	entry.music = parseMusic(musicSection);
	entry.modSupport = parseSupportFlags(modSupportBlock, issues);
	entry.credits = parseCredits(creditsSection);
	if (!entry.credits.length) {
		entry.credits = summaryCredits(authorSummary);
	}
	const officialCivilization = isOfficialCivilizationSummary(entry.summary);
	const authorSection = officialCivilization ? generalCreditsSection : creditsSection;
	const authorLine = authorSection.match(/^'''Authors?:'''[ \t]*(.+)$/im);
	const listedAuthors = stripWikiMarkup(authorLine?.[1]).split("\n").filter(Boolean);
	entry.authors = listedAuthors.length ? listedAuthors : authorSummary.authors;
	if (!entry.authors.length && officialCivilization) entry.authors = ["Firaxis"];
	if (officialCivilization && entry.authors.includes("Firaxis")) {
		const credits = !generalCreditsSection && revisionCreditsSection
			? entry.credits.map(credit => ({ ...credit, role: credit.role.replace(/(^|, )Author(?=,|$)/g, "$1Revision Author") }))
			: entry.credits;
		entry.credits = mergeCreditsByName([{ name: "Firaxis", role: "Author" }, ...credits]);
	}
	if (!entry.authors.length) entry.authors = deriveAuthorsFromCredits(entry.credits);
	entry.collections = collectionMembershipForEntry(templateCollections, entry);
	entry.categories = parseCategories(source);
	entry.navTemplate = cleanText(source.match(/\{\{([^{}]+Nav)}}/i)?.[1] || "");
	entry.meta = {
		...entry.meta,
		unresolvedTemplates: invokedTemplateNames.filter((templateName) => !knownTemplateName(templateName)),
	};

	if (!entry.presentation.iconImage && entry.uniques[0]?.art) {
		entry.presentation.iconImage = entry.uniques[0].art;
		entry.presentation.iconImageUrl = buildFandomFileRedirectUrl(entry.uniques[0].art, options.wikiUrl || "");
	}

	if (!entry.title) {
		issues.push("Could not resolve the civilization title from the wiki markup.");
	}
	if (!entry.leader) {
		issues.push("Could not resolve the leader name from the wiki markup.");
	}
	if (!entry.uniques.length) {
		issues.push(uniqueAttributesSection ? "Could not read the Unique Attributes table." : "No Unique Attributes section was supplied.");
	}
	const untyped = entry.uniques.filter(unique => unique.slot === "unique component").map(unique => unique.name).filter(Boolean);
	if (untyped.length) issues.push(`Check unique component types: ${untyped.join(", ")}`);
	if (!entry.nameLists.length) {
		issues.push("No collapsible name lists were found in the wiki markup.");
	}
	const unknownIcons = [...new Set(source.match(/\[ICON_[A-Z0-9_]+\]/gi) || [])]
		.filter(token => !getPediaInlineIconByGameToken(token.slice(1, -1)));
	if (unknownIcons.length) issues.push(`Unrecognized game icons kept as text: ${unknownIcons.join(", ")}`);

	if (entry.meta.unresolvedTemplates.length) {
		issues.push(`Unresolved templates: ${entry.meta.unresolvedTemplates.join(", ")}`);
	}

	return withIssues(entry, issues);
}

function findTextForTag(textByTag, value) {
	if (!value) {
		return "";
	}
	return cleanText(textByTag.get(value) || value);
}

function parseXmlRows(text) {
	const parser = new DOMParser();
	const documentNode = parser.parseFromString(text, "text/xml");
	if (documentNode.querySelector("parsererror")) {
		return null;
	}

	const tables = new Map();
	const root = documentNode.documentElement;
	for (const tableNode of root.children) {
		if (!tableNode?.tagName) {
			continue;
		}
		const rows = tables.get(tableNode.tagName) || [];
		for (const rowNode of tableNode.children) {
			if (!rowNode?.tagName) {
				continue;
			}
			if (rowNode.tagName !== "Row") {
				continue;
			}
			const row = {};
			for (const attribute of rowNode.attributes) {
				row[attribute.name] = attribute.value;
			}
			for (const childNode of rowNode.children) {
				if (!childNode?.tagName) {
					continue;
				}
				row[childNode.tagName] = cleanText(childNode.textContent);
			}
			rows.push(row);
		}
		tables.set(tableNode.tagName, rows);
	}
	return tables;
}

function appendTableRows(tableRows, tableName, rows) {
	if (!tableName || !rows?.length) {
		return;
	}
	const mergedRows = tableRows.get(tableName) || [];
	mergedRows.push(...rows);
	tableRows.set(tableName, mergedRows);
}

function stripSqlComments(text) {
	let next = "";
	let inSingleQuote = false;
	let inDoubleQuote = false;

	for (let index = 0; index < text.length; index += 1) {
		const current = text[index];
		const nextChar = text[index + 1];

		if (!inDoubleQuote && current === "'" && text[index - 1] !== "\\") {
			if (inSingleQuote && nextChar === "'") {
				next += "''";
				index += 1;
				continue;
			}
			inSingleQuote = !inSingleQuote;
			next += current;
			continue;
		}

		if (!inSingleQuote && current === '"' && text[index - 1] !== "\\") {
			inDoubleQuote = !inDoubleQuote;
			next += current;
			continue;
		}

		if (!inSingleQuote && !inDoubleQuote && current === "-" && nextChar === "-") {
			while (index < text.length && text[index] !== "\n") {
				index += 1;
			}
			if (index < text.length) {
				next += "\n";
			}
			continue;
		}

		next += current;
	}

	return next;
}

function splitSqlTopLevel(value, separator = ",") {
	const parts = [];
	let current = "";
	let depth = 0;
	let inSingleQuote = false;
	let inDoubleQuote = false;

	for (let index = 0; index < value.length; index += 1) {
		const character = value[index];
		const nextCharacter = value[index + 1];

		if (!inDoubleQuote && character === "'" && value[index - 1] !== "\\") {
			if (inSingleQuote && nextCharacter === "'") {
				current += "''";
				index += 1;
				continue;
			}
			inSingleQuote = !inSingleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && character === '"' && value[index - 1] !== "\\") {
			inDoubleQuote = !inDoubleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && !inDoubleQuote) {
			if (character === "(") {
				depth += 1;
			} else if (character === ")") {
				depth = Math.max(0, depth - 1);
			} else if (depth === 0 && character === separator) {
				parts.push(cleanText(current));
				current = "";
				continue;
			}
		}

		current += character;
	}

	if (cleanText(current)) {
		parts.push(cleanText(current));
	}

	return parts;
}

function splitSqlTopLevelKeyword(value, keyword = "AND") {
	const parts = [];
	let current = "";
	let depth = 0;
	let inSingleQuote = false;
	let inDoubleQuote = false;
	const upperKeyword = String(keyword || "").toUpperCase();

	for (let index = 0; index < value.length; index += 1) {
		const character = value[index];
		const nextCharacter = value[index + 1];

		if (!inDoubleQuote && character === "'" && value[index - 1] !== "\\") {
			if (inSingleQuote && nextCharacter === "'") {
				current += "''";
				index += 1;
				continue;
			}
			inSingleQuote = !inSingleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && character === '"' && value[index - 1] !== "\\") {
			inDoubleQuote = !inDoubleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && !inDoubleQuote) {
			if (character === "(") {
				depth += 1;
			} else if (character === ")") {
				depth = Math.max(0, depth - 1);
			} else if (depth === 0) {
				const slice = value.slice(index, index + upperKeyword.length);
				if (
					slice.toUpperCase() === upperKeyword &&
					(index === 0 || !/[A-Za-z0-9_]/.test(value[index - 1])) &&
					(index + upperKeyword.length >= value.length || !/[A-Za-z0-9_]/.test(value[index + upperKeyword.length]))
				) {
					if (cleanText(current)) {
						parts.push(cleanText(current));
					}
					current = "";
					index += upperKeyword.length - 1;
					continue;
				}
			}
		}

		current += character;
	}

	if (cleanText(current)) {
		parts.push(cleanText(current));
	}

	return parts;
}

function splitSqlStatements(text) {
	return splitSqlTopLevel(stripSqlComments(text), ";").filter(Boolean);
}

function unwrapSqlExpression(value) {
	let next = cleanText(value);
	while (next.startsWith("(") && next.endsWith(")")) {
		let depth = 0;
		let balanced = true;
		for (let index = 0; index < next.length; index += 1) {
			const character = next[index];
			if (character === "(") {
				depth += 1;
			} else if (character === ")") {
				depth -= 1;
				if (depth === 0 && index < next.length - 1) {
					balanced = false;
					break;
				}
			}
		}
		if (!balanced) {
			break;
		}
		next = cleanText(next.slice(1, -1));
	}
	return next;
}

function stripSqlQuotes(value) {
	const unwrapped = unwrapSqlExpression(value);
	if (/^N?'.*'$/s.test(unwrapped)) {
		return stripSqlString(unwrapped);
	}
	if (/^".*"$/s.test(unwrapped)) {
		return cleanText(unwrapped.slice(1, -1).replace(/""/g, '"'));
	}
	return "";
}

function extractSqlQuotedLiterals(value) {
	return [...String(value || "").matchAll(/N?'((?:''|[^'])*)'|"((?:""|[^"])*)"/g)].map((match) => cleanText((match[1] ?? match[2] ?? "").replace(/''/g, "'").replace(/""/g, '"'))).filter(Boolean);
}

function parseSqlValue(value, whereEquals = new Map()) {
	const unwrapped = unwrapSqlExpression(value);
	if (!unwrapped || /^null$/i.test(unwrapped)) {
		return "";
	}
	const quoted = stripSqlQuotes(unwrapped);
	if (quoted) {
		return quoted;
	}
	if (/^-?\d+(?:\.\d+)?$/i.test(unwrapped)) {
		return unwrapped;
	}
	if (/^case\b/i.test(unwrapped)) {
		return extractSqlQuotedLiterals(unwrapped)[0] || "";
	}
	if (/^select\b/i.test(unwrapped)) {
		return "";
	}
	if (/^[A-Za-z_][A-Za-z0-9_]*$/i.test(unwrapped) && whereEquals.has(unwrapped)) {
		return whereEquals.get(unwrapped);
	}
	if (/^[A-Za-z_][A-Za-z0-9_]*$/i.test(unwrapped)) {
		return "";
	}
	return unwrapped;
}

function parseSqlWhereEquals(whereClause) {
	const equals = new Map();
	for (const clause of splitSqlTopLevelKeyword(String(whereClause || ""), "AND")) {
		const match = clause.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(N?'(?:''|[^'])*'|"(?:""|[^"])*")\s*$/s);
		if (!match) {
			continue;
		}
		equals.set(match[1], stripSqlQuotes(match[2]));
	}
	return equals;
}

function parseSqlAssignments(setClause, whereEquals = new Map()) {
	const assignments = new Map();
	for (const part of splitSqlTopLevel(setClause)) {
		const equalIndex = part.indexOf("=");
		if (equalIndex === -1) {
			continue;
		}
		const column = cleanText(part.slice(0, equalIndex));
		const rawValue = cleanText(part.slice(equalIndex + 1));
		if (!column) {
			continue;
		}
		const normalized = parseSqlValue(rawValue, whereEquals);
		if (normalized !== "") {
			assignments.set(column, normalized);
		}
	}
	return assignments;
}

function parseSqlTuples(valuesClause) {
	const tuples = [];
	let current = "";
	let depth = 0;
	let inSingleQuote = false;
	let inDoubleQuote = false;

	for (let index = 0; index < valuesClause.length; index += 1) {
		const character = valuesClause[index];
		const nextCharacter = valuesClause[index + 1];

		if (!inDoubleQuote && character === "'" && valuesClause[index - 1] !== "\\") {
			if (inSingleQuote && nextCharacter === "'") {
				current += "''";
				index += 1;
				continue;
			}
			inSingleQuote = !inSingleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && character === '"' && valuesClause[index - 1] !== "\\") {
			inDoubleQuote = !inDoubleQuote;
			current += character;
			continue;
		}

		if (!inSingleQuote && !inDoubleQuote) {
			if (character === "(") {
				if (depth > 0) {
					current += character;
				}
				depth += 1;
				continue;
			}
			if (character === ")") {
				depth -= 1;
				if (depth === 0) {
					tuples.push(cleanText(current));
					current = "";
					continue;
				}
			}
		}

		if (depth > 0) {
			current += character;
		}
	}

	return tuples;
}

function parseSqlInsertStatement(statement) {
	const match = statement.match(/^INSERT(?:\s+OR\s+\w+)?\s+INTO\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([\s\S]*?)\)\s*([\s\S]+)$/i);
	if (!match) {
		return null;
	}

	const tableName = cleanText(match[1]);
	const columns = splitSqlTopLevel(match[2]).map((column) => cleanText(column));
	const remainder = cleanText(match[3]);

	if (/^VALUES\b/i.test(remainder)) {
		const tupleRows = parseSqlTuples(remainder.replace(/^VALUES\b/i, ""))
			.map((tuple) => {
				const values = splitSqlTopLevel(tuple);
				const row = {};
				columns.forEach((column, index) => {
					row[column] = parseSqlValue(values[index]);
				});
				return row;
			})
			.filter((row) => Object.keys(row).length);
		return { tableName, rows: tupleRows };
	}

	if (/^SELECT\b/i.test(remainder)) {
		const selectMatch = remainder.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+WHERE\s+([\s\S]+))?$/i);
		if (!selectMatch) {
			return { tableName, rows: [] };
		}
		const whereEquals = parseSqlWhereEquals(selectMatch[3] || "");
		const expressions = splitSqlTopLevel(selectMatch[1]);
		const row = {};
		columns.forEach((column, index) => {
			row[column] = parseSqlValue(expressions[index], whereEquals);
		});
		return { tableName, rows: [row] };
	}

	return { tableName, rows: [] };
}

function applySqlUpdateStatement(statement, tableRows) {
	const match = statement.match(/^UPDATE\s+([A-Za-z_][A-Za-z0-9_]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
	if (!match) {
		return;
	}

	const tableName = cleanText(match[1]);
	const rows = tableRows.get(tableName) || [];
	if (!rows.length) {
		return;
	}

	const whereEquals = parseSqlWhereEquals(match[3] || "");
	const assignments = parseSqlAssignments(match[2], whereEquals);
	if (!assignments.size) {
		return;
	}

	for (const row of rows) {
		let matches = true;
		for (const [column, value] of whereEquals.entries()) {
			if (row?.[column] !== value) {
				matches = false;
				break;
			}
		}
		if (!matches) {
			continue;
		}
		for (const [column, value] of assignments.entries()) {
			if (row[column] && row[column] !== value) {
				row.__history ??= {};
				row.__history[column] ??= [];
				if (!row.__history[column].includes(row[column])) {
					row.__history[column].push(row[column]);
				}
			}
			row[column] = value;
		}
	}
}

function parseSqlTables(text) {
	const tableRows = new Map();
	for (const statement of splitSqlStatements(text)) {
		if (/^INSERT\b/i.test(statement)) {
			const parsedInsert = parseSqlInsertStatement(statement);
			if (parsedInsert?.rows?.length) {
				appendTableRows(tableRows, parsedInsert.tableName, parsedInsert.rows);
			}
			continue;
		}
		if (/^UPDATE\b/i.test(statement)) {
			applySqlUpdateStatement(statement, tableRows);
		}
	}
	return tableRows;
}

function findFirstRow(rows, predicate) {
	for (const row of rows || []) {
		if (predicate(row)) {
			return row;
		}
	}
	return null;
}

function mapRowsByKey(rows, key) {
	const mapped = new Map();
	for (const row of rows || []) {
		if (row?.[key]) {
			mapped.set(row[key], row);
		}
	}
	return mapped;
}

function buildUniqueFromOverride(unitOrBuildingRow, replacementName, slot, textByTag) {
	if (!unitOrBuildingRow) {
		return null;
	}
	const name = findTextForTag(textByTag, unitOrBuildingRow.Description) || formatIdentifier(unitOrBuildingRow.Type);
	return {
		slot,
		name,
		replaces: replacementName,
		art: "",
		artUrl: "",
		artCredit: "",
		body: findTextForTag(textByTag, unitOrBuildingRow.Help) || "",
		civilopedia: resolveCivilopediaText(unitOrBuildingRow, textByTag),
		bullets: [],
		templateRefs: [],
	};
}

function sentenceBullets(value) {
	return cleanText(value)
		.split(/(?<=[.!?])\s+/)
		.map((sentence) => cleanText(sentence.replace(/^[*-]\s*/, "")))
		.filter(Boolean);
}

function formatSqlIdentifier(value) {
	const normalized = String(value || "")
		.trim()
		.replace(/^JFD_/, "")
		.replace(/^CULTURE_JFD_/, "")
		.replace(/^CULTURE_/, "")
		.replace(/^SUBCULTURE_JFD_/, "")
		.replace(/^SUBCULTURE_/, "")
		.replace(/^RELIGION_/, "")
		.replace(/^GOVERNMENT_JFD_/, "")
		.replace(/^GOVERNMENT_/, "")
		.replace(/^REGION_/, "")
		.replace(/^UNITCLASS_/, "")
		.replace(/^BUILDINGCLASS_/, "")
		.replace(/^CIVILIZATION_/, "")
		.replace(/^TXT_KEY_/, "");

	if (normalized === "THEOCRATIC") {
		return "Theocracy";
	}

	return normalized
		.replace(/_/g, " ")
		.toLowerCase()
		.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function clampColorChannel(value) {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) {
		return 0;
	}
	if (numeric <= 1) {
		return Math.max(0, Math.min(255, Math.round(numeric * 255)));
	}
	return Math.max(0, Math.min(255, Math.round(numeric)));
}

function toHexChannel(value) {
	return clampColorChannel(value).toString(16).padStart(2, "0");
}

function colorRowToHex(row) {
	if (!row) {
		return "";
	}
	return `#${toHexChannel(row.Red)}${toHexChannel(row.Green)}${toHexChannel(row.Blue)}`;
}

function resolvePresentationColors(civRow, tableRows) {
	const playerColors = mapRowsByKey(tableRows.get("PlayerColors") || [], "Type");
	const colors = mapRowsByKey(tableRows.get("Colors") || [], "Type");
	const defaultPlayerColor = cleanText(civRow?.DefaultPlayerColor);
	const fallbackPlayerColor = defaultPlayerColor || `PLAYERCOLOR_${cleanText(civRow?.Type).replace(/^CIVILIZATION_/, "")}`;
	const playerColorRow = playerColors.get(fallbackPlayerColor);
	if (!playerColorRow) {
		return { background: "", icon: "" };
	}

	return {
		background: colorRowToHex(colors.get(playerColorRow.SecondaryColor)),
		icon: colorRowToHex(colors.get(playerColorRow.PrimaryColor)),
	};
}

function resolveReligionLabel(religionType, modSupport = {}) {
	if (!religionType) {
		return "";
	}
	if (religionType === "RELIGION_CHRISTIANITY" && modSupport.histreligions) {
		return "Catholicism";
	}
	const label = formatSqlIdentifier(religionType);
	if (modSupport.histreligions && !VANILLA_RELIGION_TYPES.has(religionType)) {
		return `${label} ([[HR]])`;
	}
	return label;
}

function collectRowColumnValues(row, column) {
	const values = [];
	for (const value of row?.__history?.[column] || []) {
		values.push(value);
	}
	if (row?.[column]) {
		values.push(row[column]);
	}
	return [...new Set(values.map((value) => cleanText(value)).filter(Boolean))];
}

function textSeriesForPrefix(textByTag, prefix) {
	const normalizedPrefix = cleanText(prefix);
	if (!normalizedPrefix) {
		return [];
	}
	return [...textByTag.entries()]
		.filter(([tag]) => tag.startsWith(normalizedPrefix))
		.sort((left, right) => left[0].localeCompare(right[0], undefined, { numeric: true }))
		.map(([, text]) => cleanText(text))
		.filter(Boolean);
}

function firstExistingText(textByTag, candidates) {
	for (const candidate of candidates || []) {
		const resolved = findTextForTag(textByTag, candidate);
		if (resolved && resolved !== candidate) {
			return resolved;
		}
	}
	return "";
}

function resolveCivilopediaText(row, textByTag) {
	const directText = firstExistingText(textByTag, [row?.Civilopedia, row?.CivilopediaTag]);
	if (directText) {
		return directText;
	}

	const prefixes = [cleanText(row?.CivilopediaTag), cleanText(row?.Civilopedia).replace(/\d+$/, "")].filter(Boolean);

	for (const prefix of prefixes) {
		const series = textSeriesForPrefix(textByTag, `${prefix}_TEXT_`);
		if (series.length) {
			return series.join("\n\n");
		}

		const fallbackSeries = textSeriesForPrefix(textByTag, prefix);
		if (fallbackSeries.length) {
			return fallbackSeries.join("\n\n");
		}
	}

	return "";
}

function buildUniqueBullets(helpText) {
	const lines = stripCivFormatting(helpText).split("\n").map(line => line.trim()).filter(Boolean);
	if (lines.length && lines.every(line => /^\[ICON_BULLET]/i.test(line))) {
		return lines.map(line => line.replace(/^\[ICON_BULLET]\s*/i, "")).filter(Boolean);
	}
	const normalized = cleanText(helpText)
		.replace(/^[^.]*Replacement[.,]?\s*/i, "")
		.replace(/^\s*May\s+/i, "May ")
		.replace(/\[NEWLINE]/gi, " ");
	const bullets = sentenceBullets(normalized);
	return bullets.length > 1 ? bullets : [];
}

function inferReplacementNameFromText(strategyText, fallbackReplacement) {
	const match = cleanText(strategyText).match(/\b(?:a|an)\s+unique\s+([^.,]+?)\s+for\b/i);
	if (match?.[1]) {
		return cleanText(match[1]);
	}
	return fallbackReplacement;
}

function buildUniqueFromClassOverride(row, typeRow, slot, textByTag) {
	if (!row?.UnitType && !row?.BuildingType) {
		return null;
	}
	const resolvedType = row.UnitType || row.BuildingType;
	const fallbackReplacement = formatSqlIdentifier(row.UnitClassType || row.BuildingClassType);
	const helpText = findTextForTag(textByTag, typeRow?.Help);
	const strategyText = findTextForTag(textByTag, typeRow?.Strategy);
	const bullets = buildUniqueBullets(helpText);
	return {
		slot,
		name: findTextForTag(textByTag, typeRow?.Description) || formatSqlIdentifier(resolvedType),
		replaces: inferReplacementNameFromText(strategyText, fallbackReplacement),
		art: "",
		artUrl: "",
		artCredit: "",
		body: bullets.length ? "" : helpText || strategyText,
		civilopedia: resolveCivilopediaText(typeRow, textByTag),
		bullets,
		templateRefs: [],
	};
}

function buildUniqueFromImprovementRow(improvementRow, buildRow, textByTag) {
	if (!improvementRow?.Type) {
		return null;
	}

	const helpText = findTextForTag(textByTag, improvementRow.Help);
	const strategyText = findTextForTag(textByTag, improvementRow.Strategy);
	const bullets = buildUniqueBullets(helpText);
	const replacementName = inferReplacementNameFromText(strategyText, "");

	return {
		slot: "unique improvement",
		name: findTextForTag(textByTag, improvementRow.Description) || formatSqlIdentifier(improvementRow.Type),
		replaces: replacementName || findTextForTag(textByTag, buildRow?.Description) || "",
		art: "",
		artUrl: "",
		artCredit: "",
		body: bullets.length ? strategyText || helpText : helpText || strategyText,
		civilopedia: resolveCivilopediaText(improvementRow, textByTag),
		bullets,
		templateRefs: [],
	};
}

function isCivSpecificImprovement(improvementRow, civType) {
	if (!improvementRow || !civType) {
		return false;
	}

	const civilizationTypes = collectRowColumnValues(improvementRow, "CivilizationType");
	if (!civilizationTypes.includes(civType)) {
		return false;
	}

	const specificCivRequired = collectRowColumnValues(improvementRow, "SpecificCivRequired");
	if (!specificCivRequired.length) {
		return true;
	}

	return specificCivRequired.some((value) => /^(1|true|yes)$/i.test(String(value || "")));
}

function inferSupportFlags(modinfo, tableRows) {
	const flags = {};
	const referenceTitles = (modinfo.references || []).map((reference) => cleanText(reference.title).toLowerCase());
	const hasReference = (needle) => referenceTitles.some((title) => title.includes(needle));

	flags.culdiv = hasReference("cultural diversity") || Boolean(tableRows.get("Civilization_JFD_CultureTypes")?.length);
	flags.histreligions = hasReference("historical religions");
	flags.ynaemp = hasReference("earth maps") || Boolean(tableRows.get("Civilizations_YnAEMP")?.length);
	flags.piety = Boolean(tableRows.get("Civilization_Religions")?.length);
	flags.claimscoloniescrimes = Boolean(tableRows.get("Civilization_JFD_ColonialCityNames")?.length);

	return flags;
}

function inferMapImage(modinfo, civRow) {
	const mapImage = cleanText(civRow?.MapImage || "");
	if (mapImage) {
		return mapImage;
	}
	return (
		modinfo.files
			?.find((file) => /map\.(dds|png)$/i.test(file.split("/").pop() || ""))
			?.split("/")
			.pop() || ""
	);
}

function inferLeaderSceneImage(modinfo, civRow) {
	const leaderSceneImage = cleanText(civRow?.DawnOfManImage || "");
	if (leaderSceneImage) {
		return leaderSceneImage;
	}
	return (
		modinfo.files
			?.find((file) => /dom\.(dds|png)$/i.test(file.split("/").pop() || ""))
			?.split("/")
			.pop() || ""
	);
}

function inferIconImage(modinfo) {
	const candidates = (modinfo.files || []).map((file) => file.split("/").pop()).filter(Boolean);
	return (
		candidates.find((file) => /atlas256\.(dds|png)$/i.test(file)) ||
		candidates.find((file) => /atlas128\.(dds|png)$/i.test(file)) ||
		candidates.find((file) => /atlas\d+\.(dds|png)$/i.test(file)) ||
		""
	);
}

function parseModinfoProperties(text) {
	const parser = new DOMParser();
	const documentNode = parser.parseFromString(text, "text/xml");
	if (documentNode.querySelector("parsererror")) {
		return {};
	}
	return {
		id: cleanText(documentNode.documentElement?.getAttribute("id") || ""),
		version: cleanText(documentNode.documentElement?.getAttribute("version") || ""),
		name: cleanText(documentNode.querySelector("Properties > Name")?.textContent || ""),
		authors: cleanText(documentNode.querySelector("Properties > Authors")?.textContent || ""),
		specialThanks: cleanText(documentNode.querySelector("Properties > SpecialThanks")?.textContent || ""),
		description: cleanText(documentNode.querySelector("Properties > Description")?.textContent || ""),
		teaser: cleanText(documentNode.querySelector("Properties > Teaser")?.textContent || ""),
		references: [...documentNode.querySelectorAll("References > Mod")].map((node) => ({
			id: cleanText(node.getAttribute("id")),
			title: cleanText(node.getAttribute("title")),
		})),
		files: [...documentNode.querySelectorAll("Files > File")].map((node) => cleanText(node.textContent)),
	};
}

export async function createPediaEntryFromModFolderFiles(fileList) {
	const files = Array.from(fileList || []);
	const entry = cloneDefaultEntry();
	const issues = [];

	if (!files.length) {
		return withIssues(entry, ["Choose a mod folder before converting it into a pedia entry."]);
	}

	const textByTag = new Map();
	const tableRows = new Map();
	let modinfo = {};
	let folderName = "";
	let creditsText = "";

	for (const file of files) {
		const relativePath = cleanText(file.webkitRelativePath || file.name);
		if (!folderName) {
			folderName = relativePath.split("/")[0] || "";
		}
		if (!/\.(xml|modinfo|sql|txt)$/i.test(relativePath)) {
			continue;
		}

		const text = await file.text();
		if (/\.modinfo$/i.test(relativePath)) {
			modinfo = parseModinfoProperties(text);
			continue;
		}

		if (/credits\.txt$/i.test(relativePath)) {
			creditsText = text;
			continue;
		}

		if (/\.sql$/i.test(relativePath)) {
			const parsedSqlTables = parseSqlTables(text);
			for (const [tableName, rows] of parsedSqlTables.entries()) {
				appendTableRows(tableRows, tableName, rows);
			}
			continue;
		}

		const parsedTables = parseXmlRows(text);
		if (!parsedTables) {
			continue;
		}

		for (const [tableName, rows] of parsedTables.entries()) {
			appendTableRows(tableRows, tableName, rows);
			if (tableName.startsWith("Language_")) {
				for (const row of rows) {
					if (row.Tag && row.Text) {
						textByTag.set(row.Tag, row.Text);
					}
				}
			}
		}
	}

	const civilizations = tableRows.get("Civilizations") || [];
	const leaders = tableRows.get("Leaders") || [];
	const civilizationLeaders = tableRows.get("Civilization_Leaders") || [];
	const leaderTraits = tableRows.get("Leader_Traits") || [];
	const traits = mapRowsByKey(tableRows.get("Traits") || [], "Type");
	const units = mapRowsByKey(tableRows.get("Units") || [], "Type");
	const buildings = mapRowsByKey(tableRows.get("Buildings") || [], "Type");
	const improvements = mapRowsByKey(tableRows.get("Improvements") || [], "Type");
	const builds = tableRows.get("Builds") || [];
	const unitOverrides = tableRows.get("Civilization_UnitClassOverrides") || [];
	const buildingOverrides = tableRows.get("Civilization_BuildingClassOverrides") || [];
	const cityNames = tableRows.get("Civilization_CityNames") || [];
	const spyNames = tableRows.get("Civilization_SpyNames") || [];
	const uniqueNames = tableRows.get("Unit_UniqueNames") || [];
	const biasRows = tableRows.get("Civilization_Start_Region_Priority") || [];
	const governmentRows = tableRows.get("Civilization_JFD_Governments") || [];
	const religionRows = tableRows.get("Civilization_Religions") || [];
	const cultureRows = tableRows.get("Civilization_JFD_CultureTypes") || [];
	const modSupport = inferSupportFlags(modinfo, tableRows);

	const civRow = civilizations[0] || null;
	if (!civRow) {
		return withIssues(entry, ["No Civilization row was found in the uploaded folder."]);
	}

	const civLink = findFirstRow(civilizationLeaders, (row) => row.CivilizationType === civRow.Type);
	const leaderRow = findFirstRow(leaders, (row) => row.Type === civLink?.LeaderheadType) || leaders[0] || null;
	const leaderTraitLink = findFirstRow(leaderTraits, (row) => row.LeaderType === leaderRow?.Type);
	const traitRow = traits.get(leaderTraitLink?.TraitType);
	const cityList = cityNames
		.filter((row) => row.CivilizationType === civRow.Type)
		.map((row) => findTextForTag(textByTag, row.CityName))
		.filter(Boolean);
	const spyList = spyNames
		.filter((row) => row.CivilizationType === civRow.Type)
		.map((row) => findTextForTag(textByTag, row.SpyName))
		.filter(Boolean);
	const religionList = [
		...new Set(
			religionRows
				.filter((row) => row.CivilizationType === civRow.Type)
				.flatMap((row) => collectRowColumnValues(row, "ReligionType"))
				.map((type) => resolveReligionLabel(type, modSupport))
				.filter(Boolean),
		),
	];
	const governmentType = governmentRows.find((row) => row.CivilizationType === civRow.Type)?.GovernmentType || "";
	const biasType = biasRows.find((row) => row.CivilizationType === civRow.Type)?.RegionType || "";
	const cultureType = cultureRows.find((row) => row.CivilizationType === civRow.Type)?.CultureType || "";
	const civOverviewBody =
		firstExistingText(textByTag, [civRow.Civilopedia]) || textSeriesForPrefix(textByTag, cleanText(civRow.Civilopedia).replace(/\d+$/, "")).join("\n\n") || modinfo.description || "";
	const leaderOverviewBody =
		textSeriesForPrefix(textByTag, leaderRow?.Type ? `TXT_KEY_CIVILOPEDIA_LEADERS_${leaderRow.Type.replace(/^LEADER_/, "")}_TEXT_` : "").join("\n\n") ||
		firstExistingText(textByTag, [leaderRow?.Civilopedia]) ||
		"";
	const dawnQuote = firstExistingText(textByTag, [civRow.DawnOfManQuote]);
	const leaderTypeSuffix = cleanText(leaderRow?.Type || "").replace(/^LEADER_/, "");
	const introductionText = textSeriesForPrefix(textByTag, leaderTypeSuffix ? `TXT_KEY_LEADER_${leaderTypeSuffix}_FIRSTGREETING_` : "")[0] || "";
	const defeatText = textSeriesForPrefix(textByTag, leaderTypeSuffix ? `TXT_KEY_LEADER_${leaderTypeSuffix}_DEFEATED_` : "")[0] || "";
	const authorNames = [
		...new Set(
			(modinfo.authors || "")
				.split(",")
				.map((name) => cleanText(name))
				.filter(Boolean),
		),
	];
	const specialThanksCredits = parseSpecialThanksCredits(modinfo.specialThanks);
	const fileCredits = parseCreditsText(creditsText);

	entry.title = findTextForTag(textByTag, civRow.ShortDescription) || findTextForTag(textByTag, civRow.Description) || modinfo.name || formatIdentifier(civRow.Type);
	entry.leader = findTextForTag(textByTag, leaderRow?.Description) || formatIdentifier(leaderRow?.Type);
	const folderIdentity = buildFolderEntryIdentity({
		title: entry.title,
		leader: entry.leader,
		civType: civRow?.Type,
		leaderType: leaderRow?.Type,
		modId: modinfo?.id,
		folderName,
	});
	entry.id = folderIdentity.id;
	entry.slug = folderIdentity.slug;
	entry.summary = stripCivFormatting(modinfo.teaser || modinfo.description || "");
	entry.source = {
		...entry.source,
		type: "folder",
		modId: modinfo.id || "",
		version: modinfo.version || "",
		modFolderName: folderName,
	};
	entry.identity = {
		...entry.identity,
		empireName: findTextForTag(textByTag, civRow.Description) || entry.title,
		adjectives: findTextForTag(textByTag, civRow.Adjective),
		capital: cityList[0] || findTextForTag(textByTag, cityNames.find((row) => row.CivilizationType === civRow.Type)?.CityName),
		bias: formatSqlIdentifier(biasType),
		religion: religionList,
		government: formatSqlIdentifier(governmentType) ? [formatSqlIdentifier(governmentType)] : [],
		culture: formatSqlIdentifier(cultureType),
		requiredContent: [],
	};
	entry.presentation = {
		...entry.presentation,
		mapImage: "",
		mapImageUrl: "",
		mapImageCaption: "",
		leaderSceneImage: "",
		leaderSceneImageUrl: "",
		leaderSceneArtCredit: "",
		iconImage: "",
		iconImageUrl: "",
		colors: {
			...entry.presentation.colors,
			...resolvePresentationColors(civRow, tableRows),
		},
	};
	entry.overview.civilization = {
		title: entry.title,
		url: "",
		body: stripCivFormatting(civOverviewBody),
	};
	entry.overview.leader = {
		title: entry.leader,
		url: "",
		body: stripCivFormatting(leaderOverviewBody),
	};
	entry.dawnOfMan = {
		...entry.dawnOfMan,
		blessing: stripCivFormatting(dawnQuote),
		introduction: stripCivFormatting(introductionText),
		defeat: stripCivFormatting(defeatText),
	};
	entry.modSupport = modSupport;
	entry.credits = mergeCreditsByName(
		fileCredits.length
			? fileCredits
			: [
					...authorNames.map((name, index) => ({
						name,
						role: index === 0 ? "Author" : "Co-Author",
					})),
					...specialThanksCredits,
				],
	);
	if (!entry.credits.length) {
		entry.credits = [
			{
				name: "Credits Pending",
				role: "Add authors, art, code, and advisors after reviewing the mod page or release notes.",
			},
		];
	}
	entry.authors = deriveAuthorsFromCredits(entry.credits);

	if (traitRow) {
		entry.uniques.push({
			slot: "unique ability",
			name: findTextForTag(textByTag, traitRow.ShortDescription) || formatIdentifier(traitRow.Type),
			replaces: "",
			art: "",
			artUrl: "",
			artCredit: "",
			body: findTextForTag(textByTag, traitRow.Description),
			civilopedia: resolveCivilopediaText(traitRow, textByTag),
			bullets: [],
			templateRefs: [],
		});
	}

	for (const row of unitOverrides.filter((item) => item.CivilizationType === civRow.Type)) {
		const unitRow = units.get(row.UnitType);
		const unique = buildUniqueFromClassOverride(row, unitRow, "unique unit", textByTag);
		if (unique) {
			entry.uniques.push(unique);
		}
	}

	for (const row of buildingOverrides.filter((item) => item.CivilizationType === civRow.Type)) {
		const buildingRow = buildings.get(row.BuildingType);
		const unique = buildUniqueFromClassOverride(row, buildingRow, "unique building", textByTag);
		if (unique) {
			entry.uniques.push(unique);
		}
	}

	for (const improvementRow of improvements.values()) {
		if (!isCivSpecificImprovement(improvementRow, civRow.Type)) {
			continue;
		}
		const buildRow = builds.find((row) => row.ImprovementType === improvementRow.Type) || null;
		const unique = buildUniqueFromImprovementRow(improvementRow, buildRow, textByTag);
		if (unique) {
			entry.uniques.push(unique);
		}
	}

	if (cityList.length) {
		entry.nameLists.push({
			title: "City List",
			items: cityList,
		});
	}

	if (spyList.length) {
		entry.nameLists.push({
			title: "Spy List",
			items: spyList,
		});
	}

	for (const row of unitOverrides.filter((item) => item.CivilizationType === civRow.Type)) {
		const matchingNames = uniqueNames
			.filter((item) => item.UnitType === row.UnitType)
			.map((item) => findTextForTag(textByTag, item.UniqueName))
			.filter(Boolean);
		if (!matchingNames.length) {
			continue;
		}
		const unitName = findTextForTag(textByTag, units.get(row.UnitType)?.Description) || formatSqlIdentifier(row.UnitType);
		entry.nameLists.push({
			title: `${unitName} List`,
			items: matchingNames,
		});
	}

	if (!entry.uniques.length) {
		issues.push("No uniques were resolved from trait or civilization override tables.");
	}
	if (!entry.nameLists[0]?.items?.length) {
		issues.push("No civilization city names were resolved from Civilization_CityNames.");
	}
	if (!textByTag.size) {
		issues.push("No localization rows were resolved from the uploaded XML files.");
	}

	return withIssues(entry, issues);
}

function renderWikiList(title, items) {
	// Some older imports saved the closing wiki table markup as list entries.
	const lines = (items || []).filter(item => !/^(?:<\/div>|\|[-}])$/i.test(item)).map(item => `${title === "City List" ? "#" : "*"}${item}`);
	return `| class="mw-collapsible mw-collapsed" data-collapsetext="Collapse" data-expandtext="Expand"|'''${title}'''\n\n<div class="mw-collapsible-content">\n${lines.join("\n")}\n</div>`;
}

function renderUniqueRow(unique) {
	const heading = unique.replaces ? `'''${unique.name}''' (${unique.replaces.split(" | ").map(name => `[[${name}]]`).join(" | ")})<br />` : `'''${unique.name}'''<br />`;
	const description = [unique.body, ...unique.bullets.map(bullet => `* ${bullet}`)].filter(Boolean).join("\n");
	const lore = unique.civilopedia ? `\n\n'''Civilopedia:''' ${unique.civilopedia.replace(/\n/g, "<br />")}` : "";
	const notes = unique.footnotes.map(note => `<ref>${note}</ref>`).join("");
	const slot = /^[a-z ]+$/i.test(unique.slot) ? ` data-cmc-slot="${unique.slot}"` : "";
	const art = unique.art ? `[[File:${unique.art}|left|thumb|145px|${unique.artCredit}]]` : "";
	return `|-${slot}\n|${art}\n|style="vertical-align:top;" |${heading}\n${description}${notes}${lore}`;
}

function renderMusicRows(music) {
	const tracks = [music.peace, music.war];
	const rows = [];
	if (tracks.some(track => track.url)) {
		rows.push(tracks.map(track => track.url ? `|[${track.url} Link]` : "|").join("\n"));
	}
	rows.push(tracks.map(track => {
		const title = track.title ? `'''${track.title}'''` : "";
		return `|${title}${track.credit ? ` by ${track.credit}` : ""}`;
	}).join("\n"));
	return rows.join("\n|-\n");
}

export function renderWikiMarkupFromEntry(entryInput) {
	const entry = normalizePediaEntry(entryInput);
	const group = entry.versionSet;
	if (group?.scope === "page") {
		return renderVersionTabs(entry, renderWikiPage);
	}
	return renderWikiPage(entry);
}

function renderVersionTabs(entry, render) {
	const labels = [entry.versionSet.baseLabel, ...entry.versionSet.alternatives.map(choice => choice.label)];
	return `<tabber>\n${labels.map(label => `|-|${label}=\n${render(viewPediaVersion(entry, label))}`).join("\n")}\n</tabber>`;
}

function renderAttributesTable(entry) {
	return `{| class="article-table"
! colspan="2" style="border-color:${entry.presentation.colors.icon};background-color:${entry.presentation.colors.background};"|<div style="font-size:12pt;color:${entry.presentation.colors.icon};">${entry.title} (${entry.leader})</div>
${entry.uniques.map(renderUniqueRow).join("\n")}
|}`;
}

function renderWikiPage(entry) {
	const religion = ensureArray(entry.identity.religion).join("<br>");
	const supportLines = Object.entries(entry.modSupport || {})
		.map(([key, value]) => `|${key}=${value ? "Yes" : "No"}`)
		.join("\n");
	const listBlocks = entry.nameLists.length
		? `{| border="0" cellpadding="1" cellspacing="1" class="article-table" style="width: 300px;"\n|-\n${entry.nameLists.map((list) => renderWikiList(list.title, list.items)).join("\n|-\n")}\n|}`
		: "";
	const creditLines = mergeCreditsByName(entry.credits)
		.map((credit) => `* ''${credit.name}'': ${credit.role}`)
		.join("\n");
	const categoryLines = entry.categories.map((category) => `[[Category:${category}]]`).join("\n");
	const workshopRows = [
		entry.source.workshopUrl && `| class="wikia-infobox-image" colspan="2"| [${entry.source.workshopUrl} '''Steam Workshop''']`,
		entry.source.version && `|Latest Version:\n|${entry.source.version}`,
		entry.source.lastUpdated && `|Last Updated:\n|${entry.source.lastUpdated}`,
	].filter(Boolean);
	const workshopTable = workshopRows.length ? `{| class="wikia-infobox"\n|-\n${workshopRows.join("\n|-\n")}\n|}` : "";
	const civOverviewTitle = stripWikiMarkup(entry.overview.civilization.title) || entry.title;
	const leaderOverviewTitle = stripWikiMarkup(entry.overview.leader.title) || entry.leader;
	const civOverviewUrl = cleanText(entry.overview.civilization.url);
	const leaderOverviewUrl = cleanText(entry.overview.leader.url);

	return exportPediaGameTokens(`{{Infobox civs
|title = ${entry.title}
|image = ${entry.presentation.mapImage}
|imagecaption = ${entry.presentation.mapImageCaption}
|bgcolour = ${entry.presentation.colors.background}
|iconcolour = ${entry.presentation.colors.icon}
|leader = ${entry.leader}
|bias = ${entry.identity.bias}
|religion = ${religion}
|empire_name = ${entry.identity.empireName}
|adjectives = ${entry.identity.adjectives}
|capital = ${entry.identity.capital}
|government = ${entry.identity.government.join("\n")}
|maplabelslanguage = ${entry.identity.mapLabelsLanguage}
|mercenaries =
|religiousintolerance =
|slavery =
|traits =
|culture= ${entry.identity.culture}
}}
${entry.summary}

${entry.identity.requiredContent.map(item => `This mod requires ${item}.`).join("\n")}

== Overview ==
=== ${civOverviewUrl ? `[${civOverviewUrl} ` : ""}'''${civOverviewTitle}'''${civOverviewUrl ? "]" : ""} ===
${entry.overview.civilization.body}

=== ${leaderOverviewUrl ? `[${leaderOverviewUrl} ` : ""}'''${leaderOverviewTitle}'''${leaderOverviewUrl ? "]" : ""} ===
${entry.overview.leader.body}

==== '''Dawn of Man''' ====
${entry.presentation.leaderSceneImage ? `[[File:${entry.presentation.leaderSceneImage}|thumb|left|290x290px|${entry.presentation.leaderSceneArtCredit}]]` : ""}
${entry.dawnOfMan.blessing}

'''Introduction: ''' ${entry.dawnOfMan.introduction}

'''Defeat:''' ${entry.dawnOfMan.defeat}

== Unique Attributes ==
${entry.versionSet?.scope === "uniques" ? renderVersionTabs(entry, renderAttributesTable) : renderAttributesTable(entry)}
${listBlocks}

${entry.presentation.iconImage ? `[[File:${entry.presentation.iconImage}|frameless|thumb|right|172px]]` : ""}

==Music==
{| border="0" cellpadding="1" cellspacing="1" class="article-table article-table-selected" style="width: 700px;"
|-
! scope="col"|Peace Theme
! scope="col"|War Theme
|-
${renderMusicRows(entry.music)}
|}

== Mod Support ==
{{Template:Mod Support Infobox
${supportLines}}}

== Full Credits List ==
${workshopTable}
${entry.authors.length ? `'''Authors:''' ${entry.authors.join("<br>")}` : ""}
${creditLines}

${entry.uniques.some(unique => unique.footnotes.length) ? "<references />" : ""}
${entry.navTemplate ? `{{${entry.navTemplate}}}` : ""}
${categoryLines}`.trim());
}

export function normalizePediaEntry(entryInput) {
	const entry = cloneDefaultEntry();
	const source = entryInput || {};

	entry.id = cleanText(source.id) || buildEntryId(source.title, source.leader);
	entry.slug = cleanText(source.slug) || slugifyPediaValue(`${source.title || ""}-${source.leader || ""}`) || slugifyPediaValue(source.title || entry.id);
	entry.kind = cleanText(source.kind) || "civilization";
	entry.title = cleanText(source.title);
	entry.leader = cleanText(source.leader);
	entry.authors = ensureArray(source.authors)
		.map((author) => cleanText(author))
		.filter(Boolean);
	entry.summary = sanitizePediaProse(source.summary);
	entry.source = { ...entry.source, ...(source.source || {}) };
	entry.identity = {
		...entry.identity,
		...(source.identity || {}),
		religion: ensureArray(source?.identity?.religion)
			.map((item) => cleanText(item))
			.filter(Boolean),
		government: ensureArray(source?.identity?.government)
			.map((item) => cleanText(item))
			.filter(Boolean),
		requiredContent: ensureArray(source?.identity?.requiredContent)
			.map((item) => cleanText(item))
			.filter(Boolean),
	};
	entry.presentation = {
		...entry.presentation,
		...(source.presentation || {}),
		colors: {
			...entry.presentation.colors,
			...(source?.presentation?.colors || {}),
		},
	};
	entry.overview = {
		civilization: {
			...entry.overview.civilization,
			...(source?.overview?.civilization || {}),
			title: cleanText(source?.overview?.civilization?.title),
			url: cleanText(source?.overview?.civilization?.url),
			body: sanitizePediaProse(source?.overview?.civilization?.body),
		},
		leader: {
			...entry.overview.leader,
			...(source?.overview?.leader || {}),
			title: cleanText(source?.overview?.leader?.title),
			url: cleanText(source?.overview?.leader?.url),
			body: sanitizePediaProse(source?.overview?.leader?.body),
		},
	};
	entry.dawnOfMan = {
		...entry.dawnOfMan,
		...(source.dawnOfMan || {}),
		blessing: sanitizePediaProse(source?.dawnOfMan?.blessing),
		introduction: sanitizePediaProse(source?.dawnOfMan?.introduction),
		defeat: sanitizePediaProse(source?.dawnOfMan?.defeat),
	};
	entry.templateRefs = normalizeTemplateRefs(source?.templateRefs);
	entry.uniques = ensureArray(source.uniques).map((unique) => ({
		slot: cleanText(unique?.slot),
		name: cleanText(unique?.name),
		replaces: cleanText(unique?.replaces),
		art: cleanText(unique?.art),
		artUrl: cleanText(unique?.artUrl),
		artCredit: cleanText(unique?.artCredit),
		body: sanitizePediaProse(unique?.body),
		civilopedia: sanitizePediaProse(unique?.civilopedia),
		bullets: ensureArray(unique?.bullets)
			.map((bullet) => sanitizePediaProse(bullet))
			.filter(Boolean),
		footnotes: ensureArray(unique?.footnotes)
			.map((footnote) => sanitizePediaProse(footnote))
			.filter(Boolean),
		templateRefs: normalizeTemplateRefs(unique?.templateRefs),
	}));
	entry.collections = mergeCollectionEntries(ensureArray(source.collections));
	entry.nameLists = ensureArray(source.nameLists).map((list) => ({
		title: cleanText(list?.title),
		items: ensureArray(list?.items)
			.map((item) => cleanText(item))
			.filter(Boolean),
	}));
	entry.music = {
		peace: {
			...entry.music.peace,
			...(source?.music?.peace || {}),
			url: cleanText(source?.music?.peace?.url),
		},
		war: {
			...entry.music.war,
			...(source?.music?.war || {}),
			url: cleanText(source?.music?.war?.url),
		},
	};
	entry.modSupport = { ...(source.modSupport || {}) };
	entry.credits = ensureArray(source.credits).map((credit) => ({
		name: cleanText(credit?.name),
		role: cleanText(credit?.role),
	}));
	if (!entry.authors.length) {
		entry.authors = deriveAuthorsFromCredits(entry.credits);
	}
	entry.categories = ensureArray(source.categories)
		.map((item) => cleanText(item))
		.filter(Boolean);
	entry.navTemplate = cleanText(source.navTemplate);
	entry.issues = ensureArray(source.issues)
		.map((item) => cleanText(item))
		.filter(Boolean);
	if (!entry.templateRefs.length) {
		entry.templateRefs = normalizeTemplateRefs(entry.uniques.flatMap((unique) => unique?.templateRefs || []));
	}
	if (!entry.collections.length) {
		entry.collections = inferCollectionsForEntry(source);
	}
	entry.meta = {
		...(source?.meta || {}),
		formatVersion: MODDED_CIVS_PEDIA_FORMAT_VERSION,
		createdAt: cleanText(source?.meta?.createdAt),
		updatedAt: cleanText(source?.meta?.updatedAt),
		unresolvedTemplates: ensureArray(source?.meta?.unresolvedTemplates)
			.map((templateName) => cleanText(templateName))
			.filter(Boolean),
	};
	const group = source.versionSet;
	if (group && ["page", "uniques"].includes(group.scope) && typeof group.baseLabel === "string" && Array.isArray(group.alternatives)) {
		const labels = new Set([group.baseLabel]);
		const alternatives = [];
		for (const choice of group.alternatives) {
			const label = cleanText(choice?.label);
			if (!label || labels.has(label) || !choice.overrides) continue;
			labels.add(label);
			const fields = Object.fromEntries(versionFields(group.scope).filter(key => Object.hasOwn(choice.overrides, key)).map(key => [key, choice.overrides[key]]));
			const alternate = normalizePediaEntry({ ...entry, ...fields });
			alternatives.push({ label, overrides: versionOverrides(entry, alternate, group.scope) });
		}
		if (alternatives.length) entry.versionSet = { scope: group.scope, baseLabel: group.baseLabel, alternatives };
	}
	return resolvePediaArtwork(entry);
}
