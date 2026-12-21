<script>
	import Toast from "./Toast.svelte";
	import { onMount, tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import ManualCopyDialog from "./ManualCopyDialog.svelte";
	import { religionLinks } from "../data/helpfulLinks.js";
	import catalog from "../data/religion-support.json";
	import { catalogEntries, fold, packKey, religionHref, searchPacks } from "../utils/religionCatalog.js";
	import { openReligionPreview } from "../utils/ddsHandoff.js";
	import "./religion-support.css";

	const packs = catalog.packs;
	const mobile = new MediaQuery("(max-width: 680px)");
	const entries = catalogEntries(packs);
	const tabs = { details: "Details", artwork: "Icon data", civilopedia: "Civilopedia" };
	const season = entries.filter(row => !row.pack.supplemental);
	const toggle = (list, key) => list.includes(key) ? list.filter(id => id !== key) : [...list, key];

	let notice = $state("");
	let manualCopy;
	function notify(text, kind = "success") {
		notice = { text, kind };
	}
	async function copy(value, label) {
		try { await navigator.clipboard.writeText(value); notify(label + " copied"); }
		catch { await manualCopy?.show(value, "Copy " + label.toLowerCase()); }
	}
	async function preview({ pack, religion }) {
		try { await openReligionPreview(pack, religion); }
		catch (error) { notify(error.message || "Unable to open the preview.", "error"); }
	}

	function read(key, fallback) {
		try {
			const value = JSON.parse(localStorage.getItem("cmc.religions." + key));
			if (Array.isArray(fallback)) return Array.isArray(value) ? value : fallback;
			return typeof value === typeof fallback ? value : fallback;
		} catch { return fallback; }
	}
	function save(key, value) {
		try { localStorage.setItem("cmc.religions." + key, JSON.stringify(value)); }
		catch { notify("Storage is unavailable. Changes will last for this visit.", "warning"); }
	}

	let query = $state("");
	let filtersOpen = $state(false);
	let keys = $state([]);
	let shelf = $state("");
	let layout = $state("grid");
	let descriptions = $state(read("descriptions", false));
	let favorites = $state(read("favorites", []));
	let recent = $state(read("recent", []));
	let collapsed = $state([]);
	let activePack = $state("");
	let suggesting = $state(false);
	let suggestion = $state(-1);
	let toolbar, search, dialog;
	let toolbarHeight = $state(120);
	let selected = $state.raw(null);
	let tab = $state("details");

	const groups = $derived(searchPacks(entries, query, keys, shelf, shelf === "favorites" ? favorites : [], shelf === "recent" ? recent : []));
	const rows = $derived(groups.flatMap(group => group.rows));
	const suggestions = $derived(query.trim() ? [...rows].sort((a, b) => b.match.score - a.match.score).slice(0, 6) : []);
	const showSuggestions = $derived(suggesting && suggestions.length > 0);
	const current = $derived(Math.max(0, groups.findIndex(group => group.key === activePack)));
	const allClosed = $derived(groups.every(group => collapsed.includes(group.key)));
	const position = $derived(selected ? rows.findIndex(row => row.religion.id === selected.religion.id) : -1);
	const filtered = $derived(!!(keys.length || query || shelf));

	function favorite(id) {
		favorites = toggle(favorites, id);
		save("favorites", favorites);
		if (shelf === "favorites" && selected?.religion.id === id && !favorites.includes(id)) dismiss();
	}
	function record(row) {
		if (shelf === "recent") return;
		const id = row.religion.id;
		recent = [id, ...recent.filter(other => other !== id)].slice(0, 60);
		save("recent", recent);
	}

	// Opening a dialog adds one Back step. Browsing inside it replaces that step.
	function writeLocation(push = false) {
		const url = new URL(location.href);
		url.hash = "";
		const params = url.searchParams;
		for (const name of ["q", "pack", "layout", "shelf", "religion", "tab", "source"]) params.delete(name);
		if (query) params.set("q", query);
		if (keys.length) params.set("pack", keys.join(","));
		if (shelf) params.set("shelf", shelf);
		if (layout === "list" || read("layout", "grid") !== layout) params.set("layout", layout);
		if (selected) {
			params.set("religion", selected.religion.type);
			if (selected.anchor !== selected.religion.type) params.set("source", packKey(selected.pack));
			if (tab !== "details") params.set("tab", tab);
		}
		if (push) window.history.pushState({ religionDialog: true }, "", url);
		else window.history.replaceState(window.history.state, "", url);
	}
	function openEntry(row, nextTab = "details", push = !selected) {
		search.blur();
		selected = row;
		tab = nextTab;
		record(row);
		writeLocation(push);
	}
	function dismiss() {
		if (!selected) return;
		if (window.history.state?.religionDialog) window.history.back();
		else {
			selected = null;
			writeLocation();
		}
	}
	function followAlias(row) {
		if (!rows.some(item => item.religion.id === row.religion.id)) {
			keys = [];
			shelf = query = "";
		}
		openEntry(row);
	}
	function move(delta) {
		const next = rows[position + delta];
		if (position >= 0 && next) openEntry(next, tab);
	}
	function switchTab(name) {
		tab = name;
		writeLocation();
	}
	$effect(() => {
		if (!selected) {
			if (dialog.open) dialog.close();
			return;
		}
		if (!dialog.open) dialog.showModal();
	});

	async function restore() {
		const params = new URLSearchParams(location.search);
		const requested = params.get("pack")?.split(",") || [];
		keys = packs.filter(pack => requested.includes(pack.id) || requested.includes(packKey(pack))).map(packKey);
		query = params.get("q") || "";
		shelf = ["favorites", "recent"].includes(params.get("shelf")) ? params.get("shelf") : "";
		layout = (params.get("layout") || read("layout", "grid")) === "list" ? "list" : "grid";
		const type = params.get("religion"), source = params.get("source");
		const wasOpen = !!selected;
		selected = type ? entries.find(row => row.religion.type === type &&
			(source ? packKey(row.pack) === source : !keys.length || keys.includes(packKey(row.pack)))) : null;
		tab = Object.hasOwn(tabs, params.get("tab")) ? params.get("tab") : "details";
		suggesting = false;
		if (selected) {
			record(selected);
			collapsed = collapsed.filter(key => key !== packKey(selected.pack));
		} else if (type) notify("This religion was not found in the selected packs.", "warning");
		const anchor = location.hash.slice(1);
		if (anchor) {
			const pack = packs.find(p => p.id === anchor) || entries.find(row => row.anchor === anchor)?.pack;
			if (pack) collapsed = collapsed.filter(key => key !== packKey(pack));
		}
		await tick();
		if (anchor || (selected && !wasOpen)) document.getElementById(anchor || selected.anchor)?.scrollIntoView({block: anchor ? "start" : "center", behavior: "instant"});
		trackPack();
	}
	onMount(() => {
		restore();
	});

	function filter() {
		collapsed = [];
		suggestion = -1;
		writeLocation();
		if (toolbar.parentElement.getBoundingClientRect().top < 0) toolbar.parentElement.scrollIntoView({behavior:"instant"});
		tick().then(trackPack);
	}
	function clearFilters() {
		keys = [];
		shelf = query = "";
		filter();
	}
	async function setLayout(mode) {
		const top = toolbar.getBoundingClientRect().bottom;
		const first = toolbar.parentElement.getBoundingClientRect().top < 0 &&
			rows.find(row => document.getElementById(row.anchor)?.getBoundingClientRect().bottom > top);
		layout = mode;
		save("layout", mode);
		writeLocation();
		await tick();
		if (first) document.getElementById(first.anchor)?.scrollIntoView({block:"start", behavior:"instant"});
		trackPack();
	}
	async function jump(group) {
		if (!group) return;
		collapsed = collapsed.filter(key => key !== group.key);
		await tick();
		document.getElementById(group.pack.id)?.scrollIntoView({block:"start", behavior:"instant"});
		activePack = group.key;
	}
	function trackPack() {
		if (!toolbar || !groups.length) return;
		const top = toolbar.getBoundingClientRect().bottom + 28;
		activePack = (groups.findLast(group => document.getElementById(group.pack.id)?.getBoundingClientRect().top <= top) || groups[0]).key;
	}
	function searchKeys(e) {
		if (e.key === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			query = "";
			filter();
			search.blur();
		} else if (suggestions.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
			e.preventDefault();
			suggesting = true;
			suggestion = e.key === "ArrowDown" ? (suggestion + 1) % suggestions.length
				: suggestion <= 0 ? suggestions.length - 1 : suggestion - 1;
			tick().then(() => document.getElementById("religion-option-" + suggestion)?.scrollIntoView({ block: "nearest" }));
		} else if (suggestions.length && e.key === "Enter") {
			e.preventDefault();
			openEntry(suggestions[suggestion] || suggestions[0]);
		}
	}
	function keyboard(e) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,select,textarea,[contenteditable=true],.manual-copy-dialog")) return;
		if (selected) {
			if (e.key === "ArrowLeft" || e.key === "[") move(-1);
			if (e.key === "ArrowRight" || e.key === "]") move(1);
		} else if (e.key === "/") {
			e.preventDefault();
			search.focus();
			search.select();
		}
	}
