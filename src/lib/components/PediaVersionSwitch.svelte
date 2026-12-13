<script>
	import { readerVersionLabels } from "../utils/pediaVersions.js";

	let { group, value, onchange } = $props();
	const uid = $props.id();
	const labels = $derived(readerVersionLabels(group));
</script>

<fieldset aria-label={group.scope === "page" ? "Civilization version" : "Unique attribute version"}>
	<div class="options">
		{#each labels as label (label)}
			<label class:active={label === value}>
				<input type="radio" name={uid} value={label} checked={label === value} onchange={() => onchange(label)} />
				{label.replace(/^with\s+/i, "").replace(/\s+installed$/i, "")}
			</label>
		{/each}
	</div>
</fieldset>

<style>
	fieldset { min-inline-size: 0; margin: 0.75rem 0; border: 0; padding: 0; }
	.options { display: flex; flex-wrap: wrap; gap: 0.25rem; max-inline-size: 100%; inline-size: fit-content; padding: 0.25rem; border: 1px solid var(--panel-border); border-radius: 0.75rem; background: var(--control-bg); }
	label { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.75rem; color: var(--ink); font-size: 0.95rem; border-radius: 0.5rem; cursor: pointer; }
	label:hover { background: var(--pedia-panel-soft); }
	label.active {
		color: var(--pedia-accent-strong, #ffe1a2);
		background: color-mix(in srgb, var(--pedia-accent, #c9a865) 12%, var(--control-bg));
		box-shadow: inset 0 0 0 1px var(--pedia-accent, #c9a865);
	}
	input { appearance: none; flex: 0 0 auto; width: 0.72rem; height: 0.72rem; border: 1px solid currentColor; border-radius: 50%; color: inherit; margin: 0; }
	input:checked { background: currentColor; }
	label:focus-within { outline: 2px solid var(--pedia-accent-strong, #ffe1a2); outline-offset: 2px; }
	@media (max-width: 600px) {
		label { min-block-size: 44px; box-sizing: border-box; }
	}
</style>
