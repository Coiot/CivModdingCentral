<script>
	import ReferenceSurfacePanel from "./ReferenceSurfacePanel.svelte";
	import { referenceSlug, linkSurfaceLabel } from "../utils/siteLinks.js";
	let { points, nav, patterns = false } = $props();
	const groups = ["Database", "Lua API", "Related patterns", "Companion tools"];
	function card(point) {
		const href = point.href === "/pattern-library" ? point.href + "?pattern=" + referenceSlug(point.label) : point.href;
		const kind = linkSurfaceLabel(href);
		const group = { Schema: 0, Lua: 1, Pattern: 2 }[kind] ?? 3;
		return {
			label: point.label,
			href,
			group,
			description: point.note,
			target: "_self",
			onClick:
				patterns && group === 2
					? (event) => nav.visit(event, { record: referenceSlug(point.label), target: ".ref-content", previousPage: nav.previous })
					: undefined,
		};
	}
	const cards = $derived(points.map(card));
</script>

<div class="author-links" id="related" tabindex="-1">
	{#each groups as title, i}
		{@const items = cards.filter((card) => card.group === i)}
		{#if items.length}<ReferenceSurfacePanel {title} ariaLabel={title} tone={patterns ? "pattern" : "schema"} {items} />{/if}
	{/each}
</div>

<style>
	.author-links {
		display: grid;
		gap: 1.25rem;
		min-width: 0;
		grid-template-columns: minmax(0, 1fr);
		scroll-margin-top: 1rem;
	}
</style>
