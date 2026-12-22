<script>
	import PageState from "./PageState.svelte";
	import { onMount, tick } from "svelte";
	import {
		galleryViews, galleryOrigins, gameArtGalleryPath, galleryHref, readGalleryLocation,
		indexGalleryEntry, galleryGroup, galleryGroupLabel, galleryResults,
	} from "../data/gameArtGallery.js";
	import GalleryPreview from "./GalleryPreview.svelte";

	const favoritesKey = "cmc.gallery.favorites";
	const batchSize = 180;
	let { navigate } = $props();
	let entries = $state.raw([]);
	let loading = $state(true);
	let unavailable = $state(false);
	let view = $state.raw({ category: "Leader scenes", group: "", search: "", selected: null });
	let { category, group, search, selected, origin, civilization } = $derived(view);
	let favorites = $state.raw(new Set());
	let storageError = $state(false);
	let density = $state("");
	let compact = $derived(density ? density === "Compact" : category === "Icons" || category === "Alpha masks");
	let visibleCount = $state(batchSize);
	let gallery;
	let tabs = $state();
	let heading;
	let groupBack = $state();
	let thumbnailObserver;
	let civilizations = $derived([...new Set(entries.map((entry) => entry.civilization).filter(Boolean))].sort((a, b) => a.localeCompare(b)));
	let counts = $derived.by(() => {
		const totals = { "All art": entries.length, Favorites: favorites.size };
		for (const entry of entries) {
			totals[entry.category] = (totals[entry.category] || 0) + 1;
			if (entry.artGroup) totals.Artwork = (totals.Artwork || 0) + 1;
		}
		return totals;
	});
	let results = $derived(galleryResults(entries, { category, group, search, origin, civilization }, favorites));
	let sections = $derived.by(() => {
		if (group || search.trim() || origin || civilization || category === "All art" || category === "Favorites") return [];
		const bySection = new Map();
		for (const entry of results) {
			const name = galleryGroup(entry, category);
			if (!name) continue;
			const section = category === "Artwork" ? "" : entry.section;
			if (!bySection.has(section)) bySection.set(section, new Map());
			const groups = bySection.get(section);
			if (!groups.has(name)) groups.set(name, []);
			groups.get(name).push(entry);
		}
		const byName = ([a], [b]) => a.localeCompare(b);
		return [...bySection].sort(byName).map(([section, groups]) => [section, [...groups].sort(byName)]);
	});

	function thumbnail(node, url) {
		if (typeof IntersectionObserver === "undefined") {
			node.src = url;
			return { update(next) { node.src = next; } };
		}
		thumbnailObserver ??= new IntersectionObserver((changes, observer) => {
			for (const { target, isIntersecting } of changes) {
				if (isIntersecting && target.dataset.thumbnail) {
					target.src = target.dataset.thumbnail;
					delete target.dataset.thumbnail;
					observer.unobserve(target);
				}
			}
		}, { rootMargin: "96px 0px" });
		function observe(next) {
			node.removeAttribute("src");
			node.dataset.thumbnail = next;
			thumbnailObserver.unobserve(node);
			thumbnailObserver.observe(node);
		}
		observe(url);
		return {
			update: observe,
			destroy() {
				delete node.dataset.thumbnail;
				thumbnailObserver.unobserve(node);
			},
		};
	}

	function readFavorites() {
		try {
			const saved = JSON.parse(localStorage.getItem(favoritesKey) ?? "[]");
			const ids = new Set(Array.isArray(saved) ? saved : []);
			favorites = new Set(entries.filter((entry) => ids.has(entry.id)).map((entry) => entry.id));
		} catch {
			storageError = true;
		}
	}

	function toggleFavorite(id) {
		const next = new Set(favorites);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		favorites = next;
		try {
			localStorage.setItem(favoritesKey, JSON.stringify([...favorites]));
			storageError = false;
		} catch {
			storageError = true;
		}
	}

	const controller = new AbortController();
	async function load() {
		loading = true;
		unavailable = false;
		try {
			const response = await fetch("/gallery-assets/manifest.json", { signal: controller.signal });
			if (!response.ok) throw new Error();
			entries = (await response.json()).map(indexGalleryEntry);
			if (controller.signal.aborted) return;
			readFavorites();
			syncLocation();
		} catch {
			if (!controller.signal.aborted) unavailable = true;
		} finally {
			if (!controller.signal.aborted) loading = false;
		}
	}

	onMount(() => {
		function syncFavorites(event) {
			if (!event.key || event.key === favoritesKey) readFavorites();
		}
		window.addEventListener("storage", syncFavorites);
		window.addEventListener("popstate", syncLocation);
		load();
		return () => {
			controller.abort();
			thumbnailObserver?.disconnect();
			window.removeEventListener("storage", syncFavorites);
			window.removeEventListener("popstate", syncLocation);
		};
	});

	async function syncLocation() {
		if (window.location.pathname.replace(/\/+$/, "") !== gameArtGalleryPath) return;
		const previous = view;
		const initial = loading;
		view = readGalleryLocation(window.location.search, entries);
		const listChanged = galleryHref(previous) !== galleryHref(view);
		if (listChanged) visibleCount = batchSize;
		if (selected) {
			const selectedIndex = results.indexOf(selected);
			if (selectedIndex >= visibleCount) visibleCount = (Math.floor(selectedIndex / batchSize) + 1) * batchSize;
		}
		await tick();
		if (!gallery?.isConnected) return;
		const activeTab = tabs?.querySelector('[aria-current="page"]');
		if (activeTab && (initial || previous.category !== category)) {
			tabs.scrollLeft = activeTab.offsetLeft - (tabs.clientWidth - activeTab.offsetWidth) / 2;
		}
		if (selected || initial) return;
		if (previous.selected && !listChanged) {
			const tile = gallery.querySelector('[data-item="' + CSS.escape(previous.selected.id) + '"]');
			(tile || groupBack || activeTab)?.focus();
		} else if (previous.category === category && previous.group !== group) {
			const target = group ? groupBack : gallery.querySelector('[data-group="' + CSS.escape(previous.group) + '"]');
			target?.focus();
		}
		const returningToFolders = previous.category === category && previous.group && !group && sections.length;
		if (listChanged && !returningToFolders && heading.getBoundingClientRect().bottom < 0) {
			// A stuck toolbar has no scroll offset. Its preceding heading stays in document flow.
			window.scrollBy({ top: heading.getBoundingClientRect().bottom, behavior: "instant" });
		}
	}

	function changeView(changes, replace = false) {
		navigate(galleryHref({ ...view, ...changes }), { replace });
	}

	function closePreview() {
		const parent = galleryHref(view);
		if (window.history.state?.previousHref === parent) window.history.back();
		else navigate(parent, { replace: true });
	}

	function caption(entry) {
		const label = entry.artist || entry.variant || (entry.category === "Leader scenes" ? entry.detail : "");
		if (!group && entry.group) {
			const kind = entry.category === "Alpha masks" && entry.group !== "Civilization emblems"
				? "Unit flag" : galleryGroupLabel(galleryGroup(entry, category));
			return [kind, label].filter(Boolean).join(", ");
		}
		return label || (entry.detail === "UI texture" ? entry.source : entry.detail);
	}
