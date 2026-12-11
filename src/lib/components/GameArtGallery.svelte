<script>
	import { onMount, tick } from "svelte";

	import { galleryCategories as categories, gameArtGalleryPath, galleryHref, readGalleryLocation } from "../data/gameArtGallery.js";

	let { navigate } = $props();
	let entries = $state.raw([]);
	let loading = $state(true);
	let unavailable = $state(false);
	let category = $state(categories[0]);
	let search = $state("");
	let group = $state("");
	let selected = $state(null);
	let viewingScene = $derived(selected?.category === "Leader scenes");
	let leaders = $derived(entries.filter((entry) => entry.category === "Leader scenes"));
	let dialog;
	let thumbnailObserver;
	let groupBack = $state();
	let gallery;
	let counts = $derived.by(() => {
		const totals = {};
		for (const entry of entries) totals[entry.category] = (totals[entry.category] || 0) + 1;
		return totals;
	});
	let collection = $derived(entries.filter((entry) => entry.category === category));
	let groups = $derived.by(() => {
		const byName = new Map();
		for (const entry of collection) {
			if (!entry.group) continue;
			if (!byName.has(entry.group)) byName.set(entry.group, []);
			byName.get(entry.group).push(entry);
		}
		return [...byName].sort(([a], [b]) => a.localeCompare(b));
	});
	let sections = $derived.by(() => {
		const bySection = new Map();
		for (const item of groups) {
			const name = item[1][0].section || "";
			if (!bySection.has(name)) bySection.set(name, []);
			bySection.get(name).push(item);
		}
		return [...bySection].sort(([a], [b]) => a.localeCompare(b));
	});
	let showGroups = $derived(groups.length > 0 && !group && !search.trim());
	let results = $derived.by(() => {
		const words = search.trim().toLowerCase().split(/\s+/);
		return collection.filter((entry) => (!group || entry.group === group) && words.every((word) => entry.searchText.includes(word)));
	});
	let compact = $derived(category === "Icons" || category === "Alpha masks");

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

	onMount(() => {
		const controller = new AbortController();
		async function load() {
			try {
				const response = await fetch("/gallery-assets/manifest.json", { signal: controller.signal });
				if (!response.ok) throw new Error();
				entries = (await response.json()).map((entry) => ({
					...entry,
					searchText: [entry.name, entry.section, entry.group, entry.detail, entry.source].join(" ").toLowerCase(),
				}));
				syncLocation();
			} catch {
				if (!controller.signal.aborted) unavailable = true;
			} finally {
				if (!controller.signal.aborted) loading = false;
			}
		}
		window.addEventListener("popstate", syncLocation);
		load();
		return () => {
			controller.abort();
			window.removeEventListener("popstate", syncLocation);
		};
	});

	async function syncLocation() {
		if (window.location.pathname.replace(/\/+$/, "") !== gameArtGalleryPath) return;
		const restoreFocus = !loading;
		const previousGroup = group;
		const previousCategory = category;
		const previousItem = selected;
		({ category, group, search, selected } = readGalleryLocation(window.location.search, entries));
		await tick();
		if (!gallery?.isConnected) return;
		if (selected) {
			if (!dialog.open) dialog.showModal();
		} else if (dialog.open) {
			dialog.close();
			const tile = previousItem && gallery.querySelector('[data-item="' + CSS.escape(previousItem.id) + '"]');
			(tile || groupBack || gallery.querySelector('[aria-current="page"]'))?.focus();
		} else if (restoreFocus && previousCategory === category && previousGroup !== group) {
			const target = group ? groupBack : gallery.querySelector('[data-group="' + CSS.escape(previousGroup) + '"]');
			target?.focus();
		}
	}

	function replaceSearch(value) {
		navigate(galleryHref({ category, group, search: value }), { replace: true });
	}

	function closePreview() {
		const parent = galleryHref({ category, group, search });
		if (window.history.state?.previousHref === parent) window.history.back();
		else navigate(parent, { replace: true });
	}
</script>

<svelte:head><title>Game Art Gallery | Civ Modding Central</title></svelte:head>

