<script>
	import { galleryGroupLabel } from "../data/gameArtGallery.js";
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import { assetHref } from "../data/gameArtGallery.js";
	import { indexStockArtwork, stockArtworkResults, stockCategories } from "../utils/ddsStockArtwork.js";
	import { loadGalleryArtwork } from "../ui-preview/galleryArtwork.js";
	import { dimensions, gallerySettings, planExport, settingsFor } from "../utils/ddsWorkflows.js";

	let { onApply, encoder = "native" } = $props();
	let dialog, input;
	let list = $state();
	let entries = $state.raw(null);
	let loading = $state(false), failed = $state(false);
	let category = $state("All types"), search = $state(""), selectedId = $state("");

	const results = $derived(stockArtworkResults(entries ?? [], category, search));
	const selected = $derived(results.find(item => item.id === selectedId) || results[0]);
	const choice = $derived(selected && gallerySettings(selected));
	const plan = $derived(choice && planExport({
		name: "Reference", info: selected, settings: settingsFor(choice.workflow, choice),
	}, encoder));
	const fields = $derived(selected ? [
		[selected.atlas ? "Stock icon" : "Stock size", dimensions(selected) + " px"],
		[selected.source?.startsWith("ICON_") ? "Text icon" : "Source file", selected.source],
		["Type", selected.gameType || galleryGroupLabel(selected.group || selected.category)],
		["Atlas", selected.atlas],
		[selected.indexField || "Index", selected.index],
	].filter(([, value]) => value != null && value !== "") : []);

	async function load() {
		if (entries || loading) return;
		loading = true;
		failed = false;
		try {
			entries = indexStockArtwork(await loadGalleryArtwork());
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	function open() {
		dialog.showModal();
		input.focus();
		input.select();
		load();
	}

	function resetResults() {
		selectedId = "";
		if (list) list.scrollTop = 0;
	}

	function focusResult(event) {
		if (event.key !== "ArrowDown" && event.key !== "Enter") return;
		event.preventDefault();
		list?.querySelector("input:checked")?.focus();
	}
</script>

<button type="button" class="trigger" aria-haspopup="dialog" onclick={open}>Stock artwork</button>
<dialog bind:this={dialog} aria-labelledby="stock-title">
	<header>
		<h2 id="stock-title">Stock artwork</h2>
		<button type="button" aria-label="Close stock artwork" onclick={() => dialog.close()}>✕</button>
	</header>
	<p>One example per asset type for civilization mods. Search for a different civilization, unit or building.</p>
	<div class="filters">
		<input type="search" placeholder="Search name, type, atlas or dimensions…" aria-label="Search stock artwork"
			bind:this={input} bind:value={search} oninput={resetResults} onkeydown={focusResult} />
		<select aria-label="Artwork category" bind:value={category} onchange={resetResults}>
			{#each stockCategories as label}
				<option value={label}>{label}</option>
			{/each}
		</select>
	</div>
	{#if failed}
		<p role="alert">Couldn’t load stock artwork. <button type="button" onclick={load}>Retry</button></p>
	{:else if loading}
		<p role="status">Loading stock artwork…</p>
	{:else if !selected}
		<p role="status">No matching artwork. Try another search or category.</p>
	{:else}
		<div class="browser">
			<div class="catalog">
				<p role="status">{results.length.toLocaleString()} {results.length === 1 ? "asset type" : "asset types"}</p>
				<div class="results" bind:this={list} role="radiogroup" aria-label="Reference images">
					{#each results as entry (entry.id)}
						<label class:active={entry === selected}>
							<input type="radio" name="stock-reference" checked={entry === selected} onchange={() => selectedId = entry.id} />
							<img src={entry.thumbnail} loading="lazy" decoding="async" alt="" />
							<span>
								<strong>{entry.label}</strong>
								<small>{entry.name}, {dimensions(entry)}</small>
							</span>
						</label>
					{/each}
				</div>
			</div>
			<div class="reference" aria-live="polite">
				<img class="art" src={selected.thumbnail} alt={selected.name} decoding="async" />
				<div>
					<h3>{selected.name}{selected.variant ? ", " + selected.variant : ""}</h3>
					<p>{selected.label}{selected.origin ? ", " + selected.origin : ""}</p>
				</div>
				<dl>
					{#each fields as [label, value]}
						<dt>{label}</dt><dd>{value}</dd>
					{/each}
				</dl>
				<div class="preset">
					{#if plan}
						<strong>{plan.spec.label}{plan.preset ? ", " + plan.preset.label : ""}</strong>
						<p>
							{#if plan.grid}
								Your PNG needs {plan.grid.cellSize} × {plan.grid.cellSize} px per icon.
							{:else if plan.expected}
								Your PNG needs to be {dimensions(plan.expected)} px.
							{/if}
							Output uses {plan.format}{plan.mipmaps ? " with mipmaps" : ""}.
						</p>
					{:else}
						<p>No matching converter preset. Use this artwork as a reference.</p>
					{/if}
				</div>
				<footer>
					<a href={assetHref(selected)} target="_blank" rel="noopener">View in gallery <ArrowUpRight /></a>
					{#if choice}
						<button type="button" class="apply" onclick={() => { onApply(choice); dialog.close(); }}>Apply settings</button>
					{/if}
				</footer>
			</div>
		</div>
	{/if}
</dialog>

<style>
	dialog {
		width: min(57rem, 96vw);
		max-width: 96vw;
		max-height: 94dvh;
		margin: auto;
		color: var(--ink);
		background: var(--surface-ui-panel);
		border: 1px solid var(--surface-ui-border);
		border-radius: 1rem;
		padding: 1rem;
		overscroll-behavior: contain;
		overflow-wrap: anywhere;
	}
	dialog::backdrop { background: #000a; }
	header, footer { display: flex; align-items: center; justify-content: space-between; gap: .5rem; flex-wrap: wrap; }
	h2, h3, p, dl, dd { margin: 0; }
	h2 { font-size: 1.25rem; }
	h3 { font-size: 1rem; }
	p, small, dt { color: var(--muted-ink); font-size: .85rem; }
	dialog :is(button, input, select) {
		min-width: 0;
		min-height: 2.25rem;
		background-color: var(--input-bg);
		border: 1px solid var(--surface-ui-border);
		color: var(--ink);
		padding: .45rem .7rem;
		border-radius: .5rem;
		font: inherit;
		font-size: .85rem;
	}
	dialog button { cursor: pointer; font-weight: 750; }
	select { padding-right: 2rem; }
	.filters, .browser { display: grid; gap: .8rem; margin-top: .8rem; }
	.filters { grid-template-columns: minmax(0,1fr) 10rem; }
	.filters > * { width: 100%; }
	.browser { grid-template-columns: 1fr 1.1fr; }
	.catalog, .reference { min-width: 0; }
	.catalog { display: grid; grid-template-rows: auto minmax(0,1fr); gap: .3rem; }
	.results { height: min(56dvh, 30rem); overflow: auto; overscroll-behavior: contain; padding-right: .3rem; }
	label {
		position: relative;
		display: flex;
		align-items: center;
		gap: .6rem;
		padding: .4rem;
		border-radius: .5rem;
		border: 1px solid transparent;
		cursor: pointer;
	}
	label:hover, .active { background: var(--control-bg); }
	.active { border-color: var(--accent); }
	label:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: -3px; }
	input[type="radio"] { position: absolute; opacity: 0; width: 1px; margin: 0; }
	label img { width: 3rem; height: 3rem; object-fit: contain; }
	label span { display: grid; gap: .1rem; font-size: .9rem; }
	.reference {
		display: grid;
		grid-template-columns: minmax(0,1fr);
		align-content: start;
		gap: .7rem;
		padding: .8rem;
		background: var(--panel-bg);
		border-radius: .7rem;
		border: 1px solid var(--surface-ui-border);
	}
	.art {
		width: 100%;
		height: clamp(6rem, 20dvh, 11rem);
		object-fit: contain;
		background: repeating-conic-gradient(#1d1d20 0% 25%,#242428 0% 50%) 0 0 / 18px 18px;
	}
	dl { display: grid; grid-template-columns: minmax(5rem, auto) minmax(0,1fr); gap: .3rem .65rem; font-size: .85rem; }
	.preset { border-top: 1px solid var(--panel-border); padding-top: .5rem; font-size: .9rem; }
	a { color: var(--accent); font-size: .86rem; font-weight: 700; }
	.apply { background: var(--surface-ui-selected); color: var(--accent); border-color: var(--accent); }
	.apply:not(:disabled):hover { background-color: var(--surface-ui-highlight-strong) !important; }
	@media (max-width: 680px) {
		dialog { padding: .7rem; }
		.browser { grid-template-columns: minmax(0,1fr); }
		.filters { grid-template-columns: minmax(0,1fr) minmax(0,7.7rem); gap: .4rem; }
		.filters input { font-size: 1rem; }
		.results { height: clamp(6rem,20dvh,10rem); }
		.reference { padding: .6rem; gap: .6rem; grid-template-columns: 4rem minmax(0,1fr); align-items: center; }
		.art { width: 4rem; height: 4rem; }
		dl, .preset, footer { grid-column: 1 / -1; }
		dl { grid-template-columns: minmax(5rem, 33%) minmax(0,1fr); }
	}
</style>
