<script>
	import PediaArtwork, { uniquePortrait } from "./PediaArtwork.svelte";
	import PediaInlineText from "./PediaInlineText.svelte";
	import { tick } from "svelte";

	let dialog = $state();
	let selected = $state.raw(null);
	export async function open(row, trigger) {
		trigger.focus({ preventScroll: true });
		selected = row;
		await tick();
		dialog.showModal();
	}
</script>

<dialog bind:this={dialog} aria-label={selected?.unique.name} closedby="any" class="unique-dialog" onclose={() => selected = null}>
	{#if selected}
		<header class="detail-head">
			<div class="portrait">
				<PediaArtwork src={uniquePortrait(selected.unique, selected.href)} alt={selected.unique.name} initials={selected.unique.name.slice(0, 1)} enlarge credit={selected.unique.artCredit} />
			</div>
			<div>
				<h2>{selected.unique.name}</h2>
				<p class="metadata">{selected.title}{selected.leader ? " · " + selected.leader : ""}</p>
			</div>
			<button type="button" class="control" onclick={() => dialog.close()}>Close</button>
		</header>
		<div class="detail-copy">
			<p class="metadata"><span class="unique-type">{selected.unique.slot}</span>{selected.unique.replaces ? " · Replaces " + selected.unique.replaces : ""}</p>
			{#if selected.unique.body}<PediaInlineText as="p" text={selected.unique.body} templateRefs={selected.templateRefs} />{/if}
			{#if selected.unique.bullets?.length}
				<ul>{#each selected.unique.bullets as bullet}<li><PediaInlineText text={bullet} templateRefs={selected.templateRefs} /></li>{/each}</ul>
			{/if}
			{#if !selected.unique.body && !selected.unique.bullets?.length}
				<p>{selected.unique.civilopedia || "No additional details available."}</p>
			{/if}
		</div>
	{/if}
</dialog>

<style>
	.unique-dialog { color: var(--ink); background: var(--pedia-panel); border: 1px solid var(--pedia-border); border-radius: 1rem; box-shadow: var(--pedia-shadow); }
	.detail-head { display: grid; align-items: center; gap: .85rem; padding: 1rem; }
	.detail-head h2 { font: 700 1.2rem/1.25 var(--font-heading); }
	.detail-head .portrait { aspect-ratio: 1; }
	.metadata { color: var(--muted-ink); font-size: .92rem; }
	.detail-copy .metadata { margin-block-end: .5rem; }
	.unique-type { text-transform: capitalize; }
	.control { background: var(--control-bg); border: 1px solid var(--pedia-border); border-radius: .6rem; padding: .6rem .75rem; color: var(--ink); }
	.control:hover { border-color: var(--pedia-accent); }
	.unique-dialog { margin: auto; padding: 0; width: min(36rem, calc(100% - 2rem)); max-height: 85dvh; }
	.unique-dialog[open] { display: flex; flex-direction: column; }
	.unique-dialog::backdrop { background: rgb(0 0 0 / .72); }
	:global(html:has(.unique-dialog[open])) { overflow: hidden; }
	.detail-head { grid-template-columns: auto minmax(0,1fr) auto; border-bottom: 1px solid var(--pedia-border); }
	.detail-head .portrait { width: 4rem; }
	.detail-head h2 { overflow-wrap: anywhere; }
	.detail-copy { overflow: auto; overscroll-behavior: contain; padding: 1.25rem; line-height: 1.6; }
	.detail-copy ul { padding-inline-start: 1.25rem; list-style: disc; }
	.detail-copy li + li, .detail-copy ul:not(:first-child) { margin-top: .5rem; }
	@media (max-width: 640px) {
		.detail-head { gap: .7rem; padding: .85rem; }
		.detail-head .portrait { width: 3rem; }
	}
</style>
