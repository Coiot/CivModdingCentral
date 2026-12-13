<script>
	import { onMount, tick } from "svelte";
	import { normalizeSearchText } from "../utils/searchText.js";

	let { source, onFile, onStock, busy, keepColors = $bindable(true) } = $props();
	let presets = $state.raw([]), issue = $state(false);
	let filter = $state(""), input, dialog, search;
	const examples = $derived(presets.filter(p=>["Morocco","Japan","Greece"].includes(p.civName)));
	const matches = $derived(presets.filter(p=>normalizeSearchText(p.civName+" "+p.leaderName).includes(normalizeSearchText(filter))));
	async function load() {
		issue = false;
		try {
			const { default:data } = await import("../ui-preview/civilizationPresetData.js");
			presets = Object.values(data).sort((a,b)=>a.civName.localeCompare(b.civName));
		} catch { issue = true; }
	}
	onMount(()=>{ void load(); });

	export function choose() { if (!busy) input.click(); }

	async function browse() {
		filter = "";
		dialog.showModal();
		await tick();
		search.focus();
	}
</script>

<input class="alpha-upload" type="file" accept="image/png,.png" hidden aria-label="Upload alpha PNG" bind:this={input}
	onchange={e=>{ const file=e.currentTarget.files[0]; e.currentTarget.value=""; if(file) onFile(file); }} />

