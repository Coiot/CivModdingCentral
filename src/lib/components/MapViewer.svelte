<script>
	import { digitInput, numericInput } from "../utils/numericInput.js";
	import PageState from "./PageState.svelte";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	let confirmation;
	import { onDestroy, tick } from "svelte";
	import MapBrowser from "./MapBrowser.svelte";
	import MapCode from "./MapCode.svelte";
	import UndoRedoIcon from "./UndoRedoIcon.svelte";
	import { normalizeSearchText } from "../utils/searchText.js";
	import { hasPediaCloudConfig, loadPediaEntriesFromCloud } from "../utils/pediaCloud.js";
	import { BUILTIN_MODDED_CIVS } from "../data/moddedCivsPedia.js";
	import { describeMap, mapHref, civDefine, validDefine } from "../map/catalog.js";
	import { buildYnaempInsertSql, normalizeYnaempRows, rowError } from "../map/ynaemp.js";
	import { afterRouteLayout, followSection } from "../utils/sectionNavigation.js";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import { mapLinks } from "../data/helpfulLinks.js";
	import { buildHexVertices, computeMapMetrics, tileCenter } from "../map/hex.js";
	import { resolveTerrainColor } from "../map/colors.js";
	import { computeTooltipBridgeRect, computeTooltipCoords } from "../map/tooltip.js";
	import { NOTE_PIN_PATHS } from "../map/glyphs.js";
	import { buildLikelyMapPrefetchQueue } from "../map/prefetch.js";
	import { findTileAtPoint } from "../map/hit-testing.js";
	import { materializeMapLabels, normalizeMapLabels, selectVisibleMapLabels } from "../map/labels.js";
	import { createClient } from "@supabase/supabase-js";
	import { maps as defaultMaps } from "../config/maps.js";
	import {
		buildPinsSignature as buildPinsSignatureUtil,
		normalizePins as normalizePinsUtil,
		normalizeToken as normalizeTokenUtil,
		parseHexInput as parseHexInputUtil,
		sanitizeHexColor as sanitizeHexColorUtil,
	} from "../map/pins.js";
	import { buildCbrxTslLua, buildCbrxTslSql, buildTslModInfo, findDuplicateCivs, normalizePinsForExport } from "../map/cbrx-export.js";
	import { buildZipBlob } from "../map/zip.js";
	import { createMapSaveQueue, canPushCloudPins as canPushCloudPinsUtil, hasCloudPinSyncConfig as hasCloudPinSyncConfigUtil, resolveCloudSyncAction } from "../map/sync.js";

	let { mapItem: providedMapItem = null, maps: providedMaps = defaultMaps, selectedMapId = "", onSelectMap = null, canEdit = false, authUser = null, authAccessToken = "" } = $props();

	const STORAGE_PREFIX = "cmc-map";
	const CBRX_PIN_RESET_VERSION = 1;
	const DEFAULT_TSL_TABLE_NAME = "Civilization_TSLs";
	const BASE_CACHE_VERSION = 1;
	const BASE_CACHE_NAME = `${STORAGE_PREFIX}-base-v${BASE_CACHE_VERSION}`;
	const BASE_PREFETCH_LIMIT = 3;
	const LAST_MAP_STORAGE_KEY = `${STORAGE_PREFIX}:last-map-id`;
	const PIN_EDIT_TARGET_STORAGE_KEY = `${STORAGE_PREFIX}:pin-edit-target`;
	const YNAEMP_SESSION_STORAGE_KEY = `${STORAGE_PREFIX}:ynaemp-support`;
	const TSL_LIST_KEY = `${STORAGE_PREFIX}:quick-tsl`;
	const TSL_MODE_KEY = `${STORAGE_PREFIX}:tsl-mode`;
	const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
	const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
	const SUPABASE_PINS_TABLE = import.meta.env.VITE_SUPABASE_PINS_TABLE || "cmc_map_pins";
	const SUPABASE_LABELS_TABLE = import.meta.env.VITE_SUPABASE_LABELS_TABLE || "cmc_map_labels";
	const DEFAULT_GAME_DEFINE_PREFIX = "CIVILIZATION_";
	const DEFAULT_SETTINGS = {
		showPins: true,
		showLabels: true,
		showRiverLabels: true,
		showRegionLabels: true,
		hideDecorations: false,
		flattenLandWater: false,
		grayscaleTerrain: false,
	};
	const icons = {
		chevron:"m6 9 6 6 6-6", minus:"M5 12h14", plus:"M5 12h14M12 5v14",
		tools:"M3 4h18v16H3zM14 4v16", full:"M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
		exit:"M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3", close:"M5 5l14 14M19 5 5 19",
		edit:"M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
		labels:"M4 8V5h16v3M12 5v15m-4 0h8", notes:"M4 3h16v12l-6 6H4ZM14 21v-6h6M8 8h8m-8 4h5",
		export:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
		ynaemp:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z",
		settings:"m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5",
	};
	const toolTitles = { edit:"Civilization Pins", labels:"Map Labels", notes:"Tile Notes", export:"TSL Export", ynaemp:"YnAEMP", settings:"Layers & Settings" };
	const layerTitles = { showPins:"Civilization pins", showLabels:"Map labels", showRiverLabels:"Rivers", showRegionLabels:"Regions", hideDecorations:"Hide decorations", grayscaleTerrain:"Grayscale terrain" };
	const PANEL_TAB_ORDER = ["edit", "labels", "notes", "export", "ynaemp", "settings"];
	const KNOWN_NATURAL_WONDER_FEATURES = new Set([
		"FEATURE_CRATER",
		"FEATURE_FUJI",
		"FEATURE_MESA",
		"FEATURE_REEF",
		"FEATURE_VOLCANO",
		"FEATURE_GIBRALTAR",
		"FEATURE_GEYSER",
		"FEATURE_FOUNTAIN_YOUTH",
		"FEATURE_POTOSI",
		"FEATURE_EL_DORADO",
		"FEATURE_SRI_PADA",
		"FEATURE_MT_SINAI",
		"FEATURE_MT_KAILASH",
		"FEATURE_ULURU",
		"FEATURE_LAKE_VICTORIA",
		"FEATURE_KILIMANJARO",
		"FEATURE_SOLOMONS_MINES",
	]);

	let viewportEl = $state();
	let canvasEl = $state();
	let miniature = $state();
	let resizeObserver;

	let baseData = $state(null);
	let mapMetrics = $state(null);
	let mapTiles = $state([]);
	let tileLookup = $state(new Map());

	let loading = $state(true);
	let loadingMessage = $state("Loading map...");
	let mapTransitioning = $state(false);
	let error = $state("");
	let debugInfo = $state("");

	let mapPins = $state([]);
	let localPins = $state([]);
	let sharedPins = $state([]);
	let mapLabels = $state([]);
	let staticMapLabelDefs = $state([]);
	let customMapLabelDefs = $state([]);
	let notesByKey = $state({});
	let settings = $state({ ...DEFAULT_SETTINGS });

	let pinViewMode = $state("combined");
	let pinEditTarget = $state("local");

	function requestedPanel() {
		const panel = typeof window !== "undefined" && new URLSearchParams(location.search).get("panel");
		return PANEL_TAB_ORDER.includes(panel) ? panel : "";
	}
	let panelTab = $state(requestedPanel() || "edit");
	let panelCollapsed = $state(true);
	let panelCollapsedPreference = $state(true);
	let selectedTileKey = $state("");
	let hoveredTileKey = $state("");
	let hoverPointer = $state(null);

	let viewportWidth = $state(0);
	let viewportHeight = $state(0);
	let scale = $state(1);
	let minScale = $state(0.2);
	let maxScale = $state(4);
	let translateX = $state(0);
	let translateY = $state(0);

	let activePointerId = $state(null);
	let activePointers = new Map();
	let isDragging = $state(false);
	let dragMoved = $state(false);
	let wheelZoomRafId = null;
	let wheelZoomDelta = 0;
	let wheelZoomFocus = null;
	let dragStartX = $state(0);
	let dragStartY = $state(0);
	let dragTranslateX = $state(0);
	let dragTranslateY = $state(0);
	let isPinching = $state(false);
	let pinchStartDistance = $state(0);
	let pinchStartScale = $state(1);
	let pinchCenter = $state({ x: 0, y: 0 });
	let hasUserViewportInteraction = $state(false);

	let editPinCivInput = $state("");
	let editPinId = $state("");
	let editPinGameDefineInput = $state("");
	let editPinLeaderInput = $state("");
	let editPinCapitalInput = $state("");
	let editPinAuthorInput = $state("");
	let editPinPrimaryInput = $state("#243746");
	let editPinSecondaryInput = $state("#f3d37f");
	let editPinPrimaryHexInput = $state("#243746");
	let editPinSecondaryHexInput = $state("#f3d37f");
	let editPinIsIsland = $state(false);
	let copiedPinTemplate = $state(null);
	let inspectedPinId = $state("");
	let editLabelId = $state("");
	let editLabelNameInput = $state("");
	let editLabelTypeInput = $state("region");
	let editLabelPriorityInput = $state("standard");
	let editLabelVariantInput = $state("land");
	let editLabelSizeInput = $state("1");
	let editLabelRotationInput = $state("0");
	let editLabelMinZoomInput = $state("");
	let editLabelMaxZoomInput = $state("");
	let pinStatus = $state("");
	let labelStatus = $state("");
	let notesDraft = $state("");
	let notesStatus = $state("");
	let previewTab = $state("SQL");
	let exportSortMode = $state("civ");
	let exportSqlText = $state("");
	let exportLuaText = $state("");
	let exportModInfoText = $state("");
	let exportModId = $state("");
	let exportStatus = $state("");
	let exportWarnings = $state([]);
	let exportPinCount = $state(0);
	let exportPinScope = $state("all");
	let ynaempCivilizationTypeInput = $state("");
	let ynaempAltXInput = $state("");
	let ynaempAltYInput = $state("");
	let ynaempAltCapitalNameInput = $state("");
	let ynaempStatus = $state("");
	let ynaempSavedRows = $state([]);
	let ynaempSessionReady = $state(false);
	let fitScaleLimit = $state(1);
	const pinSaves = createMapSaveQueue();
	const labelSaves = createMapSaveQueue();
	const pinPulls = new Set();
	const labelPulls = new Set();
	let pinCloudSyncNeedsFeedback = false;
	let cloudSyncQueued = false;
	let cloudSyncVisibilityHandler = null;
	let cloudSyncFocusHandler = null;
	let realtimeClient = null;
	let realtimePinsChannel = null;
	let realtimeLabelsChannel = null;
	let realtimeSubscribedMapId = "";
	let mapPrefetchIdleHandle = null;
	let mapPrefetchTimeoutHandle = null;
	const notePinPathCache = new Map();
	const basePayloadMemoryCache = new Map();
	const baseLayerRenderCache = new Map();
	let lastInitializedMapId = "";
	let activeMapId = $state(typeof window === "undefined" ? "" : new URLSearchParams(location.search).get("map") || "");
	let mapLoadToken = 0;
	let mapPinCounts = $state({});
	let browser = $state(), viewer = $state(), layerMenu = $state();
	let narrow = $state(false), fullscreen = $state(false), sheet = $state("");
	let smallScreen = $state(false);
	const compact = $derived(narrow || smallScreen);
	let sheetExpanded = $state(false);
	let nativeFull = false;
	let pendingTile = null;
	const catalog = $derived(maps.map(describeMap));
	const supported = $derived(catalog.filter(map => map.supported).sort((a,b) => a.title.localeCompare(b.title)));
	$effect(() => {
		if (!viewer || !compact || !sheet || fullscreen) return;
		const root = viewer;
		return afterRouteLayout(root, () => {
			root.scrollIntoView({block:"start", behavior:"instant"});
		});
	});
	$effect(() => {
		if (!viewer || !compact || sheet !== "tools") return;
		const tab = panelTab;
		const root = viewer;
		return afterRouteLayout(root, () => {
			const active = root.querySelector("#map-tools-tab-" + tab);
			if (active) active.parentElement.scrollLeft = active.offsetLeft - 12;
		});
	});
	const currentInfo = $derived(catalog.find(map => map.id === currentMap?.id));

	const maps = $derived.by(() => (Array.isArray(providedMaps) && providedMaps.length ? providedMaps : defaultMaps));
	const preferredDefaultMapId = $derived.by(() => {
		if (!maps.length) {
			return "";
		}
		const cbrx = maps.find((entry) => entry?.id === "cbrx");
		return String(cbrx?.id || maps[0]?.id || "");
	});
	const currentMap = $derived.by(() => {
		const normalizedId = String(activeMapId || "").trim();
		if (normalizedId) {
			const byId = maps.find((entry) => entry?.id === normalizedId);
			if (byId) {
				return byId;
			}
		}
		if (providedMapItem?.id) {
			return providedMapItem;
		}
		const fallbackId = preferredDefaultMapId;
		if (fallbackId) {
			return maps.find((entry) => entry?.id === fallbackId) || maps[0] || null;
		}
		return maps[0] || null;
	});
	const currentMapPrefix = $derived(currentInfo?.prefix);
	const currentMapSupportsYnaemp = $derived(currentInfo?.supported);

	const selectedTile = $derived(selectedTileKey ? tileLookup.get(selectedTileKey) || null : null);
	const hoveredTile = $derived(hoveredTileKey ? tileLookup.get(hoveredTileKey) || null : null);
	const selectedTilePins = $derived.by(() => (selectedTile ? pinsForTile(selectedTile) : []));
	const selectedTileCustomLabels = $derived.by(() => (selectedTile ? labelsForTile(selectedTile) : []));
	const hoveredTilePins = $derived.by(() => (hoveredTile ? pinsForTile(hoveredTile) : []));
	const selectedCivToken = $derived(editPinCivInput.trim());
	const matchedSelectedPin = $derived(editPinId && (pinEditTarget === "shared" ? sharedPins : localPins).find(pin => pin.id === editPinId));
	const inspectedTilePin = $derived.by(() => {
		if (!selectedTilePins.length) {
			return null;
		}
		const inspectedTarget = inspectedPinId ? selectedTilePins.find((pin) => String(pin.id || "") === String(inspectedPinId)) || null : null;
		if (inspectedTarget) {
			return inspectedTarget;
		}
		return selectedTilePins[0];
	});
	const inspectedTilePinSource = $derived.by(() => (inspectedTilePin ? resolvePinSource(inspectedTilePin) : ""));
	const inspectedTilePinPrimaryDisplay = $derived.by(() => formatColorDisplay(inspectedTilePin?.primary, "#243746"));
	const inspectedTilePinSecondaryDisplay = $derived.by(() => formatColorDisplay(inspectedTilePin?.secondary, "#f3d37f"));
	const ynaempCivilizationType = $derived(ynaempCivilizationTypeInput.trim());
	const ynaempError = $derived(rowError(ynaempCivilizationType, ynaempAltXInput, ynaempAltYInput, baseData?.width, baseData?.height));
	const civOptions = $derived([...new Set([
		...ynaempSavedRows.map(r => r.civilizationType),
		...[...localPins,...sharedPins].map(pin => validDefine(pin.gameDefineName) ? pin.gameDefineName : civDefine(pin.civ)),
	])].filter(validDefine).sort());
	let showSql = $state(loadSessionJson(TSL_MODE_KEY, "quick") === "sql");
	let quickTiles = $state.raw(loadQuickTiles());
	const keptTile = $derived(quickTiles.find(point => point.id === activeMapId));
	const alreadyKept = $derived(keptTile && keptTile.x === selectedTile?.col && keptTile.y === selectedTile?.sourceRow);
	let copyNotice = $state("");
	let manualCopy = $state("");
	let copyTimer;
	onDestroy(() => clearTimeout(copyTimer));

	function loadQuickTiles() {
		const rows = loadSessionJson(TSL_LIST_KEY, []);
		if (!Array.isArray(rows)) return [];
		return rows.filter(row => row && typeof row.id === "string" && Number.isInteger(row.x) && Number.isInteger(row.y));
	}

	function updateQuickTiles(rows) {
		quickTiles = rows;
		saveSessionJson(TSL_LIST_KEY, rows);
		manualCopy = copyNotice = "";
	}

	function keepTile() {
		if (!selectedTile) return;
		const point = { id: activeMapId, x: selectedTile.col, y: selectedTile.sourceRow };
		updateQuickTiles(keptTile ? quickTiles.map(item => item.id === point.id ? point : item) : [...quickTiles, point]);
	}

	function setTslMode(sql) {
		showSql = sql;
		saveSessionJson(TSL_MODE_KEY, sql ? "sql" : "quick");
		manualCopy = copyNotice = "";
	}

	async function copyCoordinates(text, message) {
		clearTimeout(copyTimer);
		manualCopy = "";
		try {
			await navigator.clipboard.writeText(text);
			copyNotice = message;
			copyTimer = setTimeout(() => copyNotice = "", 1800);
		} catch {
			copyNotice = "";
			manualCopy = text;
		}
	}

	const quickRows = $derived(quickTiles.flatMap(point => {
		const map = catalog.find(item => item.id === point.id);
		return map ? [{ ...point, title: map.title, label: map.supported ? map.prefix : map.title }] : [];
	}));
	const listText = $derived(quickRows.map(point => [point.label, point.x, point.y].join("\t")).join("\n"));
	let showAlternate = $state(false);
	const ynaempCurrentSavedRow = $derived.by(() => {
		if (!ynaempCivilizationType || !currentMapPrefix) {
			return null;
		}
		return ynaempSavedRows.find((row) => row.civilizationType === ynaempCivilizationType && row.mapPrefix === currentMapPrefix) || null;
	});
	const ynaempCurrentRow = $derived.by(() => {
		if (!selectedTile || ynaempError || !currentMapPrefix || !currentMapSupportsYnaemp) {
			return null;
		}
		return {
			civilizationType: ynaempCivilizationType,
			mapPrefix: currentMapPrefix,
			x: selectedTile.col,
			y: selectedTile.sourceRow,
			altX: parseNumberInput(ynaempAltXInput),
			altY: parseNumberInput(ynaempAltYInput),
			altCapitalName: String(ynaempAltCapitalNameInput || "").trim() || null,
		};
	});
	const ynaempSavedRowsSorted = $derived.by(() =>
		[...ynaempSavedRows].sort((a, b) => {
			const civCompare = a.civilizationType.localeCompare(b.civilizationType, undefined, { sensitivity: "base" });
			if (civCompare) {
				return civCompare;
			}
			return a.mapPrefix.localeCompare(b.mapPrefix);
		}),
	);
	const ynaempCurrentSqlText = $derived.by(() => buildYnaempInsertSql(ynaempCurrentRow ? [ynaempCurrentRow] : []));
	const ynaempSavedSqlText = $derived.by(() => buildYnaempInsertSql(ynaempSavedRowsSorted));
	const pinEditorMode = $derived.by(() => {
		if (matchedSelectedPin) {
			return "edit";
		}
		if (selectedCivToken) {
			return "add";
		}
		return "idle";
	});
	const matchedSelectedCustomLabel = $derived.by(() => {
		if (!editLabelId) {
			return null;
		}
		return customMapLabelDefs.find((label) => label.id === editLabelId) || null;
	});
	const labelEditorMode = $derived.by(() => {
		if (matchedSelectedCustomLabel) {
			return "edit";
		}
		if (String(editLabelNameInput || "").trim()) {
			return "add";
		}
		return "idle";
	});
	const canEditPins = $derived.by(() => (pinEditTarget === "shared" ? canEdit : true));
	const canPastePin = $derived.by(() => Boolean(copiedPinTemplate) && Boolean(selectedTile) && canEditPins);
	const editorHint = $derived(canEdit ? "" : "Sign in from the user menu to make edits.");
	const canZoomIn = $derived(scale < maxScale - 0.0001);
	const canZoomOut = $derived(scale > minScale + 0.0001);
	const pinGroups = $derived.by(() => {
		const groups = new Map();
		for (const pin of mapPins) {
			const key = `${pin.col},${pin.row}`;
			if (!groups.has(key)) {
				groups.set(key, {
					key,
					col: pin.col,
					row: pin.row,
					pins: [],
				});
			}
			groups.get(key).pins.push(pin);
		}
		return Array.from(groups.values());
	});
	const primaryColorDisplay = $derived.by(() => formatColorDisplay(editPinPrimaryInput, "#243746"));
	const secondaryColorDisplay = $derived.by(() => formatColorDisplay(editPinSecondaryInput, "#f3d37f"));
	const upsertCivButtonLabel = $derived.by(() => (pinEditorMode === "edit" ? "Update Pin" : "Add Pin"));
	const upsertLabelButtonLabel = $derived.by(() => (labelEditorMode === "edit" ? "Update Label" : "Add Label"));
	let undoPins = $state.raw([]), redoPins = $state.raw([]);
	let moveDestination = $state("");
	const moving = $derived(!!moveDestination);
	const moveTile = $derived(tileLookup.get(moveDestination));
	let pinBaseline = $state("");
	let pediaQuery = $state("");
	let civs = $state.raw(BUILTIN_MODDED_CIVS);
	let pediaRequested = false;
	async function loadCivSuggestions() {
		if (pediaRequested || !hasPediaCloudConfig()) return;
		pediaRequested = true;
		try {
			const { entries, deletedEntryIds } = await loadPediaEntriesFromCloud(authAccessToken);
			const local = ["localhost","127.0.0.1","::1"].includes(location.hostname);
			const sources = local ? [...entries,...BUILTIN_MODDED_CIVS] : [...BUILTIN_MODDED_CIVS,...entries];
			const records = new Map(sources.map(civ => [civ.id, civ]));
			for (const id of deletedEntryIds) records.delete(id);
			civs = [...records.values()];
		} catch {
			// The bundled Pedia is also available offline.
			pediaRequested = false;
		}
	}
	const pediaMatches = $derived.by(() => {
		const query = normalizeSearchText(pediaQuery);
		if (!query) return [];
		return civs.filter(civ => normalizeSearchText([civ.title, civ.leader, civ.identity?.capital, ...(civ.authors ?? [])].join(" ")).includes(query))
			.sort((a,b) => Number(normalizeSearchText(b.title).startsWith(query)) - Number(normalizeSearchText(a.title).startsWith(query))).slice(0, 6);
	});
	const pinDirty = $derived(!!pinBaseline && (moving || pinDraft() !== pinBaseline));

	function pinDraft() {
		return JSON.stringify([editPinCivInput, editPinLeaderInput, editPinAuthorInput, editPinCapitalInput,
			editPinGameDefineInput, editPinIsIsland, editPinPrimaryHexInput.toUpperCase(), editPinSecondaryHexInput.toUpperCase()]);
	}

	async function allowPinDiscard() {
		if (!pinDirty) return true;
		if (!(await confirmation.ask("Discard pin changes?", "This pin has unsaved edits.", "Discard Changes", "Keep Editing"))) return false;
		cancelPin();
		return true;
	}

	function cancelPin() {
		if (matchedSelectedPin) applyPinToEditor(matchedSelectedPin);
		else resetPinEditor();
		pinStatus = "";
	}

	function suggestName(name) {
		if (!editPinGameDefineInput || editPinGameDefineInput === DEFAULT_GAME_DEFINE_PREFIX || editPinGameDefineInput === civDefine(editPinCivInput)) {
			editPinGameDefineInput = civDefine(name);
		}
		editPinCivInput = name;
	}

	function usePediaCiv(entry) {
		pediaQuery = "";
		editPinCivInput = entry.title;
		editPinLeaderInput = entry.leader || "";
		editPinGameDefineInput = civDefine(entry.title);
		editPinCapitalInput = entry.identity?.capital || "";
		editPinAuthorInput = entry.authors?.join(", ") || "";
		updatePinColorFromPicker("primary", sanitizeHexColor(entry.presentation?.colors?.background, "#243746"));
		updatePinColorFromPicker("secondary", sanitizeHexColor(entry.presentation?.colors?.icon, "#f3d37f"));
	}

	function recordPins(source, before, after) {
		undoPins = [...undoPins.slice(-29), { source, before, after: normalizePins(after) }];
		redoPins = [];
	}

	async function replayPins(redo) {
		const stack = redo ? redoPins : undoPins;
		const change = stack.at(-1);
		if (!change || (change.source === "shared" && !canEdit) || !(await allowPinDiscard())) return;
		const current = change.source === "shared" ? sharedPins : localPins;
		// Never restore a snapshot over newer shared edits.
		if (JSON.stringify(current) !== JSON.stringify(redo ? change.before : change.after)) {
			undoPins = redoPins = [];
			pinStatus = "The pins changed since this edit. History was cleared.";
			return;
		}
		const pins = redo ? change.after : change.before;
		resetPinEditor();
		if (change.source === "shared") setSharedPins(pins, { queueSync:true });
		else setLocalPins(pins);
		undoPins = redo ? [...undoPins, change] : stack.slice(0,-1);
		redoPins = redo ? stack.slice(0,-1) : [...redoPins, change];
		pinStatus = (redo ? "Redid " : "Undid ") + change.source + " pin edit.";
	}

	const labelEditorStatus = $derived.by(() => {
		if (labelEditorMode === "edit" && matchedSelectedCustomLabel) {
			return `Editing "${matchedSelectedCustomLabel.name}" anchored on this tile.`;
		}
		if (labelEditorMode === "add") {
			return `Adding "${String(editLabelNameInput || "").trim()}" anchored on this tile.`;
		}
		return "Enter a label name to add to this tile.";
	});
	const zoomPercent = $derived.by(() => {
		if (!fitScaleLimit) {
			return 100;
		}
		return Math.round((scale / fitScaleLimit) * 100);
	});
	const zoomRatio = $derived.by(() => {
		if (!fitScaleLimit) {
			return 1;
		}
		return scale / fitScaleLimit;
	});
	const visibleMapLabels = $derived.by(() =>
		selectVisibleMapLabels(mapLabels, {
			showLabels: settings.showLabels,
			showRiverLabels: settings.showRiverLabels,
			showRegionLabels: settings.showRegionLabels,
			density: "detailed",
			zoomRatio,
			autoHide: false,
		}),
	);
	const tooltipLayout = $derived.by(() => {
		if (!hoveredTile || !hoverPointer || !viewportWidth || !viewportHeight) {
			return null;
		}

		const targetWidth = 268;
		const targetHeight = 214;

		const coords = computeTooltipCoords({
			viewportWidth,
			viewportHeight,
			tooltipWidth: targetWidth,
			tooltipHeight: targetHeight,
			position: hoverPointer,
		});

		if (!coords) {
			return null;
		}

		const bridge = computeTooltipBridgeRect({
			position: hoverPointer,
			tooltipCoords: coords,
		});

		return { coords, bridge };
	});

	$effect(() => {
		const incomingId = String(selectedMapId || providedMapItem?.id || "").trim();
		if (incomingId && incomingId !== activeMapId) {
			activeMapId = incomingId;
			return;
		}
		if (!incomingId && !activeMapId) {
			const storedId = String(loadStorageJson(LAST_MAP_STORAGE_KEY, "") || "").trim();
			if (storedId && maps.some((entry) => entry?.id === storedId)) {
				activeMapId = storedId;
				return;
			}
			const fallbackId = String(preferredDefaultMapId || maps[0]?.id || "");
			if (fallbackId) {
				activeMapId = fallbackId;
			}
		}
	});

	$effect(() => {
		if (ynaempSessionReady || typeof sessionStorage === "undefined") {
			return;
		}
		ynaempSavedRows = normalizeYnaempRows(loadSessionJson(YNAEMP_SESSION_STORAGE_KEY, []));
		ynaempSessionReady = true;
	});

	$effect(() => {
		if (!ynaempSessionReady) {
			return;
		}
		saveSessionJson(YNAEMP_SESSION_STORAGE_KEY, ynaempSavedRows);
	});

	$effect(() => {
		if (!maps.length) {
			if (activeMapId) {
				activeMapId = "";
			}
			return;
		}
		const providedMapId = String(providedMapItem?.id || "");
		if (maps.some((entry) => entry?.id === activeMapId) || (providedMapId && activeMapId === providedMapId)) {
			return;
		}
		const fallbackId = String(preferredDefaultMapId || maps[0]?.id || "");
		if (fallbackId && fallbackId !== activeMapId) {
			activeMapId = fallbackId;
		}
	});

	$effect(() => {
		const mapId = String(activeMapId || currentMap?.id || "").trim();
		if (!mapId) {
			return;
		}
		saveStorageJson(LAST_MAP_STORAGE_KEY, mapId);
	});

	$effect(() => {
		if (!maps.length) {
			if (Object.keys(mapPinCounts || {}).length) {
				mapPinCounts = {};
			}
			return;
		}

		authAccessToken;
		let cancelled = false;

		void (async () => {
			const cloudCounts = await fetchCloudPinCountsByMap().catch(() => null);
			const nextCounts = {};

			for (const entry of maps) {
				const mapId = String(entry?.id || "").trim();
				if (!mapId) {
					continue;
				}

				const localCounts = loadStoredPinCountsForMap(mapId);
				const cloudCount = cloudCounts && Number.isFinite(cloudCounts[mapId]) ? Number(cloudCounts[mapId]) : 0;
				const sharedBase = localCounts.hasShared ? localCounts.shared : cloudCount;
				nextCounts[mapId] = Math.max(0, sharedBase + localCounts.local);
			}

			if (!cancelled) {
				mapPinCounts = nextCounts;
			}
		})();

		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const mapId = String(currentMap?.id || "").trim();
		if (!mapId) {
			return;
		}
		const nextCount = Math.max(0, Number(localPins?.length || 0) + Number(sharedPins?.length || 0));
		if (Number(mapPinCounts?.[mapId]) === nextCount) {
			return;
		}
		mapPinCounts = {
			...(mapPinCounts || {}),
			[mapId]: nextCount,
		};
	});

	$effect(() => {
		if (maps.length) {
			return;
		}
		loading = false;
		error = "No maps are configured.";
		debugInfo = "";
	});

	$effect(() => {
		const mapId = currentMap?.id || "";
		if (!mapId) {
			return;
		}
		if (mapId === lastInitializedMapId) {
			return;
		}
		lastInitializedMapId = mapId;
		void initializeMap();
	});

	$effect(() => {
		authAccessToken;
		const mapId = String(currentMap?.id || "").trim();
		if (!mapId) {
			return;
		}
		if (realtimeClient && typeof realtimeClient?.realtime?.setAuth === "function" && authAccessToken) {
			realtimeClient.realtime.setAuth(authAccessToken);
		}
		if (cloudSyncFocusHandler || cloudSyncVisibilityHandler) {
			void startRealtimeSubscriptions();
		}
	});

	$effect(() => {
		if (canvasEl && mapMetrics && mapTiles.length) {
			drawMap();
		}
	});

	$effect(() => {
		if (!baseData) {
			exportSqlText = "";
			exportLuaText = "";
			exportModInfoText = "";
			exportStatus = "";
			exportWarnings = [];
			exportPinCount = 0;
			return;
		}
		exportSortMode;
		exportPinScope;
		localPins;
		sharedPins;
		rebuildExportPayload();
	});

	$effect(() => {
		if (!canEdit && pinEditTarget !== "local") {
			setPinEditTarget("local");
		}
	});

	$effect(() => {
		const media = matchMedia("(max-width: 1024px)");
		const short = matchMedia("(max-height: 580px)");
		function resize() {
			narrow = media.matches;
			smallScreen = short.matches;
		}
		function fullChange() {
			if (nativeFull && !document.fullscreenElement) fullscreen = nativeFull = false;
		}
		resize();
		media.addEventListener("change", resize);
		short.addEventListener("change", resize);
		document.addEventListener("fullscreenchange", fullChange);
		return () => {
			media.removeEventListener("change", resize);
			short.removeEventListener("change", resize);
			document.removeEventListener("fullscreenchange", fullChange);
		};
	});

	$effect(() => {
		if (!mapMetrics || !viewportWidth || !viewportHeight || hasUserViewportInteraction) {
			return;
		}
		fitToView(true);
	});

	$effect(() => {
		return () => {
			stopPinCloudSyncLoop();
			clearPrefetchSchedule();
			clearWheelZoomFrame();
		};
	});

	async function initializeMap() {
		const targetMapId = String(currentMap?.id || "").trim();
		const loadToken = ++mapLoadToken;
		const nextMapTitle = currentMap?.title || "map";
		const hasRenderedMap = Boolean(baseData && mapMetrics);

		stopPinCloudSyncLoop();
		clearPrefetchSchedule();
		loadingMessage = `${hasRenderedMap ? "Switching to" : "Loading"} ${nextMapTitle}...`;
		loading = !hasRenderedMap;
		mapTransitioning = hasRenderedMap;
		error = "";
		debugInfo = "";
		selectedTileKey = "";
		manualCopy = copyNotice = "";
		hoveredTileKey = "";
		hoverPointer = null;
		inspectedPinId = "";
		panelTab = requestedPanel() || "edit";
		panelCollapsed = !requestedPanel();
		sheet = panelCollapsed ? "" : "tools";
		sheetExpanded = false;
		undoPins = [];
		redoPins = [];
		resetPinEditor();
		ynaempStatus = "";
		setAlternates(pendingTile?.row);
		notesStatus = "";
		labelStatus = "";
		pinCloudSyncNeedsFeedback = false;
		pinStatus = "";
		mapLabels = [];
		mapPins = [];
		localPins = [];
		sharedPins = [];
		staticMapLabelDefs = [];
		customMapLabelDefs = [];
		hasUserViewportInteraction = false;
		isDragging = false;
		dragMoved = false;
		activePointerId = null;
		activePointers = new Map();
		isPinching = false;
		pinchStartDistance = 0;
		pinchStartScale = scale;
		pinchCenter = { x: 0, y: 0 };

		try {
			if (!currentMap) {
				throw new Error("No maps are configured.");
			}

			if (typeof window !== "undefined" && window.location?.protocol === "file:") {
				throw new Error("Maps must be served over http(s). Run `npm run dev` and open that URL.");
			}

			const baseUrl = resolveAssetUrl(currentMap.mapConfig.baseCacheUrl);
			const pinsUrl = resolveAssetUrl(currentMap.pinsUrl);
			const labelsUrl = currentMap?.labelsUrl ? resolveAssetUrl(currentMap.labelsUrl) : "";
			const pinsRequest = fetchJsonSafe(pinsUrl, "pins").catch(() => ({}));
			const labelsRequest = labelsUrl ? fetchJsonSafe(labelsUrl, "labels").catch(() => ({ labels: [] })) : Promise.resolve({ labels: [] });
			debugInfo = `protocol=${window.location.protocol} base=${baseUrl} pins=${pinsUrl}${labelsUrl ? ` labels=${labelsUrl}` : ""}`;

			if (currentMap?.id === "cbrx" && typeof localStorage !== "undefined") {
				try {
					const resetKey = storageKey("pins-reset");
					const resetState = loadStorageJson(resetKey, null);
					const resetVersion = Number(resetState?.version || 0);
					if (resetVersion < CBRX_PIN_RESET_VERSION) {
						localStorage.removeItem(storageKey("pins"));
						localStorage.removeItem(storageKey("pins-local"));
						localStorage.removeItem(storageKey("pins-shared"));
						localStorage.setItem(resetKey, JSON.stringify({ version: CBRX_PIN_RESET_VERSION }));
					}
				} catch {
					// Ignore storage access failures.
				}
			}

			const localNotes = loadStorageJson(storageKey("notes"), {});
			const legacyPinsStored = loadStorageJson(storageKey("pins"), null);
			const localPinsStored = loadStorageJson(storageKey("pins-local"), null);
			const sharedPinsStored = loadStorageJson(storageKey("pins-shared"), null);
			const localLabels = loadStorageJson(storageKey("labels"), null);
			const localSettings = loadStorageJson(storageKey("settings"), {});
			const storedPinViewMode = loadStorageJson(storageKey("pin-view-mode"), null);
			const storedPinEditTarget = loadStorageJson(PIN_EDIT_TARGET_STORAGE_KEY, null);
			const storedPanelCollapsed = loadStorageJson(storageKey("panel-collapsed"), null);

			let basePayload = await loadCachedBasePayload(currentMap?.id, baseUrl);
			if (!basePayload) {
				basePayload = await fetchJsonSafe(baseUrl, "base");
				await saveCachedBasePayload(currentMap?.id, baseUrl, basePayload);
			}
			if (!isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}

			const migratedSharedPins = Array.isArray(sharedPinsStored) ? sharedPinsStored : Array.isArray(legacyPinsStored) ? legacyPinsStored : [];
			const normalizedCustomLabels = normalizeMapLabels(Array.isArray(localLabels) ? localLabels : []);
			const computedMetrics = computeMapMetrics(Number(basePayload.width), Number(basePayload.height), Number(currentMap.mapConfig.hexSize || 14));

			baseData = basePayload;
			mapMetrics = computedMetrics;
			notesByKey = isPlainObject(localNotes) ? localNotes : {};
			settings = sanitizeSettings({ ...DEFAULT_SETTINGS, ...(isPlainObject(localSettings) ? localSettings : {}) });
			pinViewMode = normalizePinViewMode(storedPinViewMode);
			saveStorageJson(storageKey("pin-view-mode"), pinViewMode);
			pinEditTarget = canEdit ? normalizePinEditTarget(storedPinEditTarget) : "local";
			saveStorageJson(PIN_EDIT_TARGET_STORAGE_KEY, pinEditTarget);
			panelCollapsedPreference = requestedPanel() ? false : typeof storedPanelCollapsed === "boolean" ? storedPanelCollapsed : true;
			panelCollapsed = panelCollapsedPreference;
			sheet = panelCollapsed ? "" : "tools";
			localPins = normalizePins(Array.isArray(localPinsStored) ? localPinsStored : []);
			sharedPins = normalizePins(migratedSharedPins);
			saveStorageJson(storageKey("pins-shared"), sharedPins);
			if (Array.isArray(legacyPinsStored) && typeof localStorage !== "undefined") {
				localStorage.removeItem(storageKey("pins"));
			}
			refreshVisiblePins({ syncEditors: false, draw: false });
			staticMapLabelDefs = [];
			customMapLabelDefs = normalizedCustomLabels;
			refreshMapLabels();

			rebuildTiles();

			await tick();
			if (!isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}
			await ensureViewportSizeReady();
			if (!isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}
			fitToView(true);
			if (pendingTile?.mapId === targetMapId) {
				focusTile(pendingTile.x, pendingTile.y);
				pendingTile = null;
			}
			drawMap();
			startPinCloudSyncLoop();
			scheduleBasePrefetch();
			void hydrateMapRemoteState({
				mapId: targetMapId,
				loadToken,
				pinsRequest,
				labelsRequest,
			});
		} catch (loadError) {
			if (!isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}
			const name = loadError?.name ? `${loadError.name}: ` : "";
			error = `${name}${loadError?.message || "Unable to load map data."}`;
			if (loadError?.stack) {
				debugInfo = `${debugInfo}\n${loadError.stack}`;
			}
			baseData = null;
			mapMetrics = null;
			mapTiles = [];
			tileLookup = new Map();
			mapPins = [];
			localPins = [];
			sharedPins = [];
			staticMapLabelDefs = [];
			customMapLabelDefs = [];
			mapLabels = [];
			stopPinCloudSyncLoop();
		} finally {
			loading = false;
			mapTransitioning = false;
		}
	}

	function isActiveMapLoad(mapId, loadToken) {
		return String(currentMap?.id || "").trim() === String(mapId || "").trim() && loadToken === mapLoadToken;
	}

	async function hydrateMapRemoteState({ mapId, loadToken, pinsRequest, labelsRequest }) {
		try {
			const [pinsPayload, labelsPayload] = await Promise.all([pinsRequest, labelsRequest]);
			if (!isActiveMapLoad(mapId, loadToken)) {
				return;
			}

			const fetchedSharedPins = Array.isArray(pinsPayload) ? pinsPayload : Array.isArray(pinsPayload?.pins) ? pinsPayload.pins : [];
			if (fetchedSharedPins.length && !pinSaves.revision(mapId)) {
				setSharedPins(fetchedSharedPins, { persist: true, refresh: true });
			}

			const normalizedStaticLabels = normalizeMapLabels(Array.isArray(labelsPayload) ? labelsPayload : labelsPayload?.labels);
			staticMapLabelDefs = normalizedStaticLabels;
			refreshMapLabels();
			if (!pinDirty) syncEditorsFromSelection();

			await Promise.allSettled([pullCloudPins({ mapId }), pullCloudLabels({ mapId })]);
		} catch {
			// Keep the initially rendered map visible even if background hydration fails.
		}
	}

	function rebuildTiles() {
		if (!baseData || !mapMetrics) {
			mapTiles = [];
			tileLookup = new Map();
			return;
		}

		const hexSize = Number(currentMap.mapConfig.hexSize || 14);
		const built = [];
		const lookup = new Map();

		for (let sourceRow = 0; sourceRow < baseData.height; sourceRow += 1) {
			const displayRow = baseData.height - 1 - sourceRow;
			for (let col = 0; col < baseData.width; col += 1) {
				const index = sourceRow * baseData.width + col;
				const raw = normalizeRawTile(baseData.mapTiles[index]);
				const center = tileCenter(col, sourceRow, baseData.height, hexSize);
				const key = `${col},${displayRow}`;

				const entry = {
					key,
					index,
					col,
					sourceRow,
					row: displayRow,
					x: center.x - mapMetrics.minX,
					y: center.y - mapMetrics.minY,
					terrain: lookupString(baseData.terrainList, raw.terrainType),
					feature: lookupString(baseData.featureTerrainList, raw.featureTerrainType),
					naturalWonder: resolveNaturalWonder(baseData, raw),
					resource: lookupString(baseData.resourceList, raw.resourceType),
					improvement: raw && raw.improvementType !== undefined ? lookupString(baseData.improvementList, raw.improvementType) : null,
					riverSegments: buildRiverSegments(raw.riverData, hexSize),
					raw,
				};

				built.push(entry);
				lookup.set(key, entry);
			}
		}

		mapTiles = built;
		tileLookup = lookup;

		if (selectedTileKey && !lookup.has(selectedTileKey)) {
			selectedTileKey = "";
		}
		if (hoveredTileKey && !lookup.has(hoveredTileKey)) {
			hoveredTileKey = "";
		}
	}

	$effect(() => {
		if (!miniature || !canvasEl || !mapMetrics) return;
		const ratio = mapMetrics.width / mapMetrics.height;
		miniature.width = Math.round(360 * Math.min(1, ratio));
		miniature.height = Math.round(360 * Math.min(1, 1 / ratio));
		miniature.getContext("2d").drawImage(canvasEl, 0, 0, miniature.width, miniature.height);
	});

	function drawMap() {
		if (!canvasEl || !mapMetrics || !mapTiles.length) {
			return;
		}

		const width = Math.max(1, Math.ceil(mapMetrics.width));
		const height = Math.max(1, Math.ceil(mapMetrics.height));
		const hexSize = Number(currentMap.mapConfig.hexSize || 14);
		canvasEl.width = width;
		canvasEl.height = height;

		const ctx = canvasEl.getContext("2d");
		if (!ctx) {
			return;
		}

		ctx.clearRect(0, 0, width, height);
		const cachedBaseLayer = getCachedBaseLayerCanvas(width, height, hexSize);
		if (cachedBaseLayer) {
			ctx.drawImage(cachedBaseLayer, 0, 0);
		}

		if (!settings.hideDecorations) {
			for (const tile of mapTiles) {
				if (notesByKey[tile.key]) {
					drawNotePinGlyph(ctx, tile, hexSize);
				}
			}
		}
	}

	function baseLayerRenderCacheKey(width, height, hexSize) {
		return JSON.stringify({
			version: BASE_CACHE_VERSION,
			mapId: String(currentMap?.id || ""),
			width,
			height,
			hexSize,
			hideDecorations: Boolean(settings.hideDecorations),
			flattenLandWater: Boolean(settings.flattenLandWater),
			grayscaleTerrain: Boolean(settings.grayscaleTerrain),
		});
	}

	function createLayerCanvas(width, height) {
		if (typeof document === "undefined") {
			return null;
		}
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		return canvas;
	}

	function pruneBaseLayerRenderCache(limit = 12) {
		if (baseLayerRenderCache.size <= limit) {
			return;
		}
		const oldestKey = baseLayerRenderCache.keys().next().value;
		if (oldestKey) {
			baseLayerRenderCache.delete(oldestKey);
		}
	}

	function getCachedBaseLayerCanvas(width, height, hexSize) {
		const cacheKey = baseLayerRenderCacheKey(width, height, hexSize);
		const cached = baseLayerRenderCache.get(cacheKey);
		if (cached) {
			baseLayerRenderCache.delete(cacheKey);
			baseLayerRenderCache.set(cacheKey, cached);
			return cached;
		}

		const rendered = renderBaseLayerCanvas(width, height, hexSize);
		if (!rendered) {
			return null;
		}

		baseLayerRenderCache.set(cacheKey, rendered);
		pruneBaseLayerRenderCache();
		return rendered;
	}

	function renderBaseLayerCanvas(width, height, hexSize) {
		const layerCanvas = createLayerCanvas(width, height);
		const ctx = layerCanvas?.getContext?.("2d");
		if (!layerCanvas || !ctx) {
			return null;
		}

		const vertices = buildHexVertices(hexSize);
		const featureVertices = buildHexVertices(hexSize * 0.37);
		ctx.clearRect(0, 0, width, height);
		ctx.lineWidth = 0.5;
		ctx.strokeStyle = "rgba(8, 23, 36, 0.22)";

		for (const tile of mapTiles) {
			const fill = adjustedTerrainColor(tile);

			ctx.beginPath();
			for (let vertex = 0; vertex < vertices.length; vertex += 1) {
				const point = vertices[vertex];
				if (vertex === 0) {
					ctx.moveTo(tile.x + point.x, tile.y + point.y);
				} else {
					ctx.lineTo(tile.x + point.x, tile.y + point.y);
				}
			}
			ctx.closePath();

			ctx.fillStyle = fill;
			ctx.fill();
			ctx.stroke();

			if (!settings.hideDecorations) {
				drawFeatureGlyph(ctx, tile, featureVertices, hexSize);
				drawElevationGlyph(ctx, tile, hexSize);
				drawNaturalWonderGlyph(ctx, tile, hexSize);

				if (tile.resource) {
					ctx.fillStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 18% / 0.48)" : "hsl(204deg 31% 20% / 0.34)";
					ctx.beginPath();
					ctx.arc(tile.x + hexSize * 0.3, tile.y - hexSize * 0.25, hexSize * 0.1, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		}

		if (!settings.hideDecorations) {
			drawRiverOverlay(ctx, hexSize);
		}

		return layerCanvas;
	}

	function adjustedTerrainColor(tile) {
		const terrain = tile.terrain || "";
		const terrainUpper = terrain.toUpperCase();
		const feature = settings.hideDecorations ? "" : tile.feature || "";

		let fill = resolveTerrainColor(terrain, feature, tile.raw?.elevation ?? 0);

		if (settings.flattenLandWater) {
			fill = terrainUpper.includes("OCEAN") || terrainUpper.includes("COAST") ? "#6d96b7" : "#b9b08f";
		}

		if (settings.grayscaleTerrain) {
			fill = settings.flattenLandWater ? flattenedGrayscaleTerrainColor(terrainUpper) : grayscaleTerrainHex(tile, fill);
		}

		return sanitizeHexColor(fill, "#76848f");
	}

	function mountViewport(node) {
		viewportEl = node;
		resizeObserver = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (!entry) {
				return;
			}
			const cx = (viewportWidth / 2 - translateX) / scale;
			const cy = (viewportHeight / 2 - translateY) / scale;
			const ratio = scale / fitScaleLimit;
			viewportWidth = Math.max(1, Math.floor(entry.contentRect.width));
			viewportHeight = Math.max(1, Math.floor(entry.contentRect.height));
			if (mapMetrics) {
				const fitScale = Math.min(viewportWidth / mapMetrics.width, viewportHeight / mapMetrics.height);
				fitScaleLimit = fitScale;
				minScale = fitScaleLimit;
				maxScale = fitScaleLimit * 6;
				scale = clamp(ratio * fitScale, minScale, maxScale);
				translateX = viewportWidth / 2 - cx * scale;
				translateY = viewportHeight / 2 - cy * scale;
			}

			if (mapMetrics && !hasUserViewportInteraction) {
				fitToView(false);
			} else {
				clampTranslate();
			}
		});
		resizeObserver.observe(node);

		return {
			destroy() {
				resizeObserver?.disconnect();
				resizeObserver = undefined;
				if (viewportEl === node) {
					viewportEl = undefined;
				}
			},
		};
	}

	function mountCanvas(node) {
		canvasEl = node;
		drawMap();
		return {
			destroy() {
				if (canvasEl === node) {
					canvasEl = undefined;
				}
			},
		};
	}

	async function ensureViewportSizeReady() {
		if (viewportWidth > 0 && viewportHeight > 0) {
			return;
		}

		for (let attempt = 0; attempt < 3; attempt += 1) {
			await tick();
			if (viewportEl) {
				const rect = viewportEl.getBoundingClientRect();
				if (rect.width > 0 && rect.height > 0) {
					viewportWidth = Math.max(1, Math.floor(rect.width));
					viewportHeight = Math.max(1, Math.floor(rect.height));
					return;
				}
			}
		}
	}

	function fitToView(forceReset = false) {
		if (!mapMetrics || !viewportWidth || !viewportHeight) {
			return;
		}

		const fitScale = Math.min(viewportWidth / mapMetrics.width, viewportHeight / mapMetrics.height);
		fitScaleLimit = fitScale;
		minScale = fitScaleLimit;
		maxScale = fitScaleLimit * 6;
		scale = clamp(forceReset ? fitScale : scale || fitScale, minScale, maxScale);

		const scaledWidth = mapMetrics.width * scale;
		const scaledHeight = mapMetrics.height * scale;
		translateX = (viewportWidth - scaledWidth) / 2;
		translateY = (viewportHeight - scaledHeight) / 2;
		clampTranslate();
	}

	function resetView() {
		hasUserViewportInteraction = false;
		fitToView(true);
	}

	function zoomBy(multiplier, focusPoint = null) {
		if (!mapMetrics) {
			return;
		}

		const current = scale || 1;
		const nextScale = clamp(current * multiplier, minScale, maxScale);
		if (Math.abs(nextScale - current) < 0.0001) {
			return;
		}

		const focusX = focusPoint ? focusPoint.x : viewportWidth / 2;
		const focusY = focusPoint ? focusPoint.y : viewportHeight / 2;
		const worldX = (focusX - translateX) / current;
		const worldY = (focusY - translateY) / current;

		hasUserViewportInteraction = true;
		scale = nextScale;
		translateX = focusX - worldX * nextScale;
		translateY = focusY - worldY * nextScale;
		clampTranslate();
	}

	function clampTranslate() {
		if (!mapMetrics || !viewportWidth || !viewportHeight || !scale) {
			return;
		}

		const scaledWidth = mapMetrics.width * scale;
		const scaledHeight = mapMetrics.height * scale;

		if (scaledWidth <= viewportWidth) {
			translateX = (viewportWidth - scaledWidth) / 2;
		} else {
			const minX = viewportWidth - scaledWidth;
			translateX = clamp(translateX, minX, 0);
		}

		if (scaledHeight <= viewportHeight) {
			translateY = (viewportHeight - scaledHeight) / 2;
		} else {
			const minY = viewportHeight - scaledHeight;
			translateY = clamp(translateY, minY, 0);
		}
	}

	function onViewportWheel(event) {
		if (!mapMetrics || !(fullscreen || event.ctrlKey || event.metaKey)) {
			return;
		}
		event.preventDefault();
		hasUserViewportInteraction = true;

		const rect = viewportEl.getBoundingClientRect();
		wheelZoomFocus = {
			x: event.clientX - rect.left,
			y: event.clientY - rect.top,
		};
		wheelZoomDelta += event.deltaY;
		scheduleWheelZoomFrame();
	}

	function scheduleWheelZoomFrame() {
		if (typeof window === "undefined" || wheelZoomRafId !== null) {
			return;
		}
		wheelZoomRafId = window.requestAnimationFrame(() => {
			wheelZoomRafId = null;
			flushWheelZoom();
		});
	}

	function clearWheelZoomFrame() {
		if (typeof window !== "undefined" && wheelZoomRafId !== null) {
			window.cancelAnimationFrame(wheelZoomRafId);
		}
		wheelZoomRafId = null;
		wheelZoomDelta = 0;
		wheelZoomFocus = null;
	}

	function flushWheelZoom() {
		if (!mapMetrics || !wheelZoomDelta) {
			wheelZoomDelta = 0;
			return;
		}

		const normalizedDelta = clamp(wheelZoomDelta / 120, -4, 4);
		const multiplier = Math.pow(1.12, -normalizedDelta);
		const focus = wheelZoomFocus || {
			x: viewportWidth / 2,
			y: viewportHeight / 2,
		};
		wheelZoomDelta = 0;
		zoomBy(multiplier, focus);
	}

	function onViewportPointerDown(event) {
		if (!viewportEl) return;
		viewportEl.focus({preventScroll:true});
		if (event.pointerType === "mouse" && event.button !== 0) {
			return;
		}

		hasUserViewportInteraction = true;
		hoveredTileKey = "";
		hoverPointer = null;

		if (event.pointerType === "touch") {
			activePointers.set(event.pointerId, {
				x: event.clientX,
				y: event.clientY,
			});
			if (activePointers.size >= 2) {
				const points = Array.from(activePointers.values());
				const first = points[0];
				const second = points[1];
				isPinching = true;
				pinchStartDistance = Math.hypot(first.x - second.x, first.y - second.y);
				pinchStartScale = scale;
				const rect = viewportEl.getBoundingClientRect();
				pinchCenter = {
					x: (first.x + second.x) / 2 - rect.left,
					y: (first.y + second.y) / 2 - rect.top,
				};
				activePointerId = null;
				isDragging = false;
				dragMoved = true;
				return;
			}
		}

		activePointerId = event.pointerId;
		isDragging = true;
		dragMoved = false;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragTranslateX = translateX;
		dragTranslateY = translateY;
		if (event.currentTarget && event.currentTarget.setPointerCapture) {
			event.currentTarget.setPointerCapture(event.pointerId);
		}
	}

	function onViewportPointerMove(event) {
		if (!mapMetrics) {
			return;
		}

		if (event.pointerType === "touch" && activePointers.has(event.pointerId)) {
			activePointers.set(event.pointerId, {
				x: event.clientX,
				y: event.clientY,
			});
		}

		if (isPinching && activePointers.size >= 2) {
			const points = Array.from(activePointers.values());
			const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
			if (pinchStartDistance > 0 && Number.isFinite(distance)) {
				const nextScale = clamp((distance / pinchStartDistance) * pinchStartScale, minScale, maxScale);
				const worldX = (pinchCenter.x - translateX) / scale;
				const worldY = (pinchCenter.y - translateY) / scale;
				scale = nextScale;
				translateX = pinchCenter.x - worldX * nextScale;
				translateY = pinchCenter.y - worldY * nextScale;
				clampTranslate();
			}
			return;
		}

		if (isDragging && event.pointerId === activePointerId) {
			const dx = event.clientX - dragStartX;
			const dy = event.clientY - dragStartY;
			if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
				dragMoved = true;
			}
			translateX = dragTranslateX + dx;
			translateY = dragTranslateY + dy;
			clampTranslate();
			return;
		}

		if (isDragging || isPinching) {
			return;
		}

		const pointer = eventToWorldPoint(event);
		if (!pointer) {
			return;
		}

		const tile = findTileAt(pointer.worldX, pointer.worldY);
		hoveredTileKey = tile ? tile.key : "";
		hoverPointer = tile
			? {
					x: pointer.localX,
					y: pointer.localY,
				}
			: null;
	}

	function onViewportPointerUp(event) {
		if (event.pointerType === "touch") {
			activePointers.delete(event.pointerId);
			if (isPinching && activePointers.size < 2) {
				isPinching = false;
				pinchStartDistance = 0;
				activePointerId = null;
				isDragging = false;
				dragMoved = true;
				return;
			}
		}

		if (event.pointerId !== activePointerId || !viewportEl) {
			return;
		}

		if (viewportEl.hasPointerCapture && viewportEl.hasPointerCapture(event.pointerId)) {
			viewportEl.releasePointerCapture(event.pointerId);
		}
		isDragging = false;
		activePointerId = null;

		if (dragMoved) {
			return;
		}

		const pointer = eventToWorldPoint(event);
		if (!pointer) {
			return;
		}
		const tile = findTileAt(pointer.worldX, pointer.worldY);
		if (tile) {
			selectTile(tile.key);
			if (event.pointerType === "touch") {
				hoveredTileKey = tile.key;
				hoverPointer = {
					x: pointer.localX,
					y: pointer.localY,
				};
			}
		} else if (event.pointerType === "touch") {
			hoveredTileKey = "";
			hoverPointer = null;
		}
	}

	function onViewportLeave() {
		if (!isDragging && !isPinching) {
			hoveredTileKey = "";
			hoverPointer = null;
		}
	}

	function eventToWorldPoint(event) {
		if (!viewportEl || !scale) {
			return null;
		}

		const rect = viewportEl.getBoundingClientRect();
		const localX = event.clientX - rect.left;
		const localY = event.clientY - rect.top;
		return {
			localX,
			localY,
			worldX: (localX - translateX) / scale,
			worldY: (localY - translateY) / scale,
		};
	}

	function findTileAt(worldX, worldY) {
		return findTileAtPoint({
			worldX,
			worldY,
			baseWidth: Number(baseData?.width || 0),
			baseHeight: Number(baseData?.height || 0),
			mapMetrics,
			hexSize: Number(currentMap.mapConfig.hexSize || 14),
			tileLookup,
		});
	}

	async function handleSelectMap(id, target = null) {
		if (id === activeMapId) return true;
		if (!maps.some(m => m.id === id) || !(await allowPinDiscard())) return false;
		pendingTile = target;
		history.replaceState({ ...history.state, viewerMap: activeMapId }, "");
		history.pushState({ viewerMap: id }, "", mapHref(id, panelCollapsed ? "" : panelTab));
		activeMapId = id;
		onSelectMap?.(id);
		return true;
	}

	async function selectTile(tileKey) {
		if (moving && tileKey && tileLookup.has(tileKey)) {
			moveDestination = tileKey;
			sheet = "tools";
			return true;
		}
		if (tileKey === selectedTileKey && tileKey) {
			if (compact || fullscreen) sheet = panelCollapsed ? "details" : "tools";
			return true;
		}
		if (!(await allowPinDiscard())) return false;
		pinStatus = "";
		inspectedPinId = "";
		selectedTileKey = tileKey;
		manualCopy = copyNotice = "";
		syncEditorsFromSelection();
		if (!ynaempCivilizationType && validDefine(inspectedTilePin?.gameDefineName)) {
			ynaempCivilizationTypeInput = inspectedTilePin.gameDefineName;
		}
		if (tileKey && (compact || fullscreen)) {
			sheet = panelCollapsed ? "details" : "tools";
			sheetExpanded = false;
		}
		return true;
	}

	function centerAt(x, y) {
		hasUserViewportInteraction = true;
		translateX = viewportWidth / 2 - x * scale;
		translateY = viewportHeight / 2 - y * scale;
		clampTranslate();
	}

	async function focusTile(x, y) {
		const key = x + "," + (baseData.height - y - 1);
		const tile = tileLookup.get(key);
		if (!tile || !(await selectTile(key))) return false;
		scale = Math.max(scale, fitScaleLimit * 2.5);
		centerAt(tile.x, tile.y);
		return true;
	}

	function navigateTile(id, x, y, row) {
		if (id === activeMapId) return focusTile(x, y);
		return handleSelectMap(id, { mapId:id, x, y, row });
	}

	async function mapKeys(event) {
		if (event.defaultPrevented || browser?.isOpen() || (!viewer?.contains(event.target) && event.target !== document.body)) return;
		if (event.key !== "Escape" && event.target.closest("input,textarea,select,[contenteditable]")) return;
		if (event.key === "Escape") {
			if (layerMenu?.open) layerMenu.open = false;
			else if (moving) moveDestination = "";
			else if (sheet && compact) setPanelCollapsed(true);
			else if (fullscreen) toggleFullscreen();
			else if (selectedTileKey) selectTile("");
			else if (!panelCollapsed) setPanelCollapsed(true);
			return;
		}
		if (!event.target.closest(".viewport") || event.metaKey || event.altKey || event.ctrlKey) return;
		const step = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[event.key];
		if (!step) return;
		event.preventDefault();
		const from = moveTile || selectedTile;
		const tile = from ? tileLookup.get((from.col + step[0]) + "," + (from.row + step[1]))
			: findTileAt((viewportWidth / 2 - translateX) / scale, (viewportHeight / 2 - translateY) / scale);
		if (!tile || !(await selectTile(tile.key))) return;
		hoveredTileKey = "";
		const x = tile.x * scale + translateX, y = tile.y * scale + translateY;
		if (x < 20 || x > viewportWidth - 20 || y < 20 || y > viewportHeight - 20) centerAt(tile.x, tile.y);
	}

	async function toggleFullscreen() {
		if (document.fullscreenElement === viewer) return document.exitFullscreen();
		fullscreen = !fullscreen;
		if (fullscreen && viewer.requestFullscreen) {
			try { await viewer.requestFullscreen(); nativeFull = true; }
			catch { /* CSS fills the window on browsers without native fullscreen. */ }
		}
	}

	function updateZoom(input) {
		const value = Number(input.value.replace("%", ""));
		if (value > 0) zoomBy(value / 100 / zoomRatio);
		input.value = zoomPercent + "%";
	}

	function panOverview(event) {
		const el = event.currentTarget;
		if (event.type === "pointerdown") el.setPointerCapture(event.pointerId);
		if (!el.hasPointerCapture(event.pointerId)) return;
		const rect = el.getBoundingClientRect();
		centerAt((event.clientX - rect.left) / rect.width * mapMetrics.width, (event.clientY - rect.top) / rect.height * mapMetrics.height);
	}

	function resetLabelEditor() {
		editLabelId = "";
		editLabelNameInput = "";
		editLabelTypeInput = "region";
		editLabelPriorityInput = "standard";
		editLabelVariantInput = "land";
		editLabelSizeInput = "1";
		editLabelRotationInput = "0";
		editLabelMinZoomInput = "";
		editLabelMaxZoomInput = "";
	}

	function createPinId(civ, leader, tile) {
		if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
			return `pin-${crypto.randomUUID()}`;
		}
		const civKey = normalizeToken(civ) || "civ";
		const leaderKey = normalizeToken(leader) || "leader";
		const stamp = Date.now().toString(36);
		const rand = Math.floor(Math.random() * 0xffffff)
			.toString(36)
			.padStart(4, "0");
		return `${civKey}-${leaderKey}-${tile.col}-${tile.sourceRow}-${stamp}-${rand}`;
	}

	function resetPinEditor(options = {}) {
		editPinId = "";
		editPinCivInput = "";
		editPinGameDefineInput = DEFAULT_GAME_DEFINE_PREFIX;
		editPinLeaderInput = "";
		editPinCapitalInput = "";
		editPinAuthorInput = "";
		editPinPrimaryInput = "#243746";
		editPinSecondaryInput = "#f3d37f";
		editPinPrimaryHexInput = "#243746";
		editPinSecondaryHexInput = "#f3d37f";
		editPinIsIsland = false;
		pediaQuery = moveDestination = "";
		pinBaseline = pinDraft();
		if (options.clearStatus !== false) {
			pinStatus = "";
		}
	}

	function applyPinToEditor(pin) {
		editPinId = String(pin.id || "");
		editPinCivInput = pin.civ || "";
		editPinGameDefineInput = pin.gameDefineName || DEFAULT_GAME_DEFINE_PREFIX;
		editPinLeaderInput = pin.leader || "";
		editPinCapitalInput = pin.capital || "";
		editPinAuthorInput = pin.author || "";
		editPinPrimaryInput = sanitizeHexColor(pin.primary, "#243746");
		editPinSecondaryInput = sanitizeHexColor(pin.secondary, "#f3d37f");
		editPinPrimaryHexInput = editPinPrimaryInput.toUpperCase();
		editPinSecondaryHexInput = editPinSecondaryInput.toUpperCase();
		editPinIsIsland = Boolean(pin.isIsland);
		pediaQuery = moveDestination = "";
		pinBaseline = pinDraft();
	}

	function pinDisplayName(pin) {
		if (!pin) {
			return "Civilization";
		}
		const civ = String(pin.civ || "").trim() || "Civilization";
		const leader = String(pin.leader || "").trim();
		return leader ? `${civ} (${leader})` : civ;
	}

	async function startNewPinEntry() {
		if (!selectedTile || !canEditPins || !(await allowPinDiscard())) {
			return;
		}
		resetPinEditor({ clearStatus: false });
		pinStatus = "Ready to add a new civilization pin on this tile.";
	}

	function copyPin() {
		if (!matchedSelectedPin) {
			return;
		}
		copiedPinTemplate = {
			civ: String(matchedSelectedPin.civ || "").trim(),
			gameDefineName: String(matchedSelectedPin.gameDefineName || "").trim() || DEFAULT_GAME_DEFINE_PREFIX,
			leader: String(matchedSelectedPin.leader || "").trim(),
			capital: String(matchedSelectedPin.capital || "").trim(),
			author: String(matchedSelectedPin.author || "").trim(),
			primary: sanitizeHexColor(matchedSelectedPin.primary, "#243746"),
			secondary: sanitizeHexColor(matchedSelectedPin.secondary, "#f3d37f"),
			isIsland: Boolean(matchedSelectedPin.isIsland),
		};
		pinStatus = `Copied "${pinDisplayName(matchedSelectedPin)}". Select another tile and paste.`;
	}

	async function pastePin() {
		if (!canPastePin || !copiedPinTemplate || !selectedTile || !(await allowPinDiscard())) {
			return;
		}

		const tile = selectedTile;
		const editablePins = pinEditTarget === "shared" ? sharedPins : localPins;
		const nextPins = [...editablePins];
		const nextPin = {
			id: createPinId(copiedPinTemplate.civ, copiedPinTemplate.leader, tile),
			civ: copiedPinTemplate.civ,
			gameDefineName: copiedPinTemplate.gameDefineName,
			leader: copiedPinTemplate.leader,
			capital: copiedPinTemplate.capital,
			author: copiedPinTemplate.author,
			col: tile.col,
			row: tile.sourceRow,
			primary: copiedPinTemplate.primary,
			secondary: copiedPinTemplate.secondary,
			isIsland: copiedPinTemplate.isIsland,
		};
		nextPins.push(nextPin);
		recordPins(pinEditTarget, editablePins, nextPins);

		if (pinEditTarget === "shared") {
			setSharedPins(nextPins, { queueSync: true });
			const blocker = sharedPinSyncBlockerReason();
			if (blocker) {
				pinCloudSyncNeedsFeedback = false;
				pinStatus = `Shared pin not saved to cloud. ${blocker}`;
			} else {
				pinCloudSyncNeedsFeedback = true;
				pinStatus = "Pin pasted. Saving shared pins to cloud...";
				void flushCloudPins();
			}
		} else {
			setLocalPins(nextPins);
			pinStatus = "Pin pasted to selected tile.";
		}

		applyPinToEditor(nextPin);
	}

	function syncEditorsFromSelection() {
		const tile = selectedTile;
		if (!tile) {
			resetPinEditor();
			notesDraft = "";
			resetLabelEditor();
			labelStatus = "";
			return;
		}

		notesDraft = notesByKey[tile.key] || "";

		const activePin = matchedSelectedPin && matchedSelectedPin.col === tile.col && matchedSelectedPin.row === tile.sourceRow
			? matchedSelectedPin : null;
		if (activePin) {
			applyPinToEditor(activePin);
		} else {
			resetPinEditor({ clearStatus: false });
		}

		const label = labelsForTile(tile)[0] || null;
		if (label) {
			loadLabelIntoEditor(label);
		} else {
			resetLabelEditor();
		}
		labelStatus = "";
	}

	function saveNotes() {
		if (!canEdit) {
			return;
		}

		const tile = selectedTile;
		if (!tile) {
			return;
		}

		const trimmed = String(notesDraft || "").trim();
		const nextNotes = { ...notesByKey };
		if (trimmed) {
			nextNotes[tile.key] = trimmed;
		} else {
			delete nextNotes[tile.key];
		}

		notesByKey = nextNotes;
		saveStorageJson(storageKey("notes"), notesByKey);
		notesStatus = trimmed ? "Saved." : "Cleared.";
		drawMap();
	}

	function refreshMapLabels() {
		if (!baseData || !mapMetrics) {
			mapLabels = [];
			return;
		}
		const merged = normalizeMapLabels([...(Array.isArray(staticMapLabelDefs) ? staticMapLabelDefs : []), ...(Array.isArray(customMapLabelDefs) ? customMapLabelDefs : [])]);
		mapLabels = materializeMapLabels(merged, {
			baseData,
			mapMetrics,
			hexSize: Number(currentMap.mapConfig.hexSize || 14),
		});
	}

	function labelsForTile(tile) {
		if (!tile) {
			return [];
		}
		return customMapLabelDefs.filter((label) => label.anchor && Number(label.anchor.col) === tile.col && Number(label.anchor.row) === tile.sourceRow).sort((a, b) => a.name.localeCompare(b.name));
	}

	function setCustomLabels(nextLabels, options = {}) {
		const queueSync = options.queueSync !== false;
		customMapLabelDefs = normalizeMapLabels(Array.isArray(nextLabels) ? nextLabels : []);
		saveStorageJson(storageKey("labels"), customMapLabelDefs);
		refreshMapLabels();
		if (queueSync) {
			labelSaves.stage(String(currentMap.id), customMapLabelDefs);
			scheduleCloudSyncNow();
		}
	}

	function addOrUpdateLabel() {
		if (!canEdit) {
			return;
		}

		const tile = selectedTile;
		if (!tile) {
			return;
		}

		const name = String(editLabelNameInput || "").trim();
		if (!name) {
			return;
		}

		const type = normalizeLabelTypeInput(editLabelTypeInput);
		const priority = normalizeLabelPriorityInput(editLabelPriorityInput);
		const variant = normalizeLabelVariantInput(editLabelVariantInput, type);
		const size = parseNumberInput(editLabelSizeInput);
		const rotation = parseNumberInput(editLabelRotationInput);
		const minZoomPercent = parseNumberInput(editLabelMinZoomInput);
		const maxZoomPercent = parseNumberInput(editLabelMaxZoomInput);
		const minZoom = Number.isFinite(minZoomPercent) ? minZoomPercent / 100 : null;
		const maxZoom = Number.isFinite(maxZoomPercent) ? maxZoomPercent / 100 : null;

		const nextLabel = {
			id: editLabelId || `user-${slugifyLabelName(name)}-${type}-${tile.col}-${tile.sourceRow}-${Date.now().toString(36)}`,
			name,
			type,
			priority,
			variant,
			anchor: {
				col: tile.col,
				row: tile.sourceRow,
			},
			rotation: Number.isFinite(rotation) ? rotation : 0,
		};
		if (Number.isFinite(size)) {
			nextLabel.size = clamp(size, 0.6, 2.4);
		}
		if (Number.isFinite(minZoom)) {
			nextLabel.minZoom = clamp(minZoom, 0, 10);
		}
		if (Number.isFinite(maxZoom)) {
			nextLabel.maxZoom = clamp(maxZoom, 0, 10);
		}

		const existingIndex = customMapLabelDefs.findIndex((label) => label.id === nextLabel.id);
		const nextLabels = [...customMapLabelDefs];
		if (existingIndex >= 0) {
			nextLabels[existingIndex] = nextLabel;
		} else {
			nextLabels.push(nextLabel);
		}

		setCustomLabels(nextLabels, { queueSync: true });
		loadLabelIntoEditor(nextLabel);
		labelStatus = existingIndex >= 0 ? "Label updated." : "Label added.";
	}

	function removeLabel() {
		if (!canEdit || !editLabelId) {
			return;
		}
		removeLabelById(editLabelId);
	}

	function removeLabelById(labelId) {
		if (!canEdit || !labelId) {
			return;
		}
		const nextLabels = customMapLabelDefs.filter((label) => label.id !== labelId);
		setCustomLabels(nextLabels, { queueSync: true });
		if (editLabelId === labelId) {
			resetLabelEditor();
		}
		labelStatus = "Label removed.";
	}

	function loadLabelIntoEditor(label) {
		if (!label) {
			return;
		}
		editLabelId = String(label.id || "");
		editLabelNameInput = String(label.name || "");
		editLabelTypeInput = normalizeLabelTypeInput(label.type);
		editLabelPriorityInput = normalizeLabelPriorityInput(label.priority);
		editLabelVariantInput = normalizeLabelVariantInput(label.variant, editLabelTypeInput);
		editLabelSizeInput = Number.isFinite(Number(label.size)) ? Number(label.size).toString() : "1";
		editLabelRotationInput = Number.isFinite(Number(label.rotation)) ? Number(label.rotation).toString() : "0";
		editLabelMinZoomInput = formatZoomPercentInput(label.minZoom);
		editLabelMaxZoomInput = formatZoomPercentInput(label.maxZoom);
	}

	function addOrUpdatePin() {
		if (!canEditPins || (editPinId && !matchedSelectedPin)) return;
		const tile = moveTile || selectedTile;
		if (!tile || (moving && !moveTile) || !validDefine(editPinGameDefineInput.trim())) {
			return;
		}

		const civ = String(editPinCivInput || "").trim();
		if (!civ) {
			return;
		}

		const gameDefineName = editPinGameDefineInput.trim();
		const leader = String(editPinLeaderInput || "").trim();
		const capital = String(editPinCapitalInput || "").trim();
		const author = String(editPinAuthorInput || "").trim();
		const primary = sanitizeHexColor(editPinPrimaryInput, "#243746");
		const secondary = sanitizeHexColor(editPinSecondaryInput, "#f3d37f");

		const editablePins = pinEditTarget === "shared" ? sharedPins : localPins;
		const nextPins = [...editablePins];
		const existingIndex = editPinId ? nextPins.findIndex((pin) => String(pin.id || "") === String(editPinId)) : -1;

		const nextPin = {
			id: existingIndex >= 0 ? String(nextPins[existingIndex].id || "") : createPinId(civ, leader, tile),
			civ,
			gameDefineName,
			leader,
			capital,
			author,
			col: tile.col,
			row: tile.sourceRow,
			primary,
			secondary,
			isIsland: Boolean(editPinIsIsland),
		};

		if (existingIndex >= 0) {
			nextPins[existingIndex] = nextPin;
		} else {
			nextPins.push(nextPin);
		}
		recordPins(pinEditTarget, editablePins, nextPins);
		selectedTileKey = tile.key;
		inspectedPinId = nextPin.id;
		moveDestination = "";

		if (pinEditTarget === "shared") {
			setSharedPins(nextPins, { queueSync: true });
			const blocker = sharedPinSyncBlockerReason();
			if (blocker) {
				pinCloudSyncNeedsFeedback = false;
				pinStatus = `Shared pin not saved to cloud. ${blocker}`;
			} else {
				pinCloudSyncNeedsFeedback = true;
				pinStatus = existingIndex >= 0 ? "Pin updated. Saving shared pins to cloud..." : "Pin added. Saving shared pins to cloud...";
				void flushCloudPins();
			}
		} else {
			setLocalPins(nextPins);
		}
		if (existingIndex >= 0) {
			applyPinToEditor(nextPin);
			if (pinEditTarget !== "shared") {
				pinStatus = "Pin updated.";
			}
		} else {
			resetPinEditor({ clearStatus: false });
			if (pinEditTarget !== "shared") {
				pinStatus = "Pin added. Enter another civilization to add the next pin.";
			}
		}
	}

	function removePin() {
		if (!canEditPins || !editPinId) {
			return;
		}
		removePinById(editPinId, pinEditTarget);
	}

	async function removePinById(pinId, source) {
		if (!pinId) {
			return;
		}
		const target = normalizePinEditTarget(source || pinEditTarget);
		if (target === "shared" && !canEdit) {
			return;
		}
		const editablePins = target === "shared" ? sharedPins : localPins;
		if (!(await allowPinDiscard()) || !(await confirmation.ask("Remove pin?", "This will remove the selected " + target + " pin from the map.", "Remove Pin"))) return;
		const nextPins = editablePins.filter((pin) => String(pin.id || "") !== String(pinId));
		recordPins(target, editablePins, nextPins);
		if (target === "shared") {
			setSharedPins(nextPins, { queueSync: true });
			const blocker = sharedPinSyncBlockerReason();
			if (blocker) {
				pinCloudSyncNeedsFeedback = false;
				pinStatus = `Shared pin removal not saved to cloud. ${blocker}`;
			} else {
				pinCloudSyncNeedsFeedback = true;
				pinStatus = "Pin removed. Saving shared pins to cloud...";
				void flushCloudPins();
			}
		} else {
			setLocalPins(nextPins);
			pinStatus = "Pin removed.";
		}
		if (String(editPinId || "") === String(pinId)) {
			resetPinEditor({ clearStatus: false });
		}
	}

	async function loadPinIntoEditor(pin, source) {
		if (!pin || !(await allowPinDiscard())) {
			return;
		}
		const target = normalizePinEditTarget(source || resolvePinSource(pin));
		if (target === "local" || canEdit) {
			await setPinEditTarget(target);
		}
		applyPinToEditor(pin);
		inspectedPinId = String(pin.id || "");
		pinStatus = "";
	}

	function selectInspectedPin(pinId) {
		const normalized = String(pinId || "");
		if (!normalized) {
			return;
		}
		inspectedPinId = normalized;
	}

	function updatePinColorFromPicker(kind, value) {
		const normalized = sanitizeHexColor(value, kind === "primary" ? "#243746" : "#f3d37f").toUpperCase();
		if (kind === "primary") {
			editPinPrimaryInput = normalized;
			editPinPrimaryHexInput = normalized;
			return;
		}
		editPinSecondaryInput = normalized;
		editPinSecondaryHexInput = normalized;
	}

	function updatePinColorFromHex(kind, value) {
		const draft = String(value || "");
		if (kind === "primary") {
			editPinPrimaryHexInput = draft;
		} else {
			editPinSecondaryHexInput = draft;
		}

		const parsed = parseHexInput(draft);
		if (!parsed) {
			return;
		}

		if (kind === "primary") {
			editPinPrimaryInput = parsed;
		} else {
			editPinSecondaryInput = parsed;
		}
	}

	function syncPinHexDraft(kind) {
		if (kind === "primary") {
			editPinPrimaryHexInput = editPinPrimaryInput.toUpperCase();
			return;
		}
		editPinSecondaryHexInput = editPinSecondaryInput.toUpperCase();
	}

	function pinsForTile(tile) {
		if (!tile) {
			return [];
		}

		return mapPins
			.filter((pin) => Number(pin.col) === tile.col && Number(pin.row) === tile.sourceRow)
			.sort((a, b) => {
				const civCompare = String(a.civ || "").localeCompare(String(b.civ || ""));
				if (civCompare !== 0) {
					return civCompare;
				}
				const leaderCompare = String(a.leader || "").localeCompare(String(b.leader || ""));
				if (leaderCompare !== 0) {
					return leaderCompare;
				}
				return String(a.capital || "").localeCompare(String(b.capital || ""));
			});
	}

	function pinMatches(a, b) {
		if (!a || !b) {
			return false;
		}
		if (a.id && b.id && a.id === b.id) {
			return true;
		}
		return (
			Number(a.col) === Number(b.col) &&
			Number(a.row) === Number(b.row) &&
			normalizeToken(a.civ) === normalizeToken(b.civ) &&
			normalizeToken(a.leader) === normalizeToken(b.leader) &&
			normalizeToken(a.capital) === normalizeToken(b.capital)
		);
	}

	function resolvePinSource(pin) {
		if (!pin) {
			return pinEditTarget;
		}
		if (pin.source === "shared" || pin.source === "local") {
			return pin.source;
		}
		if (localPins.some((candidate) => pinMatches(candidate, pin))) {
			return "local";
		}
		if (sharedPins.some((candidate) => pinMatches(candidate, pin))) {
			return "shared";
		}
		return pinEditTarget;
	}

	function pinGroupPoint(group) {
		if (!mapMetrics || !baseData || !group) {
			return null;
		}

		const col = Number(group.col);
		const sourceRow = Number(group.row);
		if (!Number.isFinite(col) || !Number.isFinite(sourceRow)) {
			return null;
		}

		const center = tileCenter(col, sourceRow, baseData.height, Number(currentMap.mapConfig.hexSize || 14));

		return {
			x: center.x - mapMetrics.minX,
			y: center.y - mapMetrics.minY,
		};
	}

	function pinGroupStyle(group) {
		if (!group || !Array.isArray(group.pins) || !group.pins.length) {
			return pinStyle(null);
		}
		if (group.pins.length > 1) {
			return "--primary:#666; --secondary: #000";
		}
		return pinStyle(group.pins[0]);
	}

	function pinGroupLabel(group) {
		if (!group || !Array.isArray(group.pins) || !group.pins.length) {
			return "Pinned civilization location";
		}
		const civNames = group.pins.map((pin) => pinDisplayName(pin)).filter(Boolean);
		if (!civNames.length) {
			return "Pinned civilization location";
		}
		const preview = civNames.slice(0, 4).join(", ");
		const overflow = civNames.length - 4;
		return overflow > 0 ? `${preview}, +${overflow} more civilizations` : preview;
	}

	function pinSatelliteOffset(index, total) {
		if (!total) {
			return { x: 0, y: 0 };
		}
		const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
		const radius = 12;
		return {
			x: Math.cos(angle) * radius,
			y: Math.sin(angle) * radius,
		};
	}

	function selectedOutlinePoints() {
		const tile = moveTile || selectedTile;
		if (!tile || !mapMetrics) {
			return "";
		}
		const vertices = buildHexVertices(Number(currentMap.mapConfig.hexSize || 14));
		return vertices.map((v) => `${tile.x + v.x},${tile.y + v.y}`).join(" ");
	}

	function hoveredOutlinePoints() {
		if (!hoveredTile || !mapMetrics || hoveredTile.key === selectedTileKey) {
			return "";
		}
		const vertices = buildHexVertices(Number(currentMap.mapConfig.hexSize || 14));
		return vertices.map((v) => `${hoveredTile.x + v.x},${hoveredTile.y + v.y}`).join(" ");
	}

	function toggleSetting(key) {
		settings = sanitizeSettings({
			...settings,
			[key]: !settings[key],
		});
		saveStorageJson(storageKey("settings"), settings);
		drawMap();
	}

	function resetSettings() {
		settings = sanitizeSettings({ ...DEFAULT_SETTINGS });
		saveStorageJson(storageKey("settings"), settings);
		drawMap();
	}

	function normalizePinViewMode(value) {
		const mode = String(value || "")
			.trim()
			.toLowerCase();
		if (mode === "all" || mode === "local" || mode === "combined") {
			return mode;
		}
		return "combined";
	}

	function normalizePinEditTarget(value) {
		const mode = String(value || "")
			.trim()
			.toLowerCase();
		if (mode === "shared" || mode === "local") {
			return mode;
		}
		return "local";
	}

	function getVisiblePins() {
		if (pinViewMode === "local") {
			return localPins.map((pin) => ({
				...pin,
				source: "local",
				viewId: `local:${pin.id || `${pin.civ}-${pin.col}-${pin.row}`}`,
			}));
		}
		if (pinViewMode === "all") {
			return sharedPins.map((pin) => ({
				...pin,
				source: "shared",
				viewId: `shared:${pin.id || `${pin.civ}-${pin.col}-${pin.row}`}`,
			}));
		}
		return [
			...localPins.map((pin) => ({
				...pin,
				source: "local",
				viewId: `local:${pin.id || `${pin.civ}-${pin.col}-${pin.row}`}`,
			})),
			...sharedPins.map((pin) => ({
				...pin,
				source: "shared",
				viewId: `shared:${pin.id || `${pin.civ}-${pin.col}-${pin.row}`}`,
			})),
		];
	}

	function refreshVisiblePins(options = {}) {
		const shouldSync = options.syncEditors !== false;
		const shouldDraw = options.draw !== false;
		mapPins = normalizePins(getVisiblePins());
		if (shouldSync && !pinDirty) {
			syncEditorsFromSelection();
		}
		if (shouldDraw) {
			drawMap();
		}
	}

	function setPinViewMode(nextMode) {
		pinViewMode = normalizePinViewMode(nextMode);
		saveStorageJson(storageKey("pin-view-mode"), pinViewMode);
		refreshVisiblePins({ syncEditors: false, draw: false });
	}

	async function setPinEditTarget(nextTarget) {
		if (canEdit && !(await allowPinDiscard())) return;
		const normalized = normalizePinEditTarget(nextTarget);
		pinEditTarget = canEdit ? normalized : "local";
		saveStorageJson(PIN_EDIT_TARGET_STORAGE_KEY, pinEditTarget);
		syncEditorsFromSelection();
	}

	function normalizePanelTab(nextTab) {
		const normalized = String(nextTab || "")
			.trim()
			.toLowerCase();
		return PANEL_TAB_ORDER.includes(normalized) ? normalized : "edit";
	}

	async function restorePanel() {
		if (location.pathname !== "/map-viewer") return;
		const map = new URLSearchParams(location.search).get("map") || history.state?.viewerMap;
		if (layerMenu) layerMenu.open = false;
		if (map && map !== activeMapId && maps.some(m => m.id === map)) {
			if (!(await allowPinDiscard())) {
				history.pushState({viewerMap:activeMapId}, "", mapHref(activeMapId, panelCollapsed ? "" : panelTab));
				return;
			}
			pendingTile = null;
			activeMapId = map;
		}
		const panel = requestedPanel();
		panelTab = panel || "edit";
		panelCollapsedPreference = panel ? false : loadStorageJson(storageKey("panel-collapsed"), true) !== false;
		panelCollapsed = panelCollapsedPreference;
		sheet = panelCollapsed ? "" : "tools";
		sheetExpanded = false;
	}

	function writePanel(tab) {
		const url = new URL(location.href);
		if (activeMapId) url.searchParams.set("map", activeMapId);
		if (tab) url.searchParams.set("panel", tab);
		else url.searchParams.delete("panel");
		window.history.replaceState(window.history.state, "", url);
	}

	function selectPanelTab(nextTab) {
		panelTab = normalizePanelTab(nextTab);
		if (panelTab !== "edit") moveDestination = "";
		sheet = "tools";
		sheetExpanded = compact;
		writePanel(panelTab);
	}

	function focusPanelTab(tab) {
		if (typeof document === "undefined") {
			return;
		}
		const trigger = document.getElementById(`map-tools-tab-${normalizePanelTab(tab)}`);
		if (trigger instanceof HTMLButtonElement) {
			trigger.focus();
		}
	}

	function onPanelTabListKeydown(event) {
		const key = String(event.key || "");
		if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
			return;
		}

		event.preventDefault();
		const activeTab = normalizePanelTab(panelTab);
		const currentIndex = PANEL_TAB_ORDER.indexOf(activeTab);
		if (currentIndex < 0) {
			return;
		}

		let nextIndex = currentIndex;
		if (key === "ArrowRight") {
			nextIndex = (currentIndex + 1) % PANEL_TAB_ORDER.length;
		} else if (key === "ArrowLeft") {
			nextIndex = (currentIndex - 1 + PANEL_TAB_ORDER.length) % PANEL_TAB_ORDER.length;
		} else if (key === "Home") {
			nextIndex = 0;
		} else if (key === "End") {
			nextIndex = PANEL_TAB_ORDER.length - 1;
		}

		const nextTab = PANEL_TAB_ORDER[nextIndex];
		selectPanelTab(nextTab);
		focusPanelTab(nextTab);
	}

	function setPanelCollapsed(nextValue, options = {}) {
		panelCollapsed = Boolean(nextValue);
		sheet = panelCollapsed ? "" : "tools";
		sheetExpanded = false;
		if (options.persist !== false) {
			panelCollapsedPreference = panelCollapsed;
			writePanel(panelCollapsed ? "" : panelTab);
			saveStorageJson(storageKey("panel-collapsed"), panelCollapsedPreference);
		}
	}

	function setLocalPins(nextPins, options = {}) {
		localPins = normalizePins(nextPins);
		if (options.persist !== false) {
			saveStorageJson(storageKey("pins-local"), localPins);
		}
		if (options.refresh !== false) {
			refreshVisiblePins();
		}
	}

	async function resetLocalPins() {
		if (!(await confirmation.ask("Reset local pins?", `This will clear all local pins for ${currentMap?.title || "this map"}.`, "Reset Local Pins"))) return;
		if (!(await allowPinDiscard())) return;
		recordPins("local", localPins, []);
		setLocalPins([]);
		if (typeof localStorage !== "undefined") {
			localStorage.removeItem(storageKey("pins-local"));
		}
		syncEditorsFromSelection();
	}

	function setSharedPins(nextPins, options = {}) {
		sharedPins = normalizePins(nextPins);
		if (options.persist !== false) {
			saveStorageJson(storageKey("pins-shared"), sharedPins);
		}
		if (options.queueSync) {
			pinSaves.stage(String(currentMap.id), sharedPins);
			scheduleCloudSyncNow();
		}
		if (options.refresh !== false) {
			refreshVisiblePins();
		}
	}

	function hasCloudPinSyncConfig(mapId = currentMap?.id) {
		return hasCloudPinSyncConfigUtil({
			supabaseUrl: SUPABASE_URL,
			supabaseAnonKey: SUPABASE_ANON_KEY,
			supabasePinsTable: SUPABASE_PINS_TABLE,
			mapId,
		});
	}

	function hasCloudLabelSyncConfig(mapId = currentMap?.id) {
		return hasCloudPinSyncConfigUtil({
			supabaseUrl: SUPABASE_URL,
			supabaseAnonKey: SUPABASE_ANON_KEY,
			supabasePinsTable: SUPABASE_LABELS_TABLE,
			mapId,
		});
	}

	function canPushCloudPins() {
		return canPushCloudPinsUtil({
			hasConfig: hasCloudPinSyncConfig(),
			authAccessToken,
			authUserEmail: authUser?.email,
			canEdit,
		});
	}

	function sharedPinSyncBlockerReason() {
		if (!hasCloudPinSyncConfig()) {
			return "Cloud sync is not configured for this map.";
		}
		if (!canEdit) {
			return "Your account does not currently have shared edit access.";
		}
		if (!authUser?.email) {
			return "You are not signed in.";
		}
		if (!authAccessToken) {
			return "Your session token is missing or expired. Please sign in again.";
		}
		return "";
	}

	function canPushCloudLabels() {
		return canPushCloudPinsUtil({
			hasConfig: hasCloudLabelSyncConfig(),
			authAccessToken,
			authUserEmail: authUser?.email,
			canEdit,
		});
	}

	function buildPinsSignature(input) {
		return buildPinsSignatureUtil(input);
	}

	function buildLabelsSignature(input) {
		if (!Array.isArray(input) || !input.length) {
			return "[]";
		}

		return JSON.stringify(
			[...input]
				.map((label) => ({
					id: String(label?.id || ""),
					name: String(label?.name || ""),
					type: String(label?.type || ""),
					priority: String(label?.priority || ""),
					variant: String(label?.variant || ""),
					size: Number.isFinite(Number(label?.size)) ? Number(label.size) : null,
					rotation: Number.isFinite(Number(label?.rotation)) ? Number(label.rotation) : 0,
					minZoom: Number.isFinite(Number(label?.minZoom)) ? Number(label.minZoom) : null,
					maxZoom: Number.isFinite(Number(label?.maxZoom)) ? Number(label.maxZoom) : null,
					anchor: label?.anchor
						? {
								col: Number(label.anchor.col),
								row: Number(label.anchor.row),
							}
						: null,
					densityUnlock: label?.densityUnlock
						? {
								minimal: Number.isFinite(Number(label.densityUnlock.minimal)) ? Number(label.densityUnlock.minimal) : null,
								standard: Number.isFinite(Number(label.densityUnlock.standard)) ? Number(label.densityUnlock.standard) : null,
								detailed: Number.isFinite(Number(label.densityUnlock.detailed)) ? Number(label.densityUnlock.detailed) : null,
							}
						: null,
				}))
				.sort((a, b) => a.id.localeCompare(b.id)),
		);
	}

	function sanitizeExportFilename(value, fallback) {
		const trimmed = String(value || "").trim();
		const safe = trimmed.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
		return safe || fallback;
	}

	function generateModId() {
		if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
			return crypto.randomUUID();
		}
		const template = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx";
		return template.replace(/[xy]/g, (char) => {
			const rand = Math.floor(Math.random() * 16);
			const value = char === "x" ? rand : (rand & 0x3) | 0x8;
			return value.toString(16);
		});
	}

	function downloadTextFile(filename, content) {
		if (!content || typeof document === "undefined") {
			return;
		}
		const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		window.setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function upsertYnaempCurrentRow() {
		if (!currentMapPrefix || !currentMapSupportsYnaemp) {
			ynaempStatus = "This map is not in the YnAEMP support list.";
			return;
		}
		if (!ynaempCurrentRow) {
			ynaempStatus = ynaempError || "Choose a starting tile.";
			return;
		}

		const nextRows = [...ynaempSavedRows];
		const existingIndex = nextRows.findIndex((row) => row.civilizationType === ynaempCurrentRow.civilizationType && row.mapPrefix === ynaempCurrentRow.mapPrefix);
		if (existingIndex >= 0) {
			nextRows[existingIndex] = ynaempCurrentRow;
			ynaempStatus = `Updated ${ynaempCurrentRow.civilizationType} on ${ynaempCurrentRow.mapPrefix}.`;
		} else {
			nextRows.push(ynaempCurrentRow);
			ynaempStatus = `Saved ${ynaempCurrentRow.civilizationType} on ${ynaempCurrentRow.mapPrefix}.`;
		}
		ynaempSavedRows = normalizeYnaempRows(nextRows);
	}

	function removeYnaempSavedRow(targetRow) {
		if (!targetRow) {
			return;
		}
		ynaempSavedRows = ynaempSavedRows.filter((row) => !(row.civilizationType === targetRow.civilizationType && row.mapPrefix === targetRow.mapPrefix));
		ynaempStatus = `Removed ${targetRow.civilizationType} on ${targetRow.mapPrefix}.`;
	}

	async function clearYnaempSavedRows() {
		if (!(await confirmation.ask("Clear saved rows?", "This clears saved YnAEMP rows for every civilization in this tab.", "Clear All Rows"))) return;
		ynaempSavedRows = [];
		ynaempStatus = "Cleared all session YnAEMP rows.";
	}

	function setAlternates(row) {
		ynaempAltXInput = row?.altX == null ? "" : String(row.altX);
		ynaempAltYInput = row?.altY == null ? "" : String(row.altY);
		ynaempAltCapitalNameInput = row?.altCapitalName || "";
		showAlternate = !!(ynaempAltXInput || ynaempAltYInput || ynaempAltCapitalNameInput);
	}

	async function loadYnaempSavedRow(row) {
		const map = supported.find(m => m.prefix === row.mapPrefix);
		if (!map || !(await navigateTile(map.id, row.x, row.y, row))) return;
		ynaempCivilizationTypeInput = row.civilizationType;
		setAlternates(row);
		ynaempStatus = "Loaded " + row.civilizationType + " on " + map.title + ".";
	}

	function rebuildExportPayload() {
		const exportSourcePins = exportPinScope === "local" ? localPins : exportPinScope === "shared" ? sharedPins : [...localPins, ...sharedPins];
		const normalizedPins = normalizePinsForExport(exportSourcePins);
		const width = Number(baseData?.width || 0);
		const height = Number(baseData?.height || 0);
		const warnings = [];
		const baseName = "TSLs";
		const sqlFile = `${baseName}.sql`;
		const luaFile = `${baseName}.lua`;
		const modinfoFile = `${baseName}.modinfo`;

		exportPinCount = normalizedPins.length;

		if (!exportModId) {
			exportModId = generateModId();
		}

		const normalizedTableName = DEFAULT_TSL_TABLE_NAME;
		const duplicates = findDuplicateCivs(normalizedPins);
		const defineCounts = new Map();
		for (const {gameDefineName} of normalizedPins) {
			defineCounts.set(gameDefineName, (defineCounts.get(gameDefineName) || 0) + 1);
		}
		for (const pin of normalizedPins) {
			const reasons = [];
			const outside = pin.col < 0 || pin.col >= width || pin.row < 0 || pin.row >= height;
			if (outside) reasons.push("Outside map");
			if (!validDefine(pin.gameDefineName)) reasons.push("Check game define");
			if (defineCounts.get(pin.gameDefineName) > 1 || duplicates.some(item => item.civ.toLowerCase() === pin.civ.toLowerCase() && item.leader.toLowerCase() === pin.leader.toLowerCase())) reasons.push("Duplicate");
			if (!reasons.length) continue;
			const original = exportSourcePins.find(p => p.col === pin.col && p.row === pin.row && p.civ === pin.civ && p.leader === pin.leader && p.capital === pin.capital);
			warnings.push({ pin: original || pin, outside, source: localPins.includes(original) ? "local" : "shared", message: reasons.join(" · ") });
		}
		exportWarnings = warnings;

		exportSqlText = buildCbrxTslSql({
			pins: normalizedPins,
			tableName: normalizedTableName,
			sortMode: exportSortMode,
		});
		exportLuaText = buildCbrxTslLua({ width, height, tableName: normalizedTableName });
		exportModInfoText = buildTslModInfo({
			modId: exportModId,
			name: "CMC True Starting Location Script",
			teaser: "TSL Bundle Mod",
			description: "Generated by the CMC Website",
			authors: "Coiot + JFD",
			sqlFile,
			luaFile,
			sqlContent: exportSqlText,
			luaContent: exportLuaText,
		});

		exportStatus = !normalizedPins.length ? "Add pins to this scope to enable export."
			: warnings.length ? "Review flagged pins before exporting." : "Ready to export";
	}

	async function locateWarning(issue) {
		const { pin, source, outside } = issue;
		if (!(await allowPinDiscard())) return;
		if (!settings.showPins) toggleSetting("showPins");
		setPinViewMode("combined");
		await focusTile(clamp(pin.col, 0, baseData.width - 1), clamp(pin.row, 0, baseData.height - 1));
		inspectedPinId = pin.id;
		selectPanelTab("edit");
		if (source === "local" || canEdit) {
			await loadPinIntoEditor(pin, source);
			if (outside) {
				moveDestination = "pick";
				sheetExpanded = false;
				pinStatus = "Start outside map at " + pin.col + ", " + pin.row + ". Select a valid destination.";
			}
		} else pinStatus = "Shared pin at " + pin.col + ", " + pin.row + ". Sign in to edit.";
	}

	function downloadExportSql() {
		rebuildExportPayload();
		const baseName = sanitizeExportFilename("TSLs", "TSLs");
		downloadTextFile(`${baseName}.sql`, exportSqlText);
	}

	function downloadExportZip() {
		rebuildExportPayload();
		const baseName = sanitizeExportFilename("TSLs", "TSLs");
		const zipBlob = buildZipBlob([
			{ name: `${baseName}.sql`, content: exportSqlText },
			{ name: `${baseName}.lua`, content: exportLuaText },
			{ name: `${baseName}.modinfo`, content: exportModInfoText },
		]);
		if (typeof document === "undefined") {
			return;
		}
		const url = URL.createObjectURL(zipBlob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `CMC-TSL-Script.zip`;
		document.body.appendChild(link);
		link.click();
		link.remove();
		window.setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function scheduleCloudSyncNow() {
		if (cloudSyncQueued) {
			return;
		}
		cloudSyncQueued = true;
		Promise.resolve().then(() => {
			cloudSyncQueued = false;
			void syncPinsCloudTick();
		});
	}

	async function ensureRealtimeClient() {
		if (realtimeClient || typeof window === "undefined" || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
			return realtimeClient;
		}
		try {
			realtimeClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
				auth: {
					persistSession: false,
					autoRefreshToken: false,
					detectSessionInUrl: false,
				},
			});
			if (authAccessToken && typeof realtimeClient?.realtime?.setAuth === "function") {
				realtimeClient.realtime.setAuth(authAccessToken);
			}
			return realtimeClient;
		} catch (error) {
			console.warn("Realtime subscriptions are unavailable; using manual sync triggers.", error);
			return null;
		}
	}

	async function startRealtimeSubscriptions() {
		const mapId = String(currentMap?.id || "").trim();
		if (!mapId || typeof window === "undefined") {
			return;
		}
		const wantsPins = hasCloudPinSyncConfig();
		const wantsLabels = hasCloudLabelSyncConfig();
		if (!wantsPins && !wantsLabels) {
			stopRealtimeSubscriptions();
			return;
		}
		if (realtimeSubscribedMapId === mapId) {
			return;
		}

		stopRealtimeSubscriptions();
		const client = await ensureRealtimeClient();
		if (!client) {
			return;
		}
		if (authAccessToken && typeof client?.realtime?.setAuth === "function") {
			client.realtime.setAuth(authAccessToken);
		}

		if (wantsPins) {
			realtimePinsChannel = client
				.channel(`cmc-pins:${mapId}`)
				.on(
					"postgres_changes",
					{
						event: "*",
						schema: "public",
						table: SUPABASE_PINS_TABLE,
						filter: `map_id=eq.${mapId}`,
					},
					() => {
						void pullCloudPins();
					},
				)
				.subscribe();
		}

		if (wantsLabels) {
			realtimeLabelsChannel = client
				.channel(`cmc-labels:${mapId}`)
				.on(
					"postgres_changes",
					{
						event: "*",
						schema: "public",
						table: SUPABASE_LABELS_TABLE,
						filter: `map_id=eq.${mapId}`,
					},
					() => {
						void pullCloudLabels();
					},
				)
				.subscribe();
		}

		realtimeSubscribedMapId = mapId;
	}

	function stopRealtimeSubscriptions() {
		if (realtimeClient && realtimePinsChannel) {
			realtimeClient.removeChannel(realtimePinsChannel);
		}
		if (realtimeClient && realtimeLabelsChannel) {
			realtimeClient.removeChannel(realtimeLabelsChannel);
		}
		realtimePinsChannel = null;
		realtimeLabelsChannel = null;
		realtimeSubscribedMapId = "";
	}

	function startPinCloudSyncLoop() {
		stopPinCloudSyncLoop();
		if ((!hasCloudPinSyncConfig() && !hasCloudLabelSyncConfig()) || typeof window === "undefined") {
			return;
		}

		cloudSyncVisibilityHandler = () => {
			if (typeof document === "undefined" || document.visibilityState === "visible") {
				scheduleCloudSyncNow();
			}
		};
		cloudSyncFocusHandler = () => {
			scheduleCloudSyncNow();
		};
		if (typeof document !== "undefined") {
			document.addEventListener("visibilitychange", cloudSyncVisibilityHandler);
		}
		window.addEventListener("focus", cloudSyncFocusHandler);
		void startRealtimeSubscriptions();
		scheduleCloudSyncNow();
	}

	function stopPinCloudSyncLoop() {
		if (typeof document !== "undefined" && cloudSyncVisibilityHandler) {
			document.removeEventListener("visibilitychange", cloudSyncVisibilityHandler);
		}
		if (typeof window !== "undefined" && cloudSyncFocusHandler) {
			window.removeEventListener("focus", cloudSyncFocusHandler);
		}
		cloudSyncVisibilityHandler = null;
		cloudSyncFocusHandler = null;
		stopRealtimeSubscriptions();
		cloudSyncQueued = false;
	}

	function syncPinsCloudTick() {
		const visibilityState = typeof document !== "undefined" ? document.visibilityState : "visible";
		const pinAction = resolveCloudSyncAction({
			hasConfig: hasCloudPinSyncConfig(),
			visibilityState,
			isDirty: pinSaves.hasPending(String(currentMap?.id)),
		});
		if (pinAction === "push") {
			void flushCloudPins();
		} else if (pinAction === "pull") {
			void pullCloudPins();
		}

		const labelAction = resolveCloudSyncAction({
			hasConfig: hasCloudLabelSyncConfig(),
			visibilityState,
			isDirty: labelSaves.hasPending(String(currentMap?.id)),
		});
		if (labelAction === "push") {
			void flushCloudLabels();
		} else if (labelAction === "pull") {
			void pullCloudLabels();
		}
	}

	async function flushCloudPins() {
		if (!canPushCloudPins()) return;
		const mapId = String(currentMap.id);
		const token = authAccessToken;
		const email = String(authUser.email);
		try {
			const saved = await pinSaves.flush(mapId, async (pins) => {
				const body = [
					{
						map_id: mapId,
						pins,
						updated_by: email,
					},
				];
				const query = new URLSearchParams();
				query.set("on_conflict", "map_id");
				query.set("select", "map_id,updated_at");

				const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_PINS_TABLE)}?${query.toString()}`, {
					method: "POST",
					headers: {
						apikey: SUPABASE_ANON_KEY,
						Authorization: `Bearer ${token}`,
						"Content-Type": "application/json",
						Prefer: "resolution=merge-duplicates,return=representation",
					},
					body: JSON.stringify(body),
				});

				const text = await response.text().catch(() => "");
				if (!response.ok) {
					throw new Error(`Unable to sync map pins (${response.status}). ${text}`);
				}
				let payload = [];
				if (text) {
					try {
						payload = JSON.parse(text);
					} catch {
						throw new Error("Supabase returned an invalid response while confirming the cloud write.");
					}
				}
				if (!Array.isArray(payload) || !payload.length) {
					throw new Error("Cloud write was not confirmed by Supabase (no row returned). Check table RLS policies.");
				}
			});
			if (saved && !pinSaves.hasPending(mapId) && String(currentMap?.id) === mapId && pinCloudSyncNeedsFeedback) {
				pinStatus = "Shared pins saved to cloud.";
				pinCloudSyncNeedsFeedback = false;
			}
		} catch (syncError) {
			if (String(currentMap?.id) === mapId && pinCloudSyncNeedsFeedback) {
				pinStatus = `Shared pin sync failed. ${formatSyncErrorMessage(syncError, "Please try again.")}`;
			}
			console.error(syncError);
		}
	}

	async function pullCloudPins(options = {}) {
		const targetMapId = String(options.mapId || currentMap?.id || "").trim();
		const loadToken = mapLoadToken;
		const revision = pinSaves.revision(targetMapId);
		if (pinPulls.has(loadToken) || pinSaves.hasPending(targetMapId) || !hasCloudPinSyncConfig(targetMapId)) {
			return;
		}

		pinPulls.add(loadToken);
		try {
			const query = new URLSearchParams();
			query.set("select", "map_id,pins,updated_at");
			query.set("map_id", `eq.${targetMapId}`);
			query.set("limit", "1");

			const headers = {
				apikey: SUPABASE_ANON_KEY,
			};
			if (authAccessToken) {
				headers.Authorization = `Bearer ${authAccessToken}`;
			}

			const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_PINS_TABLE)}?${query.toString()}`, {
				headers,
			});

			if (!response.ok) {
				const text = await response.text().catch(() => "");
				throw new Error(`Unable to fetch cloud pins (${response.status}). ${text}`);
			}

			const rows = await response.json().catch(() => []);
			const row = Array.isArray(rows) && rows.length ? rows[0] : null;
			if (!row || !Array.isArray(row.pins)) {
				return;
			}
			if (pinSaves.revision(targetMapId) !== revision || !isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}

			const nextPins = normalizePins(row.pins);
			if (buildPinsSignature(nextPins) === buildPinsSignature(sharedPins)) {
				return;
			}

			setSharedPins(nextPins, { persist: true, refresh: true });
		} catch (pullError) {
			console.error(pullError);
		} finally {
			pinPulls.delete(loadToken);
		}
	}

	async function flushCloudLabels() {
		if (!canPushCloudLabels()) return;
		const mapId = String(currentMap.id);
		const token = authAccessToken;
		const email = String(authUser.email);
		try {
			await labelSaves.flush(mapId, async (labels) => {
				const body = [
					{
						map_id: mapId,
						labels,
						updated_by: email,
					},
				];
				const query = new URLSearchParams();
				query.set("on_conflict", "map_id");

				const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_LABELS_TABLE)}?${query.toString()}`, {
					method: "POST",
					headers: {
						apikey: SUPABASE_ANON_KEY,
						Authorization: `Bearer ${token}`,
						"Content-Type": "application/json",
						Prefer: "resolution=merge-duplicates,return=minimal",
					},
					body: JSON.stringify(body),
				});

				if (!response.ok) {
					const text = await response.text().catch(() => "");
					throw new Error(`Unable to sync map labels (${response.status}). ${text}`);
				}
			});
		} catch (syncError) {
			console.error(syncError);
		}
	}

	async function pullCloudLabels(options = {}) {
		const targetMapId = String(options.mapId || currentMap?.id || "").trim();
		const loadToken = mapLoadToken;
		const revision = labelSaves.revision(targetMapId);
		if (labelPulls.has(loadToken) || labelSaves.hasPending(targetMapId) || !hasCloudLabelSyncConfig(targetMapId)) {
			return;
		}

		labelPulls.add(loadToken);
		try {
			const query = new URLSearchParams();
			query.set("select", "map_id,labels,updated_at");
			query.set("map_id", `eq.${targetMapId}`);
			query.set("limit", "1");

			const headers = {
				apikey: SUPABASE_ANON_KEY,
			};
			if (authAccessToken) {
				headers.Authorization = `Bearer ${authAccessToken}`;
			}

			const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_LABELS_TABLE)}?${query.toString()}`, {
				headers,
			});

			if (!response.ok) {
				const text = await response.text().catch(() => "");
				throw new Error(`Unable to fetch cloud labels (${response.status}). ${text}`);
			}

			const rows = await response.json().catch(() => []);
			const row = Array.isArray(rows) && rows.length ? rows[0] : null;
			if (!row || !Array.isArray(row.labels)) {
				return;
			}
			if (labelSaves.revision(targetMapId) !== revision || !isActiveMapLoad(targetMapId, loadToken)) {
				return;
			}

			const nextLabels = normalizeMapLabels(row.labels);
			if (buildLabelsSignature(nextLabels) === buildLabelsSignature(customMapLabelDefs)) {
				return;
			}

			customMapLabelDefs = nextLabels;
			saveStorageJson(storageKey("labels"), customMapLabelDefs);
			refreshMapLabels();
			if (!pinDirty) syncEditorsFromSelection();
		} catch (pullError) {
			console.error(pullError);
		} finally {
			labelPulls.delete(loadToken);
		}
	}

	function storageKey(type) {
		return `${STORAGE_PREFIX}:${currentMap?.id || "unknown"}:${type}`;
	}

	function storageKeyForMap(mapId, type) {
		return `${STORAGE_PREFIX}:${mapId || "unknown"}:${type}`;
	}

	function parsePinsArray(value) {
		if (Array.isArray(value)) {
			return value;
		}
		if (typeof value === "string") {
			try {
				const parsed = JSON.parse(value);
				return Array.isArray(parsed) ? parsed : [];
			} catch {
				return [];
			}
		}
		return [];
	}

	function loadStoredPinCountsForMap(mapId) {
		const localStored = loadStorageJson(storageKeyForMap(mapId, "pins-local"), null);
		const legacyStored = loadStorageJson(storageKeyForMap(mapId, "pins"), null);
		const sharedStored = loadStorageJson(storageKeyForMap(mapId, "pins-shared"), null);

		const localSource = Array.isArray(localStored) ? localStored : Array.isArray(legacyStored) ? legacyStored : [];
		const localCount = normalizePins(localSource).length;
		const sharedCount = normalizePins(Array.isArray(sharedStored) ? sharedStored : []).length;
		const hasShared = Array.isArray(sharedStored);

		return {
			local: localCount,
			shared: sharedCount,
			hasShared,
		};
	}

	async function fetchCloudPinCountsByMap() {
		if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_PINS_TABLE) {
			return null;
		}

		const query = new URLSearchParams();
		query.set("select", "map_id,pins");
		query.set("limit", "500");

		const headers = {
			apikey: SUPABASE_ANON_KEY,
		};
		if (authAccessToken) {
			headers.Authorization = `Bearer ${authAccessToken}`;
		}

		const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_PINS_TABLE)}?${query.toString()}`, {
			headers,
		});

		if (!response.ok) {
			const text = await response.text().catch(() => "");
			throw new Error(`Unable to fetch map pin counts (${response.status}). ${text}`);
		}

		const rows = await response.json().catch(() => []);
		if (!Array.isArray(rows)) {
			return {};
		}

		const counts = {};
		for (const row of rows) {
			const mapId = String(row?.map_id || "").trim();
			if (!mapId) {
				continue;
			}
			const count = normalizePins(parsePinsArray(row?.pins)).length;
			counts[mapId] = Math.max(Number(counts[mapId] || 0), count);
		}

		return counts;
	}

	function baseCacheKey(mapId) {
		return `${STORAGE_PREFIX}:base:${mapId || "unknown"}:v${BASE_CACHE_VERSION}`;
	}

	function isValidBasePayload(payload) {
		return Boolean(payload && typeof payload === "object" && Number.isFinite(Number(payload.width)) && Number.isFinite(Number(payload.height)) && Array.isArray(payload.mapTiles));
	}

	async function loadCachedBasePayload(mapId, sourceUrl = "") {
		if (!mapId) {
			return null;
		}

		const memoryCached = basePayloadMemoryCache.get(mapId);
		if (isValidBasePayload(memoryCached)) {
			return memoryCached;
		}

		const cacheStored = await loadBasePayloadFromBrowserCache(mapId, sourceUrl);
		if (isValidBasePayload(cacheStored)) {
			basePayloadMemoryCache.set(mapId, cacheStored);
			return cacheStored;
		}

		const stored = loadStorageJson(baseCacheKey(mapId), null);
		if (!isValidBasePayload(stored)) {
			return null;
		}

		basePayloadMemoryCache.set(mapId, stored);
		return stored;
	}

	async function saveCachedBasePayload(mapId, sourceUrl = "", payload) {
		if (!mapId || !isValidBasePayload(payload)) {
			return;
		}

		basePayloadMemoryCache.set(mapId, payload);
		saveStorageJson(baseCacheKey(mapId), payload);
		await saveBasePayloadToBrowserCache(mapId, sourceUrl, payload);
	}

	function clearPrefetchSchedule() {
		if (typeof window === "undefined") {
			return;
		}
		if (mapPrefetchIdleHandle !== null && typeof window.cancelIdleCallback === "function") {
			window.cancelIdleCallback(mapPrefetchIdleHandle);
		}
		if (mapPrefetchTimeoutHandle !== null) {
			window.clearTimeout(mapPrefetchTimeoutHandle);
		}
		mapPrefetchIdleHandle = null;
		mapPrefetchTimeoutHandle = null;
	}

	function scheduleBasePrefetch() {
		if (typeof window === "undefined") {
			return;
		}
		const queue = buildLikelyMapPrefetchQueue(maps, currentMap?.id, BASE_PREFETCH_LIMIT);
		if (!queue.length) {
			return;
		}

		clearPrefetchSchedule();
		const runPrefetch = () => {
			void prefetchBasePayloads(queue);
		};

		if (typeof window.requestIdleCallback === "function") {
			mapPrefetchIdleHandle = window.requestIdleCallback(
				() => {
					mapPrefetchIdleHandle = null;
					runPrefetch();
				},
				{ timeout: 1800 },
			);
			return;
		}

		mapPrefetchTimeoutHandle = window.setTimeout(() => {
			mapPrefetchTimeoutHandle = null;
			runPrefetch();
		}, 450);
	}

	async function prefetchBasePayloads(queue) {
		if (!Array.isArray(queue) || !queue.length) {
			return;
		}

		for (const candidateMapId of queue) {
			if (!candidateMapId) {
				continue;
			}
			const candidateMap = maps.find((entry) => entry?.id === candidateMapId);
			const baseCacheUrl = candidateMap?.mapConfig?.baseCacheUrl;
			if (!baseCacheUrl) {
				continue;
			}
			const resolvedBaseUrl = resolveAssetUrl(baseCacheUrl);
			if (await loadCachedBasePayload(candidateMapId, resolvedBaseUrl)) {
				continue;
			}
			try {
				const payload = await fetchJsonSafe(resolvedBaseUrl, "base prefetch");
				await saveCachedBasePayload(candidateMapId, resolvedBaseUrl, payload);
			} catch {
				// Ignore prefetch failures and keep user-visible map loading fast.
			}
		}
	}

	function browserBaseCacheRequestKey(mapId, sourceUrl = "") {
		if (!mapId) {
			return "";
		}
		const normalizedSource = String(sourceUrl || "local").replace(/[^a-z0-9/_-]+/gi, "_");
		return `/__cmc_cache__/base/${BASE_CACHE_VERSION}/${encodeURIComponent(mapId)}/${normalizedSource}`;
	}

	function canUseBrowserCache() {
		return typeof window !== "undefined" && typeof caches !== "undefined";
	}

	async function loadBasePayloadFromBrowserCache(mapId, sourceUrl = "") {
		if (!canUseBrowserCache() || !mapId) {
			return null;
		}

		try {
			const cache = await caches.open(BASE_CACHE_NAME);
			const response = await cache.match(browserBaseCacheRequestKey(mapId, sourceUrl));
			if (!response) {
				return null;
			}
			const payload = await response.json();
			return isValidBasePayload(payload) ? payload : null;
		} catch {
			return null;
		}
	}

	async function saveBasePayloadToBrowserCache(mapId, sourceUrl = "", payload) {
		if (!canUseBrowserCache() || !mapId || !isValidBasePayload(payload)) {
			return;
		}

		try {
			const cache = await caches.open(BASE_CACHE_NAME);
			await cache.put(
				browserBaseCacheRequestKey(mapId, sourceUrl),
				new Response(JSON.stringify(payload), {
					headers: {
						"Content-Type": "application/json",
						"Cache-Control": "max-age=31536000",
					},
				}),
			);
		} catch {
			// Ignore browser cache write failures and keep localStorage as fallback.
		}
	}

	function resolveAssetUrl(path) {
		if (!path) {
			return path;
		}
		if (/^(https?:)?\/\//.test(path) || path.startsWith("data:")) {
			return path;
		}

		const raw = String(path);
		const normalized = raw.replace(/^\/+/, "");
		const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
		const encodedPath = normalized
			.split("/")
			.map((segment) => encodeURIComponent(segment))
			.join("/");

		return `${base}/${encodedPath}`;
	}

	async function fetchJsonSafe(url, label) {
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`Unable to load ${label} json (${response.status}) from ${url}`);
		}

		const raw = await response.text();
		const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;

		try {
			return JSON.parse(text);
		} catch (parseError) {
			const snippet = text.slice(0, 180).replace(/\s+/g, " ");
			throw new Error(`Invalid ${label} json from ${url}. ${parseError?.message || "Parse error"}. Snippet: ${snippet}`);
		}
	}

	function loadStorageJson(key, fallback) {
		if (typeof localStorage === "undefined") {
			return fallback;
		}
		try {
			const raw = localStorage.getItem(key);
			if (!raw) {
				return fallback;
			}
			return JSON.parse(raw);
		} catch {
			return fallback;
		}
	}

	function saveStorageJson(key, value) {
		if (typeof localStorage === "undefined") {
			return;
		}
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {
			// Ignore write failures.
		}
	}

	function loadSessionJson(key, fallback) {
		if (typeof sessionStorage === "undefined") {
			return fallback;
		}
		try {
			const raw = sessionStorage.getItem(key);
			if (!raw) {
				return fallback;
			}
			return JSON.parse(raw);
		} catch {
			return fallback;
		}
	}

	function saveSessionJson(key, value) {
		if (typeof sessionStorage === "undefined") {
			return;
		}
		try {
			sessionStorage.setItem(key, JSON.stringify(value));
		} catch {
			// Ignore write failures.
		}
	}

	function sanitizeHexColor(color, fallback) {
		return sanitizeHexColorUtil(color, fallback);
	}

	function parseHexInput(value) {
		return parseHexInputUtil(value);
	}

	function pinStyle(pin) {
		const primary = sanitizeHexColor(pin?.primary, "#243746");
		const secondary = sanitizeHexColor(pin?.secondary, "#f3d37f");
		return `--primary:${primary};--secondary:${secondary}`;
	}

	function lookupString(list, index) {
		if (!Array.isArray(list) || index === undefined || index === null || index === 0xff) {
			return null;
		}
		return index >= 0 && index < list.length ? list[index] : null;
	}

	function normalizeToken(value) {
		return normalizeTokenUtil(value);
	}

	function normalizePins(input) {
		return normalizePinsUtil(input, {
			defaultPrimary: "#243746",
			defaultSecondary: "#f3d37f",
		});
	}

	function formatColorDisplay(color, fallback) {
		const hex = sanitizeHexColor(color, fallback).toUpperCase();
		const rgb = hexToRgb(hex);
		const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
		return {
			hex,
			rgb: `(${rgb.r}, ${rgb.g}, ${rgb.b})`,
			hsl: `(${hsl.h}deg ${hsl.s}% ${hsl.l}%)`,
		};
	}

	function hexToRgb(hex) {
		const value = sanitizeHexColor(hex, "#000000").replace("#", "");
		return {
			r: Number.parseInt(value.slice(0, 2), 16),
			g: Number.parseInt(value.slice(2, 4), 16),
			b: Number.parseInt(value.slice(4, 6), 16),
		};
	}

	function rgbToHsl(r, g, b) {
		const red = clamp(r, 0, 255) / 255;
		const green = clamp(g, 0, 255) / 255;
		const blue = clamp(b, 0, 255) / 255;

		const max = Math.max(red, green, blue);
		const min = Math.min(red, green, blue);
		const delta = max - min;

		let hue = 0;
		if (delta > 0) {
			if (max === red) {
				hue = ((green - blue) / delta) % 6;
			} else if (max === green) {
				hue = (blue - red) / delta + 2;
			} else {
				hue = (red - green) / delta + 4;
			}
		}

		hue = Math.round((hue * 60 + 360) % 360);
		const lightness = (max + min) / 2;
		const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

		return {
			h: hue,
			s: Math.round(saturation * 100),
			l: Math.round(lightness * 100),
		};
	}

	function normalizeRawTile(rawTile) {
		if (rawTile && typeof rawTile === "object") {
			return {
				terrainType: Number.isFinite(rawTile.terrainType) ? rawTile.terrainType : 0,
				resourceType: Number.isFinite(rawTile.resourceType) ? rawTile.resourceType : 0xff,
				featureTerrainType: Number.isFinite(rawTile.featureTerrainType) ? rawTile.featureTerrainType : 0xff,
				featureWonderType: Number.isFinite(rawTile.featureWonderType) ? rawTile.featureWonderType : 0xff,
				riverData: Number.isFinite(rawTile.riverData) ? rawTile.riverData : 0,
				elevation: Number.isFinite(rawTile.elevation) ? rawTile.elevation : 0,
				continent: Number.isFinite(rawTile.continent) ? rawTile.continent : 0,
				resourceAmount: Number.isFinite(rawTile.resourceAmount) ? rawTile.resourceAmount : 0,
				improvementType: Number.isFinite(rawTile.improvementType) ? rawTile.improvementType : 0xff,
			};
		}

		return {
			terrainType: 0,
			resourceType: 0xff,
			featureTerrainType: 0xff,
			featureWonderType: 0xff,
			riverData: 0,
			elevation: 0,
			continent: 0,
			resourceAmount: 0,
			improvementType: 0xff,
		};
	}

	function resolveNaturalWonder(payload, rawTile) {
		const fromWonderList = lookupString(payload?.featureWonderList, rawTile?.featureWonderType);
		if (fromWonderList) {
			return fromWonderList;
		}
		const fromFeature = lookupString(payload?.featureTerrainList, rawTile?.featureTerrainType);
		if (fromFeature && KNOWN_NATURAL_WONDER_FEATURES.has(String(fromFeature).toUpperCase())) {
			return fromFeature;
		}
		return "";
	}

	function drawNaturalWonderGlyph(ctx, tile, hexSize) {
		if (!tile?.naturalWonder) {
			return;
		}

		const spikes = 5;
		const outer = Math.max(2.7, hexSize * 0.4);
		const inner = outer * 0.5;
		const startAngle = -Math.PI / 2;

		ctx.save();
		ctx.beginPath();
		for (let index = 0; index < spikes * 2; index += 1) {
			const radius = index % 2 === 0 ? outer : inner;
			const angle = startAngle + (index * Math.PI) / spikes;
			const x = tile.x + Math.cos(angle) * radius;
			const y = tile.y + Math.sin(angle) * radius;
			if (index === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		}
		ctx.closePath();
		ctx.fillStyle = "hsl(49deg 96% 59% / 0.92)";
		ctx.strokeStyle = "hsl(31deg 92% 19% / 0.86)";
		ctx.lineWidth = Math.max(0.7, hexSize * 0.045);
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	}

	function drawFeatureGlyph(ctx, tile, glyphVertices, hexSize) {
		const featureColor = featureGlyphColor(tile.feature);
		if (!featureColor) {
			return;
		}

		ctx.beginPath();
		for (let index = 0; index < glyphVertices.length; index += 1) {
			const point = glyphVertices[index];
			if (index === 0) {
				ctx.moveTo(tile.x + point.x, tile.y + point.y);
			} else {
				ctx.lineTo(tile.x + point.x, tile.y + point.y);
			}
		}
		ctx.closePath();
		ctx.fillStyle = featureColor.fill;
		ctx.strokeStyle = featureColor.stroke;
		ctx.lineWidth = Math.max(0.5, hexSize * 0.05);
		ctx.fill();
		ctx.stroke();
	}

	function drawRiverOverlay(ctx, hexSize) {
		const overlay = buildRiverOverlayFromTiles(mapTiles);
		if (!overlay.paths.length) {
			return;
		}
		ctx.save();
		ctx.lineJoin = "round";
		ctx.lineCap = "butt";
		const trimDistance = Math.max(0.6, hexSize * 0.08);
		for (const layer of ["back", "mid", "top"]) {
			const config = riverOverlayLayerConfig(layer, hexSize);
			ctx.lineWidth = config.width;
			ctx.strokeStyle = config.color;
			strokeRiverPathsOnCanvas(ctx, overlay.paths, trimDistance);
		}
		ctx.restore();
	}

	function riverOverlayLayerConfig(layer, hexSize) {
		const grayscale = !!settings.grayscaleTerrain;
		const layers = {
			back: {
				width: Math.max(2, hexSize * 0.35),
				color: grayscale ? "hsl(0deg 0% 12% / 0.72)" : "hsl(207deg 90% 15% / 0.72)",
			},
			mid: {
				width: Math.max(1.15, hexSize * 0.25),
				color: grayscale ? "hsl(0deg 0% 85% / 0.98)" : "hsl(202deg 95% 50% / 0.98)",
			},
			top: {
				width: Math.max(0.75, hexSize * 0.175),
				color: "hsl(200deg 100% 90% / 0.95)",
			},
		};
		return layers[layer] || layers.mid;
	}

	function buildRiverOverlayFromTiles(tiles) {
		const segments = [];
		for (const tile of tiles || []) {
			if (!tile || !Array.isArray(tile.riverSegments) || !tile.riverSegments.length) {
				continue;
			}
			for (const segment of tile.riverSegments) {
				segments.push({
					x1: tile.x + segment.x1,
					y1: tile.y + segment.y1,
					x2: tile.x + segment.x2,
					y2: tile.y + segment.y2,
				});
			}
		}
		if (!segments.length) {
			return { paths: [], endpoints: [] };
		}
		return buildRiverPaths(segments);
	}

	function buildRiverPaths(segments) {
		const pointByKey = new Map();
		const adjacency = new Map();
		const edges = [];
		const nodeRef = { nextId: 0 };
		(segments || []).forEach((segment, index) => {
			const a = resolveRiverNodeKey(pointByKey, segment.x1, segment.y1, 2.2, nodeRef);
			const b = resolveRiverNodeKey(pointByKey, segment.x2, segment.y2, 2.2, nodeRef);
			if (!adjacency.has(a)) {
				adjacency.set(a, new Set());
			}
			if (!adjacency.has(b)) {
				adjacency.set(b, new Set());
			}
			adjacency.get(a).add(index);
			adjacency.get(b).add(index);
			edges.push({ a, b });
		});

		const visited = new Set();
		const paths = [];
		const endpoints = [];
		adjacency.forEach((linked, key) => {
			if (linked.size !== 1) {
				return;
			}
			const point = pointByKey.get(key);
			if (point) {
				endpoints.push(point);
			}
		});

		const walkPath = (startEdgeIndex, startKey) => {
			const first = pointByKey.get(startKey);
			if (!first) {
				return null;
			}
			const path = [first];
			const keys = [startKey];
			let currentEdgeIndex = startEdgeIndex;
			let currentKey = startKey;
			while (Number.isInteger(currentEdgeIndex) && !visited.has(currentEdgeIndex)) {
				visited.add(currentEdgeIndex);
				const edge = edges[currentEdgeIndex];
				if (!edge) {
					break;
				}
				const nextKey = edge.a === currentKey ? edge.b : edge.a;
				const nextPoint = pointByKey.get(nextKey);
				if (!nextPoint) {
					break;
				}
				path.push(nextPoint);
				keys.push(nextKey);
				const nextOptions = [...(adjacency.get(nextKey) || [])].filter((candidate) => !visited.has(candidate));
				if (!nextOptions.length) {
					break;
				}
				currentEdgeIndex = pickRiverContinuationEdge(currentKey, nextKey, nextOptions, edges, pointByKey);
				currentKey = nextKey;
			}
			const endKey = keys[keys.length - 1];
			return {
				points: path,
				startKey,
				endKey,
				startIsEndpoint: (adjacency.get(startKey) || new Set()).size === 1,
				endIsEndpoint: (adjacency.get(endKey) || new Set()).size === 1,
			};
		};

		adjacency.forEach((linked, key) => {
			if (linked.size !== 1) {
				return;
			}
			const edgeIndex = [...linked][0];
			if (visited.has(edgeIndex)) {
				return;
			}
			const path = walkPath(edgeIndex, key);
			if (path && path.points.length >= 2) {
				paths.push(path);
			}
		});

		for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex += 1) {
			if (visited.has(edgeIndex)) {
				continue;
			}
			const path = walkPath(edgeIndex, edges[edgeIndex].a);
			if (path && path.points.length >= 2) {
				paths.push(path);
			}
		}

		return { paths, endpoints };
	}

	function pickRiverContinuationEdge(previousKey, currentKey, candidateEdgeIndexes, edges, pointByKey) {
		if (!Array.isArray(candidateEdgeIndexes) || !candidateEdgeIndexes.length) {
			return null;
		}
		if (candidateEdgeIndexes.length === 1) {
			return candidateEdgeIndexes[0];
		}

		const previous = pointByKey.get(previousKey);
		const current = pointByKey.get(currentKey);
		if (!previous || !current) {
			return candidateEdgeIndexes[0];
		}

		const inX = current.x - previous.x;
		const inY = current.y - previous.y;
		const inLength = Math.hypot(inX, inY) || 1;

		let bestEdge = candidateEdgeIndexes[0];
		let bestScore = -Infinity;
		for (const edgeIndex of candidateEdgeIndexes) {
			const edge = edges[edgeIndex];
			if (!edge) {
				continue;
			}
			const nextKey = edge.a === currentKey ? edge.b : edge.a;
			const next = pointByKey.get(nextKey);
			if (!next) {
				continue;
			}
			const outX = next.x - current.x;
			const outY = next.y - current.y;
			const outLength = Math.hypot(outX, outY) || 1;
			const score = (inX * outX + inY * outY) / (inLength * outLength);
			if (score > bestScore) {
				bestScore = score;
				bestEdge = edgeIndex;
			}
		}

		return bestEdge;
	}

	function riverPointKey(x, y) {
		return `${x.toFixed(2)}:${y.toFixed(2)}`;
	}

	function resolveRiverNodeKey(pointByKey, x, y, tolerance, nodeRef) {
		let bestKey = "";
		let bestDistanceSq = Infinity;
		pointByKey.forEach((point, key) => {
			const distanceSq = riverDistanceSq(point, { x, y });
			if (distanceSq > tolerance * tolerance) {
				return;
			}
			if (distanceSq < bestDistanceSq) {
				bestDistanceSq = distanceSq;
				bestKey = key;
			}
		});
		if (bestKey) {
			const existing = pointByKey.get(bestKey);
			if (existing) {
				existing.x = (existing.x + x) / 2;
				existing.y = (existing.y + y) / 2;
			}
			return bestKey;
		}
		const key = `river-${nodeRef.nextId}:${riverPointKey(x, y)}`;
		nodeRef.nextId += 1;
		pointByKey.set(key, { x, y });
		return key;
	}

	function riverDistanceSq(a, b) {
		const dx = (a && Number(a.x)) || 0;
		const dy = (a && Number(a.y)) || 0;
		const tx = (b && Number(b.x)) || 0;
		const ty = (b && Number(b.y)) || 0;
		const x = dx - tx;
		const y = dy - ty;
		return x * x + y * y;
	}

	function trimRiverPathPoint(points, index, towardIndex, trimDistance) {
		if (!Array.isArray(points) || index < 0 || towardIndex < 0 || index >= points.length || towardIndex >= points.length) {
			return;
		}
		const point = points[index];
		const toward = points[towardIndex];
		if (!point || !toward) {
			return;
		}
		const dx = toward.x - point.x;
		const dy = toward.y - point.y;
		const distance = Math.hypot(dx, dy) || 0;
		if (distance <= 0) {
			return;
		}
		const amount = Math.min(trimDistance, distance * 0.45);
		point.x += (dx / distance) * amount;
		point.y += (dy / distance) * amount;
	}

	function riverPathPointsForStroke(pathEntry, trimDistance = 0) {
		const rawPoints = Array.isArray(pathEntry) ? pathEntry : pathEntry && Array.isArray(pathEntry.points) ? pathEntry.points : [];
		if (!rawPoints.length) {
			return [];
		}
		const shouldTrimStart = !!(pathEntry && pathEntry.startIsEndpoint);
		const shouldTrimEnd = !!(pathEntry && pathEntry.endIsEndpoint);
		if (!trimDistance || (!shouldTrimStart && !shouldTrimEnd)) {
			return rawPoints;
		}
		const points = rawPoints.map((point) => ({ x: point.x, y: point.y }));
		if (shouldTrimStart && points.length > 1) {
			trimRiverPathPoint(points, 0, 1, trimDistance);
		}
		if (shouldTrimEnd && points.length > 1) {
			trimRiverPathPoint(points, points.length - 1, points.length - 2, trimDistance);
		}
		return points;
	}

	function strokeRiverPathsOnCanvas(ctx, paths, trimDistance = 0) {
		if (!ctx || !Array.isArray(paths) || !paths.length) {
			return;
		}
		paths.forEach((pathEntry) => {
			const path = riverPathPointsForStroke(pathEntry, trimDistance);
			if (!Array.isArray(path) || path.length < 2) {
				return;
			}
			ctx.beginPath();
			ctx.moveTo(path[0].x, path[0].y);
			if (path.length === 2) {
				ctx.lineTo(path[1].x, path[1].y);
				ctx.stroke();
				return;
			}
			for (let index = 1; index < path.length - 1; index += 1) {
				const current = path[index];
				const next = path[index + 1];
				const midX = (current.x + next.x) / 2;
				const midY = (current.y + next.y) / 2;
				ctx.quadraticCurveTo(current.x, current.y, midX, midY);
			}
			const last = path[path.length - 1];
			ctx.lineTo(last.x, last.y);
			ctx.stroke();
		});
	}

	function drawNotePinGlyph(ctx, tile, hexSize) {
		ctx.save();
		const offsetX = 0;
		const offsetY = hexSize * 0.14;
		const scale = (hexSize * 0.8) / 640;
		ctx.translate(tile.x + offsetX, tile.y + offsetY);
		ctx.scale(scale, scale);
		ctx.translate(-320, -576);

		ctx.fillStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 78%)" : "#ffd25a";
		ctx.strokeStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 10% / 0.86)" : "hsl(0deg 0% 0% / 0.8)";
		ctx.lineWidth = 22;
		for (const pinPath of NOTE_PIN_PATHS) {
			const path = notePinPathByData(pinPath.d);
			ctx.globalAlpha = Number.isFinite(pinPath.opacity) ? pinPath.opacity : 1;
			ctx.fill(path);
			ctx.stroke(path);
		}
		ctx.globalAlpha = 1;
		ctx.restore();
	}

	function notePinPathByData(pathData) {
		if (notePinPathCache.has(pathData)) {
			return notePinPathCache.get(pathData);
		}
		const path = new Path2D(pathData);
		notePinPathCache.set(pathData, path);
		return path;
	}

	function drawElevationGlyph(ctx, tile, hexSize) {
		const elevation = Number(tile?.raw?.elevation ?? 0);
		if (elevation <= 0) {
			return;
		}

		const yBase = tile.y + hexSize * 0.1;
		if (elevation === 1) {
			ctx.beginPath();
			ctx.moveTo(tile.x - hexSize * 0.24, yBase + hexSize * 0.14);
			ctx.lineTo(tile.x - hexSize * 0.12, yBase - hexSize * 0.14);
			ctx.lineTo(tile.x + hexSize * 0.12, yBase - hexSize * 0.14);
			ctx.lineTo(tile.x + hexSize * 0.24, yBase + hexSize * 0.14);
			ctx.closePath();
			ctx.fillStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 86% / 0.48)" : "hsl(0deg 0% 100% / 0.32)";
			ctx.strokeStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 18% / 0.62)" : "hsl(198deg 33% 17% / 0.48)";
			ctx.lineWidth = Math.max(0.4, hexSize * 0.04);
			ctx.fill();
			ctx.stroke();
			return;
		}

		ctx.beginPath();
		ctx.moveTo(tile.x - hexSize * 0.32, yBase + hexSize * 0.18);
		ctx.lineTo(tile.x, yBase - hexSize * 0.3);
		ctx.lineTo(tile.x + hexSize * 0.32, yBase + hexSize * 0.18);
		ctx.closePath();
		ctx.fillStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 84% / 0.44)" : "hsl(0deg 0% 100% / 0.3)";
		ctx.strokeStyle = settings.grayscaleTerrain ? "hsl(0deg 0% 16% / 0.65)" : "hsl(198deg 33% 17% / 0.52)";
		ctx.lineWidth = Math.max(0.4, hexSize * 0.04);
		ctx.fill();
		ctx.stroke();
	}

	function featureGlyphColor(featureName) {
		const normalized = String(featureName || "").toUpperCase();
		if (!normalized) {
			return null;
		}
		if (settings.grayscaleTerrain) {
			if (normalized.includes("FOREST") || normalized.includes("JUNGLE")) {
				return {
					fill: "hsl(0deg 0% 26% / 0.55)",
					stroke: "hsl(0deg 0% 10% / 0.72)",
				};
			}
			if (normalized.includes("MARSH")) {
				return {
					fill: "hsl(0deg 0% 34% / 0.5)",
					stroke: "hsl(0deg 0% 12% / 0.68)",
				};
			}
			if (normalized.includes("FLOOD")) {
				return {
					fill: "hsl(0deg 0% 72% / 0.48)",
					stroke: "hsl(0deg 0% 25% / 0.66)",
				};
			}
			if (normalized.includes("ICE")) {
				return {
					fill: "hsl(0deg 0% 88% / 0.54)",
					stroke: "hsl(0deg 0% 45% / 0.7)",
				};
			}
			if (normalized.includes("OASIS")) {
				return {
					fill: "hsl(0deg 0% 68% / 0.48)",
					stroke: "hsl(0deg 0% 22% / 0.66)",
				};
			}
			return {
				fill: "hsl(0deg 0% 58% / 0.46)",
				stroke: "hsl(0deg 0% 18% / 0.62)",
			};
		}
		if (normalized.includes("FOREST") || normalized.includes("JUNGLE")) {
			return {
				fill: "hsl(130deg 43% 34% / 0.36)",
				stroke: "hsl(133deg 48% 20% / 0.56)",
			};
		}
		if (normalized.includes("MARSH")) {
			return {
				fill: "hsl(170deg 35% 34% / 0.34)",
				stroke: "hsl(178deg 36% 20% / 0.54)",
			};
		}
		if (normalized.includes("FLOOD")) {
			return {
				fill: "hsl(205deg 78% 68% / 0.32)",
				stroke: "hsl(208deg 61% 31% / 0.5)",
			};
		}
		if (normalized.includes("ICE")) {
			return {
				fill: "hsl(203deg 55% 87% / 0.4)",
				stroke: "hsl(203deg 42% 46% / 0.55)",
			};
		}
		if (normalized.includes("OASIS")) {
			return {
				fill: "hsl(165deg 61% 53% / 0.36)",
				stroke: "hsl(169deg 55% 28% / 0.52)",
			};
		}
		return {
			fill: "hsl(40deg 49% 56% / 0.28)",
			stroke: "hsl(30deg 45% 30% / 0.48)",
		};
	}

	function buildRiverSegments(riverData, hexSize) {
		if (!riverData) {
			return [];
		}
		const edges = [
			{ bit: 1, start: 1, end: 2 },
			{ bit: 2, start: 2, end: 3 },
			{ bit: 4, start: 3, end: 4 },
		];
		const vertices = buildHexVertices(hexSize);
		const inset = hexSize * 0.08;
		return edges
			.filter((edge) => riverData & edge.bit)
			.map((edge) => ({
				key: edge.bit,
				...insetSegment(vertices[edge.start], vertices[edge.end], inset),
			}));
	}

	function insetSegment(start, end, inset) {
		if (!inset) {
			return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
		}
		const midX = (start.x + end.x) / 2;
		const midY = (start.y + end.y) / 2;
		const length = Math.hypot(midX, midY) || 1;
		const offsetX = (-midX / length) * inset;
		const offsetY = (-midY / length) * inset;
		return {
			x1: start.x + offsetX,
			y1: start.y + offsetY,
			x2: end.x + offsetX,
			y2: end.y + offsetY,
		};
	}

	function grayscaleTerrainHex(tile, baseHex) {
		const terrain = String(tile?.terrain || "").toUpperCase();
		const feature = String(tile?.feature || "").toUpperCase();
		const elevation = Number(tile?.raw?.elevation ?? 0);
		const hasRiver = Boolean(tile?.raw?.riverData);

		let target = 56;

		if (terrain.includes("OCEAN")) {
			target = 24;
		} else if (terrain.includes("COAST")) {
			target = 36;
		} else if (terrain.includes("SNOW")) {
			target = 86;
		} else if (terrain.includes("TUNDRA")) {
			target = 66;
		} else if (terrain.includes("DESERT")) {
			target = 74;
		} else if (terrain.includes("PLAINS")) {
			target = 60;
		} else if (terrain.includes("GRASS")) {
			target = 52;
		}

		if (feature.includes("FOREST") || feature.includes("JUNGLE")) {
			target -= 10;
		}
		if (feature.includes("MARSH")) {
			target -= 7;
		}
		if (feature.includes("ICE")) {
			target += 7;
		}
		if (feature.includes("FLOOD") || feature.includes("OASIS")) {
			target += 4;
		}

		if (elevation === 1) {
			target += 6;
		} else if (elevation >= 2) {
			target -= 6;
		}

		if (hasRiver) {
			target += 2;
		}

		const color = sanitizeHexColor(baseHex, "#76848f").replace("#", "");
		const r = Number.parseInt(color.slice(0, 2), 16);
		const g = Number.parseInt(color.slice(2, 4), 16);
		const b = Number.parseInt(color.slice(4, 6), 16);
		const luma = Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 100);
		const value = clamp(Math.round(target * 0.72 + luma * 0.28), 16, 90);
		const channel = Math.round((value / 100) * 255);
		return `#${toHex(channel)}${toHex(channel)}${toHex(channel)}`;
	}

	function flattenedGrayscaleTerrainColor(terrainUpper) {
		const isWater = terrainUpper.includes("OCEAN") || terrainUpper.includes("COAST");
		return isWater ? "#4a4a4a" : "#9f9f9f";
	}

	function toHex(value) {
		return Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");
	}

	function clamp(value, min, max) {
		return Math.min(Math.max(value, min), max);
	}

	function parseNumberInput(value) {
		const raw = String(value ?? "").trim();
		if (!raw) {
			return null;
		}
		const parsed = Number(raw);
		return Number.isFinite(parsed) ? parsed : null;
	}

	function formatSyncErrorMessage(error, fallback = "Request failed.") {
		const raw = String(error?.message || "")
			.replace(/\s+/g, " ")
			.trim();
		if (!raw) {
			return fallback;
		}
		if (raw.length > 220) {
			return `${raw.slice(0, 217)}...`;
		}
		return raw;
	}

	function formatZoomPercentInput(value) {
		const parsed = Number(value);
		if (!Number.isFinite(parsed)) {
			return "";
		}
		const percent = parsed * 100;
		return percent
			.toFixed(2)
			.replace(/\.00$/, "")
			.replace(/(\.\d)0$/, "$1");
	}

	function normalizeLabelTypeInput(value) {
		return String(value || "")
			.trim()
			.toLowerCase() === "river"
			? "river"
			: "region";
	}

	function normalizeLabelPriorityInput(value) {
		const normalized = String(value || "")
			.trim()
			.toLowerCase();
		if (normalized === "major" || normalized === "minor") {
			return normalized;
		}
		return "standard";
	}

	function normalizeLabelVariantInput(value, type) {
		const normalized = String(value || "")
			.trim()
			.toLowerCase();
		if (normalized === "land" || normalized === "water") {
			return normalized;
		}
		return type === "river" ? "water" : "land";
	}

	function slugifyLabelName(value) {
		return String(value || "")
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "");
	}

	function labelSummary(label) {
		if (!label) {
			return "";
		}
		const type = normalizeLabelTypeInput(label.type);
		const priority = normalizeLabelPriorityInput(label.priority);
		return `${type} • ${priority}`;
	}

	function isPlainObject(value) {
		return value !== null && typeof value === "object" && !Array.isArray(value);
	}

	function sanitizeSettings(input) {
		const source = isPlainObject(input) ? input : {};
		return {
			showPins: Boolean(source.showPins),
			showLabels: Boolean(source.showLabels),
			showRiverLabels: Boolean(source.showRiverLabels),
			showRegionLabels: Boolean(source.showRegionLabels),
			hideDecorations: Boolean(source.hideDecorations),
			flattenLandWater: Boolean(source.flattenLandWater),
			grayscaleTerrain: Boolean(source.grayscaleTerrain),
		};
	}

	function worldTransform() {
		return `translate(${translateX}px, ${translateY}px) scale(${scale})`;
	}

	function tileLabel(tile) {
		return tile ? `${tile.col}, ${tile.sourceRow}` : "-";
	}

	function mapLabelPathId(labelId) {
		const mapId = String(currentMap?.id || "map").replace(/[^a-z0-9_-]/gi, "-");
		const suffix = String(labelId || "label").replace(/[^a-z0-9_-]/gi, "-");
		return `map-label-${mapId}-${suffix}`;
	}

	function elevationLabel(value) {
		if (value === 2) {
			return "Mountain";
		}
		if (value === 1) {
			return "Hill";
		}
		return "Flat";
	}

	function formatMapLabel(value, fallback = "None") {
		if (!value) {
			return fallback;
		}
		const raw = String(value)
			.trim()
			.replace(/^(TERRAIN|FEATURE_TERRAIN|FEATURE|RESOURCE|IMPROVEMENT|ROUTE)_/i, "");

		if (!raw) {
			return fallback;
		}

		return raw
			.split(/[_\s-]+/)
			.filter(Boolean)
			.map((token) => token.charAt(0).toUpperCase() + token.slice(1).toLowerCase())
			.join(" ");
	}

	function formatNaturalWonderLabel(value) {
		if (!value) {
			return "None";
		}
		return formatMapLabel(String(value).replace(/^FEATURE_/, ""));
	}