</script>

<svelte:window onkeydowncapture={keyboard} onscroll={trackPack} onpopstate={restore} />

{#snippet symbol(pack, religion)}
	<span class="symbol" aria-hidden="true" style:--sheet={'url("' + pack.alphaSheet.url + '")'}
		style:--size={pack.alphaSheet.columns * 100 + "% " + pack.alphaSheet.rows * 100 + "%"}
		style:--position={100 * (religion.alphaIndex % pack.alphaSheet.columns) / Math.max(1, pack.alphaSheet.columns - 1)
			+ "% " + 100 * Math.floor(religion.alphaIndex / pack.alphaSheet.columns) / Math.max(1, pack.alphaSheet.rows - 1) + "%"}></span>
{/snippet}

{#snippet highlight(value)}
	{@const text = String(value)}
	{@const start = query.trim() ? fold(text).indexOf(fold(query.trim())) : -1}
	{#if start < 0}{text}{:else}
		{@const end = start + query.trim().length}
		{text.slice(0, start)}<mark>{text.slice(start, end)}</mark>{text.slice(end)}
	{/if}
{/snippet}

{#snippet star(filled = false)}
	<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" stroke-linejoin="round" stroke-width="1.7">
		<path d="m12 2 3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1Z"/>
	</svg>
{/snippet}
{#snippet favoriteButton(religion)}
	{@const saved = favorites.includes(religion.id)}
	<button class="star" aria-pressed={saved} title={saved ? "Remove favorite" : "Add favorite"} aria-label={"Favorite " + religion.name}
		onclick={() => favorite(religion.id)}>{@render star(saved)}</button>
{/snippet}

{#snippet identifier(value, label = "Religion type")}
	<button class="identifier" title={"Copy " + label.toLowerCase()} aria-label={"Copy " + value} onclick={() => copy(String(value), label)}>
		<code>{@render highlight(value)}</code>
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
			<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1"/>
		</svg>
	</button>
{/snippet}

{#snippet card(row)}
	{@const { pack, religion, match } = row}
	<article class="religion-card" id={row.anchor}>
		<button class="open-entry" aria-label={"View details for " + religion.name} aria-haspopup="dialog"
			onclick={e => { e.currentTarget.focus({preventScroll:true}); openEntry(row); }}>
			<span class="tile">{@render symbol(pack, religion)}</span>
			<span class="entry-name">{@render highlight(religion.name)}</span>
		</button>
		{@render favoriteButton(religion)}
		{@render identifier(religion.type)}
		{#if layout === "list"}<span class="pack-name">{@render highlight(pack.title)}</span>{/if}
		{#if match && !["Name", "Type", "Pack", "CBRX alias"].includes(match.label)}
			<p class="reason"><strong>{match.label}</strong> {@render highlight(match.excerpt)}</p>
		{:else if descriptions && religion.summary && religion.summary !== religion.name}
			<p class="summary">{@render highlight(religion.summary)}</p>
		{/if}
	</article>
{/snippet}

<section class="religions" style:--bar-height={toolbarHeight + "px"}>
	<header class="page-head">
		<div class="page-header">
			<h1>Religions Support</h1>
			<p>Look up religion types, symbols and text keys.</p>
		</div>
		<div class="collection">
			<button aria-pressed={shelf === "favorites"} onclick={() => { shelf = shelf === "favorites" ? "" : "favorites"; filter(); }}>
				{@render star(shelf === "favorites")} Favorites{favorites.length ? " (" + favorites.length + ")" : ""}
			</button>
			<button aria-pressed={shelf === "recent"} onclick={() => { shelf = shelf === "recent" ? "" : "recent"; filter(); }}>
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>
				Recent
			</button>
		</div>
	</header>

	<div class="catalog">
		<div class="toolbar" bind:this={toolbar} bind:offsetHeight={toolbarHeight}>
			<div class="control-row">
				<div class="lookup">
					<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg>
					<input bind:this={search} type="search" autocomplete="off" placeholder={mobile.current ? "Search…" : "Search religions, types, text keys…"}
						aria-label="Search religions, packs and text" aria-autocomplete="list" aria-controls={showSuggestions ? "religion-options" : undefined}
						aria-activedescendant={showSuggestions && suggestion >= 0 ? "religion-option-" + suggestion : undefined}
						value={query} oninput={e => { query = e.currentTarget.value; suggesting = true; filter(); }}
						onfocus={() => suggesting = true} onblur={() => { suggesting = false; suggestion = -1; }} onkeydown={searchKeys} />
					{#if query}
						<button aria-label="Clear search" onpointerdown={e => e.preventDefault()} onclick={() => { query = ""; filter(); search.focus(); }}>×</button>
					{:else}<kbd>/</kbd>{/if}
					{#if showSuggestions}
						<div id="religion-options" role="listbox" aria-label="Religion suggestions">
							{#each suggestions as row, index}
								<button role="option" aria-selected={suggestion === index} tabindex="-1" id={"religion-option-" + index}
									onpointerdown={e => e.preventDefault()} onclick={() => openEntry(row)}>
									{@render symbol(row.pack, row.religion)}
									<span>{@render highlight(row.religion.name)}<small>{@render highlight(row.pack.title)}</small></span>
									<code>{@render highlight(row.religion.type)}</code>
								</button>
							{/each}
						</div>
					{/if}
				</div>
				<div class="modes" role="group" aria-label="Religion layout">
					{#each ["grid", "list"] as mode}
						<button aria-pressed={layout === mode} aria-label={mode === "grid" ? "Grid" : "List"} onclick={() => setLayout(mode)}>
							<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
								{#if mode === "grid"}<path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"/>
								{:else}<path d="M7 4h11M7 10h11M7 16h11M2 4h.6M2 10h.6M2 16h.6"/>{/if}
							</svg>
							<span>{mode === "grid" ? "Grid" : "List"}</span>
						</button>
					{/each}
				</div>
				<button class="filter-toggle" aria-label={"Filters" + (keys.length ? " (" + keys.length + ")" : "")} aria-expanded={filtersOpen}
					onclick={() => filtersOpen = !filtersOpen}>
					<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true">
						<path d="M2 6h4m4 0h8M2 14h8m4 0h4"/><circle cx="8" cy="6" r="2"/><circle cx="12" cy="14" r="2"/>
					</svg>
					<span>Filters</span>{keys.length ? " (" + keys.length + ")" : ""}
				</button>
			</div>
			{#if filtersOpen}
				<div class="filters">
					<label><input type="checkbox" checked={descriptions} onchange={e => { descriptions = e.currentTarget.checked; save("descriptions", descriptions); }}> Show descriptions</label>
					<div class="pack-buttons" role="group" aria-label="Pack filter">
						<button aria-pressed={!keys.length} onclick={() => { keys = []; filter(); }}>All packs</button>
						{#each packs as pack}
							<button aria-pressed={keys.includes(packKey(pack))} onclick={() => { keys = toggle(keys, packKey(pack)); filter(); }}>
								{pack.title} <small>{pack.religions.length}</small>
							</button>
						{/each}
					</div>
				</div>
			{/if}
			<div class="pack-nav">
				<div class="counts">
					<span aria-live="polite">{rows.length} {rows.length === 1 ? "entry" : "entries"}{shelf ? " · " + (shelf === "recent" ? "Recent" : "Favorites") : ""}{#if groups.length && !mobile.current} · {groups.length} {groups.length === 1 ? "pack" : "packs"}{/if}</span>
					{#if filtered}<button class="clear" onclick={clearFilters}>Clear filters</button>{/if}
				</div>
				{#if groups.length}
					<div class="jumps">
						<button class="square" aria-label="Previous pack" disabled={!current} onclick={() => jump(groups[current-1])}>‹</button>
						<select aria-label="Jump to pack" value={groups[current].key} onchange={e => jump(groups.find(g => g.key === e.currentTarget.value))}>
							{#each groups as group}<option value={group.key}>{group.pack.title} ({group.rows.length})</option>{/each}
						</select>
						<button class="square" aria-label="Next pack" disabled={current === groups.length-1} onclick={() => jump(groups[current+1])}>›</button>
					</div>
					<button class="toggle-all" onclick={() => { collapsed = allClosed ? [] : groups.map(g => g.key); toolbar.parentElement.scrollIntoView({behavior:"instant"}); }}>{allClosed ? "Expand all" : "Collapse all"}</button>
				{/if}
				<button class="square back-top" aria-label="Back to top" onclick={() => window.scrollTo(0,0)}>↑</button>
			</div>
		</div>

		{#if !rows.length}
			<div class="empty">
				<h2>{shelf === "favorites" && !favorites.length ? "No favorites yet" : shelf === "recent" && !recent.length ? "No recent religions" : "No matching religions"}</h2>
				<p>{shelf === "favorites" && !favorites.length ? "Select the star on a religion to save it here." : shelf === "recent" && !recent.length ? "Open a religion to add it here." : "Try another name or clear your filters to search every pack."}</p>
				<button onclick={clearFilters}>Show all religions</button>
			</div>
		{/if}
		{#each groups as group (group.key)}
			{@const closed = collapsed.includes(group.key)}
			<section class="pack-panel" id={group.pack.id} aria-labelledby={group.key + "-heading"}>
				<h2 id={group.key + "-heading"}>
					<button aria-expanded={!closed} onclick={() => { collapsed = toggle(collapsed, group.key); tick().then(trackPack); }}>
						<span>{@render highlight(group.pack.title)}</span>
						<small>{group.rows.length}{group.rows.length < group.pack.religions.length ? " of " + group.pack.religions.length : ""}</small>
						{#if group.pack.supplemental}<small class="extra">Supplemental</small>{/if}
						<span class="indicator" aria-hidden="true">{closed ? "+" : "−"}</span>
					</button>
				</h2>
				{#if !closed}
					<div class="religion-grid" class:list={layout === "list"}>
						{#each group.rows as row (row.religion.id)}{@render card(row)}{/each}
					</div>
				{/if}
			</section>
		{/each}
	</div>

	<dialog class="religion-dialog" bind:this={dialog} dismissedby="any" aria-labelledby="religion-detail-title"
		oncancel={event => { event.preventDefault(); dismiss(); }} onclose={() => { if (selected && !dialog.open) dismiss(); }}>
		{#if selected}
			{@const { pack, religion } = selected}
			{@const target = religion.cbrxType && season.find(entry => entry.religion.type === religion.cbrxType)}
			<header class="detail-head">
				<span class="tile">{@render symbol(pack, religion)}</span>
				<div class="detail-title">
					<small>{pack.title}</small>
					<h2 id="religion-detail-title">{religion.name}</h2>
				</div>
				<div class="actions">
					{@render favoriteButton(religion)}
					<button class="copy-link" aria-label="Copy link" title="Copy link" onclick={() => copy(new URL(religionHref(pack, religion, tab), location.href).href, "Link")}>
						<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
							<path d="m10 14 4-4m-5 1 4-4 2-2a4 4 0 0 1 6 6l-4 4m-2-2-4 4-2 2a4 4 0 0 1-6-6l4-4"/>
						</svg>
						<span>Copy link</span>
					</button>
					<button class="close-entry" aria-label="Close religion details" onclick={dismiss}>×</button>
				</div>
			</header>
			<div class="detail-tabs" role="group" aria-label="Religion information">
				{#each Object.entries(tabs) as [name,label]}
					<button aria-pressed={name === tab} onclick={() => switchTab(name)}>{label}</button>
				{/each}
			</div>
			{#key religion.id + tab}
				<div class="dialog-body">
					{#if tab === "civilopedia"}
						<p class="pedia">{@render highlight(religion.civilopedia && religion.civilopedia !== religion.name ? religion.civilopedia : "This pack does not include a Civilopedia entry for this religion.")}</p>
					{:else}
						<dl>
							{#if tab === "details"}
								<div><dt>{religion.cbrxType ? "Original type" : "Religion type"}</dt><dd>{@render identifier(religion.type)}</dd></div>
								{#if religion.cbrxType}
									<div class="redirect">
										<dt>CBRX Season 5</dt>
										<dd>
											{@render identifier(religion.cbrxType, "CBRX type")}
											{#if target}<button class="related" onclick={() => followAlias(target)}>View {target.religion.name} →</button>{/if}
										</dd>
									</div>
								{/if}
								<div><dt>Pack</dt><dd>{pack.title}{#if pack.supplemental}<small>Supplemental pack outside CBRX Season 5</small>{/if}</dd></div>
								<div><dt>Source file</dt><dd>{@render identifier(religion.sourceFile, "Source file")}</dd></div>
								<div><dt>Description key</dt><dd>{@render identifier(religion.descriptionKey, "Description key")}</dd></div>
								<div><dt>Civilopedia key</dt><dd>{@render identifier(religion.civilopediaKey, "Civilopedia key")}</dd></div>
							{:else}
								<div><dt>Icon atlas</dt><dd>{@render identifier(religion.iconAtlas, "Icon atlas")}</dd></div>
								<div><dt>Portrait index</dt><dd>{@render identifier(religion.portraitIndex, "Portrait index")}</dd></div>
								<div><dt>Icon string</dt><dd>{@render identifier(religion.iconString, "Icon string")}</dd></div>
							{/if}
						</dl>
					{/if}
				</div>
			{/key}
			<footer>
				<button class="helper" onclick={() => preview(selected)}>Preview in UI Screen Helper <ArrowUpRight /></button>
				<div class="steps">
					<button class="square" aria-label="Previous religion" disabled={position <= 0} onclick={() => move(-1)}>‹</button>
					<span>{Math.max(0,position)+1} / {Math.max(1, rows.length)}</span>
					<button class="square" aria-label="Next religion" disabled={position < 0 || position >= rows.length-1} onclick={() => move(1)}>›</button>
				</div>
			</footer>
		{/if}
	</dialog>
	<ManualCopyDialog bind:this={manualCopy} />
	<Toast {notice} />
	<HelpfulLinksPanel ariaLabel="Related religion support tools" links={religionLinks} tone="support" />
</section>
