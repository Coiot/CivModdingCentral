<svelte:options runes={true} />

<script>
	import { get } from "svelte/store";
	import { buildZipBlob } from "../map/zip.js";
	import { civIconPreferences, ddsPreferences } from "../stores/toolPreferences.js";
	import SnippetExample from "./SnippetExample.svelte";
	import { stripPrefix, normalizeIdentifier, normalizeKey, normalizeDisplayName, sanitizeFileSegment, escapeXml, escapeSqlLiteral } from "../generators/values.js";
	import { leaderMusicSql } from "../generators/leaderMusic.js";
	import { buildArtUnitSql, buildArtLandmarkSql } from "../generators/artAssets.js";
	import { leaderPlaystyle } from "../generators/leaderPlaystyle.js";
	import { leaderProfileSql } from "../generators/leaderProfile.js";
	import { needsExplicitId, stockScaffoldIds, scaffoldInputErrors, unitFlagAtlasRow, atlasRow, atlasSizes, nameIdError } from "../generators/civilizationStarter.js";
	import { createScaffoldIdentity, buildScaffoldUnitRecord, buildScaffoldSecondaryUnique, buildCivilizationScaffoldGameDefinesSql, buildCivilizationScaffoldArtSql, buildCivilizationScaffoldGameTextXml } from "../generators/civilizationStarter.js";
	let { example, activeLanguage = "all" } = $props();
	const formId = $props.id();

	const LEADER_PERSONALITY_FIELDS = [
		{ key: "VictoryCompetitiveness", label: "Victory competitiveness", defaultValue: 7, note: "Weights how strongly the CPU suspects and contests competing victory plans." },
		{ key: "WonderCompetitiveness", label: "Wonder competitiveness", defaultValue: 4, note: "Raises irritation when another civ beats this leader to wonders." },
		{ key: "MinorCivCompetitiveness", label: "City-state competitiveness", defaultValue: 6, note: "Pushes rivalry around city-state influence and protection." },
		{ key: "Boldness", label: "Boldness", defaultValue: 9, note: "Strong driver for conquest posture and aggressive demands." },
		{ key: "DiploBalance", label: "Diplo balance", defaultValue: 6, note: "Nominally balance-of-power focused; often underused in base behavior." },
		{ key: "WarmongerHate", label: "Warmonger hate", defaultValue: 3, note: "Controls how sharply the CPU reacts to wars and eliminated civs." },
		{ key: "DenounceWillingness", label: "Denounce willingness", defaultValue: 8, note: "Raises the chance that the CPU denounces rivals." },
		{ key: "DoFWillingness", label: "DoF willingness", defaultValue: 4, note: "Raises the weight for declarations of friendship." },
		{ key: "Loyalty", label: "Loyalty", defaultValue: 3, note: "Makes the CPU less likely to turn on current DoF partners." },
		{ key: "Neediness", label: "Neediness", defaultValue: 4, note: "Pushes denounce-pressure behavior when others refuse requests." },
		{ key: "Forgiveness", label: "Forgiveness", defaultValue: 3, note: "Counterweight to neediness when relationships get strained." },
		{ key: "Chattiness", label: "Chattiness", defaultValue: 6, note: "Controls how often the leader surfaces diplomatic chatter." },
		{ key: "Meanness", label: "Meanness", defaultValue: 7, note: "Raises the chance of smug or hostile diplomatic callouts." },
	];

	const LEADER_MAJOR_APPROACH_FIELDS = [
		{ key: "MAJOR_CIV_APPROACH_WAR", label: "War", defaultValue: 7 },
		{ key: "MAJOR_CIV_APPROACH_HOSTILE", label: "Hostile", defaultValue: 6 },
		{ key: "MAJOR_CIV_APPROACH_DECEPTIVE", label: "Deceptive", defaultValue: 7 },
		{ key: "MAJOR_CIV_APPROACH_GUARDED", label: "Guarded", defaultValue: 4 },
		{ key: "MAJOR_CIV_APPROACH_AFRAID", label: "Afraid", defaultValue: 2 },
		{ key: "MAJOR_CIV_APPROACH_FRIENDLY", label: "Friendly", defaultValue: 5 },
		{ key: "MAJOR_CIV_APPROACH_NEUTRAL", label: "Neutral", defaultValue: 6 },
	];

	const LEADER_MINOR_APPROACH_FIELDS = [
		{ key: "MINOR_CIV_APPROACH_IGNORE", label: "Ignore", defaultValue: 4 },
		{ key: "MINOR_CIV_APPROACH_FRIENDLY", label: "Friendly", defaultValue: 3 },
		{ key: "MINOR_CIV_APPROACH_PROTECTIVE", label: "Protective", defaultValue: 4 },
		{ key: "MINOR_CIV_APPROACH_CONQUEST", label: "Conquest", defaultValue: 7 },
		{ key: "MINOR_CIV_APPROACH_BULLY", label: "Bully", defaultValue: 8 },
	];

	const LEADER_FLAVOR_FIELDS = [
		{ key: "FLAVOR_OFFENSE", label: "Offense", defaultValue: 4 },
		{ key: "FLAVOR_DEFENSE", label: "Defense", defaultValue: 5 },
		{ key: "FLAVOR_CITY_DEFENSE", label: "City defense", defaultValue: 5 },
		{ key: "FLAVOR_MILITARY_TRAINING", label: "Military training", defaultValue: 4 },
		{ key: "FLAVOR_RECON", label: "Recon", defaultValue: 5 },
		{ key: "FLAVOR_RANGED", label: "Ranged", defaultValue: 4 },
		{ key: "FLAVOR_MOBILE", label: "Mobile", defaultValue: 5 },
		{ key: "FLAVOR_NAVAL", label: "Naval", defaultValue: 2 },
		{ key: "FLAVOR_NAVAL_RECON", label: "Naval recon", defaultValue: 2 },
		{ key: "FLAVOR_NAVAL_GROWTH", label: "Naval growth", defaultValue: 2 },
		{ key: "FLAVOR_NAVAL_TILE_IMPROVEMENT", label: "Naval tile improvement", defaultValue: 2 },
		{ key: "FLAVOR_AIR", label: "Air", defaultValue: 3 },
		{ key: "FLAVOR_ANTIAIR", label: "Air defense", defaultValue: 5 },
		{ key: "FLAVOR_EXPANSION", label: "Expansion", defaultValue: 4 },
		{ key: "FLAVOR_GROWTH", label: "Growth", defaultValue: 7 },
		{ key: "FLAVOR_TILE_IMPROVEMENT", label: "Tile improvement", defaultValue: 9 },
		{ key: "FLAVOR_INFRASTRUCTURE", label: "Infrastructure", defaultValue: 4 },
		{ key: "FLAVOR_PRODUCTION", label: "Production", defaultValue: 4 },
		{ key: "FLAVOR_GOLD", label: "Gold", defaultValue: 5 },
		{ key: "FLAVOR_SCIENCE", label: "Science", defaultValue: 5 },
		{ key: "FLAVOR_CULTURE", label: "Culture", defaultValue: 9 },
		{ key: "FLAVOR_HAPPINESS", label: "Happiness", defaultValue: 7 },
		{ key: "FLAVOR_GREAT_PEOPLE", label: "Great people", defaultValue: 10 },
		{ key: "FLAVOR_WONDER", label: "Wonder", defaultValue: 8 },
		{ key: "FLAVOR_RELIGION", label: "Religion", defaultValue: 9 },
		{ key: "FLAVOR_DIPLOMACY", label: "Diplomacy", defaultValue: 5 },
		{ key: "FLAVOR_SPACESHIP", label: "Spaceship", defaultValue: 3 },
		{ key: "FLAVOR_WATER_CONNECTION", label: "Water connection", defaultValue: 2 },
		{ key: "FLAVOR_NUKE", label: "Nuke", defaultValue: 1 },
		{ key: "FLAVOR_USE_NUKE", label: "Use nuke", defaultValue: 1 },
		{ key: "FLAVOR_ESPIONAGE", label: "Espionage", defaultValue: 4 },
		{ key: "FLAVOR_AIRLIFT", label: "Airlift", defaultValue: 3 },
		{ key: "FLAVOR_I_TRADE_DESTINATION", label: "Trade destination", defaultValue: 5 },
		{ key: "FLAVOR_I_TRADE_ORIGIN", label: "Trade origin", defaultValue: 5 },
		{ key: "FLAVOR_I_SEA_TRADE_ROUTE", label: "Sea trade route", defaultValue: 3 },
		{ key: "FLAVOR_I_LAND_TRADE_ROUTE", label: "Land trade route", defaultValue: 6 },
		{ key: "FLAVOR_ARCHAEOLOGY", label: "Archaeology", defaultValue: 8 },
		{ key: "FLAVOR_AIR_CARRIER", label: "Air carrier", defaultValue: 3 },
	];

	const LEADER_FLAVOR_GROUPS = [
		{
			key: "military",
			label: "military pressure",
			description: "military buildup, deterrence, and force projection",
			flavors: ["FLAVOR_OFFENSE", "FLAVOR_DEFENSE", "FLAVOR_CITY_DEFENSE", "FLAVOR_MILITARY_TRAINING", "FLAVOR_RANGED", "FLAVOR_MOBILE", "FLAVOR_AIR"],
		},
		{
			key: "naval",
			label: "naval reach",
			description: "coastal positioning, sea control, and maritime mobility",
			flavors: ["FLAVOR_NAVAL", "FLAVOR_NAVAL_RECON", "FLAVOR_NAVAL_GROWTH", "FLAVOR_NAVAL_TILE_IMPROVEMENT", "FLAVOR_WATER_CONNECTION", "FLAVOR_AIR_CARRIER"],
		},
		{
			key: "expansion",
			label: "empire build out",
			description: "growth, expansion, land development, and infrastructure",
			flavors: ["FLAVOR_EXPANSION", "FLAVOR_GROWTH", "FLAVOR_TILE_IMPROVEMENT", "FLAVOR_INFRASTRUCTURE", "FLAVOR_PRODUCTION", "FLAVOR_HAPPINESS"],
		},
		{
			key: "science",
			label: "science pacing",
			description: "science growth and long term tech acceleration",
			flavors: ["FLAVOR_SCIENCE", "FLAVOR_SPACESHIP"],
		},
		{
			key: "culture",
			label: "culture pressure",
			description: "wonders, great people, archaeology, and cultural snowballing",
			flavors: ["FLAVOR_CULTURE", "FLAVOR_GREAT_PEOPLE", "FLAVOR_WONDER", "FLAVOR_ARCHAEOLOGY"],
		},
		{
			key: "religion",
			label: "religious pressure",
			description: "founding, faith output, and religious leverage",
			flavors: ["FLAVOR_RELIGION"],
		},
		{
			key: "diplomacy",
			label: "diplomatic leverage",
			description: "trade, gold flow, espionage, and diplomatic positioning",
			flavors: ["FLAVOR_DIPLOMACY", "FLAVOR_GOLD", "FLAVOR_ESPIONAGE", "FLAVOR_I_TRADE_DESTINATION", "FLAVOR_I_TRADE_ORIGIN", "FLAVOR_I_SEA_TRADE_ROUTE", "FLAVOR_I_LAND_TRADE_ROUTE"],
		},
	];

	const SCAFFOLD_SECOND_UNIQUE_OPTIONS = [
		{ value: "unit", label: "Second Unique Unit" },
		{ value: "building", label: "Unique Building" },
		{ value: "improvement", label: "Unique Improvement" },
	];

	const { IconAtlas: DEFAULT_ICON_ATLAS_SIZES, AlphaAtlas: DEFAULT_ALPHA_ATLAS_SIZES, UnitFlagAtlas: DEFAULT_UNIT_FLAG_ATLAS_SIZES } = atlasSizes;
	const starterDraftKey = "cmc.civilizationStarter.session.v1";
	const DEFAULT_ART_DEFINE_UNIT_INFO_OPTIONS = ["ART_DEF_UNIT_WW1_INFANTRY"];
	const DEFAULT_ART_DEFINE_UNIT_MEMBER_INFO_OPTIONS = ["ART_DEF_UNIT_MEMBER_WW1_INFANTRY"];

	let lastPreviewKey = $state("");
	let scaffoldCivilizationName = $state("Shambhala");
	let scaffoldLeaderName = $state("Maitreya");
	let scaffoldPrimaryUniqueUnitName = $state("");
	let scaffoldSecondUniqueType = $state("building");
	let scaffoldSecondUniqueName = $state("");
	let scaffoldDownloadUrl = $state("");
	let scaffoldDownloadName = $state("");
	let explicitIds = $state({});
	let stockIds = $state.raw(null);
	let stockLoadFailed = $state(false);
	const scaffoldErrors = $derived(scaffoldInputErrors(scaffoldCivilizationName, scaffoldLeaderName, scaffoldPrimaryUniqueUnitName, scaffoldSecondUniqueType, scaffoldSecondUniqueName, stockIds, explicitIds));
	let namingCivilizationType = $state("CIVILIZATION_SHAMBHALA");
	let namingCityList = $state("Kalapa");
	let namingSpyList = $state("Lhamo");
	let leaderType = $state("LEADER_MAITREYA");
	let leaderPersonalityValues = $state(createValueMap(LEADER_PERSONALITY_FIELDS));
	let leaderMajorBiasValues = $state(createValueMap(LEADER_MAJOR_APPROACH_FIELDS));
	let leaderMinorBiasValues = $state(createValueMap(LEADER_MINOR_APPROACH_FIELDS));
	let leaderFlavorValues = $state(createValueMap(LEADER_FLAVOR_FIELDS));
	let artCivilizationName = $state("Shambhala");
	let artLeaderName = $state("Maitreya");
	let artPrimaryColor = $state("#1f4f99");
	let artSecondaryColor = $state("#f4de9a");
	let artPrimaryColorHexInput = $state("#1f4f99");
	let artSecondaryColorHexInput = $state("#f4de9a");
	let artIconAtlasRows = $state("2");
	let artIconAtlasCols = $state("2");
	let artIconAtlasSizes = $state(DEFAULT_ICON_ATLAS_SIZES.join(", "));
	let artAlphaAtlasSizes = $state(DEFAULT_ALPHA_ATLAS_SIZES.join(", "));
	let artUnitFlagAtlasSizes = $state(DEFAULT_UNIT_FLAG_ATLAS_SIZES.join(", "));
	let artPeaceTrackFile = $state("Shambhala_Maitreya_Peace");
	let artWarTrackFile = $state("Shambhala_Maitreya_War");
	let artIncludeUiAtlas = $state(false);
	let artUiAtlasSizes = $state("45, 64");
	let artIncludeUnitArt = $state(true);
	let artUnitName = $state("Lotus Guard");
	let artUnitBaseArtType = $state("ART_DEF_UNIT_WW1_INFANTRY");
	let artUnitBaseMemberType = $state("ART_DEF_UNIT_MEMBER_WW1_INFANTRY");
	let artUnitModelFile = $state("shambhala_lotus_guard.fxsxml");
	let artUnitStrategicAsset = $state("Shambhala_UnitFlagAtlas_128.dds");
	let artIncludeLandmarkArt = $state(false);
	let artLandmarkKind = $state("improvement");
	let artLandmarkName = $state("Lotus Sanctuary");
	let artLandmarkModelFile = $state("shambhala_lotus_sanctuary.fxsxml");
	let artLandmarkStrategicAsset = $state("shambhala_lotus_sanctuary_sref.dds");
	let artLandmarkScale = $state("0.12");
	let artUnitInfoOptions = $state(DEFAULT_ART_DEFINE_UNIT_INFO_OPTIONS);
	let artUnitMemberInfoOptions = $state(DEFAULT_ART_DEFINE_UNIT_MEMBER_INFO_OPTIONS);

	const preview = $derived(example?.preview);
	const isInteractiveCivScaffold = $derived(preview?.interactiveKind === "civilization-scaffold");
	const isInteractiveArtBundle = $derived(preview?.interactiveKind === "art-audio-bundle");
	const isInteractiveNamingPack = $derived(preview?.interactiveKind === "naming-pack");
	const isInteractiveLeaderBuilder = $derived(preview?.interactiveKind === "leader-personality");
	const previewKey = $derived(
		JSON.stringify({
			title: example?.title ?? "",
			interactiveKind: preview?.interactiveKind ?? "",
			formDefaults: preview?.formDefaults ?? null,
		}),
	);
	const normalizedCivilizationType = $derived(normalizeKey(namingCivilizationType, "CIVILIZATION_", "CUSTOM_CIV"));
	const civilizationSuffix = $derived(stripPrefix(normalizedCivilizationType, "CIVILIZATION_") || "CUSTOM_CIV");
	const cityNames = $derived(parseNameList(namingCityList));
	const spyNames = $derived(parseNameList(namingSpyList));
	const cityEntries = $derived(cityNames.map((name, index) => buildCityEntry(name, index)));
	const spyEntries = $derived(spyNames.map((name, index) => buildSpyEntry(name, index)));
	const duplicateCityTags = $derived(findDuplicates(cityEntries.map((entry) => entry.tag)));
	const duplicateSpyTags = $derived(findDuplicates(spyEntries.map((entry) => entry.tag)));
	const normalizedLeaderType = $derived(normalizeKey(leaderType, "LEADER_", "CUSTOM_LEADER"));
	const leaderSuffix = $derived(stripPrefix(normalizedLeaderType, "LEADER_") || "CUSTOM_LEADER");
	const normalizedLeaderPersonalityValues = $derived(normalizeValueMap(LEADER_PERSONALITY_FIELDS, leaderPersonalityValues));
	const normalizedLeaderMajorBiasValues = $derived(normalizeValueMap(LEADER_MAJOR_APPROACH_FIELDS, leaderMajorBiasValues));
	const normalizedLeaderMinorBiasValues = $derived(normalizeValueMap(LEADER_MINOR_APPROACH_FIELDS, leaderMinorBiasValues));
	const normalizedLeaderFlavorValues = $derived(normalizeValueMap(LEADER_FLAVOR_FIELDS, leaderFlavorValues));
	const leaderTuning = $derived({
		personality: normalizedLeaderPersonalityValues, major: normalizedLeaderMajorBiasValues,
		minor: normalizedLeaderMinorBiasValues, flavors: normalizedLeaderFlavorValues,
	});
	const leaderPlaystyleSummary = $derived(isInteractiveLeaderBuilder
		? leaderPlaystyle(leaderSuffix === "CUSTOM_LEADER" ? "this leader" : titleFromKey(leaderSuffix), leaderTuning)
		: []);
	const artPrimaryColorDisplay = $derived(buildArtColorDisplay(artPrimaryColor, "#1f4f99"));
	const artSecondaryColorDisplay = $derived(buildArtColorDisplay(artSecondaryColor, "#f4de9a"));
	const artErrors = $derived({
		civ: nameIdError(artCivilizationName, explicitIds.civ),
		leader: nameIdError(artLeaderName, explicitIds.leader),
		unit: artIncludeUnitArt && nameIdError(artUnitName, explicitIds.unit),
	});
	const stepValidationMap = $derived.by(() => buildStepValidationMap());
	const displayExample = $derived.by(() =>
		isInteractiveCivScaffold
			? buildInteractiveCivilizationScaffoldExample()
			: isInteractiveArtBundle
				? buildInteractiveArtBundleExample()
				: isInteractiveNamingPack
					? buildInteractiveNamingPackExample()
					: isInteractiveLeaderBuilder
						? buildInteractiveLeaderExample()
						: example,
	);

	$effect(() => {
		if (previewKey !== lastPreviewKey) {
			lastPreviewKey = previewKey;
			resetInteractiveState();
		}
	});

	$effect(() => {
		if (typeof window === "undefined") {
			return;
		}

		if (!isInteractiveCivScaffold || !stockIds || Object.keys(scaffoldErrors).length || !displayExample?.zipEntries?.length) {
			scaffoldDownloadUrl = "";
			scaffoldDownloadName = "";
			return;
		}

		const archiveBlob = buildZipBlob(displayExample.zipEntries);
		const nextUrl = URL.createObjectURL(archiveBlob);

		scaffoldDownloadUrl = nextUrl;
		scaffoldDownloadName = `${sanitizeFileSegment(buildCivilizationScaffoldArchiveBaseName(), "CivilizationScaffold")}.zip`;

		return () => {
			URL.revokeObjectURL(nextUrl);
		};
	});

	$effect(() => {
		if (!isInteractiveCivScaffold || stockIds) return;
		let cancelled = false;
		stockLoadFailed = false;
		import("../data/civ-schema.json").then(({ default: schema }) => {
			if (!cancelled) stockIds = stockScaffoldIds(schema);
		}).catch(() => { if (!cancelled) stockLoadFailed = true; });
		return () => { cancelled = true; };
	});

	$effect(() => {
		if (typeof window === "undefined" || !isInteractiveArtBundle) {
			return;
		}

		let cancelled = false;

		async function loadArtDefineOptions() {
			const module = await import("../data/civ-schema.json");
			if (cancelled) {
				return;
			}

			const schema = module.default;
			const nextUnitInfoOptions = getSchemaRowValues(schema, "ArtDefine_UnitInfos", "Type");
			const nextUnitMemberInfoOptions = getSchemaRowValues(schema, "ArtDefine_UnitMemberInfos", "Type");

			artUnitInfoOptions = nextUnitInfoOptions.length ? nextUnitInfoOptions : DEFAULT_ART_DEFINE_UNIT_INFO_OPTIONS;
			artUnitMemberInfoOptions = nextUnitMemberInfoOptions.length ? nextUnitMemberInfoOptions : DEFAULT_ART_DEFINE_UNIT_MEMBER_INFO_OPTIONS;
		}

		loadArtDefineOptions();

		return () => {
			cancelled = true;
		};
	});

	function resetInteractiveState() {
		const defaults = preview?.formDefaults || {};
		const sharedColors = get(civIconPreferences);

		let draft;
		try { draft = JSON.parse(sessionStorage.getItem(starterDraftKey)); } catch { /* Storage is optional. */ }
		const sharedDds = draft ? null : get(ddsPreferences);
		explicitIds = draft?.ids || {};
		scaffoldCivilizationName = draft?.civ ?? defaults.civilizationName ?? "Shambhala";
		scaffoldLeaderName = draft?.leader ?? defaults.leaderName ?? "Maitreya";
		scaffoldPrimaryUniqueUnitName = draft?.unit ?? defaults.primaryUniqueUnitName ?? "";
		scaffoldSecondUniqueType = draft?.kind ?? defaults.secondUniqueType ?? "building";
		scaffoldSecondUniqueName = draft?.second ?? defaults.secondUniqueName ?? "";

		namingCivilizationType = defaults.civilizationType || "CIVILIZATION_SHAMBHALA";
		namingCityList = Array.isArray(defaults.cityNames) ? defaults.cityNames.join("\n") : defaults.cityNames || "Kalapa";
		namingSpyList = Array.isArray(defaults.spyNames) ? defaults.spyNames.join("\n") : defaults.spyNames || "Lhamo";
		leaderType = defaults.leaderType || "LEADER_MAITREYA";
		leaderPersonalityValues = createValueMap(LEADER_PERSONALITY_FIELDS, defaults.personality);
		leaderMajorBiasValues = createValueMap(LEADER_MAJOR_APPROACH_FIELDS, defaults.majorBiases);
		leaderMinorBiasValues = createValueMap(LEADER_MINOR_APPROACH_FIELDS, defaults.minorBiases);
		leaderFlavorValues = createLeaderFlavorMap(defaults.flavorValues, defaults.flavorLines);
		artCivilizationName = scaffoldCivilizationName;
		artLeaderName = scaffoldLeaderName;
		artPrimaryColor = sharedColors?.primaryColor || "#1f4f99";
		artSecondaryColor = sharedColors?.iconColor || "#f4de9a";
		artPrimaryColorHexInput = artPrimaryColor;
		artSecondaryColorHexInput = artSecondaryColor;
		artIconAtlasRows = String(defaults.iconAtlasRows || sharedDds?.atlasRows || 2);
		artIconAtlasCols = String(defaults.iconAtlasCols || sharedDds?.atlasCols || 2);
		artIconAtlasSizes = Array.isArray(sharedDds?.atlasSelectedSizes) && sharedDds.atlasSelectedSizes.length ? sharedDds.atlasSelectedSizes.join(", ") : DEFAULT_ICON_ATLAS_SIZES.join(", ");
		artAlphaAtlasSizes = Array.isArray(defaults.alphaAtlasSizes) ? defaults.alphaAtlasSizes.join(", ") : DEFAULT_ALPHA_ATLAS_SIZES.join(", ");
		artUnitFlagAtlasSizes = Array.isArray(defaults.unitFlagAtlasSizes) ? defaults.unitFlagAtlasSizes.join(", ") : DEFAULT_UNIT_FLAG_ATLAS_SIZES.join(", ");
		const identity = buildArtBundleIdentity();
		artPeaceTrackFile = defaults.peaceTrackFile || `${identity.fileStem}_Peace`;
		artWarTrackFile = defaults.warTrackFile || `${identity.fileStem}_War`;
		artIncludeUiAtlas = defaults.includeUiAtlas === true;
		artUiAtlasSizes = Array.isArray(defaults.uiAtlasSizes) ? defaults.uiAtlasSizes.join(", ") : "45, 64";
		artIncludeUnitArt = defaults.includeUnitArt !== false;
		artUnitName = draft?.unit ?? defaults.unitName ?? "Lotus Guard";
		artUnitBaseArtType = defaults.unitBaseArtType || "ART_DEF_UNIT_WW1_INFANTRY";
		artUnitBaseMemberType = defaults.unitBaseMemberType || "ART_DEF_UNIT_MEMBER_WW1_INFANTRY";
		const starterUnit = buildScaffoldUnitRecord("primary", artUnitName, identity.civSuffix, explicitIds.unit);
		artUnitModelFile = draft ? `${stripPrefix(starterUnit.type, "UNIT_").toLowerCase()}.fxsxml` : defaults.unitModelFile || "shambhala_lotus_guard.fxsxml";
		artUnitStrategicAsset = defaults.unitStrategicAsset || `${identity.civStem}_UnitFlagAtlas_128.dds`;
		artIncludeLandmarkArt = defaults.includeLandmarkArt === true;
		artLandmarkKind = defaults.landmarkKind || "improvement";
		artLandmarkName = defaults.landmarkName || "Lotus Sanctuary";
		artLandmarkModelFile = defaults.landmarkModelFile || "shambhala_lotus_sanctuary.fxsxml";
		artLandmarkStrategicAsset = defaults.landmarkStrategicAsset || "shambhala_lotus_sanctuary_sref.dds";
		artLandmarkScale = String(defaults.landmarkScale || "0.12");
	}

	$effect(() => {
		if (!isInteractiveCivScaffold || lastPreviewKey !== previewKey) return;
		const draft = JSON.stringify({ civ: scaffoldCivilizationName, leader: scaffoldLeaderName, unit: scaffoldPrimaryUniqueUnitName,
			kind: scaffoldSecondUniqueType, second: scaffoldSecondUniqueName, ids: explicitIds });
		try { sessionStorage.setItem(starterDraftKey, draft); } catch { /* Storage is optional. */ }
	});

	function updateArtColorFromPicker(which, value) {
		const fallback = which === "primary" ? "#1f4f99" : "#f4de9a";
		const normalized = normalizeHexColorValue(value, fallback);
		if (which === "primary") {
			artPrimaryColor = normalized;
			artPrimaryColorHexInput = normalized;
			return;
		}
		artSecondaryColor = normalized;
		artSecondaryColorHexInput = normalized;
	}

	function updateArtColorFromHex(which, draft) {
		if (which === "primary") {
			artPrimaryColorHexInput = draft;
			const parsed = parseHexColorValue(draft);
			if (parsed) {
				artPrimaryColor = parsed;
			}
			return;
		}
		artSecondaryColorHexInput = draft;
		const parsed = parseHexColorValue(draft);
		if (parsed) {
			artSecondaryColor = parsed;
		}
	}

	function resetArtColorDraft(which) {
		if (which === "primary") {
			artPrimaryColorHexInput = artPrimaryColorDisplay.hex;
			return;
		}
		artSecondaryColorHexInput = artSecondaryColorDisplay.hex;
	}

	function createValueMap(definitions, overrides = {}) {
		return Object.fromEntries(definitions.map((definition) => [definition.key, normalizeRangeInteger(overrides?.[definition.key], definition.defaultValue)]));
	}

	function parseIntegerList(value, fallback = []) {
		const parsed = String(value || "")
			.split(",")
			.map((entry) => Number.parseInt(entry.trim(), 10))
			.filter((entry) => Number.isFinite(entry) && entry > 0);
		return parsed.length ? parsed : fallback;
	}

	function getSchemaRowValues(schema, tableName, columnName) {
		const table = schema?.tables?.find((entry) => entry.name === tableName);
		if (!table?.rows?.length) {
			return [];
		}

		return table.rows
			.map((row) => row?.[columnName])
			.filter((value, index, values) => typeof value === "string" && value && values.indexOf(value) === index)
			.sort((left, right) => left.localeCompare(right));
	}

	function hexToRgbFraction(color, fallback = "#000000") {
		const normalized = String(color || fallback)
			.trim()
			.replace(/^#/, "");
		const expanded =
			normalized.length === 3
				? normalized
						.split("")
						.map((part) => `${part}${part}`)
						.join("")
				: normalized;
		if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
			return hexToRgbFraction(fallback, "#000000");
		}

		const value = Number.parseInt(expanded, 16);
		return {
			red: Number((((value >> 16) & 255) / 255).toFixed(2)),
			green: Number((((value >> 8) & 255) / 255).toFixed(2)),
			blue: Number(((value & 255) / 255).toFixed(2)),
		};
	}

	function rgbFractionToHsl({ red, green, blue }) {
		const max = Math.max(red, green, blue);
		const min = Math.min(red, green, blue);
		const lightness = (max + min) / 2;
		const delta = max - min;

		if (delta === 0) {
			return { hue: 0, saturation: 0, lightness: Math.round(lightness * 100) };
		}

		const saturation = delta / (1 - Math.abs(2 * lightness - 1));
		let hue;

		if (max === red) {
			hue = ((green - blue) / delta) % 6;
		} else if (max === green) {
			hue = (blue - red) / delta + 2;
		} else {
			hue = (red - green) / delta + 4;
		}

		return {
			hue: Math.round((hue * 60 + 360) % 360),
			saturation: Math.round(saturation * 100),
			lightness: Math.round(lightness * 100),
		};
	}

	function parseHexColorValue(value) {
		const normalized = String(value || "")
			.trim()
			.replace(/^#/, "");
		if (!normalized) {
			return null;
		}
		const expanded =
			normalized.length === 3
				? normalized
						.split("")
						.map((part) => `${part}${part}`)
						.join("")
				: normalized;
		if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
			return null;
		}
		return `#${expanded.toLowerCase()}`;
	}

	function normalizeHexColorValue(value, fallback = "#000000") {
		return parseHexColorValue(value) || parseHexColorValue(fallback) || "#000000";
	}

	function buildArtColorDisplay(value, fallback) {
		const hex = normalizeHexColorValue(value, fallback);
		const rgb = hexToRgbFraction(hex, fallback);
		const hsl = rgbFractionToHsl(rgb);
		return {
			hex,
			rgb: `rgb(${Math.round(rgb.red * 255)}, ${Math.round(rgb.green * 255)}, ${Math.round(rgb.blue * 255)})`,
			hsl: `hsl(${hsl.hue} ${hsl.saturation}% ${hsl.lightness}%)`,
		};
	}

	function parseNameList(value) {
		return String(value ?? "")
			.split(/\r?\n/g)
			.map((line) => line.trim())
			.filter(Boolean);
	}

	function normalizeRangeInteger(value, fallback, min = 0, max = 10) {
		const parsed = Number.parseInt(value, 10);
		if (Number.isNaN(parsed)) {
			return fallback;
		}
		return Math.max(min, Math.min(max, parsed));
	}

	function normalizeValueMap(definitions, values) {
		return Object.fromEntries(definitions.map((definition) => [definition.key, normalizeRangeInteger(values?.[definition.key], definition.defaultValue)]));
	}

	function findDuplicates(values) {
		const counts = new Map();
		for (const value of values) {
			counts.set(value, (counts.get(value) || 0) + 1);
		}
		return [...counts.entries()].filter(([, count]) => count > 1).map(([value]) => value);
	}

	function buildScaffoldIdentity() {
		return createScaffoldIdentity(scaffoldCivilizationName, scaffoldLeaderName, explicitIds);
	}

	function buildCivilizationScaffoldArchiveBaseName() {
		const identity = buildScaffoldIdentity();
		return `${identity.fileStem}_Skeleton`;
	}

	function buildCivilizationScaffoldDirectoryEntries(identity) {
		const root = identity.folderName;
		const directories = [
			`${root}/`,
			`${root}/Core/`,
			`${root}/Lua/`,
			`${root}/UI/`,
			`${root}/Audio/`,
			`${root}/Art/`,
			`${root}/Art/Features/`,
			`${root}/Art/Icons/`,
			`${root}/Art/Leaderscene/`,
			`${root}/Art/Maps/`,
			`${root}/Art/Models/`,
		];

		return directories.map((name) => ({ name, content: "" }));
	}

	function buildCivilizationScaffoldZipEntries(identity, primaryUnit, secondaryUnique) {
		const root = identity.folderName;
		return [
			...buildCivilizationScaffoldDirectoryEntries(identity),
			{
				name: `${root}/Core/${identity.fileStem}_GameDefines.sql`,
				content: buildCivilizationScaffoldGameDefinesSql(identity, primaryUnit, secondaryUnique),
			},
			{
				name: `${root}/Core/${identity.fileStem}_GameText.xml`,
				content: buildCivilizationScaffoldGameTextXml(identity, primaryUnit, secondaryUnique),
			},
			{
				name: `${root}/Core/${identity.fileStem}_ArtDefines.sql`,
				content: buildCivilizationScaffoldArtSql(identity, secondaryUnique),
			},
			{
				name: `${root}/Core/${identity.fileStem}_ModSupport.sql`,
				content: buildCivilizationScaffoldModSupportSql(identity),
			},
			{
				name: `${root}/Lua/${identity.fileStem}_Functions.lua`,
				content: buildCivilizationScaffoldLua(identity, primaryUnit, secondaryUnique),
			},
			{
				name: `${root}/Art/Leaderscene/${identity.leaderSceneFile}`,
				content: buildCivilizationScaffoldLeaderSceneXml(identity),
			},
		];
	}

	function buildCityEntry(name, index) {
		const text = String(name ?? "").trim() || `City ${index + 1}`;
		const slug = normalizeIdentifier(text, `CITY_${index + 1}`);
		const tagSuffix = slug.startsWith(`${civilizationSuffix}_`) ? slug : `${civilizationSuffix}_${slug}`;
		return {
			text,
			tag: `TXT_KEY_CITY_NAME_${tagSuffix}`,
		};
	}

	function buildSpyEntry(name, index) {
		const text = String(name ?? "").trim() || `Spy ${index + 1}`;
		return {
			text,
			tag: `TXT_KEY_SPY_NAME_${civilizationSuffix}_${index}`,
		};
	}

	function buildInsertBlock(tableName, columnName, entries) {
		if (!entries.length) {
			return `-- Add ${columnName === "CityName" ? "city" : "spy"} names in the wizard to emit ${tableName} rows.`;
		}

		const lines = [`INSERT INTO ${tableName} (CivilizationType, ${columnName})`, "VALUES"];
		lines.push(entries.map((entry, index) => `\t('${escapeSqlLiteral(normalizedCivilizationType)}', '${escapeSqlLiteral(entry.tag)}')${index === entries.length - 1 ? ";" : ","}`).join("\n"));
		return lines.join("\n");
	}

	function buildInteractiveNamingPackExample() {
		const scaffoldStemLabel = "<Civ_Leader>";
		const textLines = ['<?xml version="1.0" encoding="utf-8" ?>', "<GameData>", "\t<Language_en_US>"];
		if (!cityEntries.length && !spyEntries.length) {
			textLines.push("\t\t<!--City Names-->");
			textLines.push("\t\t<!-- Add names in the generator to emit localization rows. -->");
			textLines.push("\t\t<!--Spy Names-->");
			textLines.push("\t\t<!-- Add names in the generator to emit localization rows. -->");
		} else {
			textLines.push("\t\t<!--City Names-->");
			for (const entry of cityEntries) {
				textLines.push(`\t\t<Row Tag="${escapeXml(entry.tag)}" Text="${escapeXml(entry.text)}" />`);
			}

			textLines.push("\t\t<!--Spy Names-->");
			for (const entry of spyEntries) {
				textLines.push(`\t\t<Row Tag="${escapeXml(entry.tag)}" Text="${escapeXml(entry.text)}" />`);
			}
		}

		textLines.push("\t</Language_en_US>", "</GameData>");

		return {
			...example,
			title: `Interactive ${civilizationSuffix} naming pack`,
			summary: `${cityEntries.length} city names and ${spyEntries.length} spy names for ${normalizedCivilizationType}.`,
			files: [
				{
					label: `${scaffoldStemLabel}_GameDefines.sql`,
					path: `Core/${scaffoldStemLabel}_GameDefines.sql`,
					language: "sql",
					code: [
						"-- City names",
						buildInsertBlock("Civilization_CityNames", "CityName", cityEntries),
						"",
						"-- Spy names",
						buildInsertBlock("Civilization_SpyNames", "SpyName", spyEntries),
					].join("\n"),
					note: "Replace the inserts between the matching CITY NAMES and SPY NAMES markers in GameDefines.sql.",
				},
				{
					label: `${scaffoldStemLabel}_GameText.xml`,
					path: `Core/${scaffoldStemLabel}_GameText.xml`,
					language: "xml",
					code: textLines.join("\n"),
					note: "Copy only the Row elements into the matching CITY NAMES and SPY NAMES blocks inside Language_en_US.",
				},
			],
		};
	}

	function buildCivilizationScaffoldModSupportSql(identity) {
		const templateCivilizationType = "CIVILIZATION_AZTEC";
		return [
			"-- Optional, but recommended, mod support scaffold",
			"-- Civilization_JFD_ColonialCityNames",
			"CREATE TABLE",
			"\tIF NOT EXISTS Civilization_JFD_ColonialCityNames (CivilizationType, ColonyName, LinguisticType);",
			"",
			"INSERT INTO",
			"\tCivilization_JFD_ColonialCityNames (CivilizationType, ColonyName)",
			"VALUES",
			`\t('${identity.civType}', 'TXT_KEY_COLONY_NAME_${identity.civSuffix}_01');`,
			"",
			"-- Civilizations_YnAEMP",
			"CREATE TABLE",
			"\tIF NOT EXISTS Civilizations_YnAEMP (CivilizationType, MapPrefix, X, Y, CapitalName, AltX, AltY, AltCapitalName);",
			"",
			"INSERT INTO",
			"\tCivilizations_YnAEMP (CivilizationType, MapPrefix, X, Y, AltX, AltY, AltCapitalName)",
			"VALUES",
			`\t('${identity.civType}', 'AfriAsiaAust', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'AfricaLarge', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'AfriSouthEuro', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Americas', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Apennine', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Asia', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'BritishIsles', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Caribbean', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Cordiform', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'EarthMk3', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'EastAsia', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'EuroLarge', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'EuroLargeNew', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'GreatestEarth', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'IndianOcean', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Mediterranean', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Mesopotamia', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'NorthAtlantic', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'NorthEastAsia', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'NorthWestEurope', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Orient', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'SouthPacific', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Yagem', 0, 0, null, null, null),`,
			`\t('${identity.civType}', 'Yahem', 0, 0, null, null, null);`,
			"",
			"-- Civilizations_YnAEMPRequestedResources",
			"CREATE TABLE",
			"\tIF NOT EXISTS Civilizations_YnAEMPRequestedResources (CivilizationType, MapPrefix, Req1, Yield1, Req2, Yield2, Req3, Yield3, Req4, Yield4, Req5, Yield5, Req6, Yield6);",
			"",
			"INSERT INTO",
			"\tCivilizations_YnAEMPRequestedResources (CivilizationType, MapPrefix, Req1, Yield1, Req2, Yield2, Req3, Yield3, Req4, Yield4, Req5, Yield5, Req6, Yield6)",
			"SELECT",
			`\t'${identity.civType}',`,
			"\tMapPrefix,",
			"\tReq1,",
			"\tYield1,",
			"\tReq2,",
			"\tYield2,",
			"\tReq3,",
			"\tYield3,",
			"\tReq4,",
			"\tYield4,",
			"\tReq5,",
			"\tYield5,",
			"\tReq6,",
			"\tYield6",
			"FROM",
			"\tCivilizations_YnAEMPRequestedResources",
			"WHERE",
			`\tCivilizationType = '${templateCivilizationType}';`,
			"",
			"-- Civilization_JFD_CultureTypes",
			"CREATE TABLE",
			"\tIF NOT EXISTS Civilization_JFD_CultureTypes (CivilizationType, CultureType, SubCultureType, ArtDefineTag, DecisionsTag, DefeatScreenEarlyTag, DefeatScreenMidTag, DefeatScreenLateTag, IdealsTag, SplashScreenTag, SoundtrackTag, UnitDialogueTag);",
			"",
			"INSERT INTO",
			"\tCivilization_JFD_CultureTypes (CivilizationType, CultureType, SplashScreenTag, SoundtrackTag)",
			"VALUES",
			`\t('${identity.civType}', 'JFD_Himalayan', 'JFD_Himalayan', 'JFD_Himalayan');`,
			"",
			"-- Civilization_JFD_Governments",
			"CREATE TABLE",
			"\tIF NOT EXISTS Civilization_JFD_Governments (CivilizationType, GovernmentType, Weight);",
			"",
			"INSERT INTO",
			"\tCivilization_JFD_Governments (CivilizationType, GovernmentType, Weight)",
			"VALUES",
			`\t('${identity.civType}', 'GOVERNMENT_JFD_MONARCHY', 80);`,
			"",
			"-- Civilization_Religions",
			"UPDATE Civilization_Religions",
			"SET",
			"\tReligionType = 'RELIGION_VAJRAYANA'",
			"WHERE",
			`\tCivilizationType = '${identity.civType}'`,
			"\tAND EXISTS (",
			"\t\tSELECT",
			"\t\t\t*",
			"\t\tFROM",
			"\t\t\tReligions",
			"\t\tWHERE",
			"\t\t\tType = 'RELIGION_VAJRAYANA'",
			"\t);",
		].join("\n");
	}

	function buildArtBundleIdentity() {
		const civilizationName = normalizeDisplayName(artCivilizationName, "Shambhala");
		const leaderName = normalizeDisplayName(artLeaderName, "Maitreya");
		const identity = createScaffoldIdentity(civilizationName, leaderName, explicitIds);
		const { civSuffix } = identity;
		return {
			...identity,
			uiAtlas: `${civSuffix}_UI_ATLAS`,
		};
	}

	function buildArtUnitRecord(identity) {
		const displayName = normalizeDisplayName(artUnitName, "Lotus Guard");
		const { type: unitType } = buildScaffoldUnitRecord("primary", displayName, identity.civSuffix, explicitIds.unit);
		const suffix = stripPrefix(unitType, "UNIT_");
		return {
			displayName,
			unitType,
			artDefType: `ART_DEF_UNIT_${suffix}`,
			memberType: `ART_DEF_UNIT_MEMBER_${suffix}`,
			baseArtType: normalizeIdentifier(artUnitBaseArtType, "ART_DEF_UNIT_CUSTOM_BASE"),
			baseMemberType: normalizeIdentifier(artUnitBaseMemberType, "ART_DEF_UNIT_MEMBER_CUSTOM_BASE"),
			modelFile: normalizeDisplayName(artUnitModelFile, "custom_unit.fxsxml"),
			strategicAsset: normalizeDisplayName(artUnitStrategicAsset, "Custom_UnitFlagAtlas_128.dds"),
		};
	}

	function buildArtLandmarkRecord() {
		const displayName = normalizeDisplayName(artLandmarkName, "Lotus Sanctuary");
		const suffix = normalizeIdentifier(displayName, "CUSTOM_LANDMARK");
		return {
			displayName,
			kind: artLandmarkKind === "feature" ? "feature" : "improvement",
			type: artLandmarkKind === "feature" ? `ART_DEF_FEATURE_${suffix}` : `ART_DEF_IMPROVEMENT_${suffix}`,
			modelFile: normalizeDisplayName(artLandmarkModelFile, "custom_landmark.fxsxml"),
			strategicAsset: normalizeDisplayName(artLandmarkStrategicAsset, "custom_landmark_sref.dds"),
			scale: Number.parseFloat(artLandmarkScale) || 0.12,
		};
	}

	function buildArtIdentitySql(identity) {
		const primary = hexToRgbFraction(artPrimaryColor, "#1f4f99");
		const secondary = hexToRgbFraction(artSecondaryColor, "#f4de9a");
		const iconSizes = parseIntegerList(artIconAtlasSizes, DEFAULT_ICON_ATLAS_SIZES);
		const alphaSizes = parseIntegerList(artAlphaAtlasSizes, DEFAULT_ALPHA_ATLAS_SIZES);
		const unitFlagSizes = parseIntegerList(artUnitFlagAtlasSizes, DEFAULT_UNIT_FLAG_ATLAS_SIZES);
		const uiSizes = parseIntegerList(artUiAtlasSizes, [45, 64]);
		const atlasRows = Math.max(1, Number.parseInt(artIconAtlasRows, 10) || 2);
		const atlasCols = Math.max(1, Number.parseInt(artIconAtlasCols, 10) || 2);
		const lines = [
			leaderMusicSql(identity, artPeaceTrackFile, artWarTrackFile),
			"",
			"-- Colors",
			"INSERT INTO",
			"\tColors (Type, Red, Green, Blue, Alpha)",
			"VALUES",
			`\t('${identity.secondaryColor}', ${primary.red}, ${primary.green}, ${primary.blue}, 1),`,
			`\t('${identity.primaryColor}', ${secondary.red}, ${secondary.green}, ${secondary.blue}, 1);`,
			"",
			"-- PlayerColors",
			"INSERT INTO",
			"\tPlayerColors (Type, PrimaryColor, SecondaryColor, TextColor)",
			"VALUES",
			`\t('${identity.playerColor}', '${identity.primaryColor}', '${identity.secondaryColor}', 'COLOR_PLAYER_WHITE_TEXT');`,
			"",
			"-- IconTextureAtlases",
			"-- Load GameDefines.sql first: the flag sheet width follows the registered unit flag offsets.",
			"INSERT INTO",
			"\tIconTextureAtlases (Atlas, IconSize, Filename, IconsPerRow, IconsPerColumn)",
			"VALUES",
		];

		const atlasRowsSql = [
			...alphaSizes.map(size => atlasRow(identity, identity.alphaAtlas, "AlphaAtlas", size, 1, 1)),
			...iconSizes.map(size => atlasRow(identity, identity.iconAtlas, "IconAtlas", size, atlasCols, atlasRows)),
			...unitFlagSizes.map((size) => unitFlagAtlasRow(identity, size)),
			...(artIncludeUiAtlas ? uiSizes.map((size) => `\t('${identity.uiAtlas}', ${size}, '${identity.fileStem}_UIAtlas_${size}.dds', 1, 1)`) : []),
		];
		lines.push(`${atlasRowsSql.map((row, index) => `${row}${index === atlasRowsSql.length - 1 ? ";" : ","}`).join("\n")}`);
		return lines.join("\n");
	}


	function buildArtBundleSql(identity, unit, landmark) {
		return [buildArtIdentitySql(identity), ...(artIncludeUnitArt ? [buildArtUnitSql(unit)] : []), ...(artIncludeLandmarkArt ? [buildArtLandmarkSql(landmark)] : [])].join("\n\n");
	}

	function buildInteractiveArtBundleExample() {
		const identity = buildArtBundleIdentity();
		const unit = buildArtUnitRecord(identity);
		const landmark = buildArtLandmarkRecord();
		return {
			...example,
			title: `Interactive ${identity.civilizationName} art bundle`,
			summary: `Starter-aligned ArtDefines output for ${identity.civilizationName}, with shared colors${artIncludeUnitArt ? `, ${unit.displayName} unit art` : ""}${artIncludeLandmarkArt ? `, and ${landmark.displayName} ${landmark.kind} art` : ""}.`,
			files: [
				{
					label: "<Civ_Leader>_ArtDefines.sql",
					path: "Core/<Civ_Leader>_ArtDefines.sql",
					language: "sql",
					code: Object.values(artErrors).some(Boolean) ? "-- Complete the highlighted fields to generate ArtDefines.sql." : buildArtBundleSql(identity, unit, landmark),
					note: "Replace the Starter's ArtDefines.sql with this file and load it after GameDefines.sql.",
				},
			],
		};
	}

	function buildCivilizationScaffoldLua(identity, primaryUnit, secondaryUnique) {
		const primaryUniqueComment = `${primaryUnit.displayName} unique unit`;
		const secondaryUniqueComment = `${secondaryUnique.displayName} ${secondaryUnique.kind} unique`;
		const uniqueLines = [
			`local civilizationType = GameInfoTypes.${identity.civType}`,
			`local leaderType = GameInfoTypes.${identity.leaderType}`,
			`local traitType = GameInfoTypes.${identity.traitType}`,
			`local primaryUniqueUnitType = GameInfoTypes.${primaryUnit.type}`,
		];

		if (secondaryUnique?.kind === "unit") {
			uniqueLines.push(`local secondaryUniqueUnitType = GameInfoTypes.${secondaryUnique.type}`);
		} else if (secondaryUnique?.kind === "building") {
			uniqueLines.push(`local secondaryUniqueBuildingType = GameInfoTypes.${secondaryUnique.type}`);
		} else if (secondaryUnique?.kind === "improvement") {
			uniqueLines.push(`local secondaryUniqueImprovementType = GameInfoTypes.${secondaryUnique.type}`);
			uniqueLines.push(`local secondaryUniqueBuildType = GameInfoTypes.${secondaryUnique.buildType}`);
		}

		return [
			"-- Utility function to check if player has trait",
			"function HasTrait(player, traitID)",
			"\tif Player.HasTrait then",
			"\t\treturn player:HasTrait(traitID)",
			"\telse",
			"\t\tlocal leaderRow = GameInfo.Leaders[player:GetLeaderType()]",
			"\t\tlocal leaderTypeName = leaderRow and leaderRow.Type",
			"\t\tlocal traitTypeName = GameInfo.Traits[traitID] and GameInfo.Traits[traitID].Type",
			"\t\tif leaderTypeName and traitTypeName then",
			'\t\t\tfor row in GameInfo.Leader_Traits("LeaderType = \'" .. leaderTypeName .. "\' AND TraitType = \'" .. traitTypeName .. "\'") do',
			"\t\t\t\treturn true",
			"\t\t\tend",
			"\t\tend",
			"\tend",
			"\treturn false",
			"end",
			"",
			...uniqueLines,
			"",
			"local function isActive(player)",
			"\treturn player and player:IsAlive() and player:GetCivilizationType() == civilizationType",
			"end",
			"",
			"local function isTraitActive(player)",
			"\treturn player and HasTrait(player, traitType)",
			"end",
			"",
			"-- TODO: Add the civilization ability logic here.",
			`-- TODO: Add the ${primaryUniqueComment} hooks here.`,
			secondaryUnique ? `-- TODO: Add the ${secondaryUniqueComment} hooks here.` : "-- TODO: Add a second unique later if the design changes.",
			"",
			"GameEvents.PlayerDoTurn.Add(function(iPlayer)",
			"\tlocal player = Players[iPlayer]",
			"\tif not isActive(player) or not isTraitActive(player) then",
			"\t\treturn",
			"\tend",
			"",
			"\t-- Placeholder execution point for UA logic.",
			"end)",
		].join("\n");
	}

	function buildCivilizationScaffoldLeaderSceneXml(identity) {
		return `<LeaderScene FallbackImage="${escapeXml(identity.leaderFallbackImage)}"/>`;
	}

	function buildInteractiveCivilizationScaffoldExample() {
		const identity = buildScaffoldIdentity();
		const primaryUnit = buildScaffoldUnitRecord("primary", scaffoldPrimaryUniqueUnitName, identity.civSuffix, explicitIds.unit);
		const secondaryUnique = buildScaffoldSecondaryUnique(identity, scaffoldSecondUniqueType, scaffoldSecondUniqueName, explicitIds.second);
		const secondarySummary = `${secondaryUnique.kind}: ${secondaryUnique.displayName}`;
		const root = identity.folderName;
		const gameDefinesCode = buildCivilizationScaffoldGameDefinesSql(identity, primaryUnit, secondaryUnique);
		const gameTextCode = buildCivilizationScaffoldGameTextXml(identity, primaryUnit, secondaryUnique);
		const artDefinesCode = buildCivilizationScaffoldArtSql(identity, secondaryUnique);
		const modSupportCode = buildCivilizationScaffoldModSupportSql(identity);
		const luaCode = buildCivilizationScaffoldLua(identity, primaryUnit, secondaryUnique);

		return {
			...example,
			title: `${identity.civilizationName} starter bundle`,
			summary: `${identity.civType} with one mandatory unique unit${secondaryUnique ? ` plus one ${secondaryUnique.kind}` : ""}, packaged as a starter ZIP.`,
			zipEntries: buildCivilizationScaffoldZipEntries(identity, primaryUnit, secondaryUnique),
			files: [
				{
					label: `${identity.fileStem}_GameDefines.sql`,
					path: `${root}/Core/${identity.fileStem}_GameDefines.sql`,
					language: "sql",
					code: gameDefinesCode,
					note: "Core civ shell, leader and trait joins, naming lists, and unique row scaffolding.",
				},
				{
					label: `${identity.fileStem}_GameText.xml`,
					path: `${root}/Core/${identity.fileStem}_GameText.xml`,
					language: "xml",
					code: gameTextCode,
					note: "Includes your civilization, leader, and unique names. Fill in the history, ability text, and city and spy lists.",
				},
				{
					label: `${identity.fileStem}_ArtDefines.sql`,
					path: `${root}/Core/${identity.fileStem}_ArtDefines.sql`,
					language: "sql",
					code: artDefinesCode,
					note: "Placeholder colors and icon atlas registration matching the expected DDS filenames.",
				},
				{
					label: `${identity.fileStem}_ModSupport.sql`,
					path: `${root}/Core/${identity.fileStem}_ModSupport.sql`,
					language: "sql",
					code: modSupportCode,
					note: "Reserved compatibility file for YnAEMP, RtP, CulDiv, or other ecosystem-specific support later.",
				},
				{
					label: `${identity.fileStem}_Functions.lua`,
					path: `${root}/Lua/${identity.fileStem}_Functions.lua`,
					language: "lua",
					code: luaCode,
					note: "Starter Lua shell with civ, leader, trait, and unique references plus active civ safety checks.",
				},
			],
			preview: {
				...preview,
				steps: [
					{
						title: "Civilization identity",
						copy: "Set the civ and leader names that drive the generated keys.",
						fields: [
							{ label: "Civilization name", value: identity.civilizationName },
							{ label: "Leader name", value: identity.leaderName },
						],
					},
					{
						title: "Unique loadout",
						copy: "Pick the mandatory unique unit and the optional second unique.",
						fields: [
							{ label: "Primary unique", value: `Unit: ${primaryUnit.displayName}` },
							{ label: "Second unique", value: secondarySummary },
						],
					},
					{
						title: "Output bundle",
						copy: "Emit the base file tree and package it as a ZIP download.",
						fields: [
							{ label: "Root folder", value: root },
							{ label: "Archive name", value: `${buildCivilizationScaffoldArchiveBaseName()}.zip` },
						],
					},
				],
			},
		};
	}

	function createLeaderFlavorMap(overrides = {}, legacyLines = []) {
		const normalizedOverrides = { ...(overrides || {}) };

		if (Array.isArray(legacyLines)) {
			for (const rawLine of legacyLines) {
				const match = String(rawLine || "")
					.trim()
					.match(/^([A-Za-z0-9_]+)\s*[:=]\s*(-?\d+)$/);
				if (!match) {
					continue;
				}
				normalizedOverrides[normalizeKey(match[1], "FLAVOR_", "CUSTOM")] = match[2];
			}
		}

		return createValueMap(LEADER_FLAVOR_FIELDS, normalizedOverrides);
	}

	function titleFromKey(value) {
		return String(value || "")
			.split("_")
			.filter(Boolean)
			.map((part) => part.charAt(0) + part.slice(1).toLowerCase())
			.join(" ");
	}

	function buildInteractiveLeaderExample() {
		return {
			...example,
			title: `Interactive ${normalizedLeaderType} CPU values`,
			summary: `Personality, diplomatic approaches, and ${LEADER_FLAVOR_FIELDS.length} flavor weights for ${normalizedLeaderType}.`,
			files: [
				{
					...example.files[0],
					code: leaderProfileSql(normalizedLeaderType, leaderTuning),
				},
			],
		};
	}

	function buildStepValidationMap() {
		if (isInteractiveCivScaffold) {
			return {
				"Civilization identity": [
					...(!String(scaffoldCivilizationName || "").trim() ? ["Enter a civilization name."] : []),
					...(!String(scaffoldLeaderName || "").trim() ? ["Enter a leader name."] : []),
				],
				"Unique loadout": [
					...(!String(scaffoldPrimaryUniqueUnitName || "").trim() ? ["Enter a primary unique unit name."] : []),
					...(!String(scaffoldSecondUniqueName || "").trim() ? ["Enter a name for the selected second unique."] : []),
				],
				"Output bundle": ["ZIP includes the skeleton files only."],
			};
		}

		if (isInteractiveArtBundle) {
			return {
				"Identity assets": [
					...(!String(artCivilizationName || "").trim() ? ["Enter a civilization name."] : []),
					...(!String(artLeaderName || "").trim() ? ["Enter a leader name."] : []),
					...(parseIntegerList(artIconAtlasSizes, []).length ? [] : ["Add at least one icon atlas size."]),
					...(parseIntegerList(artAlphaAtlasSizes, []).length ? [] : ["Add at least one alpha atlas size."]),
					...(parseIntegerList(artUnitFlagAtlasSizes, []).length ? [] : ["Add at least one unit flag atlas size."]),
					...(artIncludeUiAtlas && !parseIntegerList(artUiAtlasSizes, []).length ? ["Add at least one UI atlas size or disable the UI atlas rows."] : []),
				],
				"Leader audio": [
					...(!String(artPeaceTrackFile || "").trim() ? ["Enter a peace track filename."] : []),
					...(!String(artWarTrackFile || "").trim() ? ["Enter a war track filename."] : []),
				],
				"Unit art": artIncludeUnitArt
					? [
							...(!String(artUnitName || "").trim() ? ["Enter a unit display name."] : []),
							...(!String(artUnitBaseArtType || "").trim() ? ["Enter a base unit art define to clone from."] : []),
							...(!String(artUnitBaseMemberType || "").trim() ? ["Enter a base unit member art define to clone from."] : []),
							...(!String(artUnitModelFile || "").trim() ? ["Enter the unit model filename."] : []),
							...(!String(artUnitStrategicAsset || "").trim() ? ["Enter the unit strategic-view asset filename."] : []),
						]
					: ["Unit art clone disabled; only identity, atlas, and audio rows will be generated."],
				"Landmark / feature art": artIncludeLandmarkArt
					? [
							...(!String(artLandmarkName || "").trim() ? ["Enter a landmark or feature display name."] : []),
							...(!String(artLandmarkModelFile || "").trim() ? ["Enter the landmark or feature model filename."] : []),
							...(!String(artLandmarkStrategicAsset || "").trim() ? ["Enter the landmark or feature strategic-view asset filename."] : []),
						]
					: ["Landmark or feature rows disabled; unit and identity rows only."],
			};
		}

		if (!isInteractiveNamingPack) {
			if (!isInteractiveLeaderBuilder) {
				return {};
			}

			return {
				"Leader Name": [...(!String(leaderType || "").trim() ? ["Enter a Leader Name."] : [])],
				"Leader Personality": [],
				"Approach Biases": [],
				"Flavor Priorities": [],
			};
		}

		return {
			"Civilization identity": [...(!String(namingCivilizationType || "").trim() ? ["Enter a civilization type."] : [])],
			"City list": [
				...(!cityEntries.length ? ["Add at least one city name."] : []),
				...(cityEntries.length > 0 && cityEntries.length < 30 ? ["Aim for at least 30 city names so the civ has enough coverage across longer games."] : []),
				...(duplicateCityTags.length ? [`Duplicate city tags: ${duplicateCityTags.join(", ")}.`] : []),
			],
			"Spy list": [
				...(!spyEntries.length ? ["Add at least one spy name."] : []),
				...(spyEntries.length > 0 && spyEntries.length < 10 ? ["Add at least 10 spy names. Civ V can break if the civ runs out of spy names."] : []),
				...(duplicateSpyTags.length ? [`Duplicate spy tags: ${duplicateSpyTags.join(", ")}.`] : []),
			],
		};
	}
