<script>
	import { onMount } from "svelte";
	import { formatReimportValues } from "../utils/pediaReimport.js";

	let { changes, canApply, busy, onapply, oncancel } = $props();
	let selected = $state([]);
	let heading;
	onMount(() => heading?.focus());
	const sections = $derived(groupSections(changes));
	function groupSections(items) {
		const groups = new Map();
		items.forEach((change, i) => {
			if (!groups.has(change.section)) groups.set(change.section, []);
			groups.get(change.section).push(i);
		});
		return groups;
	}
</script>

<section class="review" aria-label="Fandom reimport preview">
	<header>
		<h3 tabindex="-1" bind:this={heading}>Review changes</h3>
		<span>{changes.length} proposed · {selected.length} selected</span>
	</header>
	<p>Only checked changes will be saved. Fields and uniques missing from the markup are kept.</p>
	<fieldset disabled={busy}>
		<legend>Proposed changes</legend>
		{#each sections as [section, indices] (section)}
			<h4>{section}</h4>
			{#each indices as i (i)}
				<div class="change">
					<label><input type="checkbox" value={i} bind:group={selected} /> {changes[i].label}</label>
					<div class="comparison">
						<div><small>Current</small><pre>{formatReimportValues(changes[i].before)}</pre></div>
						<div><small>From Fandom</small><pre>{formatReimportValues(changes[i].after)}</pre></div>
					</div>
				</div>
			{/each}
		{/each}
	</fieldset>
	<footer>
		<button type="button" class="pedia-button" disabled={busy || !canApply || !selected.length} onclick={() => onapply(changes.filter((_, i) => selected.includes(i)))}>
			{busy ? "Saving..." : `Apply ${selected.length} selected ${selected.length === 1 ? "change" : "changes"}`}
		</button>
		<button type="button" class="pedia-button pedia-button-secondary" disabled={busy} onclick={oncancel}>Cancel preview</button>
	</footer>
</section>

<style>
	.review { display: grid; gap: 0.7rem; border-block-start: 1px solid var(--panel-border); padding-block-start: 1rem; }
	header, footer { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
	header span, p, small { color: var(--muted-ink); }
	h3, h4, p, pre { margin: 0; }
	fieldset { margin: 0; padding: 0; border: 0; min-inline-size: 0; }
	legend { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
	h4 { margin-block-start: 0.6rem; }
	.change { padding-block: 0.65rem; border-block-end: 1px solid var(--panel-border); }
	label { display: inline-flex; gap: 0.45rem; align-items: center; cursor: pointer; font-weight: 700; }
	input { width: 1rem; height: 1rem; }
	button { padding: 0.55rem 0.85rem; font: inherit; font-weight: 700; color: var(--ink); background: var(--control-bg); border: 1px solid var(--panel-border); border-radius: 6px; cursor: pointer; }
	button:first-child { background: color-mix(in srgb, var(--pedia-accent) 18%, var(--control-bg)); }
	button:is(:hover, :focus-visible):not(:disabled) { border-color: var(--pedia-accent); }
	button:disabled { opacity: 0.55; cursor: not-allowed; }
	.comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; margin-block-start: 0.4rem; }
	.comparison > div { background: var(--control-bg); padding: 0.45rem 0.65rem; min-width: 0; }
	pre { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 12rem; overflow: auto; font: inherit; }
	@media (max-width: 640px) { .comparison { grid-template-columns: minmax(0, 1fr); } }
</style>
