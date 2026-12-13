<script>
	import { validateArtwork, validateScene } from "../ui-preview/validation.js";

	let { scene, data, fields, assets } = $props();
	let imageIssues = $state.raw([]);
	let checking = $state(false);
	const issues = $derived([...validateScene(scene, data, fields, assets), ...imageIssues]);

	$effect(() => {
		imageIssues = [];
		const hasImages = !!assets && fields.some(f => f.type === "image" && data[f.key]);
		checking = hasImages;
		if (!hasImages) return;
		let current = true;
		validateArtwork(scene, data, fields, assets).then(result => {
			if (current) { imageIssues = result; checking = false; }
		});
		return () => { current = false; };
	});
</script>

<section class="validation" class:warning={issues.length > 0} aria-label="Preview checks">
	<div class="heading">
		<h3>Preview checks</h3>
		<span role="status">
			{#if issues.length}
				{issues.length} {issues.length === 1 ? "issue" : "issues"}
			{:else if checking || !assets}
				Checking…
			{:else}
				<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 8l3.5 3.5L13 5" /></svg>
				No issues detected
			{/if}
		</span>
	</div>
	{#if issues.length}
		<ul>
			{#each issues as issue}
				<li><strong>{issue.label}</strong> {issue.message}</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.validation {
		border: 1px solid var(--panel-border);
		border-radius: 8px;
		padding: 0.65rem 0.85rem;
		background: var(--surface-ui-panel);
		color: var(--muted-ink);
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	.heading, span { display: flex; align-items: center; gap: 0.35rem; }
	.heading { justify-content: space-between; flex-wrap: wrap; }
	h3 { margin: 0; font: inherit; font-weight: 800; color: var(--ink); }
	svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; }
	.warning span { font-weight: 800; color: var(--surface-ui-highlight); }
	ul { margin: 0.45rem 0 0; padding-inline-start: 1.1rem; }
	li + li { margin-block-start: 0.35rem; }
	li::marker { color: var(--surface-ui-highlight); }
	strong { color: var(--ink); margin-inline-end: 0.25rem; }
</style>