<section bind:this={gallery} class="gallery themed-controls" aria-labelledby="gallery-title">
	<header class="gallery-head">
		<h1 id="gallery-title">Game Art Gallery</h1>
		<p>Explore the art of Civilization V. Open a leader’s diplomacy scene in 3D, or browse the artwork used throughout the game.</p>
	</header>

	{#if loading}
		<p role="status">Loading artwork…</p>
	{:else if unavailable}
		<p role="status">The art library could not load. Reload the page to try again.</p>
	{:else}
		<div class="toolbar">
			<div class="categories" role="group" aria-label="Art collections">
				{#each categories as name}
					<a href={galleryHref({ category: name })} aria-current={category === name ? "page" : undefined}>
						{name} <span>{(counts[name] || 0).toLocaleString()}</span>
					</a>
				{/each}
			</div>
			<input type="search" aria-label={'Search ' + (group || category).toLowerCase()} placeholder={'Search ' + (group || category).toLowerCase() + '…'}
				value={search} oninput={(event) => replaceSearch(event.currentTarget.value)} />
		</div>

		{#if group}
			<nav class="group-path" aria-label="Gallery location">
				<a bind:this={groupBack} href={galleryHref({ category })}>
					<span aria-hidden="true">‹</span> Back to {category}
				</a>
				<h2>{group}</h2>
			</nav>
		{/if}
		{#if showGroups}
			<div class="folder-sections" aria-label={category + " groups"}>
				{#each sections as [section, folders] (section)}
					<div>
						{#if section}<h2 class="section-heading">{section}</h2>{/if}
						<div class="group-grid">
							{#each folders as [name, items] (name)}
								<a class="tile group-tile" data-group={name} href={galleryHref({ category, group: name })}>
									<span class="samples" class:alpha={category === "Alpha masks"}>
										{#each items.slice(0, 3) as item}
										<img use:thumbnail={item.thumbnail} alt="" loading="lazy" decoding="async" />
										{/each}
									</span>
									<span class="group-caption"><strong>{section === "Strategic map" ? name.split(" · ").at(-1) : name}</strong><small>{items.length.toLocaleString()}</small></span>
								</a>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{:else if results.length}
			<div class="tiles" class:compact aria-label={category}>
				{#each results as entry (entry.id)}
					<a class="tile" data-item={entry.id} href={galleryHref({ category, group, search, item: entry.id })}>
						<span class="tile-art" class:scenic={category === "Leader scenes"} class:alpha={category === "Alpha masks"}>
							{#if entry.thumbnail}<img use:thumbnail={entry.thumbnail} alt="" loading="lazy" decoding="async" />{/if}
						</span>
						<span class="caption"><strong>{entry.name}</strong><small>{!group && entry.group ? entry.group : entry.detail === "UI texture" ? entry.source : entry.detail}</small></span>
					</a>
				{/each}
			</div>
		{:else if search}
			<p role="status">No matches for “{search}” in {(group || category).toLowerCase()}.</p>
			<button type="button" onclick={() => replaceSearch("")}>Clear search</button>
		{:else if category === "Leader scenes"}
			<p>There are no leader scenes in this collection.</p>
		{:else}
			<p>No assets in this collection.</p>
		{/if}
	{/if}

	<dialog bind:this={dialog} oncancel={(event) => { event.preventDefault(); closePreview(); }} class:scene-dialog={viewingScene}
		aria-label={viewingScene ? selected.name + " leader scene" : undefined}
		aria-labelledby={viewingScene ? undefined : "art-preview-title"}>
		{#if selected}
			<div class="preview-head">
				{#if viewingScene}
					<select class="scene-picker" aria-label="Choose a leader" value={selected.id}
						onchange={(event) => navigate(galleryHref({ category, group, search, item: event.currentTarget.value }), { replace: true })}>
						{#each leaders as leader (leader.id)}
							<option value={leader.id}>{leader.name} · {leader.detail}</option>
						{/each}
					</select>
				{:else}
					<div>
						<h2 id="art-preview-title">{selected.name}</h2>
						<p>{selected.detail} · {selected.width} × {selected.height}</p>
					</div>
				{/if}
				<button type="button" aria-label="Close" onclick={closePreview}>{viewingScene ? "×" : "Close"}</button>
			</div>
			{#if viewingScene}
				{#key selected.id}
					<iframe title={'Interactive scene of ' + selected.name}
						src={'/gallery-assets/viewer/index.html?embed=1&leader=' + encodeURIComponent(selected.id)} allow="fullscreen"></iframe>
				{/key}
			{:else}
				<div class="preview-art" class:enlarge={selected.category !== "Alpha masks" && Math.max(selected.width, selected.height) <= 128}>
					<img src={selected.url} alt={selected.name} />
				</div>
				<p class="filename">{selected.source}</p>
			{/if}
		{/if}
	</dialog>
</section>

<style>
	.gallery {
		--control-accent: var(--surface-ui-highlight);
		display: grid;
		gap: 1.3rem;
		color: var(--ink);
	}
	.gallery-head { padding: .6rem 0 .3rem; }
	h1, h2, p { margin: 0; }
	h1 { font-size: clamp(2rem, 5vw, 3.6rem); line-height: 1.12; letter-spacing: -.04em; }
	.gallery-head p { max-width: 64ch; margin-top: .65rem; color: var(--muted-ink); line-height: 1.5; }
	.toolbar { display: flex; align-items: center; justify-content: space-between; gap: .75rem 1rem; flex-wrap: wrap; }
	.categories { display: flex; flex-wrap: wrap; gap: .4rem; }
	a { text-decoration: none; }
	button, input { font: inherit; }
	.categories a, .group-path a, .preview-head button, .gallery > button, input {
		border: 1px solid var(--surface-ui-border); border-radius: .55rem; padding: .48rem .8rem;
		color: var(--ink); background: var(--surface-ui-panel);
	}
	button { cursor: pointer; }
	.categories a span { opacity: .7; margin-left: .15rem; font-size: .76em; font-variant-numeric: tabular-nums; }
	.categories a[aria-current="page"] { background: var(--control-accent); color: #231421; border-color: var(--control-accent); font-weight: 750; }
	.toolbar input { width: min(100%, 19rem); background: var(--input-bg); }
	.folder-sections { display: grid; gap: 1.6rem; }
	.section-heading { margin-bottom: .65rem; font: 700 1.25rem var(--font-heading); }
	.group-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: .85rem; }
	.samples { width: 100%; display: flex; align-items: center; justify-content: center; gap: .5rem; padding: .7rem; box-sizing: border-box; background: #242124; }
	.samples img { width: calc((100% - 1rem) / 3); height: 3.75rem; object-fit: contain; }
	.samples.alpha img { object-fit: scale-down; }
	.group-caption, .group-path { display: flex; align-items: center; gap: .7rem; }
	.group-caption { width: 100%; justify-content: space-between; padding: .7rem .85rem; box-sizing: border-box; }
	.group-caption strong, .group-path h2 { font-family: var(--font-heading); }
	.group-caption small { color: var(--muted-ink); font-variant-numeric: tabular-nums; }
	.group-path { flex-wrap: wrap; }
	.group-path a { display: inline-flex; align-items: center; gap: .4rem; }
	.group-path a span { color: var(--control-accent); line-height: 1; }
	.group-path h2 { font-size: 1.2rem; }
	.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: 1rem; }
	.tiles.compact { grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.25rem), 1fr)); gap: .75rem; }
	.tile {
		display: flex; flex-direction: column; padding: 0; overflow: hidden; text-align: left;
		color: var(--ink); background: var(--surface-ui-panel); border: 1px solid var(--surface-ui-border); border-radius: .75rem;
	}
	.tile:hover, .categories a:hover, .group-path a:hover, .preview-head button:hover { border-color: var(--control-accent); }
	.tile-art, .preview-art {
		display: grid; place-items: center; overflow: hidden;
		background: repeating-conic-gradient(#272528 0% 25%, #2e2b2f 0% 50%) 0 0 / 16px 16px;
	}
	.tile-art { width: 100%; aspect-ratio: 16 / 9; }
	.tile-art img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
	.tile-art.scenic img { object-fit: cover; }
	.tile-art.alpha img { object-fit: scale-down; }
	.compact .tile-art { aspect-ratio: 1.5; }
	.compact .tile-art img { padding: .55rem; }
	.caption { display: grid; gap: .16rem; padding: .65rem .85rem .75rem; overflow-wrap: anywhere; }
	.caption strong { font-family: var(--font-heading); font-size: 1.03rem; }
	.caption small, .preview-head p, .filename { color: var(--muted-ink); font-size: .82rem; }
	.preview-head { display: flex; gap: 1rem; align-items: center; }
	.gallery > button { justify-self: start; }
	dialog { width: min(75rem, 96vw); max-width: 96vw; max-height: 94dvh; margin: auto; padding: 0; color: var(--ink);
		background: var(--surface-ui-panel); border: 1px solid var(--surface-ui-border); border-radius: .85rem; }
	dialog::backdrop { background: #0b080ce6; }
	.preview-head { padding: .75rem 1rem; justify-content: space-between; }
	.preview-head h2 { font-size: 1.35rem; }
	.preview-art { min-height: 14rem; padding: 1rem; }
	.preview-art img { display: block; max-width: 100%; max-height: 69dvh; object-fit: contain; }
	.preview-art.enlarge img { width: min(100%, 18rem); image-rendering: pixelated; }
	.filename { padding: .65rem 1rem; overflow-wrap: anywhere; }
	.scene-dialog { box-shadow: 0 1.5rem 5rem #000b; }
	.scene-dialog .preview-head { padding: .45rem .65rem; gap: .5rem; }
	.scene-picker { min-width: 0; max-width: 100%; min-height: 44px; color-scheme: dark; color: var(--ink);
		background-color: var(--surface-ui-panel); border: 1px solid var(--surface-ui-border); border-radius: .55rem;
		font: 700 clamp(1rem, 2vw, 1.3rem) var(--font-heading); padding: .35rem 2rem .35rem .65rem; cursor: pointer; }
	.scene-dialog .preview-head button { width: 44px; height: 44px; padding: 0; flex: none; font-size: 1.6rem; line-height: 1; }
	iframe { display: block; width: 100%; height: min(calc(min(75rem, 96vw) * .5625 + 5.5rem), calc(93dvh - 4rem)); border: 0; }
	@media (max-width: 42rem) {
		iframe { height: min(calc(72vw + 7rem), calc(93dvh - 4rem)); }
	}
	@media (max-width: 42rem) {
		.toolbar input { width: 100%; }
		.group-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
		.samples { gap: .25rem; padding: .4rem; }
		.group-caption { padding: .55rem; }
		.tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
		.caption { padding: .5rem .6rem; }
	}
</style>