{#if source}
	<div class="source">
		<div class="metadata">
			<strong title={source.name}>{source.name}</strong>
			<span>{source.canvas.width} × {source.canvas.height} px</span>
		</div>
		<div class="row">
			<label><input type="checkbox" bind:checked={keepColors}/>Keep colors</label>
			<button type="button" disabled={busy} onclick={choose}>Replace PNG</button>
			<button type="button" disabled={busy} onclick={browse}>Stock alpha</button>
		</div>
	</div>
{:else}
	<section class="start">
		<div class="upload">
			<button type="button" class="dropzone" disabled={busy} onclick={choose}>
				<svg viewBox="0 0 48 48" aria-hidden="true">
					<path d="M6 31v6q0 4 4 4h28q4 0 4-4v-6M24 31V7M13 18 24 7l11 11"/>
				</svg>
				<strong>Drop an alpha PNG here</strong>
				<span>Use a transparent background. 256 × 256 px or larger works best.</span>
				<span class="browse">Choose PNG</span>
			</button>
			<button type="button" disabled={busy} onclick={browse}>Choose a stock alpha</button>
		</div>
		<div class="example">
			<h2>From alpha to icon</h2>
			<p>The PNG’s transparency defines the symbol. Choose both colors in the editor.</p>
			{#if examples.length}
				<div class="steps">
					<figure>
						<div class="mask"><img src={examples[0].alphaIconUrl} alt={examples[0].civName+" alpha"}/></div>
						<figcaption>Alpha PNG</figcaption>
					</figure>
					<span aria-hidden="true">→</span>
					<figure>
						<img src={examples[0].iconUrl} alt={examples[0].civName+" icon"}/>
						<figcaption>Painted icon</figcaption>
					</figure>
				</div>
				<div class="row">
					<span>Try an example</span>
					{#each examples as example}
						<button type="button" disabled={busy} onclick={()=>onStock(example)}>{example.civName}</button>
					{/each}
				</div>
			{/if}
			{#if issue}<button type="button" onclick={load}>Reload examples</button>{/if}
		</div>
	</section>
{/if}

<dialog aria-labelledby="alpha-title" bind:this={dialog}>
	<header>
		<h2 id="alpha-title">Stock civilization alphas</h2>
		<button type="button" aria-label="Close alphas" onclick={()=>dialog.close()}>✕</button>
	</header>
	<input type="search" bind:this={search} bind:value={filter} placeholder="Search civilization or leader" aria-label="Search alphas" />
	{#if source}<label><input type="checkbox" bind:checked={keepColors}/>Keep current colors</label>{/if}
	{#if issue}
		<button type="button" onclick={load}>Retry loading alphas</button>
	{:else if !matches.length}
		<p>{presets.length ? "No matching alphas." : "Loading alphas…"}</p>
	{:else}
		<div class="choices">
			{#each matches as preset}
				<button type="button" onclick={()=>{ dialog.close(); onStock(preset); }}>
					<img src={preset.alphaIconUrl} alt="" width="56" height="56" loading="lazy"/>
					{preset.civName}
				</button>
			{/each}
		</div>
	{/if}
</dialog>

<style>
	.source,header,.row,.metadata,.steps,label { display:flex; align-items:center; gap:.55rem; flex-wrap:wrap; }
	.source,header { justify-content:space-between; }
	.source { font-size:.8rem; }
	.source button,.row button { font-weight:700; font-size:.8rem; padding:.4rem .62rem; }
	.metadata { flex:1 1 12rem; min-width:0; }
	.metadata strong { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
	span,p,figcaption,label { color:var(--muted-ink); }
	label { cursor:pointer; gap:.32rem; margin-right:.3rem; font-size:.8rem; }
	.start { display:grid; grid-template-columns:1.1fr 1fr; gap:1.35rem; padding:1.25rem; border:1px solid var(--panel-border); border-radius:.9rem; background:var(--surface-ui-panel); }
	.upload,.example { display:grid; align-content:center; justify-items:center; gap:.85rem; text-align:center; min-width:0; }
	.upload > button:not(.dropzone),dialog header button { padding:.5rem .8rem; font-size:.85rem; font-weight:750; }
	.example { padding:.85rem; }
	.example h2 { font-size:1.24rem; }
	.example .row { justify-content:center; font-size:.83rem; }
	p { font-size:.88rem; margin:0; max-width:26rem; }
	.dropzone { width:100%; min-height:clamp(15rem,38vh,28rem); display:grid; justify-items:center; align-content:center; gap:.75rem; padding:1.2rem;
		background:radial-gradient(ellipse at 50% 25%,color-mix(in srgb,var(--accent) 8%,transparent),transparent 72%),var(--input-bg);
		border:1.5px dashed color-mix(in srgb,var(--accent) 55%,transparent); border-radius:.8rem; }
	.dropzone svg { width:2.8rem; fill:none; stroke:var(--accent); stroke-width:2.4; stroke-linecap:round; stroke-linejoin:round; }
	.dropzone strong { font-size:1.22rem; }
	.dropzone span { font-weight:500; font-size:.85rem; }
	.dropzone .browse { margin-top:.48rem; background:var(--surface-ui-selected); color:var(--accent); border:1px solid var(--accent); border-radius:.5rem; padding:.58rem .95rem; font-weight:900; }
	.steps { align-items:end; gap:.65rem; justify-content:center; flex-wrap:nowrap; margin-bottom:.5rem; }
	.steps span { font-size:1.5rem; align-self:center; color:var(--accent); }
	figure { margin:0; text-align:center; display:grid; justify-items:center; }
	.mask,figure>img { width:clamp(100px,13vw,175px); aspect-ratio:1; display:grid; place-items:center; }
	.mask { background:repeating-conic-gradient(#242327 0 25%,#322e35 0 50%) 0 0 / 22px 22px; border-radius:.7rem; }
	.mask img { width:90%; }
	figcaption { font-size:.8rem; margin-top:.5rem; }
	dialog { margin:auto; width:min(44rem,96vw); max-width:96vw; max-height:90dvh; padding:1rem; border-radius:.9rem; background:var(--surface-ui-panel); color:var(--ink); border:1px solid var(--panel-border); }
	dialog::backdrop { background:#000a; }
	dialog input[type=search] { width:100%; margin:.75rem 0; padding:.55rem .7rem; font-size:1rem; }
	.choices { display:grid; grid-template-columns:repeat(auto-fill,minmax(6rem,1fr)); gap:.48rem; margin-top:.7rem; overflow:auto; max-height:55dvh; }
	.choices button { padding:.5rem; display:grid; justify-items:center; align-content:start; gap:.3rem; font-size:.78rem; overflow-wrap:anywhere; }
	@media(max-width:790px) {
		.start { grid-template-columns:minmax(0,1fr); padding:.8rem; gap:.8rem; }
		.example { padding:.25rem; }
		.source .row { gap:.38rem; }
		.source .row button,.source label { font-size:.76rem; }
	}
</style>
