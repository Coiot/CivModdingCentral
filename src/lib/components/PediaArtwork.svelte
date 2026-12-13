<script module>
	import portraits from "../data/pedia-unique-portraits.json";
	import { resolveFandomImageUrl } from "../utils/fandomImages.js";

	export function uniquePortrait(unique, entryHref, preferOriginal = false) {
		const original = resolveFandomImageUrl(unique.artUrl);
		const file = portraits[original] || portraits[entryHref + "#" + unique.name];
		const local = file ? "/pedia-unique-icons/" + file : "";
		return preferOriginal ? original || local : local || original;
	}
</script>

<script>
	import { validPediaUrl } from "../utils/pediaReview.js";
	let { src, alt = "", initials = "", alternate = "", enlarge = false, credit = "", thumbnail = false } = $props();
	let failed = $state([]);
	let dialog = $state();
	const source = $derived([src, alternate].find(url => url && validPediaUrl(url, true) && !failed.includes(url)));
</script>

{#snippet image()}
	<img src={source} {alt} loading="lazy" referrerpolicy="no-referrer" onerror={event => failed = [...failed, event.currentTarget.getAttribute("src")]} />
{/snippet}

{#if source && enlarge}
	<button class="zoom" type="button" aria-label={"Enlarge " + alt} onclick={() => dialog.showModal()}>
		{@render image()}
	</button>
	<dialog bind:this={dialog} aria-label={alt} closedby="any">
		<header><strong>{alt}</strong><button type="button" onclick={() => dialog.close()}>Close</button></header>
		<img src={source} {alt} referrerpolicy="no-referrer" />
		{#if credit}<p>{credit}</p>{/if}
	</dialog>
{:else if source}
	{@render image()}
{:else if initials}
	<span class="initials" aria-label={alt}>{initials}</span>
{:else if thumbnail}
	<span class="missing">No preview</span>
{:else}
	<span class="missing">{alt} unavailable</span>
{/if}

<style>
	img, .zoom { display: block; inline-size: 100%; block-size: 100%; min-block-size: 0; object-fit: contain; }
	.zoom { cursor: zoom-in; border: 0; background: transparent; padding: 0; border-radius: .75rem; overflow: hidden; }
	.zoom:focus-visible { outline-offset: -3px; }
	.initials, .missing { display: grid; place-items: center; text-align: center; overflow-wrap: anywhere; }
	.initials { background: radial-gradient(circle at 40% 15%, color-mix(in srgb, var(--catalog-accent, var(--pedia-accent)) 27%, #242527), #151617);
		box-shadow: inset 0 0 0 1px #ffffff52; width: 100%; aspect-ratio: 1; border-radius: 50%; color: white; font: bold 1em var(--font-heading); }
	.missing { color: var(--muted-ink); font-size: .8rem; }
	dialog { background: var(--pedia-panel); color: var(--ink); border-radius: 1rem; border: 1px solid var(--pedia-border);
		padding: 1rem; margin: auto; width: min(90rem, 95vw); max-height: 94dvh; }
	dialog::backdrop { background: rgb(0 0 0 / .83); }
	:global(html):has(dialog[open]) { overflow: hidden; }
	dialog img { height: 72dvh; object-fit: contain; }
	header { display: flex; justify-content: space-between; gap: 1rem; align-items: center; padding-bottom: .75rem; }
	header button { padding: .55rem .9rem; background: var(--control-bg); color: var(--ink); border: 1px solid var(--pedia-border); border-radius: .6rem; }
	p { text-align: center; margin-top: .5rem; }
</style>
