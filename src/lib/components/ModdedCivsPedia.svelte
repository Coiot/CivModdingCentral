<script>
	import ConfirmDialog from "./ConfirmDialog.svelte";
	let confirmation;
	import { tick, onMount, untrack } from "svelte";
	import PediaArtwork, { uniquePortrait } from "./PediaArtwork.svelte";
	import PediaUniqueDialog from "./PediaUniqueDialog.svelte";
	import { catalogHref, catalogParams, loadPediaList, savePediaList, rememberPediaPage, restorePediaPage, pediaResultPaths } from "../utils/pediaBrowse.js";
	import { matchingPediaEntry, pediaFieldErrors, pediaEntryErrors } from "../utils/pediaReview.js";
	import { UNIQUE_INDEX, buildUniquePages, replacementLinks } from "../utils/pediaUniques.js";
	import PediaUniqueBrowser from "./PediaUniqueBrowser.svelte";
	import PediaConversionReview from "./PediaConversionReview.svelte";
	import PediaVersionSwitch from "./PediaVersionSwitch.svelte";
	import { applyVersionFormEdits, catalogVersionAuthors, selectReaderVersion, viewPediaVersion } from "../utils/pediaVersions.js";
	import { normalizeSearchText } from "../utils/searchText.js";
	import { indexPediaEntry, findPediaMatch, highlightPediaMatch } from "../utils/pediaSearch.js";
	import FandomReimportReview from "./FandomReimportReview.svelte";
	import { buildReimportChanges, applyReimportChanges } from "../utils/pediaReimport.js";
	import PEDIA_AUTHOR_PROFILES from "../data/pediaAuthorProfiles.json";
	import PediaInlineIconAutocomplete from "./PediaInlineIconAutocomplete.svelte";
	import PediaInlineText from "./PediaInlineText.svelte";
	import { pediaIconMarkup, searchPediaInlineIcons } from "../data/pediaInlineIcons.js";
	import { PEDIA_COLLECTIONS } from "../data/pediaCollections.js";
	import { BUILTIN_MODDED_CIVS, MOD_SUPPORT_LABELS, entryAuthors, sortModdedCivsEntries } from "../data/moddedCivsPedia.js";
	import {
		createPediaEntryFromModFolderFiles,
		createPediaEntryFromWikiMarkup,
		groupPediaCategories,
		groupPediaCollections,
		inferBrowsableCategoriesForEntry,
		inferCollectionsForEntry,
		normalizePediaEntry,
		renderWikiMarkupFromEntry,
		sanitizePediaProse,
		slugifyPediaValue,
	} from "../utils/moddedCivsPedia.js";
	import {
		deletePediaCollectionFromCloud,
		hasPediaCloudConfig,
		loadPediaAuthorProfilesFromCloud,
		loadPediaCollectionsFromCloud,
		loadPediaEntriesFromCloud,
		markPediaEntryDeletedInCloud,
		savePediaAuthorProfileToCloud,
		savePediaCollectionToCloud,
		savePediaEntryToCloud,
	} from "../utils/pediaCloud.js";
	import { personHighlightStyle } from "../utils/personHighlights.js";
	import { comparePediaEntriesByTitle } from "../utils/pediaSorting.js";

	const PEDIA_BASE_PATH = "/modded-civs-pedia";
	const CATALOG_MAP_VIEW_URL = "https://www.google.com/maps/d/u/0/viewer?mid=1bfxc1WS-cwFqfKmfeNcNir6z5Hs&ll=-3.81666561775622e-14%2C108.23139769111205&z=1&client=safari";
	const CATALOG_MAP_EMBED_URL = "https://www.google.com/maps/d/embed?mid=1bfxc1WS-cwFqfKmfeNcNir6z5Hs&ll=-3.81666561775622e-14%2C108.23139769111205&z=1";
	const LOCAL_EDITOR_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

	let { routePath = PEDIA_BASE_PATH, navigate = null, canEdit = false, authUser = null, authAccessToken = "", authEnabled = false } = $props();
	let wideInfobox = $state(false);
	let editorPanel = $state();
	function editSection(section, mode = "form") {
		if (manageMenu) manageMenu.open = false;
		editorPreview = null;
		startEditingEntry(selectedEntry, mode);
		entryEditorSection = section;
		tick().then(() => editorPanel?.scrollIntoView({ block: "start" }));
	}
	let pediaPage = $state();
	let searchBox = $state();
	let uniqueDialog = $state();
	// The previous keyed route can still receive events during its exit transition.
	const mountedPath = untrack(() => routePath);
	const initial = catalogParams(typeof window !== "undefined" ? window.location.search : "");
	let searchQuery = $state(initial.query);
	let libraryView = $state(initial.view);
	let favorites = $state(loadPediaList("favorites"));
	let recent = $state(loadPediaList("recent"));
	let trail = $state.raw(typeof history !== "undefined" ? history.state?.pediaTrail : null);
	let editorPreview = $state.raw(null);
	let copiedColor = $state("");
	let copyTimer;
	let manageMenu = $state();
	let converterStep = $state("import");
	let editorSaving = $state(false);
	let authorFilterName = $state("");
	let selectedEntryId = $state("");
	let activeView = $state("catalog");
	let cloudEntries = $state([]);
	let cloudCollections = $state([]);
	let cloudAuthorProfiles = $state([]);
	let cloudDeletedEntryIds = $state([]);
	let importedEntries = $state([]);
	let wikiMarkupInput = $state("");
	let convertedEntry = $state(null);
	let convertedEntrySource = $state("");
	let converterBusy = $state(false);
	let converterStatus = $state("");
	let converterHeading = $state();
	let importedTitle = $state("");
	let importedLeader = $state("");
	const conversionErrors = $derived(convertedEntry ? pediaEntryErrors(convertedEntry) : []);
	const duplicateEntry = $derived(convertedEntry && matchingPediaEntry(convertedEntry, allEntries));
	let entryEditorOpen = $state(false);
	let entryEditorEntryId = $state("");
	let fandomFileInput = $state();
	let fandomWikiImportInput = $state("");
	let fandomWikiImportStatus = $state("");
	let fandomWikiImportBusy = $state(false);
	let fandomWikiReview = $state.raw(null);
	let fandomWikiRequest = 0;
	let entryEditorMode = $state("form");
	let entryEditorSection = $state("core");
	let entryEditorDraft = $state("");
	let collectionEditorOpen = $state(false);
	let collectionCreatorOpen = $state(false);
	let collectionMetadataEditorOpen = $state(false);
	let collectionEditorDraft = $state([]);
	let collectionEditorEntryId = $state("");
	let collectionEditorSelection = $state("");
	let collectionEditorStatus = $state("");
	let collectionMetadataStatus = $state("");
	let collectionMetadataTitle = $state("");
	let collectionMetadataId = $state("");
	let collectionMetadataSourceTemplate = $state("");
	let collectionMetadataBlurb = $state("");
	let collectionMetadataImageURL = $state("");
	let collectionMetadataBackground = $state("");
	let collectionMetadataAccent = $state("");
	let collectionMetadataAliases = $state("");
	let collectionMetadataLinks = $state("");
	let categoryEditorOpen = $state(false);
	let categoryEditorDraft = $state([]);
	let categoryEditorEntryId = $state("");
	let categoryEditorInput = $state("");
	let categoryEditorStatus = $state("");
	let customAuthorProfiles = $state([]);
	let authorProfileEditorOriginalName = $state("");
	let authorProfileEditorName = $state("");
	let authorProfileBlurb = $state("");
	let authorProfileLinks = $state("");
	let authorProfileFeaturedEntries = $state("");
	let authorProfileStatus = $state("");
	let authorProfileSavedAt = $state(0);
	let authorProfileBaseline = $state("");
	let customCollections = $state([]);
	let pediaCloudLoadKey = $state("");
	let newCollectionTitle = $state("");
	let newCollectionId = $state("");
	let newCollectionSourceTemplate = $state("");
	let newCollectionBackground = $state("");
	let newCollectionAccent = $state("");
	let newCollectionAliases = $state("");
	let entryStatus = $state("");
	let entrySavedAt = $state(0);
	let entryEditorBaseline = $state("");
	let entryFormDraft = $state(null);
	let entryFormBaseline = $state("");
	let activeInlineIconFieldKey = $state("");
	let activeInlineIconFieldLabel = $state("");
	let activeInlineIconTextarea = $state(null);
	let inlineIconPopoverQuery = $state("");
	let inlineIconPopoverStart = $state(-1);
	let inlineIconPopoverEnd = $state(-1);
	let inlineIconActiveIndex = $state(0);
	let deletedEntryIds = $state([]);
	let folderInputEl = $state();
	let entryFileInputEl = $state();
	let activeMusicPreviewKey = $state("");
	let failedImageUrls = $state([]);
	let imageFailureResetSignature = "";
	let catalogMapLoaded = $state(false);
	let collectionEditorSavedAt = $state(0);
	let collectionEditorBaseline = $state("");
	let collectionMetadataSavedAt = $state(0);
	let collectionMetadataBaseline = $state("");
	let categoryEditorSavedAt = $state(0);
	let categoryEditorBaseline = $state("");
	let statusClock = $state(Date.now());
	const cloudPediaConfigured = $derived(Boolean(authEnabled) && hasPediaCloudConfig());
	const isLocalProjectEditor = $derived.by(() => typeof window !== "undefined" && LOCAL_EDITOR_HOSTS.has(String(window.location.hostname || "").toLowerCase()));
	const authUsernameKey = $derived(authorProfileKey(String(authUser?.username || "").trim()));

	function pediaLookupKey(value) {
		return String(value || "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, " ")
			.replace(/\s+/g, " ")
			.trim();
	}

	function normalizeRoutePath(value) {
		const raw = String(value || "").trim();
		if (!raw) {
			return PEDIA_BASE_PATH;
		}
		const withoutQuery = raw.split("#")[0].split("?")[0] || PEDIA_BASE_PATH;
		return withoutQuery.replace(/\/+$/, "") || PEDIA_BASE_PATH;
	}

	function mergeEntries({ builtinEntries = [], cloudEntries = [], importedEntries = [] } = {}) {
		const byId = new Map();
		const isLocalEditorHost = typeof window !== "undefined" && ["localhost", "127.0.0.1", "::1"].includes(String(window.location.hostname || "").toLowerCase());
		const mergedSources = isLocalEditorHost
			? [...(cloudEntries || []).filter(Boolean), ...(builtinEntries || []).filter(Boolean), ...(importedEntries || []).filter(Boolean)]
			: [...(builtinEntries || []).filter(Boolean), ...(cloudEntries || []).filter(Boolean), ...(importedEntries || []).filter(Boolean)];
		for (const entry of mergedSources) {
			const normalized = normalizePediaEntry(entry);
			const existing = byId.get(normalized.id);
			if (existing) {
				normalized.meta = {
					...existing.meta,
					...normalized.meta,
					createdAt: String(normalized?.meta?.createdAt || existing?.meta?.createdAt || "").trim(),
					updatedAt: String(normalized?.meta?.updatedAt || existing?.meta?.updatedAt || "").trim(),
					createdByName: String(normalized?.meta?.createdByName || existing?.meta?.createdByName || "").trim(),
					updatedByName: String(normalized?.meta?.updatedByName || existing?.meta?.updatedByName || "").trim(),
					unresolvedTemplates: normalized?.meta?.unresolvedTemplates?.length > 0 ? normalized.meta.unresolvedTemplates : existing?.meta?.unresolvedTemplates || [],
				};
			}
			byId.set(normalized.id, normalized);
		}
		const hiddenEntryIds = new Set([...deletedEntryIds, ...cloudDeletedEntryIds]);
		return sortModdedCivsEntries([...byId.values()]).filter((entry) => !hiddenEntryIds.has(entry.id));
	}

	function authorFilterKey(value) {
		return normalizeSearchText(value);
	}

	function entryAuthorKey(entry) {
		return catalogVersionAuthors(entry, entryAuthors(entry)).map(authorFilterKey);
	}

	function toggleFavorite(id) {
		favorites = favorites.includes(id) ? favorites.filter(item => item !== id) : [id, ...favorites];
		savePediaList("favorites", favorites);
	}

	$effect(() => {
		const id = selectedEntry?.id;
		if (!id || activeView !== "entry") return;
		const previous = untrack(() => recent);
		if (previous[0] === id) return;
		recent = [id, ...previous.filter(other => other !== id)].slice(0, 30);
		savePediaList("recent", recent);
	});

	function changeSearch(query) {
		searchQuery = query;
		history.replaceState({ ...history.state, pediaResume: null }, "", catalogHref(routePath, query, libraryView));
	}

	async function changeLibrary(view) {
		if (!(await confirmDiscardUnsavedChanges())) return;
		libraryView = libraryView === view ? "" : view;
		navigate?.(catalogHref(routePath, searchQuery, libraryView));
	}

	function readPediaLocation() {
		if (normalizeRoutePath(location.pathname) !== mountedPath) return;
		const params = catalogParams(location.search);
		searchQuery = params.query;
		libraryView = params.view;
		trail = history.state?.pediaTrail;
		readVersionHash();
	}

	onMount(() => {
		const media = matchMedia("(min-width: 1101px)");
		const resize = () => wideInfobox = media.matches;
		resize();
		media.addEventListener("change", resize);
		const resume = history.state?.pediaResume;
		if (resume) {
			tick().then(() => requestAnimationFrame(() => {
				if (pediaPage?.isConnected && location.pathname === routePath) restorePediaPage(pediaPage, resume);
			}));
		}
		return () => { clearTimeout(copyTimer); media.removeEventListener("change", resize); };
	});

	function pathForResult(row) {
		return entryPath(row.entry) + (row.label ? "#" + encodeURIComponent(row.label.replaceAll(" ", "_")) : "");
	}

	function openUnique(event, view, unique) {
		uniqueDialog.open({
			title: view.title, leader: view.leader, unique, href: entryPath(view),
			templateRefs: entryTemplateRefs(view, unique.templateRefs),
		}, event.currentTarget);
	}

	async function returnToResults() {
		if (!trail) return showCatalog();
		if (await confirmDiscardUnsavedChanges()) history.back();
	}

	function resultTrail(target) {
		let label = "catalog";
		if (activeView === "collection") label = selectedCollection.title;
		else if (activeView === "category") label = selectedCategory.title;
		else if (activeView === "uniques") label = uniquePages.get(routeState.path)?.title || "uniques";
		else if (activeView === "entry") label = selectedEntry.title;
		else if (normalizedQuery) label = "results";
		else if (libraryView) label = libraryView === "recent" ? "recently viewed" : "favorites";
		else if (authorFilterName) label = authorFilterName;
		return { label, paths: pediaResultPaths(target) };
	}
	function isValidHexColor(value) {
		return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value || "").trim());
	}

	function sanitizeHexColor(value) {
		const normalized = String(value || "")
			.trim()
			.replace(/^#?/, "#");
		return normalized.toUpperCase();
	}

	function normalizeCategoryValue(value) {
		return String(value || "")
			.replace(/\s+/g, " ")
			.trim();
	}

	function normalizeMultilineText(value) {
		return String(value || "").replace(/\r\n?/g, "\n");
	}

	function serializeValue(value) {
		return JSON.stringify(value);
	}

	function serializeAuthorProfileDraft(name, blurb, linksText, featuredEntriesText) {
		return serializeValue({
			name: String(name || "").trim(),
			blurb: normalizeMultilineText(blurb).trim(),
			links: normalizeMultilineText(linksText).trim(),
			featuredEntries: normalizeMultilineText(featuredEntriesText).trim(),
		});
	}

	function serializeCollectionDraft(collections) {
		return serializeValue((collections || []).map((collection) => String(collection?.id || "").trim()));
	}

	function serializeCategoryDraft(categories) {
		return serializeValue((categories || []).map((category) => normalizeCategoryValue(category)));
	}

	function multilineListText(items) {
		return (items || [])
			.map((item) => String(item || "").trim())
			.filter(Boolean)
			.join("\n");
	}

	function multilineListValues(value, normalize = (item) => String(item || "").trim()) {
		return normalizeMultilineText(value)
			.split("\n")
			.map((item) => normalize(item))
			.filter(Boolean);
	}

	function creditLinesText(credits) {
		return (credits || [])
			.map((credit) => {
				const name = String(credit?.name || "").trim();
				const role = String(credit?.role || "").trim();
				return name && role ? `${name} | ${role}` : name || role;
			})
			.filter(Boolean)
			.join("\n");
	}

	function parseCreditLines(value) {
		return normalizeMultilineText(value)
			.split("\n")
			.map((line) => {
				const parts = String(line || "")
					.split("|")
					.map((part) => String(part || "").trim());
				const name = parts[0] || "";
				const role = parts.slice(1).join(" | ").trim();
				return {
					name,
					role,
				};
			})
			.filter((credit) => credit.name || credit.role);
	}

	function blankEntryUniqueDraft() {
		return {
			slot: "",
			name: "",
			replaces: "",
			art: "",
			artUrl: "",
			artCredit: "",
			body: "",
			civilopedia: "",
			bulletsText: "",
			footnotesText: "",
		};
	}

	function blankEntryNameListDraft() {
		return {
			title: "",
			itemsText: "",
		};
	}

	function uniqueDraftFromEntry(unique) {
		return {
			slot: String(unique?.slot || "").trim(),
			name: String(unique?.name || "").trim(),
			replaces: String(unique?.replaces || "").trim(),
			art: String(unique?.art || "").trim(),
			artUrl: String(unique?.artUrl || "").trim(),
			artCredit: String(unique?.artCredit || "").trim(),
			body: normalizeMultilineText(unique?.body || "").trim(),
			civilopedia: normalizeMultilineText(unique?.civilopedia || "").trim(),
			bulletsText: multilineListText(unique?.bullets || []),
			footnotesText: multilineListText(unique?.footnotes || []),
		};
	}

	function nameListDraftFromEntry(list) {
		return {
			title: String(list?.title || "").trim(),
			itemsText: multilineListText(list?.items || []),
		};
	}

	function createEntryFormDraft(entry) {
		const normalized = normalizePediaEntry(entry);
		const supportKeys = [...new Set([...Object.keys(MOD_SUPPORT_LABELS), ...Object.keys(normalized.modSupport || {})])];
		return {
			title: normalized.title,
			leader: normalized.leader,
			summary: normalizeMultilineText(normalized.summary || "").trim(),
			authorsText: multilineListText(normalized.authors),
			wikiPageTitle: String(normalized.source?.wikiPageTitle || "").trim(),
			wikiUrl: String(normalized.source?.wikiUrl || "").trim(),
			workshopUrl: String(normalized.source?.workshopUrl || "").trim(),
			directDownload: String(normalized.source?.directDownload || "").trim(),
			version: String(normalized.source?.version || "").trim(),
			lastUpdated: String(normalized.source?.lastUpdated || "").trim(),
			modFolderName: String(normalized.source?.modFolderName || "").trim(),
			empireName: String(normalized.identity?.empireName || "").trim(),
			capital: String(normalized.identity?.capital || "").trim(),
			culture: String(normalized.identity?.culture || "").trim(),
			governmentText: multilineListText(normalized.identity?.government || []),
			bias: String(normalized.identity?.bias || "").trim(),
			adjectives: String(normalized.identity?.adjectives || "").trim(),
			mapLabelsLanguage: String(normalized.identity?.mapLabelsLanguage || "").trim(),
			religionText: multilineListText(normalized.identity?.religion || []),
			requiredContentText: multilineListText(normalized.identity?.requiredContent || []),
			iconImageUrl: String(normalized.presentation?.iconImageUrl || "").trim(),
			iconImage: String(normalized.presentation?.iconImage || "").trim(),
			mapImageUrl: String(normalized.presentation?.mapImageUrl || "").trim(),
			mapImage: String(normalized.presentation?.mapImage || "").trim(),
			mapImageCaption: String(normalized.presentation?.mapImageCaption || "").trim(),
			leaderSceneImageUrl: String(normalized.presentation?.leaderSceneImageUrl || "").trim(),
			leaderSceneImage: String(normalized.presentation?.leaderSceneImage || "").trim(),
			leaderSceneArtCredit: String(normalized.presentation?.leaderSceneArtCredit || "").trim(),
			backgroundColor: String(normalized.presentation?.colors?.background || "").trim(),
			iconColor: String(normalized.presentation?.colors?.icon || "").trim(),
			overviewCivilizationTitle: String(normalized.overview?.civilization?.title || "").trim(),
			overviewCivilizationBody: normalizeMultilineText(normalized.overview?.civilization?.body || "").trim(),
			overviewLeaderTitle: String(normalized.overview?.leader?.title || "").trim(),
			overviewLeaderBody: normalizeMultilineText(normalized.overview?.leader?.body || "").trim(),
			dawnBlessing: normalizeMultilineText(normalized.dawnOfMan?.blessing || "").trim(),
			dawnIntroduction: normalizeMultilineText(normalized.dawnOfMan?.introduction || "").trim(),
			dawnDefeat: normalizeMultilineText(normalized.dawnOfMan?.defeat || "").trim(),
			categoriesText: multilineListText(normalized.categories || []),
			creditsText: creditLinesText(normalized.credits || []),
			navTemplate: String(normalized.navTemplate || "").trim(),
			musicPeaceTitle: String(normalized.music?.peace?.title || "").trim(),
			musicPeaceCredit: String(normalized.music?.peace?.credit || "").trim(),
			musicPeaceUrl: String(normalized.music?.peace?.url || "").trim(),
			musicWarTitle: String(normalized.music?.war?.title || "").trim(),
			musicWarCredit: String(normalized.music?.war?.credit || "").trim(),
			musicWarUrl: String(normalized.music?.war?.url || "").trim(),
			uniques: (normalized.uniques || []).map((unique) => uniqueDraftFromEntry(unique)),
			nameLists: (normalized.nameLists || []).map((list) => nameListDraftFromEntry(list)),
			modSupport: Object.fromEntries(supportKeys.map((key) => [key, Boolean(normalized.modSupport?.[key])])),
		};
	}

	function serializeEntryFormDraft(form) {
		return serializeValue({
			...(form || {}),
			uniques: (form?.uniques || []).map((unique) => ({
				slot: String(unique?.slot || "").trim(),
				name: String(unique?.name || "").trim(),
				replaces: String(unique?.replaces || "").trim(),
				art: String(unique?.art || "").trim(),
				artUrl: String(unique?.artUrl || "").trim(),
				artCredit: String(unique?.artCredit || "").trim(),
				body: normalizeMultilineText(unique?.body || "").trim(),
				civilopedia: normalizeMultilineText(unique?.civilopedia || "").trim(),
				bulletsText: normalizeMultilineText(unique?.bulletsText || "").trim(),
				footnotesText: normalizeMultilineText(unique?.footnotesText || "").trim(),
			})),
			nameLists: (form?.nameLists || []).map((list) => ({
				title: String(list?.title || "").trim(),
				itemsText: normalizeMultilineText(list?.itemsText || "").trim(),
			})),
			modSupport: Object.fromEntries(
				Object.entries(form?.modSupport || {})
					.map(([key, value]) => [key, Boolean(value)])
					.sort(([left], [right]) => left.localeCompare(right)),
			),
		});
	}

	function updateEntryFormColor(field, value) {
		if (!entryFormDraft) {
			return;
		}
		const next = isValidHexColor(value) ? sanitizeHexColor(value) : String(value || "").trim();
		entryFormDraft[field] = next;
	}

	function addEntryFormNameList() {
		if (!entryFormDraft) {
			return;
		}
		entryFormDraft.nameLists = [...(entryFormDraft.nameLists || []), blankEntryNameListDraft()];
	}

	function removeEntryFormNameList(index) {
		if (!entryFormDraft) {
			return;
		}
		entryFormDraft.nameLists = (entryFormDraft.nameLists || []).filter((_, itemIndex) => itemIndex !== index);
	}

	function inlineIconFieldValue(fieldKey) {
		if (!entryFormDraft || !fieldKey) {
			return "";
		}
		if (fieldKey.startsWith("unique:")) {
			const [, indexText, fieldName] = fieldKey.split(":");
			const index = Number(indexText);
			return String(entryFormDraft.uniques?.[index]?.[fieldName] || "");
		}
		return String(entryFormDraft[fieldKey] || "");
	}

	function updateInlineIconFieldValue(fieldKey, nextValue) {
		if (!entryFormDraft || !fieldKey) {
			return;
		}
		if (fieldKey.startsWith("unique:")) {
			const [, indexText, fieldName] = fieldKey.split(":");
			const index = Number(indexText);
			entryFormDraft.uniques = (entryFormDraft.uniques || []).map((unique, uniqueIndex) =>
				uniqueIndex === index
					? {
							...unique,
							[fieldName]: nextValue,
						}
					: unique,
			);
			return;
		}
		entryFormDraft[fieldKey] = nextValue;
	}

	function closeInlineIconPopover() {
		inlineIconPopoverQuery = "";
		inlineIconPopoverStart = -1;
		inlineIconPopoverEnd = -1;
		inlineIconActiveIndex = 0;
	}

	function setInlineIconTarget(fieldKey, label, event) {
		activeInlineIconFieldKey = fieldKey;
		activeInlineIconFieldLabel = label;
		activeInlineIconTextarea = event?.currentTarget || null;
	}

	function inlineIconAutocompleteContext(value, selectionStart) {
		const source = String(value || "");
		const caret = Math.max(0, Number(selectionStart || 0));
		const beforeCaret = source.slice(0, caret);
		const match = beforeCaret.match(/(?:\{\{([^{}|\[\]\n]*)|\[(ICON_[A-Z0-9_]*))$/i);
		if (!match) return null;
		// When editing inside a complete token, replace its remaining name as well.
		const rest = source.slice(caret);
		const suffix = match[2] ? rest.match(/^[A-Z0-9_]*\]/i) : rest.match(/^[^{}|\[\]\n]*}}/);
		return { query: match[1] ?? match[2], start: match.index, end: caret + (suffix?.[0].length || 0) };
	}

	function syncInlineIconPopover(fieldKey, label, event) {
		setInlineIconTarget(fieldKey, label, event);
		const textarea = event?.currentTarget;
		if (!(textarea instanceof HTMLTextAreaElement)) {
			closeInlineIconPopover();
			return;
		}
		const context = inlineIconAutocompleteContext(textarea.value, textarea.selectionStart);
		if (!context) {
			closeInlineIconPopover();
			return;
		}
		const nextQuery = context.query;
		const shouldResetIndex = activeInlineIconFieldKey !== fieldKey || inlineIconPopoverQuery !== nextQuery || inlineIconPopoverStart !== context.start || inlineIconPopoverEnd !== context.end;
		inlineIconPopoverQuery = context.query;
		inlineIconPopoverStart = context.start;
		inlineIconPopoverEnd = context.end;
		if (shouldResetIndex) {
			inlineIconActiveIndex = 0;
		}
	}

	async function insertInlineIcon(icon) {
		if (!icon || !activeInlineIconFieldKey) return;
		const token = pediaIconMarkup(icon);
		const currentValue = inlineIconFieldValue(activeInlineIconFieldKey);
		const textarea = activeInlineIconTextarea;
		const start = inlineIconPopoverStart >= 0 ? inlineIconPopoverStart : textarea && typeof textarea.selectionStart === "number" ? textarea.selectionStart : currentValue.length;
		const end = inlineIconPopoverEnd >= 0 ? inlineIconPopoverEnd : textarea && typeof textarea.selectionEnd === "number" ? textarea.selectionEnd : currentValue.length;
		updateInlineIconFieldValue(activeInlineIconFieldKey, `${currentValue.slice(0, start)}${token}${currentValue.slice(end)}`);
		closeInlineIconPopover();
		await tick();
		if (textarea && typeof textarea.focus === "function") {
			const caret = start + token.length;
			textarea.focus();
			if (typeof textarea.setSelectionRange === "function") {
				textarea.setSelectionRange(caret, caret);
			}
		}
	}

	function handleInlineIconKeydown(fieldKey, label, event) {
		syncInlineIconPopover(fieldKey, label, event);
		if (inlineIconPopoverStart < 0 || !inlineIconOptions.length) {
			return;
		}
		if (event.key === "ArrowDown") {
			event.preventDefault();
			inlineIconActiveIndex = (inlineIconActiveIndex + 1) % inlineIconOptions.length;
			return;
		}
		if (event.key === "ArrowUp") {
			event.preventDefault();
			inlineIconActiveIndex = (inlineIconActiveIndex - 1 + inlineIconOptions.length) % inlineIconOptions.length;
			return;
		}
		if ((event.key === "Enter" || event.key === "Tab") && inlineIconPopoverStart >= 0) {
			event.preventDefault();
			insertInlineIcon(inlineIconOptions[inlineIconActiveIndex] || inlineIconOptions[0]);
			return;
		}
		if (event.key === "Escape") {
			closeInlineIconPopover();
		}
	}

	function entryFromFormDraft(form, fallbackEntry = null) {
		const base = normalizePediaEntry(fallbackEntry || {});
		return normalizePediaEntry({
			...base,
			title: String(form?.title || "").trim(),
			leader: String(form?.leader || "").trim(),
			summary: normalizeMultilineText(form?.summary || "").trim(),
			authors: multilineListValues(form?.authorsText),
			source: {
				...base.source,
				wikiPageTitle: String(form?.wikiPageTitle || "").trim(),
				wikiUrl: String(form?.wikiUrl || "").trim(),
				workshopUrl: String(form?.workshopUrl || "").trim(),
				directDownload: String(form?.directDownload || "").trim(),
				version: String(form?.version || "").trim(),
				lastUpdated: String(form?.lastUpdated || "").trim(),
				modFolderName: String(form?.modFolderName || "").trim(),
			},
			identity: {
				...base.identity,
				empireName: String(form?.empireName || "").trim(),
				capital: String(form?.capital || "").trim(),
				culture: String(form?.culture || "").trim(),
				government: multilineListValues(form?.governmentText),
				bias: String(form?.bias || "").trim(),
				adjectives: String(form?.adjectives || "").trim(),
				mapLabelsLanguage: String(form?.mapLabelsLanguage || "").trim(),
				religion: multilineListValues(form?.religionText),
				requiredContent: multilineListValues(form?.requiredContentText),
			},
			presentation: {
				...base.presentation,
				iconImage: String(form?.iconImage || "").trim(),
				iconImageUrl: String(form?.iconImageUrl || "").trim(),
				mapImage: String(form?.mapImage || "").trim(),
				mapImageUrl: String(form?.mapImageUrl || "").trim(),
				mapImageCaption: String(form?.mapImageCaption || "").trim(),
				leaderSceneImage: String(form?.leaderSceneImage || "").trim(),
				leaderSceneImageUrl: String(form?.leaderSceneImageUrl || "").trim(),
				leaderSceneArtCredit: String(form?.leaderSceneArtCredit || "").trim(),
				colors: {
					...base.presentation.colors,
					background: String(form?.backgroundColor || "").trim(),
					icon: String(form?.iconColor || "").trim(),
				},
			},
			overview: {
				civilization: {
					...base.overview.civilization,
					title: String(form?.overviewCivilizationTitle || "").trim(),
					body: normalizeMultilineText(form?.overviewCivilizationBody || "").trim(),
				},
				leader: {
					...base.overview.leader,
					title: String(form?.overviewLeaderTitle || "").trim(),
					body: normalizeMultilineText(form?.overviewLeaderBody || "").trim(),
				},
			},
			dawnOfMan: {
				...base.dawnOfMan,
				blessing: normalizeMultilineText(form?.dawnBlessing || "").trim(),
				introduction: normalizeMultilineText(form?.dawnIntroduction || "").trim(),
				defeat: normalizeMultilineText(form?.dawnDefeat || "").trim(),
			},
			uniques: (form?.uniques || [])
				.map((unique, index) => ({
					slot: String(unique?.slot || "").trim(),
					name: String(unique?.name || "").trim(),
					replaces: String(unique?.replaces || "").trim(),
					art: String(unique?.art || "").trim(),
					artUrl: String(unique?.artUrl || "").trim(),
					artCredit: String(unique?.artCredit || "").trim(),
					body: normalizeMultilineText(unique?.body || "").trim(),
					civilopedia: normalizeMultilineText(unique?.civilopedia || "").trim(),
					bullets: multilineListValues(unique?.bulletsText),
					footnotes: multilineListValues(unique?.footnotesText),
					templateRefs: base.uniques?.[index]?.templateRefs || [],
				}))
				.filter((unique) => unique.name || unique.slot || unique.body || unique.replaces || unique.artUrl || unique.art || unique.civilopedia || unique.bullets.length),
			nameLists: (form?.nameLists || [])
				.map((list) => ({
					title: String(list?.title || "").trim(),
					items: multilineListValues(list?.itemsText),
				}))
				.filter((list) => list.title || list.items.length),
			music: {
				peace: {
					...base.music.peace,
					title: String(form?.musicPeaceTitle || "").trim(),
					credit: String(form?.musicPeaceCredit || "").trim(),
					url: String(form?.musicPeaceUrl || "").trim(),
				},
				war: {
					...base.music.war,
					title: String(form?.musicWarTitle || "").trim(),
					credit: String(form?.musicWarCredit || "").trim(),
					url: String(form?.musicWarUrl || "").trim(),
				},
			},
			modSupport: Object.fromEntries(
				Object.entries(form?.modSupport || {})
					.map(([key, value]) => [key, Boolean(value)])
					.filter(([key, value]) => key || value),
			),
			credits: parseCreditLines(form?.creditsText),
			categories: multilineListValues(form?.categoriesText, normalizeCategoryValue),
			navTemplate: String(form?.navTemplate || "").trim(),
		});
	}

	function serializeCollectionMetadataDraftValue(source = {}) {
		return serializeValue({
			title: String(source.title || "").trim(),
			id: String(source.id || "").trim(),
			sourceTemplate: String(source.sourceTemplate || "").trim(),
			blurb: normalizeMultilineText(source.blurb).trim(),
			imageURL: String(source.imageURL || "").trim(),
			background: String(source.background || "").trim(),
			accent: String(source.accent || "").trim(),
			aliases: normalizeMultilineText(source.aliases).trim(),
			links: normalizeMultilineText(source.links).trim(),
		});
	}

	function isValidHttpUrl(value) {
		try {
			const url = new URL(String(value || "").trim());
			return url.protocol === "http:" || url.protocol === "https:";
		} catch {
			return false;
		}
	}

	function isValidCollectionId(value) {
		return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value || "").trim());
	}

	function collectionIdConflict(id, currentId = "") {
		const nextId = String(id || "").trim();
		const previousId = String(currentId || "").trim();
		return knownCollections.some((collection) => collection.id === nextId && collection.id !== previousId);
	}

	function validateCategoryName(value) {
		const normalized = normalizeCategoryValue(value);
		if (!normalized) {
			return "Category name is required.";
		}
		if (/[\r\n]/.test(String(value || ""))) {
			return "Category names must be a single line.";
		}
		if (!/[a-z0-9]/i.test(normalized)) {
			return "Category names must contain at least one letter or number.";
		}
		if (normalized.length > 80) {
			return "Category names should be 80 characters or fewer.";
		}
		return "";
	}

	function validateAuthorProfileLinksInput(value) {
		const lines = normalizeMultilineText(value)
			.split("\n")
			.map((line) => String(line || "").trim())
			.filter(Boolean);
		for (const line of lines) {
			const parts = line.split("|").map((part) => String(part || "").trim());
			if (parts.length < 2 || !parts[0] || !parts.slice(1).join(" | ")) {
				return 'Author links must use "Label | https://example.com".';
			}
			const href = parts.slice(1).join(" | ").trim();
			if (!isValidHttpUrl(href)) {
				return `Invalid author link URL: ${href}`;
			}
		}
		return "";
	}

	function validateCollectionLinksInput(value) {
		const lines = normalizeMultilineText(value)
			.split("\n")
			.map((line) => String(line || "").trim())
			.filter(Boolean);
		for (const line of lines) {
			const parts = line.split("|").map((part) => String(part || "").trim());
			if (parts.length < 2 || !parts[0] || !parts.slice(1).join(" | ")) {
				return 'Collection links must use "Label | https://example.com".';
			}
			const href = parts.slice(1).join(" | ").trim();
			if (!isValidHttpUrl(href)) {
				return `Invalid collection link URL: ${href}`;
			}
		}
		return "";
	}

	function formatSavedAtTime(value) {
		try {
			return new Intl.DateTimeFormat(undefined, {
				hour: "numeric",
				minute: "2-digit",
			}).format(new Date(value));
		} catch {
			return "";
		}
	}

	function relativeSavedAt(value) {
		const diff = Math.max(0, statusClock - value);
		if (diff < 45_000) {
			return "Saved just now";
		}
		const minutes = Math.round(diff / 60_000);
		if (minutes < 60) {
			return `Saved ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
		}
		const hours = Math.round(minutes / 60);
		if (hours < 24) {
			return `Saved ${hours} hour${hours === 1 ? "" : "s"} ago`;
		}
		const days = Math.round(hours / 24);
		return `Saved ${days} day${days === 1 ? "" : "s"} ago`;
	}

	function statusTimestampText(value) {
		if (!value) {
			return "";
		}
		const time = formatSavedAtTime(value);
		return time ? `${relativeSavedAt(value)} at ${time}.` : `${relativeSavedAt(value)}.`;
	}

	function addEntryFormUnique() {
		if (!entryFormDraft) {
			return;
		}
		entryFormDraft.uniques = [...(entryFormDraft.uniques || []), blankEntryUniqueDraft()];
	}

	function removeEntryFormUnique(index) {
		if (!entryFormDraft) {
			return;
		}
		entryFormDraft.uniques = (entryFormDraft.uniques || []).filter((_, candidateIndex) => candidateIndex !== index);
	}

	function parseEntryEditorFormDraft() {
		const base = parseEntryEditorDraft();
		const active = viewPediaVersion(base, editingVersion);
		if (serializeEntryFormDraft(entryFormDraft) === serializeEntryFormDraft(createEntryFormDraft(active))) return base;
		return applyVersionFormEdits(base, editingVersion, entryFromFormDraft(entryFormDraft, active));
	}

	function resolveEntryEditorDraft() {
		return entryEditorMode === "form" ? parseEntryEditorFormDraft() : parseEntryEditorDraft();
	}

	function syncEntryEditorDrafts(nextEntry, options = {}) {
		const normalized = normalizePediaEntry(nextEntry);
		const nextJson = `${JSON.stringify(normalized, null, 2)}\n`;
		entryEditorDraft = nextJson;
		entryFormDraft = createEntryFormDraft(viewPediaVersion(normalized, editingVersion));
		if (options.saved) {
			entryEditorBaseline = nextJson;
			entryFormBaseline = serializeEntryFormDraft(entryFormDraft);
		}
	}

	function setEntryEditorMode(nextMode) {
		if (!entryEditorOpen || nextMode === entryEditorMode) {
			return;
		}
		try {
			const current = resolveEntryEditorDraft();
			if (entryEditorMode === "form") entryEditorDraft = `${JSON.stringify(current, null, 2)}\n`;
			if (nextMode === "form") {
				entryFormDraft = createEntryFormDraft(viewPediaVersion(current, editingVersion));
				entryFormBaseline = serializeEntryFormDraft(createEntryFormDraft(viewPediaVersion(JSON.parse(entryEditorBaseline), editingVersion)));
			}
			resetFandomReview();
			entryEditorMode = nextMode;
			entryStatus = "";
		} catch (error) {
			entryStatus = error?.message || `Unable to switch to ${nextMode === "form" ? "form" : "JSON"} mode.`;
			entrySavedAt = 0;
		}
	}

	function timestampValue(value) {
		const timestamp = Date.parse(String(value || "").trim());
		return Number.isFinite(timestamp) ? timestamp : 0;
	}

	function entryCreatedTimestamp(entry) {
		return timestampValue(entry?.meta?.createdAt);
	}

	function entryUpdatedTimestamp(entry) {
		return timestampValue(entry?.meta?.updatedAt);
	}

	function formatCatalogTimestamp(value) {
		if (!value) {
			return "";
		}
		return new Intl.DateTimeFormat(undefined, {
			month: "short",
			day: "numeric",
			year: "numeric",
		}).format(new Date(value));
	}

	function buildRecentEntries(entries, getTimestamp, limit = 4) {
		return [...(entries || [])]
			.filter((entry) => getTimestamp(entry))
			.sort((left, right) => getTimestamp(right) - getTimestamp(left))
			.slice(0, limit);
	}

	function applyEntrySaveTimestamps(entry, previousEntry = null) {
		const timestamp = new Date().toISOString();
		const isLocalEditorHost = typeof window !== "undefined" && ["localhost", "127.0.0.1", "::1"].includes(String(window.location.hostname || "").toLowerCase());
		const editorName = String(authUser?.username || (isLocalEditorHost ? "Coiot" : "")).trim();
		return normalizePediaEntry({
			...entry,
			meta: {
				...(entry?.meta || {}),
				createdAt: String(entry?.meta?.createdAt || previousEntry?.meta?.createdAt || timestamp).trim(),
				updatedAt: timestamp,
				createdByName: String(entry?.meta?.createdByName || previousEntry?.meta?.createdByName || editorName).trim(),
				updatedByName: editorName || String(previousEntry?.meta?.updatedByName || "").trim(),
			},
		});
	}

	function isEntryEditorDirty() {
		if (!entryEditorOpen) {
			return false;
		}
		if (entryEditorMode === "form") {
			if (serializeEntryFormDraft(entryFormDraft) !== entryFormBaseline) return true;
			if (entryEditorDraft === entryEditorBaseline) return false;
			return JSON.stringify(parseEntryEditorFormDraft()) !== JSON.stringify(JSON.parse(entryEditorBaseline));
		}
		return normalizeMultilineText(entryEditorDraft).trim() !== normalizeMultilineText(entryEditorBaseline).trim();
	}

	function isAuthorProfileDirty() {
		return (
			Boolean(authorProfileEditorOriginalName || authorProfileEditorName) &&
			serializeAuthorProfileDraft(authorProfileEditorName, authorProfileBlurb, authorProfileLinks, authorProfileFeaturedEntries) !== authorProfileBaseline
		);
	}

	function isCollectionMembershipDirty() {
		return collectionEditorOpen && serializeCollectionDraft(collectionEditorDraft) !== collectionEditorBaseline;
	}

	function isCollectionMetadataDirty() {
		return (
			collectionMetadataEditorOpen &&
			serializeCollectionMetadataDraftValue({
				title: collectionMetadataTitle,
				id: collectionMetadataId,
				sourceTemplate: collectionMetadataSourceTemplate,
				blurb: collectionMetadataBlurb,
				imageURL: collectionMetadataImageURL,
				background: collectionMetadataBackground,
				accent: collectionMetadataAccent,
				aliases: collectionMetadataAliases,
				links: collectionMetadataLinks,
			}) !== collectionMetadataBaseline
		);
	}

	function isCollectionCreatorDirty() {
		return (
			collectionCreatorOpen &&
			Boolean(
				String(newCollectionTitle || "").trim() ||
				String(newCollectionId || "").trim() ||
				String(newCollectionSourceTemplate || "").trim() ||
				String(newCollectionBackground || "").trim() ||
				String(newCollectionAccent || "").trim() ||
				String(newCollectionAliases || "").trim(),
			)
		);
	}

	function isCategoryEditorDirty() {
		return categoryEditorOpen && serializeCategoryDraft(categoryEditorDraft) !== categoryEditorBaseline;
	}

	function dirtyEditorLabels() {
		const labels = [];
		if (isEntryEditorDirty()) {
			labels.push("entry draft");
		}
		if (isAuthorProfileDirty()) {
			labels.push("author profile");
		}
		if (isCollectionMembershipDirty()) {
			labels.push("collection memberships");
		}
		if (isCollectionMetadataDirty()) {
			labels.push("collection metadata");
		}
		if (isCollectionCreatorDirty()) {
			labels.push("new collection");
		}
		if (isCategoryEditorDirty()) {
			labels.push("categories");
		}
		return labels;
	}

	function confirmDiscardUnsavedChanges() {
		if (typeof window === "undefined") {
			return true;
		}
		const labels = dirtyEditorLabels();
		if (!labels.length) {
			return true;
		}
		return confirmation.ask("Discard changes?", `You have unsaved changes in ${labels.join(", ")}.`, "Discard Changes", "Keep Editing");
	}

	function colorInputValue(value, fallback = "#000000") {
		return isValidHexColor(value) ? String(value).toUpperCase() : fallback;
	}

	function hexToRgb(value) {
		const hex = colorInputValue(value).slice(1);
		const expanded =
			hex.length === 3
				? hex
						.split("")
						.map((part) => `${part}${part}`)
						.join("")
				: hex;
		return {
			r: Number.parseInt(expanded.slice(0, 2), 16),
			g: Number.parseInt(expanded.slice(2, 4), 16),
			b: Number.parseInt(expanded.slice(4, 6), 16),
		};
	}

	function rgbToHsl({ r, g, b }) {
		const red = r / 255;
		const green = g / 255;
		const blue = b / 255;
		const max = Math.max(red, green, blue);
		const min = Math.min(red, green, blue);
		const delta = max - min;
		let hue = 0;
		if (delta) {
			if (max === red) {
				hue = ((green - blue) / delta) % 6;
			} else if (max === green) {
				hue = (blue - red) / delta + 2;
			} else {
				hue = (red - green) / delta + 4;
			}
		}
		const lightness = (max + min) / 2;
		const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
		return {
			h: Math.round((hue * 60 + 360) % 360 || 0),
			s: Math.round(saturation * 100),
			l: Math.round(lightness * 100),
		};
	}

	function colorDisplay(value, fallback) {
		const hex = colorInputValue(value, fallback).toUpperCase();
		const rgb = hexToRgb(hex);
		const hsl = rgbToHsl(rgb);
		return {
			hex,
			rgb: `${rgb.r}, ${rgb.g}, ${rgb.b}`,
			hsl: `${hsl.h}deg ${hsl.s}% ${hsl.l}%`,
		};
	}

	function updateNewCollectionColor(field, value) {
		const next = sanitizeHexColor(value);
		if (field === "accent") {
			newCollectionAccent = next;
			return;
		}
		newCollectionBackground = next;
	}

	function updateCollectionMetadataColor(field, value) {
		const next = sanitizeHexColor(value);
		if (field === "accent") {
			collectionMetadataAccent = next;
			return;
		}
		collectionMetadataBackground = next;
	}

	function cssUrlValue(url) {
		const value = String(url || "").trim();
		if (!value) {
			return "";
		}
		return `url("${value.replaceAll('"', '\\"')}")`;
	}

	function catalogRowStyle(entry, backdropImageUrl = "") {
		const background = entry?.presentation?.colors?.background;
		const accent = entry?.presentation?.colors?.icon;
		const vars = [];
		if (isValidHexColor(background)) {
			vars.push(`--catalog-surface:${background}`);
		}
		if (isValidHexColor(accent)) {
			vars.push(`--catalog-accent:${accent}`);
		}
		if (String(backdropImageUrl || "").trim()) {
			vars.push(`--catalog-backdrop-image:${cssUrlValue(backdropImageUrl)}`);
		}
		return vars.join(";");
	}

	function infoboxStyle(entry) {
		const background = entry?.presentation?.colors?.background;
		const accent = entry?.presentation?.colors?.icon;
		const vars = [];
		if (isValidHexColor(background)) {
			vars.push(`--infobox-surface:${background}`);
		}
		if (isValidHexColor(accent)) {
			vars.push(`--infobox-accent:${accent}`);
		}
		return vars.join(";");
	}

	function creditCardStyle(name) {
		return personHighlightStyle(name);
	}

	function creditedAuthor(name) {
		const slug = slugifyPediaValue(name);
		return authorLookup.get(slug) || (slug === "orange" ? authorLookup.get("orangechrisy") : undefined);
	}

	function entryCollections(entry) {
		return inferCollectionsForEntry(entry);
	}

	function entryCategories(entry) {
		return inferBrowsableCategoriesForEntry(entry);
	}

	function collectionCardStyle(collection) {
		const accent = collection?.colors?.accent;
		const background = collection?.colors?.background;
		const vars = [];
		if (isValidHexColor(accent)) {
			vars.push(`--collection-accent:${accent}`);
		}
		if (isValidHexColor(background)) {
			vars.push(`--collection-background:${background}`);
		}
		return vars.join(";");
	}

	function collectionHeroStyle(collection) {
		const vars = [collectionCardStyle(collection)];
		const imageUrl = String(collection?.imageURL || "").trim();
		if (imageUrl) {
			vars.push(`--collection-hero-image:${cssUrlValue(imageUrl)}`);
		}
		return vars.filter(Boolean).join(";");
	}

	function serializeCollectionLinks(collection) {
		return (Array.isArray(collection?.links) ? collection.links : [])
			.map((link) => {
				const label = String(link?.label || "").trim();
				const href = String(link?.href || "").trim();
				return label && href ? `${label} | ${href}` : "";
			})
			.filter(Boolean)
			.join("\n");
	}

	function hydrateCollectionMetadataDraft(collection) {
		collectionMetadataTitle = String(collection?.title || "").trim();
		collectionMetadataId = String(collection?.id || "").trim();
		collectionMetadataSourceTemplate = String(collection?.sourceTemplate || "").trim();
		collectionMetadataBlurb = String(collection?.blurb || "").trim();
		collectionMetadataImageURL = String(collection?.imageURL || "").trim();
		collectionMetadataBackground = String(collection?.colors?.background || "").trim();
		collectionMetadataAccent = String(collection?.colors?.accent || "").trim();
		collectionMetadataAliases = [...new Set([String(collection?.title || "").trim(), ...(collection?.aliases || []).map((alias) => String(alias || "").trim())].filter(Boolean))].join("\n");
		collectionMetadataLinks = serializeCollectionLinks(collection);
	}

	function entryCollectionPillStyle(collection) {
		return collectionCardStyle(collection);
	}

	function visibleEntryCollections(entry, hiddenCollectionId = "") {
		const hiddenId = String(hiddenCollectionId || "").trim();
		return entryCollections(entry).filter((collection) => String(collection?.id || "").trim() !== hiddenId);
	}

	function collectionLinkStyle(collection) {
		return collectionCardStyle(collection);
	}

	function collectionEntryCount(collection) {
		const collectionId = String(collection?.id || "").trim();
		if (!collectionId) {
			return 0;
		}
		return allCollections.find((candidate) => candidate.id === collectionId)?.entries?.length || 0;
	}

	function catalogNotes(entry) {
		return sanitizePediaProse(entry?.summary) || entryDisplaySummary(entry);
	}

	function unresolvedTemplateRefs(refs) {
		return (refs || []).filter((ref) => !ref?.imageUrl);
	}

	function entryTemplateRefs(entry, scopedRefs = []) {
		const byKey = new Map();
		for (const ref of [...(scopedRefs || []), ...(entry?.templateRefs || [])]) {
			const template = String(ref?.template || "").trim();
			const label = String(ref?.label || "").trim();
			const href = String(ref?.href || "").trim();
			const key = pediaLookupKey(label || template || href);
			if (!key || byKey.has(key)) {
				continue;
			}
			byKey.set(key, ref);
		}
		return [...byKey.values()];
	}

	function authorEntriesForName(authorName) {
		return allEntries.filter((candidate) => catalogVersionAuthors(candidate, entryAuthors(candidate)).includes(authorName)).sort(comparePediaEntriesByTitle);
	}

	function proseNeedsDisclosure(value) {
		const text = sanitizePediaProse(value);
		return text.length > 420 || text.split("\n").filter(Boolean).length > 3;
	}

	function proseParagraphs(value) {
		const text = sanitizePediaProse(value).replace(/[\u2028\u2029]/g, "\n");
		return text
			.split(/\n+\s*/)
			.map((paragraph) => cleanParagraph(paragraph))
			.filter(Boolean);
	}

	function cleanParagraph(value) {
		return String(value || "")
			.replace(/[\u2028\u2029]/g, "\n")
			.trim();
	}

	function entryPath(entry) {
		return `${PEDIA_BASE_PATH}/civilizations/${slugifyPediaValue(entry?.slug || entry?.title)}`;
	}

	function authorEntryPath(entry, author) {
		const group = entry.versionSet;
		const defaultVersion = viewPediaVersion(entry, selectReaderVersion(group, ""));
		const href = entryPath(entry);
		if (!group || entryAuthors(defaultVersion).includes(author)) return href;
		const label = entryAuthors(entry).includes(author) ? group.baseLabel : group.alternatives.find(choice => choice.overrides.authors?.includes(author))?.label;
		return label ? `${href}#${encodeURIComponent(label.replaceAll(" ", "_"))}` : href;
	}

	function collectionPath(collection) {
		return `${PEDIA_BASE_PATH}/collection/${slugifyPediaValue(collection?.id || collection?.title)}`;
	}

	function categoryPath(category) {
		return `${PEDIA_BASE_PATH}/category/${slugifyPediaValue(category?.id || category?.title)}`;
	}

	function authorPath(name) {
		return `${PEDIA_BASE_PATH}/author/${slugifyPediaValue(name)}`;
	}

	function authorHeadingId(name) {
		return `author-group-${slugifyPediaValue(name)}`;
	}

	function authorAccordionId(name) {
		return `author-civs-${slugifyPediaValue(name)}`;
	}

	async function handleRouteAnchorClick(event, href, options = {}) {
		if (!navigate || !href) {
			return;
		}
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		const target = event.currentTarget;
		if (target instanceof HTMLAnchorElement && (target.target === "_blank" || target.hasAttribute("download"))) {
			return;
		}
		event.preventDefault();
		if (!options.bypassDirtyCheck && !(await confirmDiscardUnsavedChanges())) return;
		if (!options.replace) {
			rememberPediaPage(pediaPage, target);
			if (activeView === "catalog" && !href.startsWith(PEDIA_BASE_PATH + "/civilizations/")) {
				options = { ...options, state: { pediaCatalogOrigin: true } };
			}
			if (href.startsWith(PEDIA_BASE_PATH + "/civilizations/")) {
				options = { ...options, state: { pediaTrail: resultTrail(target) } };
			}
		}
		navigate(href, options);
	}

	function scrollToAuthorGroup(name) {
		if (typeof document === "undefined") {
			return;
		}
		const accordion = document.getElementById(authorAccordionId(name));
		if (accordion instanceof HTMLDetailsElement) {
			accordion.open = true;
		}
		document.getElementById(authorHeadingId(name))?.scrollIntoView({
			behavior: "smooth",
			block: "start",
		});
	}

	function authorProfileKey(value) {
		return pediaLookupKey(value);
	}

	function normalizeAuthorProfileRecord(profile) {
		const name = String(profile?.name || "").trim();
		return {
			id: String(profile?.id || "").trim() || slugifyPediaValue(name),
			name,
			blurb: String(profile?.blurb || "").trim(),
			links: Array.isArray(profile?.links)
				? profile.links
						.map((link) => ({
							label: String(link?.label || "").trim(),
							href: String(link?.href || "").trim(),
						}))
						.filter((link) => link.label && link.href)
				: [],
			featuredEntries: [...new Set((Array.isArray(profile?.featuredEntries) ? profile.featuredEntries : []).map((entry) => String(entry || "").trim()).filter(Boolean))],
		};
	}

	function authorProfileLinksText(links = []) {
		return (Array.isArray(links) ? links : [])
			.map((link) => `${String(link?.label || "").trim()} | ${String(link?.href || "").trim()}`)
			.filter(Boolean)
			.join("\n");
	}

	function authorProfileFeaturedEntriesText(featuredEntries = []) {
		return (Array.isArray(featuredEntries) ? featuredEntries : [])
			.map((entry) => String(entry || "").trim())
			.filter(Boolean)
			.join("\n");
	}

	function parseAuthorProfileLinks(value) {
		return String(value || "")
			.split("\n")
			.map((line) => String(line || "").trim())
			.filter(Boolean)
			.map((line) => {
				const parts = line.split(/\s+\|\s+/);
				if (parts.length >= 2) {
					return {
						label: String(parts.shift() || "").trim(),
						href: parts.join(" | ").trim(),
					};
				}
				const urlMatch = line.match(/https?:\/\/\S+/i);
				if (!urlMatch) {
					return { label: "", href: "" };
				}
				const href = urlMatch[0].trim();
				const label = line.slice(0, urlMatch.index).trim();
				return { label, href };
			})
			.filter((link) => link.label && link.href);
	}

	function parseAuthorProfileFeaturedEntries(value) {
		return multilineListValues(value);
	}

	function authorProfileEntryLookupKeys(entry) {
		const keys = new Set();
		for (const value of [entry?.id, entry?.slug, entry?.title]) {
			const key = pediaLookupKey(value);
			if (key) {
				keys.add(key);
			}
		}
		return [...keys];
	}

	function resolveAuthorFeaturedEntries(entries, featuredEntries = []) {
		const byKey = new Map();
		for (const entry of Array.isArray(entries) ? entries : []) {
			for (const key of authorProfileEntryLookupKeys(entry)) {
				if (!byKey.has(key)) {
					byKey.set(key, entry);
				}
			}
		}
		const seen = new Set();
		const resolved = [];
		for (const rawValue of Array.isArray(featuredEntries) ? featuredEntries : []) {
			const key = pediaLookupKey(rawValue);
			const match = key ? byKey.get(key) : null;
			if (!match || seen.has(match.id)) {
				continue;
			}
			seen.add(match.id);
			resolved.push(match);
		}
		return resolved;
	}

	function isEditingAuthorProfile(authorName) {
		return authorProfileKey(authorProfileEditorName) === authorProfileKey(authorName);
	}

	function canEditAuthorProfile(authorName) {
		if (!canEdit) {
			return false;
		}
		if (isLocalProjectEditor) {
			return true;
		}
		return Boolean(authUsernameKey && authUsernameKey === authorProfileKey(authorName));
	}

	function startEditingAuthorProfile(authorName) {
		if (!canEditAuthorProfile(authorName)) {
			return;
		}
		const profile = normalizeAuthorProfileRecord(authorProfileLookup.get(authorProfileKey(authorName)) || { name: authorName });
		authorProfileEditorOriginalName = profile.name || authorName;
		authorProfileEditorName = profile.name || authorName;
		authorProfileBlurb = profile.blurb;
		authorProfileLinks = authorProfileLinksText(profile.links);
		authorProfileFeaturedEntries = authorProfileFeaturedEntriesText(profile.featuredEntries);
		authorProfileStatus = "";
		authorProfileSavedAt = 0;
		authorProfileBaseline = serializeAuthorProfileDraft(
			profile.name || authorName,
			profile.blurb,
			authorProfileLinksText(profile.links),
			authorProfileFeaturedEntriesText(profile.featuredEntries),
		);
	}

	function stopEditingAuthorProfile() {
		authorProfileEditorOriginalName = "";
		authorProfileEditorName = "";
		authorProfileBlurb = "";
		authorProfileLinks = "";
		authorProfileFeaturedEntries = "";
		authorProfileStatus = "";
		authorProfileSavedAt = 0;
		authorProfileBaseline = "";
	}

	async function saveAuthorProfileToLocalProject(profile, options = {}) {
		const response = await fetch("/__local-api/modded-civs-pedia/authors/save", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				profile,
				previousName: options.previousName || "",
			}),
		});

		const payload = await response.json().catch(() => ({}));
		if (!response.ok || !payload?.ok) {
			throw new Error(payload?.message || "Unable to save author profile.");
		}

		return normalizeAuthorProfileRecord(payload.profile);
	}

	async function saveAuthorProfileDraft() {
		if (!canEditAuthorProfile(authorProfileEditorOriginalName || authorProfileEditorName)) {
			authorProfileStatus = "Your username must match this author name to edit the profile.";
			authorProfileSavedAt = 0;
			return;
		}
		const profile = normalizeAuthorProfileRecord({
			name: authorProfileEditorOriginalName || authorProfileEditorName,
			blurb: authorProfileBlurb,
			links: parseAuthorProfileLinks(authorProfileLinks),
			featuredEntries: parseAuthorProfileFeaturedEntries(authorProfileFeaturedEntries),
		});
		if (!profile.name) {
			authorProfileStatus = "Author name is required.";
			authorProfileSavedAt = 0;
			return;
		}
		const linksError = validateAuthorProfileLinksInput(authorProfileLinks);
		if (linksError) {
			authorProfileStatus = linksError;
			authorProfileSavedAt = 0;
			return;
		}

		try {
			authorProfileStatus = "Saving author profile...";
			authorProfileSavedAt = 0;
			const previousName = authorProfileEditorOriginalName || authorProfileEditorName;
			const previousProfile = authorProfileLookup.get(authorProfileKey(previousName)) || null;
			const savedProfile = pediaCloudWriteReady
				? await savePediaAuthorProfileToCloud(authAccessToken, profile, {
						previousId: previousProfile?.id || slugifyPediaValue(previousName),
					})
				: await saveAuthorProfileToLocalProject(profile, { previousName });
			if (pediaCloudWriteReady) {
				cloudAuthorProfiles = [...cloudAuthorProfiles.filter((item) => item?.id !== savedProfile.id && item?.id !== previousProfile?.id), savedProfile].sort((left, right) =>
					String(left?.name || "").localeCompare(String(right?.name || "")),
				);
			} else {
				customAuthorProfiles = [
					...customAuthorProfiles.filter((item) => authorProfileKey(item?.name) !== authorProfileKey(savedProfile.name) && authorProfileKey(item?.name) !== authorProfileKey(previousName)),
					savedProfile,
				];
			}
			authorProfileEditorOriginalName = savedProfile.name;
			authorProfileEditorName = savedProfile.name;
			authorProfileBlurb = savedProfile.blurb;
			authorProfileLinks = authorProfileLinksText(savedProfile.links);
			authorProfileFeaturedEntries = authorProfileFeaturedEntriesText(savedProfile.featuredEntries);
			authorProfileStatus = `${savedProfile.name} profile saved.`;
			authorProfileSavedAt = Date.now();
			authorProfileBaseline = serializeAuthorProfileDraft(
				savedProfile.name,
				savedProfile.blurb,
				authorProfileLinksText(savedProfile.links),
				authorProfileFeaturedEntriesText(savedProfile.featuredEntries),
			);
		} catch (error) {
			authorProfileStatus = error?.message || "Unable to save author profile.";
			authorProfileSavedAt = 0;
		}
	}

	function uniqueBy(items, getKey) {
		const byKey = new Map();
		for (const item of items || []) {
			const key = cleanParagraph(getKey(item));
			if (!key || byKey.has(key)) {
				continue;
			}
			byKey.set(key, item);
		}
		return [...byKey.values()];
	}

	function authorCollectionTarget(collection) {
		return allCollections.find((candidate) => candidate.id === collection?.id) || null;
	}

	function authorCategoryTarget(category) {
		return allCategories.find((candidate) => candidate.id === category?.id) || null;
	}

	function buildAuthorOverview(authorName, entries) {
		const profile = authorProfileLookup.get(authorProfileKey(authorName)) || {};
		const collections = uniqueBy(
			(entries || []).flatMap((entry) => entryCollections(entry)),
			(item) => item?.id || item?.title,
		)
			.sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")))
			.slice(0, 6);
		const categories = uniqueBy(
			(entries || []).flatMap((entry) => entryCategories(entry)),
			(item) => item?.id || item?.title,
		)
			.sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")))
			.slice(0, 8);
		const leaders = uniqueBy(
			(entries || []).map((entry) => ({ name: entry?.leader })),
			(item) => item?.name,
		).filter((item) => item?.name);
		const summary = String(profile?.blurb || "").trim();
		const featuredEntries = resolveAuthorFeaturedEntries(entries, profile?.featuredEntries);
		return {
			name: authorName,
			blurb: summary,
			links: Array.isArray(profile?.links) ? profile.links : [],
			featuredEntries,
			collections,
			categories,
			stats: [
				{ label: "Mods", value: String(entries.length) },
				{ label: "Collections", value: String(collections.length) },
				{ label: "Leaders", value: String(leaders.length) },
			],
		};
	}

	function parseRouteState(pathname) {
		const normalized = normalizeRoutePath(pathname);
		if (normalized === UNIQUE_INDEX || normalized.startsWith(UNIQUE_INDEX + "/")) return { kind: "uniques", path: normalized };
		if (normalized === PEDIA_BASE_PATH) {
			return { kind: "catalog", authorSlug: "" };
		}
		if (normalized === `${PEDIA_BASE_PATH}/converter`) {
			return { kind: "converter" };
		}
		if (normalized.startsWith(`${PEDIA_BASE_PATH}/author/`)) {
			return {
				kind: "catalog",
				authorSlug: normalized.slice(`${PEDIA_BASE_PATH}/author/`.length),
			};
		}
		if (normalized.startsWith(`${PEDIA_BASE_PATH}/collection/`)) {
			return {
				kind: "collection",
				collectionSlug: normalized.slice(`${PEDIA_BASE_PATH}/collection/`.length),
			};
		}
		if (normalized.startsWith(`${PEDIA_BASE_PATH}/category/`)) {
			return {
				kind: "category",
				categorySlug: normalized.slice(`${PEDIA_BASE_PATH}/category/`.length),
			};
		}
		if (normalized.startsWith(`${PEDIA_BASE_PATH}/civilizations/`)) {
			return {
				kind: "entry",
				entrySlug: normalized.slice(`${PEDIA_BASE_PATH}/civilizations/`.length),
			};
		}
		if (normalized.startsWith(`${PEDIA_BASE_PATH}/`)) {
			return {
				kind: "entry",
				entrySlug: normalized.slice(PEDIA_BASE_PATH.length + 1),
			};
		}
		return { kind: "catalog", authorSlug: "" };
	}

	const allEntries = $derived.by(() =>
		mergeEntries({
			builtinEntries: BUILTIN_MODDED_CIVS,
			cloudEntries,
			importedEntries,
		}),
	);
	const uniquePages = $derived(buildUniquePages(allEntries));
	const normalizedQuery = $derived(normalizeSearchText(searchQuery));
	const activeAuthorFilterKey = $derived(authorFilterKey(authorFilterName));
	const authorLookup = $derived.by(() => {
		const bySlug = new Map();
		for (const entry of allEntries) {
			for (const author of catalogVersionAuthors(entry, entryAuthors(entry))) {
				const slug = slugifyPediaValue(author);
				if (!bySlug.has(slug)) {
					bySlug.set(slug, author);
				}
			}
		}
		return bySlug;
	});
	const authorProfileLookup = $derived.by(() => {
		const byKey = new Map();
		for (const profile of [...(Array.isArray(PEDIA_AUTHOR_PROFILES) ? PEDIA_AUTHOR_PROFILES : []), ...(cloudAuthorProfiles || []), ...(customAuthorProfiles || [])]) {
			const name = String(profile?.name || "").trim();
			const key = authorProfileKey(name);
			if (!key) {
				continue;
			}
			byKey.set(key, normalizeAuthorProfileRecord(profile));
		}
		return byKey;
	});
	const searchIndex = $derived(new Map(allEntries.map(entry => [entry.id, indexPediaEntry(entry)])));
	const flatResults = $derived(Boolean(normalizedQuery || searchQuery.trim() || libraryView));
	const searchResults = $derived.by(() => {
		if (!flatResults || (searchQuery.trim() && !normalizedQuery)) return [];
		const ids = libraryView === "recent" ? recent : libraryView === "favorites" ? favorites : null;
		const byId = new Map(allEntries.map(entry => [entry.id, entry]));
		const pool = ids ? ids.map(id => byId.get(id)).filter(Boolean) : allEntries;
		return pool.filter(entry => !activeAuthorFilterKey || entryAuthorKey(entry).includes(activeAuthorFilterKey))
			.map(entry => findPediaMatch(searchIndex.get(entry.id), normalizedQuery, activeAuthorFilterKey)).filter(Boolean);
	});
	const filteredEntries = $derived(flatResults ? searchResults.map(row => row.entry)
		: allEntries.filter(entry => !activeAuthorFilterKey || entryAuthorKey(entry).includes(activeAuthorFilterKey)));
	const recentAddedEntries = $derived(buildRecentEntries(filteredEntries, entryCreatedTimestamp));
	const catalogGroups = $derived.by(() =>
		filteredEntries.reduce((groups, entry) => {
			const listedAuthors = catalogVersionAuthors(entry, entryAuthors(entry));
			const authors = activeAuthorFilterKey ? listedAuthors.filter((author) => authorFilterKey(author) === activeAuthorFilterKey) : listedAuthors;
			for (const author of authors) {
				if (!groups.has(author)) {
					groups.set(author, []);
				}
				groups.get(author).push(entry);
			}
			return groups;
		}, new Map()),
	);
	const groupedCatalogEntries = $derived.by(() =>
		[...catalogGroups.entries()]
			.sort(([left], [right]) => left.localeCompare(right))
			.map(([author, entries]) => ({
				author,
				entries: [...entries].sort(comparePediaEntriesByTitle),
			})),
	);
	const allCollections = $derived(groupPediaCollections(allEntries));
	const allCategories = $derived(groupPediaCategories(allEntries));
	const knownCollections = $derived.by(() => {
		const byId = new Map();
		for (const collection of [...PEDIA_COLLECTIONS, ...cloudCollections, ...customCollections, ...allCollections]) {
			const id = String(collection?.id || "").trim();
			const title = String(collection?.title || "").trim();
			if (!id || !title || byId.has(id)) {
				continue;
			}
			byId.set(id, {
				id,
				title,
				sourceTemplate: String(collection?.sourceTemplate || "").trim(),
				imageURL: String(collection?.imageURL || "").trim(),
				blurb: String(collection?.blurb || "").trim(),
				links: Array.isArray(collection?.links)
					? collection.links
							.map((link) => ({
								label: String(link?.label || "").trim(),
								href: String(link?.href || "").trim(),
							}))
							.filter((link) => link.label && link.href)
					: [],
				colors: {
					background: String(collection?.colors?.background || "").trim(),
					accent: String(collection?.colors?.accent || "").trim(),
				},
			});
		}
		return [...byId.values()].sort((left, right) => left.title.localeCompare(right.title));
	});
	const knownCollectionLookup = $derived.by(() => {
		const bySlug = new Map();
		for (const collection of knownCollections) {
			const slug = slugifyPediaValue(collection?.id || collection?.title);
			if (slug && !bySlug.has(slug)) {
				bySlug.set(slug, collection);
			}
		}
		return bySlug;
	});
	const collectionLookup = $derived.by(() => {
		const bySlug = new Map();
		for (const collection of allCollections) {
			const slug = slugifyPediaValue(collection?.id || collection?.title);
			if (slug && !bySlug.has(slug)) {
				bySlug.set(slug, collection);
			}
		}
		return bySlug;
	});
	const categoryLookup = $derived.by(() => {
		const bySlug = new Map();
		for (const category of allCategories) {
			const slug = slugifyPediaValue(category?.id || category?.title);
			if (slug && !bySlug.has(slug)) {
				bySlug.set(slug, category);
			}
		}
		return bySlug;
	});
	const selectedEntry = $derived(allEntries.find((entry) => entry.id === selectedEntryId) || null);
	const resultPaths = $derived(trail?.paths?.length ? trail.paths : allEntries.map(entryPath));
	const entryIndex = $derived(selectedEntry ? resultPaths.findIndex(path => normalizeRoutePath(path) === entryPath(selectedEntry)) : -1);
	let versionHash = $state("");
	let editingVersion = $state("");
	function readVersionHash() {
		try { versionHash = decodeURIComponent(window.location.hash.slice(1)).replaceAll("_", " "); }
		catch { versionHash = ""; }
	}
	$effect(() => { routePath; readVersionHash(); });
	const versionGroup = $derived(selectedEntry?.versionSet);
	const versionLabel = $derived(selectReaderVersion(versionGroup, versionHash));
	const visibleEntry = $derived(viewPediaVersion(editorPreview || selectedEntry, versionLabel));
	function chooseVersion(label) {
		if (entryEditorOpen && entryEditorMode === "form") {
			const current = parseEntryEditorFormDraft();
			editingVersion = label;
			syncEntryEditorDrafts(current);
			entryFormBaseline = serializeEntryFormDraft(createEntryFormDraft(viewPediaVersion(JSON.parse(entryEditorBaseline), label)));
		} else if (entryEditorOpen) {
			editingVersion = label;
		}
		const url = new URL(window.location.href);
		url.hash = encodeURIComponent(label.replaceAll(" ", "_"));
		window.history.replaceState(window.history.state, "", url);
		readVersionHash();
	}

	const fandomWikiExportText = $derived(entryEditorOpen && entryEditorMode === "fandom" ? renderWikiMarkupFromEntry(parseEntryEditorDraft()) : "");
	const convertedJsonText = $derived(convertedEntry ? JSON.stringify(convertedEntry, null, 2) : "");
	const convertedWikiText = $derived(convertedEntry ? renderWikiMarkupFromEntry(convertedEntry) : "");
	const routeState = parseRouteState(mountedPath);
	const selectedCollection = $derived.by(() => {
		if (routeState.kind !== "collection") {
			return null;
		}
		const grouped = collectionLookup.get(routeState.collectionSlug) ?? null;
		const known = knownCollectionLookup.get(routeState.collectionSlug) ?? null;
		if (!grouped && !known) {
			return null;
		}
		return {
			...(grouped || {}),
			...(known || {}),
			entries: grouped?.entries || [],
			links: known?.links || grouped?.links || [],
			aliases: known?.aliases || grouped?.aliases || [],
			colors: {
				background: known?.colors?.background || grouped?.colors?.background || "",
				accent: known?.colors?.accent || grouped?.colors?.accent || "",
			},
		};
	});
	const selectedCategory = $derived(routeState.kind === "category" ? (categoryLookup.get(routeState.categorySlug) ?? null) : null);
	const availableCollectionOptions = $derived.by(() => {
		const selectedIds = new Set((collectionEditorDraft || []).map((collection) => collection?.id).filter(Boolean));
		return knownCollections.filter((collection) => !selectedIds.has(collection.id));
	});

	$effect(() => {
		const signature = allEntries
			.map((entry) =>
				[entry.id, entry.presentation?.iconImageUrl, entry.presentation?.mapImageUrl, entry.presentation?.leaderSceneImageUrl, entry.meta?.updatedAt, entry.meta?.createdAt].join("~"),
			)
			.join("|");
		if (signature !== imageFailureResetSignature) {
			imageFailureResetSignature = signature;
			failedImageUrls = [];
		}
	});
	const knownCategoryOptions = $derived.by(() => {
		const byKey = new Map();
		for (const entry of allEntries) {
			for (const category of entry?.categories || []) {
				const title = normalizeCategoryValue(category);
				if (!title) {
					continue;
				}
				const key = pediaLookupKey(title);
				if (!byKey.has(key)) {
					byKey.set(key, title);
				}
			}
		}
		return [...byKey.values()].sort((left, right) => left.localeCompare(right));
	});
	const availableCategoryOptions = $derived.by(() => {
		const selectedKeys = new Set((categoryEditorDraft || []).map((category) => pediaLookupKey(category)).filter(Boolean));
		return knownCategoryOptions.filter((category) => !selectedKeys.has(pediaLookupKey(category)));
	});
	const newCollectionAccentDisplay = $derived(colorDisplay(newCollectionAccent, "#FAD587"));
	const newCollectionBackgroundDisplay = $derived(colorDisplay(newCollectionBackground, "#7E2222"));
	const collectionMetadataAccentDisplay = $derived(colorDisplay(collectionMetadataAccent, "#FAD587"));
	const collectionMetadataBackgroundDisplay = $derived(colorDisplay(collectionMetadataBackground, "#7E2222"));
	const pediaCloudWriteReady = $derived(Boolean(cloudPediaConfigured && authAccessToken && authUser?.email && canEdit));
	const canUploadConvertedEntry = $derived(Boolean(pediaCloudWriteReady || isLocalProjectEditor));
	const converterUploadBlockedReason = $derived.by(() => {
		if (canUploadConvertedEntry) {
			return "";
		}
		if (authUser?.email) {
			return "Upload is only available for accounts with pedia write access, or while working on localhost.";
		}
		return "Sign in with pedia upload access, or use localhost, to upload converted entries.";
	});
	const inlineIconOptions = $derived(inlineIconPopoverStart < 0 ? [] : searchPediaInlineIcons(inlineIconPopoverQuery));

	$effect(() => {
		authUsernameKey;
		authorProfileEditorOriginalName;
		if (authorProfileEditorOriginalName && !canEditAuthorProfile(authorProfileEditorOriginalName)) {
			stopEditingAuthorProfile();
		}
	});

	$effect(() => {
		if (typeof window === "undefined") {
			return;
		}
		const intervalId = window.setInterval(() => {
			statusClock = Date.now();
		}, 30_000);
		return () => window.clearInterval(intervalId);
	});

	$effect(() => {
		if (typeof window === "undefined") {
			return;
		}
		const handleBeforeUnload = (event) => {
			if (!dirtyEditorLabels().length) {
				return;
			}
			event.preventDefault();
			event.returnValue = "";
		};
		window.addEventListener("beforeunload", handleBeforeUnload);
		return () => window.removeEventListener("beforeunload", handleBeforeUnload);
	});

	$effect(() => {
		if (allEntries.length && !allEntries.some((entry) => entry.id === selectedEntryId)) {
			selectedEntryId = "";
		}
	});

	$effect(() => {
		const nextEntryId = selectedEntry?.id || "";
		if (entryEditorEntryId && entryEditorEntryId !== nextEntryId) {
			stopEditingEntry();
		}
		if (nextEntryId === collectionEditorEntryId) {
			if (nextEntryId !== categoryEditorEntryId) {
				categoryEditorEntryId = nextEntryId;
				categoryEditorOpen = false;
				categoryEditorDraft = (selectedEntry?.categories || []).map((category) => normalizeCategoryValue(category)).filter(Boolean);
				categoryEditorInput = "";
				categoryEditorStatus = "";
			}
			return;
		}
		collectionEditorEntryId = nextEntryId;
		collectionEditorOpen = false;
		collectionCreatorOpen = false;
		collectionEditorDraft = selectedEntry?.collections ? [...selectedEntry.collections] : [];
		collectionEditorBaseline = serializeCollectionDraft(selectedEntry?.collections || []);
		collectionEditorSelection = "";
		collectionEditorStatus = "";
		collectionEditorSavedAt = 0;
		newCollectionTitle = "";
		newCollectionId = "";
		newCollectionSourceTemplate = "";
		newCollectionBackground = "";
		newCollectionAccent = "";
		newCollectionAliases = "";
		categoryEditorEntryId = nextEntryId;
		categoryEditorOpen = false;
		categoryEditorDraft = (selectedEntry?.categories || []).map((category) => normalizeCategoryValue(category)).filter(Boolean);
		categoryEditorBaseline = serializeCategoryDraft((selectedEntry?.categories || []).map((category) => normalizeCategoryValue(category)).filter(Boolean));
		categoryEditorInput = "";
		categoryEditorStatus = "";
		categoryEditorSavedAt = 0;
	});

	$effect(() => {
		if (routeState.kind !== "collection" || !selectedCollection) {
			collectionMetadataEditorOpen = false;
			collectionMetadataStatus = "";
			collectionMetadataSavedAt = 0;
			collectionMetadataBaseline = "";
			return;
		}
		hydrateCollectionMetadataDraft(selectedCollection);
		collectionMetadataBaseline = serializeCollectionMetadataDraftValue({
			title: selectedCollection.title,
			id: selectedCollection.id,
			sourceTemplate: selectedCollection.sourceTemplate,
			blurb: selectedCollection.blurb,
			imageURL: selectedCollection.imageURL,
			background: selectedCollection.colors?.background,
			accent: selectedCollection.colors?.accent,
			aliases: (selectedCollection.aliases || []).join("\n"),
			links: serializeCollectionLinks(selectedCollection.links),
		});
	});

	$effect(() => {
		if (!cloudPediaConfigured) {
			pediaCloudLoadKey = "";
			return;
		}

		const nextLoadKey = `${authAccessToken || "anon"}:${Boolean(authUser?.email)}`;
		if (pediaCloudLoadKey === nextLoadKey) {
			return;
		}

		pediaCloudLoadKey = nextLoadKey;
		void loadCloudPediaState({ silent: true });
	});

	$effect(() => {
		if (routeState.kind === "collection" && selectedCollection) {
			activeView = "collection";
			selectedEntryId = "";
			authorFilterName = "";
			return;
		}

		if (routeState.kind === "category" && selectedCategory) {
			activeView = "category";
			selectedEntryId = "";
			authorFilterName = "";
			return;
		}

		if (routeState.kind === "converter" || routeState.kind === "uniques") {
			activeView = routeState.kind;
			selectedEntryId = "";
			authorFilterName = "";
			return;
		}

		if (routeState.kind === "entry") {
			const routeEntry = allEntries.find((entry) => slugifyPediaValue(entry?.slug || entry?.title) === routeState.entrySlug);
			if (routeEntry) {
				selectedEntryId = routeEntry.id;
				activeView = "entry";
				authorFilterName = "";
				return;
			}
		}

		activeView = "catalog";
		selectedEntryId = "";
		authorFilterName = routeState.authorSlug ? (authorLookup.get(routeState.authorSlug) ?? "") : "";
	});

	async function openEntry(entry, options = {}) {
		if (!entry) {
			return;
		}
		if (!options.bypassDirtyCheck && !(await confirmDiscardUnsavedChanges())) {
			return;
		}
		selectedEntryId = entry.id;
		activeView = "entry";
		navigate?.(entryPath(entry), { replace: Boolean(options.replace) });
		if (typeof window !== "undefined") {
			window.scrollTo({ top: 0, behavior: "smooth" });
		}
	}

	function selectEntry(entryId, options = {}) {
		const entry = allEntries.find((candidate) => candidate.id === entryId);
		if (!entry) {
			return;
		}
		openEntry(entry, options);
	}

	function setConvertedEntry(nextEntry, sourceLabel) {
		convertedEntry = nextEntry ? normalizePediaEntry(nextEntry) : null;
		convertedEntrySource = sourceLabel || "";
		importedTitle = convertedEntry?.title || "";
		importedLeader = convertedEntry?.leader || "";
		goToConversionStep(nextEntry ? "review" : "import");
	}

	function goToConversionStep(step) {
		converterStep = step;
		if (step === "import") converterStatus = "";
		tick().then(() => {
			converterHeading?.focus({ preventScroll: true });
			converterHeading?.scrollIntoView({ block: "nearest" });
		});
	}

	function correctIdentity(key, value) {
		convertedEntry[key] = value;
		if (convertedEntrySource === "Wiki markup" || !importedTitle || !importedLeader) {
			const { title, leader } = convertedEntry;
			const identity = normalizePediaEntry({ title, leader });
			convertedEntry.id = identity.id;
			convertedEntry.slug = identity.slug;
		}
		if (value.trim()) {
			const resolved = key === "title" ? "Could not resolve the civilization title" : "Could not resolve the leader name";
			convertedEntry.issues = convertedEntry.issues.filter(note => !note.startsWith(resolved));
		}
	}

	function slugForEntry(entry) {
		return slugifyPediaValue(entry?.slug || entry?.title);
	}

	async function loadCloudPediaState({ silent = false } = {}) {
		if (!cloudPediaConfigured) {
			return;
		}

		try {
			const [entryResult, collections, authorProfiles] = await Promise.all([
				loadPediaEntriesFromCloud(authAccessToken),
				loadPediaCollectionsFromCloud(authAccessToken),
				loadPediaAuthorProfilesFromCloud(authAccessToken),
			]);
			cloudEntries = sortModdedCivsEntries(entryResult.entries || []);
			cloudDeletedEntryIds = [...new Set(entryResult.deletedEntryIds || [])];
			cloudCollections = [...(collections || [])].sort((left, right) => String(left?.title || "").localeCompare(String(right?.title || "")));
			cloudAuthorProfiles = [...(authorProfiles || [])].sort((left, right) => String(left?.name || "").localeCompare(String(right?.name || "")));
			if (!silent && entryStatus) {
				entryStatus = "Cloud pedia content refreshed.";
			}
		} catch (error) {
			if (!silent) {
				entryStatus = error?.message || "Unable to load pedia data from Supabase.";
			}
		}
	}

	async function saveEntryToLocalProject(entry, wikiMarkup) {
		const response = await fetch("/__local-api/modded-civs-pedia/save", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				slug: slugForEntry(entry),
				entry,
				wikiMarkup,
			}),
		});

		const payload = await response.json().catch(() => ({}));
		if (!response.ok || !payload?.ok) {
			throw new Error(payload?.message || "Unable to save pedia files.");
		}

		return payload;
	}

	async function saveEntryToProject(entry, wikiMarkup, successMessage) {
		const nextEntry = normalizePediaEntry(entry);
		const previousEntry = allEntries.find((candidate) => candidate.id === nextEntry.id) || null;
		const timestampedEntry = applyEntrySaveTimestamps(nextEntry, previousEntry);

		if (pediaCloudWriteReady) {
			const savedEntry = await savePediaEntryToCloud(authAccessToken, timestampedEntry, wikiMarkup);
			cloudEntries = sortModdedCivsEntries([...cloudEntries.filter((candidate) => candidate.id !== timestampedEntry.id && candidate.id !== savedEntry.id), savedEntry]);
			cloudDeletedEntryIds = cloudDeletedEntryIds.filter((id) => id !== savedEntry.id);
			importedEntries = sortModdedCivsEntries([...importedEntries.filter((candidate) => candidate.id !== timestampedEntry.id && candidate.id !== savedEntry.id), savedEntry]);
			deletedEntryIds = deletedEntryIds.filter((id) => id !== savedEntry.id);
			if (successMessage) {
				entryStatus = successMessage;
			}
			return { ok: true, entry: savedEntry };
		}

		const payload = await saveEntryToLocalProject(timestampedEntry, wikiMarkup);
		importedEntries = sortModdedCivsEntries([...importedEntries.filter((candidate) => candidate.id !== timestampedEntry.id), timestampedEntry]);
		deletedEntryIds = deletedEntryIds.filter((id) => id !== timestampedEntry.id);
		if (successMessage) {
			entryStatus = successMessage;
		}
		return payload;
	}

	function startEditingEntry(entry, mode = "form") {
		if (!entry) return;
		if (entryEditorOpen && entryEditorEntryId === entry.id) {
			setEntryEditorMode(mode);
			return;
		}
		entryEditorEntryId = entry.id;
		editingVersion = versionLabel;
		entryEditorOpen = true;
		entryEditorMode = mode;
		entryEditorSection = "core";
		entryStatus = "";
		entrySavedAt = 0;
		syncEntryEditorDrafts(entry, { saved: true });
	}

	function stopEditingEntry() {
		editorPreview = null;
		resetFandomReview();
		fandomWikiImportInput = "";
		entryEditorEntryId = "";
		entryEditorOpen = false;
		entryEditorMode = "form";
		entryEditorSection = "core";
		entryEditorDraft = "";
		entryStatus = "";
		entrySavedAt = 0;
		entryEditorBaseline = "";
		entryFormDraft = null;
		entryFormBaseline = "";
	}

	function parseEntryEditorDraft() {
		return normalizePediaEntry(JSON.parse(entryEditorDraft || "{}"));
	}

	const editorDirty = $derived(isEntryEditorDirty());
	const editorErrors = $derived.by(() => {
		if (!entryEditorOpen) return [];
		if (entryEditorMode === "form") return pediaFieldErrors(entryFormDraft);
		try {
			return pediaEntryErrors(parseEntryEditorDraft());
		} catch (error) {
			return [{ message: "Check the entry JSON. " + error.message }];
		}
	});

	async function closeEntryEditor() {
		if (!editorDirty || await confirmation.ask("Discard entry edits?", "Your changes to this entry will be lost.", "Discard Changes", "Keep Editing")) stopEditingEntry();
	}

	async function focusError(error) {
		if (entryEditorMode !== "form") {
			editorPanel.querySelector("textarea")?.focus();
			return;
		}
		entryEditorSection = error.section;
		await tick();
		const field = editorPanel.querySelector('[data-field="' + error.field + '"]');
		field?.focus({ preventScroll: true });
		field?.scrollIntoView({ block: "center" });
	}

	function previewEditedEntry() {
		try {
			editorPreview = editorPreview ? null : resolveEntryEditorDraft();
			entryStatus = "";
			tick().then(() => {
				const top = editorPreview ? pediaPage.querySelector(".pedia-wiki-header") : editorPanel;
				top?.scrollIntoView({ block: "start" });
			});
		} catch (error) {
			entryStatus = error?.message || "Check the entry before previewing.";
		}
	}

	async function saveEditedEntryToProject() {
		if (editorSaving || editorErrors.length || !canEdit) return;
		try {
			const nextEntry = resolveEntryEditorDraft();
			const [issue] = pediaEntryErrors(nextEntry);
			if (issue) {
				entryStatus = [issue.label, issue.message].filter(Boolean).join(" · ");
				return;
			}
			const duplicate = matchingPediaEntry(nextEntry, allEntries.filter(entry => entry.id !== selectedEntry.id));
			if (duplicate) {
				entryStatus = "This conflicts with " + duplicate.title + " · " + duplicate.leader + ". Check the identifier, name and leader.";
				return;
			}
			editorSaving = true;
			entryStatus = "Saving edited entry…";
			entrySavedAt = 0;
			await saveEntryToProject(nextEntry, renderWikiMarkupFromEntry(nextEntry), nextEntry.title + " saved.");
			editorPreview = null;
			entryEditorEntryId = nextEntry.id;
			if (entryPath(nextEntry) !== routePath) openEntry(nextEntry, { replace: true, bypassDirtyCheck: true });
			syncEntryEditorDrafts(nextEntry, { saved: true });
			entrySavedAt = Date.now();
		} catch (error) {
			entryStatus = error?.message || "Unable to save entry.";
			entrySavedAt = 0;
		} finally {
			editorSaving = false;
		}
	}

	function previewCollectionMemberships(nextCollections) {
		if (!selectedEntry) {
			return;
		}
		const nextEntry = normalizePediaEntry({
			...selectedEntry,
			collections: nextCollections,
		});
		importedEntries = sortModdedCivsEntries([...importedEntries.filter((entry) => entry.id !== nextEntry.id), nextEntry]);
		collectionEditorDraft = [...nextEntry.collections];
		collectionEditorStatus = `Previewing collection memberships for ${nextEntry.title}. Save to persist.`;
	}

	function addCollectionToDraft() {
		const nextId = String(collectionEditorSelection || "").trim();
		if (!nextId) {
			return;
		}
		const nextCollection = knownCollections.find((collection) => collection.id === nextId);
		if (!nextCollection) {
			return;
		}
		previewCollectionMemberships([...collectionEditorDraft, nextCollection]);
		collectionEditorSelection = "";
	}

	function removeCollectionFromDraft(collectionId) {
		const nextCollections = collectionEditorDraft.filter((collection) => collection?.id !== collectionId);
		previewCollectionMemberships(nextCollections);
	}

	async function saveCollectionMemberships() {
		if (!selectedEntry) {
			return;
		}
		try {
			const nextEntry = normalizePediaEntry({
				...selectedEntry,
				collections: collectionEditorDraft,
			});
			collectionEditorStatus = "Saving collection memberships...";
			collectionEditorSavedAt = 0;
			await saveEntryToProject(nextEntry, renderWikiMarkupFromEntry(nextEntry), "");
			collectionEditorStatus = `${nextEntry.title} collection memberships saved.`;
			collectionEditorBaseline = serializeCollectionDraft(collectionEditorDraft);
			collectionEditorSavedAt = Date.now();
		} catch (error) {
			collectionEditorStatus = error?.message || "Unable to save collection memberships.";
			collectionEditorSavedAt = 0;
		}
	}

	function toggleCollectionEditor() {
		collectionEditorOpen = !collectionEditorOpen;
		if (collectionEditorOpen) {
			collectionEditorBaseline = serializeCollectionDraft(collectionEditorDraft);
			collectionEditorSavedAt = 0;
		}
		if (!collectionEditorOpen) {
			collectionCreatorOpen = false;
			collectionEditorSelection = "";
			collectionEditorStatus = "";
			collectionEditorSavedAt = 0;
			collectionEditorBaseline = "";
		}
	}

	function previewCategoryAssignments(nextCategories) {
		if (!selectedEntry) {
			return;
		}
		const nextEntry = normalizePediaEntry({
			...selectedEntry,
			categories: nextCategories,
		});
		importedEntries = sortModdedCivsEntries([...importedEntries.filter((entry) => entry.id !== nextEntry.id), nextEntry]);
		categoryEditorDraft = [...nextEntry.categories];
		categoryEditorStatus = `Previewing category assignments for ${nextEntry.title}. Save to persist.`;
	}

	function addCategoryToDraft() {
		const nextCategory = normalizeCategoryValue(categoryEditorInput);
		const validationError = validateCategoryName(categoryEditorInput);
		if (validationError) {
			categoryEditorStatus = validationError;
			return;
		}
		if (categoryEditorDraft.some((category) => pediaLookupKey(category) === pediaLookupKey(nextCategory))) {
			categoryEditorStatus = `${nextCategory} is already attached to this entry.`;
			categoryEditorInput = "";
			return;
		}
		previewCategoryAssignments([...categoryEditorDraft, nextCategory]);
		categoryEditorInput = "";
	}

	function removeCategoryFromDraft(categoryTitle) {
		const nextCategories = categoryEditorDraft.filter((category) => pediaLookupKey(category) !== pediaLookupKey(categoryTitle));
		previewCategoryAssignments(nextCategories);
	}

	async function saveCategoryAssignments() {
		if (!selectedEntry) {
			return;
		}
		try {
			const nextEntry = normalizePediaEntry({
				...selectedEntry,
				categories: categoryEditorDraft,
			});
			categoryEditorStatus = "Saving categories...";
			categoryEditorSavedAt = 0;
			await saveEntryToProject(nextEntry, renderWikiMarkupFromEntry(nextEntry), "");
			categoryEditorStatus = `${nextEntry.title} categories saved.`;
			categoryEditorBaseline = serializeCategoryDraft(categoryEditorDraft);
			categoryEditorSavedAt = Date.now();
		} catch (error) {
			categoryEditorStatus = error?.message || "Unable to save categories.";
			categoryEditorSavedAt = 0;
		}
	}

	function toggleCategoryEditor() {
		categoryEditorOpen = !categoryEditorOpen;
		if (categoryEditorOpen) {
			categoryEditorBaseline = serializeCategoryDraft(categoryEditorDraft);
			categoryEditorSavedAt = 0;
		}
		if (!categoryEditorOpen) {
			categoryEditorInput = "";
			categoryEditorStatus = "";
			categoryEditorSavedAt = 0;
			categoryEditorBaseline = "";
		}
	}

	function toggleCollectionCreator() {
		collectionCreatorOpen = !collectionCreatorOpen;
		if (!collectionCreatorOpen) {
			newCollectionTitle = "";
			newCollectionId = "";
			newCollectionSourceTemplate = "";
			newCollectionBackground = "";
			newCollectionAccent = "";
			newCollectionAliases = "";
		}
	}

	function toggleCollectionMetadataEditor() {
		collectionMetadataEditorOpen = !collectionMetadataEditorOpen;
		if (collectionMetadataEditorOpen && selectedCollection) {
			collectionMetadataSavedAt = 0;
			collectionMetadataBaseline = serializeCollectionMetadataDraftValue({
				title: collectionMetadataTitle,
				id: collectionMetadataId,
				sourceTemplate: collectionMetadataSourceTemplate,
				blurb: collectionMetadataBlurb,
				imageURL: collectionMetadataImageURL,
				background: collectionMetadataBackground,
				accent: collectionMetadataAccent,
				aliases: collectionMetadataAliases,
				links: collectionMetadataLinks,
			});
		}
		if (!collectionMetadataEditorOpen) {
			collectionMetadataStatus = "";
			collectionMetadataSavedAt = 0;
			collectionMetadataBaseline = "";
			if (selectedCollection) {
				hydrateCollectionMetadataDraft(selectedCollection);
			}
		}
	}

	async function saveCollectionToLocalProject(collection, options = {}) {
		const response = await fetch("/__local-api/modded-civs-pedia/collections/save", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				collection,
				updateExisting: Boolean(options.updateExisting),
				previousId: String(options.previousId || "").trim(),
			}),
		});
		const payload = await response.json().catch(() => ({}));
		if (!response.ok || !payload?.ok) {
			throw new Error(payload?.message || "Unable to save collection.");
		}
		return payload;
	}

	async function deleteCollectionFromLocalProject(collectionId) {
		const response = await fetch("/__local-api/modded-civs-pedia/collections/delete", {
			method: "DELETE",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				id: collectionId,
			}),
		});
		const payload = await response.json().catch(() => ({}));
		if (!response.ok || !payload?.ok) {
			throw new Error(payload?.message || "Unable to delete collection.");
		}
		return payload;
	}

	async function saveCollectionMetadata() {
		const title = String(collectionMetadataTitle || "").trim();
		const rawId = String(collectionMetadataId || title).trim();
		const id = slugifyPediaValue(rawId);
		const background = String(collectionMetadataBackground || "").trim();
		const accent = String(collectionMetadataAccent || "").trim();
		const aliases = [
			title,
			...String(collectionMetadataAliases || "")
				.split(/\n|,/)
				.map((item) => String(item || "").trim())
				.filter(Boolean),
		].filter((value, index, array) => array.indexOf(value) === index);
		const collectionLinksError = validateCollectionLinksInput(collectionMetadataLinks);
		const links = String(collectionMetadataLinks || "")
			.split("\n")
			.map((line) => String(line || "").trim())
			.filter(Boolean)
			.map((line) => {
				const parts = line.split("|").map((part) => String(part || "").trim());
				return {
					label: parts[0],
					href: parts.slice(1).join(" | ").trim(),
				};
			})
			.filter((link) => link.label && link.href);

		if (!selectedCollection) {
			collectionMetadataStatus = "No collection is selected.";
			return;
		}
		if (!title) {
			collectionMetadataStatus = "Collection title is required.";
			return;
		}
		if (!id) {
			collectionMetadataStatus = "Collection id is required.";
			return;
		}
		if (!isValidCollectionId(id)) {
			collectionMetadataStatus = "Collection ids must use lowercase letters, numbers, and hyphens only.";
			return;
		}
		if (collectionIdConflict(id, selectedCollection.id)) {
			collectionMetadataStatus = `${id} is already used by another collection.`;
			return;
		}
		if (!isValidHexColor(background) || !isValidHexColor(accent)) {
			collectionMetadataStatus = "Collection background and accent colors must be valid hex values.";
			return;
		}
		if (collectionLinksError) {
			collectionMetadataStatus = collectionLinksError;
			return;
		}

		const collection = {
			id,
			title,
			sourceTemplate: String(collectionMetadataSourceTemplate || "").trim(),
			blurb: String(collectionMetadataBlurb || "").trim(),
			imageURL: String(collectionMetadataImageURL || "").trim(),
			links,
			aliases,
			colors: {
				background,
				accent,
			},
		};

		try {
			collectionMetadataStatus = "Saving collection...";
			collectionMetadataSavedAt = 0;
			const savedCollection = pediaCloudWriteReady
				? await savePediaCollectionToCloud(authAccessToken, collection, { previousId: selectedCollection.id })
				: (await saveCollectionToLocalProject(collection, { updateExisting: true, previousId: selectedCollection.id })) && collection;
			customCollections = [...customCollections.filter((item) => item?.id !== selectedCollection.id && item?.id !== collection.id), savedCollection];
			if (pediaCloudWriteReady) {
				cloudCollections = [...cloudCollections.filter((item) => item?.id !== selectedCollection.id && item?.id !== savedCollection.id), savedCollection].sort((left, right) =>
					String(left?.title || "").localeCompare(String(right?.title || "")),
				);
			}
			collectionMetadataStatus = `${savedCollection.title} saved.`;
			collectionMetadataSavedAt = Date.now();
			collectionMetadataBaseline = serializeCollectionMetadataDraftValue({
				title: savedCollection.title,
				id: savedCollection.id,
				sourceTemplate: savedCollection.sourceTemplate,
				blurb: savedCollection.blurb,
				imageURL: savedCollection.imageURL,
				background: savedCollection.colors?.background,
				accent: savedCollection.colors?.accent,
				aliases: (savedCollection.aliases || []).join("\n"),
				links: serializeCollectionLinks(savedCollection.links),
			});
			if (collection.id !== selectedCollection.id) {
				navigate?.(collectionPath(savedCollection), { replace: true });
			}
		} catch (error) {
			collectionMetadataStatus = error?.message || "Unable to save collection.";
			collectionMetadataSavedAt = 0;
		}
	}

	async function deleteSelectedCollection() {
		if (!selectedCollection) {
			return;
		}

		const affectedEntries = [...selectedCollection.entries];
		const memberCountLabel = affectedEntries.length === 1 ? "1 entry" : `${affectedEntries.length} entries`;
		if (typeof window !== "undefined" && !(await confirmation.ask("Delete collection?", `This will remove ${selectedCollection.title} from ${memberCountLabel}.`, "Delete Collection"))) {
			return;
		}

		collectionMetadataStatus = "Removing collection from entries...";

		try {
			for (const entry of affectedEntries) {
				const nextCollections = entryCollections(entry).filter((collection) => collection?.id !== selectedCollection.id);
				const nextEntry = normalizePediaEntry({
					...entry,
					collections: nextCollections,
				});
				await saveEntryToProject(nextEntry, renderWikiMarkupFromEntry(nextEntry), "");
			}

			if (pediaCloudWriteReady) {
				await deletePediaCollectionFromCloud(authAccessToken, selectedCollection.id);
				cloudCollections = cloudCollections.filter((collection) => collection?.id !== selectedCollection.id);
			} else {
				await deleteCollectionFromLocalProject(selectedCollection.id);
			}

			customCollections = customCollections.filter((collection) => collection?.id !== selectedCollection.id);
			collectionMetadataEditorOpen = false;
			collectionMetadataStatus = `${selectedCollection.title} deleted.`;
			showCatalog();
		} catch (error) {
			collectionMetadataStatus = error?.message || "Unable to delete collection.";
		}
	}

	async function createCollectionDefinition() {
		const title = String(newCollectionTitle || "").trim();
		const rawId = String(newCollectionId || title).trim();
		const id = slugifyPediaValue(rawId);
		const background = String(newCollectionBackground || "").trim();
		const accent = String(newCollectionAccent || "").trim();
		const aliases = [
			title,
			...String(newCollectionAliases || "")
				.split(/\n|,/)
				.map((item) => String(item || "").trim())
				.filter(Boolean),
		].filter((value, index, array) => array.indexOf(value) === index);

		if (!title) {
			collectionEditorStatus = "Collection title is required.";
			return;
		}
		if (!id) {
			collectionEditorStatus = "Collection id is required.";
			return;
		}
		if (!isValidCollectionId(id)) {
			collectionEditorStatus = "Collection ids must use lowercase letters, numbers, and hyphens only.";
			return;
		}
		if (collectionIdConflict(id)) {
			collectionEditorStatus = `${id} is already used by another collection.`;
			return;
		}
		if (!isValidHexColor(background) || !isValidHexColor(accent)) {
			collectionEditorStatus = "Collection background and accent colors must be valid hex values.";
			return;
		}

		const collection = {
			id,
			title,
			sourceTemplate: String(newCollectionSourceTemplate || "").trim(),
			aliases,
			colors: {
				background,
				accent,
			},
		};

		try {
			collectionEditorStatus = "Saving new collection...";
			collectionEditorSavedAt = 0;
			const savedCollection = pediaCloudWriteReady ? await savePediaCollectionToCloud(authAccessToken, collection) : (await saveCollectionToLocalProject(collection)) && collection;
			customCollections = [...customCollections.filter((item) => item?.id !== savedCollection.id), savedCollection];
			if (pediaCloudWriteReady) {
				cloudCollections = [...cloudCollections.filter((item) => item?.id !== savedCollection.id), savedCollection].sort((left, right) =>
					String(left?.title || "").localeCompare(String(right?.title || "")),
				);
			}
			previewCollectionMemberships([...collectionEditorDraft, savedCollection]);
			collectionEditorStatus = `${savedCollection.title} created and added to this entry draft. Save memberships to persist it on this civ.`;
			collectionCreatorOpen = false;
			newCollectionTitle = "";
			newCollectionId = "";
			newCollectionSourceTemplate = "";
			newCollectionBackground = "";
			newCollectionAccent = "";
			newCollectionAliases = "";
			collectionEditorSavedAt = Date.now();
		} catch (error) {
			collectionEditorStatus = error?.message || "Unable to save collection.";
			collectionEditorSavedAt = 0;
		}
	}

	async function deleteSelectedEntry() {
		if (!selectedEntry) {
			return;
		}
		if (typeof window !== "undefined" && !(await confirmation.ask("Delete entry?", "This will remove " + selectedEntry.title + " from the " + (pediaCloudWriteReady ? "shared catalog" : "local project") + ".", "Delete Entry"))) {
			return;
		}

		entryStatus = "Deleting entry...";

		try {
			if (pediaCloudWriteReady) {
				const payload = await markPediaEntryDeletedInCloud(authAccessToken, selectedEntry);
				cloudDeletedEntryIds = [...new Set([...cloudDeletedEntryIds, payload.id])];
				cloudEntries = cloudEntries.filter((entry) => entry.id !== payload.id);
			} else {
				const response = await fetch("/__local-api/modded-civs-pedia/delete", {
					method: "DELETE",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						slug: slugForEntry(selectedEntry),
					}),
				});

				const payload = await response.json().catch(() => ({}));
				if (!response.ok || !payload?.ok) {
					throw new Error(payload?.message || "Unable to delete pedia files.");
				}
			}

			deletedEntryIds = [...new Set([...deletedEntryIds, selectedEntry.id])];
			importedEntries = importedEntries.filter((entry) => entry.id !== selectedEntry.id);
			stopEditingEntry();
			showCatalog();
			entryStatus = pediaCloudWriteReady ? `${selectedEntry.title} deleted from shared pedia data.` : `${selectedEntry.title} deleted from project data.`;
		} catch (error) {
			entryStatus = error?.message || "Unable to delete entry.";
		}
	}

	async function readWikiMarkup(markup) {
		const nextEntry = await createPediaEntryFromWikiMarkup(markup);
		setConvertedEntry(nextEntry, "Wiki markup");
		converterStatus = nextEntry.title ? `Converted ${nextEntry.title} from Fandom markup.` : "Wiki conversion finished with warnings.";
	}

	async function convertWikiMarkup() {
		if (converterBusy || !wikiMarkupInput.trim()) return;
		converterBusy = true;
		converterStatus = "Converting fandom markup...";
		try {
			await readWikiMarkup(wikiMarkupInput);
		} catch (error) {
			setConvertedEntry(null, "");
			converterStatus = error?.message || "Unable to convert Fandom markup.";
		} finally {
			converterBusy = false;
		}
	}

	function resetFandomReview() {
		fandomWikiRequest += 1;
		fandomWikiImportBusy = false;
		clearReimportPreview();
	}

	async function copyFandomMarkup() {
		const request = fandomWikiRequest;
		try {
			await navigator.clipboard.writeText(fandomWikiExportText);
			if (request === fandomWikiRequest) fandomWikiImportStatus = "Draft markup copied.";
		} catch {
			if (request === fandomWikiRequest) fandomWikiImportStatus = "Select the wiki output and copy it, or download the file.";
		}
	}

	async function loadFandomMarkup(event) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		input.value = "";
		resetFandomReview();
		const request = fandomWikiRequest;
		fandomWikiImportBusy = true;
		try {
			const markup = await file.text();
			if (request !== fandomWikiRequest) return;
			fandomWikiImportInput = markup;
			fandomWikiImportBusy = false;
			await previewFandomReimport();
		} catch (error) {
			if (request === fandomWikiRequest) {
				fandomWikiImportBusy = false;
				fandomWikiImportStatus = error?.message || "Unable to read the wiki file.";
			}
		}
	}

	function downloadFandomWikiExport() {
		if (!selectedEntry || !fandomWikiExportText) {
			return;
		}
		downloadTextFile(`${slugifyPediaValue(selectedEntry.slug || selectedEntry.title)}.wiki.txt`, fandomWikiExportText, "text/plain");
	}

	function clearReimportPreview() {
		fandomWikiReview = null;
		fandomWikiImportStatus = "";
	}

	async function previewFandomReimport() {
		if (!canEdit || !selectedEntry || fandomWikiImportBusy) return;
		clearReimportPreview();
		const markup = fandomWikiImportInput.trim();
		if (!markup || !/\{\{|==[^=]|\[\[Category:/i.test(markup)) {
			fandomWikiImportStatus = "Paste Fandom wiki markup to preview changes.";
			return;
		}

		const request = ++fandomWikiRequest;
		fandomWikiImportBusy = true;
		fandomWikiImportStatus = "Parsing Fandom markup...";
		try {
			const current = resolveEntryEditorDraft();
			const options = { wikiUrl: current.source.wikiUrl, title: current.title, leader: current.leader };
			const [incoming, exported] = await Promise.all([markup, fandomWikiExportText].map(async source =>
				normalizePediaEntry(await createPediaEntryFromWikiMarkup(source, options))
			));
			if (request !== fandomWikiRequest) return;
			const changes = buildReimportChanges(current, incoming, exported);
			fandomWikiReview = changes.length ? { baseline: JSON.stringify(current), changes } : null;
			fandomWikiImportStatus = changes.length ? "" : "No importable changes found.";
			if (incoming.issues.length) fandomWikiImportStatus += " " + incoming.issues.join(" ");
		} catch (error) {
			if (request === fandomWikiRequest) fandomWikiImportStatus = error?.message || "Unable to preview Fandom markup.";
		} finally {
			if (request === fandomWikiRequest) fandomWikiImportBusy = false;
		}
	}

	function applyFandomReimport(changes) {
		if (!canEdit || !fandomWikiReview || !changes.length || fandomWikiImportBusy) return;
		const current = resolveEntryEditorDraft();
		if (JSON.stringify(current) !== fandomWikiReview.baseline) {
			clearReimportPreview();
			fandomWikiImportStatus = "Your draft changed. Preview the markup again.";
			return;
		}
		syncEntryEditorDrafts(applyReimportChanges(current, changes));
		clearReimportPreview();
		entrySavedAt = 0;
		fandomWikiImportStatus = `Applied ${changes.length} ${changes.length === 1 ? "change" : "changes"} to the draft. Use Save Edits to save the entry.`;
	}

	async function handleFolderChange(event) {
		const input = event.currentTarget;
		const files = input?.files;
		if (!files?.length) {
			return;
		}
		converterBusy = true;
		converterStatus = "Scanning mod folder...";
		try {
			const nextEntry = await createPediaEntryFromModFolderFiles(files);
			setConvertedEntry(nextEntry, "Mod folder");
			converterStatus = nextEntry?.title ? `Built ${nextEntry.title} from folder contents.` : "Folder conversion finished with warnings.";
		} catch (error) {
			setConvertedEntry(null, "");
			converterStatus = error?.message || "Unable to read that mod folder.";
		} finally {
			input.value = "";
			converterBusy = false;
		}
	}

	function triggerFolderImport() {
		folderInputEl?.click();
	}

	async function handleEntryFileChange(event) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) {
			return;
		}

		converterBusy = true;
		converterStatus = `Reading ${file.name}...`;
		try {
			const rawText = await file.text();
			if (/\.(?:wiki|wikitext|txt)$/i.test(file.name)) {
				wikiMarkupInput = rawText;
				await readWikiMarkup(rawText);
				return;
			}
			const payload = JSON.parse(rawText || "{}");
			if (!payload || typeof payload !== "object" || Array.isArray(payload) || !("title" in payload || "leader" in payload || "id" in payload)) {
				throw new Error("Choose a single Pedia JSON entry with a title or leader.");
			}
			setConvertedEntry(payload, "JSON import");
			converterStatus = "JSON loaded for review.";
		} catch (error) {
			setConvertedEntry(null, "");
			converterStatus = error?.message || "Unable to read that entry file.";
		} finally {
			input.value = "";
			converterBusy = false;
		}
	}

	function triggerEntryFileImport() {
		entryFileInputEl?.click();
	}

	async function saveConvertedEntryToProject() {
		if (!convertedEntry || converterStep !== "save" || converterBusy || duplicateEntry || conversionErrors.length) {
			return;
		}
		if (!canUploadConvertedEntry) {
			converterStatus = converterUploadBlockedReason || "Upload is not available right now.";
			return;
		}

		converterBusy = true;
		converterStatus = "Saving entry…";

		try {
			await saveEntryToProject(convertedEntry, convertedWikiText, "");
			openEntry(convertedEntry, { replace: true });
			converterStatus = pediaCloudWriteReady
				? `${convertedEntry.title} saved to shared pedia data and added to the live catalog.`
				: `${convertedEntry.title} saved to project data and added to the local pedia catalog.`;
		} catch (error) {
			converterStatus = error?.message || "Unable to save pedia files.";
			return;
		} finally {
			converterBusy = false;
		}
	}

	function downloadTextFile(name, content, type) {
		if (typeof document === "undefined" || !content) {
			return;
		}
		const blob = new Blob([content], { type });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = name;
		link.click();
		URL.revokeObjectURL(url);
	}

	function downloadConvertedJson() {
		if (!convertedEntry) {
			return;
		}
		downloadTextFile(`${slugifyPediaValue(convertedEntry.slug || convertedEntry.title)}.json`, convertedJsonText, "application/json");
	}

	function downloadConvertedWiki() {
		if (!convertedEntry) {
			return;
		}
		downloadTextFile(`${slugifyPediaValue(convertedEntry.slug || convertedEntry.title)}.wiki.txt`, convertedWikiText, "text/plain");
	}

	function supportFlags(entry) {
		return Object.entries(entry?.modSupport || {})
			.filter(([, value]) => value)
			.map(([key]) => MOD_SUPPORT_LABELS[key] || key);
	}

	function hasWorkingImage(url) {
		return Boolean(url) && !failedImageUrls.includes(url);
	}

	function markImageFailed(url) {
		if (!url || failedImageUrls.includes(url)) {
			return;
		}
		failedImageUrls = [...failedImageUrls, url];
	}

	function imageCacheVersion(entry) {
		return String(entry?.meta?.updatedAt || entry?.meta?.createdAt || "").trim();
	}

	function pediaImageSrc(url, entry) {
		const rawUrl = String(url || "").trim();
		const version = imageCacheVersion(entry);
		if (!rawUrl || !version) {
			return rawUrl;
		}
		try {
			const base = typeof window !== "undefined" ? window.location.origin : "https://civilization-modding-central.pages.dev";
			const parsed = new URL(rawUrl, base);
			if (typeof window !== "undefined" && parsed.origin !== window.location.origin) {
				return rawUrl;
			}
			parsed.searchParams.set("v", version);
			if (!/^[a-z][a-z0-9+.-]*:/i.test(rawUrl)) {
				return `${parsed.pathname}${parsed.search}${parsed.hash}`;
			}
			return parsed.toString();
		} catch {
			return rawUrl;
		}
	}

	function sourceLinks(entry) {
		return [
			entry?.source?.wikiUrl ? { label: "Fandom Page", href: entry.source.wikiUrl } : null,
			entry?.source?.workshopUrl ? { label: "Workshop", href: entry.source.workshopUrl } : null,
			entry?.source?.directDownload ? { label: "Direct Download", href: entry.source.directDownload } : null,
		].filter(Boolean);
	}

	function mediaCardClass(slotCount) {
		return slotCount === 1 ? "pedia-media-rail is-single" : "pedia-media-rail";
	}

	async function showCatalog(options = {}) {
		if (!options.bypassDirtyCheck && !(await confirmDiscardUnsavedChanges())) {
			return;
		}
		if (!options.bypassDirtyCheck && history.state?.pediaCatalogOrigin) {
			history.back();
			return;
		}
		stopEditingEntry();
		activeView = "catalog";
		selectedEntryId = "";
		authorFilterName = "";
		navigate?.(PEDIA_BASE_PATH);
	}

	async function showConverter(options = {}) {
		if (!options.bypassDirtyCheck && !(await confirmDiscardUnsavedChanges())) {
			return;
		}
		stopEditingEntry();
		activeView = "converter";
		selectedEntryId = "";
		navigate?.(`${PEDIA_BASE_PATH}/converter`);
	}

	async function clearAuthorFilter(options = {}) {
		if (!options.bypassDirtyCheck && !(await confirmDiscardUnsavedChanges())) {
			return;
		}
		authorFilterName = "";
		selectedEntryId = "";
		activeView = "catalog";
		navigate?.(catalogHref(PEDIA_BASE_PATH, searchQuery, libraryView));
	}

	async function openCreditedAuthor(event, name) {
		if (!navigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		if (!(await confirmDiscardUnsavedChanges())) return;
		stopEditingEntry();
		searchQuery = "";
		navigate(authorPath(name));
	}

	function entryDisplaySummary(entry) {
		return sanitizePediaProse(entry?.summary) || sanitizePediaProse(entry?.overview?.civilization?.body) || "No summary yet.";
	}

	function entryInitials(entry) {
		const source = `${entry?.title || ""}`.trim();
		if (!source) {
			return "MC";
		}
		const words = source.split(/\s+/).filter(Boolean);
		return words
			.slice(0, 2)
			.map((word) => word[0])
			.join("")
			.toUpperCase();
	}

	function entryReligionLabel(entry) {
		return entry?.identity?.religion?.join(", ") || "Unknown";
	}

	function entryReligionValues(entry) {
		const values = Array.isArray(entry?.identity?.religion) ? entry.identity.religion.map((item) => String(item || "").trim()).filter(Boolean) : [];
		return values.length ? values : ["Unknown"];
	}

	function entryGovernmentLabel(entry) {
		return entry?.identity?.government?.join(", ") || "Unknown";
	}

	function entryGovernmentValues(entry) {
		const values = Array.isArray(entry?.identity?.government) ? entry.identity.government.map((item) => String(item || "").trim()).filter(Boolean) : [];
		return values.length ? values : ["Unknown"];
	}

	function entryPresentationColor(entry, key) {
		return String(entry?.presentation?.colors?.[key] || "")
			.trim()
			.toUpperCase();
	}

	async function copyInfoboxColor(hex) {
		clearTimeout(copyTimer);
		try {
			await navigator.clipboard.writeText(hex);
			copiedColor = "Copied " + hex;
		} catch {
			copiedColor = "Select the code to copy it manually.";
		}
		copyTimer = setTimeout(() => copiedColor = "", 2200);
	}

	function infoboxRows(entry) {
		const backgroundColor = entryPresentationColor(entry, "background");
		const iconColor = entryPresentationColor(entry, "icon");
		const colorValues = [...(iconColor ? ["Icon: " + iconColor] : []), ...(backgroundColor ? ["Background: " + backgroundColor] : [])];

		return [
			{ label: "Leader", value: entry?.leader || "Unknown" },
			{ label: "Capital", value: entry?.identity?.capital || "Unknown" },
			{ label: "Empire", value: entry?.identity?.empireName || "Unknown" },
			{ label: "Adjective", value: entry?.identity?.adjectives || "Unknown" },
			{ label: "Bias", value: entry?.identity?.bias || "Unknown" },
			{ label: "Religion", value: entryReligionLabel(entry), values: entryReligionValues(entry) },
			{ label: "Government", value: entryGovernmentLabel(entry), values: entryGovernmentValues(entry) },
			{ label: "Culture", value: entry?.identity?.culture || "Unknown" },
			...(colorValues.length ? [{ label: "Colors", value: colorValues.join(", "), values: colorValues }] : []),
		];
	}

	function uniqueFootnoteLines(value) {
		return String(value || "")
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean);
	}

	function youtubeEmbedUrl(value) {
		const source = String(value || "").trim();
		if (!source) {
			return "";
		}
		try {
			const url = new URL(source);
			if (url.hostname.includes("youtu.be")) {
				const id = url.pathname.replace(/^\/+/, "");
				return id ? `https://www.youtube-nocookie.com/embed/${id}` : "";
			}
			if (url.hostname.includes("youtube.com")) {
				if (url.pathname.startsWith("/embed/")) {
					return `https://www.youtube-nocookie.com${url.pathname}`;
				}
				const id = url.searchParams.get("v");
				return id ? `https://www.youtube-nocookie.com/embed/${id}` : "";
			}
		} catch {}
		return "";
	}

	function youtubeVideoId(value) {
		const source = String(value || "").trim();
		if (!source) {
			return "";
		}
		try {
			const url = new URL(source);
			if (url.hostname.includes("youtu.be")) {
				return url.pathname.replace(/^\/+/, "");
			}
			if (url.hostname.includes("youtube.com")) {
				if (url.pathname.startsWith("/embed/")) {
					return url.pathname.split("/").filter(Boolean).at(-1) || "";
				}
				return url.searchParams.get("v") || "";
			}
		} catch {}
		return "";
	}

	function entryMusicEmbedUrl(entry, variant) {
		return youtubeEmbedUrl(entry?.music?.[variant]?.url);
	}

	function entryMusicThumbnailUrl(entry, variant) {
		const videoId = youtubeVideoId(entry?.music?.[variant]?.url);
		return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "";
	}

	function musicPreviewKey(entry, variant) {
		return `${entry?.id || "entry"}:${variant}`;
	}

	function infoboxRowTemplateRefs(entry, row) {
		if (!row?.value) {
			return entryTemplateRefs(entry);
		}
		const lower = String(row.value).toLowerCase();
		const matches = entryTemplateRefs(entry).filter((ref) => lower.includes(String(ref?.label || "").toLowerCase()));
		return matches.length ? matches : entryTemplateRefs(entry);
	}

	function supportMatrix(entry) {
		const keys = [...new Set([...Object.keys(MOD_SUPPORT_LABELS), ...Object.keys(entry?.modSupport || {})])];
		return keys.map((key) => ({
			key,
			label: MOD_SUPPORT_LABELS[key] || key,
			value: Boolean(entry?.modSupport?.[key]),
		}));
	}
</script>

<ConfirmDialog bind:this={confirmation} />

{#snippet infoRows(rows)}
	<div class="pedia-infobox-rows">
		{#each rows as row (row.label)}
			<div class="pedia-infobox-row">
				<strong>{row.label}</strong>
				<div class="pedia-infobox-values">
					{#each row.values || [row.value] as value}
						{#if row.label === "Colors"}
							{@const hex = value.split(": ")[1]}
							<button type="button" class="swatch-copy" aria-label={"Copy " + value} onclick={() => copyInfoboxColor(hex)}>
								{value} <span class="pedia-color-swatch-dot" style:--swatch={hex}></span>
							</button>
						{:else}
							<span class="pedia-infobox-value">
								<PediaInlineText text={value} templateRefs={infoboxRowTemplateRefs(visibleEntry, { ...row, value })} />
							</span>
						{/if}
					{/each}
					{#if row.label === "Colors"}<small role="status">{copiedColor}</small>{/if}
				</div>
			</div>
		{/each}
	</div>
{/snippet}
<svelte:window onhashchange={readVersionHash} onpopstate={readPediaLocation}
	onclick={event => { if (manageMenu?.open && !manageMenu.contains(event.target)) manageMenu.open = false; }}
	onkeydown={event => { if (event.key === "Escape" && manageMenu?.open) { manageMenu.open = false; manageMenu.querySelector("summary").focus(); } }} />

{#snippet editLink(section, label)}
	{#if canEdit}<button type="button" class="section-edit" aria-label={"Edit " + label} onclick={() => editSection(section)}>Edit</button>{/if}
{/snippet}

{#snippet highlighted(value, excerpt = false)}
	{@const parts = highlightPediaMatch(value, normalizedQuery, excerpt)}
	{parts[0]}{#if parts.length > 1}<mark>{parts[1]}</mark>{parts[2]}{/if}
{/snippet}

{#snippet favorite(entry)}
	{@const saved = favorites.includes(entry.id)}
	<button type="button" class="pedia-favorite" aria-pressed={saved} aria-label={"Favorite " + entry.title + " · " + entry.leader}
		title={saved ? "Remove from favorites" : "Add to favorites"} onclick={() => toggleFavorite(entry.id)}>{saved ? "★" : "☆"}</button>
{/snippet}

{#snippet catalogCard(view, href, collections, match = null)}
	{@const authors = entryAuthors(view).filter(author => author !== "Unknown Author")}
	{@const showExcerpt = match?.matched && ![view.title, view.leader, ...authors, match.label, ...view.uniques.flatMap(u => [u.name, u.replaces])].includes(match.matched)}
	<article class="pedia-catalog-row" style={catalogRowStyle(view)} role="listitem">
		{#if collections.length}
			<div class="pedia-catalog-collection-pills">
				{#each collections as collection}
					<span class="pedia-catalog-collection-pill" style={entryCollectionPillStyle(collection)}>{collection.title}</span>
				{/each}
			</div>
		{/if}
		<a class="pedia-catalog-row-main" data-civ-link {href} onclick={(event) => handleRouteAnchorClick(event, href)}>
			<div class="pedia-catalog-icon">
				<PediaArtwork src={pediaImageSrc(view.presentation?.iconImageUrl, view)} initials={entryInitials(view)} />
			</div>
			<div class="pedia-catalog-identity">
				<h3 class="pedia-catalog-civ-title">{@render highlighted(view.title)}</h3>
				<div class="leader-name">{@render highlighted(view.leader)}</div>
				{#if match?.label}<span class="version-label">{@render highlighted(match.label)}</span>{/if}
			</div>
		</a>
		<div class="pedia-catalog-row-details">
			{#each view.uniques as unique}
				<button type="button" class="pedia-catalog-detail-card" aria-haspopup="dialog" aria-label={"Details for " + unique.name}
					onclick={(event) => openUnique(event, view, unique)}>
					<span class="unique-thumb">
						<PediaArtwork src={uniquePortrait(unique, entryPath(view))} initials={unique.name.slice(0, 1) || "?"} />
					</span>
					<span class="unique-summary">
						<span class="eyebrow">{unique.slot || "Unique"}</span>
						<strong>{@render highlighted(unique.name)}</strong>
						{#if unique.replaces}<span>{@render highlighted(unique.replaces)}</span>{/if}
					</span>
				</button>
			{/each}
		</div>
		{#if showExcerpt}<p class="match-excerpt">{@render highlighted(match.matched, true)}</p>{/if}
	</article>
{/snippet}
<section class="pedia-page themed-controls stack" bind:this={pediaPage}>
	<PediaUniqueDialog bind:this={uniqueDialog} />
	<header class="page-header">
		<h1>Civ Mod Pedia</h1>
		<p>Search a curated list of civs, gameplay mods, and convert your mod folders to add more civs to the catalog.</p>
	</header>

	<section class="pedia-main">
		{#if activeView === "catalog"}
			<div class="pedia-toolbar">
				<div class="stack half">
					<h2 class="section-title">Modded Civ Entries</h2>
					<p class="section-copy" aria-live="polite">{filteredEntries.length} of {allEntries.length} entries</p>
					{#if authorFilterName}
						<div class="pedia-link-row inline half flex-wrap">
							<button type="button" class="pedia-button pedia-button-secondary" onclick={clearAuthorFilter}>Main author: {authorFilterName || "Unknown"} · Clear</button>
						</div>
					{/if}
				</div>

				<div class="pedia-toolbar-actions">
					<a class="pedia-button pedia-button-secondary" href={UNIQUE_INDEX} onclick={(event) => handleRouteAnchorClick(event, UNIQUE_INDEX)}>Browse uniques</a>
					<div class="pedia-view-switch" role="tablist" aria-label="Pedia views">
						<button type="button" class="pedia-view-chip is-active" role="tab" aria-selected="true">Catalog</button>
						<button type="button" class="pedia-view-chip" role="tab" aria-selected="false" onclick={showConverter}>Converter</button>
					</div>
				</div>
				<div class="catalog-search">
					<input class="pedia-search" type="search" aria-label="Search civs, leaders, uniques and authors" bind:this={searchBox} value={searchQuery}
						oninput={event => changeSearch(event.currentTarget.value)} placeholder="Search civs, leaders, uniques, authors…"
						onkeydown={event => {
							if (event.key === "Enter" && searchResults.length) {
								event.preventDefault();
								pediaPage.querySelector(".pedia-catalog-entry-list a[data-civ-link]")?.click();
							}
						}} />
					<button class="pedia-button pedia-button-secondary" type="button" aria-pressed={libraryView === "favorites"} onclick={() => changeLibrary("favorites")}>
						{libraryView === "favorites" ? "★" : "☆"} Favorites
					</button>
					<button class="pedia-button pedia-button-secondary" type="button" aria-pressed={libraryView === "recent"} onclick={() => changeLibrary("recent")}>Recent</button>
				</div>
			</div>

			<section class="pedia-catalog-shell stack overflow-hidden" aria-label="Modded civ catalog">
				{#if flatResults}
					{#if searchResults.length}
						<div class="pedia-catalog-entry-list stack" role="list" data-civ-list>
							{#each searchResults as match (match.entry.id)}
								{@render catalogCard(match.view, pathForResult(match), entryCollections(match.entry), match)}
							{/each}
						</div>
					{:else}
						<div class="empty-results stack half">
							<h3 class="section-title">{searchQuery ? "No matching civilizations" : libraryView === "favorites" ? "No favorites here yet" : "No recent civilizations"}</h3>
							<p class="section-copy">{searchQuery ? "Try a different leader, civilization or unique name." : libraryView === "favorites" ? "Open a civilization and select the star to save it on this device." : "Civilizations you open on this device will appear here."}</p>
							<button class="pedia-button" type="button" onclick={() => {
								if (searchQuery) { changeSearch(""); searchBox.focus(); }
								else changeLibrary(libraryView);
							}}>{searchQuery ? "Clear search" : "Show catalog"}</button>
						</div>
					{/if}
				{:else}
				{#if recentAddedEntries.length}
					<section class="pedia-catalog-activity-panel" aria-label="Recently added">
						<p class="eyebrow">Recently Added</p>
						<div class="pedia-catalog-activity-list" data-civ-list>
							{#each recentAddedEntries as entry (entry.id)}
								{@const authors = entryAuthors(entry).filter(name => name !== "Unknown Author")}
								<a class="pedia-catalog-activity-item recent-civ" data-civ-link href={entryPath(entry)} style={catalogRowStyle(entry)}
									onclick={(event) => handleRouteAnchorClick(event, entryPath(entry))}>
									<span class="recent-icon"><PediaArtwork src={pediaImageSrc(entry.presentation.iconImageUrl, entry)} initials={entryInitials(entry)} /></span>
									<span class="pedia-catalog-activity-main">
										<strong class="card-title">{entry.title}</strong>
										<span>{entry.leader}</span>
										<span class="added-by">{authors.length ? authors.join(", ") + " · " : ""}{formatCatalogTimestamp(entry.meta?.createdAt)}</span>
									</span>
								</a>
							{/each}
						</div>
					</section>
				{/if}
				{#if allCollections.length}
					<details class="pedia-catalog-accordion" id="pedia-collections">
						<summary class="pedia-catalog-accordion-summary">
							<div class="pedia-catalog-group-head">
								<div class="stack quarter">
									<h3 class="eyebrow">Collections</h3>
								</div>
								<p class="card-copy text-lg text-nowrap">{allCollections.length} collection{allCollections.length === 1 ? "" : "s"}</p>
							</div>
						</summary>

						<section class="pedia-catalog-collections stack half" aria-label="Browse collections">
							<div class="pedia-collection-grid pedia-collection-grid-catalog">
								{#each allCollections as collection (collection.id)}
									<a
										class="pedia-collection-card pedia-collection-card-catalog"
										href={collectionPath(collection)}
										style={collectionCardStyle(collection)}
										onclick={(event) => handleRouteAnchorClick(event, collectionPath(collection))}
									>
										<strong class="card-title">{collection.title}</strong>
										<!-- <p class="card-copy">{collection.entries.length} member{collection.entries.length === 1 ? "" : "s"}</p> -->
									</a>
								{/each}
							</div>
						</section>
					</details>
				{/if}

				{#if allCategories.length}
					<details class="pedia-catalog-accordion" id="pedia-categories">
						<summary class="pedia-catalog-accordion-summary">
							<div class="pedia-catalog-group-head">
								<div class="stack quarter">
									<h3 class="eyebrow">Categories</h3>
								</div>
								<p class="card-copy text-lg text-nowrap">{allCategories.length} categor{allCategories.length === 1 ? "y" : "ies"}</p>
							</div>
						</summary>

						<section class="pedia-catalog-categories stack half" aria-label="Browse categories">
							<div class="pedia-category-cloud">
								{#each allCategories as category (category.id)}
									<a class="pedia-category-chip" href={categoryPath(category)} onclick={(event) => handleRouteAnchorClick(event, categoryPath(category))}>
										<span>{category.title}</span>
										<strong>{category.entries.length}</strong>
									</a>
								{/each}
							</div>
						</section>
					</details>
				{/if}

				{#if groupedCatalogEntries.length > 1}
					<section class="pedia-catalog-authors stack half" aria-label="Browse authors">
						<div class="pedia-catalog-group-head">
							<div class="stack quarter">
								<h3 class="section-title">Authors</h3>
							</div>
							<p class="card-copy text-lg text-nowrap">{groupedCatalogEntries.length} author{groupedCatalogEntries.length === 1 ? "" : "s"}</p>
						</div>

						<div class="pedia-author-toc-grid">
							{#each groupedCatalogEntries as group (group.author)}
								<button type="button" class="pedia-author-toc-chip" style={creditCardStyle(group.author)} onclick={() => scrollToAuthorGroup(group.author)}>
									<strong class="card-title">{group.author}</strong>
								</button>
							{/each}
						</div>
					</section>
				{/if}

				<div class="pedia-catalog-groups stack overflow" role="list">
					{#each groupedCatalogEntries as group (group.author)}
						{@const overview = buildAuthorOverview(group.author, group.entries)}
						<section class="pedia-catalog-group stack" id={authorHeadingId(group.author)} aria-label={`Civs by ${group.author}`}>
							<article class="pedia-author-overview stack relative" style={creditCardStyle(group.author)}>
								<div class="inline between half flex-wrap align-start">
									<div class="flex-column nogap">
										<h3 class="section-title">{group.author}</h3>
										<p class="card-copy">{overview.blurb}</p>
									</div>
									<div class="inline half">
										{#if overview.links.length}
											<div class="pedia-link-row inline half flex-wrap">
												{#each overview.links as link (`${group.author}-${link.href}`)}
													<a class="pedia-button pedia-button-secondary" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
												{/each}
											</div>
										{/if}
										{#if canEditAuthorProfile(group.author)}
											<button
												type="button"
												class="pedia-button pedia-button-secondary"
												onclick={() => (isEditingAuthorProfile(group.author) ? stopEditingAuthorProfile() : startEditingAuthorProfile(group.author))}
											>
												{isEditingAuthorProfile(group.author) ? "Close" : "Edit"}
											</button>
										{/if}
									</div>
								</div>

								{#if canEditAuthorProfile(group.author) && isEditingAuthorProfile(group.author)}
									<div class="pedia-author-profile-editor stack">
										<!-- <label class="stack quarter">
											<span class="eyebrow">Author Name</span>
											<input class="pedia-field" type="text" bind:value={authorProfileEditorName} />
										</label> -->
										<label class="stack quarter">
											<span class="eyebrow">Blurb</span>
											<textarea class="pedia-json-editor pedia-author-profile-textarea" bind:value={authorProfileBlurb} rows="3"></textarea>
										</label>
										<label class="stack quarter">
											<span class="eyebrow">Links</span>
											<textarea
												class="pedia-json-editor pedia-author-profile-textarea"
												bind:value={authorProfileLinks}
												rows="5"
												placeholder="Steam Workshop | https://example.com&#10;Github | https://github.com/example"
											></textarea>
										</label>
										<label class="stack quarter">
											<span class="eyebrow">Featured Civs</span>
											<textarea
												class="pedia-json-editor pedia-author-profile-textarea"
												bind:value={authorProfileFeaturedEntries}
												rows="4"
												placeholder="Use one entry id, slug, or exact title per line"
											></textarea>
										</label>
										<div class="inline half flex-wrap">
											<button type="button" class="pedia-button pedia-button-secondary" onclick={stopEditingAuthorProfile}>Cancel</button>
											<button type="button" class="pedia-button" onclick={saveAuthorProfileDraft}>Save Profile</button>
										</div>
										{#if authorProfileStatus}
											<p class="pedia-status">
												<span>{authorProfileStatus}</span>
												{#if authorProfileSavedAt}
													<span class="pedia-status-time">{statusTimestampText(authorProfileSavedAt)}</span>
												{/if}
											</p>
										{/if}
									</div>
								{/if}

								{#if overview.featuredEntries.length}
									<div class="pedia-author-featured-shell stack quarter">
										<p class="eyebrow">Featured Civs</p>
										<div class="pedia-author-featured-list" role="list" data-civ-list>
											{#each overview.featuredEntries as entry (entry.id)}
												<div role="listitem">
													<a data-civ-link
														class="pedia-catalog-activity-item pedia-author-featured-item"
														href={entryPath(entry)}
														style={catalogRowStyle(entry)}
														onclick={(event) => handleRouteAnchorClick(event, entryPath(entry))}
													>
														<div class="pedia-catalog-activity-main min-inline-size-0">
															<strong class="card-title text-box-trim">{entry.title}</strong>
														</div>
														<div class="pedia-catalog-activity-meta">
															<strong class="pedia-catalog-activity-date">Leader</strong>
															<p class="card-copy text-box-trim">{entry.leader || "No leader listed"}</p>
														</div>
													</a>
												</div>
											{/each}
										</div>
									</div>
								{/if}

								<details open={Boolean(activeAuthorFilterKey)} class="pedia-author-civs-accordion" id={authorAccordionId(group.author)}>
									<summary class="pedia-author-civs-summary">
										<div class="inline between flex-wrap half align-center">
											<strong class="card-title">Browse {group.author}'s Civs</strong>
											<span class="card-copy">{group.entries.length} mod{group.entries.length === 1 ? "" : "s"}</span>
										</div>
									</summary>

									<div class="pedia-catalog-entry-list stack margin-block-start-half" role="list" data-civ-list>
										{#each group.entries as entry (entry.id)}
											{@const href = authorEntryPath(entry, group.author)}
											{@const label = href.includes("#") ? decodeURIComponent(href.split("#")[1]).replaceAll("_", " ") : selectReaderVersion(entry.versionSet, "")}
											{@render catalogCard(viewPediaVersion(entry, label), href, entryCollections(entry))}
										{/each}
									</div>
								</details>
							</article>
						</section>
					{/each}
				</div>

				<section class="pedia-catalog-map stack" aria-label="Civilization map">
					<div class="pedia-catalog-group-head">
						<div class="stack half margin-block-start-quarter">
							<h3 class="section-title">Lacsiraxariscal's TSL Map</h3>
						</div>
						<a class="pedia-button pedia-button-secondary" href={CATALOG_MAP_VIEW_URL} target="_blank" rel="noreferrer">Open Externally</a>
					</div>
					<div class="pedia-catalog-map-frame">
						{#if catalogMapLoaded}
							<iframe title="Lacsiraxariscal's TSL Map" src={CATALOG_MAP_EMBED_URL} loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
						{:else}
							<button type="button" class="pedia-catalog-map-preview" onclick={() => (catalogMapLoaded = true)}>
								<img class="pedia-catalog-map-preview-image" src="/MapPreview.jpg" alt="Preview of Lacsiraxariscal's TSL map" loading="lazy" />
								<span class="pedia-catalog-map-preview-scrim" aria-hidden="true"></span>
								<span class="pedia-catalog-map-preview-copy stack quarter">
									<strong>Click anywhere to open the Google map</strong>
								</span>
							</button>
						{/if}
					</div>
				</section>
				{/if}
			</section>
		{:else if activeView === "uniques"}
			<PediaUniqueBrowser pages={uniquePages} path={routeState.path} follow={handleRouteAnchorClick} />
		{:else if activeView === "converter"}
			<div class="pedia-toolbar">
				<div class="stack half">
					<h2 class="section-title">Build Pedia Entries</h2>
					<p class="section-copy">Import a mod folder, Fandom markup or Pedia JSON. Review the entry before saving it.</p>
				</div>

				<div class="pedia-toolbar-actions">
					<div class="pedia-view-switch" role="tablist" aria-label="Pedia views">
						<button type="button" class="pedia-view-chip" role="tab" aria-selected="false" onclick={showCatalog}>Catalog</button>
						<button type="button" class="pedia-view-chip is-active" role="tab" aria-selected="true">Converter</button>
					</div>
				</div>
			</div>

			<section class="pedia-converter-shell">
				<ol class="conversion-steps" aria-label="Conversion progress" tabindex="-1" bind:this={converterHeading}>
					{#each ["import", "review", "save"] as step, i}
						<li aria-current={converterStep === step ? "step" : undefined}>{i + 1} · {step}</li>
					{/each}
				</ol>
				{#if converterStatus && (converterStep !== "review" || converterBusy)}
					<p class="pedia-status" role="status">{converterStatus}</p>
				{/if}
				{#if converterStep === "import"}
				<div class="pedia-converter-grid">
					<section class="pedia-converter-panel pedia-converter-panel-source stack">
						<div class="pedia-section-head">
							<div class="stack half">
								<h3 class="section-title">Fandom Wiki Markup</h3>
								<p class="section-copy">Paste Fandom page source to generate Pedia JSON and wiki markup. Game icons such as <code>[ICON_FOOD]</code> and Fandom templates such as <code>{"{{Food Icon}}"}</code> are both recognized.</p>
							</div>
						</div>

						<textarea aria-label="Fandom Wiki Markup"
							class="pedia-markup-input"
							bind:value={wikiMarkupInput}
							rows="18"
							placeholder="Paste fandom wiki markup here. The converter will build site JSON and a regenerated fandom wiki block."
						></textarea>
						<div class="converter-actions">
							<button type="button" class="pedia-button" onclick={convertWikiMarkup} disabled={converterBusy || !wikiMarkupInput.trim()}>Convert Wiki Markup</button>
						</div>
					</section>

					<section class="pedia-converter-panel pedia-converter-panel-side stack">
						<div class="pedia-converter-side-card stack">
							<h3 class="section-title">Import from a File or Folder</h3>
							<p class="section-copy">Open a Fandom wikitext file, a Pedia JSON entry, or a mod folder.</p>
							<div class="converter-actions">
								<button type="button" class="pedia-button pedia-button-secondary" onclick={triggerFolderImport} disabled={converterBusy}>Import Mod Folder</button>
								<button type="button" class="pedia-button pedia-button-secondary" onclick={triggerEntryFileImport} disabled={converterBusy}>Open Wiki or JSON File</button>
								<input bind:this={folderInputEl} class="pedia-hidden-input" type="file" webkitdirectory multiple onchange={handleFolderChange} />
								<input bind:this={entryFileInputEl} class="pedia-hidden-input" type="file" accept=".wiki,.wikitext,.txt,.json" onchange={handleEntryFileChange} />
							</div>
						</div>
						{#if convertedEntry}
							<button class="pedia-button pedia-button-secondary" type="button" disabled={converterBusy} onclick={() => goToConversionStep("review")}>Resume previous review</button>
						{/if}
					</section>
				</div>
				{:else if convertedEntry}
					{#if duplicateEntry}
						<div class="pedia-issues" role="status">
							<h3 class="card-title">Already in the catalog</h3>
							<p>To update this civilization, edit the existing entry. You can still export this conversion.</p>
							<a href={entryPath(duplicateEntry)} target="_blank" rel="noreferrer">Open {duplicateEntry.title} · {duplicateEntry.leader}</a>
						</div>
					{/if}
					{#if converterStep === "review"}
						<PediaConversionReview entry={convertedEntry} errors={conversionErrors} source={convertedEntrySource} onchange={correctIdentity} />
						<div class="converter-actions">
							<button class="pedia-button pedia-button-secondary" type="button" onclick={() => goToConversionStep("import")}>Back to import</button>
							<button class="pedia-button" type="button" disabled={conversionErrors.length > 0} onclick={() => { converterStatus = ""; goToConversionStep("save"); }}>Continue to save</button>
						</div>
					{:else}
						<div class="stack half">
							<h3 class="section-title">{convertedEntry.title} · {convertedEntry.leader}</h3>
							<p class="section-copy">{duplicateEntry ? "Export a copy for review." : !canUploadConvertedEntry ? converterUploadBlockedReason : pediaCloudWriteReady ? "Save this entry to the shared catalog or export a local copy." : "Save this entry to the local project or export a copy."}</p>
							<div class="converter-actions">
								<button type="button" class="pedia-button pedia-button-secondary" disabled={converterBusy} onclick={() => goToConversionStep("review")}>Back to review</button>
								{#if !duplicateEntry && canUploadConvertedEntry}
									<button type="button" class="pedia-button" onclick={saveConvertedEntryToProject} disabled={converterBusy || conversionErrors.length > 0}>{pediaCloudWriteReady ? "Save to catalog" : "Save to project"}</button>
								{/if}
							</div>
						</div>
					{/if}
					<div class="pedia-preview-grid">
						<div class="pedia-preview-panel">
							<details>
								<summary><span class="eyebrow">Pedia JSON</span></summary>
								<textarea aria-label="Pedia JSON" rows="14" readonly wrap="off" value={convertedJsonText}></textarea>
							</details>
							<button type="button" class="pedia-button pedia-button-secondary" onclick={downloadConvertedJson}>Export JSON</button>
						</div>
						<div class="pedia-preview-panel">
							<details>
								<summary><span class="eyebrow">Fandom Wiki Output</span></summary>
								<textarea aria-label="Fandom Wiki Output" rows="14" readonly wrap="off" value={convertedWikiText}></textarea>
							</details>
							<button type="button" class="pedia-button pedia-button-secondary" onclick={downloadConvertedWiki}>Export Wiki Markup</button>
						</div>
					</div>
				{/if}
			</section>
		{:else if activeView === "collection" && selectedCollection}
			<div class="pedia-entry-toolbar">
				<button type="button" class="pedia-button" onclick={showCatalog}>Back To Catalog</button>
				<div class="pedia-link-row inline half flex-wrap">
					<button type="button" class="pedia-button pedia-button-secondary" style={collectionCardStyle(selectedCollection)}>
						{selectedCollection.title}
					</button>
					{#if canEdit}
						<button type="button" class="pedia-button pedia-button-secondary" onclick={toggleCollectionMetadataEditor}>
							{collectionMetadataEditorOpen ? "Hide Collection Editor" : "Edit Collection"}
						</button>
					{/if}
				</div>
			</div>

			{#if canEdit && collectionMetadataEditorOpen}
				<section class="pedia-editor-panel stack half">
					<div class="inline between flex-wrap half align-start">
						<div class="stack quarter">
							<p class="eyebrow">Collection Editor</p>
							<h3 class="card-title">Edit Collection Metadata</h3>
							<p class="card-copy">Update the collection title, colors, hero content, aliases, and external links.</p>
						</div>
					</div>

					<div class="pedia-preview-grid">
						<label class="stack quarter">
							<span class="eyebrow">Title</span>
							<input class="pedia-field" type="text" bind:value={collectionMetadataTitle} placeholder="Land of Snows" />
						</label>
						<label class="stack quarter">
							<span class="eyebrow">Id / Slug</span>
							<input class="pedia-field" type="text" bind:value={collectionMetadataId} placeholder="land-of-snows" />
						</label>
						<label class="stack quarter">
							<span class="eyebrow">Source Template</span>
							<input class="pedia-field" type="text" bind:value={collectionMetadataSourceTemplate} placeholder="LandofSnowsNav" />
						</label>
						<label class="stack quarter">
							<span class="eyebrow">Hero Image URL</span>
							<input class="pedia-field" type="url" bind:value={collectionMetadataImageURL} placeholder="https://..." />
						</label>
						<label class="stack quarter">
							<span class="eyebrow">Accent</span>
							<div class="pedia-color-field">
								<div class="pedia-color-picker-row">
									<div class="pedia-color-swatch-control relative overflow-hidden">
										<input
											type="color"
											value={colorInputValue(collectionMetadataAccentDisplay.hex)}
											oninput={(event) => updateCollectionMetadataColor("accent", event.currentTarget.value)}
										/>
										<span class="pedia-color-preview" style={`--preview:${collectionMetadataAccentDisplay.hex}`} aria-hidden="true"></span>
									</div>
									<input
										class="pedia-field pedia-color-hex-input"
										type="text"
										bind:value={collectionMetadataAccent}
										placeholder="#FAD587"
										oninput={(event) => (collectionMetadataAccent = sanitizeHexColor(event.currentTarget.value))}
									/>
								</div>
								<div class="pedia-color-values">
									<span class="pedia-color-value">HEX {collectionMetadataAccentDisplay.hex}</span>
									<span class="pedia-color-value">RGB {collectionMetadataAccentDisplay.rgb}</span>
									<span class="pedia-color-value">HSL {collectionMetadataAccentDisplay.hsl}</span>
								</div>
							</div>
						</label>
						<label class="stack quarter">
							<span class="eyebrow">Background</span>
							<div class="pedia-color-field">
								<div class="pedia-color-picker-row">
									<div class="pedia-color-swatch-control relative overflow-hidden">
										<input
											type="color"
											value={colorInputValue(collectionMetadataBackgroundDisplay.hex)}
											oninput={(event) => updateCollectionMetadataColor("background", event.currentTarget.value)}
										/>
										<span class="pedia-color-preview" style={`--preview:${collectionMetadataBackgroundDisplay.hex}`} aria-hidden="true"></span>
									</div>
									<input
										class="pedia-field pedia-color-hex-input"
										type="text"
										bind:value={collectionMetadataBackground}
										placeholder="#7E2222"
										oninput={(event) => (collectionMetadataBackground = sanitizeHexColor(event.currentTarget.value))}
									/>
								</div>
								<div class="pedia-color-values">
									<span class="pedia-color-value">HEX {collectionMetadataBackgroundDisplay.hex}</span>
									<span class="pedia-color-value">RGB {collectionMetadataBackgroundDisplay.rgb}</span>
									<span class="pedia-color-value">HSL {collectionMetadataBackgroundDisplay.hsl}</span>
								</div>
							</div>
						</label>
					</div>

					<label class="stack quarter">
						<span class="eyebrow">Blurb</span>
						<textarea class="pedia-field pedia-textarea-compact" rows="4" bind:value={collectionMetadataBlurb} placeholder="Short overview of the event or pack."></textarea>
					</label>
					<label class="stack quarter">
						<span class="eyebrow">Aliases</span>
						<textarea class="pedia-field pedia-textarea-compact" rows="4" bind:value={collectionMetadataAliases} placeholder="One alias per line"></textarea>
					</label>
					<label class="stack quarter">
						<span class="eyebrow">Links</span>
						<textarea class="pedia-field pedia-textarea-compact" rows="4" bind:value={collectionMetadataLinks} placeholder="Steam Workshop | https://steamcommunity.com/..."></textarea>
					</label>

					<div class="inline half flex-wrap margin-block-start-half">
						<button type="button" class="pedia-button pedia-button-secondary" onclick={toggleCollectionMetadataEditor}>Close</button>
						<button type="button" class="pedia-button" onclick={saveCollectionMetadata}>Save Collection</button>
						<button type="button" class="pedia-button pedia-button-danger margin-inline-start-auto" onclick={deleteSelectedCollection}>Delete Collection</button>
					</div>

					{#if collectionMetadataStatus}
						<p class="pedia-status">
							<span>{collectionMetadataStatus}</span>
							{#if collectionMetadataSavedAt}
								<span class="pedia-status-time">{statusTimestampText(collectionMetadataSavedAt)}</span>
							{/if}
						</p>
					{/if}
				</section>
			{/if}

			<section class="pedia-catalog-shell stack overflow-hidden" aria-label={`${selectedCollection.title} collection`}>
				<div class="pedia-collection-hero stack half" style={collectionHeroStyle(selectedCollection)}>
					<div class="inline between">
						<p class="eyebrow">Collection</p>
						<p class="section-copy">{selectedCollection.entries.length} member civ{selectedCollection.entries.length === 1 ? "" : "s"}</p>
					</div>
					<h2 class="section-title text-box-trim">{selectedCollection.title}</h2>
					{#if selectedCollection.blurb}
						<p class="section-copy text-bold">{selectedCollection.blurb}</p>
					{/if}
					{#if selectedCollection.links?.length}
						<div class="pedia-link-row inline half flex-wrap">
							{#each selectedCollection.links as link (`${selectedCollection.id}-${link.href}`)}
								<a class="pedia-button pedia-button-secondary pedia-collection-link" style={collectionLinkStyle(selectedCollection)} href={link.href} target="_blank" rel="noreferrer">
									{link.label}
								</a>
							{/each}
						</div>
					{/if}
				</div>

				<div class="pedia-catalog-entry-list stack" role="list" data-civ-list>
					{#each selectedCollection.entries as entry (entry.id)}
						{@render catalogCard(viewPediaVersion(entry, selectReaderVersion(entry.versionSet, "")), entryPath(entry), visibleEntryCollections(entry, selectedCollection.id))}
					{/each}
				</div>
			</section>
		{:else if activeView === "category" && selectedCategory}
			<div class="pedia-entry-toolbar">
				<button type="button" class="pedia-button" onclick={showCatalog}>Back To Catalog</button>
				<div class="pedia-link-row inline half flex-wrap">
					<span class="pedia-category-chip is-static">
						<span>{selectedCategory.title}</span>
						<strong>{selectedCategory.entries.length}</strong>
					</span>
				</div>
			</div>

			<section class="pedia-catalog-shell stack overflow-hidden" aria-label={`${selectedCategory.title} category`}>
				<div class="stack half">
					<p class="eyebrow">Category</p>
					<h2 class="section-title">{selectedCategory.title}</h2>
					<p class="section-copy">{selectedCategory.entries.length} civ{selectedCategory.entries.length === 1 ? "" : "s"} tagged with this category.</p>
				</div>

				<div class="pedia-catalog-entry-list stack" role="list" data-civ-list>
					{#each selectedCategory.entries as entry (entry.id)}
						{@render catalogCard(viewPediaVersion(entry, selectReaderVersion(entry.versionSet, "")), entryPath(entry), entryCollections(entry))}
					{/each}
				</div>
			</section>
		{:else if selectedEntry}
			{@const facts = infoboxRows(visibleEntry)}
			<div class="pedia-entry-toolbar">
				<div class="entry-pager">
					<button type="button" class="pedia-button" onclick={returnToResults}>‹ Back to {trail?.label || "catalog"}</button>
					{#if entryIndex >= 0 && resultPaths.length > 1}
						{#each [-1, 1] as delta}
							{@const href = resultPaths[entryIndex + delta]}
							{#if delta === 1}<span>{entryIndex + 1} / {resultPaths.length}</span>{/if}
							{#if href}
								<a class="pedia-button pedia-button-secondary" {href} aria-label={delta === 1 ? "Next civilization" : "Previous civilization"}
									onclick={(event) => handleRouteAnchorClick(event, href, { replace: true })}>{delta === 1 ? "›" : "‹"}</a>
							{:else}
								<button type="button" class="pedia-button pedia-button-secondary" aria-label={delta === 1 ? "Next civilization" : "Previous civilization"} disabled>{delta === 1 ? "›" : "‹"}</button>
							{/if}
						{/each}
					{/if}
				</div>
				<div class="entry-tools">
					{@render favorite(visibleEntry)}
					{#if canEdit}
						<details class="manage" bind:this={manageMenu}>
							<summary class="pedia-button pedia-button-secondary">Manage</summary>
							<div class="manage-actions">
								<button type="button" class="pedia-button pedia-button-secondary" onclick={() => editSection("core")}>Edit Entry</button>
								<button type="button" class="pedia-button pedia-button-secondary" onclick={() => editSection("core", "fandom")}>Fandom Import / Export</button>
								<hr />
								<button type="button" class="pedia-button pedia-button-danger" onclick={deleteSelectedEntry}>Delete Entry</button>
							</div>
						</details>
					{/if}
					{#each sourceLinks(visibleEntry) as link (link.href)}
						<a class="pedia-button pedia-button-secondary" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
					{/each}
				</div>
			</div>

			<article class="pedia-wiki">
				<header class="pedia-wiki-header">
					<div class="pedia-wiki-header-row inline">
						<div class="civ-icon">
							<PediaArtwork src={pediaImageSrc(visibleEntry.presentation.iconImageUrl, visibleEntry)} initials={entryInitials(visibleEntry)} />
						</div>
						<div class="stack quarter">
							<!-- <p class="eyebrow">Entry</p> -->
							<h2 class="section-title">{visibleEntry.title}</h2>
							{#if versionGroup?.scope === "page"}
								<PediaVersionSwitch group={versionGroup} value={versionLabel} onchange={chooseVersion} />
							{/if}
							<PediaInlineText as="p" className="section-copy" text={entryDisplaySummary(visibleEntry)} templateRefs={entryTemplateRefs(visibleEntry)} />
						</div>
					</div>
				</header>


				{#if entryEditorOpen}
					<section class="pedia-editor-panel editor-layout" class:previewing={Boolean(editorPreview)} bind:this={editorPanel}>
						<div class="sticky-editor">
							<div class="pedia-editor-panel-head">
							<div class="stack quarter min-inline-size-0">
								{#if editorPreview}<p class="eyebrow">Preview</p>{:else}<p class="eyebrow">Entry Editor</p>{/if}
								<h3 class="card-title">{selectedEntry.title}{editingVersion ? " · " + editingVersion : ""}</h3>
								<span role="status" class="editor-state" class:dirty={editorDirty}>
									{editorSaving ? "Saving…" : editorDirty ? "Unsaved changes" : entrySavedAt ? "Saved " + statusTimestampText(entrySavedAt) : "No changes"}
								</span>
							</div>

							<div class="pedia-entry-editor-button-row">
								{#if !editorPreview}
								<div class="pedia-view-switch pedia-entry-editor-switch" role="tablist" aria-label="Entry editor modes">
									<button
										type="button"
										class={`pedia-view-chip ${entryEditorMode === "form" ? "is-active" : ""}`}
										role="tab"
										aria-selected={entryEditorMode === "form"}
										onclick={() => setEntryEditorMode("form")}
									>
										Form
									</button>
									<button
										type="button"
										class={`pedia-view-chip ${entryEditorMode === "json" ? "is-active" : ""}`}
										role="tab"
										aria-selected={entryEditorMode === "json"}
										onclick={() => setEntryEditorMode("json")}
									>
										JSON
									</button>
									<button type="button" class="pedia-view-chip" class:is-active={entryEditorMode === "fandom"}
										role="tab" aria-selected={entryEditorMode === "fandom"} onclick={() => setEntryEditorMode("fandom")}>Fandom</button>
								</div>
								{/if}
								<button type="button" class="pedia-button pedia-button-secondary" disabled={editorSaving || (!editorPreview && editorErrors.length > 0)}
									onclick={previewEditedEntry}>{editorPreview ? "Back to editor" : "Preview Edits"}</button>
								<button type="button" class="pedia-button" disabled={editorSaving || !editorDirty || editorErrors.length > 0} onclick={saveEditedEntryToProject}>Save Edits</button>
								<button type="button" class="pedia-button pedia-button-secondary" disabled={editorSaving} onclick={closeEntryEditor}>Close Editor</button>
							</div>
							</div>
							{#if entryStatus && !entrySavedAt}<p class="pedia-status" role="status">{entryStatus}</p>{/if}
							{#if editorErrors.length}
								<div class="field-alert" role="alert">
									<button type="button" onclick={() => focusError(editorErrors[0])}>{editorErrors[0].message}</button>
									{#if editorErrors.length > 1}<span>+{editorErrors.length - 1} more</span>{/if}
								</div>
							{/if}
						</div>
						{#if !editorPreview}
						<div class="editor-content" inert={editorSaving}>
						{#if entryEditorMode === "fandom"}
							<div class="pedia-editor-panel-head">
								<div class="stack quarter min-inline-size-0">
									<p class="eyebrow">Fandom Export</p>
									<h3 class="card-title">Draft wiki markup</h3>
									<p class="card-copy">Copy this draft to Fandom, or import wiki source and choose which changes to bring back.</p>
								</div>
								<div class="pedia-entry-editor-button-row">
									<button type="button" class="pedia-button pedia-button-secondary" onclick={downloadFandomWikiExport}>Download Wiki Markup</button>
									<button type="button" class="pedia-button pedia-button-secondary" onclick={copyFandomMarkup}>Copy Markup</button>
								</div>
							</div>
							<div class="pedia-preview-grid">
								<label class="pedia-preview-panel stack half">
									<span class="eyebrow">Fandom Wiki Output</span>
									<textarea rows="20" readonly wrap="off">{fandomWikiExportText}</textarea>
								</label>
								<div class="pedia-preview-panel stack half">
									<div class="inline between flex-wrap half align-center">
										<span class="eyebrow">Reimport Fandom</span>
										<button type="button" class="pedia-button pedia-button-secondary" disabled={fandomWikiImportBusy} onclick={() => fandomFileInput?.click()}>Open Wiki File</button>
										<input class="pedia-hidden-input" type="file" accept=".wiki,.wikitext,.txt" bind:this={fandomFileInput} onchange={loadFandomMarkup} />
										<button type="button" class="pedia-button pedia-button-secondary" onclick={previewFandomReimport} disabled={fandomWikiImportBusy || !fandomWikiImportInput.trim()}>
											Preview changes
										</button>
									</div>
									<textarea
										rows="20"
										wrap="off"
										aria-label="Fandom markup to reimport"
										bind:value={fandomWikiImportInput}
										oninput={clearReimportPreview}
										placeholder="Paste updated fandom wiki markup here to update this CMC pedia entry."
										disabled={fandomWikiImportBusy}
									></textarea>
									{#if fandomWikiImportStatus}
										<p class="pedia-status" role="status">{fandomWikiImportStatus}</p>
									{/if}
								</div>
							</div>
							{#if fandomWikiReview}
								{#key fandomWikiReview}
									<FandomReimportReview changes={fandomWikiReview.changes} busy={fandomWikiImportBusy} canApply={canEdit}
										onapply={applyFandomReimport} oncancel={clearReimportPreview} />
								{/key}
							{/if}
						{:else if entryEditorMode === "form" && entryFormDraft}
							<div class="pedia-entry-form">
								<div class="pedia-entry-form-nav" role="tablist" aria-label="Entry form sections">
									<button
										type="button"
										class:is-active={entryEditorSection === "core"}
										class="pedia-entry-form-nav-button"
										role="tab"
										aria-selected={entryEditorSection === "core"}
										onclick={() => (entryEditorSection = "core")}
									>
										<span class="eyebrow">Core</span>
										<strong class="card-title">Basics, Identity, Links</strong>
									</button>
									<button
										type="button"
										class:is-active={entryEditorSection === "lore"}
										class="pedia-entry-form-nav-button"
										role="tab"
										aria-selected={entryEditorSection === "lore"}
										onclick={() => (entryEditorSection = "lore")}
									>
										<span class="eyebrow">Lore</span>
										<strong class="card-title">Overview and Dawn of Man</strong>
									</button>
									<button
										type="button"
										class:is-active={entryEditorSection === "uniques"}
										class="pedia-entry-form-nav-button"
										role="tab"
										aria-selected={entryEditorSection === "uniques"}
										onclick={() => (entryEditorSection = "uniques")}
									>
										<span class="eyebrow">Uniques</span>
										<strong class="card-title">{entryFormDraft.uniques.length} Current Unique{entryFormDraft.uniques.length === 1 ? "" : "s"}</strong>
									</button>

									<button
										type="button"
										class:is-active={entryEditorSection === "lists"}
										class="pedia-entry-form-nav-button"
										role="tab"
										aria-selected={entryEditorSection === "lists"}
										onclick={() => (entryEditorSection = "lists")}
									>
										<span class="eyebrow">Named Lists</span>
										<strong class="card-title">City Lists and Spy Lists</strong>
									</button>
									<button
										type="button"
										class:is-active={entryEditorSection === "credits"}
										class="pedia-entry-form-nav-button"
										role="tab"
										aria-selected={entryEditorSection === "credits"}
										onclick={() => (entryEditorSection = "credits")}
									>
										<span class="eyebrow">Misc. Extras</span>
										<strong class="card-title">Credits, Music, Support</strong>
									</button>
								</div>
								<div class="pedia-entry-form-panel">
									{#if entryEditorSection === "core"}
										<div class="pedia-entry-form-body stack">
											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow">Title</span>
													<input class="pedia-field" type="text" data-field={"title"} aria-invalid={editorErrors.some(error => error.field === "title")} bind:value={entryFormDraft.title} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Leader</span>
													<input class="pedia-field" type="text" data-field={"leader"} aria-invalid={editorErrors.some(error => error.field === "leader")} bind:value={entryFormDraft.leader} />
												</label>
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Authors</span><span class="pedia-entry-form-field-hint">1 per line</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="3"
														bind:value={entryFormDraft.authorsText}
														placeholder="One author per line"
													></textarea>
												</label>
											</div>
											<label class="stack quarter pedia-inline-icon-target">
												<span class="pedia-entry-form-label-row"><span class="eyebrow">Summary</span><span class="pedia-entry-form-field-hint">Type <code>{"{{"}</code> or <code>[ICON_</code> to find an icon</span></span>
												<textarea
													class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
													rows="3"
													bind:value={entryFormDraft.summary}
													placeholder="Short catalog summary."
													onfocus={(event) => syncInlineIconPopover("summary", "Summary", event)}
													oninput={(event) => syncInlineIconPopover("summary", "Summary", event)}
													onkeyup={(event) => syncInlineIconPopover("summary", "Summary", event)}
													onmouseup={(event) => syncInlineIconPopover("summary", "Summary", event)}
													onkeydown={(event) => handleInlineIconKeydown("summary", "Summary", event)}
													onblur={closeInlineIconPopover}
												></textarea>
												<PediaInlineIconAutocomplete
													visible={activeInlineIconFieldKey === "summary" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
													options={inlineIconOptions}
													fieldLabel="Summary"
													fieldValue={inlineIconFieldValue("summary")}
													activeIndex={inlineIconActiveIndex}
													onSelect={insertInlineIcon}
												/>
											</label>

											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow">Wiki Page Title</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.wikiPageTitle} />
												</label>
												<!-- <label class="stack quarter">
													<span class="eyebrow">Version</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.version} />
												</label> -->
												<label class="stack quarter">
													<span class="eyebrow">Wiki URL</span>
													<input class="pedia-field" type="url" data-field={"wikiUrl"} aria-invalid={editorErrors.some(error => error.field === "wikiUrl")} bind:value={entryFormDraft.wikiUrl} placeholder="https://…" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Workshop URL</span>
													<input class="pedia-field" type="url" data-field={"workshopUrl"} aria-invalid={editorErrors.some(error => error.field === "workshopUrl")} bind:value={entryFormDraft.workshopUrl} placeholder="https://…" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Direct URL</span>
													<input class="pedia-field" type="url" data-field={"directDownload"} aria-invalid={editorErrors.some(error => error.field === "directDownload")} bind:value={entryFormDraft.directDownload} placeholder="https://…" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Last Updated</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.lastUpdated} />
												</label>
												<!-- <label class="stack quarter">
													<span class="eyebrow">Mod Folder</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.modFolderName} />
												</label> -->
											</div>

											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow">Capital</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.capital} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Empire</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.empireName} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Culture</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.culture} />
												</label>

												<!-- <label class="stack quarter">
													<span class="eyebrow">Bias</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.bias} />
												</label> -->
												<label class="stack quarter">
													<span class="eyebrow">Adjectives</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.adjectives} />
												</label>
												<!-- <label class="stack quarter">
												<span class="eyebrow">Map Labels Language</span>
												<input class="pedia-field" type="text" bind:value={entryFormDraft.mapLabelsLanguage} />
											</label> -->
											</div>
											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Religions</span><span class="pedia-entry-form-field-hint">1 per line</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="3"
														bind:value={entryFormDraft.religionText}
														placeholder="One religion per line"
													></textarea>
												</label>
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Government</span><span class="pedia-entry-form-field-hint">1 per line</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="3"
														bind:value={entryFormDraft.governmentText}
														placeholder="One government per line"
													></textarea>
												</label>
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"
														><span class="eyebrow">Required Content</span><span class="pedia-entry-form-field-hint">1 per line</span></span
													>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="3"
														bind:value={entryFormDraft.requiredContentText}
														placeholder="One requirement per line"
													></textarea>
												</label>
											</div>

											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Icon Asset</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.iconImage} placeholder="MyCivAtlas256.dds" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Icon Image URL</span>
													<span class="art-field">
														<input class="pedia-field" type="url" data-field={"iconImageUrl"} aria-invalid={editorErrors.some(error => error.field === "iconImageUrl")} bind:value={entryFormDraft.iconImageUrl} placeholder="https://…" />
														{#if entryFormDraft.iconImageUrl}<span class="art-thumb"><PediaArtwork src={entryFormDraft.iconImageUrl} thumbnail /></span>{/if}
													</span>
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Map Asset</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.mapImage} placeholder="MyCivMap.dds" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Map Image URL</span>
													<span class="art-field">
														<input class="pedia-field" type="url" data-field={"mapImageUrl"} aria-invalid={editorErrors.some(error => error.field === "mapImageUrl")} bind:value={entryFormDraft.mapImageUrl} placeholder="https://…" />
														{#if entryFormDraft.mapImageUrl}<span class="art-thumb"><PediaArtwork src={entryFormDraft.mapImageUrl} thumbnail /></span>{/if}
													</span>
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Map Caption</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.mapImageCaption} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Leaderscene Asset</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.leaderSceneImage} placeholder="MyCivDOM.dds" />
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Leaderscene URL</span>
													<span class="art-field">
														<input class="pedia-field" type="url" data-field={"leaderSceneImageUrl"} aria-invalid={editorErrors.some(error => error.field === "leaderSceneImageUrl")} bind:value={entryFormDraft.leaderSceneImageUrl} placeholder="https://…" />
														{#if entryFormDraft.leaderSceneImageUrl}<span class="art-thumb"><PediaArtwork src={entryFormDraft.leaderSceneImageUrl} thumbnail /></span>{/if}
													</span>
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Leaderscene Credit</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.leaderSceneArtCredit} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Background Color</span>
													<div class="pedia-color-field">
														<div class="pedia-color-picker-row">
															<div class="pedia-color-swatch-control relative overflow-hidden">
																<input
																	type="color"
																	value={colorInputValue(entryFormDraft.backgroundColor, "#7E2222")}
																	oninput={(event) => updateEntryFormColor("backgroundColor", event.currentTarget.value)}
																	onchange={(event) => updateEntryFormColor("backgroundColor", event.currentTarget.value)}
																	aria-label="Entry background color"
																/>
																<span class="pedia-color-preview" style={`--preview:${colorDisplay(entryFormDraft.backgroundColor, "#7E2222").hex}`} aria-hidden="true"
																></span>
															</div>
															<input
																class="pedia-field pedia-color-hex-input uppercase"
																type="text"
																inputmode="text"
																spellcheck="false"
																data-field="backgroundColor" aria-invalid={editorErrors.some(error => error.field === "backgroundColor")} bind:value={entryFormDraft.backgroundColor}
																placeholder="#7E2222"
																oninput={(event) => updateEntryFormColor("backgroundColor", event.currentTarget.value)}
															/>
														</div>
													</div>
												</label>
												<label class="stack quarter">
													<span class="eyebrow text-nowrap">Icon Color</span>
													<div class="pedia-color-field">
														<div class="pedia-color-picker-row">
															<div class="pedia-color-swatch-control relative overflow-hidden">
																<input
																	type="color"
																	value={colorInputValue(entryFormDraft.iconColor, "#FAD587")}
																	oninput={(event) => updateEntryFormColor("iconColor", event.currentTarget.value)}
																	onchange={(event) => updateEntryFormColor("iconColor", event.currentTarget.value)}
																	aria-label="Entry icon color"
																/>
																<span class="pedia-color-preview" style={`--preview:${colorDisplay(entryFormDraft.iconColor, "#FAD587").hex}`} aria-hidden="true"
																></span>
															</div>
															<input
																class="pedia-field pedia-color-hex-input uppercase"
																type="text"
																inputmode="text"
																spellcheck="false"
																data-field="iconColor" aria-invalid={editorErrors.some(error => error.field === "iconColor")} bind:value={entryFormDraft.iconColor}
																placeholder="#FAD587"
																oninput={(event) => updateEntryFormColor("iconColor", event.currentTarget.value)}
															/>
														</div>
													</div>
												</label>
											</div>
										</div>
									{:else if entryEditorSection === "lore"}
										<div class="pedia-entry-form-body stack">
											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow">Civilization Overview Title</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.overviewCivilizationTitle} />
												</label>
												<label class="stack quarter">
													<span class="eyebrow">Leader Overview Title</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.overviewLeaderTitle} />
												</label>
											</div>
											<label class="stack quarter pedia-inline-icon-target">
												<span class="pedia-entry-form-label-row"
													><span class="eyebrow">Civilization Overview</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
												>
												<textarea
													class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
													rows="4"
													bind:value={entryFormDraft.overviewCivilizationBody}
													onfocus={(event) => syncInlineIconPopover("overviewCivilizationBody", "Civilization Overview", event)}
													oninput={(event) => syncInlineIconPopover("overviewCivilizationBody", "Civilization Overview", event)}
													onkeyup={(event) => syncInlineIconPopover("overviewCivilizationBody", "Civilization Overview", event)}
													onmouseup={(event) => syncInlineIconPopover("overviewCivilizationBody", "Civilization Overview", event)}
													onkeydown={(event) => handleInlineIconKeydown("overviewCivilizationBody", "Civilization Overview", event)}
													onblur={closeInlineIconPopover}
												></textarea>
												<PediaInlineIconAutocomplete
													visible={activeInlineIconFieldKey === "overviewCivilizationBody" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
													options={inlineIconOptions}
													fieldLabel="Civilization Overview"
													fieldValue={inlineIconFieldValue("overviewCivilizationBody")}
													activeIndex={inlineIconActiveIndex}
													onSelect={insertInlineIcon}
												/>
											</label>
											<label class="stack quarter pedia-inline-icon-target">
												<span class="pedia-entry-form-label-row"
													><span class="eyebrow">Leader Overview</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
												>
												<textarea
													class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
													rows="4"
													bind:value={entryFormDraft.overviewLeaderBody}
													onfocus={(event) => syncInlineIconPopover("overviewLeaderBody", "Leader Overview", event)}
													oninput={(event) => syncInlineIconPopover("overviewLeaderBody", "Leader Overview", event)}
													onkeyup={(event) => syncInlineIconPopover("overviewLeaderBody", "Leader Overview", event)}
													onmouseup={(event) => syncInlineIconPopover("overviewLeaderBody", "Leader Overview", event)}
													onkeydown={(event) => handleInlineIconKeydown("overviewLeaderBody", "Leader Overview", event)}
													onblur={closeInlineIconPopover}
												></textarea>
												<PediaInlineIconAutocomplete
													visible={activeInlineIconFieldKey === "overviewLeaderBody" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
													options={inlineIconOptions}
													fieldLabel="Leader Overview"
													fieldValue={inlineIconFieldValue("overviewLeaderBody")}
													activeIndex={inlineIconActiveIndex}
													onSelect={insertInlineIcon}
												/>
											</label>
											<label class="stack quarter pedia-inline-icon-target">
												<span class="pedia-entry-form-label-row"
													><span class="eyebrow">Dawn Blessing</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
												>
												<textarea
													class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
													rows="4"
													bind:value={entryFormDraft.dawnBlessing}
													onfocus={(event) => syncInlineIconPopover("dawnBlessing", "Dawn Blessing", event)}
													oninput={(event) => syncInlineIconPopover("dawnBlessing", "Dawn Blessing", event)}
													onkeyup={(event) => syncInlineIconPopover("dawnBlessing", "Dawn Blessing", event)}
													onmouseup={(event) => syncInlineIconPopover("dawnBlessing", "Dawn Blessing", event)}
													onkeydown={(event) => handleInlineIconKeydown("dawnBlessing", "Dawn Blessing", event)}
													onblur={closeInlineIconPopover}
												></textarea>
												<PediaInlineIconAutocomplete
													visible={activeInlineIconFieldKey === "dawnBlessing" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
													options={inlineIconOptions}
													fieldLabel="Dawn Blessing"
													fieldValue={inlineIconFieldValue("dawnBlessing")}
													activeIndex={inlineIconActiveIndex}
													onSelect={insertInlineIcon}
												/>
											</label>
											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter pedia-inline-icon-target">
													<span class="pedia-entry-form-label-row"
														><span class="eyebrow">Introduction</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
													>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
														rows="3"
														bind:value={entryFormDraft.dawnIntroduction}
														onfocus={(event) => syncInlineIconPopover("dawnIntroduction", "Introduction", event)}
														oninput={(event) => syncInlineIconPopover("dawnIntroduction", "Introduction", event)}
														onkeyup={(event) => syncInlineIconPopover("dawnIntroduction", "Introduction", event)}
														onmouseup={(event) => syncInlineIconPopover("dawnIntroduction", "Introduction", event)}
														onkeydown={(event) => handleInlineIconKeydown("dawnIntroduction", "Introduction", event)}
														onblur={closeInlineIconPopover}
													></textarea>
													<PediaInlineIconAutocomplete
														visible={activeInlineIconFieldKey === "dawnIntroduction" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
														options={inlineIconOptions}
														fieldLabel="Introduction"
														fieldValue={inlineIconFieldValue("dawnIntroduction")}
														activeIndex={inlineIconActiveIndex}
														onSelect={insertInlineIcon}
													/>
												</label>
												<label class="stack quarter pedia-inline-icon-target">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Defeat</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
														rows="3"
														bind:value={entryFormDraft.dawnDefeat}
														onfocus={(event) => syncInlineIconPopover("dawnDefeat", "Defeat", event)}
														oninput={(event) => syncInlineIconPopover("dawnDefeat", "Defeat", event)}
														onkeyup={(event) => syncInlineIconPopover("dawnDefeat", "Defeat", event)}
														onmouseup={(event) => syncInlineIconPopover("dawnDefeat", "Defeat", event)}
														onkeydown={(event) => handleInlineIconKeydown("dawnDefeat", "Defeat", event)}
														onblur={closeInlineIconPopover}
													></textarea>
													<PediaInlineIconAutocomplete
														visible={activeInlineIconFieldKey === "dawnDefeat" && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
														options={inlineIconOptions}
														fieldLabel="Defeat"
														fieldValue={inlineIconFieldValue("dawnDefeat")}
														activeIndex={inlineIconActiveIndex}
														onSelect={insertInlineIcon}
													/>
												</label>
											</div>
										</div>
									{:else if entryEditorSection === "uniques"}
										<div class="pedia-entry-form-body stack half">
											{#if versionGroup?.scope === "uniques"}
												<PediaVersionSwitch group={versionGroup} value={editingVersion} onchange={chooseVersion} />
											{/if}
											<button type="button" class="pedia-button pedia-button-secondary" onclick={addEntryFormUnique}>Add Unique</button>

											{#if entryFormDraft.uniques.length}
												<div class="stack half">
													{#each entryFormDraft.uniques as unique, index (`entry-form-unique-${index}`)}
														<article class="pedia-entry-form-subcard stack half">
															<div class="inline between half align-start">
																<div class="stack quarter">
																	<p class="eyebrow">Unique {index + 1}</p>
																	<strong class="card-title">{unique.name || unique.slot || "New Unique"}</strong>
																</div>
																<button type="button" class="pedia-button pedia-button-secondary" onclick={() => removeEntryFormUnique(index)}>Remove</button>
															</div>
															<div class="pedia-preview-grid pedia-entry-form-grid">
																<label class="stack quarter">
																	<span class="eyebrow">Slot</span>
																	<input class="pedia-field" type="text" bind:value={unique.slot} placeholder="unique ability" />
																</label>
																<label class="stack quarter">
																	<span class="eyebrow">Name</span>
																	<input class="pedia-field" type="text" data-field={"name" + index} aria-invalid={editorErrors.some(error => error.field === "name" + index)} bind:value={unique.name} />
																</label>
																<label class="stack quarter">
																	<span class="eyebrow">Replaces</span>
																	<input class="pedia-field" type="text" bind:value={unique.replaces} placeholder="Knight or Knight | Cuirassier" />
																</label>
															</div>
															<div class="pedia-preview-grid pedia-entry-form-grid">
																<label class="stack quarter">
																	<span class="eyebrow">Art File</span>
																	<input class="pedia-field" type="text" bind:value={unique.art} />
																</label>
																<label class="stack quarter">
																	<span class="eyebrow">Art URL</span>
																	<span class="art-field">
																		<input class="pedia-field" type="url" data-field={"artUrl" + index} aria-invalid={editorErrors.some(error => error.field === "artUrl" + index)} bind:value={unique.artUrl} placeholder="https://…" />
																		{#if unique.artUrl}<span class="art-thumb"><PediaArtwork src={unique.artUrl} alternate={uniquePortrait(unique, entryPath(selectedEntry))} thumbnail /></span>{/if}
																	</span>
																</label>
																<label class="stack quarter">
																	<span class="eyebrow">Art Credit</span>
																	<input class="pedia-field" type="text" bind:value={unique.artCredit} />
																</label>
															</div>
															<label class="stack quarter pedia-inline-icon-target">
																<span class="pedia-entry-form-label-row"
																	><span class="eyebrow">Body</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
																>
																<textarea
																	class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
																	rows="4"
																	bind:value={unique.body}
																	onfocus={(event) => syncInlineIconPopover(`unique:${index}:body`, `Unique ${index + 1} Body`, event)}
																	oninput={(event) => syncInlineIconPopover(`unique:${index}:body`, `Unique ${index + 1} Body`, event)}
																	onkeyup={(event) => syncInlineIconPopover(`unique:${index}:body`, `Unique ${index + 1} Body`, event)}
																	onmouseup={(event) => syncInlineIconPopover(`unique:${index}:body`, `Unique ${index + 1} Body`, event)}
																	onkeydown={(event) => handleInlineIconKeydown(`unique:${index}:body`, `Unique ${index + 1} Body`, event)}
																	onblur={closeInlineIconPopover}
																></textarea>
																<PediaInlineIconAutocomplete
																	visible={activeInlineIconFieldKey === `unique:${index}:body` && inlineIconOptions.length > 0 && inlineIconPopoverStart >= 0}
																	options={inlineIconOptions}
																	fieldLabel={`Unique ${index + 1} Body`}
																	fieldValue={inlineIconFieldValue(`unique:${index}:body`)}
																	activeIndex={inlineIconActiveIndex}
																	onSelect={insertInlineIcon}
																/>
															</label>
															<div class="pedia-preview-grid pedia-entry-form-grid">
																<label class="stack quarter pedia-inline-icon-target">
																	<span class="pedia-entry-form-label-row"
																		><span class="eyebrow">Bullets</span><span class="pedia-entry-form-field-hint">1 per line</span></span
																	>
																	<textarea
																		class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
																		rows="3"
																		bind:value={unique.bulletsText}
																		placeholder="One bullet per line"
																		onfocus={(event) => syncInlineIconPopover(`unique:${index}:bulletsText`, `Unique ${index + 1} Bullets`, event)}
																		oninput={(event) => syncInlineIconPopover(`unique:${index}:bulletsText`, `Unique ${index + 1} Bullets`, event)}
																		onkeyup={(event) => syncInlineIconPopover(`unique:${index}:bulletsText`, `Unique ${index + 1} Bullets`, event)}
																		onmouseup={(event) => syncInlineIconPopover(`unique:${index}:bulletsText`, `Unique ${index + 1} Bullets`, event)}
																		onkeydown={(event) => handleInlineIconKeydown(`unique:${index}:bulletsText`, `Unique ${index + 1} Bullets`, event)}
																		onblur={closeInlineIconPopover}
																	></textarea>
																	<PediaInlineIconAutocomplete
																		visible={activeInlineIconFieldKey === `unique:${index}:bulletsText` &&
																			inlineIconOptions.length > 0 &&
																			inlineIconPopoverStart >= 0}
																		options={inlineIconOptions}
																		fieldLabel={`Unique ${index + 1} Bullets`}
																		fieldValue={inlineIconFieldValue(`unique:${index}:bulletsText`)}
																		activeIndex={inlineIconActiveIndex}
																		onSelect={insertInlineIcon}
																	/>
																</label>
																<label class="stack quarter pedia-inline-icon-target">
																	<span class="pedia-entry-form-label-row"
																		><span class="eyebrow">Footnotes</span><span class="pedia-entry-form-field-hint">1 per line</span></span
																	>
																	<textarea
																		class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
																		rows="3"
																		bind:value={unique.footnotesText}
																		placeholder="One note per line"
																		onfocus={(event) => syncInlineIconPopover(`unique:${index}:footnotesText`, `Unique ${index + 1} Footnotes`, event)}
																		oninput={(event) => syncInlineIconPopover(`unique:${index}:footnotesText`, `Unique ${index + 1} Footnotes`, event)}
																		onkeyup={(event) => syncInlineIconPopover(`unique:${index}:footnotesText`, `Unique ${index + 1} Footnotes`, event)}
																		onmouseup={(event) => syncInlineIconPopover(`unique:${index}:footnotesText`, `Unique ${index + 1} Footnotes`, event)}
																		onkeydown={(event) => handleInlineIconKeydown(`unique:${index}:footnotesText`, `Unique ${index + 1} Footnotes`, event)}
																		onblur={closeInlineIconPopover}
																	></textarea>
																	<PediaInlineIconAutocomplete
																		visible={activeInlineIconFieldKey === `unique:${index}:footnotesText` &&
																			inlineIconOptions.length > 0 &&
																			inlineIconPopoverStart >= 0}
																		options={inlineIconOptions}
																		fieldLabel={`Unique ${index + 1} Footnotes`}
																		fieldValue={inlineIconFieldValue(`unique:${index}:footnotesText`)}
																		activeIndex={inlineIconActiveIndex}
																		onSelect={insertInlineIcon}
																	/>
																</label>
															</div>
															<div class="pedia-preview-grid pedia-entry-form-grid">
																<label class="stack quarter pedia-inline-icon-target">
																	<span class="pedia-entry-form-label-row"
																		><span class="eyebrow">Civilopedia</span><span class="pedia-entry-form-field-hint">line breaks kept</span></span
																	>
																	<textarea
																		class="pedia-field pedia-textarea-compact pedia-textarea-multiline"
																		rows="4"
																		bind:value={unique.civilopedia}
																		onfocus={(event) => syncInlineIconPopover(`unique:${index}:civilopedia`, `Unique ${index + 1} Civilopedia`, event)}
																		oninput={(event) => syncInlineIconPopover(`unique:${index}:civilopedia`, `Unique ${index + 1} Civilopedia`, event)}
																		onkeyup={(event) => syncInlineIconPopover(`unique:${index}:civilopedia`, `Unique ${index + 1} Civilopedia`, event)}
																		onmouseup={(event) => syncInlineIconPopover(`unique:${index}:civilopedia`, `Unique ${index + 1} Civilopedia`, event)}
																		onkeydown={(event) => handleInlineIconKeydown(`unique:${index}:civilopedia`, `Unique ${index + 1} Civilopedia`, event)}
																		onblur={closeInlineIconPopover}
																	></textarea>
																	<PediaInlineIconAutocomplete
																		visible={activeInlineIconFieldKey === `unique:${index}:civilopedia` &&
																			inlineIconOptions.length > 0 &&
																			inlineIconPopoverStart >= 0}
																		options={inlineIconOptions}
																		fieldLabel={`Unique ${index + 1} Civilopedia`}
																		fieldValue={inlineIconFieldValue(`unique:${index}:civilopedia`)}
																		activeIndex={inlineIconActiveIndex}
																		onSelect={insertInlineIcon}
																	/>
																</label>
															</div>
														</article>
													{/each}
												</div>
											{:else}
												<p class="card-copy">No uniques added yet.</p>
											{/if}
										</div>
									{:else if entryEditorSection === "credits"}
										<div class="pedia-entry-form-body stack">
											<div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Credits</span><span class="pedia-entry-form-field-hint">Name | Role</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="4"
														bind:value={entryFormDraft.creditsText}
														placeholder="Name | Role"
													></textarea>
												</label>
												<label class="stack quarter">
													<span class="pedia-entry-form-label-row"><span class="eyebrow">Categories</span><span class="pedia-entry-form-field-hint">1 per line</span></span>
													<textarea
														class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
														rows="4"
														bind:value={entryFormDraft.categoriesText}
														placeholder="One category per line"
													></textarea>
												</label>
											</div>
											<!-- <div class="pedia-preview-grid pedia-entry-form-grid">
												<label class="stack quarter">
													<span class="eyebrow">Nav Template</span>
													<input class="pedia-field" type="text" bind:value={entryFormDraft.navTemplate} />
												</label>
											</div> -->
											<div class="pedia-entry-form-subcard stack half">
												<p class="eyebrow">Peace Theme</p>
												<div class="pedia-preview-grid pedia-entry-form-grid">
													<label class="stack quarter">
														<span class="eyebrow">Title</span>
														<input class="pedia-field" type="text" bind:value={entryFormDraft.musicPeaceTitle} />
													</label>
													<label class="stack quarter">
														<span class="eyebrow">Credit</span>
														<input class="pedia-field" type="text" bind:value={entryFormDraft.musicPeaceCredit} />
													</label>
													<label class="stack quarter">
														<span class="eyebrow">URL</span>
														<input class="pedia-field" type="url" data-field={"musicPeaceUrl"} aria-invalid={editorErrors.some(error => error.field === "musicPeaceUrl")} bind:value={entryFormDraft.musicPeaceUrl} placeholder="https://…" />
													</label>
												</div>
											</div>
											<div class="pedia-entry-form-subcard stack half">
												<p class="eyebrow">War Theme</p>
												<div class="pedia-preview-grid pedia-entry-form-grid">
													<label class="stack quarter">
														<span class="eyebrow">Title</span>
														<input class="pedia-field" type="text" bind:value={entryFormDraft.musicWarTitle} />
													</label>
													<label class="stack quarter">
														<span class="eyebrow">Credit</span>
														<input class="pedia-field" type="text" bind:value={entryFormDraft.musicWarCredit} />
													</label>
													<label class="stack quarter">
														<span class="eyebrow">URL</span>
														<input class="pedia-field" type="url" data-field={"musicWarUrl"} aria-invalid={editorErrors.some(error => error.field === "musicWarUrl")} bind:value={entryFormDraft.musicWarUrl} placeholder="https://…" />
													</label>
												</div>
											</div>
											<div class="pedia-entry-form-toggle-grid">
												{#each Object.entries(MOD_SUPPORT_LABELS) as [key, label] (`support-${key}`)}
													<label class="pedia-entry-form-toggle">
														<input type="checkbox" bind:checked={entryFormDraft.modSupport[key]} />
														<span>{label}</span>
													</label>
												{/each}
											</div>
										</div>
									{:else if entryEditorSection === "lists"}
										<div class="pedia-entry-form-body stack half">
											<button type="button" class="pedia-button pedia-button-secondary" onclick={addEntryFormNameList}>Add List</button>

											{#if entryFormDraft.nameLists.length}
												<div class="stack">
													{#each entryFormDraft.nameLists as list, index (`entry-form-list-${index}`)}
														<article class="pedia-entry-form-subcard stack half">
															<div class="inline between half align-start">
																<div class="stack quarter">
																	<p class="eyebrow">List {index + 1}</p>
																	<strong class="card-title">{list.title || "Untitled List"}</strong>
																</div>
																<button type="button" class="pedia-button pedia-button-secondary" onclick={() => removeEntryFormNameList(index)}>Remove</button>
															</div>
															<div class="pedia-preview-grid pedia-entry-form-grid">
																<label class="stack quarter">
																	<span class="eyebrow">List Title</span>
																	<input class="pedia-field" type="text" bind:value={list.title} placeholder="City List" />
																</label>
																<label class="stack quarter">
																	<span class="pedia-entry-form-label-row"
																		><span class="eyebrow">Items</span><span class="pedia-entry-form-field-hint">1 per line</span></span
																	>
																	<textarea
																		class="pedia-field pedia-textarea-compact pedia-textarea-multiline pedia-textarea-list"
																		rows="4"
																		bind:value={list.itemsText}
																		placeholder="Karakorum&#10;Beshbalik&#10;Almalik"
																	></textarea>
																</label>
															</div>
														</article>
													{/each}
												</div>
											{:else}
												<p class="card-copy">No lists added yet.</p>
											{/if}
										</div>
									{/if}
								</div>
							</div>
						{:else}
							<label class="stack half">
								<span class="eyebrow">Entry JSON</span>
								<textarea class="pedia-json-editor" bind:value={entryEditorDraft} rows="22" spellcheck="false"></textarea>
							</label>
						{/if}
						</div>
						{/if}
					</section>
				{/if}

				<div class="pedia-wiki-layout">
					<div class="pedia-wiki-main">
						<section class="pedia-wiki-section" id="overview">
							<div class="section-heading"><h3 class="section-title">Overview</h3>{@render editLink("lore", "Overview")}</div>
							<div class="pedia-copy-grid">
								<article class="pedia-copy-card">
									<strong class="card-title">{visibleEntry.overview.civilization.title || visibleEntry.title}</strong>
									{#if proseNeedsDisclosure(visibleEntry.overview.civilization.body)}
										<details class="pedia-prose-disclosure">
											<summary class="pedia-prose-summary">
												<PediaInlineText
													as="span"
													className="card-copy pedia-prose-clamp"
													text={sanitizePediaProse(visibleEntry.overview.civilization.body)}
													templateRefs={entryTemplateRefs(visibleEntry)}
												/>
												<span class="pedia-prose-toggle-row">
													<span class="pedia-prose-toggle-more">More</span>
													<span class="pedia-prose-toggle-less">Less</span>
													<span class="pedia-prose-toggle-icon" aria-hidden="true">▾</span>
												</span>
											</summary>
											<div class="pedia-prose-expanded">
												<div class="pedia-prose-paragraphs">
													{#each proseParagraphs(visibleEntry.overview.civilization.body) as paragraph, index (`${visibleEntry.id}-overview-civ-${index}`)}
														<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
													{/each}
												</div>
											</div>
										</details>
									{:else}
										<div class="pedia-prose-paragraphs">
											{#if proseParagraphs(visibleEntry.overview.civilization.body).length}
												{#each proseParagraphs(visibleEntry.overview.civilization.body) as paragraph, index (`${visibleEntry.id}-overview-civ-short-${index}`)}
													<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
												{/each}
											{:else}
												<p class="card-copy">No civilization overview yet.</p>
											{/if}
										</div>
									{/if}
								</article>
								<article class="pedia-copy-card">
									<strong class="card-title">{visibleEntry.leader}</strong>
									{#if proseNeedsDisclosure(visibleEntry.overview.leader.body)}
										<details class="pedia-prose-disclosure">
											<summary class="pedia-prose-summary">
												<PediaInlineText
													as="span"
													className="card-copy pedia-prose-clamp"
													text={sanitizePediaProse(visibleEntry.overview.leader.body)}
													templateRefs={entryTemplateRefs(visibleEntry)}
												/>
												<span class="pedia-prose-toggle-row">
													<span class="pedia-prose-toggle-more">More</span>
													<span class="pedia-prose-toggle-less">Less</span>
													<span class="pedia-prose-toggle-icon" aria-hidden="true">▾</span>
												</span>
											</summary>
											<div class="pedia-prose-expanded">
												<div class="pedia-prose-paragraphs">
													{#each proseParagraphs(visibleEntry.overview.leader.body) as paragraph, index (`${visibleEntry.id}-overview-leader-${index}`)}
														<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
													{/each}
												</div>
											</div>
										</details>
									{:else}
										<div class="pedia-prose-paragraphs">
											{#if proseParagraphs(visibleEntry.overview.leader.body).length}
												{#each proseParagraphs(visibleEntry.overview.leader.body) as paragraph, index (`${visibleEntry.id}-overview-leader-short-${index}`)}
													<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
												{/each}
											{:else}
												<p class="card-copy">No leader overview yet.</p>
											{/if}
										</div>
									{/if}
								</article>
							</div>
						</section>

						<section class="pedia-wiki-section" id="dawn-of-man">
							<div class="section-heading"><h3 class="section-title">Dawn of Man</h3>{@render editLink("lore", "Dawn of Man")}</div>
							<div class="pedia-dawn-layout inline align-start">
								{#if hasWorkingImage(visibleEntry.presentation?.leaderSceneImageUrl)}
									<figure class="pedia-figure-card">
										<PediaArtwork src={pediaImageSrc(visibleEntry.presentation.leaderSceneImageUrl, visibleEntry)} alt={visibleEntry.title + " leader scene"}
											credit={visibleEntry.presentation.leaderSceneArtCredit} enlarge />
										{#if visibleEntry.presentation.leaderSceneArtCredit}<figcaption>{visibleEntry.presentation.leaderSceneArtCredit}</figcaption>{/if}
									</figure>
								{/if}

								<div class="stack">
									{#if proseNeedsDisclosure(visibleEntry.dawnOfMan.blessing)}
										<details class="pedia-prose-disclosure">
											<summary class="pedia-prose-summary">
												<PediaInlineText
													as="span"
													className="card-copy pedia-prose-clamp"
													text={sanitizePediaProse(visibleEntry.dawnOfMan.blessing)}
													templateRefs={entryTemplateRefs(visibleEntry)}
												/>
												<span class="pedia-prose-toggle-row">
													<span class="pedia-prose-toggle-more">More</span>
													<span class="pedia-prose-toggle-less">Less</span>
													<span class="pedia-prose-toggle-icon" aria-hidden="true">▾</span>
												</span>
											</summary>
											<div class="pedia-prose-expanded">
												<div class="pedia-prose-paragraphs">
													{#each proseParagraphs(visibleEntry.dawnOfMan.blessing) as paragraph, index (`${visibleEntry.id}-dom-${index}`)}
														<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
													{/each}
												</div>
											</div>
										</details>
									{:else}
										<div class="pedia-prose-paragraphs">
											{#if proseParagraphs(visibleEntry.dawnOfMan.blessing).length}
												{#each proseParagraphs(visibleEntry.dawnOfMan.blessing) as paragraph, index (`${visibleEntry.id}-dom-short-${index}`)}
													<PediaInlineText as="p" className="card-copy" text={paragraph} templateRefs={entryTemplateRefs(visibleEntry)} />
												{/each}
											{:else}
												<p class="card-copy">No blessing text yet.</p>
											{/if}
										</div>
									{/if}
									<p class="card-copy">
										<strong>Introduction:</strong>
										<PediaInlineText
											text={sanitizePediaProse(visibleEntry.dawnOfMan.introduction) || "No introduction text yet."}
											templateRefs={entryTemplateRefs(visibleEntry)}
										/>
									</p>
									<p class="card-copy">
										<strong>Defeat:</strong>
										<PediaInlineText text={sanitizePediaProse(visibleEntry.dawnOfMan.defeat) || "No defeat text yet."} templateRefs={entryTemplateRefs(visibleEntry)} />
									</p>
								</div>
							</div>
						</section>

						<section class="pedia-wiki-section" id="unique-attributes">
							<div class="section-heading"><h3 class="section-title">Unique Attributes</h3>{@render editLink("uniques", "Unique Attributes")}</div>
							{#if versionGroup?.scope === "uniques"}
								<PediaVersionSwitch group={versionGroup} value={versionLabel} onchange={chooseVersion} />
							{/if}
							<div class="pedia-unique-list margin-block-start">
								{#each visibleEntry.uniques as unique (`${visibleEntry.id}-${unique.name}-${unique.slot}`)}
									<article class="pedia-unique-row">
										<div class="pedia-unique-figure-stack stack half">
											<div class="pedia-unique-figure">
												<PediaArtwork src={uniquePortrait(unique, entryPath(visibleEntry), true)} alternate={uniquePortrait(unique, entryPath(visibleEntry))}
													alt={unique.name + " artwork"} initials={unique.name.slice(0, 1) || "?"} credit={unique.artCredit} enlarge />
											</div>
											{#if unique.artCredit}
												<p class="card-copy pedia-unique-art-credit">{unique.artCredit}</p>
											{/if}
										</div>

										<div class="pedia-copy-card">
											<div class="pedia-unique-head margin-block-end-half">
												<div class="inline half flex-wrap align-baseline">
													<strong class="card-title text-box-trim">{unique.name}</strong>
													{#if unique.replaces}
														{#each replacementLinks(unique) as link (link.path)}
															<a class="pedia-category-chip pedia-unique-link pedia-replacement-link" href={link.path} onclick={(event) => handleRouteAnchorClick(event, link.path)}>{link.label}</a>
														{:else}
															<strong class="card-copy text-box-trim">({unique.replaces})</strong>
														{/each}
													{/if}
												</div>
												<span class="pedia-unique-slot text-box-trim">{unique.slot || "Unique component"}</span>
											</div>
											<!-- {#if unique.replaces}
												<p class="card-copy"><strong>Replaces:</strong> {unique.replaces}</p>
											{/if} -->
											{#if unique.body}
												<PediaInlineText
													as="p"
													className="card-copy"
													text={sanitizePediaProse(unique.body)}
													templateRefs={entryTemplateRefs(visibleEntry, unique.templateRefs || [])}
												/>
											{/if}
											{#if unique.bullets.length}
												<ul class="pedia-list-copy">
													{#each unique.bullets as bullet (`${unique.name}-${bullet}`)}
														<li><PediaInlineText text={sanitizePediaProse(bullet)} templateRefs={entryTemplateRefs(visibleEntry, unique.templateRefs || [])} /></li>
													{/each}
												</ul>
											{/if}
											{#if unique.civilopedia}
												<details class="pedia-unique-pedia">
													<summary class="pedia-unique-pedia-summary">
														<span>Civilopedia</span>
													</summary>
													<div class="pedia-unique-pedia-body">
														{#each proseParagraphs(unique.civilopedia) as paragraph, index (`${visibleEntry.id}-${unique.name}-pedia-${index}`)}
															<p class="card-copy">{paragraph}</p>
														{/each}
													</div>
												</details>
											{/if}
											{#if unique.footnotes?.length}
												<details class="pedia-unique-pedia">
													<summary class="pedia-unique-pedia-summary">
														<span>Notes{unique.footnotes.length > 1 ? ` (${unique.footnotes.length})` : ""}</span>
													</summary>
													<div class="pedia-unique-pedia-body">
														{#each unique.footnotes as footnote, noteIndex (`${visibleEntry.id}-${unique.name}-footnote-${noteIndex}`)}
															{@const noteLines = uniqueFootnoteLines(footnote)}
															{@const noteBullets = noteLines.filter((line) => /^[-*]/.test(line)).map((line) => line.replace(/^[-*]+\s*/, ""))}
															{@const noteParagraphs = noteLines.filter((line) => !/^[-*]/.test(line))}
															<div class="stack quarter">
																{#each noteParagraphs as paragraph (`${visibleEntry.id}-${unique.name}-footnote-paragraph-${paragraph}`)}
																	<PediaInlineText
																		as="p"
																		className="card-copy"
																		text={paragraph}
																		templateRefs={entryTemplateRefs(visibleEntry, unique.templateRefs || [])}
																	/>
																{/each}
																{#if noteBullets.length}
																	<ul class="pedia-list-copy">
																		{#each noteBullets as bullet (`${visibleEntry.id}-${unique.name}-footnote-bullet-${bullet}`)}
																			<li><PediaInlineText text={bullet} templateRefs={entryTemplateRefs(visibleEntry, unique.templateRefs || [])} /></li>
																		{/each}
																	</ul>
																{/if}
															</div>
														{/each}
													</div>
												</details>
											{/if}
											{#if unresolvedTemplateRefs(entryTemplateRefs(visibleEntry, unique.templateRefs || [])).length}
												<div class="pedia-template-ref-row inline half flex-wrap">
													{#each unresolvedTemplateRefs(entryTemplateRefs(visibleEntry, unique.templateRefs || [])) as reference (`${visibleEntry.id}-${unique.name}-${reference.href}`)}
														<a class="pedia-template-ref" href={reference.href} target="_blank" rel="noreferrer">
															{reference.label}
														</a>
													{/each}
												</div>
											{/if}
										</div>
									</article>
								{/each}
							</div>
						</section>

						<div class="pedia-entry-support-grid inline align-start">
							<section class="pedia-wiki-section" id="name-lists">
								<div class="section-heading"><h3 class="section-title">Lists</h3>{@render editLink("lists", "Lists")}</div>
								<div class="pedia-name-lists inline align-start">
									{#each visibleEntry.nameLists as list (`${visibleEntry.id}-${list.title}`)}
										<details class="pedia-list-panel">
											<summary class="pedia-list-panel-summary">
												<strong class="card-title block padding-block-start-quarter">{list.title}</strong>
											</summary>
											<div class="pedia-list-panel-body">
												{#if list.items.length > 0}
													<ol class="pedia-name-list card-copy">
														{#each list.items as item, index (`${visibleEntry.id}-${list.title}-${index}`)}
															<li>{item}</li>
														{/each}
													</ol>
												{:else}
													<p class="card-copy">No names recorded.</p>
												{/if}
											</div>
										</details>
									{/each}
								</div>
							</section>

							<section class="pedia-wiki-section" id="music">
								<div class="section-heading"><h3 class="section-title">Music</h3>{@render editLink("credits", "Music")}</div>
								<div class="pedia-copy-grid">
									<article class="pedia-copy-card">
										<strong class="card-title">Peace Theme</strong>
										{#if entryMusicEmbedUrl(visibleEntry, "peace") && activeMusicPreviewKey === musicPreviewKey(visibleEntry, "peace")}
											<div class="pedia-music-embed">
												<iframe
													src={entryMusicEmbedUrl(visibleEntry, "peace")}
													title={`${visibleEntry.music.peace.title || visibleEntry.title} peace theme`}
													loading="lazy"
													referrerpolicy="strict-origin-when-cross-origin"
													allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
													allowfullscreen
												></iframe>
											</div>
										{:else if entryMusicThumbnailUrl(visibleEntry, "peace")}
											<button type="button" class="pedia-music-preview" onclick={() => (activeMusicPreviewKey = musicPreviewKey(visibleEntry, "peace"))}>
												<img src={entryMusicThumbnailUrl(visibleEntry, "peace")} alt={`${visibleEntry.music.peace.title || visibleEntry.title} preview`} loading="lazy" />
												<span class="pedia-music-preview-copy">
													<strong>Play Preview</strong>
													<span>Load peace theme video</span>
												</span>
											</button>
										{/if}
										<p class="card-copy">{visibleEntry.music.peace.title || "Unknown"}</p>
										<p class="card-copy">{visibleEntry.music.peace.credit || "Credit pending"}</p>
									</article>
									<article class="pedia-copy-card">
										<strong class="card-title">War Theme</strong>
										{#if entryMusicEmbedUrl(visibleEntry, "war") && activeMusicPreviewKey === musicPreviewKey(visibleEntry, "war")}
											<div class="pedia-music-embed">
												<iframe
													src={entryMusicEmbedUrl(visibleEntry, "war")}
													title={`${visibleEntry.music.war.title || visibleEntry.title} war theme`}
													loading="lazy"
													referrerpolicy="strict-origin-when-cross-origin"
													allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
													allowfullscreen
												></iframe>
											</div>
										{:else if entryMusicThumbnailUrl(visibleEntry, "war")}
											<button type="button" class="pedia-music-preview" onclick={() => (activeMusicPreviewKey = musicPreviewKey(visibleEntry, "war"))}>
												<img src={entryMusicThumbnailUrl(visibleEntry, "war")} alt={`${visibleEntry.music.war.title || visibleEntry.title} preview`} loading="lazy" />
												<span class="pedia-music-preview-copy">
													<strong>Play Preview</strong>
													<span>Load war theme video</span>
												</span>
											</button>
										{/if}
										<p class="card-copy">{visibleEntry.music.war.title || "Unknown"}</p>
										<p class="card-copy">{visibleEntry.music.war.credit || "Credit pending"}</p>
									</article>
								</div>
							</section>

							<section class="pedia-wiki-section" id="mod-support">
								<div class="section-heading"><h3 class="section-title">Mod Support</h3>{@render editLink("credits", "Mod Support")}</div>
								<div class="pedia-support-table" role="table" aria-label="Mod support matrix">
									{#each supportMatrix(visibleEntry).filter((support) => support.value) as support (support.key)}
										<div class="pedia-support-row" role="row">
											<strong>{support.label}</strong>
										</div>
									{/each}
								</div>
							</section>
						</div>

						<section class="pedia-wiki-section" id="credits">
							<div class="section-heading"><h3 class="section-title">Credits</h3>{@render editLink("credits", "Credits")}</div>
							<div class="pedia-credit-grid">
								{#each visibleEntry.credits as credit (`${visibleEntry.id}-${credit.name}-${credit.role}`)}
									{@const author = creditedAuthor(credit.name)}
									{#snippet creditCopy()}
										<strong class="card-title">{credit.name}</strong>
										<p class="card-copy">{credit.role}</p>
									{/snippet}
									{#if author}
										<a class="pedia-credit-card" style={creditCardStyle(credit.name)} href={authorPath(author)}
											onclick={(event) => openCreditedAuthor(event, author)}>{@render creditCopy()}</a>
									{:else}
										<div class="pedia-credit-card" style={creditCardStyle(credit.name)}>{@render creditCopy()}</div>
									{/if}
								{/each}
							</div>
						</section>

						{#if entryCollections(selectedEntry).length || canEdit}
							<section class="pedia-wiki-section" id="collections">
								<h3 class="section-title">Part of Collection</h3>
								{#if entryCollections(selectedEntry).length}
									<div class="pedia-collection-grid">
										{#each entryCollections(selectedEntry) as collection (`${selectedEntry.id}-${collection.id}`)}
											<a
												class="pedia-collection-card"
												href={collectionPath(collection)}
												style={collectionCardStyle(collection)}
												onclick={(event) => handleRouteAnchorClick(event, collectionPath(collection))}
											>
												<div class="inline between">
													<p class="eyebrow">Collection</p>
													<!-- <p class="card-copy">{collectionEntryCount(collection)} member{collectionEntryCount(collection) === 1 ? "" : "s"}</p> -->
												</div>
												<strong class="card-title text-xl">{collection.title}</strong>
											</a>
										{/each}
									</div>
								{:else}
									<p class="card-copy">No collection memberships listed yet.</p>
								{/if}

								{#if canEdit}
									<div class="pedia-link-row">
										<button type="button" class="pedia-button pedia-button-secondary" onclick={toggleCollectionEditor}>
											{collectionEditorOpen ? "Hide Editor" : "Edit Memberships"}
										</button>
									</div>

									{#if collectionEditorOpen}
										<div class="pedia-collection-editor stack half">
											<p class="eyebrow">Editor</p>
											<p class="card-copy">Manually add civ to existing or new collections.</p>

											{#if collectionEditorDraft.length}
												<div class="pedia-category-cloud">
													{#each collectionEditorDraft as collection (`${selectedEntry.id}-draft-${collection.id}`)}
														<button type="button" class="pedia-category-chip" onclick={() => removeCollectionFromDraft(collection.id)}>
															<span>{collection.title}</span>
															<strong>Remove</strong>
														</button>
													{/each}
												</div>
											{:else}
												<p class="card-copy">No saved collection overrides yet.</p>
											{/if}

											<div class="pedia-action-row">
												<select class="pedia-select" bind:value={collectionEditorSelection}>
													<option value="">Select collection…</option>
													{#each availableCollectionOptions as collection (collection.id)}
														<option value={collection.id}>{collection.title}</option>
													{/each}
												</select>
												<div class="width-full inline">
													<button type="button" class="pedia-button pedia-button-secondary" onclick={addCollectionToDraft} disabled={!collectionEditorSelection}>
														Add Collection
													</button>
													<button type="button" class="pedia-button" onclick={saveCollectionMemberships}>Save</button>
													<button type="button" class="pedia-button pedia-button-secondary margin-inline-start-auto" onclick={toggleCollectionCreator}>
														{collectionCreatorOpen ? "Cancel New Collection" : "Create New Collection"}
													</button>
												</div>
											</div>

											{#if collectionCreatorOpen}
												<div class="pedia-collection-editor stack margin-block-start">
													<div class="pedia-preview-grid">
														<label class="stack quarter">
															<span class="eyebrow">Title</span>
															<input class="pedia-field" type="text" bind:value={newCollectionTitle} placeholder="Land of Snows" />
														</label>
														<label class="stack quarter">
															<span class="eyebrow">Id</span>
															<input class="pedia-field" type="text" bind:value={newCollectionId} placeholder="land-of-snows" />
														</label>
														<label class="stack quarter">
															<span class="eyebrow">Accent</span>
															<div class="pedia-color-field">
																<div class="pedia-color-picker-row">
																	<div class="pedia-color-swatch-control relative overflow-hidden">
																		<input
																			type="color"
																			value={colorInputValue(newCollectionAccent, "#FAD587")}
																			oninput={(event) => updateNewCollectionColor("accent", event.currentTarget.value)}
																			onchange={(event) => updateNewCollectionColor("accent", event.currentTarget.value)}
																			aria-label="Collection accent color"
																		/>
																		<span class="pedia-color-preview" style={`--preview:${newCollectionAccentDisplay.hex}`} aria-hidden="true"></span>
																	</div>
																	<input
																		class="pedia-field pedia-color-hex-input uppercase"
																		type="text"
																		inputmode="text"
																		spellcheck="false"
																		bind:value={newCollectionAccent}
																		placeholder="#FAD587"
																		oninput={(event) => updateNewCollectionColor("accent", event.currentTarget.value)}
																	/>
																</div>
																<div class="pedia-color-values">
																	<span class="pedia-color-value">HEX {newCollectionAccentDisplay.hex}</span>
																	<span class="pedia-color-value">RGB {newCollectionAccentDisplay.rgb}</span>
																	<span class="pedia-color-value">HSL {newCollectionAccentDisplay.hsl}</span>
																</div>
															</div>
														</label>
														<label class="stack quarter">
															<span class="eyebrow">Background</span>
															<div class="pedia-color-field">
																<div class="pedia-color-picker-row">
																	<div class="pedia-color-swatch-control relative overflow-hidden">
																		<input
																			type="color"
																			value={colorInputValue(newCollectionBackground, "#7E2222")}
																			oninput={(event) => updateNewCollectionColor("background", event.currentTarget.value)}
																			onchange={(event) => updateNewCollectionColor("background", event.currentTarget.value)}
																			aria-label="Collection background color"
																		/>
																		<span class="pedia-color-preview" style={`--preview:${newCollectionBackgroundDisplay.hex}`} aria-hidden="true"></span>
																	</div>
																	<input
																		class="pedia-field pedia-color-hex-input uppercase"
																		type="text"
																		inputmode="text"
																		spellcheck="false"
																		bind:value={newCollectionBackground}
																		placeholder="#7E2222"
																		oninput={(event) => updateNewCollectionColor("background", event.currentTarget.value)}
																	/>
																</div>
																<div class="pedia-color-values">
																	<span class="pedia-color-value">HEX {newCollectionBackgroundDisplay.hex}</span>
																	<span class="pedia-color-value">RGB {newCollectionBackgroundDisplay.rgb}</span>
																	<span class="pedia-color-value">HSL {newCollectionBackgroundDisplay.hsl}</span>
																</div>
															</div>
														</label>
													</div>

													<label class="stack quarter">
														<span class="eyebrow">Source Template <span class="normal">(need same name for linking future Fandom imports)</span></span>
														<input class="pedia-field" type="text" bind:value={newCollectionSourceTemplate} placeholder="LandofSnowsNav" />
													</label>

													<label class="stack quarter">
														<span class="eyebrow">Aliases</span>
														<textarea
															class="pedia-field pedia-textarea-compact"
															bind:value={newCollectionAliases}
															rows="4"
															placeholder="One alias per line or comma separated"
														></textarea>
													</label>

													<div class="inline start">
														<button type="button" class="pedia-button pedia-button-secondary" onclick={toggleCollectionCreator}> Cancel </button>
														<button type="button" class="pedia-button" onclick={createCollectionDefinition}>Save New Collection</button>
													</div>
												</div>
											{/if}

											{#if collectionEditorStatus}
												<p class="pedia-status">
													<span>{collectionEditorStatus}</span>
													{#if collectionEditorSavedAt}
														<span class="pedia-status-time">{statusTimestampText(collectionEditorSavedAt)}</span>
													{/if}
												</p>
											{/if}
										</div>
									{/if}
								{/if}
							</section>
						{/if}

						{#if entryCategories(selectedEntry).length || canEdit}
							<section class="pedia-wiki-section" id="categories">
								<h3 class="section-title">Categories</h3>
								{#if entryCategories(selectedEntry).length}
									<div class="pedia-category-cloud">
										{#each entryCategories(selectedEntry) as category (`${selectedEntry.id}-${category.id}`)}
											<a class="pedia-category-chip" href={categoryPath(category)} onclick={(event) => handleRouteAnchorClick(event, categoryPath(category))}>
												<span>{category.title}</span>
											</a>
										{/each}
									</div>
								{:else}
									<p class="card-copy">No browsable categories listed yet.</p>
								{/if}

								{#if canEdit}
									<!-- <div class="pedia-link-row">
										<button type="button" class="pedia-button pedia-button-secondary" onclick={toggleCategoryEditor}>
											{categoryEditorOpen ? "Hide Editor" : "Edit Categories"}
										</button>
									</div> -->

									{#if categoryEditorOpen}
										<div class="pedia-collection-editor stack half">
											<p class="eyebrow">Editor</p>
											<p class="card-copy">
												Edit the raw category tags for this entry. Author tags, collection duplicates, and some generic tags may still stay hidden from the public category
												browser.
											</p>

											{#if categoryEditorDraft.length}
												<div class="pedia-category-cloud">
													{#each categoryEditorDraft as category (`${selectedEntry.id}-category-draft-${category}`)}
														<button type="button" class="pedia-category-chip" onclick={() => removeCategoryFromDraft(category)}>
															<span>{category}</span>
															<strong>Remove</strong>
														</button>
													{/each}
												</div>
											{:else}
												<p class="card-copy">No categories saved on this entry yet.</p>
											{/if}

											<div class="pedia-category-editor-input-row">
												<label class="stack quarter">
													<span class="eyebrow">Add Category</span>
													<input
														class="pedia-field"
														type="text"
														list="pedia-category-options"
														bind:value={categoryEditorInput}
														placeholder="Plains Cultures"
														onkeydown={(event) => {
															if (event.key === "Enter") {
																event.preventDefault();
																addCategoryToDraft();
															}
														}}
													/>
												</label>
												<div class="inline align-end half flex-wrap">
													<button
														type="button"
														class="pedia-button pedia-button-secondary"
														onclick={addCategoryToDraft}
														disabled={!normalizeCategoryValue(categoryEditorInput)}
													>
														Add Category
													</button>
													<button type="button" class="pedia-button" onclick={saveCategoryAssignments}>Save</button>
												</div>
											</div>

											{#if availableCategoryOptions.length}
												<datalist id="pedia-category-options">
													{#each availableCategoryOptions as category (category)}
														<option value={category}></option>
													{/each}
												</datalist>
											{/if}

											{#if categoryEditorStatus}
												<p class="pedia-status">
													<span>{categoryEditorStatus}</span>
													{#if categoryEditorSavedAt}
														<span class="pedia-status-time">{statusTimestampText(categoryEditorSavedAt)}</span>
													{/if}
												</p>
											{/if}
										</div>
									{/if}
								{/if}
							</section>
						{/if}

						<section class="pedia-wiki-section" id="more-by-author">
							<h3 class="section-title">More by Author</h3>
							<div class="stack">
								{#each entryAuthors(visibleEntry) as authorName (`${selectedEntry.id}-${authorName}`)}
									<section class="pedia-author-section stack half">
										<div class="inline between flex-wrap half align-baseline">
											<h4 class="card-title text-xl margin-block-start-half">{authorName}</h4>
										</div>
										<div class="pedia-author-works stack half" role="list" data-civ-list>
											{#each authorEntriesForName(authorName) as entry (`${authorName}-${entry.id}`)}
											{@const href = authorEntryPath(entry, authorName)}
												<div role="listitem">
													<a data-civ-link
														class="pedia-author-work"
														class:is-current={entry.id === selectedEntry.id}
													{href}
														style={catalogRowStyle(entry)}
													onclick={(event) => handleRouteAnchorClick(event, href)}
													>
														<div class="pedia-author-work-icon">
															{#if hasWorkingImage(entry.presentation?.iconImageUrl)}
																<img
																	src={pediaImageSrc(entry.presentation.iconImageUrl, entry)}
																	alt={`${entry.title} icon`}
																	loading="lazy"
																	referrerpolicy="no-referrer"
																	onerror={() => markImageFailed(entry.presentation.iconImageUrl)}
																/>
															{:else}
																<span>{entryInitials(entry)}</span>
															{/if}
														</div>
														<div class="pedia-author-work-copy stack quarter">
															<div class="inline between flex-wrap half align-start">
																<div class="stack quarter">
																	<div class="inline align-baseline flex-wrap half">
																		<strong class="card-title text-box-trim">{entry.title}</strong>
																		{#if entry.id === selectedEntry.id}
																			<span class="pedia-author-work-pill text-box-trim">Current Entry</span>
																		{/if}
																	</div>
																	<p class="card-copy">{entry.leader || "Unknown leader"}</p>
																</div>
															</div>
															<div class="pedia-author-work-meta inline half flex-wrap">
																{#each entry.uniques as unique}
																	<span>{unique.name}{unique.replaces ? " (" + unique.replaces + ")" : ""}</span>
																{/each}
																{#if entry.capital}
																	<span>Capital: {entry.capital}</span>
																{/if}
															</div>
														</div>
													</a>
												</div>
											{/each}
										</div>
									</section>
								{/each}
							</div>
						</section>
					</div>

					<aside class="pedia-infobox" style={infoboxStyle(visibleEntry)} aria-label={`${visibleEntry.title} infobox`}>
						{#if visibleEntry.presentation.mapImageUrl}
							<div class="pedia-infobox-media">
								<PediaArtwork src={pediaImageSrc(visibleEntry.presentation.mapImageUrl, visibleEntry)} alt={visibleEntry.title + " map"}
									credit={visibleEntry.presentation.mapImageCaption} enlarge />
							</div>
							{#if visibleEntry.presentation.mapImageCaption}
								<p class="card-copy pedia-infobox-caption">{visibleEntry.presentation.mapImageCaption}</p>
							{/if}
						{/if}
						{@render infoRows(facts.slice(0, 2))}
						{#if visibleEntry.identity.requiredContent?.length}
							<div class="pedia-infobox-row">
								<strong>Requires</strong>
								<span>{visibleEntry.identity.requiredContent.join(", ")}</span>
							</div>
						{/if}
						<details class="extra-facts" id="pedia-extra-facts" open={wideInfobox}>
							<summary>More civilization details</summary>
							{@render infoRows(facts.slice(2))}
						</details>
						{@render editLink("core", "Civilization details")}
					</aside>
				</div>
			</article>
		{/if}
	</section>
</section>

<style>
	.pedia-page {
		--control-accent: var(--pedia-accent);
		display: grid;
		gap: 1rem;
		--pedia-accent: var(--surface-pedia-highlight);
		--pedia-accent-strong: var(--surface-pedia-highlight-strong);
		--pedia-border: var(--surface-pedia-border);
		--pedia-panel: var(--surface-pedia-panel);
		--pedia-panel-soft: var(--surface-pedia-panel-soft);
		--pedia-shadow: 0 14px 32px color-mix(in srgb, black 78%, transparent);
		--pedia-shadow-soft: 0 4px 6px color-mix(in srgb, black 84%, transparent);
	}

	.pedia-author-civs-accordion[open] .pedia-author-civs-summary > div::before {
		content: "−";
	}

	.pedia-author-civs-summary > div {
		position: relative;
		font-size: 1.25rem;
		padding-inline-start: 1.45rem;
	}

	.pedia-author-civs-summary > div::before {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 0;
		color: var(--person-highlight, var(--pedia-accent-strong));
		font-size: 1.2rem;
		font-weight: 700;
		line-height: 1;
		transform: translateY(-50%);
		content: "+";
	}

	.pedia-main {
		min-inline-size: 0;
		display: grid;
		gap: 1rem;
	}

	.pedia-toolbar {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
	}

	.pedia-toolbar,
	.pedia-catalog-shell,
	.pedia-wiki {
		display: grid;
		gap: 1rem;
		background: var(--pedia-panel);
		box-shadow: var(--pedia-shadow);
		border: 1px solid var(--pedia-border);
		border-radius: 1rem;
		padding: 1.5rem;
	}

	.pedia-wiki-header h2 {
		font-size: 2.5rem;
	}

	.pedia-catalog-group-head .section-title {
		font-size: 1.5rem;
	}

	.pedia-author-overview .pedia-link-row .pedia-button {
		background: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 12%, var(--control-bg));
		border-color: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 34%, var(--border-color));
	}

	.pedia-author-overview .pedia-link-row .pedia-button:hover,
	.pedia-author-overview .pedia-link-row .pedia-button:focus-visible {
		background: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 22%, var(--control-bg)) !important;
		box-shadow: 0 2px 4px color-mix(in srgb, black 76%, transparent);
		border-color: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 56%, var(--border-color)) !important;
	}

	.pedia-link-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.pedia-button {
		color: var(--ink);
		text-decoration: none;
		font: inherit;
		text-wrap: nowrap;
		font-weight: 700;
		background: color-mix(in srgb, var(--pedia-accent) 18%, var(--control-bg));
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 40%, var(--border-color));
		border-radius: 0.8rem;
		padding-block: 0.7rem;
		padding-inline: 1rem;
	}

	.pedia-button:hover,
	.pedia-button:focus-visible {
		background: color-mix(in srgb, var(--pedia-accent) 24%, var(--control-bg));
		box-shadow: 0 2px 2px color-mix(in srgb, black 70%, transparent);
		border-color: color-mix(in srgb, var(--pedia-accent) 58%, var(--border-color));
		transform: translateY(-1px);
	}

	.pedia-button.pedia-button-danger {
		background: color-mix(in srgb, oklch(0.5 0.25 30) 20%, var(--control-bg));
		border-color: color-mix(in srgb, oklch(0.8 0.2 30) 60%, var(--border-color));
	}

	.pedia-button.pedia-button-secondary {
		background: color-mix(in srgb, var(--pedia-panel) 94%, black 6%);
	}

	.pedia-toolbar-actions {
		display: flex;
		justify-content: end;
		align-items: center;
		gap: 0.75rem;
	}

	.pedia-search {
		inline-size: 100%;
		min-inline-size: 0;
		color: var(--ink);
		font: inherit;
		background: color-mix(in srgb, var(--input-bg) 90%, black 10%);
		box-shadow: inset 0 1px 0 color-mix(in srgb, white 8%, transparent);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 28%, var(--border-color));
		border-radius: 0.85rem;
		padding-block: 0.8rem;
		padding-inline: 0.95rem;
	}

	.pedia-view-switch {
		display: inline-flex;
		gap: 0.35rem;
		background: color-mix(in srgb, var(--pedia-panel-soft) 92%, black 8%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 16%, var(--border-color));
		border-radius: 999px;
		padding: 0.3rem;
	}

	.pedia-view-chip {
		color: var(--muted-ink);
		font: inherit;
		text-transform: uppercase;
		font-size: 0.9rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-box: trim-both cap alphabetic;
		background: transparent;
		border: 0;
		border-radius: 999px;
		padding-block: 0.75rem;
		padding-inline: 1rem;
	}

	.pedia-view-chip.is-active {
		color: var(--ink);
		background: color-mix(in srgb, var(--pedia-accent) 18%, var(--control-bg));
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 36%, var(--border-color)),
			0 4px 10px color-mix(in srgb, black 74%, transparent);
	}

	.pedia-catalog-shell {
		block-size: 100%;
		max-block-size: 100%;
		overflow: hidden;

		& > * {
			text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
		}
	}

	.pedia-catalog-shell {
		block-size: auto;
		max-block-size: none;
		overflow: visible;
	}

	.pedia-catalog-accordion {
		background: color-mix(in srgb, var(--pedia-panel) 84%, black 16%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding-inline: 1rem;
		padding-block-start: 0.25rem;
		padding-block-end: 1rem;
	}

	.pedia-catalog-accordion[open] .pedia-catalog-group-head::before {
		content: "−";
	}

	.pedia-catalog-accordion-summary {
		background: none;
		padding-block: 0.75rem 0.45rem;
		padding-inline-start: 0;
		cursor: pointer;
		list-style: none;
	}

	.pedia-catalog-accordion-summary .pedia-catalog-group-head {
		position: relative;
		padding-inline-start: 1.55rem;
	}

	.pedia-catalog-accordion-summary .pedia-catalog-group-head::before {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 0;
		color: var(--pedia-accent-strong);
		font-size: 1.35rem;
		font-weight: 700;
		line-height: 1;
		transform: translateY(-50%);
		content: "+";
	}

	.pedia-catalog-accordion-summary::-webkit-details-marker {
		display: none;
	}

	.pedia-catalog-accordion-summary h3.eyebrow {
		font-family: inherit;
		font-weight: 400;
	}

	.pedia-catalog-accordion-summary::marker {
		content: "";
	}

	.pedia-catalog-group-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}

	.pedia-catalog-activity-panel {
		display: grid;
		gap: 0.45rem;
		background: color-mix(in srgb, var(--pedia-panel) 86%, black 14%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 0.75rem;
	}

	.pedia-catalog-activity-panel .eyebrow {
		margin: 0;
	}

	.pedia-catalog-activity-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: 0.5rem;
	}

	.pedia-catalog-activity-item {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		color: var(--ink);
		text-decoration: none;
		background: linear-gradient(135deg, color-mix(in srgb, var(--catalog-accent) 18%, transparent) 0%, transparent 48%), color-mix(in srgb, var(--catalog-surface) 72%, var(--pedia-panel));
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 18%, var(--border-color)),
			0 2px 6px color-mix(in srgb, black 70%, transparent);
		border-radius: 0.5rem;
		padding: 0.75rem 0.65rem;
	}

	.pedia-catalog-activity-item:hover,
	.pedia-catalog-activity-item:focus-visible {
		transform: translateY(-1px);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 28%, var(--border-color)),
			0 4px 6px color-mix(in srgb, black 76%, transparent);
	}

	.pedia-catalog-activity-main {
		display: grid;
		gap: 0.5rem;
		min-inline-size: 0;
	}

	.pedia-catalog-activity-main .card-title {
		font-size: 1.05rem;
		line-height: 1;
	}

	.pedia-catalog-activity-meta .card-copy {
		line-height: 1.05;
	}

	.pedia-catalog-activity-meta {
		display: grid;
		justify-items: end;
		gap: 0.08rem;
		min-inline-size: 7.25rem;
		text-align: end;
		white-space: nowrap;
	}

	.pedia-catalog-activity-date {
		font-size: 0.66rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.pedia-catalog-map {
		display: grid;
		gap: 1rem;
		background: color-mix(in srgb, var(--pedia-panel) 84%, black 16%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 1rem;
	}

	.pedia-catalog-map-frame {
		min-block-size: 32rem;
		background: color-mix(in srgb, var(--pedia-panel-soft) 92%, black 8%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 0.9rem;
		overflow: hidden;
	}

	.pedia-catalog-map-preview {
		position: relative;
		inline-size: 100%;
		min-block-size: 32rem;
		display: block;
		padding: 0;
		border: 0;
		background: color-mix(in srgb, var(--pedia-panel-soft) 92%, black 8%);
		color: inherit;
		cursor: pointer;
		text-align: left;
	}

	.pedia-catalog-map-preview:hover,
	.pedia-catalog-map-preview:focus-visible {
		filter: brightness(1.03);
	}

	.pedia-catalog-map-preview-image,
	.pedia-catalog-map-preview-scrim {
		position: absolute;
		inset: 0;
	}

	.pedia-catalog-map-preview-image {
		inline-size: 100%;
		block-size: 100%;
		display: block;
		object-fit: cover;
		object-position: center center;
	}

	.pedia-catalog-map-preview-scrim {
		background: linear-gradient(180deg, rgba(6, 10, 16, 0.08), rgba(6, 10, 16, 0.34) 46%, rgba(6, 10, 16, 0.82)), linear-gradient(90deg, rgba(6, 10, 16, 0.72), rgba(6, 10, 16, 0.08) 58%);
	}

	.pedia-catalog-map-preview-copy {
		position: absolute;
		inset-inline-start: 1.5rem;
		inset-inline-end: 1.5rem;
		inset-block-end: 1.5rem;
		inline-size: fit-content;
		gap: 0.8rem;
		padding: 1.5rem;
		border-radius: 0.9rem;
		/*background: color-mix(in srgb, var(--pedia-panel) 76%, rgba(4, 7, 13, 0.24) 24%);*/
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 25%, var(--border-color));
		backdrop-filter: blur(0.25rem);
	}

	.pedia-catalog-map-frame iframe {
		inline-size: 100%;
		block-size: 100%;
		display: block;
		border: 0;
	}

	.pedia-author-work-copy .card-copy {
		margin: 0;
		text-shadow: 1px 1px 2px color-mix(in srgb, var(--catalog-accent) 40%, #000);
	}

	.pedia-credit-card .card-copy {
		font-size: 0.82rem;
	}

	.pedia-prose-expanded :global(.card-copy) {
		margin: 0;
	}

	.pedia-prose-paragraphs .card-copy {
		margin: 0;
	}

	.pedia-catalog-collections {
		padding-block-end: 0.25rem;
	}

	.pedia-collection-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.75rem;
	}

	.pedia-collection-grid-catalog {
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
	}

	.pedia-collection-card {
		display: grid;
		gap: 0.4rem;
		color: var(--ink);
		text-decoration: none;
		font: inherit;
		text-align: left;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--collection-accent) 30%, transparent) 0%, transparent 42%),
			linear-gradient(150deg, color-mix(in srgb, var(--collection-background) 88%, var(--pedia-panel-soft)) 0%, color-mix(in srgb, var(--collection-background) 28%, #16110f) 100%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--collection-accent) 32%, var(--border-color)),
			var(--pedia-shadow-soft);
		border: 0;
		border-radius: 1rem;
		padding: 1rem;
		cursor: pointer;
		--collection-accent: var(--pedia-accent);
		--collection-background: var(--pedia-panel-soft);

		& .card-title {
			font-size: 1.15rem;
		}
	}

	.pedia-collection-card-catalog {
		align-content: start;
	}

	.pedia-catalog-detail-card strong {
		color: color-mix(in srgb, white 95%, var(--ink));
		font-size: 1rem;
		line-height: 1.35;
	}

	.pedia-category-chip strong {
		color: var(--pedia-accent-strong);
		font-size: 0.76rem;
		letter-spacing: 0.08em;
	}

	.pedia-infobox-row strong,
	.pedia-support-row strong {
		color: color-mix(in srgb, var(--ink) 80%, var(--infobox-accent) 20%);
		text-transform: uppercase;
		font-size: 0.8rem;
		letter-spacing: 0.12em;
	}

	.pedia-music-preview-copy strong {
		text-transform: uppercase;
		font-size: 0.8rem;
		letter-spacing: 0.12em;
	}

	.pedia-author-work-copy .card-title {
		font-size: 1.25rem;
		text-shadow: 1px 1px 2px color-mix(in srgb, var(--catalog-accent) 40%, #000);
	}

	.pedia-credit-card .card-title {
		color: color-mix(in srgb, var(--ink) 78%, var(--person-highlight, var(--pedia-accent)) 22%);
		font-size: 1rem;
	}

	.pedia-catalog-categories {
		padding-block-end: 0.25rem;
	}

	.pedia-category-cloud {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.pedia-category-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--ink);
		text-decoration: none;
		font: inherit;
		font-size: 0.84rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		background: color-mix(in srgb, var(--pedia-panel-soft) 88%, var(--control-bg));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 18%, var(--border-color));
		border: 0;
		border-radius: 999px;
		padding-block: 0.65rem;
		padding-inline: 0.9rem;
		cursor: pointer;
	}

	.pedia-category-chip.is-static {
		cursor: default;
	}

	.pedia-author-work-icon span {
		color: color-mix(in srgb, var(--catalog-accent) 72%, white);
		font-family: var(--font-heading);
		font-size: 1rem;
	}

	.pedia-author-work-meta span {
		font-weight: 500;
		background: color-mix(in srgb, var(--catalog-accent) 40%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 12%, transparent);
		border: 1px solid color-mix(in srgb, var(--catalog-accent) 90%, transparent);
		border-radius: 0.5rem;
		padding-block: 0.4rem;
		padding-inline: 0.5rem;
		text-box: trim-both cap alphabetic;
		text-shadow: 1px 1px 1px #000;
	}

	.pedia-infobox-row span {
		color: var(--muted-ink);
		text-align: end;
	}

	.pedia-infobox-value {
		display: inline-flex;
		justify-content: flex-end;
		align-items: center;
		gap: 0.45rem;
	}

	.pedia-infobox-values span {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}

	.pedia-color-swatch-dot {
		inline-size: 1rem;
		block-size: 1rem;
		display: inline-block;
		flex: 0 0 auto;
		background: var(--swatch, transparent);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, white 35%, transparent),
			0 0 0 1px color-mix(in srgb, black 55%, transparent);
		border-radius: 999px;
		margin-block-end: 0.1rem;
	}

	.pedia-music-preview-copy span {
		font-size: 0.88rem;
	}

	.pedia-unique-link {
		padding: .3rem .65rem;
		line-height: 1.35;
		max-inline-size: 100%;
		overflow-wrap: anywhere;
	}

	.pedia-unique-link::after {
		content: "";
		flex: none;
		inline-size: .35rem;
		block-size: .35rem;
		border-block-start: 1.5px solid var(--pedia-accent-strong);
		border-inline-end: 1.5px solid var(--pedia-accent-strong);
		transform: rotate(45deg);
	}

	.pedia-unique-link:is(:hover, :focus-visible) {
		background: color-mix(in srgb, var(--pedia-accent) 14%, var(--pedia-panel-soft));
		box-shadow: inset 0 0 0 1px var(--pedia-accent);
	}

	.pedia-replacement-link {
		font-size: 1rem;
		letter-spacing: normal;
	}

	.pedia-unique-slot {
		font-weight: normal;
		color: var(--pedia-accent-strong);
		text-transform: uppercase;
		font-size: 0.85rem;
		letter-spacing: 0.12em;
	}

	.pedia-author-toc-grid {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: 0.5rem;
	}

	.pedia-author-toc-chip {
		max-inline-size: 100%;
		flex: 0 1 auto;
		color: var(--ink);
		white-space: nowrap;
		text-align: start;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 25%, transparent) 0%, transparent 40%),
			linear-gradient(
				160deg,
				color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 10%, var(--pedia-panel) 70%) 0%,
				color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 5%, var(--pedia-panel-soft) 95%) 100%
			);
		box-shadow: var(--pedia-shadow-soft);
		border: 1px solid color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 24%, var(--border-color));
		border-radius: 0.95rem;
		padding: 1rem;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
		text-box: trim-both cap alphabetic;

		&:hover {
			box-shadow: 0 8px 18px color-mix(in srgb, black 78%, transparent);
			border-color: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 38%, var(--border-color));
			transform: translateY(-1px);
		}
	}

	.pedia-catalog-groups {
		gap: 1rem;
		padding-inline-end: 0.25rem;
		overflow: auto;
	}

	.pedia-catalog-group {
		scroll-padding-block-start: 4rem;
	}

	.pedia-author-overview {
		display: grid;
		gap: 1rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 25%, transparent) 0%, transparent 50%),
			linear-gradient(
				160deg,
				color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 10%, var(--pedia-panel) 70%) 0%,
				color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 5%, var(--pedia-panel-soft) 95%) 100%
			);
		box-shadow: var(--pedia-shadow-soft);
		border: 1px solid color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 34%, var(--border-color));
		border-radius: 1rem;
		padding-inline: 1.25rem;
		padding-block-start: 1.5rem;
		padding-block-end: 0.75rem;

		& .section-title {
			font-size: 2rem;
		}
	}

	.pedia-author-profile-editor {
		background: color-mix(in srgb, var(--pedia-panel-soft) 88%, black 12%);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 18%, var(--border-color));
		border-radius: 1rem;
		padding: 1rem;
	}

	.pedia-inline-icon-target {
		position: relative;
	}

	.pedia-author-featured-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 0.5rem;
	}

	.pedia-author-featured-item {
		min-block-size: 100%;
	}

	.pedia-author-overview:has(.pedia-author-civs-accordion[open]) .pedia-author-featured-shell {
		display: none;
	}

	.pedia-field,
	.pedia-select {
		inline-size: 100%;
		min-inline-size: min(100%, 18rem);
		max-inline-size: 100%;
		color: var(--ink);
		font: inherit;
		line-height: 1.4;
		background: color-mix(in srgb, var(--input-bg) 94%, black 6%);
		box-shadow: inset 0 1px 0 color-mix(in srgb, white 6%, transparent);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 24%, var(--border-color));
		border-radius: 0.95rem;
		padding-block: 0.7rem;
		padding-inline: 0.9rem;
	}

	.pedia-markup-input,
	.pedia-preview-panel textarea,
	.pedia-json-editor {
		inline-size: 100%;
		min-block-size: 16rem;
		max-inline-size: 100%;
		max-block-size: 34rem;
		color: var(--ink);
		font: inherit;
		line-height: 1.55;
		background: color-mix(in srgb, var(--input-bg) 94%, black 6%);
		box-shadow: inset 0 1px 0 color-mix(in srgb, white 6%, transparent);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 24%, var(--border-color));
		border-radius: 0.95rem;
		padding: 1rem;
		field-sizing: fixed;
		overflow-x: auto;
		overflow-y: auto;
		resize: vertical;
	}

	.pedia-author-profile-textarea {
		min-block-size: 4rem;
		max-block-size: 12rem;
	}

	.pedia-status {
		display: grid;
		gap: 0.25rem;
		color: var(--ink);
		background: color-mix(in srgb, var(--pedia-accent) 12%, var(--control-bg));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 20%, var(--border-color));
		border-radius: 0.9rem;
		padding-block: 0.9rem;
		padding-inline: 1rem;
		margin: 0;
	}

	.pedia-status-time {
		color: var(--muted-ink);
		font-size: 0.9rem;
	}

	.pedia-author-civs-accordion {
		display: grid;
		gap: 1rem;
		border-top: 1px solid color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 22%, var(--border-color));
		padding-block-start: 1.5rem;
		margin-block-start: 0.5rem;
	}

	.pedia-author-civs-summary {
		background: none;
		padding: 0;
		cursor: pointer;
		list-style: none;

		& * {
			text-box: trim-both cap alphabetic;
		}
	}

	.pedia-author-civs-summary::-webkit-details-marker {
		display: none;
	}

	.pedia-author-civs-summary::marker {
		content: "";
	}

	.pedia-catalog-row {
		position: relative;
		inline-size: 100%;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: center;
		gap: .85rem;
		color: var(--ink);
		text-decoration: none;
		font: inherit;
		text-align: left;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--catalog-accent) 75%, transparent) 0%, transparent 30%),
			linear-gradient(145deg, color-mix(in srgb, var(--catalog-surface) 65%, var(--pedia-panel-soft)) 0%, color-mix(in srgb, var(--catalog-surface) 20%, #16110f) 100%);
		border: 2px solid color-mix(in srgb, var(--catalog-accent) 60%, var(--border-color));
		border-radius: 1rem;
		padding: 1.25rem;
		overflow: clip;
		transition:
			transform 150ms ease,
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
		cursor: pointer;
		--catalog-accent: var(--pedia-accent);
		--catalog-backdrop-image: none;
		--catalog-surface: var(--pedia-panel-soft);
	}


	.pedia-catalog-row::before {
		position: absolute;
		inset: 0;
		z-index: 0;
		opacity: 0.38;
		filter: grayscale(0.3) saturate(0.75) brightness(0.38);
		background-image: var(--catalog-backdrop-image);
		background-size: cover;
		background-position: center;
		background-repeat: no-repeat;
		transform: scale(1.02);
		content: "";
		pointer-events: none;
	}

	.pedia-catalog-row:hover,
	.pedia-catalog-row:focus-within {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--catalog-accent) 75%, transparent) 0%, transparent 30%),
			linear-gradient(145deg, color-mix(in srgb, var(--catalog-surface) 85%, var(--pedia-panel-soft)) 0%, color-mix(in srgb, var(--catalog-surface) 14%, #16110f) 100%);
		border-color: color-mix(in srgb, var(--catalog-accent) 75%, var(--border-color));
		box-shadow:
			0 0 0 2px color-mix(in srgb, var(--catalog-accent) 34%, transparent),
			var(--pedia-shadow-soft);
	}

	.pedia-catalog-collection-pills {
		display: flex;
		flex-wrap: wrap;
		justify-content: start;
		gap: 0.35rem;
	}

	.pedia-catalog-collection-pill {
		color: color-mix(in srgb, white 90%, var(--ink));
		text-transform: uppercase;
		white-space: normal;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		background: linear-gradient(160deg, color-mix(in srgb, var(--collection-background) 80%, black 20%) 0%, color-mix(in srgb, var(--collection-accent) 20%, var(--collection-background)) 100%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--collection-accent) 85%, transparent);
		border-radius: 999px;
		padding-block: 0.5rem;
		padding-inline: 0.65rem;
		--collection-accent: var(--pedia-accent);
		--collection-background: var(--pedia-panel-soft);
		text-box: trim-both cap alphabetic;
		text-overflow: ellipsis;
		text-shadow: 1px 1px 2px color-mix(in srgb, var(--collection-accent) 20%, #000);
	}

	.pedia-catalog-row-main {
		min-inline-size: 0;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: .95rem;
		text-decoration: none;
		color: inherit;
	}
	.pedia-catalog-icon {
		inline-size: clamp(6rem, 9vw, 8.5rem);
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		font-size: 2rem;
		filter: drop-shadow(2px 2px 3px color-mix(in srgb, var(--catalog-accent) 30%, #000));
	}
	.pedia-author-work-icon img {
		inline-size: 100%;
		block-size: 100%;
		display: block;
		filter: drop-shadow(1px 1px 4px color-mix(in srgb, var(--catalog-accent) 20%, #000));
		object-fit: contain;
	}

	.pedia-music-preview img {
		inline-size: 100%;
		aspect-ratio: 16 / 9;
		display: block;
		opacity: 0.82;
		object-fit: cover;
	}

	.pedia-catalog-identity { display: grid; gap: .25rem; min-width: 0; }
	.pedia-catalog-civ-title {
		font-size: clamp(1.4rem, 2vw, 2rem);
		line-height: 1.1;
		color: inherit;
		margin: 0;
	}
	.leader-name { font-size: 1.07rem; font-weight: 700; }
	.pedia-catalog-row-details {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: .6rem;
	}
	.pedia-catalog-detail-card {
		background: linear-gradient(180deg, color-mix(in srgb, var(--catalog-surface) 10%, var(--pedia-panel)) 0%, color-mix(in srgb, var(--catalog-surface) 10%, #111) 100%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 80%, transparent),
			1px 2px 2px color-mix(in srgb, #000 60%, transparent);
		border-radius: 0.75rem;
		padding-block: 0.65rem;
		padding-inline: 0.75rem;
	}

	.pedia-converter-shell {
		display: grid;
		gap: 1rem;
		background: var(--pedia-panel);
		box-shadow: var(--pedia-shadow);
		border: 1px solid var(--pedia-border);
		border-radius: 1rem;
		padding: 1.5rem;
	}

	.pedia-converter-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.65fr) minmax(20rem, 0.95fr);
		align-items: start;
		gap: 1rem;
	}

	.pedia-converter-panel,
	.pedia-converter-side-card,
	.pedia-issues,
	.pedia-preview-panel {
		display: grid;
		gap: 0.85rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--pedia-accent) 14%, transparent) 0%, transparent 40%),
			linear-gradient(165deg, color-mix(in srgb, var(--pedia-panel-soft) 98%, var(--control-bg)) 0%, color-mix(in srgb, var(--pedia-panel-soft) 94%, #16110f 8%) 100%);
		box-shadow: var(--pedia-shadow-soft);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 1rem;
	}

	.pedia-converter-panel-side {
		gap: 1rem;
	}

	.pedia-hidden-input {
		display: none;
	}

	.conversion-steps { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 0; gap: .5rem; margin: 0; }
	.conversion-steps li { font-size: .95rem; font-weight: 700; text-transform: capitalize; color: var(--muted-ink); border-bottom: 2px solid var(--pedia-border); padding-bottom: .55rem; }
	.conversion-steps li[aria-current] { color: var(--pedia-accent-strong); border-color: currentColor; }
	.converter-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; }
	.pedia-converter-shell, .pedia-converter-panel, .pedia-converter-side-card, .pedia-preview-panel { min-width: 0; grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }
	.pedia-converter-shell .pedia-button { white-space: normal; }
	.pedia-preview-panel { align-content: start; }
	.pedia-preview-panel summary { cursor: pointer; font-weight: 700; margin-block-end: .5rem; }
	.pedia-preview-panel textarea { max-width: 100%; field-sizing: fixed; }
	.pedia-issues a { color: var(--pedia-accent-strong); }
	@media(max-width: 720px) {
		.pedia-converter-grid { grid-template-columns: minmax(0,1fr); }
		.pedia-converter-panel-side { padding: 0; border: 0; box-shadow: none; }
		.pedia-converter-panel-side .pedia-converter-side-card { padding: .85rem; }
		.conversion-steps li { font-size: .84rem; }
	}
	.pedia-list-copy {
		display: grid;
		gap: 0.45rem;
		padding-inline-start: 1rem;
	}

	.pedia-preview-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}

	.pedia-entry-toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}

	.pedia-editor-panel {
		box-shadow: var(--pedia-shadow-soft);
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 1rem;
	}

	.pedia-editor-panel-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
		gap: 0.75rem 1rem;
	}

	.pedia-entry-editor-button-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.pedia-entry-form {
		display: grid;
		grid-template-columns: minmax(15rem, 18rem) minmax(0, 1fr);
		align-items: start;
		gap: 0.7rem 1rem;
	}

	.pedia-entry-form-nav {
		display: grid;
		gap: 0.6rem;
		align-content: start;
	}

	.pedia-entry-form-nav-button {
		display: grid;
		grid-template-columns: 0.9rem minmax(0, 1fr);
		column-gap: 0.55rem;
		row-gap: 0.04rem;
		align-items: center;
		background: color-mix(in srgb, var(--pedia-panel-soft) 92%, black 8%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border: none;
		border-radius: 0.95rem;
		padding: 0.65rem 0.8rem;
		text-align: start;
	}

	.pedia-entry-form-nav-button:not(:disabled):hover {
		transform: none;
	}

	.pedia-entry-form-nav-button::before {
		content: "";
		grid-column: 1;
		grid-row: 1 / span 2;
		inline-size: 0.55rem;
		block-size: 0.55rem;
		align-self: center;
		justify-self: center;
		border-inline-end: 2px solid color-mix(in srgb, var(--pedia-accent) 72%, white 28%);
		border-block-end: 2px solid color-mix(in srgb, var(--pedia-accent) 72%, white 28%);
		transform: rotate(45deg);
		transform-origin: 55% 55%;
		transition: transform 140ms ease;
	}

	.pedia-entry-form-nav-button.is-active::before {
		transform: rotate(-45deg);
	}

	.pedia-entry-form-nav-button.is-active {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--pedia-accent) 10%, transparent) 0%, transparent 46%),
			linear-gradient(165deg, color-mix(in srgb, var(--pedia-panel-soft) 98%, var(--control-bg)) 0%, color-mix(in srgb, var(--pedia-panel-soft) 93%, #16110f 7%) 100%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 28%, var(--border-color)),
			0 4px 12px color-mix(in srgb, black 82%, transparent);
	}

	.pedia-entry-form-nav-button > * {
		min-inline-size: 0;
		grid-column: 2;
	}

	.pedia-entry-form-panel {
		min-inline-size: 0;
	}

	.pedia-entry-form-body {
		gap: 0.65rem;
		display: grid;
		align-self: start;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--pedia-accent) 14%, transparent) 0%, transparent 40%),
			linear-gradient(165deg, color-mix(in srgb, var(--pedia-panel-soft) 98%, var(--control-bg)) 0%, color-mix(in srgb, var(--pedia-panel-soft) 94%, #16110f 8%) 100%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 0.85rem 0.95rem;
	}

	.pedia-entry-form-grid {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
		gap: 0.5rem;
	}

	.pedia-entry-form-subcard {
		background: color-mix(in srgb, var(--pedia-panel) 88%, black 12%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 12%, var(--border-color));
		border-radius: 0.9rem;
		padding: 0.65rem;
	}

	.pedia-entry-form-label-row {
		min-inline-size: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.35rem 0.5rem;
	}

	.pedia-entry-form-field-hint {
		color: color-mix(in srgb, var(--muted-ink) 88%, white 12%);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		background: color-mix(in srgb, var(--pedia-accent) 10%, var(--pedia-panel));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 16%, var(--border-color));
		border-radius: 999px;
		padding-block: 0.1rem;
		padding-inline: 0.35rem;
	}

	.pedia-entry-editor-switch {
		inline-size: fit-content;
		justify-self: start;
		align-self: center;
		gap: 0.2rem;
		background: color-mix(in srgb, var(--pedia-panel) 90%, black 10%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 12%, var(--border-color)),
			0 1px 3px color-mix(in srgb, black 78%, transparent);
		padding: 0.22rem;
	}

	.pedia-entry-editor-switch .pedia-view-chip {
		font-size: 1rem;
		letter-spacing: 0.08em;
	}

	.pedia-entry-form-toggle-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.5rem;
	}

	.pedia-entry-form-toggle {
		min-inline-size: 0;
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--ink);
		font-size: 0.88rem;
		font-weight: 600;
		background: color-mix(in srgb, var(--pedia-panel) 90%, black 10%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 12%, var(--border-color));
		border-radius: 0.75rem;
		padding: 0.5rem 0.65rem;
		cursor: pointer;
	}

	.pedia-entry-form-toggle input {
		inline-size: 1rem;
		block-size: 1rem;
		margin: 0;
		accent-color: color-mix(in srgb, var(--pedia-accent) 72%, white 28%);
	}

	.pedia-entry-form-toggle span {
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}

	.pedia-color-field {
		display: grid;
		gap: 0.35rem;
	}

	.pedia-color-picker-row {
		min-inline-size: 0;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.pedia-color-swatch-control {
		inline-size: 2rem;
		block-size: 2rem;
		min-inline-size: 2rem;
		flex: 0 0 2rem;
		border-radius: 0.45rem;

		& input[type="color"] {
			position: absolute;
			inset: 0;
			z-index: 2;
			inline-size: 100%;
			block-size: 100%;
			opacity: 0;
			background: transparent;
			border: 0;
			padding: 0;
			margin: 0;
			cursor: pointer;
			-webkit-appearance: none;
			appearance: none;
		}
	}

	.pedia-color-preview {
		position: absolute;
		inset: 0;
		z-index: 1;
		display: block;
		background: var(--preview, #000);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, white 30%, transparent);
		border: 1px solid var(--border-color);
		border-radius: inherit;
		pointer-events: none;
	}

	.pedia-color-hex-input {
		min-inline-size: 0;
		flex: 1;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	}

	.pedia-color-values {
		display: grid;
		gap: 0.12rem;
		user-select: text;
	}

	.pedia-color-value {
		color: var(--muted-ink);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.74rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.pedia-textarea-compact {
		min-block-size: 4.75rem;
		max-block-size: 8.75rem;
		line-height: 1.5;
		resize: vertical;
	}

	.pedia-textarea-multiline {
		background: color-mix(in srgb, var(--input-bg) 92%, black 8%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 10%, transparent),
			inset 0 1px 0 color-mix(in srgb, white 4%, transparent);
		padding-block: 0.72rem;
	}

	.pedia-textarea-list {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		tab-size: 2;
	}

	.pedia-collection-hero {
		position: relative;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--collection-accent) 26%, transparent) 0%, transparent 42%),
			linear-gradient(145deg, color-mix(in srgb, var(--collection-background) 82%, var(--pedia-panel-soft)) 0%, color-mix(in srgb, var(--collection-background) 28%, #16110f) 100%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--collection-accent) 34%, var(--border-color)),
			var(--pedia-shadow-soft);
		border-radius: 1rem;
		padding-inline: 1.15rem;
		padding-block-start: 1rem;
		padding-block-end: 1.25rem;
		overflow: clip;
		--collection-accent: var(--pedia-accent);
		--collection-background: var(--pedia-panel-soft);
		--collection-hero-image: none;
	}

	.pedia-collection-hero > * {
		position: relative;
		z-index: 1;
	}

	.pedia-collection-link {
		background: color-mix(in srgb, var(--collection-background, var(--pedia-accent)) 20%, var(--collection-accent)) !important;
		border-color: color-mix(in srgb, var(--collection-accent, var(--pedia-accent)) 70%, var(--border-color)) !important;
		text-shadow: 2px 2px 2px rgb(0, 0, 0 / 0.7);
	}

	.pedia-collection-link:hover,
	.pedia-collection-link:focus-visible {
		background: color-mix(in srgb, var(--collection-background, var(--pedia-accent)) 40%, var(--collection-accent)) !important;
		box-shadow: 0x 1px 2px color-mix(in srgb, black 45%, transparent);
		border-color: color-mix(in srgb, var(--collection-accent, var(--pedia-accent)) 90%, var(--border-color)) !important;
	}

	.pedia-wiki {
		display: grid;
		gap: 1.25rem;
	}

	.pedia-wiki-header-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 1.5rem;
	}

	.civ-icon {
		inline-size: clamp(6rem, 10vw, 8rem);
		block-size: clamp(6rem, 10vw, 8rem);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.pedia-wiki-layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem);
		align-items: start;
		gap: 1.25rem;
	}

	.pedia-wiki-main,
	.pedia-wiki-section,
	.pedia-infobox,
	.pedia-infobox-rows,
	.pedia-credit-grid {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;

		& .section-title {
			font-size: 1.75rem;
		}
	}

	.pedia-wiki-main {
		gap: 2rem;
	}

	.pedia-copy-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}

	.pedia-copy-card,
	.pedia-list-panel,
	.pedia-credit-card,
	.pedia-infobox,
	.pedia-support-table,
	.pedia-figure-card {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		border-radius: 1rem;
		/*padding-block: 1rem;*/

		& .card-title {
			font-size: 1.25rem;
		}
	}

	.pedia-prose-disclosure {
		display: grid;
		gap: 0.45rem;
	}

	.pedia-prose-disclosure[open] .pedia-prose-summary {
		background-image: none;
	}

	.pedia-prose-disclosure[open] .pedia-prose-summary :global(.pedia-prose-clamp) {
		display: none;
	}

	.pedia-prose-disclosure[open] .pedia-prose-toggle-icon {
		transform: rotate(180deg);
	}

	.pedia-prose-disclosure[open] .pedia-prose-toggle-less {
		display: inline;
	}

	.pedia-prose-disclosure[open] .pedia-prose-toggle-more {
		display: none;
	}

	.pedia-prose-summary {
		display: grid;
		gap: 0.45rem;
		background: none;
		padding-inline-start: 0;
		cursor: pointer;
		list-style: none;
	}

	.pedia-prose-summary :global(.pedia-prose-clamp) {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 6;
	}

	.pedia-prose-summary::-webkit-details-marker {
		display: none;
	}

	.pedia-prose-summary::marker {
		display: none;
		content: "";
	}

	.pedia-prose-toggle-row {
		display: inline-flex;
		align-items: center;
		align-self: start;
		gap: 0.35rem;
	}

	.pedia-prose-toggle-more,
	.pedia-prose-toggle-less {
		color: var(--pedia-accent-strong);
		text-transform: uppercase;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.12em;
	}

	.pedia-prose-toggle-less {
		display: none;
	}

	.pedia-prose-toggle-icon {
		color: var(--pedia-accent-strong);
		font-size: 0.9rem;
		line-height: 1;
		transition: transform 150ms ease;
		transform: translateY(-1px);
	}

	.pedia-prose-paragraphs {
		display: grid;
		gap: 0.9rem;
	}

	.pedia-dawn-layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: start;
		gap: 1.5rem;
	}

	.pedia-figure-card {
		min-inline-size: 0;
		margin: 0;
	}

	.pedia-figure-card figcaption {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		color: var(--muted-ink);
		font-size: 0.88rem;
	}

	.pedia-unique-list {
		display: grid;
		gap: 1.5rem;
	}

	.pedia-unique-row {
		display: grid;
		grid-template-columns: minmax(10rem, 14rem) minmax(0, 1fr);
		align-items: start;
		gap: 1.5rem;
	}

	.pedia-unique-figure {
		aspect-ratio: 1;
	}

	.pedia-unique-figure,
	.pedia-infobox-media {
		border-radius: 1rem;
		overflow: hidden;
		/*background: color-mix(in srgb, var(--pedia-panel) 84%, black 16%);*/
		/*box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 16%, var(--border-color));*/
	}

	.pedia-unique-art-credit {
		text-align: center;
		margin-block: 0;
	}

	.pedia-unique-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: start;
		gap: 0.75rem;
	}

	.pedia-unique-pedia {
		display: grid;
		gap: 0.7rem;
		border-top: 1px solid color-mix(in srgb, var(--pedia-accent) 16%, var(--border-color));
		padding-block-start: 0.85rem;
		margin-block-start: 0.85rem;
	}

	.pedia-unique-pedia[open] .pedia-unique-pedia-summary::before {
		content: "−";
	}

	.pedia-unique-pedia-summary {
		position: relative;
		display: inline-flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		color: var(--pedia-accent-strong);
		text-transform: uppercase;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		cursor: pointer;
		list-style: none;
		padding-inline-start: 1.35rem;
	}

	.pedia-unique-pedia-summary::before {
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: 0;
		color: var(--pedia-accent-strong);
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		transform: translateY(-50%);
		content: "+";
	}

	.pedia-unique-pedia-summary::-webkit-details-marker {
		display: none;
	}

	.pedia-unique-pedia-summary::marker {
		content: "";
	}

	.pedia-unique-pedia-summary:focus-visible {
		outline: 2px solid color-mix(in srgb, var(--pedia-accent-strong) 68%, white 32%);
		outline-offset: 0.18rem;
		border-radius: 0.35rem;
	}

	.pedia-unique-pedia-body {
		display: grid;
		gap: 0.75rem;
	}

	.pedia-template-ref-row {
		margin-block-start: 0.9rem;
	}

	.pedia-template-ref {
		color: var(--ink);
		text-decoration: none;
		text-transform: uppercase;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		background: color-mix(in srgb, var(--pedia-accent) 12%, var(--control-bg));
		border: 1px solid color-mix(in srgb, var(--pedia-accent) 26%, var(--border-color));
		border-radius: 999px;
		padding-block: 0.45rem;
		padding-inline: 0.65rem;
	}

	.pedia-entry-support-grid {
		gap: 2rem;
	}

	.pedia-list-panel-summary {
		position: relative;
		cursor: pointer;
		list-style: none;
		padding-inline-start: 1.35rem;
	}

	.pedia-list-panel[open] .pedia-list-panel-summary::before {
		content: "−";
	}

	.pedia-list-panel-summary::before {
		position: absolute;
		inset-block-start: 1rem;
		inset-inline-start: 0;
		color: var(--pedia-accent-strong);
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		content: "+";
	}

	.pedia-list-panel-summary::-webkit-details-marker {
		display: none;
	}

	.pedia-list-panel-summary::marker {
		content: "";
	}

	.pedia-list-panel-summary:focus-visible {
		outline: 2px solid color-mix(in srgb, var(--pedia-accent-strong) 68%, white 32%);
		outline-offset: 0.18rem;
		border-radius: 0.35rem;
	}

	.pedia-name-list {
		display: grid;
		gap: 0.35rem;
		padding-inline-start: 2rem;
		margin: 0;
	}

	.pedia-music-embed {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 16%, var(--border-color));
		border-radius: 0.9rem;
		overflow: hidden;
	}

	.pedia-music-embed iframe {
		inline-size: 100%;
		aspect-ratio: 16 / 9;
		display: block;
		border: 0;
	}

	.pedia-music-preview {
		position: relative;
		display: grid;
		background: color-mix(in srgb, var(--pedia-panel-soft) 90%, black 10%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 18%, var(--border-color));
		border: 0;
		border-radius: 0.9rem;
		padding: 0;
		overflow: hidden;
		cursor: pointer;
	}

	.pedia-music-preview-copy {
		position: absolute;
		inset: auto 0 0;
		display: grid;
		gap: 0.2rem;
		color: var(--ink);
		text-align: left;
		background: linear-gradient(180deg, transparent 0%, color-mix(in srgb, black 78%, transparent) 38%, color-mix(in srgb, black 88%, transparent) 100%);
		padding: 0.9rem;
	}

	.pedia-infobox-row:last-child,
	.pedia-support-row:last-child {
		border-block-end: 0;
		padding-block-end: 0;
	}

	.pedia-credit-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.65rem;
	}

	.pedia-credit-card {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
		color: var(--ink);
		text-decoration: none;
		text-align: start;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 30%, transparent) 0%, transparent 45%),
			linear-gradient(165deg, color-mix(in srgb, var(--pedia-panel) 80%, var(--control-bg)) 0%, color-mix(in srgb, var(--pedia-panel-soft) 95%, #16110f 5%) 100%);
		box-shadow: var(--pedia-shadow-soft);
		border: 1px solid color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 40%, var(--border-color));
		border-radius: 1rem;
		padding-block: 2rem;
		padding-inline: 1.5rem;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.pedia-credit-card {
		padding-block: 0.8rem;
		padding-inline: 0.95rem;
	}

	a.pedia-credit-card:hover {
		box-shadow: 0 6px 8px color-mix(in srgb, black 75%, transparent);
		border-color: color-mix(in srgb, var(--person-highlight, var(--pedia-accent)) 45%, var(--border-color));
		transform: translateY(-2px);
	}

	.pedia-collection-editor {
		background: color-mix(in srgb, var(--pedia-panel-soft) 92%, black 8%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pedia-accent) 14%, var(--border-color));
		border-radius: 1rem;
		padding: 1rem;
	}

	.pedia-action-row {
		display: flex;
		flex-direction: column;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}

	.pedia-category-editor-input-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
		gap: 0.8rem;
	}

	.pedia-author-works {
		gap: 0.7rem;
	}

	.pedia-author-work {
		inline-size: 100%;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.85rem;
		color: var(--ink);
		text-decoration: none;
		font: inherit;
		text-align: left;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--catalog-accent) 40%, transparent) 0%, transparent 35%),
			linear-gradient(145deg, color-mix(in srgb, var(--catalog-surface) 65%, var(--pedia-panel)) 0%, color-mix(in srgb, var(--catalog-surface) 20%, #121212) 100%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 35%, var(--border-color));
		border: 0;
		border-radius: 1rem;
		padding-block: 1.1rem;
		padding-inline: 1rem;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease,
			background 150ms ease;
		cursor: pointer;
		--catalog-accent: var(--pedia-accent);
		--catalog-surface: var(--pedia-panel-soft);
	}

	.pedia-author-work:hover {
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 60%, var(--border-color)),
			0 4px 6px color-mix(in srgb, black 80%, transparent);
	}

	.pedia-author-work.is-current {
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--catalog-accent) 28%, var(--border-color)),
			0 0 0 1px color-mix(in srgb, var(--catalog-accent) 18%, transparent);
	}

	.pedia-author-work-icon {
		inline-size: 5rem;
		block-size: 5rem;
		display: grid;
		flex: 0 0 auto;
		place-items: center;
	}

	.pedia-author-work-pill {
		color: color-mix(in srgb, white 85%, var(--catalog-accent));
		text-transform: uppercase;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-shadow: 1px 1px 1px color-mix(in srgb, var(--catalog-accent) 20%, #000);
	}

	.pedia-author-work-meta {
		color: var(--muted-ink);
		font-size: 0.9rem;
	}

	.pedia-infobox {
		position: sticky;
		inset-block-start: 1rem;
		max-block-size: calc(100dvh - 2rem);
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--infobox-accent) 30%, transparent) 0%, transparent 42%),
			linear-gradient(165deg, color-mix(in srgb, var(--infobox-surface) 40%, var(--pedia-panel)) 0%, color-mix(in srgb, var(--pedia-panel) 85%, black 15%) 100%);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--infobox-accent) 24%, var(--border-color)),
			0 4px 6px color-mix(in srgb, black 50%, transparent);
		border-radius: 1rem;
		padding: 1rem;
		overflow: auto;
		--infobox-accent: var(--pedia-accent);
		--infobox-surface: var(--pedia-panel-soft);
	}

	.pedia-infobox-media {
		display: grid;
		place-items: center;
		inline-size: 100%;
		aspect-ratio: 4 / 3;
		min-block-size: 0;
		max-block-size: min(42dvh, 19rem);
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--infobox-accent) 22%, transparent) 0%, transparent 40%),
			linear-gradient(180deg, color-mix(in srgb, var(--infobox-surface) 22%, var(--pedia-panel)) 0%, color-mix(in srgb, var(--pedia-panel) 88%, black 12%) 100%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--infobox-accent) 22%, var(--border-color));
	}

	.pedia-infobox-caption {
		margin-block: 0;
	}

	.pedia-infobox-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.7fr);
		align-items: center;
		gap: 0.4rem;
		border-block-end: 1px solid color-mix(in srgb, var(--infobox-accent) 20%, var(--border-color));
		padding-block: 0.55rem;

		&:has(.pedia-infobox-values) {
			align-items: flex-start;
		}
	}

	.pedia-infobox-values {
		display: grid;
		justify-items: end;
		gap: 0.2rem;
	}

	/*.pedia-collection-hero::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 0;
		background-image: var(--collection-hero-image);
		background-position: center;
		background-repeat: no-repeat;
		background-size: cover;
		filter: grayscale(0.5) saturate(0.8) brightness(0.2);
		opacity: 0.7;
		pointer-events: none;
	}*/

	/*.pedia-unique-pedia > summary {
		list-style: none;
		background: none;
		padding: 0;
	}*/

	/*.pedia-unique-pedia > summary::-webkit-details-marker {
		display: none;
	}*/

	/*.pedia-unique-pedia > summary::marker {
		content: "";
	}*/

	@media (max-width: 1100px) {
		.pedia-converter-grid,
		.pedia-copy-grid,
		.pedia-wiki-layout,
		.pedia-unique-row,
		.pedia-dawn-layout {
			grid-template-columns: 1fr;
		}

		.pedia-infobox {
			position: static;
		}

		.pedia-toolbar {
			grid-template-columns: minmax(0, 1fr);
			align-items: start;
		}

		.pedia-toolbar-actions {
			inline-size: 100%;
			justify-content: stretch;
		}

		.pedia-search {
			flex: 1 1 auto;
			field-sizing: fixed;
		}
	}

	@media (max-width: 720px) {
		.pedia-toolbar,
		.pedia-catalog-shell,
		.pedia-wiki,
		.pedia-converter-shell {
			padding: 1rem;
		}

		.pedia-entry-toolbar,
		.pedia-toolbar-actions {
			flex-direction: column;
			align-items: stretch;
		}

		.pedia-toolbar,
		.pedia-entry-toolbar {
			/*position: sticky;
			z-index: 8;*/
			gap: 0.6rem;
			/*background: color-mix(in srgb, var(--pedia-panel) 92%, black 8%);
			backdrop-filter: blur(10px);
			border: 1px solid color-mix(in srgb, var(--pedia-accent) 18%, var(--border-color));*/
		}

		.pedia-entry-toolbar > .pedia-button,
		.pedia-entry-toolbar .pedia-link-row,
		.pedia-entry-toolbar .pedia-link-row .pedia-button {
			inline-size: 100%;
		}

		.pedia-entry-toolbar .pedia-link-row .pedia-button {
			justify-content: center;
		}

		.pedia-view-switch {
			inline-size: 100%;
			justify-content: stretch;
		}

		.pedia-view-chip {
			flex: 1 1 0;
			text-align: center;
		}

		.pedia-preview-grid {
			grid-template-columns: 1fr;
		}

		.pedia-editor-panel-head,
		.pedia-entry-form {
			grid-template-columns: 1fr;
		}

		.pedia-entry-form-nav {
			grid-template-columns: 1fr;
		}

		.pedia-entry-editor-switch {
			inline-size: fit-content;
		}

		.pedia-catalog-group-head {
			flex-direction: column;
			align-items: start;
		}

		.pedia-catalog-activity-item {
			align-items: start;
			flex-direction: column;
		}

		.pedia-catalog-map-frame {
			min-block-size: 24rem;
		}

		.pedia-catalog-map-preview {
			min-block-size: 24rem;
		}

		.pedia-catalog-map-preview-copy {
			inset-inline-start: 1rem;
			inset-inline-end: 1rem;
			inset-block-end: 1rem;
			max-inline-size: none;
		}

		.pedia-wiki-header-row {
			grid-template-columns: 1fr;
			justify-items: start;
			gap: 0.85rem;
		}

		.pedia-wiki-header h2 {
			font-size: 1.8rem;
			line-height: 1.05;
		}

		.civ-icon {
			inline-size: 5.5rem;
			block-size: 5.5rem;
		}

		.pedia-catalog-row {
			padding: 0.95rem;
			gap: 0.85rem;
		}

		.pedia-catalog-row-main { gap: .75rem; }
		.pedia-catalog-icon { inline-size: 5.25rem; }
		.pedia-catalog-civ-title { font-size: 1.5rem; }

		.pedia-credit-grid,
		.pedia-name-lists,
		.pedia-support-table,
		.pedia-collection-grid {
			grid-template-columns: 1fr;
		}

		.pedia-wiki {
			gap: 1rem;
		}

		.pedia-wiki-main {
			gap: 2rem;
		}

		.pedia-wiki-section .section-title {
			font-size: 1.4rem;
		}

		.pedia-wiki-header :global(.section-copy) {
			font-size: 0.96rem;
			max-inline-size: 34rem;
		}

		.pedia-dawn-layout,
		.pedia-unique-row,
		.pedia-entry-support-grid {
			gap: 1rem;
		}

		.pedia-entry-support-grid {
			display: grid;
			grid-template-columns: 1fr;
		}

		.pedia-unique-figure-stack {
			inline-size: min(100%, 14rem);
			justify-self: center;
		}

		.pedia-unique-head {
			flex-direction: column;
			align-items: start;
		}

		.pedia-author-work {
			grid-template-columns: 1fr;
			justify-items: start;
			padding: 0.95rem;
		}

		.pedia-author-work-icon {
			inline-size: 4rem;
			block-size: 4rem;
		}

		.pedia-author-work-meta span {
			inline-size: 100%;
		}

		.pedia-infobox {
			order: -1;
			max-block-size: none;
			overflow: visible;
			padding: 0.9rem;
		}

		.pedia-markup-input,
		.pedia-preview-panel textarea,
		.pedia-json-editor {
			min-block-size: 14rem;
			max-block-size: 24rem;
			padding: 0.85rem;
		}

		.pedia-category-editor-input-row {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 560px) {
		.pedia-page {
			gap: 0.75rem;
		}

		.pedia-wiki-main {
			gap: 1.6rem;
		}

		.pedia-wiki-header-row {
			gap: 0.75rem;
		}

		.pedia-wiki-header h2 {
			font-size: 1.55rem;
		}

		.civ-icon {
			inline-size: 4.75rem;
			block-size: 4.75rem;
		}

		.pedia-catalog-icon { inline-size: 4.75rem; }

		.pedia-catalog-civ-title {
			font-size: 1.45rem;
		}

		.pedia-catalog-detail-card,
		.pedia-credit-card,
		.pedia-editor-panel,
		.pedia-converter-panel,
		.pedia-converter-side-card,
		.pedia-preview-panel,
		.pedia-issues {
			padding: 0.85rem;
		}

		.pedia-unique-row {
			gap: 0.8rem;
		}

		.pedia-template-ref-row {
			gap: 0.45rem;
		}

		.pedia-unique-figure {
			max-inline-size: 12rem;
		}


		.pedia-name-list {
			padding-inline-start: 1.4rem;
		}
	}

	.pedia-page, .pedia-wiki, .pedia-author-overview, .pedia-catalog-shell, .pedia-author-civs-accordion,
	.pedia-catalog-entry-list, .pedia-catalog-group, .pedia-wiki-main, .pedia-wiki-section, .pedia-author-works {
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	.pedia-author-overview, .pedia-wiki, .pedia-catalog-shell { grid-template-columns: minmax(0, 1fr); }
	.catalog-search { grid-column: 1 / -1; display: flex; align-items: center; gap: .6rem; }
	.catalog-search .pedia-search { field-sizing: fixed; flex: 1; }
	.catalog-search .pedia-button[aria-pressed=true], .pedia-favorite[aria-pressed=true] {
		background: color-mix(in srgb, var(--pedia-accent) 18%, var(--pedia-panel));
		color: var(--pedia-accent-strong); border-color: var(--pedia-accent);
	}
	.empty-results { justify-items: start; }
	.recent-civ { grid-template-columns: auto minmax(0, 1fr); gap: .7rem; }
	.recent-icon { width: 3.2rem; aspect-ratio: 1; }
	.recent-civ .pedia-catalog-activity-main { gap: .25rem; }
	.recent-civ .card-title, .recent-civ .pedia-catalog-activity-main, .pedia-catalog-identity {
		color: white;
		text-shadow: 0 1px 2px #000c, 1px 2px 4px #0009;
		line-height: 1.24;
	}
	.recent-civ .added-by { font-size: .83rem; font-weight: 600; }
	.pedia-catalog-entry-list { container-type: inline-size; }
	.pedia-catalog-row { padding: 1rem; isolation: isolate; overflow-wrap: anywhere; }
	.pedia-catalog-row-main::after { content: ""; position: absolute; inset: 0; z-index: 1; }
	.pedia-catalog-row-main:focus-visible::after { outline: 3px solid var(--pedia-accent-strong); outline-offset: -4px; border-radius: 1rem; }
	.pedia-catalog-detail-card, .pedia-favorite { position: relative; z-index: 2; pointer-events: auto; }
	.pedia-catalog-detail-card {
		display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: .7rem; color: var(--ink);
		text-align: start; font: inherit; border: 1px solid transparent; white-space: normal;
	}
	.pedia-favorite {
		display: grid; place-items: center; min-width: 2.55rem; height: 2.55rem; color: white; background: #151516e8;
		border: 1px solid #ffffff45; border-radius: .7rem; font: 1.45rem/1 var(--font-body); padding: 0;
	}
	.pedia-catalog-detail-card:hover, .pedia-favorite:hover { border-color: var(--pedia-accent-strong); }
	.unique-thumb { width: 3rem; aspect-ratio: 1; font-size: 1.35rem; }
	.unique-summary { min-width: 0; display: grid; gap: .15rem; line-height: 1.2; }
	.unique-summary span { color: var(--muted-ink); font-size: .9rem; }
	.unique-summary .eyebrow { white-space: normal; font-size: .71rem; }
	.match-excerpt { grid-column: 1 / -1; padding: .6rem .85rem; background: #151516db; color: white; border-radius: .6rem; margin: 0; }
	mark { background: #ffeba3; color: #282016; border-radius: .18rem; text-shadow: none; }
	.version-label { font-weight: 700; }
	@container (min-width: 61rem) {
		.pedia-catalog-row { grid-template-columns: minmax(18rem, 30%) minmax(0, 1fr); padding: 1.15rem; gap: 1rem; }
		.pedia-catalog-row:has(> .pedia-catalog-collection-pills) { row-gap: .65rem; }
		.pedia-catalog-row > .pedia-catalog-collection-pills { grid-area: 1 / 2; justify-content: flex-end; align-self: end; }
		.pedia-catalog-collection-pills + .pedia-catalog-row-main { grid-area: 1 / 1 / span 2; }
		.pedia-catalog-collection-pills ~ .pedia-catalog-row-details { align-self: start; }
		.pedia-catalog-row-details:has(> :nth-child(4)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	}
	.entry-pager, .entry-tools { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
	.entry-pager > span { color: var(--muted-ink); font-variant-numeric: tabular-nums; font-size: .88rem; }
	.entry-pager [aria-label] { font-size: 1.4rem; padding: .42rem .85rem; line-height: 1.2; }
	.entry-pager .pedia-button:first-child { white-space: normal; }
	.pedia-entry-toolbar { flex-wrap: wrap; }
	.manage { position: relative; }
	.manage summary { list-style: none; cursor: pointer; }
	.manage summary::-webkit-details-marker { display: none; }
	.manage summary::after { content: "▾"; margin-left: .5rem; }
	.manage-actions { position: absolute; top: calc(100% + .4rem); right: 0; z-index: 10; padding: .6rem; display: grid; gap: .4rem; background: var(--pedia-panel); border: 1px solid var(--pedia-border); border-radius: 1rem; box-shadow: var(--pedia-shadow); }
	.manage-actions hr { width: 100%; border: 0; border-top: 1px solid var(--pedia-border); margin: .25rem 0; }
	.pedia-unique-figure { inline-size: min(14rem, 100%); font-size: 2rem; }
	.pedia-unique-figure-stack { justify-items: center; }
	.pedia-infobox-media:has(:global(.missing)) { aspect-ratio: auto; min-block-size: 3rem; }
	.pedia-infobox-values { overflow-wrap: anywhere; min-inline-size: 0; }
	.swatch-copy { display: inline-flex; align-items: center; gap: .45rem; background: none; border: 0; padding: .35rem 0; color: var(--ink); font: inherit; }
	.swatch-copy:hover, .pedia-infobox-values small { color: var(--pedia-accent-strong); }
	.swatch-copy .pedia-color-swatch-dot { inline-size: 1.3rem; block-size: 1.3rem; }
	.extra-facts summary { display: none; }
	@media(max-width: 1100px) {
		.extra-facts summary { display: list-item; cursor: pointer; padding-block: .6rem; font-weight: 700; }
		.pedia-infobox { order: -1; max-block-size: none; }
		.pedia-infobox-media { max-height: 15rem; }
		.pedia-unique-figure-stack { justify-self: center; }
	}
	@media(max-width: 720px) {
		.catalog-search { flex-wrap: wrap; }
		.catalog-search .pedia-search { flex: 1 1 100%; }
		.catalog-search button { flex: 1; }
		.pedia-author-overview { padding: .7rem; gap: .7rem; }
		.pedia-author-overview .inline { flex-wrap: wrap; max-width: 100%; }
		.pedia-author-overview .section-title { font-size: 1.45rem; }
		.pedia-catalog-row { padding: .7rem; gap: .65rem; }
		.entry-tools .manage { margin-inline-start: auto; order: 3; }
		.entry-pager { justify-content: start; }
		.pedia-infobox-media { max-height: 11rem; }
	}
	.section-edit { background: none; color: var(--pedia-accent-strong); font: 600 .86rem var(--font-body); align-self: start; border: none; }
	.manage summary::before { display: none; }
	.section-heading { display: flex; align-items: baseline; gap: .6rem; flex-wrap: wrap; }
	.section-heading .section-edit { align-self: baseline; }
	.section-edit { min-height: 2rem; padding-inline: .4rem; border-radius: .5rem; }
	.section-edit:hover { background: var(--control-bg); }
	.pedia-editor-panel, .editor-content, .pedia-entry-form-body, .pedia-entry-form-grid > *, .pedia-entry-form-subcard {
		min-width: 0;
	}
	.pedia-editor-panel { grid-template-columns: minmax(0,1fr); padding-block-start: 0; }
	.sticky-editor, .editor-content { align-self: stretch; width: 100%; }
	.pedia-editor-panel .sticky-editor { background: color-mix(in srgb, var(--pedia-panel) 98%, #161616); }
	.pedia-infobox-row:has(.swatch-copy) { grid-template-columns: minmax(0, 1fr) auto; }
	@media (max-width: 720px) {
		.pedia-view-switch .pedia-view-chip { flex: 1 1 auto; padding-inline: .55rem; font-size: .81rem; letter-spacing: .04em; white-space: nowrap; }
		.pedia-entry-editor-switch .pedia-view-chip { padding-inline: .25rem; }
		.pedia-entry-editor-switch { max-width: 100%; gap: .1rem; }
		.pedia-infobox-row:has(.swatch-copy) { grid-template-columns: minmax(0, 1fr); }
		.pedia-infobox-row:has(.swatch-copy) .pedia-infobox-values { justify-items: start; }
		.swatch-copy { min-height: 44px; }
		.pedia-button, .pedia-favorite, .section-edit { min-height: 44px; }
		.entry-pager [aria-label] { min-width: 44px; text-align: center; }
	}
	.sticky-editor { position: sticky; top: 0; z-index: 6; align-self: start; padding-block: .85rem; background: var(--pedia-panel); border-bottom: 1px solid var(--pedia-border); }
	.sticky-editor .pedia-editor-panel-head { align-items: center; }
	.editor-state { color: var(--muted-ink); font-size: .87rem; }
	.editor-state.dirty { color: var(--pedia-accent-strong); }
	.field-alert { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; padding-top: .5rem; }
	.field-alert button { font: inherit; text-align: start; text-decoration: underline; border: 0; background: none; color: var(--pedia-accent-strong); padding: 0; }
	.art-field { display: flex; align-items: center; gap: .45rem; }
	.art-thumb { display: grid; place-items: center; overflow: hidden; height: 3rem; width: 3rem; flex-shrink: 0; }
	.editor-content .pedia-field { min-inline-size: 0; field-sizing: fixed; }
	.editor-content [aria-invalid=true] { border-color: var(--pedia-accent-strong); }
	.editor-layout { display: grid; gap: .65rem; }
	.pedia-editor-panel.previewing { position: sticky; top: 0; z-index: 6; background: var(--pedia-panel); padding-bottom: 0; }
	@media(max-width: 1150px) {
		.sticky-editor .pedia-editor-panel-head { grid-template-columns: minmax(0, 1fr); gap: .45rem; }
		.sticky-editor .stack { display: flex; flex-flow: row wrap; gap: .25rem .6rem; align-items: center; }
	}
	@media(max-width: 720px) {
		.pedia-editor-panel { padding: 0 .5rem .65rem; }
		.pedia-entry-form, .pedia-entry-form-nav, .pedia-preview-grid, .pedia-entry-form-body, .editor-content { grid-template-columns: minmax(0,1fr); }
		.pedia-entry-editor-button-row { gap: .35rem; }
		.pedia-entry-editor-button-row .pedia-button { padding: .48rem; font-size: .88rem; white-space: normal; flex: 1; justify-content: center; }
		.pedia-entry-editor-switch { flex-basis: 100%; }
		.sticky-editor { padding-block: .55rem; }
		.pedia-entry-form-body { padding: .65rem; }
		.editor-content :global(.inline) { flex-wrap: wrap; }
		.editor-content :global(.text-nowrap) { white-space: normal; }
	}
</style>