</script>

<svelte:head><title>Game Art Gallery | Civ Modding Central</title></svelte:head>

<section bind:this={gallery} class="gallery themed-controls" aria-labelledby="gallery-title">
	<header class="page-header" bind:this={heading}>
		<h1 id="gallery-title">Game Art Gallery</h1>
		<p>Explore Civilization V’s 3D leader scenes, artwork and interface assets.</p>
	</header>

	{#if loading}
		<PageState path="/game-art-gallery" loading="Loading artwork…" embedded />
	{:else if unavailable}
		<PageState path="/game-art-gallery" error retry={load} embedded />
	{:else}
		<div class="toolbar">
			<nav bind:this={tabs} class="categories" aria-label="Art collections">
				{#each galleryViews as name}
					<a href={galleryHref({ category: name, search: name === "All art" ? search : "" })}
						aria-current={category === name ? "page" : undefined}>
						{#if name === "Favorites"}<span aria-hidden="true">★</span>{/if}
						{name} <small>{(counts[name] || 0).toLocaleString()}</small>
					</a>
				{/each}
			</nav>
			<div class="filters">
				<input type="search" aria-label={'Search ' + galleryGroupLabel(group || category).toLowerCase()}
					placeholder={'Search ' + galleryGroupLabel(group || category).toLowerCase() + '…'}
					value={search} oninput={(event) => changeView({ search: event.currentTarget.value }, true)} />
				<select aria-label="Game content" value={origin || ""} onchange={(event) => changeView({ origin: event.currentTarget.value })}>
					<option value="">All releases</option>
					{#each galleryOrigins as name}<option>{name}</option>{/each}
				</select>
				<select aria-label="Civilization" value={civilization || ""} onchange={(event) => changeView({ civilization: event.currentTarget.value })}>
					<option value="">All civilizations</option>
					{#each civilizations as name}<option>{name}</option>{/each}
				</select>
				<span class="count" role="status">{results.length.toLocaleString()} {results.length === 1 ? "item" : "items"}</span>
				{#if !sections.length}
					<div class="density" role="group" aria-label="Thumbnail size">
						{#each ["Compact", "Large"] as size}
							<button type="button" title={size + " thumbnails"} aria-label={size + " thumbnails"}
								aria-pressed={size === "Compact" ? compact : !compact} onclick={() => density = size}>
								<span class:small={size === "Compact"} aria-hidden="true"></span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		{#if storageError}<p role="status">Favorites are only available in this tab while browser storage is unavailable.</p>{/if}
		{#if group}
			<nav class="group-path" aria-label="Gallery location">
				<a bind:this={groupBack} href={galleryHref({ category })}>
					<span aria-hidden="true">‹</span> Back to {category}
				</a>
				<h2>{galleryGroupLabel(group)}</h2>
			</nav>
		{/if}
		{#if sections.length}
			<div class="folder-sections" aria-label={category + " groups"}>
				{#each sections as [section, folders] (section)}
					<div>
						{#if section}<h2 class="section-heading">{section}</h2>{/if}
						<div class="group-grid">
							{#each folders as [name, items] (name)}
								<a class="tile group-tile" data-group={name} href={galleryHref({ category, group: name })}>
									<span class="samples">
										{#each items.slice(0, 3) as item}
											<img use:thumbnail={item.thumbnail} alt="" loading="lazy" decoding="async" />
										{/each}
									</span>
									<span class="group-caption"><strong>{section === "Strategic map" ? name.split(" · ").at(-1) : galleryGroupLabel(name)}</strong><small>{items.length.toLocaleString()}</small></span>
								</a>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{:else if results.length}
			<div class="tiles" class:compact aria-label={category}>
				{#each results.slice(0, visibleCount) as entry (entry.id)}
					<div class="card">
						<a class="tile" data-item={entry.id} href={galleryHref({ ...view, item: entry.id })}>
							<span class="tile-art" class:scenic={entry.category === "Leader scenes"}>
								<img use:thumbnail={entry.thumbnail} alt="" loading="lazy" decoding="async" />
							</span>
							<span class="caption"><strong>{entry.name}</strong><small>{caption(entry)}</small></span>
						</a>
						<button class="star" type="button" aria-pressed={favorites.has(entry.id)}
							aria-label={'Favorite ' + entry.name} title={favorites.has(entry.id) ? "Remove from favorites" : "Add to favorites"}
							onclick={() => toggleFavorite(entry.id)}>{favorites.has(entry.id) ? "★" : "☆"}</button>
					</div>
				{/each}
			</div>
			{#if visibleCount < results.length}
				<button type="button" class="more" onclick={() => visibleCount += batchSize}>Show more ({(results.length - visibleCount).toLocaleString()} remaining)</button>
			{/if}
		{:else if category === "Favorites" && !favorites.size}
			<p>Use the star on an item to save it to Favorites in this browser.</p>
		{:else}
			<p role="status">No matches in {galleryGroupLabel(group || category)}.</p>
			<div class="empty-actions">
				{#if search && category !== "All art"}<a href={galleryHref({ category: "All art", search })}>Search all art</a>{/if}
				<a href={galleryHref({ category, group })}>Clear filters</a>
			</div>
		{/if}
	{/if}

	{#if selected}
		<GalleryPreview {selected} {entries} {results} favorite={favorites.has(selected.id)}
			onFavorite={() => toggleFavorite(selected.id)} onClose={closePreview}
			onSelect={(item) => changeView({ item }, true)} />
	{/if}
</section>

<style>
	.gallery {
		--control-accent: var(--surface-ui-highlight);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.15rem;
		color: var(--ink);
	}
	.toolbar {
		position: sticky;
		top: 0;
		z-index: 3;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: .65rem;
		padding: .75rem 0;
		background: color-mix(in srgb, #1d1c1e 95%, transparent);
		backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--surface-ui-border);
	}
	.categories, .filters, .density, .group-path, .empty-actions { display: flex; align-items: center; gap: .55rem; }
	.categories {
		position: relative;
		overflow-x: auto;
		white-space: nowrap;
		padding: .25rem;
		margin: -.25rem;
		scrollbar-width: thin;
	}
	a { text-decoration: none; color: inherit; }
	button, input, select, .categories a, .group-path a, .empty-actions a {
		border: 1px solid var(--surface-ui-border);
		border-radius: .55rem;
		padding: .48rem .8rem;
		color: var(--ink);
		background-color: var(--surface-ui-panel);
	}
	.categories a { font-weight: 600; }
	.categories small { margin-left: .15rem; color: var(--muted-ink); font-size: .85em; font-variant-numeric: tabular-nums; }
	.categories span, .group-path span { color: var(--control-accent); }
	.categories a[aria-current="page"], .density button[aria-pressed="true"] {
		background-color: var(--surface-ui-selected);
		color: var(--surface-ui-highlight-strong);
		border-color: var(--control-accent);
		--button-hover-border: var(--control-accent);
	}
	.categories a[aria-current="page"] :is(span, small) { color: inherit; }
	.filters input, .filters select { min-width: 0; height: 2.55rem; background-color: var(--input-bg); color-scheme: dark; }
	.filters input { width: min(28rem, 38%); flex: 1; field-sizing: fixed; cursor: text; }
	.filters select { padding-right: 2rem; field-sizing: fixed; }
	.count { margin-left: auto; color: var(--muted-ink); font-size: .9rem; white-space: nowrap; }
	.density { gap: .2rem; }
	.density button { padding: .6rem; }
	.density span {
		display: block; width: 18px; height: 18px;
		background: repeating-linear-gradient(90deg, currentColor 0 8px, transparent 8px 10px);
		mask-image: repeating-linear-gradient(currentColor 0 8px, transparent 8px 10px);
	}
	.density .small {
		background: repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 7px);
		mask-image: repeating-linear-gradient(currentColor 0 4px, transparent 4px 7px);
	}
	.folder-sections { display: grid; gap: 1.6rem; }
	.section-heading, .group-path h2 { font: 700 1.2rem var(--font-heading); }
	.section-heading { margin-bottom: .7rem; }
	.group-grid, .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: 1rem; }
	.samples { display: flex; justify-content: center; gap: .5rem; padding: .7rem; background: #242124; }
	.samples img { width: calc((100% - 1rem) / 3); height: 3.75rem; object-fit: contain; }
	.group-caption { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .7rem .85rem; }
	strong { font-family: var(--font-heading); overflow-wrap: anywhere; }
	.group-path { flex-wrap: wrap; gap: .8rem; }
	.group-path a { display: inline-flex; align-items: center; gap: .4rem; }
	.tiles.compact { grid-template-columns: repeat(auto-fill, minmax(min(100%, 10rem), 1fr)); gap: .75rem; }
	.card { position: relative; min-width: 0; }
	.tile {
		display: flex; flex-direction: column; overflow: hidden; height: 100%; scroll-margin-top: 9rem;
		background: var(--surface-ui-panel); border: 1px solid var(--surface-ui-border); border-radius: .75rem;
	}
	.tile:hover, .categories a:hover, .group-path a:hover, .empty-actions a:hover { border-color: var(--control-accent); }
	.tile-art {
		display: grid; place-items: center; overflow: hidden; aspect-ratio: 16 / 9;
		background: repeating-conic-gradient(#272528 0% 25%, #2e2b2f 0% 50%) 0 0 / 16px 16px;
	}
	.tile-art img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
	.tile-art.scenic img { object-fit: cover; }
	.compact .tile-art { aspect-ratio: 1.5; }
	.compact .tile-art:not(.scenic) img { padding: .55rem; }
	.caption { display: grid; gap: .2rem; padding: .65rem .85rem .75rem; overflow-wrap: anywhere; }
	.caption small, .group-caption small { color: var(--muted-ink); font-size: .82rem; }
	.star {
		position: absolute; top: .4rem; right: .4rem; background: #171418eb; padding: 0;
		font-size: 1.3rem; width: 2.1rem; height: 2.1rem; line-height: 1; border-radius: 50%;
	}
	.star[aria-pressed="true"] { color: var(--control-accent); }
	.more { justify-self: center; }
	@media (hover: hover) {
		.card:not(:hover):not(:focus-within) .star[aria-pressed="false"] { opacity: 0; }
	}
	@media (max-width: 57rem) {
		.filters { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; }
		.filters input { width: 100%; }
		.filters select { grid-row: 2; font-size: .9rem; }
		.filters select:last-of-type { grid-column: 2 / -1; }
		.count { grid-area: 1 / 2; }
		.density { grid-area: 1 / 3; }
		.tile { scroll-margin-top: 11rem; }
	}
	@media (max-width: 42rem) {
		.toolbar { gap: .45rem; padding-block: .5rem; }
		.categories, .filters { gap: .36rem; }
		.categories a { font-size: .92rem; padding: .5rem .65rem; }
		.filters { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
		.filters input { grid-column: 1 / 3; padding-inline: .55rem; }
		.filters select { height: 2.3rem; padding-left: .55rem; }
		.count { grid-area: 1 / 3; font-size: .82rem; }
		.density { grid-area: 2 / 3; }
		.density button { padding: .46rem; }
		.filters:has(.density) select:last-of-type { grid-column: 2; }
		.group-grid, .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
		.tiles.compact { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; }
		.samples { gap: .25rem; padding: .4rem; }
		.group-caption, .caption { padding: .55rem; font-size: .9rem; }
		.compact .caption { font-size: .8rem; padding: .4rem; }
		.compact .caption small { font-size: .72rem; }
		.compact .tile-art { aspect-ratio: 1; }
		.star { top: .2rem; right: .2rem; width: 1.8rem; height: 1.8rem; font-size: 1.1rem; }
	}
	@media (max-height: 32rem) { .toolbar { position: static; } }
</style>