</script>

<ConfirmDialog bind:this={confirmation} />

<svelte:window onpopstate={restorePanel} onkeydown={mapKeys}
	onpointerdown={event => { if (layerMenu?.open && !layerMenu.contains(event.target)) layerMenu.open = false; }}
	onbeforeunload={event => { if (pinDirty) { event.preventDefault(); event.returnValue = true; } }} />

{#snippet icon(name)}
	<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d={icons[name]} /></svg>
{/snippet}

<section class="viewer-page tile-map themed-controls" aria-live="polite">
	<header class="page-header">
		<h1>Map Viewer</h1>
		<p>Browse community Civ5 maps with modded Civilization starting location pins.</p>
	</header>

	{#if loading}
		<PageState path="/map-viewer" loading={loadingMessage} embedded />
	{:else if error}
		<PageState path="/map-viewer" error retry={initializeMap} embedded />
		<details>
			<summary>Technical details</summary>
			<p class="status error">{error}</p>
			{#if debugInfo}<p class="status debug">{debugInfo}</p>{/if}
		</details>
	{:else if baseData && mapMetrics}
		{#if mapTransitioning}
			<p class="status status-loading status-transition" role="status" aria-live="polite">
				<span class="status-spinner" aria-hidden="true"></span>
				<span>{loadingMessage}</span>
			</p>
		{/if}
		<div class="map-shell" bind:this={viewer} class:fullscreen class:compact class:sheet-open={compact && !!sheet}>
			<MapBrowser bind:this={browser} maps={catalog} current={activeMapId} counts={mapPinCounts} panel={panelCollapsed ? "" : panelTab} choose={handleSelectMap} />
			<div class="viewer-header">
				<div class="map-meta">
					<div>
						<h2>{currentMap?.title}</h2>
						<p class="meta-line">{baseData.width} × {baseData.height} tiles · {mapPins.length} {mapPins.length === 1 ? "pin" : "pins"}</p>
					</div>
					<button class="change-map" onclick={() => browser.open(panelTab === "ynaemp" && showSql && !panelCollapsed)}>Change map {@render icon("chevron")}</button>
				</div>
				<div class="tile-map-controls" role="group" aria-label="Map controls">
					<div class="zoom-group">
						<button onclick={() => zoomBy(1/1.2)} disabled={!canZoomOut} aria-label="Zoom out">{@render icon("minus")}</button>
						<input aria-label="Zoom percentage" inputmode="numeric" use:digitInput={true} value={zoomPercent + "%"} title="Enter 100% to 600%. Hold Ctrl or ⌘ and scroll to zoom."
							onfocus={e => e.currentTarget.select()} onclick={e => e.currentTarget.select()} onchange={e => updateZoom(e.currentTarget)}
							onkeydown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
						<button onclick={() => zoomBy(1.2)} disabled={!canZoomIn} aria-label="Zoom in">{@render icon("plus")}</button>
						<button onclick={resetView}>Fit</button>
					</div>
					<details class="layers" bind:this={layerMenu}>
						<summary title="Layers" aria-label="Layers">{@render icon("settings")}<span>Layers</span></summary>
						<div>
							{#each Object.entries(layerTitles) as [key, label]}
								<label><input type="checkbox" checked={settings[key]} onchange={() => toggleSetting(key)}
									disabled={!settings.showLabels && ["showRiverLabels","showRegionLabels"].includes(key)} />{label}</label>
							{/each}
							<button onclick={() => { layerMenu.open = false; setPanelCollapsed(false); selectPanelTab("settings"); }}>Layers & Settings</button>
						</div>
					</details>
					<button class="tools-trigger" aria-controls="map-tools-panel" aria-expanded={!panelCollapsed && (!compact || sheet === "tools")}
						onclick={() => setPanelCollapsed(!panelCollapsed && sheet === "tools")}>{@render icon("tools")}<span>Map </span>Tools</button>
					<button onclick={toggleFullscreen} title={fullscreen ? "Exit fullscreen" : "Fullscreen"} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>{@render icon(fullscreen ? "exit" : "full")}</button>
				</div>
			</div>

		<div class="workspace" class:panel-collapsed={panelCollapsed} inert={mapTransitioning}>
			<div class="stage-wrap">
				<div class="map-stage">
				<span class="control-help" id="map-control-help">Arrow keys move the selection. Double click or hold Ctrl or Command and scroll to zoom.</span>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (The map is a keyboard controlled application.) -->
				<div
					class="viewport relative overflow-hidden"
					role="application" tabindex="0"
					aria-label="Interactive hex map viewport" aria-describedby="map-control-help"
					ondblclick={event => {
						const rect = viewportEl.getBoundingClientRect();
						zoomBy(1.6, {x:event.clientX - rect.left, y:event.clientY - rect.top});
					}}
					use:mountViewport
					onwheel={onViewportWheel}
					onpointerdown={onViewportPointerDown}
					onpointermove={onViewportPointerMove}
					onpointerup={onViewportPointerUp}
					onpointercancel={onViewportPointerUp}
					onmouseleave={onViewportLeave}
				>
					<div class="map-world" style={`width:${Math.ceil(mapMetrics.width)}px;height:${Math.ceil(mapMetrics.height)}px;transform:${worldTransform()}`}>
						<canvas class="map-layer" use:mountCanvas aria-label={`${currentMap?.title || "Map"} tile layer`}></canvas>

						<svg class="overlay-layer" viewBox={`0 0 ${Math.ceil(mapMetrics.width)} ${Math.ceil(mapMetrics.height)}`} preserveAspectRatio="none" aria-label="Map overlays">
							{#if hoveredOutlinePoints()}
								<polygon points={hoveredOutlinePoints()} class="outline-hover"></polygon>
							{/if}
							{#if selectedOutlinePoints()}
								<polygon points={selectedOutlinePoints()} class="outline-selected"></polygon>
							{/if}

							{#if settings.showLabels}
								<g class="label-layer" aria-hidden="true">
									<defs>
										{#each visibleMapLabels.rivers as label (label.id)}
											{#if label.pathD}
												<path id={mapLabelPathId(label.id)} d={label.pathD}></path>
											{/if}
										{/each}
									</defs>

									{#each visibleMapLabels.rivers as label (label.id)}
										{#if label.pathD}
											<text
												class={`map-label map-label-river map-label-${label.priority} map-label-variant-${label.variant}`}
												style={`font-size:${label.fontSize}px; letter-spacing:${label.letterSpacing}px;`}
											>
												<textPath href={`#${mapLabelPathId(label.id)}`} startOffset="50%" text-anchor="middle">{label.name}</textPath>
											</text>
										{:else}
											<text
												class={`map-label map-label-river map-label-${label.priority} map-label-variant-${label.variant}`}
												x={label.x}
												y={label.y}
												text-anchor="middle"
												dominant-baseline="middle"
												transform={label.rotation ? `rotate(${label.rotation} ${label.x} ${label.y})` : undefined}
												style={`font-size:${label.fontSize}px; letter-spacing:${label.letterSpacing}px;`}
											>
												{label.name}
											</text>
										{/if}
									{/each}

									{#each visibleMapLabels.regions as label (label.id)}
										<text
											class={`map-label map-label-region map-label-${label.priority} map-label-variant-${label.variant}`}
											x={label.x}
											y={label.y}
											text-anchor="middle"
											dominant-baseline="middle"
											transform={label.rotation ? `rotate(${label.rotation} ${label.x} ${label.y})` : undefined}
											style={`font-size:${label.fontSize}px; letter-spacing:${label.letterSpacing}px;`}
										>
											{label.name}
										</text>
									{/each}
								</g>
							{/if}

							{#if settings.showPins}
								{#each pinGroups as group (group.key)}
									{@const point = pinGroupPoint(group)}
									{@const isMulti = group.pins.length > 1}
									{#if point}
										<g
											class="pin pin-group"
											class:is-multi={isMulti}
											style={pinGroupStyle(group)}
											transform={`translate(${point.x} ${point.y})`}
											role="button"
											tabindex="0"
											aria-label={pinGroupLabel(group)}
											onclick={() => {
												const tile = findTileAt(point.x, point.y);
												if (tile) {
													selectTile(tile.key);
												}
											}}
											onkeydown={(event) => {
												if (event.key !== "Enter" && event.key !== " ") {
													return;
												}
												event.preventDefault();
												const tile = findTileAt(point.x, point.y);
												if (tile) {
													selectTile(tile.key);
												}
											}}
										>
											<circle r={isMulti ? 6 : 9} class="pin-core" />
											<circle r={isMulti ? 2.5 : 4} class="pin-center" />
											{#if isMulti}
												<circle r="10.5" class="pin-multi-ring" />
												{#each group.pins.slice(0, 8) as pin, index (pin.id)}
													{@const offset = pinSatelliteOffset(index, Math.min(group.pins.length, 8))}
													<circle class="pin-satellite" cx={offset.x} cy={offset.y} r="3.1" style={pinStyle(pin)} />
												{/each}
												<g class="pin-count" transform="translate(10 -10)">
													<circle r="6.5" class="pin-count-bg" />
													<text class="pin-count-text" text-anchor="middle" dominant-baseline="central">{group.pins.length}</text>
												</g>
											{/if}
										</g>
									{/if}
								{/each}
							{/if}
						</svg>
					</div>

					{#if tooltipLayout && hoveredTile}
						{#if tooltipLayout.bridge}
							<div
								class="tooltip-bridge"
								style={`left:${tooltipLayout.bridge.left}px;top:${tooltipLayout.bridge.top}px;width:${tooltipLayout.bridge.width}px;height:${tooltipLayout.bridge.height}px`}
							></div>
						{/if}
						<aside class="tile-tooltip" style={`left:${tooltipLayout.coords.left}px;top:${tooltipLayout.coords.top}px`}>
							<div class="tile-tooltip-title">Tile {hoveredTile.col}, {hoveredTile.sourceRow}</div>
							<div class="tile-tooltip-list">
								<div class="tile-info-row">
									<div class="tile-info-label">Terrain</div>
									<div class="tile-info-value">{formatMapLabel(hoveredTile.terrain, "Unknown")}</div>
								</div>
								<div class="tile-info-row">
									<div class="tile-info-label">Elevation</div>
									<div class="tile-info-value">{elevationLabel(hoveredTile.raw?.elevation ?? 0)}</div>
								</div>
								{#if hoveredTile.feature}
									<div class="tile-info-row">
										<div class="tile-info-label">Feature</div>
										<div class="tile-info-value">{formatMapLabel(hoveredTile.feature)}</div>
									</div>
								{/if}
								{#if hoveredTile.naturalWonder}
									<div class="tile-info-row">
										<div class="tile-info-label">Natural Wonder</div>
										<div class="tile-info-value">{formatNaturalWonderLabel(hoveredTile.naturalWonder)}</div>
									</div>
								{/if}
								<div class="tile-info-row">
									<div class="tile-info-label">Resource</div>
									<div class="tile-info-value">{formatMapLabel(hoveredTile.resource)}</div>
								</div>
								{#if hoveredTile.raw?.riverData}
									<div class="tile-info-row">
										<div class="tile-info-label">River</div>
										<div class="tile-info-value">Yes</div>
									</div>
								{/if}
								{#if settings.showPins && hoveredTilePins.length}
									<div class="tile-info-row">
										<div class="tile-info-label">Civilizations</div>
										<div class="tile-info-value">{hoveredTilePins.map((pin) => pin.civ).join(", ")}</div>
									</div>
								{/if}
								{#if notesByKey[hoveredTile.key]}
									<div class="tile-info-notes">
										<div class="tile-info-label">Notes</div>
										<div class="tile-info-notes-value overflow">{notesByKey[hoveredTile.key]}</div>
									</div>
								{/if}
							</div>
						</aside>
					{/if}
				</div>

				{#if zoomRatio >= 1.75 && currentInfo?.thumbnail}
					<button class="overview" aria-label="Pan overview map" title="Drag to pan"
						style:aspect-ratio={mapMetrics.width / mapMetrics.height} style:--map-ratio={mapMetrics.width / mapMetrics.height}
						onpointerdown={panOverview} onpointermove={panOverview}>
						<canvas bind:this={miniature} aria-hidden="true"></canvas>
						<span style:left={-translateX / scale / mapMetrics.width * 100 + "%"} style:top={-translateY / scale / mapMetrics.height * 100 + "%"}
							style:width={viewportWidth / scale / mapMetrics.width * 100 + "%"} style:height={viewportHeight / scale / mapMetrics.height * 100 + "%"}></span>
					</button>
				{/if}
				{#if moving}<span class="map-hint">{moveTile ? "Move to " + tileLabel(moveTile) + " · Save to confirm" : "Choose a destination tile"}</span>{/if}
				</div>
				<section class="tile-pin-inspector" class:visible-sheet={sheet === "details"} class:expanded={sheetExpanded} aria-live="polite" aria-label="Selected tile pin details">
					{#if compact || fullscreen}
						<div class="sheet-head">
							<button onclick={() => setPanelCollapsed(false)}>Map Tools</button>
							<button aria-label="Close tile details" onclick={() => sheet = ""}>{@render icon("close")}</button>
						</div>
					{/if}
					{#if selectedTile}
						<div class="tile-pin-inspector-head inline half flex-wrap">
							<h3>Tile {selectedTile.col}, {selectedTile.sourceRow}</h3>
							<span>{selectedTilePins.length} pin{selectedTilePins.length === 1 ? "" : "s"}</span>
						</div>

						{#if selectedTilePins.length}
							<div class="tile-pin-inspector-tabs inline half flex-wrap" role="tablist" aria-label="Pins on selected tile">
								{#each selectedTilePins as pin (pin.viewId || pin.id)}
									<button type="button" class:active={String(inspectedTilePin?.id || "") === String(pin.id || "")} onclick={() => selectInspectedPin(pin.id)}>
										{pinDisplayName(pin)}
									</button>
								{/each}
							</div>

							{#if inspectedTilePin}
								<div class="tile-pin-inspector-meta">
									<div><span class="tile-pin-inspector-label">Civilization</span><strong>{inspectedTilePin.civ || "Unknown"}</strong></div>
									<div><span class="tile-pin-inspector-label">Leader</span><strong>{inspectedTilePin.leader || "Unknown"}</strong></div>
									<div><span class="tile-pin-inspector-label">Game Define</span><strong>{inspectedTilePin.gameDefineName || DEFAULT_GAME_DEFINE_PREFIX}</strong></div>
									<div><span class="tile-pin-inspector-label">Capital</span><strong>{inspectedTilePin.capital || "Unknown"}</strong></div>
									<div><span class="tile-pin-inspector-label">Author</span><strong>{inspectedTilePin.author || "Unknown"}</strong></div>
									<div><span class="tile-pin-inspector-label">Source</span><strong>{inspectedTilePinSource === "shared" ? "Shared" : "Local"}</strong></div>
									<div><span class="tile-pin-inspector-label">Island</span><strong>{inspectedTilePin.isIsland ? "Yes" : "No"}</strong></div>
								</div>

								<div class="tile-pin-inspector-color-inline">
									<div class="tile-pin-color-line inline half flex-wrap">
										<span class="tile-pin-color-dot" style={`--color:${inspectedTilePinPrimaryDisplay.hex}`}></span>
										<span class="tile-pin-inspector-label">Primary</span>
										<strong>{inspectedTilePinPrimaryDisplay.hex}</strong>
										<span class="tile-pin-color-meta">RGB {inspectedTilePinPrimaryDisplay.rgb}</span>
										<span class="tile-pin-color-meta">HSL {inspectedTilePinPrimaryDisplay.hsl}</span>
									</div>
									<div class="tile-pin-color-line inline half flex-wrap">
										<span class="tile-pin-color-dot" style={`--color:${inspectedTilePinSecondaryDisplay.hex}`}></span>
										<span class="tile-pin-inspector-label">Secondary</span>
										<strong>{inspectedTilePinSecondaryDisplay.hex}</strong>
										<span class="tile-pin-color-meta">RGB {inspectedTilePinSecondaryDisplay.rgb}</span>
										<span class="tile-pin-color-meta">HSL {inspectedTilePinSecondaryDisplay.hsl}</span>
									</div>
								</div>
							{/if}
						{:else}
							<p class="panel-intro">No civilization pins on the selected tile.</p>
						{/if}
					{:else}
						<div class="tile-pin-inspector-head inline half flex-wrap">
							<h3>Pin Details</h3>
						</div>
						<p class="panel-intro">Select a tile on the map to inspect Civilization pin metadata.</p>
					{/if}
				</section>
			</div>

			<aside use:followSection={"panel"} id="map-tools-panel" class="side-panel" class:is-collapsed={panelCollapsed || (compact && sheet !== "tools")} class:expanded={sheetExpanded} aria-label="Map tools" aria-hidden={panelCollapsed || (compact && sheet !== "tools")}>
				{#if compact}
					<div class="sheet-head">
						<button onclick={() => sheetExpanded = !sheetExpanded} aria-expanded={sheetExpanded}>{sheetExpanded ? "Show map" : "Expand tools"}</button>
						{#if selectedTile}<button onclick={() => sheet = "details"}>Tile {tileLabel(selectedTile)}</button>{/if}
						<button aria-label="Close map tools" onclick={() => setPanelCollapsed(true)}>{@render icon("close")}</button>
					</div>
				{/if}
				<div class="tab-row" role="tablist" data-section={panelTab} tabindex="-1" aria-label="Map tool tabs" onkeydown={onPanelTabListKeydown}>
					{#each PANEL_TAB_ORDER as tab}
						<button id={"map-tools-tab-" + tab} type="button" role="tab" class:active={panelTab === tab}
							aria-selected={panelTab === tab} aria-controls={"map-tools-panel-" + tab}
							tabindex={panelTab === tab ? 0 : -1} onclick={() => selectPanelTab(tab)}>
							{@render icon(tab)}{toolTitles[tab]}
						</button>
					{/each}
				</div>

				{#if panelTab === "edit"}
					<div id="map-tools-panel-edit" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-edit">
						<div class="tool-line">
							<h3>Civilization Pins</h3>
							<button aria-label="Undo pin edit" title="Undo pin edit" disabled={!undoPins.length || (!canEdit && undoPins.at(-1)?.source === "shared")} onclick={() => replayPins(false)}><UndoRedoIcon /></button>
							<button aria-label="Redo pin edit" title="Redo pin edit" disabled={!redoPins.length || (!canEdit && redoPins.at(-1)?.source === "shared")} onclick={() => replayPins(true)}><UndoRedoIcon redo /></button>
						</div>
						{#if canEdit}
							<div class="pin-edit-buttons" role="group" aria-label="Pin edit target">
								{#each ["local", "shared"] as source}
									<button class:active={pinEditTarget === source} aria-pressed={pinEditTarget === source} onclick={() => setPinEditTarget(source)}>{source === "local" ? "Local" : "Shared"}</button>
								{/each}
							</div>
						{:else}
							<p class="panel-intro">Local pins stay in this browser. Sign in to edit shared pins.</p>
						{/if}
						{#if pinStatus}<p role="status" class="status-inline">{pinStatus}</p>{/if}
						{#if selectedTile}
							<div class="actions pinned">
								<button class="primary" onclick={addOrUpdatePin}
									disabled={!canEditPins || !editPinCivInput.trim() || !validDefine(editPinGameDefineInput.trim()) || (moving && !moveTile) || (!!editPinId && !matchedSelectedPin)}>
									{moving ? "Move pin" : upsertCivButtonLabel} · {pinEditTarget === "local" ? "Local" : "Shared"}
								</button>
								<button onclick={cancelPin} disabled={!pinDirty}>Cancel</button>
								<small>{tileLabel(moveTile || selectedTile)}</small>
							</div>
							{#if moving}<p class="panel-intro">{moveTile ? "Save to move the pin to " + tileLabel(moveTile) + "." : "Pick a new tile on the map."}</p>{/if}
							{#if selectedTilePins.length}
								<div class="actions tile-choices">
									{#each selectedTilePins as pin (pin.viewId)}
										{@const source = resolvePinSource(pin)}
										<button disabled={source === "shared" && !canEdit} class:active={editPinId === pin.id && source === pinEditTarget}
											onclick={() => loadPinIntoEditor(pin, source)}>
											<span class="tile-pin-swatch" style={pinStyle(pin)}></span>{pinDisplayName(pin)} · {source}
										</button>
									{/each}
								</div>
							{/if}
							<div class="actions">
								{#if matchedSelectedPin}
									<button onclick={startNewPinEntry}>New pin</button>
									<button onclick={copyPin}>Copy pin</button>
									<button onclick={() => { moveDestination = moving ? "" : "pick"; sheetExpanded = false; }}>{moving ? "Stop moving" : "Move"}</button>
								{/if}
								{#if canPastePin}<button onclick={pastePin}>Paste pin</button>{/if}
							</div>
							<h4>Civilization</h4>
							<label>Find in Civ Mod Pedia
								<input type="search" placeholder="Civilization, leader or author" bind:value={pediaQuery} onfocus={loadCivSuggestions} />
							</label>
							{#if pediaQuery.trim()}
								<div class="pedia-results">
									{#each pediaMatches as entry}
										<button onclick={() => usePediaCiv(entry)}>{entry.title} · {entry.leader}</button>
									{:else}<small>No matches. Enter the details below.</small>{/each}
								</div>
							{/if}
							<div class="pin-meta-row">
								<label class="pin-meta-field ui-tooltip-anchor">
									Civilization
									<input type="text" value={editPinCivInput} oninput={(event) => suggestName(event.currentTarget.value)} disabled={!canEditPins} />
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Leader
									<input type="text" value={editPinLeaderInput} oninput={(event) => (editPinLeaderInput = event.currentTarget.value)} disabled={!canEditPins} />
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Capital
									<input type="text" value={editPinCapitalInput} oninput={(event) => (editPinCapitalInput = event.currentTarget.value)} disabled={!canEditPins} />
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Author(s)
									<input type="text" value={editPinAuthorInput} oninput={(event) => (editPinAuthorInput = event.currentTarget.value)} disabled={!canEditPins} />
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Game Define Name
									<input
										type="text"
										value={editPinGameDefineInput}
										oninput={(event) => (editPinGameDefineInput = event.currentTarget.value)}
										placeholder="CIVILIZATION_..."
										spellcheck="false"
										disabled={!canEditPins}
									/>
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
							</div>
							{#if editPinCivInput}
								<p class="panel-intro">{validDefine(editPinGameDefineInput.trim()) ? "Check the game define against your mod before exporting." : "Enter a complete game define such as CIVILIZATION_TIBET."}</p>
							{/if}
							<div class="tool-line">
								<h4>Appearance</h4>
								<span class="pin-preview" style={pinStyle({primary: editPinPrimaryInput,secondary: editPinSecondaryInput})}></span>
								<strong>{editPinCivInput || "Pin preview"}</strong>
							</div>
							<div class="color-row">
								<label class="ui-tooltip-anchor">
									Primary
									<div class="color-picker-row">
										<div class="color-swatch-control">
											<input
												type="color"
												value={editPinPrimaryInput}
												oninput={(event) => updatePinColorFromPicker("primary", event.currentTarget.value)}
												disabled={!canEditPins}
												aria-label="Primary color"
											/>
											<span class="color-preview" style={`--preview:${primaryColorDisplay.hex}`} aria-hidden="true"></span>
										</div>
										<input
											type="text"
											class="color-hex-input"
											inputmode="text"
											spellcheck="false"
											placeholder="#243746"
											value={editPinPrimaryHexInput}
											oninput={(event) => updatePinColorFromHex("primary", event.currentTarget.value)}
											onblur={() => syncPinHexDraft("primary")}
											disabled={!canEditPins}
										/>
									</div>
									<span class="color-value">HEX {primaryColorDisplay.hex}</span>
									<span class="color-value">RGB {primaryColorDisplay.rgb}</span>
									<span class="color-value">HSL {primaryColorDisplay.hsl}</span>
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
								<label class="ui-tooltip-anchor">
									Secondary
									<div class="color-picker-row">
										<div class="color-swatch-control">
											<input
												type="color"
												value={editPinSecondaryInput}
												oninput={(event) => updatePinColorFromPicker("secondary", event.currentTarget.value)}
												disabled={!canEditPins}
												aria-label="Secondary color"
											/>
											<span class="color-preview" style={`--preview:${secondaryColorDisplay.hex}`} aria-hidden="true"></span>
										</div>
										<input
											type="text"
											class="color-hex-input"
											inputmode="text"
											spellcheck="false"
											placeholder="#F3D37F"
											value={editPinSecondaryHexInput}
											oninput={(event) => updatePinColorFromHex("secondary", event.currentTarget.value)}
											onblur={() => syncPinHexDraft("secondary")}
											disabled={!canEditPins}
										/>
									</div>
									<span class="color-value">HEX {secondaryColorDisplay.hex}</span>
									<span class="color-value">RGB {secondaryColorDisplay.rgb}</span>
									<span class="color-value">HSL {secondaryColorDisplay.hsl}</span>
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
							</div>
							<h4>Starting conditions</h4>
							<div class="pin-meta-row">
								<label class="pin-meta-field pin-meta-check ui-tooltip-anchor">
									Island Start
									<span class="pin-meta-toggle">
										<input type="checkbox" checked={editPinIsIsland} onchange={(event) => (editPinIsIsland = event.currentTarget.checked)} disabled={!canEditPins} />
										<span class="pin-meta-hint">Grant Optics + Boats in Lua</span>
									</span>
									{#if !canEditPins}
										<span class="ui-tooltip">Sign in or switch to Local edit target to edit pins.</span>
									{/if}
								</label>
							</div>
							{#if matchedSelectedPin}
								<div class="delete-row"><button class="danger-text-button" onclick={removePin}>Remove civilization</button></div>
							{/if}
						{:else}
							<p>Select a tile on the map to edit pin data.</p>
						{/if}
					</div>
				{/if}

				{#if panelTab === "labels"}
					<div id="map-tools-panel-labels" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-labels">
						<h3>Map Labels</h3>
						<!-- <p class="panel-intro">Create labels anchored to the selected tile. Non-major labels use minZoom to control zoom reveal levels.</p> -->
						{#if canEdit}
							<p class="auth-active">{authUser?.email ? `Editing as ${authUser.email}` : "Editing enabled"}</p>
						{/if}
						{#if selectedTile}
							{#if !canEdit}
								<p class="auth-hint">{editorHint}</p>
							{/if}
							<p class="tile-id">Anchor: {tileLabel(selectedTile)}</p>
							<p class="pin-editor-state" data-mode={labelEditorMode}>{labelEditorStatus}</p>

							<div class="pin-meta-row">
								<label class="pin-meta-field ui-tooltip-anchor">
									Label Name
									<input
										type="text"
										placeholder="e.g. Congo Basin"
										value={editLabelNameInput}
										oninput={(event) => (editLabelNameInput = event.currentTarget.value)}
										disabled={!canEdit}
									/>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Type
									<select
										value={editLabelTypeInput}
										onchange={(event) => {
											editLabelTypeInput = normalizeLabelTypeInput(event.currentTarget.value);
											editLabelVariantInput = normalizeLabelVariantInput("", editLabelTypeInput);
										}}
										disabled={!canEdit}
									>
										<option value="region">Region</option>
										<option value="river">River</option>
									</select>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Priority
									<select value={editLabelPriorityInput} onchange={(event) => (editLabelPriorityInput = normalizeLabelPriorityInput(event.currentTarget.value))} disabled={!canEdit}>
										<option value="major">Major</option>
										<option value="standard">Standard</option>
										<option value="minor">Minor</option>
									</select>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Region Variant
									<select
										value={editLabelVariantInput}
										onchange={(event) => (editLabelVariantInput = normalizeLabelVariantInput(event.currentTarget.value, editLabelTypeInput))}
										disabled={!canEdit}
									>
										<option value="land">Land</option>
										<option value="water">Water</option>
									</select>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
							</div>

							<div class="pin-meta-row">
								<label class="pin-meta-field ui-tooltip-anchor">
									Size
									<input
										type="text" data-number inputmode="decimal" use:numericInput
										step="0.05"
										min="0.6"
										max="2.4"
										value={editLabelSizeInput}
										oninput={(event) => (editLabelSizeInput = event.currentTarget.value)}
										disabled={!canEdit}
									/>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Rotation
									<input
										type="text" data-number inputmode="numeric" use:numericInput
										step="1"
										min="-180"
										max="180"
										value={editLabelRotationInput}
										oninput={(event) => (editLabelRotationInput = event.currentTarget.value)}
										disabled={!canEdit}
									/>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Min Zoom (%)
									<input
										type="text" data-number inputmode="numeric" use:numericInput
										step="1"
										min="0"
										max="1000"
										placeholder="auto"
										value={editLabelMinZoomInput}
										oninput={(event) => (editLabelMinZoomInput = event.currentTarget.value)}
										disabled={!canEdit}
									/>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
								<label class="pin-meta-field ui-tooltip-anchor">
									Max Zoom (%)
									<input
										type="text" data-number inputmode="numeric" use:numericInput
										step="1"
										min="0"
										max="1000"
										placeholder="none"
										value={editLabelMaxZoomInput}
										oninput={(event) => (editLabelMaxZoomInput = event.currentTarget.value)}
										disabled={!canEdit}
									/>
									{#if !canEdit}
										<span class="ui-tooltip">Sign in to edit labels.</span>
									{/if}
								</label>
							</div>

							<div class="button-row pin-action-row inline half flex-wrap">
								<span class="ui-tooltip-wrap relative">
									<button type="button" onclick={addOrUpdateLabel} disabled={!canEdit || labelEditorMode === "idle"}>{upsertLabelButtonLabel}</button>
								</span>
								<span class="ui-tooltip-wrap relative">
									<button
										type="button"
										class="danger-icon-button"
										onclick={removeLabel}
										disabled={!canEdit || !matchedSelectedCustomLabel}
										aria-label="Remove label"
										title="Remove label"
									>
										<svg
											xmlns="http://www.w3.org/2000/svg"
											width="18"
											height="18"
											viewBox="0 0 24 24"
											fill="none"
											stroke="currentColor"
											stroke-width="2"
											stroke-linecap="round"
											stroke-linejoin="round"
											aria-hidden="true"
										>
											<path d="M10 11v6" />
											<path d="M14 11v6" />
											<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
											<path d="M3 6h18" />
											<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
										</svg>
									</button>
								</span>
							</div>

							{#if labelStatus}
								<p class="status-inline">{labelStatus}</p>
							{/if}

							{#if selectedTileCustomLabels.length}
								<div class="tile-pin-list">
									<p class="tile-pin-list-title">Custom labels on tile ({selectedTileCustomLabels.length})</p>
									{#each selectedTileCustomLabels as label (label.id)}
										<div class="tile-pin-item">
											<span class="ui-tooltip-wrap relative">
												<button type="button" class="tile-pin-load" onclick={() => loadLabelIntoEditor(label)} disabled={!canEdit}>
													<span>{label.name}</span>
													<span class="tile-label-meta">{labelSummary(label)}</span>
												</button>
												{#if !canEdit}
													<span class="ui-tooltip">Sign in to edit labels.</span>
												{/if}
											</span>
											<span class="ui-tooltip-wrap relative">
												<button
													type="button"
													class="tile-pin-remove danger-icon-button"
													onclick={() => removeLabelById(label.id)}
													disabled={!canEdit}
													aria-label={`Remove ${label.name}`}
													title={`Remove ${label.name}`}
												>
													<svg
														xmlns="http://www.w3.org/2000/svg"
														width="15"
														height="15"
														viewBox="0 0 24 24"
														fill="none"
														stroke="currentColor"
														stroke-width="2"
														stroke-linecap="round"
														stroke-linejoin="round"
														aria-hidden="true"
													>
														<path d="M10 11v6" />
														<path d="M14 11v6" />
														<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
														<path d="M3 6h18" />
														<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
													</svg>
												</button>
											</span>
										</div>
									{/each}
								</div>
							{/if}
						{:else}
							<p>Select a tile on the map to anchor a label.</p>
						{/if}
					</div>
				{/if}

				{#if panelTab === "notes"}
					<div id="map-tools-panel-notes" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-notes">
						<h3>Tile Notes</h3>
						{#if selectedTile}
							{#if !canEdit}
								<p class="auth-hint">{editorHint}</p>
							{/if}
							<p class="tile-id">Tile: {tileLabel(selectedTile)}</p>
							<div class="ui-tooltip-wrap ui-tooltip-block">
								<textarea rows="7" placeholder="Write map notes for this tile..." value={notesDraft} oninput={(event) => (notesDraft = event.currentTarget.value)} disabled={!canEdit}
								></textarea>
								{#if !canEdit}
									<span class="ui-tooltip">Sign in to edit notes.</span>
								{/if}
							</div>
							<div class="button-row inline half flex-wrap">
								<span class="ui-tooltip-wrap relative">
									<button type="button" onclick={saveNotes} disabled={!canEdit}>Save Notes</button>
								</span>
								<span class="ui-tooltip-wrap relative">
									<button
										type="button"
										disabled={!canEdit}
										onclick={() => {
											notesDraft = "";
											saveNotes();
										}}
									>
										Clear
									</button>
								</span>
							</div>
							{#if notesStatus}
								<p class="status-inline">{notesStatus}</p>
							{/if}
						{:else}
							<p>Select a tile first, then add notes here.</p>
						{/if}
					</div>
				{/if}

				{#if panelTab === "export"}
					<div id="map-tools-panel-export" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-export">
						<h3>TSL Export</h3>
						<div class="actions pinned">
							<button class="primary" onclick={downloadExportSql} disabled={!exportPinCount}>Download SQL</button>
							<button onclick={downloadExportZip} disabled={!exportPinCount}>Download ZIP</button>
						</div>
						<div class="progress-block">
							<strong>{exportStatus}</strong>
							<span>{exportPinCount} {exportPinCount === 1 ? "pin" : "pins"} · {baseData.width} × {baseData.height} tiles · {exportWarnings.length} flagged</span>
						</div>
						<label>Export pins
							<select bind:value={exportPinScope}>
								<option value="all">Local and shared</option>
								<option value="local">Local only</option>
								<option value="shared">Shared only</option>
							</select>
						</label>
						<label>Sort order
							<select bind:value={exportSortMode}>
								<option value="civ">Civilization (A to Z)</option>
								<option value="coords">Coordinates (X, Y)</option>
								<option value="none">Original order</option>
							</select>
						</label>
						{#each exportWarnings as issue}
							<button class="flagged" onclick={() => locateWarning(issue)}>
								<strong>{issue.message}</strong><br />{pinDisplayName(issue.pin)} · {issue.pin.col}, {issue.pin.row} · Locate
							</button>
						{/each}
						<p class="panel-intro">The ZIP contains TSLs.sql, TSLs.lua and TSLs.modinfo for a true starting locations mod.</p>
						{#if exportPinCount}
							<div class="actions" role="group" aria-label="Preview files">
								{#each ["SQL", "Lua", ".modinfo"] as tab}
									<button class:active={previewTab === tab} aria-pressed={previewTab === tab} onclick={() => previewTab = tab}>{tab}</button>
								{/each}
							</div>
							{#key previewTab}
								<MapCode label={"TSLs" + (previewTab === ".modinfo" ? previewTab : "." + previewTab.toLowerCase())}
									language={previewTab} text={previewTab === "SQL" ? exportSqlText : previewTab === "Lua" ? exportLuaText : exportModInfoText} />
							{/key}
						{:else}
							<button onclick={() => selectPanelTab("edit")}>Open Civilization Pins</button>
						{/if}
					</div>
				{/if}

				{#if panelTab === "ynaemp"}
					<div id="map-tools-panel-ynaemp" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-ynaemp">
						<div role="group" class="tsl-modes" aria-label="Starting locations">
							<button class:active={!showSql} aria-pressed={!showSql} onclick={() => setTslMode(false)}>Quick TSL</button>
							<button class:active={showSql} aria-pressed={showSql} onclick={() => setTslMode(true)}>YnAEMP SQL</button>
						</div>
						{#if !showSql}
							<div class="quick-tsl">
								<button class="quick-map" aria-label="Choose map for coordinates" onclick={() => browser.open()}>
									<strong>{currentMap.title}</strong>{@render icon("chevron")}
								</button>
								{#if selectedTile}
									<div class="coordinate-pair" aria-live="polite">
										<span>X <strong>{selectedTile.col}</strong></span>
										<span>Y <strong>{selectedTile.sourceRow}</strong></span>
									</div>
									<div class="tsl-modes">
										<button class="primary" onclick={() => copyCoordinates(tileLabel(selectedTile), "Coordinates copied")}>Copy X, Y</button>
										<button disabled={alreadyKept} onclick={keepTile}>{alreadyKept ? "In list" : keptTile ? "Update list" : "Add to list"}</button>
									</div>
								{:else}
									<p class="panel-intro">Select a tile to copy its coordinates or add them to a list for several maps.</p>
								{/if}
							</div>
							{#if copyNotice}<small class="copy-feedback" role="status">{copyNotice}</small>{/if}
							{#if manualCopy}
								<label>Copy these coordinates
									<textarea readonly rows={Math.min(6, manualCopy.split("\n").length)} value={manualCopy} onfocus={event => event.currentTarget.select()}></textarea>
								</label>
							{/if}
							{#if quickRows.length}
								<div class="tool-line">
									<h4>My coordinates</h4>
									<button onclick={() => copyCoordinates(listText, "Map names and coordinates copied")}>Copy list</button>
								</div>
								{#each quickRows as point (point.id)}
									<div class="saved-start quick-point">
										<button onclick={() => navigateTile(point.id, point.x, point.y)} title={"Show tile on " + point.title}>
											<span>{point.label}</span><strong>{point.x}, {point.y}</strong>
										</button>
										<button aria-label={"Remove " + point.title + " coordinates"} onclick={() => updateQuickTiles(quickTiles.filter(row => row.id !== point.id))}>{@render icon("close")}</button>
									</div>
								{/each}
								<small class="panel-intro">One start per map, kept in this tab. Select a row to revisit its tile.</small>
							{/if}
						{:else}
							<div class="tool-line"><small>{ynaempSavedRows.length} saved in this tab</small><button onclick={() => browser.open(true)}>Supported maps</button></div>
							<label>CivilizationType
								<input value={ynaempCivilizationTypeInput} list="ynaemp-civs" placeholder="CIVILIZATION_TIBET" autocomplete="off" spellcheck="false"
									oninput={event => { ynaempCivilizationTypeInput = event.currentTarget.value; ynaempStatus = ""; setAlternates(null); }} />
								<datalist id="ynaemp-civs">
									{#each civOptions as id}<option value={id}></option>{/each}
								</datalist>
							</label>
							{#if localPins.length || sharedPins.length}
								<label>Use an existing pin
									<select value="" onchange={async event => {
										const pin = [...localPins,...sharedPins][Number(event.currentTarget.value)];
										event.currentTarget.value = "";
										if (pin && await focusTile(pin.col, pin.row)) {
											ynaempCivilizationTypeInput = validDefine(pin.gameDefineName) ? pin.gameDefineName : civDefine(pin.civ);
											setAlternates(null);
										}
									}}>
										<option value="" disabled>Choose civilization</option>
										{#each [...localPins,...sharedPins] as pin,i}<option value={i}>{pinDisplayName(pin)} · {pin.col}, {pin.row}</option>{/each}
									</select>
								</label>
							{/if}
							{#if !currentMapSupportsYnaemp}
								<p class="auth-hint">{currentMap.title} is outside the YnAEMP set. Choose a supported map to place a start.</p>
							{:else}
								<h4>{currentMap.title} · {selectedTile ? tileLabel(selectedTile) : "Select a tile"}</h4>
								{#if ynaempCurrentSavedRow}
									<button onclick={() => loadYnaempSavedRow(ynaempCurrentSavedRow)}>Go to saved start ({ynaempCurrentSavedRow.x}, {ynaempCurrentSavedRow.y})</button>
								{/if}
								{#if selectedTile}
									<details bind:open={showAlternate}>
										<summary>Alternate start (optional)</summary>
										<div class="alternates">
											<label>Alt X<input inputmode="numeric" use:digitInput bind:value={ynaempAltXInput} /></label>
											<label>Alt Y<input inputmode="numeric" use:digitInput bind:value={ynaempAltYInput} /></label>
											<label>Alternate capital<input bind:value={ynaempAltCapitalNameInput} /></label>
										</div>
									</details>
								{/if}
								{#if ynaempError && (selectedTile || ynaempCivilizationType)}<p class="auth-hint">{ynaempError}</p>{/if}
								<button class="primary" onclick={upsertYnaempCurrentRow} disabled={!ynaempCurrentRow}>{ynaempCurrentSavedRow ? "Update saved start" : "Save current tile"}</button>
							{/if}
							{#if ynaempStatus}<p class="status-inline" role="status">{ynaempStatus}</p>{/if}
							{#if ynaempCurrentSqlText}
								<MapCode label="Current map" text={ynaempCurrentSqlText} />
							{/if}
							{#if ynaempSavedRowsSorted.length}
								<MapCode label="Session SQL" text={ynaempSavedSqlText} />
								<h4>Saved starts</h4>
								{#each ynaempSavedRowsSorted as row (row.civilizationType + "/" + row.mapPrefix)}
									<div class="saved-start">
										<button onclick={() => loadYnaempSavedRow(row)}><strong>{row.civilizationType}</strong><br />{row.mapPrefix} · {row.x}, {row.y}</button>
										<button aria-label={"Remove " + row.civilizationType + " on " + row.mapPrefix} onclick={() => removeYnaempSavedRow(row)}>{@render icon("close")}</button>
									</div>
								{/each}
								<div class="delete-row"><button class="danger-text-button" onclick={clearYnaempSavedRows}>Clear session</button></div>
							{/if}
						{/if}
					</div>
				{/if}

				{#if panelTab === "settings"}
					<div id="map-tools-panel-settings" class="panel-body" role="tabpanel" aria-labelledby="map-tools-tab-settings">
						<h3>Layers & Settings</h3>
						<p class="panel-intro">Adjust map visibility and rendering options for quick focus while reviewing tiles.</p>
						<div class="settings-group stack half">
							<label class="check-row">
								<input type="checkbox" checked={settings.showPins} onchange={() => toggleSetting("showPins")} />
								<span class="check-row-copy">
									<span class="check-row-title">Show Civilization Pins</span>
									<span class="check-row-hint">Display pin markers and civ names on the map.</span>
								</span>
							</label>
							<div class="pin-mode-group">
								<p class="pin-mode-title">Pin Visibility</p>
								<div class="pin-mode-buttons" role="group" aria-label="Pin visibility">
									<button type="button" class:active={pinViewMode === "all"} onclick={() => setPinViewMode("all")}>Shared Pins</button>
									<button type="button" class:active={pinViewMode === "local"} onclick={() => setPinViewMode("local")}>Local Only</button>
									<button type="button" class:active={pinViewMode === "combined"} style="grid-column: span 2" onclick={() => setPinViewMode("combined")}>Local + Shared</button>
								</div>
								<p class="pin-mode-hint">Local pins are saved to this browser. Shared pins come from the map data/cloud.</p>
							</div>
							<label class="check-row">
								<input type="checkbox" checked={settings.showLabels} onchange={() => toggleSetting("showLabels")} />
								<span class="check-row-copy">
									<span class="check-row-title">Show Map Labels</span>
									<span class="check-row-hint">Display named rivers and geographic regions.</span>
								</span>
							</label>
							<label class="check-row ui-tooltip-anchor">
								<input type="checkbox" checked={settings.showRiverLabels} onchange={() => toggleSetting("showRiverLabels")} disabled={!settings.showLabels} />
								<span class="check-row-copy">
									<span class="check-row-title">River Labels</span>
									<span class="check-row-hint">Follow major river paths with text labels.</span>
								</span>
								{#if !settings.showLabels}
									<span class="ui-tooltip">Enable labels to toggle river labels.</span>
								{/if}
							</label>
							<label class="check-row ui-tooltip-anchor">
								<input type="checkbox" checked={settings.showRegionLabels} onchange={() => toggleSetting("showRegionLabels")} disabled={!settings.showLabels} />
								<span class="check-row-copy">
									<span class="check-row-title">Region Labels</span>
									<span class="check-row-hint">Show area names like deserts and mountain ranges.</span>
								</span>
								{#if !settings.showLabels}
									<span class="ui-tooltip">Enable labels to toggle region labels.</span>
								{/if}
							</label>
							<label class="check-row">
								<input type="checkbox" checked={settings.hideDecorations} onchange={() => toggleSetting("hideDecorations")} />
								<span class="check-row-copy">
									<span class="check-row-title">Hide Decorations</span>
									<span class="check-row-hint">Remove terrain glyphs and note indicators.</span>
								</span>
							</label>
							<label class="check-row">
								<input type="checkbox" checked={settings.flattenLandWater} onchange={() => toggleSetting("flattenLandWater")} />
								<span class="check-row-copy">
									<span class="check-row-title">Flatten Land/Water Colors</span>
									<span class="check-row-hint">Use simplified land and water color hexes.</span>
								</span>
							</label>
							<label class="check-row">
								<input type="checkbox" checked={settings.grayscaleTerrain} onchange={() => toggleSetting("grayscaleTerrain")} />
								<span class="check-row-copy">
									<span class="check-row-title">Grayscale Terrain</span>
									<span class="check-row-hint">Reduce terrain colors to grayscale tones.</span>
								</span>
							</label>
						</div>
						<div class="pin-reset-row">
							<span class="ui-tooltip-wrap relative">
								<button
									type="button"
									class="danger-text-button"
									onclick={resetLocalPins}
									disabled={!localPins.length}
								>
									Reset Local Pins
								</button>
								{#if !localPins.length}
									<span class="ui-tooltip">No local pins to reset.</span>
								{/if}
							</span>
							<p class="pin-reset-hint">Clears locally saved pins for this map only.</p>
						</div>
						<!-- <div class="button-row inline half flex-wrap">
							<button type="button" onclick={resetSettings}>Reset Settings</button>
						</div> -->
					</div>
				{/if}
			</aside>
		</div>
		</div>
	{/if}

	<HelpfulLinksPanel ariaLabel="Related map tools" links={mapLinks(selectedTile)} tone="support" />
</section>

<style>
	.viewer-page {
		display: grid;
		gap: 1.25rem;
	}

	.tile-map .tile-map-controls,
	.tile-map .tile-pin-inspector,
	.tile-map .side-panel {
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 72%, var(--panel-border));
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-support-highlight) 11%, transparent) 0%, transparent 30%),
			color-mix(in oklch, var(--surface-support-panel) 74%, var(--panel-bg) 26%);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--surface-support-highlight) 10%, transparent),
			0 8px 12px color-mix(in oklch, var(--shadow-soft) 64%, transparent);
	}

	.tile-map {
		--control-accent: var(--surface-support-highlight);
		& .viewport {
			background: oklch(0.25 0.005 200);
			box-shadow: 0 18px 32px hsl(35deg 22% 4% / 0.38);
		}

		& .tile-map-controls {
			background:
				radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-support-highlight) 12%, transparent) 0%, transparent 30%),
				color-mix(in oklch, var(--surface-support-panel) 78%, var(--panel-bg) 22%);
			border-color: color-mix(in oklch, var(--surface-support-border) 74%, var(--panel-border));
		}

		& .tile-tooltip {
			background: oklch(0.2 0.008 74 / 0.95);
			box-shadow: 0 14px 30px hsl(30deg 22% 5% / 0.45);
			border-color: oklch(0.45 0.012 74 / 0.52);
		}

		& .map-label-river {
			fill: oklch(0.9 0.03 222);
			stroke: oklch(0.19 0.01 72 / 0.92);
		}

		& .map-label-region {
			fill: oklch(0.84 0.03 82 / 0.9);
			stroke: oklch(0.17 0.007 72 / 0.9);
		}

		& .map-label-region.map-label-variant-water {
			fill: oklch(0.86 0.06 236 / 0.92);
			stroke: oklch(0.19 0.01 72 / 0.92);
		}

		& .tile-pin-list {
			background: oklch(0.24 0.01 74 / 0.78);
		}

		& .check-row {
			background: oklch(0.26 0.01 74 / 0.75);
			border-color: oklch(0.43 0.012 74 / 0.46);

			&:hover {
				background: oklch(0.29 0.014 74 / 0.82);
				border-color: oklch(0.57 0.045 78 / 0.52);
			}
		}
	}

	.tile-pin-inspector-head span {
		color: var(--muted-ink);
		font-size: 0.8rem;
	}

	.status-transition {
		margin-block-end: 0.85rem;
	}

	.tile-pin-inspector-meta > div {
		display: flex;
		flex-direction: column;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem;
		padding-block: 0.1rem;
	}

	.danger-icon-button svg {
		inline-size: 1rem;
		block-size: 1rem;
		display: block;
		fill: none;
		stroke: currentColor;
		pointer-events: none;
	}

	.workspace {
		min-height: 520px;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 22rem;
		gap: 1rem;
	}

	.workspace.panel-collapsed {
		grid-template-columns: minmax(0, 1fr);
	}

	.stage-wrap {
		min-inline-size: 0;
		display: grid;
		align-content: start;
		gap: 0.75rem;
	}

	.viewport {
		position: relative;
		min-block-size: 40rem;
		background: oklch(0.3 0.005 300);
		box-shadow: 0 10px 20px hsl(203deg 44% 14% / 0.2);
		border: 1px solid var(--panel-border);
		border-radius: 1rem;
		outline: none;
		overflow: hidden;
		touch-action: none;
	}

	.viewport:focus-visible {
		box-shadow:
			0 0 0 2px oklch(0.84 0.15 80 / 0.92),
			0 10px 20px hsl(203deg 44% 14% / 0.24);
	}

	.map-world {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		will-change: transform;
		transform-origin: 0 0;
	}

	.map-layer,
	.overlay-layer {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.overlay-layer {
		pointer-events: none;
	}

	.outline-hover {
		fill: hsl(199deg 100% 88% / 0.14);
		stroke: hsl(199deg 100% 88% / 0.75);
		stroke-width: 0.9;
	}

	.outline-selected {
		fill: color-mix(in oklch, var(--accent) 26%, transparent);
		stroke: color-mix(in oklch, var(--accent) 78%, white);
		stroke-width: 1.1;
	}

	.label-layer {
		pointer-events: none;
	}

	.pin {
		cursor: pointer;
		pointer-events: auto;
	}

	.pin-group {
		transform-box: fill-box;
	}

	.pin-group.is-multi .pin-center {
		fill: hsl(0deg 0% 100% / 0.95);
	}

	.pin-group.is-multi .pin-core {
		stroke-width: 2.4;
	}

	.pin-core {
		fill: var(--primary, hsl(204deg 33% 21%));
		stroke: var(--secondary, hsl(42deg 82% 72%));
		stroke-width: 3;
	}

	.pin-center {
		fill: var(--secondary, hsl(42deg 82% 72%));
	}

	.pin-multi-ring {
		fill: none;
		stroke: hsl(197deg 46% 17% / 0.5);
		stroke-dasharray: 2 2;
		stroke-width: 1.2;
	}

	.pin-satellite {
		fill: var(--primary, hsl(204deg 33% 21%));
		stroke: var(--secondary, hsl(42deg 82% 72%));
		stroke-width: 1.2;
	}

	.pin-count-bg {
		fill: oklch(0.98 0.007 95 / 0.98);
		stroke: hsl(197deg 46% 17% / 0.5);
		stroke-width: 1;
	}

	.pin-count-text {
		fill: hsl(197deg 46% 17%);
		stroke: hsl(0deg 0% 100% / 0.45);
		stroke-width: 0.55;
		font-variant-numeric: tabular-nums;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 7.5px;
		font-weight: 700;
		paint-order: stroke fill;
		pointer-events: none;
		text-rendering: geometricPrecision;
	}

	.tooltip-bridge {
		position: absolute;
		pointer-events: none;
	}

	.tile-tooltip {
		position: absolute;
		z-index: 5;
		min-inline-size: 12rem;
		max-inline-size: min(18rem, calc(100% - 24px));
		background: color-mix(in oklch, var(--panel-bg) 94%, black 6%);
		backdrop-filter: blur(6px);
		box-shadow: 0 14px 30px hsl(28deg 24% 8% / 0.38);
		border: 1px solid color-mix(in oklch, var(--panel-border) 72%, white 10%);
		border-radius: 0.75rem;
		padding-block: 0.7rem;
		padding-inline: 0.85rem;
		pointer-events: none;
	}

	.tile-tooltip-title {
		color: color-mix(in oklch, var(--ink) 76%, white 24%);
		text-transform: uppercase;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		margin-block-end: 0.35rem;
	}

	.tile-tooltip-list {
		display: grid;
		gap: 0.35rem;
	}

	.tile-info-row {
		display: grid;
		gap: 0.08rem;
		font-size: 0.78rem;
	}

	.tile-info-label {
		color: color-mix(in oklch, var(--ink) 68%, white 32%);
	}

	.tile-info-notes .tile-info-label {
		color: color-mix(in oklch, var(--ink) 72%, white 28%);
		text-transform: uppercase;
		font-size: 0.7rem;
		letter-spacing: 0.08em;
	}

	.tile-info-value {
		color: color-mix(in oklch, var(--ink) 88%, white 12%);
	}

	.tile-info-notes {
		display: grid;
		gap: 0.35rem;
		border-block-start: 1px solid color-mix(in oklch, var(--panel-border) 66%, white 18%);
		padding-block-start: 0.75rem;
		margin-block-start: 0.5rem;
	}

	.tile-info-notes-value {
		max-block-size: 6rem;
		color: color-mix(in oklch, var(--ink) 84%, white 16%);
		white-space: pre-wrap;
		font-size: 0.75rem;
		line-height: 1.25;
		padding-inline-end: 0.25rem;
		margin-block: 0;
		overflow: auto;
	}

	.tile-pin-inspector {
		display: grid;
		gap: 0.5rem;
		border-radius: 0.85rem;
		padding: 0.75rem;
	}

	.tile-pin-inspector-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
	}

	.tile-pin-inspector-head h3 {
		color: var(--ink);
		font-size: 1.05rem;
		margin: 0;
	}

	.tile-pin-inspector-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.tile-pin-inspector-meta {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.25rem 0.5rem;
		border-block: 1px solid color-mix(in oklch, var(--panel-border) 74%, transparent);
		padding-block: 1rem;
	}

	.tile-pin-inspector-meta strong {
		color: var(--ink);
		font-size: 0.8rem;
		font-weight: 600;
		word-break: break-word;
	}

	.tile-pin-inspector-label {
		color: var(--muted-ink);
		text-transform: uppercase;
		font-size: 0.7rem;
		letter-spacing: 0.05em;
	}

	.tile-pin-color-line strong {
		color: var(--ink);
		font-size: 0.9rem;
		font-weight: 600;
	}

	.tile-pin-inspector-color-inline {
		display: grid;
		gap: 0.24rem;
	}

	.tile-pin-color-line {
		gap: 0.5rem;
		padding-block: 0.1rem;
	}

	.tile-pin-color-dot {
		inline-size: 1rem;
		block-size: 1rem;
		background: var(--color, #000000);
		border: 1px solid color-mix(in oklch, var(--panel-border) 84%, black 16%);
		border-radius: 999px;
	}

	.tile-pin-color-meta {
		color: var(--muted-ink);
		font-variant-numeric: tabular-nums;
		font-size: 0.8rem;
	}

	.panel-intro {
		color: var(--muted-ink);
		font-size: 0.84rem;
		line-height: 1.4;
		margin-block: 0;
	}

	.side-panel {
		display: grid;
		grid-template-rows: auto 1fr;
		min-height: 540px;
		max-block-size: calc(100dvh - 1.5rem);
		border-radius: 1rem;
		overflow: clip;
	}

	.side-panel.is-collapsed {
		display: none;
	}

	.tab-row {
		position: sticky;
		inset-block-start: 0;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(4.6rem, 1fr));
		gap: 0.5rem;
		background: color-mix(in oklch, var(--surface-support-panel) 84%, var(--control-bg) 16%);
		padding: 0.5rem;

		& button {
			color: var(--ink);
			font: inherit;
			background: color-mix(in oklch, var(--control-bg) 86%, var(--surface-support-panel) 14%);
			border: 1px solid color-mix(in oklch, var(--surface-support-border) 68%, var(--panel-border));
			border-radius: 0.55rem;
			padding-block: 0.45rem;
			padding-inline: 0.4rem;
			cursor: pointer;

			&:not(:disabled, .active):hover {
				background: color-mix(in oklch, var(--control-bg) 70%, var(--surface-support-highlight) 12%);
				border-color: color-mix(in oklch, var(--surface-support-highlight) 30%, var(--surface-support-border));
			}

			&.active {
				color: color-mix(in oklch, white 94%, var(--ink) 6%);
				background: linear-gradient(
					145deg,
					color-mix(in oklch, var(--surface-support-highlight) 34%, var(--surface-support-panel)),
					color-mix(in oklch, var(--surface-support-highlight) 18%, var(--surface-support-border))
				);
				border-color: color-mix(in oklch, var(--surface-support-highlight) 56%, var(--surface-support-border));
				text-shadow: none;
			}
		}

	}

	.panel-body {
		min-inline-size: 0;
		display: grid;
		align-content: start;
		gap: 0.72rem;
		padding-block: 0.9rem;
		padding-inline: 0.9rem;
		overflow: auto;
		overscroll-behavior: contain;

		& h3,
		& h4 {
			color: var(--ink);
			margin-block: 0;
		}

		& label {
			min-inline-size: 0;
			display: grid;
			gap: 0.28rem;
			color: var(--muted-ink);
			font-size: 0.84rem;
		}

		& input,
		& textarea,
		& select {
			inline-size: 100%;
			color: var(--ink);
			font: inherit;
			background: var(--input-bg);
			border: 1px solid color-mix(in oklch, var(--surface-support-border) 68%, var(--panel-border));
			border-radius: 0.55rem;
			padding-block: 0.44rem;
			padding-inline: 0.5rem;
		}

		& textarea {
			field-sizing: fixed;
			min-block-size: 7rem;
			resize: vertical;
		}

		& button {
			min-inline-size: 0;
			color: var(--ink);
			font: inherit;
			background: color-mix(in oklch, var(--control-bg) 88%, var(--surface-support-panel) 12%);
			border: 1px solid color-mix(in oklch, var(--surface-support-border) 68%, var(--panel-border));
			border-radius: 0.55rem;
			padding-block: 0.42rem;
			padding-inline: 0.62rem;
			cursor: pointer;

			&:not(:disabled):hover {
				background: color-mix(in oklch, var(--control-bg) 72%, var(--surface-support-highlight) 12%);
				border-color: color-mix(in oklch, var(--surface-support-highlight) 30%, var(--surface-support-border));
			}
		}
	}

	.pin-edit-buttons { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.4rem; }

	.auth-active {
		color: oklch(0.45 0.08 165);
		font-size: 0.8rem;
		background: oklch(0.9 0.03 165 / 0.85);
		border: 1px solid oklch(0.63 0.07 165 / 0.32);
		border-radius: 0.5rem;
		padding-block: 0.35rem;
		padding-inline: 0.55rem;
		margin-block: 0;
	}

	.auth-hint {
		color: oklch(0.46 0.07 76);
		font-size: 0.82rem;
		background: oklch(0.9 0.05 84 / 0.74);
		border: 1px solid oklch(0.64 0.06 80 / 0.33);
		border-radius: 0.5rem;
		padding-block: 0.45rem;
		padding-inline: 0.55rem;
		margin-block: 0;
	}

	.tile-id {
		color: var(--muted-ink);
		font-size: 0.86rem;
		margin-block: 0;
	}

	.pin-editor-state {
		color: var(--muted-ink);
		font-size: 0.8rem;
		background: color-mix(in oklch, var(--accent) 8%, var(--panel-bg));
		border: 1px solid var(--panel-border);
		border-radius: 0.5rem;
		padding-block: 0.42rem;
		padding-inline: 0.55rem;
		margin-block: 0;
	}

	.pin-editor-state[data-mode="edit"] {
		color: color-mix(in oklch, var(--accent) 62%, var(--ink));
		background: color-mix(in oklch, var(--accent) 16%, var(--panel-bg));
		border-color: color-mix(in oklch, var(--accent) 48%, var(--panel-border));
	}

	.pin-meta-row {
		min-inline-size: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
		gap: 0.45rem;
	}

	.pin-meta-field {
		min-inline-size: 0;
	}

	.ui-tooltip-anchor {
		position: relative;

		&:hover .ui-tooltip {
			opacity: 1;
			transform: translate(-50%, -0.6rem);
		}
	}

	.pin-meta-toggle input {
		inline-size: 1rem;
		block-size: 1rem;
	}

	.ui-tooltip {
		position: absolute;
		z-index: 10;
		inset-block-end: 100%;
		inset-inline-start: 50%;
		color: var(--ink);
		opacity: 0;
		white-space: nowrap;
		font-size: 0.75rem;
		font-weight: 600;
		background: var(--panel-bg);
		box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
		border: 1px solid color-mix(in oklch, var(--accent) 25%, var(--panel-border));
		border-radius: 0.4rem;
		padding-block: 0.45rem;
		padding-inline: 0.6rem;
		transition:
			opacity 0.2s ease,
			transform 0.2s ease;
		transform: translate(-50%, -0.4rem);
		pointer-events: none;

		&::after {
			position: absolute;
			inset-block-start: 100%;
			inset-inline-start: 50%;
			inline-size: 0;
			block-size: 0;
			border-left: 5px solid transparent;
			border-right: 5px solid transparent;
			border-top: 5px solid var(--panel-bg);
			transform: translateX(-50%);
			content: "";
		}
	}

	.pin-meta-check {
		gap: 0.35rem;
	}

	.pin-meta-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--muted-ink);
		font-size: 0.78rem;
	}

	.pin-meta-hint {
		color: var(--muted-ink);
		font-size: 0.74rem;
	}

	.color-row {
		min-inline-size: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}

	.color-picker-row {
		min-inline-size: 0;
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.color-swatch-control {
		position: relative;
		z-index: 0;
		inline-size: 2rem;
		block-size: 2rem;
		min-inline-size: 2rem;
		min-block-size: 2rem;
		display: block;
		flex: 0 0 2rem;
		border-radius: 0.45rem;
		overflow: hidden;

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

			&:disabled {
				cursor: not-allowed;
			}
		}

		& .color-preview {
			position: absolute;
			inset: 0;
			z-index: 1;
			inline-size: 100%;
			block-size: 100%;
			display: block;
			background: var(--preview, hsl(0deg 0% 0%));
			box-shadow: inset 0 0 0 1px hsl(0deg 0% 100% / 0.3);
			border: 1px solid var(--panel-border);
			border-radius: inherit;
			pointer-events: none;
		}
	}

	.color-hex-input {
		min-inline-size: 0;
		flex: 1;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		text-transform: uppercase;
	}

	.color-value {
		color: var(--muted-ink);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.74rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.button-row {
		min-inline-size: 0;
		gap: 0.4rem;
	}


	.ui-tooltip-wrap {
		position: relative;
		display: inline-flex;
		justify-content: flex-start;
		align-items: center;

		&.ui-tooltip-block {
			display: block;
		}

		&:hover .ui-tooltip {
			opacity: 1;
			transform: translate(-50%, -0.6rem);
		}
	}

	.danger-icon-button {
		inline-size: 2.2rem;
		min-inline-size: 2.2rem;
		display: inline-flex;
		flex: 0 0 auto;
		justify-content: center;
		align-items: center;
		color: oklch(0.62 0.2 28);
		background: color-mix(in oklch, oklch(0.62 0.2 28) 9%, var(--control-bg));
		border-color: color-mix(in oklch, oklch(0.62 0.2 28) 55%, var(--panel-border));
		padding-inline: 0;
	}

	.danger-icon-button:hover {
		color: oklch(0.56 0.22 28);
		background: color-mix(in oklch, oklch(0.56 0.22 28) 15%, var(--control-bg));
		border-color: color-mix(in oklch, oklch(0.56 0.22 28) 70%, var(--panel-border));
	}

	.status-inline {
		color: var(--muted-ink);
		font-size: 0.8rem;
		margin-block: 0;
	}

	.tile-pin-list {
		display: grid;
		gap: 0.35rem;
		background: oklch(0.98 0.007 95 / 0.66);
		border: 1px solid var(--panel-border);
		border-radius: 0.55rem;
		padding-block: 0.5rem;
		padding-inline: 0.55rem;
	}

	.tile-pin-list-title {
		color: var(--muted-ink);
		font-size: 0.78rem;
		margin-block: 0;
	}

	.tile-pin-item {
		min-inline-size: 0;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.4rem;
	}

	.tile-pin-load {
		min-inline-size: 0;
		max-inline-size: 100%;
		display: flex;
		flex: 1;
		justify-items: start;
		align-items: center;
		gap: 0.25rem;
		white-space: normal;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.tile-pin-swatch {
		inline-size: 1rem;
		block-size: 1rem;
		display: inline-block;
		background: var(--primary, hsl(204deg 33% 21%));
		border: 2px solid var(--secondary, hsl(42deg 82% 72%));
		border-radius: 999px;
		margin-inline-end: 0.2rem;
	}

	.tile-pin-meta {
		color: var(--muted-ink);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		text-transform: uppercase;
		font-size: 0.7rem;
		letter-spacing: 0.04em;
	}

	.tile-pin-remove {
		padding-inline: 0.5rem;
	}

	.tile-label-meta {
		color: var(--muted-ink);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		text-transform: uppercase;
		font-size: 0.72rem;
		letter-spacing: 0.03em;
	}

	.settings-group {
		display: grid;
		gap: 0.5rem;
	}

	.check-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.65rem;
		color: var(--ink);
		font-size: 0.86rem;
		background: color-mix(in oklch, var(--input-bg) 62%, var(--panel-bg));
		border: 1px solid var(--panel-border);
		border-radius: 0.62rem;
		padding-block: 0.55rem;
		padding-inline: 0.6rem;
		cursor: pointer;

		&:hover {
			background: color-mix(in oklch, var(--accent) 7%, var(--input-bg));
			border-color: color-mix(in oklch, var(--accent) 36%, var(--panel-border));
		}

		& input {
			inline-size: 1rem;
			block-size: 1rem;
			align-self: center;
			margin-inline-end: 0.5rem;
		}
	}

	.check-row-copy {
		min-inline-size: 0;
		display: grid;
		gap: 0.14rem;
	}

	.check-row-title {
		color: var(--ink);
		font-size: 0.86rem;
		font-weight: 600;
		line-height: 1.3;
	}

	.check-row-hint {
		color: var(--muted-ink);
		font-size: 0.76rem;
		line-height: 1.35;
	}

	.pin-mode-group {
		display: grid;
		gap: 0.45rem;
		background: color-mix(in oklch, var(--panel-bg) 86%, var(--accent) 6%);
		border: 1px solid var(--panel-border);
		border-radius: 0.65rem;
		padding: 0.6rem;
	}

	.pin-mode-title {
		color: var(--muted-ink);
		text-transform: uppercase;
		font-size: 0.82rem;
		letter-spacing: 0.08em;
		margin-block: 0;
	}

	.pin-mode-buttons {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(6rem, 1fr));
		gap: 0.4rem;

		& button {
			color: var(--ink);
			font: inherit;
			background: var(--control-bg);
			border: 1px solid var(--panel-border);
			border-radius: 0.55rem;
			padding-block: 0.45rem;
			padding-inline: 0.5rem;
			cursor: pointer;

			&:not(:disabled):hover {
				background: color-mix(in oklch, var(--control-bg) 70%, var(--accent) 12%);
				border-color: color-mix(in oklch, var(--accent) 30%, var(--panel-border));
			}

			&.active {
				color: oklch(0.99 0.004 85);
				background: linear-gradient(145deg, var(--accent), var(--accent-strong));
				border-color: transparent;
				text-shadow: 0 1px 2px oklch(0.19 0.2 85);
			}
		}
	}

	.pin-mode-hint {
		color: var(--muted-ink);
		font-size: 0.78rem;
		margin-block: 0;
	}

	.pin-reset-row {
		display: grid;
		gap: 0.35rem;
		margin-bottom: 0.75rem;
		margin-top: 0.65rem;
	}

	.danger-text-button {
		color: #c24444;
		background: rgba(194, 68, 68, 0.1);
		border: 1px solid rgba(194, 68, 68, 0.55);
	}

	.danger-text-button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.danger-text-button:hover {
		background: rgba(194, 68, 68, 0.18);
	}

	.pin-reset-hint {
		color: var(--muted-ink);
		font-size: 0.78rem;
		margin: 0;
	}

	.map-label {
		stroke-linejoin: round;
		paint-order: stroke fill;
		pointer-events: none;
		text-rendering: geometricPrecision;
	}

	.map-label-major {
		opacity: 0.95;
	}

	.map-label-minor {
		opacity: 0.74;
	}

	.map-label-region {
		fill: hsl(30deg 27% 24% / 0.85);
		stroke: hsl(56deg 50% 98% / 0.75);
		stroke-width: 3.2;
		font-family: var(--font-body);
		text-transform: uppercase;
		font-weight: 700;
	}

	.map-label-region.map-label-variant-water {
		fill: hsl(211deg 69% 34% / 0.95);
		stroke: hsl(208deg 100% 97% / 0.85);
		stroke-width: 2.8;
		font-family: "Palatino Linotype", "Book Antiqua", serif;
		text-transform: none;
		font-style: italic;
		font-weight: 600;
	}

	.map-label-river {
		fill: hsl(210deg 47% 24% / 0.96);
		stroke: hsl(196deg 36% 97% / 0.9);
		stroke-width: 2.6;
		font-family: "Palatino Linotype", "Book Antiqua", serif;
		font-style: italic;
		font-weight: 600;
	}

	.map-label-standard {
		opacity: 0.88;
	}

	.control-help { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; }
	.map-shell {
		--map-green: #c9e795;
		--map-border: color-mix(in srgb, var(--surface-support-border) 68%, var(--panel-border));
		min-width:0;
		display:grid;
		gap:1rem;
		grid-template-columns:minmax(0,1fr);
	}
	.viewer-header, .map-meta, .tile-map-controls, .zoom-group, .actions, .tool-line, .sheet-head {
		display:flex; align-items:center; gap:.5rem;
	}
	.viewer-header { justify-content:space-between; flex-wrap:wrap; gap:.85rem; z-index:7; }
	.map-meta { gap:1rem; flex:1; min-width:min(22rem,100%); }
	.map-meta h2 { margin:0; font-size:clamp(1.2rem,2.15vw,1.85rem); line-height:1.1; overflow-wrap:anywhere; }
	.meta-line { color:var(--muted-ink); margin:.18rem 0 0; font-size:.88rem; }
	.tile-map-controls { border-radius:.9rem; padding:.38rem; }
	.viewer-header button, .layers summary, .sheet-head button, .overview {
		display:inline-flex; align-items:center; justify-content:center; gap:.36rem;
		color:var(--ink); background:var(--control-bg); border:1px solid var(--map-border);
		font:inherit; font-size:.9rem; font-weight:750; line-height:1.2; cursor:pointer;
		border-radius:.55rem; padding:.55rem .75rem; min-height:2.55rem; white-space:nowrap;
	}
	.viewer-header button:hover, .layers summary:hover, .sheet-head button:hover { border-color:var(--map-green); }
	.viewer-header .change-map, .tools-trigger[aria-expanded=true], .layers[open] summary {
		background:#374329; color:#e2f6b8; border-color:#81965c;
	}
	.tools-trigger span { margin-right:-.17rem; }
	.zoom-group { gap:0; }
	.zoom-group input { font:inherit; color:var(--map-green); background:#171912; border:none; font-weight:800; font-size:.88rem; text-align:center; width:3.6rem; height:2.5rem; border-radius:0; padding:0; }
	.zoom-group button { padding:.45rem; min-width:2.45rem; }
	.zoom-group button:first-child { border-radius:.5rem 0 0 .5rem; }
	.zoom-group button:nth-of-type(2) { border-radius:0 .5rem .5rem 0; }
	.zoom-group button:last-child { margin-left:.45rem; }
	.layers { position:relative; }
	.layers summary::before, .layers summary::marker, .layers summary::after { content:none; display:none; }
	.layers > div { position:absolute; right:0; top:calc(100% + .65rem); width:15rem; border:1px solid var(--map-border); border-radius:.85rem; padding:.65rem; background:#211f1a; box-shadow:0 10px 24px #0006; display:grid; }
	.layers label { display:flex; align-items:center; gap:.55rem; padding:.53rem; cursor:pointer; }
	.layers input { accent-color:var(--map-green); }
	.map-stage { position:relative; min-height:0; min-width:0; }
	.overview { position:absolute; right:.8rem; bottom:.8rem; width:clamp(7rem,16%,12rem); max-height:11rem; padding:0; min-height:0; background:#161813; box-shadow:0 3px 12px #000a; border:2px solid #ececd7; overflow:hidden; touch-action:none; cursor:crosshair; }
	.map-stage .overview { width:min(16%,12rem,calc(var(--map-ratio) * 11rem)); }
	.overview canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
	.overview span { position:absolute; border:2px solid #fff; background:#fff1; box-shadow:0 0 0 500px #15160f70; pointer-events:none; }
	.map-hint { position:absolute; top:.75rem; left:50%; transform:translateX(-50%); padding:.55rem; background:#171912ee; color:var(--map-green); border-radius:.5rem; pointer-events:none; text-align:center; }
	.workspace { grid-template-columns:minmax(0,1fr) clamp(23rem,29vw,28rem); min-height:0; }
	.map-stage .viewport { min-block-size:0; height:clamp(28rem,65dvh,54rem); }
	.workspace .side-panel { max-block-size:clamp(33rem,75dvh,60rem); min-height:0; align-self:start; }
	.side-panel .tab-row { grid-template-columns:repeat(2,minmax(0,1fr)); gap:.35rem; }
	.side-panel .tab-row button { display:flex; justify-content:center; align-items:center; gap:.35rem; min-height:2.55rem; font-weight:750; font-size:.9rem; }
	.tab-row svg { flex:none; }
	.panel-body { min-height:0; grid-template-columns:minmax(0,1fr); }
	.panel-body button { font-size:.9rem; font-weight:700; overflow-wrap:anywhere; min-height:2.4rem; }
	.panel-body button:disabled,.viewer-header button:disabled { opacity:.52; cursor:not-allowed; }
	.pin-meta-field:last-child { grid-column:1/-1; }
	.panel-body .primary, .panel-body .primary:not(:disabled):hover { background:var(--map-green); border-color:var(--map-green); color:#17200f; text-shadow:none; font-weight:850; }
	.panel-body button.active { background:#394329; border-color:#9cb573; color:#e2f6b8; text-shadow:none; }
	.panel-body .auth-hint, .panel-body .flagged { background:#392e21; color:#f3cf9a; border:1px solid #715736; text-align:left; font-size:.9rem; }
	.panel-body .status-inline, .panel-body .auth-active { color:#dfefc1; background:#303925; font-weight:600; padding:.55rem; border-radius:.5rem; margin:0; }
	.tool-line > :first-child, .sheet-head > :first-child { margin-right:auto; }
	.tool-line strong { overflow-wrap:anywhere; }
	.actions { flex-wrap:wrap; }
	.actions:empty { display:none; }
	.actions small, .tool-line small { color:var(--muted-ink); }
	.actions.pinned { position:sticky; top:-.9rem; margin:-.2rem -.4rem; padding:.5rem .4rem; z-index:3; background:#211f19; border-bottom:1px solid var(--map-border); }
	.pin-preview { display:block; flex:none; width:2rem; height:2rem; border-radius:50%; border:3px solid var(--primary); background:var(--secondary); box-shadow:inset 0 0 0 5px var(--primary),0 0 0 1px #ffffff5c; }
	.tile-choices button { display:flex; align-items:center; gap:.45rem; }
	.pedia-results,.progress-block { display:grid; gap:.55rem; }
	.pedia-results button { text-align:left; }
	.delete-row { padding-top:.7rem; border-top:1px solid var(--map-border); }
	.delete-row .danger-text-button { color:#f6aea3; background:#402923; border-color:#79493d; }
	.progress-block { padding:.7rem; background:#191914; border-radius:.65rem; border:1px solid var(--map-border); font-size:.91rem; }
	.tsl-modes,.coordinate-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.5rem; }
	.quick-tsl { display:grid; gap:.65rem; }
	.quick-tsl .quick-map,.quick-point button:first-child { display:flex; align-items:center; justify-content:space-between; text-align:left; gap:.5rem; }
	.quick-map svg,.quick-point strong { flex:none; }
	.coordinate-pair span { display:flex; justify-content:center; align-items:baseline; gap:.6rem; padding:.65rem; border-radius:.6rem; background:#171812; color:var(--muted-ink); font-size:.9rem; }
	.coordinate-pair strong { font-size:1.6rem; line-height:1.1; font-variant-numeric:tabular-nums; }
	.copy-feedback,.coordinate-pair strong,.quick-point strong { color:var(--map-green); }
	.saved-start,.alternates { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:.45rem; }
	.saved-start button:first-child { text-align:left; }
	.alternates { grid-template-columns:1fr 1fr; }
	.alternates label:last-child { grid-column:1/-1; }
	.sheet-head { justify-content:space-between; }
	.map-shell.fullscreen { position:fixed; inset:0; z-index:1000; background:#121312; padding:.6rem; height:100dvh; grid-template-rows:auto minmax(0,1fr); gap:.55rem; }
	:global(html):has(.map-shell.fullscreen, .map-shell dialog[open]) { overflow:hidden; }
	.fullscreen .stage-wrap { grid-template-rows:minmax(0,1fr); min-height:0; position:relative; }
	.fullscreen .workspace { min-height:0; grid-template-rows:minmax(0,1fr); }
	.fullscreen .viewport { height:100%; }
	.fullscreen .side-panel { height:100%; max-block-size:none; }
	.fullscreen .tile-pin-inspector { display:none; }
	.fullscreen:not(.compact) .visible-sheet { display:grid; position:absolute; inset:auto auto 1rem 1rem; width:min(32rem,67%); background:#211e18f7; max-height:42%; overflow:auto; }
	.compact .workspace { grid-template-columns:minmax(0,1fr); }
	.compact .tile-pin-inspector:not(.visible-sheet) { display:none; }
	.compact .workspace :is(.side-panel,.visible-sheet) {
		position:fixed; z-index:32; inset:auto 0 0; margin:auto; width:min(100%,44rem); background:#211e18;
		border-radius:1rem 1rem 0 0; box-shadow:0 -8px 32px #0007; max-block-size:46dvh; height:auto;
		padding-bottom:env(safe-area-inset-bottom);
	}
	.compact .workspace .visible-sheet { overflow:auto; }
	.compact .workspace .side-panel { grid-template-rows:auto auto minmax(0,1fr); height:46dvh; }
	.compact .workspace .side-panel.expanded { max-block-size:84dvh; height:84dvh; }
	.compact .side-panel .sheet-head { padding:.5rem .65rem .15rem; }
	.compact .tab-row { grid-template-columns:repeat(6,max-content); overflow:auto; scrollbar-width:thin; top:0; }
	.compact .tab-row button { padding-inline:.65rem; }
	.compact .panel-body { padding:.8rem; }
	.compact:not(.fullscreen) .viewport { height:clamp(24rem,62dvh,42rem); }
	.compact.sheet-open:not(.fullscreen) { padding-bottom:46dvh; }
	@media (min-height:581px), (orientation:portrait) {
		.compact.sheet-open:not(.fullscreen) .viewport { height:max(12rem,calc(54dvh - 8rem)); }
		.compact.sheet-open.fullscreen { padding-bottom:47dvh; }
	}
	.compact .map-stage .overview { width:min(6.5rem,calc(var(--map-ratio) * 6rem)); }
	.compact .sheet-head button,.compact .panel-body button { min-height:2.6rem; }
	@media(max-width:740px) {
		.viewer-header { gap:.6rem; }
		.map-meta,.tile-map-controls { width:100%; justify-content:space-between; gap:.35rem; }
		.map-meta { min-width:100%; }
		.map-meta h2 { font-size:1.22rem; }
		.meta-line { font-size:.78rem; }
		.tile-map-controls { padding:.3rem; }
		.viewer-header button,.layers summary { min-height:2.65rem; padding:.48rem .55rem; }
		.layers > div { right:-4rem; }
		.layers summary span,.tools-trigger span { display:none; }
		.overview { max-height:6rem; }
	}
	@media(max-width:410px) {
		.viewer-header button, .layers summary { padding:.34rem; font-size:.86rem; }
		.zoom-group button { min-width:2rem; }
		.zoom-group input { width:3rem; }
		.zoom-group button:last-child { margin-left:.22rem; }
		.tile-map-controls { gap:.18rem; padding:.15rem; }
		.tools-trigger svg,.change-map svg { display:none; }
	}
	@media(max-height:580px) and (orientation:landscape) {
		.fullscreen .meta-line { display:none; }
		.fullscreen .map-meta { min-width:0; }
		.fullscreen .map-meta h2 { font-size:1rem; }
		.fullscreen .viewer-header { flex-wrap:nowrap; }
		.fullscreen .tile-map-controls { width:auto; }
		.compact .workspace .side-panel,.compact .workspace .visible-sheet { inset:0 0 0 auto; width:min(48vw,26rem); border-radius:1rem 0 0 1rem; height:100dvh; max-block-size:100dvh; }
		.compact .workspace .side-panel.expanded { height:100dvh; max-block-size:100dvh; width:min(80vw,35rem); }
		.compact.sheet-open { padding-right:min(48vw,26rem); }
		.compact.sheet-open:not(.fullscreen) { padding-bottom:0; }
		.compact.sheet-open .map-meta { min-width:0; width:100%; }
		.compact.sheet-open .tile-map-controls { width:100%; justify-content:space-between; }
		.compact.sheet-open .layers summary span, .compact.sheet-open .tools-trigger span { display:none; }
		.compact.sheet-open .viewer-header { flex-wrap:wrap; gap:.22rem; }
		.compact.sheet-open .viewer-header button, .compact.sheet-open .layers summary { padding:.35rem; min-height:2.25rem; }
		.compact.sheet-open .zoom-group button { min-width:2rem; }
		.compact.sheet-open .tile-map-controls { padding:.15rem; gap:.25rem; }
		.compact.sheet-open .tools-trigger svg { display:none; }
		.compact.sheet-open .zoom-group input { width:3rem; }
		.compact.sheet-open:not(.fullscreen) .viewport { height:65dvh; }
	}
</style>
