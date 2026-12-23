<svelte:options runes={true} />

<script>
	import Toast from "./Toast.svelte";
	import { onMount, tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import ManualCopyDialog from "./ManualCopyDialog.svelte";
	import { schemaHref } from "../utils/siteLinks.js";
	import { technologyLinks } from "../data/helpfulLinks.js";
	import iconIndex from "../assets/tech-tree/index.json";

	import ArrowUpRight from "./ArrowUpRight.svelte";
	import TechnologyTree from "./TechnologyTree.svelte";
	import UnitUpgradePaths from "./UnitUpgradePaths.svelte";
	import rosters from "../data/unit-upgrade-paths.json";
	import { buildUpgradeLines } from "../utils/unitUpgradeLines.js";
	import { datasets, normalizeDataset, researchCost, layouts, categories, filters, toggle, splitValues, normalize, indexTechs, matchTech, viewerHref, unitMatches } from "../utils/techExplorer.js";
	import "./tech-viewer.css";

	const iconSheets = import.meta.glob("../assets/tech-tree/icons-*.webp", { eager: true, query: "?url", import: "default" });
	const datasetLoaders = {
		enlightenment: () => import("../data/enlightenment-era-tech-tree.json"),
		cbrx: () => import("../data/cbrx-s6-tech-tree.json"),
	};
	const numberFormatter = new Intl.NumberFormat("en-US");
	let dataset = $state("base");
	const SUPPORT_EFFECT_DEFS = [
		{ key: "AllowsEmbarking", label: "Embark" },
		{ key: "AllowsDefensiveEmbarking", label: "Defensive embark" },
		{ key: "EmbarkedAllWaterPassage", label: "Ocean crossing" },
		{ key: "AllowsBarbarianBoats", label: "Barbarian boats" },
		{ key: "MapTrading", label: "Map trading" },
		{ key: "TechTrading", label: "Tech trading" },
		{ key: "GoldTrading", label: "Gold trading" },
		{ key: "AllowEmbassyTradingAllowed", label: "Embassy trading" },
		{ key: "OpenBordersTradingAllowed", label: "Open borders" },
		{ key: "DefensivePactTradingAllowed", label: "Defensive pacts" },
		{ key: "ResearchAgreementTradingAllowed", label: "Research agreements" },
		{ key: "TradeAgreementTradingAllowed", label: "Trade agreements" },
		{ key: "PermanentAllianceTradingAllowed", label: "Permanent alliances" },
		{ key: "BridgeBuilding", label: "Bridge building" },
		{ key: "WaterWork", label: "Water work" },
		{ key: "TriggersArchaeologicalSites", label: "Archaeology" },
		{ key: "AllowsWorldCongress", label: "World Congress" },
		{ key: "MapVisible", label: "Map visible" },
		{ key: "Trade", label: "Tradable" },
		{ key: "GoodyTech", label: "Ruins tech" },
		{ key: "Repeat", label: "Repeatable" },
		{ key: "EndsGame", label: "Ends game" },
	];

	let techTreeBaseData = $state.raw(null);
	let overlay = $state.raw(null);
	let techTreeDataLoading = $state(true);
	let techTreeDataError = $state("");
	let overlayLoading = $state(false);
	let overlayError = $state("");
	let navigationId = 0;
	let techTreeBaseDataPromise = null;

	const BASE_ROWS_BY_TABLE = $derived(new Map(Object.entries(techTreeBaseData?.tables || {})));
	const BASE_TECHNOLOGY_ROWS = $derived(BASE_ROWS_BY_TABLE.get("Technologies") || []);
	const BASE_ERA_ROWS = $derived(BASE_ROWS_BY_TABLE.get("Eras") || []);
	const BASE_PREREQ_ROWS = $derived(BASE_ROWS_BY_TABLE.get("Technology_PrereqTechs") || []);
	const OR_PREREQ_ROWS = $derived(
		dataset === "cbrx" ? overlay?.orPrereqs || [] : BASE_ROWS_BY_TABLE.get("Technology_ORPrereqTechs") || [],
	);
	const BASE_TEXT_BY_TAG = $derived(new Map(Object.entries(techTreeBaseData?.textByTag || {})));
	const TEXT_BY_TAG = $derived.by(() =>
		overlay ? new Map([...BASE_TEXT_BY_TAG.entries(), ...Object.entries(overlay.textByTag || {})]) : BASE_TEXT_BY_TAG,
	);
	const OVERLAY_ROWS_BY_TABLE = $derived(new Map(Object.entries(overlay?.tables || {})));
	const TECHNOLOGY_ROWS = $derived(overlay ? overlay.technologies || [] : BASE_TECHNOLOGY_ROWS);
	const ERA_ROWS = $derived(overlay ? overlay.eras || [] : BASE_ERA_ROWS);
	const PREREQ_ROWS = $derived(overlay ? overlay.prereqs || [] : BASE_PREREQ_ROWS);
	const TECH_ROW_BY_TYPE = $derived(new Map(TECHNOLOGY_ROWS.map((row) => [row.Type, row])));
	const ERA_BY_TYPE = $derived(new Map(ERA_ROWS.map((row, index) => [row.Type, { ...row, index }])));
	const TECH_GRAPH = $derived(indexTechs(buildTechGraph()));
	let href = $state(typeof window !== "undefined" ? window.location.href : "http://localhost/tech-tree-viewer");
	let selected = $state("");
	const defaultLayout = "tree";
	let layout = $state(defaultLayout);
	let fullscreen = $state(false);
	let shell = $state(), searchInput, panel = $state();
	const mobile = new MediaQuery("(max-width: 760px)");
	let opener;
	let tree = $state(), navigatorBar = $state();
	// The site header has its own stacking context. Keep the expanded tree
	// above it, including the details pane and its nested unlock popovers.
	$effect(() => {
		if (!fullscreen || !shell) return;
		const viewer = shell;
		viewer.popover = "manual";
		viewer.showPopover();
		const back = window.scrollY;
		return () => {
			viewer.hidePopover();
			viewer.removeAttribute("popover");
			if (viewer.isConnected) tick().then(() => window.scrollTo(0, back));
		};
	});
	let activeEra = $state("");
	let filtersOpen = $state(false);
	let collapsed = $state([]);
	let suggestion = $state(-1);
	let suggesting = $state(false);
	let notice = $state("");
	const param = $derived(new URL(href).searchParams);
	const query = $derived(param.get("q") || "");
	const term = $derived(normalize(query));
	const saved = $derived(param.get("shelf") || "");
	const eras = $derived(splitValues(param.get("era")).filter(id => ERA_BY_TYPE.has(id)));
	const available = $derived(Object.keys(categories).filter(id => TECH_GRAPH.some(t => t.tags.includes(id))));
	const types = $derived(splitValues(param.get("category")).filter(id => available.includes(id)));
	const isUnits = $derived(param.get("view") === "upgrades");
	const vertical = $derived(param.get("flow") === "vertical");
	const catalog = $derived(overlay?.unitUpgrades ?? rosters[dataset] ?? {});
	const lines = $derived(buildUpgradeLines(catalog));
	const domains = $derived(splitValues(param.get("domain")).filter(id => Object.values(catalog).some(u => u.domain === id)));
	const combat = $derived(param.get("combat") || "");
	const resource = $derived(param.get("resource") || "");
	const path = $derived(param.get("path") || "");
	const only = $derived(param.get("only") === "1");

	const filterCount = $derived(isUnits ? domains.length + [combat,resource,path,only].filter(Boolean).length : eras.length + types.length);
	const filtered = $derived(!!term || !!saved || filterCount > 0);
	const technologies = $derived(new Map(TECH_GRAPH.map(t => [t.type,t])));
	const chosen = $derived(technologies.get(selected));

	function stored(key, fallback) {
		try {
			const value = JSON.parse(localStorage.getItem("cmc.tree." + key) || "null");
			if (Array.isArray(fallback)) return Array.isArray(value) ? value.filter(id => typeof id === "string") : fallback;
			return typeof value === typeof fallback ? value : fallback;
		}
		catch { return fallback; }
	}
	function save(key, value) {
		try { localStorage.setItem("cmc.tree." + key, JSON.stringify(value)); }
		catch { message("Browser storage unavailable. Changes will last for this visit.", "warning"); }
	}
	let favorites = $state(stored("favorites", []));
	let recent = $state(stored("recent", []));
	const entryKey = id => dataset + ":" + id;
	const favorite = id => favorites.includes(entryKey(id));
	function star(id) {
		favorites = toggle(favorites, entryKey(id));
		save("favorites", favorites);
		if (saved === "favorites" && selected === id && !favorite(id)) closeSelection();
	}
	function record(id) {
		recent = [entryKey(id), ...recent.filter(key => key !== entryKey(id))].slice(0,80);
		save("recent", recent);
	}
	const inShelf = id => saved === "favorites" ? favorite(id) : saved !== "recent" || recent.includes(entryKey(id));
	function message(text, kind = "success") {
		notice = { text, kind };
	}
	let manualCopy;
	async function copy(text, label = "Identifier") {
		try { await navigator.clipboard.writeText(text); message(label + " copied"); }
		catch { await manualCopy?.show(text, "Copy " + label.toLowerCase()); }
	}

	const results = $derived.by(() => {
		if (isUnits) return [];
		const rows = [];
		for (const tech of TECH_GRAPH) {
			if (eras.length && !eras.includes(tech.eraType)) continue;
			if (types.length && !types.some(id => tech.tags.includes(id))) continue;
			if (!inShelf(tech.type)) continue;
			const match = term ? matchTech(tech, term) : null;
			if (!term || match) rows.push({ ...tech, match });
		}
		return rows.sort((a,b) => term ? a.match.score - b.match.score : saved === "recent"
			? recent.indexOf(entryKey(a.type)) - recent.indexOf(entryKey(b.type)) : 0);
	});
	const groups = $derived.by(() => {
		const list = ERA_ROWS.map(row => {
			const techs = results.filter(t => t.eraType === row.Type);
			return { eraType: row.Type, eraLabel: techs[0]?.eraLabel, techs,
				count: techs.reduce((sum,t) => sum + t.unlockCount, 0) };
		}).filter(group => group.techs.length);
		return layout !== "tree" && (term || saved === "recent")
			? list.sort((a,b) => results.indexOf(a.techs[0]) - results.indexOf(b.techs[0])) : list;
	});
	const unitIds = $derived.by(() => {
		if (!isUnits) return [];
		const ids = lines.filter(line => !path || line.id === path).flatMap(line => line.nodes.map(n => n.id))
			.filter(id => inShelf(id) && unitMatches(id, catalog[id], term, domains, combat, resource));
		if (term) ids.sort((a,b) => Number(normalize(catalog[b].name) === term) - Number(normalize(catalog[a].name) === term));
		else if (saved === "recent") ids.sort((a,b) => recent.indexOf(entryKey(a)) - recent.indexOf(entryKey(b)));
		return ids;
	});
	const suggestions = $derived(isUnits
		? unitIds.slice(0,6).map(id => ({ id, name: catalog[id].name, why: catalog[id].techName || catalog[id].domain, icon: iconStyle(id) }))
		: results.slice(0,6).map(t => ({ id: t.type, name: t.title, why: t.match?.reason, icon: t.match?.item?.preview?.icon || t.icon })));
	const eraIndex = $derived(Math.max(0, groups.findIndex(g => g.eraType === activeEra)));
	const count = $derived(isUnits ? unitIds.length : results.length);

	function hrefFor(patch) { return viewerHref(href, patch); }
	function selection(id) {
		const unit = id.startsWith("UNIT_");
		const hidden = unit !== isUnits || (unit ? !unitIds.includes(id) : !results.some(t => t.type === id));
		return { ...(hidden ? filters : {}),
			view: unit ? "upgrades" : "", unit: unit ? id : "", hash: unit ? "" : id };
	}
	function link(event, patch) {
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
		event.preventDefault();
		go(patch);
	}
	function rememberPosition() {
		const scroll = { top: window.scrollY, tree: tree?.position(), collapsed: [...collapsed] };
		history.replaceState({ ...history.state, techScroll: scroll }, "");
	}
	function go(patch, replace = false, source = null) {
		const url = hrefFor(patch);
		if (!replace && url === location.pathname + location.search + location.hash) {
			if (selected && tree) tree.center();
			else if (selected) document.getElementById(isUnits ? "upgrade-"+selected : selected)?.scrollIntoView({block:"start"});
			return;
		}
		if (!replace) rememberPosition();
		history[replace ? "replaceState" : "pushState"]({}, "", url);
		void restoreLocation(null, source);
	}
	function changeFilter(patch, replace = false) {
		go({ ...patch, hash: "", unit: "" }, replace);
	}
	function choose(id, source = null) {
		suggesting = false;
		searchInput?.blur();
		if (source && selected === id) return closeSelection();
		go(selection(id), false, source);
	}
	function closeSelection(returnFocus = true) {
		const previous = selected;
		const source = opener;
		go({ hash: "", unit: "" });
		if (!returnFocus) return;
		tick().then(() => {
			const node = document.getElementById(isUnits ? "upgrade-" + previous : previous);
			const target = source?.isConnected ? source : node?.querySelector(".open-tech,.node-heading") || node;
			target?.focus({preventScroll:true});
		});
	}
	function setLayout(value) {
		save("layout", value);
		go({ layout: value });
	}
	function switchView(units) {
		if (isUnits === units) return;
		go({ ...filters, view: units ? "upgrades" : "", hash: "", unit: "" });
	}
	function selectDataset(next) {
		if (dataset === next && !techTreeDataError && !overlayError && !overlayLoading) return;
		save("dataset", next);
		if (dataset === next && (techTreeDataError || overlayError)) return void restoreLocation();
		go({ ...filters, dataset: next, unit: "" });
	}
	function searchKeys(e) {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			suggesting = false;
			searchInput.blur();
		} else if (term && suggestions.length) {
			if (["ArrowUp","ArrowDown"].includes(e.key)) {
				e.preventDefault();
				suggesting = true;
				suggestion = e.key === "ArrowDown" ? (suggestion + 1) % suggestions.length
					: suggestion <= 0 ? suggestions.length - 1 : suggestion - 1;
				tick().then(() => document.getElementById("option-" + suggestion)?.scrollIntoView({block:"nearest"}));
			} else if (e.key === "Enter") {
				e.preventDefault();
				choose((suggestions[suggestion] || suggestions[0]).id);
			}
		}
	}
	function keyboard(e) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest(".manual-copy-dialog")) return;
		if (e.key === "Escape") {
			if (!trigger && !selected && !fullscreen) return;
			e.preventDefault();
			if (trigger) dismissWithKeyboard(e);
			else if (selected) closeSelection();
			else if (fullscreen) fullscreen = false;
			return;
		}
		if (e.target.closest("input,textarea,select,[contenteditable=true]")) return;
		if (e.key === "/") {
			e.preventDefault();
			if (chosen) closeSelection(false);
			fullscreen = false;
			tick().then(() => {searchInput.focus(); searchInput.select();});
		}
		if (e.key === "[" || e.key === "]") {
			const ids = isUnits ? unitIds : results.map(t => t.type);
			const index = ids.indexOf(selected);
			const next = ids[index < 0 ? 0 : index + (e.key === "]" ? 1 : -1)];
			if (next) choose(next);
		}
	}
	async function jumpEra(id) {
		if (!id) return;
		activeEra = id;
		collapsed = collapsed.filter(era => era !== id);
		await tick();
		if (tree) {
			tree.jump(id);
			treeViewport();
		} else document.getElementById(id)?.scrollIntoView({ block: "start" });
	}
	function treeViewport() {
		if (navigatorBar?.getBoundingClientRect().top > 100) navigatorBar.scrollIntoView({block:"start"});
	}
	function scrollEra() {
		if (isUnits || layout === "tree" || !navigatorBar) return;
		const limit = navigatorBar.getBoundingClientRect().bottom + 42;
		activeEra = (groups.findLast(g => document.getElementById(g.eraType)?.getBoundingClientRect().top <= limit) || groups[0])?.eraType || "";
	}

	async function restoreLocation(event, source = null) {
		const url = new URL(window.location.href);
		const requested = url.searchParams.get("dataset");
		const next = normalizeDataset(requested);
		if (requested === "cbrx-s6") url.searchParams.set("dataset", next);
		if (url.searchParams.has("compare")) {
			url.searchParams.delete("compare");
		}
		if (url.href !== window.location.href) history.replaceState(history.state, "", url);
		if (event?.type === "hashchange" && href === url.href) return;
		const id = ++navigationId;
		const lastSelection = selected;
		opener = source;
		const lastFlow = vertical;
		const lastTerm = term, lastShelf = saved;
		const pos = event?.type === "popstate" && history.state?.techScroll;
		href = url.href;
		layout = layouts.includes(param.get("layout")) ? param.get("layout") : defaultLayout;
		if (layout !== "tree" || isUnits) fullscreen = false;
		closePreview();
		selected = "";
		overlayError = "";
		overlayLoading = dataset !== next;
		if (!techTreeBaseData || dataset !== next) {
			try {
				const [base, data] = await Promise.all([
					ensureTechTreeBaseDataLoaded(),
					next === dataset ? null : datasetLoaders[next]?.(),
				]);
				if (id !== navigationId) return;
				overlayLoading = false;
				if (!base) return;
				overlay = data?.default ?? null;
				dataset = next;
			} catch {
				if (id !== navigationId) return;
				overlayLoading = false;
				overlayError = "Could not load " + datasets[next] + ".";
				return;
			}
		}
		const target = isUnits ? param.get("unit") : url.hash.slice(1);
		if (target && (isUnits ? Object.hasOwn(catalog,target) : technologies.has(target))) {
			if (isUnits ? !unitIds.includes(target) : !results.some(t => t.type === target)) {
				history.replaceState(history.state, "", hrefFor(filters));
				href = window.location.href;
			}
			selected = target;
			// Don't reorder the cards beneath an open preview in Recent.
			if (saved !== "recent") record(target);
			if (!isUnits) collapsed = collapsed.filter(era => era !== chosen.eraType);
		}
		if (pos) {
			collapsed = pos.collapsed;
		} else if ((term && term !== lastTerm) || (saved && saved !== lastShelf)) collapsed = [];
		await tick();
		if (id !== navigationId) return;
		if (pos) {
			if (selected && !isUnits && !tree) document.getElementById(selected)?.scrollIntoView({block:"nearest"});
			if (pos.tree) await tree?.restore(pos.tree);
			window.scrollTo(0, pos.top);
		} else if (selected) {
			// An explicit card click already has the right scroll, pan and zoom.
			if (source) return;
			if (tree) {
				tree.center(selected);
				treeViewport();
			} else if (isUnits) {
				document.getElementById("upgrade-" + selected)?.scrollIntoView({block:"nearest",inline:"center"});
				shell.querySelector(".unit-details")?.scrollIntoView({block:"nearest"});
			} else document.getElementById(selected)?.scrollIntoView({block:"start",inline:"nearest"});
		} else if (url.hash.startsWith("#ERA_")) jumpEra(url.hash.slice(1));
		else if (tree && (!lastSelection || lastFlow !== vertical)) tree.center();
		scrollEra();
	}
	onMount(() => {
		const url = new URL(window.location.href);
		const storedDataset = stored("dataset", "base");
		const pref = normalizeDataset(storedDataset);
		if (storedDataset === "cbrx-s6") save("dataset", pref);
		const mode = stored("layout", defaultLayout);
		if (!url.search && !url.hash) {
			if (pref !== "base") url.searchParams.set("dataset", pref);
			if (layouts.includes(mode) && mode !== defaultLayout) url.searchParams.set("layout",mode);
			if (url.href !== href) history.replaceState(history.state, "", url);
		}
		void restoreLocation();
		window.addEventListener("popstate", restoreLocation);
		window.addEventListener("hashchange", restoreLocation);
		return () => {
			navigationId++;
			clearTimeout(closeTimer);
			window.removeEventListener("popstate", restoreLocation);
			window.removeEventListener("hashchange", restoreLocation);
		};
	});
	function iconStyle(type) {
		const overlaySlot = overlay?.icons?.[type];
		// Two current Rise to Power unlocks leave their portrait slot unset.
		const fallback = dataset === "cbrx" ? iconIndex.base[type] ?? iconIndex.cbrx[type]
			: iconIndex[dataset]?.[type] ?? iconIndex.base[type];
		const slot = overlaySlot ?? fallback;
		if (slot == null) return null;

		const columns = iconIndex.columns;
		const sheet = Math.floor(slot / (columns * columns));
		const url = iconSheets[`../assets/tech-tree/icons-${overlaySlot == null ? "" : "s6-"}${sheet}.webp`];
		// Frame the artwork inside its own 128px atlas cell. Tech portraits have
		// a wider transparent margin, while unit art can reach the cell edges.
		const frame = type.startsWith("TECH_") ? 96 : type.startsWith("UNIT_") ? 128
			: type.startsWith("BUILDING_") ? 120 : 108;
		const sheetSize = columns * 128;
		const size = sheetSize * 100 / frame;
		const position = index => (index * 128 + (128 - frame) / 2) * 100 / (sheetSize - frame);
		const x = position(slot % columns), y = position(Math.floor(slot / columns) % columns);
		return `background-image: url("${url}"); background-size: ${size}% ${size}%; background-position: ${x}% ${y}%; background-repeat: no-repeat`;
	}

	function unwrapModuleDefault(module) {
		return module?.default || module || null;
	}

	async function ensureTechTreeBaseDataLoaded() {
		if (techTreeBaseData) {
			return techTreeBaseData;
		}
		if (techTreeBaseDataPromise) {
			return techTreeBaseDataPromise;
		}

		techTreeDataLoading = true;
		techTreeDataError = "";
		techTreeBaseDataPromise = import("../data/tech-tree-base-data.json")
			.then((module) => {
				techTreeBaseData = unwrapModuleDefault(module);
				return techTreeBaseData;
			})
			.catch((error) => {
				console.error("Failed to load tech tree base data", error);
				techTreeDataError = "Could not load tech tree data.";
				return null;
			})
			.finally(() => {
				techTreeDataLoading = false;
				techTreeBaseDataPromise = null;
			});

		return techTreeBaseDataPromise;
	}

	function buildTechGraph() {
		const prereqMap = new Map();
		const orPrereqMap = new Map();

		for (const row of PREREQ_ROWS) {
			pushToMapArray(prereqMap, row.TechType, row.PrereqTech);
		}
		for (const row of OR_PREREQ_ROWS) {
			pushToMapArray(orPrereqMap, row.TechType, row.PrereqTech);
		}

		return TECHNOLOGY_ROWS.map((row) => {
			const era = ERA_BY_TYPE.get(row.Era);
			const curated = Array.isArray(row.unlockGroups);
			const unlockGroups = curated ? row.unlockGroups.map(group => ({
				...group,
				items: group.items.map(item => ({
					...item,
					preview: {
						...overlay.previews[item.rawType],
						title: item.label,
						icon: iconStyle(item.rawType),
					},
				})),
			})) : buildUnlockGroups(row);
			const supportGroups = curated ? [] : buildSupportGroups(row);
			const notableEffects = curated ? row.effects : collectNotableEffects(row);
			const icons = unlockGroups.flatMap(group => group.items).filter(item => item.preview?.icon);
			return {
				icons,
				id: row.ID,
				type: row.Type,
				row,
				title: resolveDisplayName(row, "Type"),
				icon: iconStyle(row.Type),
				description: resolveText(row.Description),
				help: TEXT_BY_TAG.has(row.Help) ? resolveText(row.Help) : "",
				quote: resolveText(row.Quote),
				descriptionKey: row.Description || "",
				eraType: row.Era || "ERA_UNKNOWN",
				eraLabel: era ? resolveDisplayName(era, "Type") : formatIdentifier(row.Era, ["ERA_"]),
				eraIndex: era?.index ?? Number.MAX_SAFE_INTEGER,
				gridX: Number(row.GridX || 0),
				gridY: Number(row.GridY || 0),
				cost: researchCost(row.Cost, overlay?.researchPercent),
				prereqs: (prereqMap.get(row.Type) || []).map((techType) => toTechRef(techType)),
				orPrereqs: (orPrereqMap.get(row.Type) || []).map((techType) => toTechRef(techType)),
				notableEffects,
				unlockGroups,
				supportGroups,
				unlockCount: unlockGroups.reduce((sum, group) => sum + group.items.length, 0),
				supportCount: supportGroups.reduce((sum, group) => sum + group.items.length, 0),
				schemaAvailable: hasBaseTypeRow("Technologies", row.Type),
			};
		}).sort((left, right) => {
			if (left.eraIndex !== right.eraIndex) {
				return left.eraIndex - right.eraIndex;
			}
			if (left.gridX !== right.gridX) {
				return left.gridX - right.gridX;
			}
			if (left.gridY !== right.gridY) {
				return left.gridY - right.gridY;
			}
			return left.cost - right.cost || left.title.localeCompare(right.title);
		});
	}

	function withSchemaState(tableName, typeValue, item) {
		const civ = techTreeBaseData.variants[typeValue] || (tableName === "Improvements" && findRowByType(tableName,typeValue)?.CivilizationType);
		const variant = civ === "CIVILIZATION_BARBARIAN" ? "Barbarian" : civ ? resolveText(findRowByType("Civilizations",civ)?.ShortDescription) : "";
		return {
			...item,
			variant,
			unique: !!variant && variant !== "Barbarian",
			schemaTableName: tableName,
			schemaType: typeValue,
			schemaAvailable: hasBaseTypeRow(tableName, typeValue),
		};
	}

	function buildUnlockGroups(tech) {
		return [
			buildEntityGroup({
				id: "units",
				label: "Units",
				tableName: "Units",
				techField: "PrereqTech",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Units", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeUnit(row),
						preview: buildEntityPreview("Units", row),
					}),
			}),
			buildEntityGroup({
				id: "buildings",
				label: "Buildings",
				tableName: "Buildings",
				techField: "PrereqTech",
				techValue: tech.Type,
				filter: (row) => Number(row.MaxGlobalInstances || 0) <= 0 && !row.WonderSplashImage,
				buildItem: (row) =>
					withSchemaState("Buildings", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeBuilding(row),
						preview: buildEntityPreview("Buildings", row),
					}),
			}),
			buildEntityGroup({
				id: "world-wonders",
				label: "Wonders",
				tableName: "Buildings",
				techField: "PrereqTech",
				techValue: tech.Type,
				filter: (row) => Number(row.MaxGlobalInstances || 0) > 0 || Boolean(row.WonderSplashImage),
				buildItem: (row) =>
					withSchemaState("Buildings", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeBuilding(row),
						preview: buildEntityPreview("Buildings", row),
					}),
			}),
			buildEntityGroup({
				id: "projects",
				label: "Projects",
				tableName: "Projects",
				techField: "TechPrereq",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Projects", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeProject(row),
						preview: buildEntityPreview("Projects", row),
					}),
			}),
			buildEntityGroup({
				id: "processes",
				label: "Processes",
				tableName: "Processes",
				techField: "TechPrereq",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Processes", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeProcess(row),
						preview: buildEntityPreview("Processes", row),
					}),
			}),
			buildBuildDerivedGroup(
				tech,
				"improvements",
				"Improvements",
				(build) => build.ImprovementType,
				"Improvements",
				(row, build) =>
					withSchemaState("Improvements", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeImprovement(row, build),
						preview: buildEntityPreview("Improvements", row, build),
					}),
			),
			buildBuildDerivedGroup(
				tech,
				"routes",
				"Routes",
				(build) => build.RouteType,
				"Routes",
				(row, build) =>
					withSchemaState("Routes", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeRoute(row, build),
						preview: buildEntityPreview("Routes", row, build),
					}),
			),
			buildEntityGroup({
				id: "actions",
				label: "Actions",
				tableName: "Builds",
				techField: "PrereqTech",
				techValue: tech.Type,
				filter: (row) => !row.ImprovementType && !row.RouteType,
				buildItem: (row) =>
					withSchemaState("Builds", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeBuild(row),
						preview: buildEntityPreview("Builds", row),
					}),
			}),
			buildEntityGroup({
				id: "promotions",
				label: "Promotions",
				tableName: "UnitPromotions",
				techField: "TechPrereq",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("UnitPromotions", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizePromotion(row),
						preview: buildEntityPreview("UnitPromotions", row),
					}),
			}),
			buildEntityGroup({
				id: "resources-reveal",
				label: "Reveal",
				tableName: "Resources",
				techField: "TechReveal",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Resources", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeResource(row, "Reveal"),
						preview: buildEntityPreview("Resources", row),
					}),
			}),
			buildEntityGroup({
				id: "resources-trade",
				label: "Trade",
				tableName: "Resources",
				techField: "TechCityTrade",
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Resources", row.Type, {
						label: resolveDisplayName(row, "Type"),
						rawType: row.Type,
						detail: summarizeResource(row, "City trade"),
						preview: buildEntityPreview("Resources", row),
					}),
			}),
		];
	}

	function buildSupportGroups(tech) {
		return [
			buildDeltaGroup({
				id: "improvement-yields",
				label: "Improvement yields",
				rows: [
					...tableRows("Improvement_TechYieldChanges").map((row) => ({ ...row, condition: "Base" })),
					...tableRows("Improvement_TechFreshWaterYieldChanges").map((row) => ({ ...row, condition: "Fresh water" })),
					...tableRows("Improvement_TechNoFreshWaterYieldChanges").map((row) => ({ ...row, condition: "No fresh water" })),
				],
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Improvements", row.ImprovementType, {
						label: resolveTypeName("Improvements", row.ImprovementType),
						rawType: row.ImprovementType,
						detail: `${formatSignedNumber(row.Yield)} ${formatYieldName(row.YieldType)}${row.condition ? ` ${row.condition}` : ""}`,
						preview: buildEntityPreview("Improvements", findRowByType("Improvements", row.ImprovementType), row),
					}),
			}),
			buildDeltaGroup({
				id: "route-movement",
				label: "Route move",
				rows: tableRows("Route_TechMovementChanges"),
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Routes", row.RouteType, {
						label: resolveTypeName("Routes", row.RouteType),
						rawType: row.RouteType,
						detail: `${formatSignedNumber(row.MovementChange)} cost`,
						preview: buildEntityPreview("Routes", findRowByType("Routes", row.RouteType), row),
					}),
			}),
			buildDeltaGroup({
				id: "trade-range",
				label: "Trade range",
				rows: tableRows("Technology_TradeRouteDomainExtraRange"),
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Technologies", row.TechType, {
						label: formatIdentifier(row.DomainType, ["DOMAIN_"]),
						rawType: row.DomainType,
						detail: `${formatSignedNumber(row.Range)} range`,
						preview: buildEntityPreview("Technologies", tech, row),
					}),
			}),
			buildDeltaGroup({
				id: "domain-moves",
				label: "Domain moves",
				rows: tableRows("Technology_DomainExtraMoves"),
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Technologies", row.TechType, {
						label: formatIdentifier(row.DomainType, ["DOMAIN_"]),
						rawType: row.DomainType,
						detail: `${formatSignedNumber(row.Moves)} moves`,
						preview: buildEntityPreview("Technologies", tech, row),
					}),
			}),
			buildDeltaGroup({
				id: "free-promotions",
				label: "Free promotions",
				rows: tableRows("Technology_FreePromotions"),
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("UnitPromotions", row.PromotionType, {
						label: resolveTypeName("UnitPromotions", row.PromotionType),
						rawType: row.PromotionType,
						detail: "Granted on research",
						preview: buildEntityPreview("UnitPromotions", findRowByType("UnitPromotions", row.PromotionType), row),
					}),
			}),
			// buildDeltaGroup({
			// 	id: "free-tech-civs",
			// 	label: "Start civs",
			// 	rows: TABLE_BY_NAME.get("Civilization_FreeTechs")?.rows || [],
			// 	techValue: tech.Type,
			// 	buildItem: (row) => ({
			// 		label: formatIdentifier(row.CivilizationType, ["CIVILIZATION_"]),
			// 		rawType: row.CivilizationType,
			// 		detail: " Starts with tech",
			// 		href: schemaRowHref("Civilization_FreeTechs", row.CivilizationType),
			// 	}),
			// }),
			buildDeltaGroup({
				id: "disabled-civs",
				label: "Disabled civs",
				rows: tableRows("Civilization_DisableTechs"),
				techValue: tech.Type,
				buildItem: (row) =>
					withSchemaState("Civilizations", row.CivilizationType, {
						label: resolveTypeName("Civilizations", row.CivilizationType),
						rawType: row.CivilizationType,
						detail: "Cannot research",
						preview: buildEntityPreview("Civilizations", findRowByType("Civilizations", row.CivilizationType), row),
					}),
			}),
		];
	}

	function buildEntityGroup({ id, label, tableName, techField, techValue, filter = null, buildItem }) {
		const rows = tableRows(tableName).filter((row) => row?.[techField] === techValue && (!filter || filter(row)));
		return finalizeGroup(id, label, rows.map(buildItem));
	}

	function buildBuildDerivedGroup(tech, id, label, refField, targetTableName, buildItem) {
		const buildRows = tableRows("Builds").filter((row) => row.PrereqTech === tech.Type && refField(row));
		const targetByType = new Map(tableRows(targetTableName).map((row) => [row.Type, row]));
		return finalizeGroup(
			id,
			label,
			buildRows
				.map((build) => {
					const targetType = refField(build);
					const target = targetByType.get(targetType);
					return target ? buildItem(target, build) : null;
				})
				.filter(Boolean),
		);
	}

	function buildDeltaGroup({ id, label, rows, techValue, buildItem }) {
		return finalizeGroup(id, label, rows.filter((row) => row.TechType === techValue).map(buildItem));
	}

	function finalizeGroup(id, label, items) {
		return {
			id,
			label,
			items: dedupeItems(items),
		};
	}

	function dedupeItems(items) {
		const seen = new Set();
		const output = [];
		for (const item of items) {
			const key = `${item.rawType}|${item.label}|${item.detail}`;
			if (seen.has(key)) {
				continue;
			}
			seen.add(key);
			output.push(item);
		}
		return output.sort((left, right) => left.label.localeCompare(right.label) || left.detail.localeCompare(right.detail));
	}

	function collectNotableEffects(tech) {
		const effects = [];
		for (const effect of SUPPORT_EFFECT_DEFS) {
			if (Number(tech[effect.key] || 0) > 0) {
				effects.push(effect.label);
			}
		}
		if (Number(tech.WorkerSpeedModifier || 0) !== 0) effects.push(`${formatSignedNumber(tech.WorkerSpeedModifier)}% worker speed`);
		if (Number(tech.UnitFortificationModifier || 0) !== 0) effects.push(`${formatSignedNumber(tech.UnitFortificationModifier)} fortify`);
		if (Number(tech.UnitBaseHealModifier || 0) !== 0) effects.push(`${formatSignedNumber(tech.UnitBaseHealModifier)} heal`);
		if (Number(tech.InternationalTradeRoutesChange || 0) !== 0) effects.push(`${formatSignedNumber(tech.InternationalTradeRoutesChange)} intl routes`);
		if (Number(tech.EmbarkedMoveChange || 0) !== 0) effects.push(`${formatSignedNumber(tech.EmbarkedMoveChange)} embarked move`);
		if (Number(tech.ExtraVotesPerDiplomat || 0) !== 0) effects.push(`${formatSignedNumber(tech.ExtraVotesPerDiplomat)} votes/diplomat`);
		if (Number(tech.InfluenceSpreadModifier || 0) !== 0) effects.push(`${formatSignedNumber(tech.InfluenceSpreadModifier)} influence spread`);
		if (Number(tech.FeatureProductionModifier || 0) !== 0) effects.push(`${formatSignedNumber(tech.FeatureProductionModifier)}% feature production`);
		if (Number(tech.ExtraWaterSeeFrom || 0) !== 0) effects.push(`${formatSignedNumber(tech.ExtraWaterSeeFrom)} water sight`);
		return effects;
	}

	function toTechRef(techType) {
		const row = TECH_ROW_BY_TYPE.get(techType);
		return {
			type: techType,
			label: row ? resolveDisplayName(row, "Type") : formatIdentifier(techType, ["TECH_"]),
		};
	}

	function resolveDisplayName(row, fallbackField = "Type") {
		const description = String(row?.Description || row?.ShortDescription || "").trim();
		return description ? resolveText(description) : formatIdentifier(row?.[fallbackField] || "Unknown");
	}

	function resolveText(value) {
		const text = String(value || "").trim();
		if (!text) {
			return "";
		}
		if (text.startsWith("TXT_KEY_")) {
			const localized = TEXT_BY_TAG.get(text);
			if (localized) {
				return cleanLocalizedText(localized);
			}
			return formatTextKey(text);
		}
		return cleanLocalizedText(text);
	}

	function tableRows(tableName) {
		return overlay ? OVERLAY_ROWS_BY_TABLE.get(tableName) || BASE_ROWS_BY_TABLE.get(tableName) || [] : BASE_ROWS_BY_TABLE.get(tableName) || [];
	}

	function baseTableRows(tableName) {
		return BASE_ROWS_BY_TABLE.get(tableName) || [];
	}

	function findRowByType(tableName, typeValue) {
		return tableRows(tableName).find((entry) => entry.Type === typeValue);
	}

	function hasBaseTypeRow(tableName, typeValue) {
		return baseTableRows(tableName).some((entry) => entry.Type === typeValue);
	}

	function resolveTypeName(tableName, typeValue) {
		const row = findRowByType(tableName, typeValue);
		return row ? resolveDisplayName(row, "Type") : formatIdentifier(typeValue);
	}

	function cleanLocalizedText(value) {
		return String(value || "")
			.replace(/\[NEWLINE\]/g, " ")
			.replace(/\[LINK=[^\]]+\]/gi, "")
			.replace(/\[\/LINK\]/gi, "")
			.replace(/\[\\LINK\]/gi, "")
			.replace(/\[LINK\]/gi, "")
			.replace(/\[[A-Z0-9_]+\]/g, "")
			.replace(/\s+/g, " ")
			.trim();
	}

	function formatTextKey(value) {
		return formatIdentifier(
			String(value || "")
				.replace(/^TXT_KEY_/, "")
				.replace(/_(TITLE|DESC|HELP|SHORT|STRATEGY|PEDIA|TEXT|QUOTE)$/, ""),
		);
	}

	function formatIdentifier(value, prefixes = []) {
		let output = String(value || "").trim();
		for (const prefix of prefixes) {
			if (output.startsWith(prefix)) {
				output = output.slice(prefix.length);
			}
		}
		output = output
			.replace(/^TXT_KEY_/, "")
			.replace(/^(TECH|BUILDING|UNIT|PROJECT|PROCESS|ROUTE|RESOURCE|PROMOTION|IMPROVEMENT|ERA|DOMAIN|YIELD|CIVILIZATION|RESOURCECLASS|UNITCLASS|BUILDINGCLASS|VICTORY)_/, "")
			.replace(/_/g, " ")
			.toLowerCase();
		return output.replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Unknown";
	}

	function pushToMapArray(map, key, value) {
		if (!map.has(key)) {
			map.set(key, []);
		}
		map.get(key).push(value);
	}

	function schemaRowHref(table, rowFilter, rowIndex) {
		return schemaHref(table, "rows", rowFilter, rowIndex);
	}

	function formatSignedNumber(value) {
		const number = Number(value || 0);
		return `${number > 0 ? "+" : ""}${number}`;
	}

	function formatYieldName(yieldType) {
		return formatIdentifier(yieldType, ["YIELD_"]);
	}

	function collectTypeYieldLines(tableName, typeField, typeValue, label = "Yields") {
		const rows = tableRows(tableName).filter((entry) => entry[typeField] === typeValue && Number(entry.Yield || entry.YieldChange || 0) !== 0);
		if (!rows.length) {
			return "";
		}
		const values = rows.map((entry) => `${formatSignedNumber(entry.Yield ?? entry.YieldChange)} ${formatYieldName(entry.YieldType)}`);
		return `${label}: ${values.join(", ")}`;
	}

	function collectResourceRequirementLine(unitType) {
		const rows = tableRows("Unit_ResourceQuantityRequirements").filter((entry) => entry.UnitType === unitType);
		if (!rows.length) {
			return "";
		}
		return `Requires: ${rows.map((entry) => `${resolveTypeName("Resources", entry.ResourceType)}${Number(entry.Cost || 0) > 1 ? ` x${entry.Cost}` : ""}`).join(", ")}`;
	}

	function collectProcessYieldLine(processType) {
		const rows = tableRows("Process_ProductionYields").filter((entry) => entry.ProcessType === processType && Number(entry.Yield || 0) !== 0);
		if (!rows.length) {
			return "";
		}
		return `Converts: ${rows.map((entry) => `${formatSignedNumber(entry.Yield)} ${formatYieldName(entry.YieldType)}`).join(", ")}`;
	}

	let activeItem = $state("");
	let trigger = null;
	let pinned = false;
	let closeTimer;

	function closePreview() {
		clearTimeout(closeTimer);
		activeItem = "";
		trigger = null;
		pinned = false;
	}

	function showPreview(id, button, pin = false) {
		clearTimeout(closeTimer);
		if (pinned && !pin) return;
		if (pin && pinned && trigger === button) {
			closePreview();
			return;
		}
		activeItem = id;
		trigger = button;
		pinned = pin;
	}

	function leavePreview() {
		if (!pinned) {
			clearTimeout(closeTimer);
			closeTimer = setTimeout(closePreview, 180);
		}
	}

	function anchorPopover(element, anchor, preferSide = false) {
		element.showPopover();
		function position() {
			const rect = anchor.getBoundingClientRect();
			const margin = 12;
			const width = document.documentElement.clientWidth;
			const height = window.innerHeight;
			const w = element.offsetWidth, h = element.offsetHeight;
			const right = width - rect.right, below = height - rect.bottom;
			const side = preferSide || (Math.max(below,rect.top) < h + 2*margin && Math.max(right,rect.left) >= w + 2*margin);
			let left = rect.left, top = rect.top;
			if (side) {
				left = right >= w + 2*margin || right >= rect.left ? rect.right + margin : rect.left - w - margin;
				if (!preferSide) top -= (h - rect.height) / 2;
			} else {
				top = below >= h + 2*margin || below >= rect.top ? rect.bottom + margin : rect.top - margin - h;
			}
			element.style.left = Math.max(margin, Math.min(left, width - w - margin)) + "px";
			element.style.top = Math.max(margin, Math.min(top, height - h - margin)) + "px";
		}
		position();
		const resize = new ResizeObserver(position);
		resize.observe(element);
		resize.observe(anchor);
		window.addEventListener("resize", position);
		window.addEventListener("scroll", position, true);
		return () => {
			resize.disconnect();
			window.removeEventListener("resize", position);
			window.removeEventListener("scroll", position, true);
		};
	}

	function placePreview(element) {
		const button = element.previousElementSibling;
		const stop = anchorPopover(element, button);
		return {
			destroy() {
				stop();
				if (trigger === button) closePreview();
			},
		};
	}

	function placeDetails(element) {
		if (element instanceof HTMLDialogElement) {
			element.showModal();
			return { destroy() { element.close(); } };
		}
		const card = document.getElementById(selected);
		const anchor = layout === "list" ? opener || card?.querySelector(".open-tech") : card;
		const stop = anchorPopover(element, anchor || shell, true);
		if (opener?.matches(":focus-visible")) element.querySelector(".close").focus({preventScroll:true});
		return { destroy:stop };
	}

	function dismissOutside(event) {
		if (event.target.closest(".manual-copy-dialog")) return;
		if (trigger && !trigger.contains(event.target) && !trigger.nextElementSibling?.contains(event.target)) closePreview();
		if (event.type !== "pointerdown" || !panel) return;
		if (panel.matches(":modal")) {
			if (event.target !== panel) return;
			const rect = panel.getBoundingClientRect();
			if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
				event.preventDefault();
				closeSelection();
			}
		} else if (!panel.contains(event.target) && !event.target.closest('[aria-haspopup="dialog"],a,.rules,.modes,.center-selection')) {
			closeSelection(false);
		}
	}

	function dismissPreview() {
		trigger?.focus({ preventScroll: true });
		closePreview();
	}

	function dismissWithKeyboard(event) {
		if (event.key === "Escape" && trigger) {
			if (trigger.nextElementSibling?.contains(document.activeElement)) dismissPreview();
			else closePreview();
		}
	}

	function buildEntityPreview(tableName, row, contextRow = null) {
		if (!row) {
			return null;
		}

		const displayName = resolveDisplayName(row, "Type");
		const stats = [];
		let description = "";

		switch (tableName) {
			case "Units":
				if (row.Class) stats.push(`Class: ${formatIdentifier(row.Class, ["UNITCLASS_"])}`);
				if (row.Domain) stats.push(`Domain: ${formatIdentifier(row.Domain, ["DOMAIN_"])}`);
				if (Number(row.Cost || 0) > 0) stats.push(`Cost: ${row.Cost}`);
				if (Number(row.FaithCost || 0) > 0) stats.push(`Faith: ${row.FaithCost}`);
				if (Number(row.Combat || 0) > 0) stats.push(`Combat: ${row.Combat}`);
				if (Number(row.RangedCombat || 0) > 0) stats.push(`Ranged: ${row.RangedCombat}`);
				if (Number(row.Range || 0) > 0) stats.push(`Range: ${row.Range}`);
				if (Number(row.Moves || 0) > 0) stats.push(`Moves: ${row.Moves}`);
				if (row.CombatClass) stats.push(`Role: ${formatIdentifier(row.CombatClass, ["UNITCOMBAT_"])}`);
				const unitRequirementLine = collectResourceRequirementLine(row.Type);
				if (unitRequirementLine) stats.push(unitRequirementLine);
				break;
			case "Buildings":
				if (row.BuildingClass) stats.push(`Class: ${formatIdentifier(row.BuildingClass, ["BUILDINGCLASS_"])}`);
				if (Number(row.Cost || 0) > 0) stats.push(`Cost: ${row.Cost}`);
				if (Number(row.GoldMaintenance || 0) > 0) stats.push(`Maintenance: ${row.GoldMaintenance}`);
				if (Number(row.FaithCost || 0) > 0) stats.push(`Faith: ${row.FaithCost}`);
				if (Number(row.MaxGlobalInstances || 0) > 0 || row.WonderSplashImage) stats.push("World Wonder");
				if (Number(row.MaxPlayerInstances || 0) > 0) stats.push("National Wonder");
				if (Number(row.Happiness || 0) !== 0) stats.push(`Happiness: ${formatSignedNumber(row.Happiness)}`);
				if (Number(row.CultureRateModifier || 0) !== 0) stats.push(`Culture mod: ${formatSignedNumber(row.CultureRateModifier)}%`);
				if (Number(row.GreatPeopleRateModifier || 0) !== 0) stats.push(`Great people: ${formatSignedNumber(row.GreatPeopleRateModifier)}%`);
				if (row.SpecialistType) stats.push(`Specialist: ${formatIdentifier(row.SpecialistType, ["SPECIALIST_"])}`);
				const buildingYieldLine = collectTypeYieldLines("Building_YieldChanges", "BuildingType", row.Type);
				if (buildingYieldLine) stats.push(buildingYieldLine);
				break;
			case "Projects":
				if (Number(row.Cost || 0) > 0) stats.push(`Cost: ${row.Cost}`);
				if (row.VictoryPrereq) stats.push(`Victory: ${formatIdentifier(row.VictoryPrereq, ["VICTORY_"])}`);
				if (Number(row.MaxGlobalInstances || 0) > 0) stats.push(`Global cap: ${row.MaxGlobalInstances}`);
				if (Number(row.MaxTeamInstances || 0) > 0) stats.push(`Team cap: ${row.MaxTeamInstances}`);
				break;
			case "Processes":
				const processYieldLine = collectProcessYieldLine(row.Type);
				if (processYieldLine) stats.push(processYieldLine);
				break;
			case "Builds":
				if (Number(row.Time || 0) > 0) stats.push(`Time: ${row.Time}`);
				if (row.FeatureType) stats.push(`Feature: ${resolveTypeName("Features", row.FeatureType)}`);
				if (row.ImprovementType) stats.push(`Improvement: ${resolveTypeName("Improvements", row.ImprovementType)}`);
				if (row.RouteType) stats.push(`Route: ${resolveTypeName("Routes", row.RouteType)}`);
				if (row.ResourceType) stats.push(`Resource: ${resolveTypeName("Resources", row.ResourceType)}`);
				if (row.RemoveRoute) stats.push("Removes route");
				if (row.Repair) stats.push("Repairs tile");
				break;
			case "Improvements":
				if (contextRow?.YieldType && Number(contextRow.Yield || 0) !== 0) stats.push(`Yield: ${formatSignedNumber(contextRow.Yield)} ${formatYieldName(contextRow.YieldType)}`);
				if (Number(contextRow?.Time || 0) > 0) stats.push(`Build time: ${contextRow.Time}`);
				if (row.CivilizationType) stats.push(`Civ: ${formatIdentifier(row.CivilizationType, ["CIVILIZATION_"])}`);
				if (row.CreatedByGreatPerson) stats.push("Great person improvement");
				const improvementYieldLine = collectTypeYieldLines("Improvement_Yields", "ImprovementType", row.Type, "Base yields");
				if (improvementYieldLine) stats.push(improvementYieldLine);
				break;
			case "Routes":
				if (Number(contextRow?.MovementChange || 0) !== 0) stats.push(`Move change: ${formatSignedNumber(contextRow.MovementChange)}`);
				if (Number(contextRow?.Time || 0) > 0) stats.push(`Build time: ${contextRow.Time}`);
				if (Number(row.Movement || 0) !== 0) stats.push(`Base movement: ${row.Movement}`);
				if (Number(row.GoldMaintenance || 0) > 0) stats.push(`Maintenance: ${row.GoldMaintenance}`);
				const routeYieldLine = collectTypeYieldLines("Route_Yields", "RouteType", row.Type);
				if (routeYieldLine) stats.push(routeYieldLine);
				break;
			case "UnitPromotions":
				if (Number(row.CombatPercent || 0) !== 0) stats.push(`Combat: ${formatSignedNumber(row.CombatPercent)}%`);
				if (Number(row.CityAttack || 0) !== 0) stats.push(`City attack: ${formatSignedNumber(row.CityAttack)}%`);
				if (Number(row.CityDefense || 0) !== 0) stats.push(`City defense: ${formatSignedNumber(row.CityDefense)}%`);
				if (Number(row.MovesChange || 0) !== 0) stats.push(`Moves: ${formatSignedNumber(row.MovesChange)}`);
				if (Number(row.RangeChange || 0) !== 0) stats.push(`Range: ${formatSignedNumber(row.RangeChange)}`);
				if (Number(row.VisibilityChange || 0) !== 0) stats.push(`Sight: ${formatSignedNumber(row.VisibilityChange)}`);
				break;
			case "Resources":
				if (row.ResourceClassType) stats.push(`Class: ${formatIdentifier(row.ResourceClassType, ["RESOURCECLASS_"])}`);
				if (row.TechReveal) stats.push(`Reveal: ${resolveTypeName("Technologies", row.TechReveal)}`);
				if (row.TechCityTrade) stats.push(`Trade: ${resolveTypeName("Technologies", row.TechCityTrade)}`);
				if (Number(row.Happiness || 0) !== 0) stats.push(`Happiness: ${formatSignedNumber(row.Happiness)}`);
				break;
			case "Technologies":
				if (contextRow?.DomainType) stats.push(`Domain: ${formatIdentifier(contextRow.DomainType, ["DOMAIN_"])}`);
				if (Number(contextRow?.Range || 0) !== 0) stats.push(`Range: ${formatSignedNumber(contextRow.Range)}`);
				if (Number(contextRow?.Moves || 0) !== 0) stats.push(`Moves: ${formatSignedNumber(contextRow.Moves)}`);
				if (contextRow?.CivilizationType) stats.push(`Civ: ${formatIdentifier(contextRow.CivilizationType, ["CIVILIZATION_"])}`);
				break;
			case "Civilizations":
				if (row.ShortDescription) stats.push(`Short: ${resolveText(row.ShortDescription)}`);
				if (row.Adjective) stats.push(`Adjective: ${resolveText(row.Adjective)}`);
				if (row.DefaultPlayerColor) stats.push(`Color: ${formatIdentifier(row.DefaultPlayerColor, ["PLAYERCOLOR_"])}`);
				if (row.ArtStyleType) stats.push(`Art style: ${formatIdentifier(row.ArtStyleType, ["ARTSTYLE_"])}`);
				if (contextRow?.TechType) stats.push(`Blocked tech: ${resolveTypeName("Technologies", contextRow.TechType)}`);
				break;
		}

		if (row.Help) {
			description = resolveText(row.Help);
		}

		return {
			title: displayName || formatIdentifier(row.Type || "Unknown"),
			rawType: row.Type || "",
			stats: stats.filter(Boolean),
			description,
			icon: iconStyle(row.Type),
		};
	}

	function summarizeUnit(row) {
		const bits = [];
		if (Number(row.Combat || 0) > 0) bits.push(`C${row.Combat}`);
		if (Number(row.RangedCombat || 0) > 0) bits.push(`R${row.RangedCombat}`);
		if (Number(row.Range || 0) > 0) bits.push(`Rg${row.Range}`);
		if (Number(row.Moves || 0) > 0) bits.push(`Mv${row.Moves}`);
		if (row.Class) bits.push(formatIdentifier(row.Class, ["UNITCLASS_"]));
		return bits.join(", ");
	}

	function summarizeBuilding(row) {
		const bits = [];
		if (Number(row.Cost || 0) > 0) bits.push(`Cost ${row.Cost}`);
		if (Number(row.GoldMaintenance || 0) > 0) bits.push(`Maint ${row.GoldMaintenance}`);
		if (row.BuildingClass) bits.push(formatIdentifier(row.BuildingClass, ["BUILDINGCLASS_"]));
		if (Number(row.FaithCost || 0) > 0) bits.push(`Faith ${row.FaithCost}`);
		return bits.join(", ");
	}

	function summarizeProject(row) {
		const bits = [];
		if (Number(row.Cost || 0) > 0) bits.push(`Cost ${row.Cost}`);
		if (row.VictoryPrereq) bits.push(formatIdentifier(row.VictoryPrereq, ["VICTORY_"]));
		if (Number(row.MaxTeamInstances || 0) > 0) bits.push(`Team ${row.MaxTeamInstances}`);
		return bits.join(", ");
	}

	function summarizeProcess(row) {
		return row.Help ? resolveText(row.Help) : "City process";
	}

	function summarizeBuild(row) {
		const bits = [];
		if (Number(row.Time || 0) > 0) bits.push(`Time ${row.Time}`);
		if (row.Repair) bits.push("Repair");
		if (row.RemoveRoute) bits.push("Remove route");
		return bits.join(", ") || "Tile action";
	}

	function summarizeImprovement(row, build) {
		const bits = [];
		if (Number(build.Time || 0) > 0) bits.push(`Build ${build.Time}`);
		if (row.CreatedByGreatPerson) bits.push("Great person");
		if (row.CivilizationType) bits.push(formatIdentifier(row.CivilizationType, ["CIVILIZATION_"]));
		return bits.join(", ") || "Improvement";
	}

	function summarizeRoute(row, build) {
		const bits = [];
		if (Number(build.Time || 0) > 0) bits.push(`Build ${build.Time}`);
		if (Number(row.GoldMaintenance || 0) > 0) bits.push(`Maint ${row.GoldMaintenance}`);
		if (Number(row.Movement || 0) > 0) bits.push(`Move ${row.Movement}`);
		return bits.join(", ");
	}

	function summarizePromotion(row) {
		const bits = [];
		if (Number(row.CombatPercent || 0) !== 0) bits.push(`${formatSignedNumber(row.CombatPercent)}% combat`);
		if (Number(row.CityAttack || 0) !== 0) bits.push(`${formatSignedNumber(row.CityAttack)}% city atk`);
		if (Number(row.CityDefense || 0) !== 0) bits.push(`${formatSignedNumber(row.CityDefense)}% city def`);
		if (Number(row.MovesChange || 0) !== 0) bits.push(`${formatSignedNumber(row.MovesChange)} moves`);
		if (Number(row.RangeChange || 0) !== 0) bits.push(`${formatSignedNumber(row.RangeChange)} range`);
		return bits.join(", ") || (row.Help ? resolveText(row.Help) : "Promotion");
	}

	function summarizeResource(row, modeLabel) {
		const bits = [modeLabel];
		if (row.ResourceClassType) bits.push(formatIdentifier(row.ResourceClassType, ["RESOURCECLASS_"]));
		return bits.join(", ");
	}