</script>

{#snippet starterName(key, label, placeholder, name, setName)}
	{@const manual = needsExplicitId(name)}
	{@const error = isInteractiveArtBundle ? artErrors[key] : scaffoldErrors[key]}
	<div class="wizard-form-field">
		<label for="{formId}-{key}-name">{label}</label>
		<input id="{formId}-{key}-name" type="text" value={name} {placeholder} oninput={e => { delete explicitIds[key]; setName(e.currentTarget.value); }}
			aria-invalid={!manual && !!error} aria-describedby={!manual && error ? `${formId}-${key}-error` : undefined} />
		{#if manual}
			<label for="{formId}-{key}-id">{label} database ID</label>
			<input id="{formId}-{key}-id" type="text" value={explicitIds[key] ?? ""} oninput={e => explicitIds[key] = e.currentTarget.value}
				spellcheck="false" required aria-invalid={!!error} aria-describedby={error ? `${formId}-${key}-error` : undefined} />
		{/if}
		{#if error}<small id="{formId}-{key}-error" class="field-error">{error}</small>{/if}
	</div>
{/snippet}

<div class="wizard-example-preview">
	{#if preview?.steps?.length}
		<section class="wizard-intake-preview" aria-label="Sample wizard inputs">
			<div class="wizard-preview-steps" class:wizard-preview-steps--leader-builder={isInteractiveLeaderBuilder} class:wizard-preview-steps--art-bundle={isInteractiveArtBundle}>
				{#each preview.steps as step, index (`${example.title}-${step.title}-${index}`)}
					<article
						class={`wizard-preview-step ${isInteractiveLeaderBuilder && step.title === "Leader Name" ? "wizard-preview-step--leader-key" : ""} ${isInteractiveLeaderBuilder && step.title === "Leader Personality" ? "wizard-preview-step--leader-personality" : ""} ${isInteractiveLeaderBuilder && step.title === "Approach Biases" ? "wizard-preview-step--leader-approach" : ""} ${isInteractiveLeaderBuilder && step.title === "Flavor Priorities" ? "wizard-preview-step--leader-flavors" : ""} ${isInteractiveArtBundle && step.title === "Identity assets" ? "wizard-preview-step--art-identity" : ""} ${isInteractiveArtBundle && step.title === "Leader audio" ? "wizard-preview-step--art-audio" : ""} ${isInteractiveArtBundle && step.title === "Unit art" ? "wizard-preview-step--art-unit" : ""} ${isInteractiveArtBundle && step.title === "Landmark / feature art" ? "wizard-preview-step--art-landmark" : ""}`}
					>
						<div class="wizard-preview-step-head inline half flex-wrap">
							<span class="wizard-preview-step-index">Step {index + 1}</span>
							<strong>{step.title}</strong>
						</div>

						<!-- {#if step.copy}
							<p>{step.copy}</p>
						{/if} -->

						{#if isInteractiveCivScaffold && step.title === "Civilization identity"}
							<div class="wizard-form-grid wizard-form-grid--scaffold-identity">
								{@render starterName("civ", "Civilization name", "Shambhala", scaffoldCivilizationName, value => scaffoldCivilizationName = value)}
								{@render starterName("leader", "Leader name", "Maitreya", scaffoldLeaderName, value => scaffoldLeaderName = value)}
							</div>
						{:else if isInteractiveCivScaffold && step.title === "Unique loadout"}
							<div class="wizard-form-grid wizard-form-grid--scaffold-uniques">
								{@render starterName("unit", "Unique Unit", "", scaffoldPrimaryUniqueUnitName, value => scaffoldPrimaryUniqueUnitName = value)}
								<label class="wizard-form-field">
									<span>Second Unique</span>
									<select bind:value={scaffoldSecondUniqueType}>
										{#each SCAFFOLD_SECOND_UNIQUE_OPTIONS as option (option.value)}
											<option value={option.value}>{option.label}</option>
										{/each}
									</select>
								</label>
								{@render starterName("second", "Second Unique Name", "", scaffoldSecondUniqueName, value => scaffoldSecondUniqueName = value)}
							</div>
						{:else if isInteractiveCivScaffold && step.title === "Output bundle"}
							<div class="wizard-form-grid wizard-form-grid--scaffold-output">
								<label class="wizard-form-field">
									<span>Root folder</span>
									<input type="text" value={buildScaffoldIdentity().folderName} readonly />
								</label>
								<label class="wizard-form-field">
									<span>Archive name</span>
									<input type="text" value={`${buildCivilizationScaffoldArchiveBaseName()}.zip`} readonly />
								</label>
							</div>
						{:else if isInteractiveNamingPack && step.title === "Civilization identity"}
							<div class="wizard-form-grid">
								<label class="wizard-form-field">
									<span>Civilization type</span>
									<input type="text" bind:value={namingCivilizationType} placeholder="CIVILIZATION_SHAMBHALA" />
								</label>
							</div>
						{:else if isInteractiveNamingPack && step.title === "City list"}
							<div class="wizard-form-grid">
								<label class="wizard-form-field wizard-form-field--full">
									<span>One city per line</span>
									<textarea bind:value={namingCityList} rows="6" placeholder="Kalapa&#10;Meru Gate&#10;Lotus Terrace"></textarea>
								</label>
							</div>
						{:else if isInteractiveNamingPack && step.title === "Spy list"}
							<div class="wizard-form-grid">
								<label class="wizard-form-field wizard-form-field--full">
									<span>One spy per line</span>
									<textarea bind:value={namingSpyList} rows="5" placeholder="Tenzin&#10;Pema&#10;Dorje"></textarea>
								</label>
							</div>
						{:else if isInteractiveArtBundle && step.title === "Identity assets"}
							<div class="wizard-form-stack wizard-form-stack--art">
								<div class="wizard-form-section wizard-form-section-inner-panel">
									<strong>Identity</strong>
									<div class="wizard-form-grid wizard-form-grid--art-identity-core">
										{@render starterName("civ", "Civilization name", "Shambhala", artCivilizationName, value => artCivilizationName = value)}
										{@render starterName("leader", "Leader name", "Maitreya", artLeaderName, value => artLeaderName = value)}
									</div>
									<div class="wizard-color-row" style="margin-block-start: 0.5rem">
										<div class="wizard-color-field">
											<label class="wizard-form-field">
												<span>Background color</span>
												<div class="wizard-color-picker-row">
													<div class="wizard-color-swatch-control relative overflow-hidden">
														<input type="color" value={artPrimaryColorDisplay.hex} oninput={(event) => updateArtColorFromPicker("primary", event.currentTarget.value)} />
														<span class="wizard-color-preview" style={`--preview:${artPrimaryColorDisplay.hex}`} aria-hidden="true"></span>
													</div>
													<input
														class="wizard-color-hex-input uppercase"
														type="text"
														value={artPrimaryColorHexInput}
														placeholder="#1f4f99"
														oninput={(event) => updateArtColorFromHex("primary", event.currentTarget.value)}
														onblur={() => resetArtColorDraft("primary")}
													/>
												</div>
											</label>
											<div class="wizard-color-values">
												<span class="wizard-color-value">{artPrimaryColorDisplay.hex.toUpperCase()}</span>
												<span class="wizard-color-value">{artPrimaryColorDisplay.rgb}</span>
												<span class="wizard-color-value">{artPrimaryColorDisplay.hsl}</span>
											</div>
										</div>
										<div class="wizard-color-field">
											<label class="wizard-form-field">
												<span>Icon color</span>
												<div class="wizard-color-picker-row">
													<div class="wizard-color-swatch-control relative overflow-hidden">
														<input
															type="color"
															value={artSecondaryColorDisplay.hex}
															oninput={(event) => updateArtColorFromPicker("secondary", event.currentTarget.value)}
														/>
														<span class="wizard-color-preview" style={`--preview:${artSecondaryColorDisplay.hex}`} aria-hidden="true"></span>
													</div>
													<input
														class="wizard-color-hex-input uppercase"
														type="text"
														value={artSecondaryColorHexInput}
														placeholder="#f4de9a"
														oninput={(event) => updateArtColorFromHex("secondary", event.currentTarget.value)}
														onblur={() => resetArtColorDraft("secondary")}
													/>
												</div>
											</label>
											<div class="wizard-color-values">
												<span class="wizard-color-value">{artSecondaryColorDisplay.hex.toUpperCase()}</span>
												<span class="wizard-color-value">{artSecondaryColorDisplay.rgb}</span>
												<span class="wizard-color-value">{artSecondaryColorDisplay.hsl}</span>
											</div>
										</div>
									</div>
								</div>

								<div class="wizard-form-section wizard-form-section-inner-panel">
									<strong>Atlas setup</strong>
									<div class="wizard-form-grid wizard-form-grid--art-atlases">
										<label class="wizard-form-field">
											<span>Icon atlas rows</span>
											<input type="number" min="1" bind:value={artIconAtlasRows} />
										</label>
										<label class="wizard-form-field">
											<span>Icon atlas columns</span>
											<input type="number" min="1" bind:value={artIconAtlasCols} />
										</label>
										<label class="wizard-form-field">
											<span>Icon atlas sizes</span>
											<input type="text" bind:value={artIconAtlasSizes} placeholder="256, 128, 80, 64, 45, 32" />
										</label>
										<label class="wizard-form-field">
											<span>Alpha atlas sizes</span>
											<input type="text" bind:value={artAlphaAtlasSizes} placeholder="128, 64, 48, 45, 32, 24" />
										</label>
										<label class="wizard-form-field">
											<span>Unit flag sizes</span>
											<input type="text" bind:value={artUnitFlagAtlasSizes} placeholder="32" />
										</label>
									</div>
									<div class="wizard-toggle-card">
										<label class="wizard-toggle-option">
											<input type="checkbox" bind:checked={artIncludeUiAtlas} />
											<span class="wizard-toggle-copy">
												<span class="wizard-toggle-label">Include UI atlas</span>
												<span class="wizard-toggle-help">Add optional UI atlas rows when this civ also needs custom UI button assets.</span>
											</span>
										</label>
									</div>
									{#if artIncludeUiAtlas}
										<div class="wizard-form-grid wizard-form-grid--art-toggle-details">
											<label class="wizard-form-field">
												<span>UI atlas sizes</span>
												<input type="text" bind:value={artUiAtlasSizes} placeholder="45, 64" />
											</label>
										</div>
									{/if}
								</div>
							</div>
						{:else if isInteractiveArtBundle && step.title === "Leader audio"}
							<div class="wizard-form-section wizard-form-section-inner-panel">
								<div class="wizard-form-grid wizard-form-grid--art-audio">
									<label class="wizard-form-field">
										<span>Peace track filename</span>
										<input type="text" bind:value={artPeaceTrackFile} placeholder="Shambhala_Maitreya_Peace" />
									</label>
									<label class="wizard-form-field">
										<span>War track filename</span>
										<input type="text" bind:value={artWarTrackFile} placeholder="Shambhala_Maitreya_War" />
									</label>
								</div>
							</div>
						{:else if isInteractiveArtBundle && step.title === "Unit art"}
							<div class="wizard-form-stack">
								<div class="wizard-toggle-card">
									<label class="wizard-toggle-option">
										<input type="checkbox" bind:checked={artIncludeUnitArt} />
										<span class="wizard-toggle-copy">
											<span class="wizard-toggle-label">Include unit art clone</span>
											<span class="wizard-toggle-help">Turn on the full ArtDefine unit clone chain for one unique unit.</span>
										</span>
									</label>
								</div>
								{#if artIncludeUnitArt}
									<div class="wizard-form-section wizard-form-section-inner-panel">
										<div class="wizard-form-grid wizard-form-grid--art-unit">
											{@render starterName("unit", "Unit display name", "Lotus Guard", artUnitName, value => artUnitName = value)}
											<label class="wizard-form-field">
												<span>Base art define</span>
												<select bind:value={artUnitBaseArtType}>
													{#each artUnitInfoOptions as option (option)}
														<option value={option}>{option}</option>
													{/each}
												</select>
											</label>
											<label class="wizard-form-field">
												<span>Base member art define</span>
												<select bind:value={artUnitBaseMemberType}>
													{#each artUnitMemberInfoOptions as option (option)}
														<option value={option}>{option}</option>
													{/each}
												</select>
											</label>
											<label class="wizard-form-field">
												<span>Model filename</span>
												<input type="text" bind:value={artUnitModelFile} placeholder="shambhala_lotus_guard.fxsxml" />
											</label>
											<label class="wizard-form-field">
												<span>Strategic view asset</span>
												<input type="text" bind:value={artUnitStrategicAsset} placeholder="Shambhala_UnitFlagAtlas_128.dds" />
											</label>
										</div>
									</div>
								{/if}
							</div>
						{:else if isInteractiveArtBundle && step.title === "Landmark / feature art"}
							<div class="wizard-form-stack">
								<div class="wizard-toggle-card">
									<label class="wizard-toggle-option">
										<input type="checkbox" bind:checked={artIncludeLandmarkArt} />
										<span class="wizard-toggle-copy">
											<span class="wizard-toggle-label">Include landmark or feature art</span>
											<span class="wizard-toggle-help">Turn this on only if the civ needs improvement or feature art rows beyond the typical bundle.</span>
										</span>
									</label>
								</div>
								{#if artIncludeLandmarkArt}
									<div class="wizard-form-section wizard-form-section-inner-panel">
										<div class="wizard-form-grid wizard-form-grid--art-landmark">
											<label class="wizard-form-field">
												<span>Landmark kind</span>
												<select bind:value={artLandmarkKind}>
													<option value="improvement">Improvement</option>
													<option value="feature">Feature</option>
												</select>
											</label>
											<label class="wizard-form-field">
												<span>Display name</span>
												<input type="text" bind:value={artLandmarkName} placeholder="Lotus Sanctuary" />
											</label>
											<label class="wizard-form-field">
												<span>Model filename</span>
												<input type="text" bind:value={artLandmarkModelFile} placeholder="shambhala_lotus_sanctuary.fxsxml" />
											</label>
											<label class="wizard-form-field">
												<span>Strategic view asset</span>
												<input type="text" bind:value={artLandmarkStrategicAsset} placeholder="shambhala_lotus_sanctuary_sref.dds" />
											</label>
											<label class="wizard-form-field">
												<span>Scale</span>
												<input type="number" min="0.01" max="5" step="0.01" bind:value={artLandmarkScale} />
											</label>
										</div>
									</div>
								{/if}
							</div>
						{:else if isInteractiveLeaderBuilder && step.title === "Leader Name"}
							<div class="wizard-form-grid wizard-form-grid--leader-key">
								<label class="wizard-form-field wizard-form-field--inline wizard-form-field--leader-key">
									<span>Leader Name</span>
									<input type="text" bind:value={leaderType} placeholder="LEADER_CUSTOM_NAVARCH" />
								</label>
							</div>
						{:else if isInteractiveLeaderBuilder && step.title === "Leader Personality"}
							<div class="wizard-form-grid wizard-form-grid--leader-compact">
								{#each LEADER_PERSONALITY_FIELDS as field (field.key)}
									<label class="wizard-form-field wizard-form-field--inline">
										<span>{field.label}</span>
										<input type="number" min="0" max="10" bind:value={leaderPersonalityValues[field.key]} />
									</label>
								{/each}
							</div>
						{:else if isInteractiveLeaderBuilder && step.title === "Approach Biases"}
							<div class="wizard-form-stack">
								<div class="wizard-form-section">
									<strong>Major civ approaches</strong>
									<div class="wizard-form-grid wizard-form-grid--leader-compact">
										{#each LEADER_MAJOR_APPROACH_FIELDS as field (field.key)}
											<label class="wizard-form-field wizard-form-field--inline">
												<span>{field.label}</span>
												<input type="number" min="0" max="10" bind:value={leaderMajorBiasValues[field.key]} />
											</label>
										{/each}
									</div>
								</div>
								<div class="wizard-form-section">
									<strong>City-state approaches</strong>
									<div class="wizard-form-grid wizard-form-grid--leader-compact">
										{#each LEADER_MINOR_APPROACH_FIELDS as field (field.key)}
											<label class="wizard-form-field wizard-form-field--inline">
												<span>{field.label}</span>
												<input type="number" min="0" max="10" bind:value={leaderMinorBiasValues[field.key]} />
											</label>
										{/each}
									</div>
								</div>
							</div>
						{:else if isInteractiveLeaderBuilder && step.title === "Flavor Priorities"}
							<div class="wizard-form-grid wizard-form-grid--leader-compact wizard-form-grid--leader-flavors">
								{#each LEADER_FLAVOR_FIELDS as field (field.key)}
									<label class="wizard-form-field wizard-form-field--inline">
										<span>{field.label}</span>
										<input type="number" min="0" max="10" bind:value={leaderFlavorValues[field.key]} />
									</label>
								{/each}
							</div>
						{:else}
							<div class="wizard-preview-fields">
								{#each step.fields as field (`${step.title}-${field.label}`)}
									<div class="wizard-preview-field">
										<span class="wizard-preview-field-label">{field.label}</span>
										{#if field.values?.length}
											<div class="wizard-preview-value-list inline half flex-wrap">
												{#each field.values as value (`${field.label}-${value}`)}
													<span class="wizard-preview-value-chip">{value}</span>
												{/each}
											</div>
										{:else}
											<span class="wizard-preview-field-value">{field.value}</span>
										{/if}
									</div>
								{/each}
							</div>
						{/if}

						{#if stepValidationMap[step.title]?.length}
							<ul class="wizard-validation-list">
								{#each stepValidationMap[step.title] as item (`${step.title}-${item}`)}
									<li>{item}</li>
								{/each}
							</ul>
						{/if}
					</article>
				{/each}
			</div>
		</section>
	{/if}

	{#if leaderPlaystyleSummary.length}
		<section class="wizard-analysis-preview" aria-label="Leader behavior summary">
			<div class="wizard-analysis-card">
				<h3 class="wizard-analysis-heading uppercase">How this leader may play</h3>
				<div class="wizard-analysis-topics">
					{#each leaderPlaystyleSummary as topic (topic.title)}
						<div class="wizard-analysis-topic">
							<h4>{topic.title}</h4>
							<p>{topic.text}</p>
						</div>
					{/each}
				</div>
			</div>
		</section>
	{/if}

	{#if isInteractiveCivScaffold}
		<section class="wizard-download-preview" aria-label="Starter download">
			<div class="wizard-download-card">
				<div class="wizard-download-copy">
					<h3>Get started with your new Civilization</h3>
					<p>ZIP export the current civilization bundled with folders and generated core files.</p>
				</div>

				{#if scaffoldDownloadUrl && stockIds && !Object.keys(scaffoldErrors).length}
				<a class="wizard-scaffold-download-link relative" href={scaffoldDownloadUrl} download={scaffoldDownloadName}>
					<div class="wizard-scaffold-download-link-copy">
						<strong>Download Starter ZIP</strong>
						<span class="wizard-scaffold-download-link-meta">{scaffoldDownloadName}</span>
					</div>
				</a>
				{:else}
					<button type="button" disabled>Download Starter ZIP</button>
					<small role="status">{stockLoadFailed ? "Could not load BNW IDs. Reload to try again." : !stockIds ? "Checking BNW IDs..." : "Resolve the highlighted names to download."}</small>
				{/if}
			</div>
		</section>
	{/if}

	<section class="wizard-generated-preview" aria-label="Generated files">
		<SnippetExample example={displayExample} {activeLanguage} showSummary={false} variant="wizard" />
	</section>
</div>

<style>
	.field-error { color: var(--ink, #fff); font-weight: 600; overflow-wrap: anywhere; }
	.wizard-example-preview {
		display: grid;
		gap: 0.75rem;
		--wizard-highlight: var(--wizard-accent-highlight);
		--wizard-strong-highlight: var(--wizard-accent-highlight-strong);
		--wizard-touchpoint-border: color-mix(in oklch, var(--border-color, rgba(255, 255, 255, 0.14)) 72%, oklch(0.56 0.14 301) 28%);
		--wizard-touchpoint-panel: color-mix(in oklch, var(--surface-color, rgba(14, 18, 24, 0.94)) 60%, oklch(0.31 0.06 302) 20%);
	}

	.wizard-intake-preview,
	.wizard-generated-preview {
		display: grid;
		gap: 0.75rem;
		padding-block-start: 1rem;
	}

	.wizard-preview-steps {
		inline-size: 100%;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr));
		align-items: start;
		gap: 1rem;
	}

	.wizard-preview-step-head {
		align-items: baseline;
		gap: 0.45rem;

		& strong {
			color: color-mix(in oklch, white 88%, var(--ink));
			font-size: 0.92rem;
		}
	}

	.wizard-preview-step-index {
		inline-size: fit-content;
		color: var(--muted-ink);
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.12em;
	}

	.wizard-form-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
	}

	.wizard-form-grid--scaffold-identity,
	.wizard-form-grid--scaffold-output {
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.wizard-form-field {
		display: grid;
		gap: 0.35rem;

		& > span {
			color: var(--muted-ink);
			text-transform: uppercase;
			font-size: 0.8rem;
			font-weight: 700;
			letter-spacing: 0.02em;
		}

		& input,
		& select,
		& textarea {
			min-inline-size: 0;
			min-block-size: 3.25rem;
			color: color-mix(in oklch, white 86%, var(--ink));
			font: inherit;
			background: color-mix(in oklch, var(--wizard-touchpoint-panel) 40%, var(--control-bg)) !important;
			border: 1px solid var(--wizard-touchpoint-border);
			border-radius: 0.7rem;
			padding-block: 0.7rem;
			padding-inline: 0.8rem;

			&:hover {
				border-color: var(--wizard-highlight);
			}
		}

		& select {
			block-size: 3.25rem;
			font-size: inherit;
			line-height: 1.2;
			background-image:
				linear-gradient(45deg, transparent 50%, color-mix(in oklch, white 82%, var(--ink)) 50%), linear-gradient(135deg, color-mix(in oklch, white 82%, var(--ink)) 50%, transparent 50%);
			background-size:
				0.4rem 0.4rem,
				0.4rem 0.4rem;
			background-position:
				calc(100% - 1.1rem) calc(50% - 0.18rem),
				calc(100% - 0.75rem) calc(50% - 0.18rem);
			background-repeat: no-repeat;
			padding-inline-end: 2.6rem;
			-moz-appearance: none;
			-webkit-appearance: none;
			appearance: none;
		}

		& textarea {
			min-block-size: 10rem;
			resize: vertical;
		}
	}

	.wizard-form-grid--scaffold-uniques,
	.wizard-form-grid--art-identity,
	.wizard-form-grid--art-toggle-details,
	.wizard-form-grid--art-unit,
	.wizard-form-grid--art-landmark {
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
	}

	.wizard-form-field--full {
		grid-column: 1 / -1;
	}

	.wizard-form-stack {
		display: grid;
		gap: 0.85rem;
	}

	.wizard-form-stack--art {
		gap: 1rem;
	}

	.wizard-form-section {
		display: grid;
		gap: 0.55rem;

		& strong {
			color: color-mix(in oklch, white 84%, var(--ink));
			text-transform: uppercase;
			font-size: 0.8rem;
			font-weight: 700;
			letter-spacing: 0.06em;
		}
	}

	.wizard-form-section-inner-panel {
		background: color-mix(in oklch, var(--wizard-touchpoint-panel) 5%, transparent);
		border: 1px solid color-mix(in oklch, var(--wizard-touchpoint-border) 20%, transparent);
		border-radius: 0.9rem;

		padding-block: 1.25rem;
		padding-inline: 1.25rem;
	}

	.wizard-form-grid--art-identity-core {
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
	}

	.wizard-color-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
		gap: 0.9rem;
	}

	.wizard-color-field {
		display: grid;
		min-inline-size: 0;
		align-content: start;
		gap: 0.45rem;
	}

	.wizard-color-picker-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.7rem;
	}

	.wizard-color-swatch-control {
		inline-size: 3rem;
		block-size: 3rem;

		background: color-mix(in oklch, var(--panel-bg) 86%, var(--control-bg));
		box-shadow: inset 0 1px 0 color-mix(in oklch, white 6%, transparent);
		border: 1px solid color-mix(in oklch, var(--panel-border) 44%, transparent);
		border-radius: 0.9rem;

		& input[type="color"] {
			position: absolute;
			inset: 0;

			inline-size: 100%;
			block-size: 100%;

			opacity: 0;

			padding: 0;

			cursor: pointer;
		}
	}

	.wizard-color-preview {
		inline-size: 100%;
		block-size: 100%;

		display: block;

		background: var(--preview, #000000);
	}

	.wizard-color-hex-input {
		inline-size: 100%;
		font-family: inherit;
	}

	.wizard-color-values {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
		align-items: start;
		gap: 0.5rem;

		margin-block-start: 0.25rem;
	}

	.wizard-color-value {
		color: color-mix(in oklch, white 80%, var(--ink));
		font-size: 0.76rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		overflow-wrap: anywhere;

		background: color-mix(in oklch, var(--panel-bg) 80%, var(--wizard-touchpoint-panel));
		border: 1px solid color-mix(in oklch, var(--wizard-touchpoint-border) 80%, transparent);
		border-radius: 0.5rem;

		padding-block: 0.4rem;
		padding-inline: 0.65rem;
	}

	.wizard-form-grid--art-atlases {
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
	}

	.wizard-toggle-card {
		display: grid;
		gap: 0.6rem;

		background: color-mix(in oklch, var(--panel-bg) 80%, var(--wizard-accent-panel));
		border: 1px solid color-mix(in oklch, var(--panel-border) 34%, transparent);
		border-radius: 0.85rem;

		padding-block: 0.8rem;
		padding-inline: 0.9rem;
	}

	.wizard-toggle-option {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.75rem;

		cursor: pointer;

		& input {
			inline-size: 1rem;
			block-size: 1rem;

			accent-color: var(--wizard-strong-highlight);

			padding: 0;
			margin-block-start: 0.1rem;
		}
	}

	.wizard-toggle-copy {
		display: grid;
		gap: 0.28rem;
	}

	.wizard-toggle-label {
		color: color-mix(in oklch, white 88%, var(--ink));
		text-transform: none;
		font-size: 0.86rem;
		font-weight: 700;
		letter-spacing: 0.03em;
	}

	.wizard-toggle-help {
		color: var(--muted-ink);
		text-transform: none;
		font-size: 0.88rem;
		font-weight: 500;
		line-height: 1.5;
		letter-spacing: normal;
	}

	.wizard-form-grid--art-audio {
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.wizard-form-grid--leader-key {
		grid-template-columns: minmax(0, 1fr);
	}

	.wizard-form-field--inline {
		display: grid;
		grid-template-columns: minmax(8rem, 1fr) 3.5rem;
		align-items: center;
		gap: 0.7rem;

		& input {
			inline-size: 100%;

			padding-block: 0.45rem;
			padding-inline: 0.65rem;
		}
	}

	.wizard-form-field--leader-key {
		grid-template-columns: max-content minmax(0, 1fr);
	}

	.wizard-form-grid--leader-compact {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 0.5rem 0.9rem;
	}

	.wizard-form-grid--leader-flavors {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem 1.5rem;
	}

	.wizard-preview-fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
	}

	.wizard-preview-field {
		display: grid;
		gap: 0.35rem;
	}

	.wizard-preview-field-label {
		color: var(--muted-ink);
		text-transform: uppercase;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.02em;
	}

	.wizard-preview-value-list {
		gap: 0.25rem 0.65rem;
	}

	.wizard-preview-value-chip {
		color: color-mix(in oklch, white 80%, var(--ink));
		font-size: 0.78rem;
		font-weight: 600;
	}

	.wizard-preview-field-value {
		color: color-mix(in oklch, white 82%, var(--ink));
		font-size: 0.9rem;
		font-weight: 600;
	}

	.wizard-validation-list {
		display: grid;
		gap: 0.45rem;
		color: var(--muted-ink);
		line-height: 1.55;
		padding-inline-start: 1.1rem;
		margin: 0;
	}

	.wizard-analysis-preview {
		padding-block-start: 1rem;
		container-type: inline-size;
	}

	.wizard-analysis-card {
		display: grid;
		gap: 1.25rem;
		background: #202020;
		color: var(--ink);
		border: 1px solid var(--panel-border);
		border-radius: 1rem;
		padding: clamp(1rem, 2.5%, 1.75rem);
		overflow-wrap: anywhere;
	}

	.wizard-analysis-heading {
		color: var(--wizard-strong-highlight);
		font-size: 1.125rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		margin: 0;
	}

	.wizard-analysis-topic {
		break-inside: avoid;
	}

	.wizard-analysis-topic + .wizard-analysis-topic {
		margin-block-start: 1.25rem;
	}

	.wizard-analysis-topics h4 {
		color: var(--ink);
		font-size: 1rem;
		margin: 0 0 0.25rem;
	}

	.wizard-analysis-topics p {
		max-inline-size: 70ch;
		color: var(--ink);
		font-size: 1.0625rem;
		line-height: 1.6;
		margin: 0;
	}

	@container (min-width: 66rem) {
		.wizard-analysis-topics {
			column-count: 2;
			column-gap: 2.5rem;
		}
	}

	.wizard-download-preview {
		display: grid;
		gap: 0.75rem;
		padding-block-start: 1rem;
	}

	.wizard-download-card {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
		align-items: center;
		gap: 1rem;
		background: linear-gradient(140deg, color-mix(in oklch, var(--wizard-highlight) 24%, transparent), transparent 68%), color-mix(in oklch, var(--wizard-accent-panel) 74%, var(--panel-bg));
		border: 1px solid color-mix(in oklch, var(--panel-border) 44%, transparent);
		border-radius: 1rem;
		padding-block: 1.1rem;
		padding-inline: 1.25rem;
		overflow: clip;
	}

	.wizard-download-copy {
		display: grid;
		gap: 0.5rem;

		& p {
			color: var(--muted-ink);
			line-height: 1.55;
			margin: 0;
		}
	}

	.wizard-scaffold-download-link {
		inline-size: 100%;
		max-inline-size: 100%;
		display: grid;
		justify-items: start;
		justify-self: end;
		gap: 0.18rem;
		color: color-mix(in oklch, white 96%, var(--wizard-strong-highlight));
		text-decoration: none;
		font-weight: 700;
		background: linear-gradient(135deg, #1f0f22 0%, #2c1330 24%, #381943 50%, #34205b 76%, #23153e 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 40%, transparent),
			inset 0 -1px 0 color-mix(in oklch, #2a0f4d 42%, transparent),
			0 10px 18px color-mix(in oklch, black 44%, transparent),
			0 0 0 1px color-mix(in oklch, white 12%, #ff9de4),
			0 0 26px color-mix(in oklch, #cf84ff 24%, transparent);
		border: 1px solid color-mix(in oklch, white 18%, #ffaceb);
		border-radius: 1rem;
		padding-block: 1rem;
		padding-inline: 1.15rem;
		overflow: clip;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			box-shadow 140ms ease,
			transform 140ms ease,
			filter 140ms ease;
		cursor: pointer;
		isolation: isolate;

		&:focus-visible {
			outline: 2px solid color-mix(in oklch, white 26%, var(--wizard-strong-highlight));
			outline-offset: 3px;
		}

		&:hover {
			background: linear-gradient(180deg, color-mix(in oklch, white 8%, transparent), transparent 26%), linear-gradient(135deg, #261229 0%, #35163a 24%, #462051 50%, #432772 76%, #2c1a4a 100%);
			filter: saturate(1.08) brightness(1.03);
			box-shadow:
				inset 0 1px 0 color-mix(in oklch, white 48%, transparent),
				inset 0 -1px 0 color-mix(in oklch, #2a0f4d 48%, transparent),
				0 14px 24px color-mix(in oklch, black 44%, transparent),
				0 0 0 1px color-mix(in oklch, white 16%, #ffb2ec),
				0 0 16px color-mix(in oklch, #d58fff 34%, transparent);
			border-color: color-mix(in oklch, white 12%, #ffb6ed);

			transform: translateY(-2px);

			&::before {
				opacity: 1;
				transform: translateX(10%);
			}
		}

		& strong {
			font-size: 1.75rem;
			line-height: 1.2;
			filter: drop-shadow(0 1px 0 color-mix(in oklch, black 24%, transparent)) drop-shadow(0 2px 8px color-mix(in oklch, black 16%, transparent));
			background-clip: text;
			-webkit-background-clip: text;
		}
	}

	.wizard-scaffold-download-link-copy {
		min-inline-size: 0;
		display: grid;
		gap: 0.18rem;
	}

	.wizard-scaffold-download-link-kicker {
		color: color-mix(in oklch, white 74%, #ffdff7);
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-shadow: 0 1px 1px color-mix(in oklch, black 24%, transparent);
	}

	.wizard-scaffold-download-link-meta {
		color: color-mix(in oklch, white 82%, #ffebfc);
		font-size: 0.9rem;
		font-weight: 600;
		text-shadow: 0 1px 1px color-mix(in oklch, black 42%, transparent);
		word-break: break-word;
	}

	.wizard-form-field--checkbox {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 0.9rem;

		& input {
			inline-size: 1rem;
			block-size: 1rem;
			accent-color: var(--wizard-strong-highlight);
			padding: 0;
		}
	}

	.wizard-preview-step {
		display: grid;
		gap: 0.75rem;

		background: color-mix(in oklch, var(--panel-bg) 90%, var(--wizard-accent-panel));
		box-shadow: inset 0 1px 0 color-mix(in oklch, white 6%, transparent);
		border: 1px solid color-mix(in oklch, var(--panel-border) 36%, transparent);
		border-radius: 1rem;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
		padding-block: 1rem;
		padding-inline: 1.05rem;
	}

	.wizard-preview-step--art-identity,
	.wizard-preview-step--art-audio,
	.wizard-preview-step--art-unit,
	.wizard-preview-step--art-landmark {
		gap: 0.95rem;
	}

	.wizard-preview-step--art-identity,
	.wizard-preview-step--art-audio,
	.wizard-preview-step--art-unit,
	.wizard-preview-step--art-landmark,
	.wizard-preview-step--leader-flavors {
		min-inline-size: 0;
	}

	.wizard-preview-step--leader-key {
		grid-column: 1 / -1;
	}

	@media (width <= 720px) {
		.wizard-download-card {
			grid-template-columns: 1fr;
		}

		.wizard-preview-fields,
		.wizard-form-grid {
			grid-template-columns: 1fr;
		}
	}

	@media (width <= 1100px) {
		.wizard-preview-steps {
			grid-template-columns: repeat(2, minmax(16rem, 1fr));
		}

		.wizard-preview-steps--leader-builder {
			grid-template-columns: repeat(2, minmax(10rem, 1fr));
		}

		.wizard-preview-step--leader-flavors,
		.wizard-preview-step--art-identity,
		.wizard-preview-step--art-unit,
		.wizard-preview-step--art-landmark {
			grid-column: 1 / -1;
		}

		.wizard-form-grid--leader-flavors {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (width > 1100px) {
		.wizard-preview-steps {
			grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr));
		}

		.wizard-preview-steps--leader-builder {
			grid-template-columns: minmax(10rem, 1fr) minmax(10rem, 1fr) minmax(40rem, 1.25fr);
		}

		.wizard-preview-step--leader-personality {
			grid-column: 1;
		}

		.wizard-preview-step--leader-approach {
			grid-column: 2;
		}

		.wizard-preview-step--leader-flavors {
			grid-column: 3;
		}
	}

	@media (width <= 720px) {
		.wizard-preview-steps--art-bundle {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
