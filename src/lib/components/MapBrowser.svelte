<script>
	import { tick } from "svelte";
	import { mapHref } from "../map/catalog.js";
	import { normalizeSearchText } from "../utils/searchText.js";
	let { maps, current, counts, panel, choose } = $props();
	let dialog, search, results;
	export function isOpen() { return dialog?.open; }
	let query = $state(""), view = $state("All maps"), sort = $state("pins");
	let compatible = $state(false);
	function read(key) {
		try {
			const ids = JSON.parse(localStorage.getItem("cmc-map:" + key));
			return Array.isArray(ids) ? ids : [];
		} catch { return []; }
	}
	function save(key, ids) {
		try { localStorage.setItem("cmc-map:" + key, JSON.stringify(ids)); } catch { /* Private storage */ }
	}
	let favorites = $state(read("favorites"));
	let recent = $state(read("recent"));
	$effect(() => {
		const id = current;
		if (id && recent[0] !== id) {
			recent = [id, ...recent.filter(item => item !== id)].slice(0, 12);
			save("recent", recent);
		}
	});
	function toggle(id) {
		favorites = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
		save("favorites", favorites);
	}
	const filtered = $derived.by(() => {
		const terms = normalizeSearchText(query).split(" ");
		return maps.filter(item => (!compatible || item.supported)
			&& (view === "All maps" || (view === "Favorites" ? favorites.includes(item.id) : recent.includes(item.id)))
			&& terms.every(term => normalizeSearchText([item.title, item.region, item.prefix, item.group, item.id].join(" ")).includes(term))
		).sort((a,b) => {
			if (view === "Recent") return recent.indexOf(a.id) - recent.indexOf(b.id);
			const delta = (counts[b.id] ?? -1) - (counts[a.id] ?? -1);
			return (sort === "pins" && delta) || a.title.localeCompare(b.title) * (sort === "za" ? -1 : 1);
		});
	});
	const groups = $derived(view === "All maps" ? ["World", "Regional", "Community"] : [view]);
	export async function open(onlySupported = false) {
		view = "All maps";
		query = "";
		compatible = onlySupported;
		dialog.showModal();
		await tick();
		results.scrollTop = 0;
		if (matchMedia("(pointer:fine)").matches) search.focus();
	}
</script>

<dialog bind:this={dialog} closedby="any" aria-label="Change map">
	<header>
		<div class="row"><h2>Change map</h2><button onclick={() => dialog.close()}>Close</button></div>
		<div class="row">
			<input bind:this={search} type="search" aria-label="Search maps" placeholder="Search maps or regions" bind:value={query} oninput={() => results.scrollTop = 0} />
			{#if view !== "Recent"}
				<select aria-label="Sort maps" bind:value={sort}>
					<option value="pins">Most pins</option><option value="az">A to Z</option><option value="za">Z to A</option>
				</select>
			{/if}
		</div>
		<div class="row filters">
			{#each ["All maps","Favorites","Recent"] as tab}
				<button aria-pressed={view === tab} onclick={() => { view = tab; results.scrollTop = 0; }}>{tab}</button>
			{/each}
			<label><input type="checkbox" bind:checked={compatible} onchange={() => results.scrollTop = 0} /> YnAEMP only</label>
			<small role="status">{filtered.length} of {maps.length}</small>
		</div>
	</header>
	<div class="results" bind:this={results}>
		{#each groups as group}
			{@const entries = filtered.filter(m => view !== "All maps" || m.group === group)}
			{#if entries.length}
				<h3>{group} <small>{entries.length}</small></h3>
				<div class="cards">
					{#each entries as item (item.id)}
						<div class="map-card">
							<a href={mapHref(item.id, panel)} aria-current={current === item.id ? "true" : undefined}
								onclick={async event => {
									if (event.button || event.metaKey || event.shiftKey || event.ctrlKey || event.altKey) return;
									event.preventDefault();
									if (await choose(item.id)) dialog.close();
								}}>
								<div class="thumb" style={item.thumbnail}></div>
								<strong>{item.title}</strong>
								<small>{item.width} × {item.height} · {counts[item.id] ?? "…"} {counts[item.id] === 1 ? "pin" : "pins"}</small>
								{#if item.supported}<span>YnAEMP</span>{/if}
							</a>
							<button class="star" aria-label={"Favorite " + item.title} aria-pressed={favorites.includes(item.id)} onclick={() => toggle(item.id)}>{favorites.includes(item.id) ? "★" : "☆"}</button>
						</div>
					{/each}
				</div>
			{/if}
		{/each}
		{#if !filtered.length}
			<p>{view === "Favorites" && !favorites.length ? "Select a star to save a favorite map in this browser." : "No maps match these filters."}</p>
			<button onclick={() => { compatible = false; view = "All maps"; query = ""; }}>Show all maps</button>
		{/if}
	</div>
</dialog>

<style>
	dialog { color:var(--ink); background:#1a1917; border:1px solid #635840; border-radius:1rem; margin:auto; padding:0; width:min(72rem,96vw); max-width:none; max-height:none; height:min(90dvh,60rem); }
	dialog[open] { display:grid; grid-template-rows:auto minmax(0,1fr); }
	dialog::backdrop { background:#000b; }
	header { display:grid; gap:.7rem; padding:1rem 1.15rem; border-bottom:1px solid #564f40; }
	.row,label { display:flex; align-items:center; gap:.5rem; }
	.row { justify-content:space-between; }
	.filters { flex-wrap:wrap; justify-content:start; }
	.filters small { margin-left:auto; }
	label { padding-inline:.25rem; }
	h2,h3 { margin:0; }
	button,select,input[type=search] { font:inherit; font-weight:700; font-size:.93rem; padding:.5rem .75rem; min-height:2.6rem; background:#25231f; color:inherit; border:1px solid #554e42; border-radius:.55rem; }
	input[type=search] { flex:1; min-width:0; background:#10100e; font-weight:400; }
	button,select,label { cursor:pointer; }
	button:hover, .map-card a:hover { border-color:#bbcc8d; }
	button[aria-pressed=true], .map-card a[aria-current=true] { color:#e2f5ae; background:#384529; border-color:#bbd484; }
	.results { padding:0 1.15rem 1.3rem; overflow:auto; overscroll-behavior:contain; }
	h3 { margin-block:1rem .6rem; }
	small { color:var(--muted-ink); font-size:.86rem; }
	.cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(12rem,1fr)); gap:.75rem; }
	.map-card { position:relative; min-width:0; }
	.map-card a { display:flex; height:100%; flex-direction:column; gap:.24rem; border:1px solid #514c40; border-radius:.85rem; background:#11110f; text-decoration:none; color:inherit; padding:.6rem; }
	.thumb { background:url("/map-previews.webp") no-repeat; aspect-ratio:16/9; margin-bottom:.35rem; }
	.star { position:absolute; top:.38rem; right:.38rem; font-size:1.35rem; padding:0; width:2.45rem; min-height:2.45rem; background:#171613ee; }
	span { font-size:.8rem; color:#c2da93; font-weight:700; }
	@media (max-width:580px) {
		.cards { grid-template-columns:repeat(2,minmax(0,1fr)); gap:.55rem; }
		header,.results { padding-inline:.65rem; }
		button, select { padding-inline:.46rem; font-size:.84rem; }
		.map-card { font-size:.92rem; overflow-wrap:anywhere; }
		.star { top:.16rem; right:.16rem; }
	}
</style>