</script>

{#snippet itemRow(item, id, labels, showChange = false, inTree = false)}
	<button type="button" class="dense-item-row" class:named={labels}
		title={inTree && activeItem !== id ? item.label : undefined}
		aria-label={item.label + (item.variant ? ", " + item.variant : "") + (item.government ? " Unique Government" : "")} aria-expanded={activeItem === id}
		aria-controls={activeItem === id ? id + "-info" : undefined}
		onpointermove={(e) => {
			if (inTree || e.pointerType === "touch") return;
			if (activeItem === id) clearTimeout(closeTimer);
			else showPreview(id, e.currentTarget);
		}}
		onpointerleave={leavePreview}
		onfocus={(e) => {
			if (!inTree && e.currentTarget.matches(":focus-visible") && trigger !== e.currentTarget) {
				closePreview();
				showPreview(id, e.currentTarget);
			}
		}}
		onclick={(e) => showPreview(id, e.currentTarget, true)}>
		{#if item.preview?.icon}<span class="dense-item-icon" style={item.preview.icon} aria-hidden="true"></span>{/if}
		{#if labels}
			<span class="dense-item-copy">
				<span>{@render highlight(item.label)}</span>
				{#if showChange && item.detail}<small>{@render highlight(item.detail)}</small>{/if}
				{#if item.variant}<small>{item.variant}</small>{/if}
				{#if item.government}<small class="government-tag">Unique Government</small>{/if}
			</span>
		{/if}
	</button>
	{#if activeItem === id}
		<section popover="manual" use:placePreview class="dense-preview" id={id + "-info"} aria-labelledby={id + "-title"}
			onpointerenter={() => clearTimeout(closeTimer)} onpointerleave={leavePreview} onfocusin={() => { clearTimeout(closeTimer); pinned = true; }}>
			<header>
				{#if item.preview?.icon}<span class="dense-preview-media" style={item.preview.icon} aria-hidden="true"></span>{/if}
				<h4 id={id + "-title"}>{item.preview?.title || item.label}</h4>
				<button class="preview-close" type="button" aria-label="Close item details" onclick={dismissPreview}>×</button>
			</header>
			{#if item.variant}<small>{item.variant}</small>{/if}
			{#if item.government}<p><strong class="government-tag">{item.government}</strong></p>{/if}
			{#if item.preview?.description}<p>{item.preview.description}</p>{/if}
			{#if item.preview?.stats?.length}
				<ul>{#each item.preview.stats as stat}<li>{stat}</li>{/each}</ul>
			{:else if item.detail}
				<p>{item.detail}</p>
			{/if}
			{#if item.preview?.rawType}{@render identifier(item.preview.rawType)}{/if}
			{#if Object.hasOwn(catalog, item.rawType)}
				<a href={hrefFor(selection(item.rawType))} onclick={e => link(e,selection(item.rawType))}>View upgrade path →</a>
			{/if}
			{#if item.schemaAvailable}
				<a href={schemaRowHref(item.schemaTableName, item.schemaType)} target="_blank" rel="noopener noreferrer">
					{dataset === "base" ? "View schema row" : "View base schema row"} <ArrowUpRight />
				</a>
			{/if}
		</section>
	{/if}
{/snippet}

<svelte:window onpointerdown={dismissOutside} onfocusin={dismissOutside} onkeydown={keyboard} onscroll={scrollEra} />

{#snippet highlight(text)}
	{@const start = term ? text.toLowerCase().indexOf(query.trim().toLowerCase()) : -1}
	{#if start < 0}{text}{:else}{text.slice(0,start)}<mark>{text.slice(start, start+query.trim().length)}</mark>{text.slice(start+query.trim().length)}{/if}
{/snippet}

{#snippet refs(title, items)}
	{#if items.length}
		<div class="refs"><span>{title}</span>
			<div class="ref-links">
				{#each items as ref}
					<a class="mini-pill" href={hrefFor(selection(ref.type))} onclick={e => link(e, selection(ref.type))}>{@render highlight(ref.label)}</a>
				{/each}
			</div>
		</div>
	{/if}
{/snippet}

{#snippet identifier(value)}
	<button class="identifier" title="Copy identifier" aria-label={"Copy " + value} onclick={() => copy(value)}>
		<code>{value}</code>
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
			<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1"/>
		</svg>
	</button>
{/snippet}

{#snippet starButton(id, title)}
	<button class="star" aria-pressed={favorite(id)} aria-label={"Favorite " + title} title={favorite(id) ? "Remove favorite" : "Add favorite"} onclick={() => star(id)}>{favorite(id) ? "★" : "☆"}</button>
{/snippet}

{#snippet unlocks(t, full = false)}
	<div class="unlocks" class:full>
		{#each t.groups as group}
			{@const key = t.type + "-" + group.id}
			{@const change = t.supportGroups.includes(group)}
			<div class="group">
				<span class="group-name">{group.label} <b>{group.items.length}</b></span>
				<div class="items">
					{#each group.items as item, index}
						{@const labels = full || change || !item.preview?.icon || !!item.government || t.match?.item === item
							|| (!!item.variant && types.includes("unique"))}
						{@render itemRow(item, (full ? "details-" : "") + key + "-" + index, labels, change)}
					{/each}
				</div>
			</div>
		{/each}
	</div>
{/snippet}

{#snippet techCard(t)}
	<article class="tech-card" class:chosen={selected === t.type} id={t.type}>
		<header>
			<button class="open-tech" onclick={e => choose(t.type,e.currentTarget)} aria-haspopup="dialog" aria-expanded={selected === t.type}>
				<span class="tech-art" style={t.icon}></span>
				<span><strong>{@render highlight(t.title)}</strong><small>{numberFormatter.format(t.cost)} science</small></span>
			</button>
			{@render starButton(t.type,t.title)}
		</header>
		{#if t.match}<div class="reason">{@render highlight(t.match.reason)}</div>{/if}
		<div class="relations">
			{#if !t.prereqs.length && !t.orPrereqs.length}<small>Starting technology</small>{/if}
			{@render refs("Requires", t.prereqs)}
			{@render refs("Any of", t.orPrereqs)}
			{@render refs("Leads to", t.leads)}
		</div>
		{#if layout === "grid"}
			{#if t.effects.length}<p class="effects">{@render highlight(t.effects.join(", "))}</p>{/if}
			{@render unlocks(t)}
		{:else}
			<div class="summary">
				{#if t.match?.item}
					{@render itemRow(t.match.item, t.type+"-result", true)}
				{:else}
					{t.groups.map(g => g.label + " " + g.items.length).join(", ") || t.effects.join(", ") || "No unlocks"}
				{/if}
				{@render identifier(t.type)}
			</div>
		{/if}
		<footer>
			<button class="text-action" onclick={e => choose(t.type,e.currentTarget)} aria-haspopup="dialog">View details</button>
			{#if t.schemaAvailable}
				<a class="schema" href={schemaRowHref("Technologies",t.type)} target="_blank" rel="noopener noreferrer">{dataset === "base" ? "Schema" : "Base schema"} <ArrowUpRight /></a>
			{/if}
		</footer>
	</article>
{/snippet}

{#snippet inspector(t)}
	{#if mobile.current}
		<dialog class="inspector" aria-label="Technology details" bind:this={panel} use:placeDetails
			oncancel={event => { event.preventDefault(); closeSelection(); }}>
			{@render techDetails(t)}
		</dialog>
	{:else}
		<div class="inspector" role="dialog" popover="manual" aria-label="Technology details" bind:this={panel} use:placeDetails>
			{@render techDetails(t)}
		</div>
	{/if}
{/snippet}

{#snippet techDetails(t)}
	<div class="detail-title">
		<span class="tech-art" style={t.icon}></span>
		<div>
			<h2>{t.title}</h2>
			<small>{t.eraLabel}, {numberFormatter.format(t.cost)} science{overlay?.researchPercent ? " on Standard" : ""}</small>
		</div>
		<button class="close" aria-label="Close technology details" onclick={() => closeSelection()}>×</button>
	</div>
	<div class="tools">
		{@render starButton(t.type,t.title)}
		<button onclick={() => copy(href, "Link")}>Copy link</button>
		{#if t.schemaAvailable}<a class="schema" href={schemaRowHref("Technologies",t.type)} target="_blank" rel="noopener noreferrer">{dataset === "base" ? "Schema" : "Base schema"} <ArrowUpRight /></a>{/if}
	</div>
	<div class="relations">
		{@render refs("Requires", t.prereqs)}
		{@render refs("Any of", t.orPrereqs)}
		{@render refs("Leads to", t.leads)}
		{#if layout !== "tree" || filtered}
			<button class="text-action" onclick={() => { save("layout","tree"); go({...filters,layout:"tree"}); }}>Trace in full tree →</button>
		{/if}
	</div>
	{#if t.help}<p>{t.help}</p>{/if}
	{#if t.description && t.description !== t.title}<p>{t.description}</p>{/if}
	{#if t.notableEffects.length}<section><h3>Effects</h3><p>{t.notableEffects.join(", ")}</p></section>{/if}
	{#if t.groups.length}<section><h3>Unlocks and changes</h3>{@render unlocks(t,true)}</section>{/if}
	<section class="database">
		<h3>Database</h3>
		<small>Grid X {t.gridX}, Y {t.gridY}</small>
		{#each [t.type,t.descriptionKey,t.row.Help,t.row.Civilopedia,t.row.Quote].filter(Boolean) as key}
			{@render identifier(key)}
		{/each}
	</section>
{/snippet}

<div class="tech-viewer" class:fullscreen bind:this={shell}>
	<div class="page-head">
		<h1>Tech Tree Viewer</h1>
		<div class="tools tabs" role="group" aria-label="Viewer mode">
			<button aria-pressed={!isUnits} onclick={() => switchView(false)}>Technologies</button>
			<button aria-pressed={isUnits} onclick={() => switchView(true)}>Unit upgrade paths</button>
		</div>
	</div>
	<div class="controls">
		<div class="controls-top">
			<div class="tools rules" role="group" aria-label="Tech tree dataset">
				{#each Object.entries(datasets) as [key,label]}
					<button aria-pressed={dataset === key} onclick={() => selectDataset(key)}>{label}</button>
				{/each}
			</div>
			<div class="tools collection" role="group" aria-label="Saved items">
				<button aria-pressed={saved === "favorites"} onclick={() => changeFilter({shelf:saved === "favorites" ? "" : "favorites"})}>☆ Favorites</button>
				<button aria-pressed={saved === "recent"} onclick={() => changeFilter({shelf:saved === "recent" ? "" : "recent"})}>Recent</button>
			</div>
		</div>
		<div class="search-row">
			<div class="lookup">
				<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg>
				<input type="search" bind:this={searchInput} autocomplete="off" value={query}
					aria-label={isUnits ? "Find a unit" : "Search Techs, Unlocks, Effects"}
					placeholder={isUnits ? "Search units or IDs…" : "Search techs, unlocks, effects…"}
					aria-controls={suggesting && term && suggestions.length ? "tree-suggestions" : undefined}
					aria-activedescendant={suggesting && suggestions[suggestion] ? "option-"+suggestion : undefined}
					onfocus={() => suggesting = true} onblur={() => suggesting = false}
					onkeydown={searchKeys} oninput={e => { suggesting = true; suggestion = -1; changeFilter({q:e.currentTarget.value},true); }}/>
				{#if query}<button aria-label="Clear search" onclick={() => { changeFilter({q:""},true); searchInput.focus(); }}>×</button>{:else}<kbd>/</kbd>{/if}
				{#if suggesting && term && suggestions.length}
					<div id="tree-suggestions" role="listbox" aria-label="Search suggestions">
						{#each suggestions as item, i}
							<button role="option" id={"option-"+i} aria-selected={suggestion === i} tabindex="-1"
								onpointerdown={e => e.preventDefault()} onclick={() => choose(item.id)}>
								<span class="suggest-art" style={item.icon}></span>
								<strong>{@render highlight(item.name)}</strong><small>{@render highlight(item.why)}</small>
							</button>
						{/each}
					</div>
				{/if}
			</div>
			{#if !isUnits}
				<div class="tools modes" role="group" aria-label="Technology layout">
					{#each ["tree","grid","list"] as mode}
						<button aria-pressed={layout === mode} onclick={() => setLayout(mode)}>
							<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								{#if mode === "grid"}<path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"/>
								{:else if mode === "tree"}<path d="M2 8h4v4H2zM14 2h4v4h-4zM14 14h4v4h-4zM6 10h4M14 4h-4v12h4"/>
								{:else}<path d="M2 4h1m4 0h11M2 10h1m4 0h11M2 16h1m4 0h11"/>{/if}
							</svg>
							{mode[0].toUpperCase()+mode.slice(1)}
						</button>
					{/each}
				</div>
			{/if}
			<button class="filter-trigger" aria-expanded={filtersOpen} onclick={() => filtersOpen = !filtersOpen}>Filters{filterCount ? " (" + filterCount + ")" : ""}</button>
		</div>
		{#if filtersOpen && !isUnits}
			<div class="tools filters" role="group" aria-label="Era filter">
				<span>Era</span>
				<button aria-pressed={!eras.length} onclick={() => changeFilter({era:""})}>All</button>
				{#each ERA_ROWS as era}
					<button aria-pressed={eras.includes(era.Type)} onclick={() => changeFilter({era:toggle(eras,era.Type).join(",")})}>{resolveDisplayName(era).replace(/ Era$/, "")}</button>
				{/each}
			</div>
			<div class="tools filters" role="group" aria-label="Unlock category">
				<span>Unlocks</span>
				{#each available as key}
					<button aria-pressed={types.includes(key)} onclick={() => changeFilter({category:toggle(types,key).join(",")})}>{categories[key]}</button>
				{/each}
			</div>
		{/if}
	</div>

	{#if techTreeDataLoading || overlayLoading}
		<div role="status" class="skeleton">Loading research data…</div>
	{:else if techTreeDataError || overlayError}
		<p role="alert">{techTreeDataError || overlayError} <button onclick={() => restoreLocation()}>Retry</button></p>
	{:else}
		<div class="sticky" bind:this={navigatorBar}>
			<div class="tools counts">
				<strong aria-live="polite">{count} {isUnits ? count === 1 ? "unit" : "units" : count === 1 ? "technology" : "technologies"}</strong>
				{#if overlay?.researchPercent && !isUnits}
					<small>Standard science before player modifiers</small>
				{/if}
				{#if filtered}<button class="text-action" onclick={() => changeFilter(filters)}>Clear filters</button>{/if}
				<button class="jump-search" aria-label="Back to search" aria-keyshortcuts="/" title="Search (/), previous and next result ([ and ]), close (Esc)" onclick={() => {searchInput.focus(); searchInput.select();}}>Search</button>
			</div>
			{#if !isUnits && groups.length}
				<div class="tools jumps">
					<button aria-label="Previous era" disabled={!eraIndex} onclick={() => jumpEra(groups[eraIndex-1]?.eraType)}>‹</button>
					<select aria-label="Jump to era" value={groups[eraIndex].eraType} onchange={e => jumpEra(e.currentTarget.value)}>
						{#each groups as group}<option value={group.eraType}>{group.eraLabel} ({group.techs.length})</option>{/each}
					</select>
					<button aria-label="Next era" disabled={eraIndex === groups.length-1} onclick={() => jumpEra(groups[eraIndex+1]?.eraType)}>›</button>
					{#if layout !== "tree"}
						{@const open = groups.some(g => !collapsed.includes(g.eraType))}
						<button class="toggle-all" onclick={() => collapsed = open ? groups.map(g => g.eraType) : []}>{open ? "Collapse all" : "Expand all"}</button>
					{/if}
				</div>
			{/if}
			<button class="back-top" title="Return to top" aria-label="Return to top" onclick={() => fullscreen ? shell.scrollTo(0,0) : window.scrollTo(0,0)}>↑</button>
		</div>
		{#if !count}
			<div class="empty"><h2>{saved ? "No matching " + saved + " items" : "No matches"}</h2>
				<p>{saved === "favorites" ? "Use the star on a technology or unit to save it here." : saved === "recent" ? "Open a technology or unit to add it to your history." : "Try another name or clear the active filters."}</p>
				<button onclick={() => changeFilter(filters)}>Show all {isUnits ? "units" : "technologies"}</button>
			</div>
		{/if}
		{#if isUnits}
			{#key dataset}
				<UnitUpgradePaths {dataset} {iconStyle} {schemaRowHref} {lines} units={catalog} {technologies}
					{selected} {unitIds} {domains} {combat} {resource} {path} {only} {filtersOpen} {filtered}
					{choose} {go} {hrefFor} {selection} {link} {changeFilter} {starButton} {identifier}/>
			{/key}
		{:else if count}
			<div class="workspace">
				<div class="content" class:list={layout === "list"}>
					{#if layout === "tree"}
						<TechnologyTree bind:this={tree} eras={groups} {selected} {vertical} {activeEra} {choose} {itemRow} {fullscreen}
							change={flow => go({ flow })} onEra={id => activeEra = id} toggleFullscreen={() => fullscreen = !fullscreen}/>
					{:else}
						{#each groups as group (group.eraType)}
							{@const closed = collapsed.includes(group.eraType)}
							<section class="era" id={group.eraType}>
								<h2><button aria-expanded={!closed} onclick={() => collapsed = toggle(collapsed,group.eraType)}>
									<span>{group.eraLabel}</span><small>{group.techs.length} {group.techs.length === 1 ? "tech" : "techs"}, {group.count} unlocks</small>
									<b>{closed ? "+" : "−"}</b>
								</button></h2>
								{#if !closed}
									<div class="cards">{#each group.techs as t (t.type)}{@render techCard(t)}{/each}</div>
								{/if}
							</section>
						{/each}
					{/if}
				</div>
				{#if chosen}
					{#key dataset + layout + chosen.type}{@render inspector(chosen)}{/key}
				{/if}
			</div>
		{/if}
		{#if !isUnits}<HelpfulLinksPanel ariaLabel="Related tech tree tools" links={technologyLinks(chosen?.schemaAvailable ? chosen.type : "")} tone="tool" />{/if}
	{/if}
	<ManualCopyDialog bind:this={manualCopy} />
	<Toast {notice} />
</div>

<style>
	.dense-preview:popover-open {
		position: fixed;
		inset: auto;
		margin: 0;
		box-sizing: border-box;
		width: min(21rem, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
		user-select: text;
		cursor: auto;
		overflow: auto;
		overscroll-behavior: contain;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
		padding: 1rem;
		border: 1px solid var(--selected-border);
		border-radius: 0.85rem;
		background: var(--bg-grad-a);
		box-shadow: 0 8px 28px var(--shadow-soft);
		color: var(--ink);
		font-size: 0.95rem;
		line-height: 1.4;
	}

	.preview-close {
		margin-inline-start: auto;
		align-self: start;
		flex: none;
		cursor: pointer;
		padding: 0.15rem 0.5rem;
		font: inherit;
		line-height: 1.4;
		color: var(--ink);
		background: transparent;
		border: 1px solid var(--panel-border);
		border-radius: 0.35rem;
	}

	.dense-preview header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.dense-preview h4 {
		margin: 0;
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: 1.12rem;
		line-height: 1.2;
	}

	.dense-preview-media {
		width: 3.75rem;
		aspect-ratio: 1;
		flex: none;
		background-repeat: no-repeat;
	}

	.dense-preview p {
		margin: 0;
		white-space: pre-line;
	}

	.dense-preview ul {
		margin: 0;
		padding: 0.6rem 0 0;
		list-style: none;
		border-top: 1px solid var(--panel-border);
	}

	.dense-preview li + li {
		margin-top: 0.15rem;
	}

	.dense-preview code {
		font-size: 0.75rem;
		overflow-wrap: anywhere;
		color: var(--muted-ink);
	}

	.dense-preview a {
		color: var(--accent-soft);
		justify-self: start;
	}

</style>
