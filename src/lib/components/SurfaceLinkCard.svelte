<script>
	import { siteResourceForHref } from "../data/guidedPlannerData.js";
	import { resourceSurfaceClass } from "../utils/siteLinks.js";
	import Icon from "./ReferenceIcon.svelte";
	import "./resourceColors.css";

	let {
		title,
		description,
		href,
		target = "_blank",
		rel = "noreferrer",
		className = "",
		heading = "h3",
		disabled = false,
		onClick,
	} = $props();

	const resource = $derived(siteResourceForHref(href));
	const surface = $derived(resourceSurfaceClass(resource?.href ?? href));
	const showOwner = $derived(resource && href !== resource.href && resource.label !== title);
	const titleParts = $derived(
		surface === "is-schema" || surface === "is-lua" ? title.split(/(?<=[_.:])|(?<=[a-z])(?=[A-Z])/) : [title],
	);
</script>

{#snippet content()}
	<div class="surface-link-card-head">
		<span class="surface-link-icon"><Icon name={resource?.icon ?? "link"} size={21} /></span>
		<div class="surface-link-heading">
			{#if disabled}
				<span class="surface-link-card-kind">Coming Soon</span>
			{:else if showOwner}
				<span class="surface-link-card-kind">{resource.label}</span>
			{/if}
			<svelte:element this={heading} class="surface-link-card-title">
				{#each titleParts as part, i}{#if i}<wbr />{/if}{part}{/each}
			</svelte:element>
		</div>
	</div>
	{#if description}
		<p class="surface-link-card-copy">{description}</p>
	{/if}
{/snippet}

{#if disabled}
	<div class={["surface-link-card", surface, className]} aria-disabled="true">
		{@render content()}
	</div>
{:else}
	<a
		class={["surface-link-card", "surface-link-card--link", surface, className]}
		class:mod-doctor-card={resource?.id === "mod-doctor"}
		{href} {target} {rel} onclick={onClick}
	>
		{@render content()}
	</a>
{/if}

<style>
	.surface-link-card {
		display: grid;
		grid-row: span 2;
		grid-template-rows: subgrid;
		gap: .65rem;
		padding: 1rem;
		min-inline-size: 0;
		color: var(--ink);
		text-decoration: none;
		overflow-wrap: anywhere;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-highlight) 16%, transparent), transparent 53%),
			color-mix(in srgb, var(--surface-panel) 90%, #16110f);
		box-shadow: 0 3px 6px #0004;
		border: 1px solid color-mix(in srgb, var(--surface-highlight) 30%, var(--surface-border));
		border-radius: .86rem;
		transition: border-color 160ms ease, box-shadow 160ms ease;
	}

	a.surface-link-card:is(:hover, :focus-visible) {
		border-color: var(--surface-highlight);
		box-shadow: inset 0 0 0 1px var(--surface-highlight);
	}

	a.surface-link-card:focus-visible {
		outline: 2px solid var(--surface-highlight-strong);
		outline-offset: 2px;
	}

	.surface-link-card-head {
		display: flex;
		align-items: center;
		gap: .72rem;
		min-inline-size: 0;
	}

	.surface-link-icon {
		display: grid;
		place-items: center;
		flex: none;
		inline-size: 2.4rem;
		aspect-ratio: 1;
		border-radius: .65rem;
		color: var(--surface-highlight-strong);
		background: color-mix(in srgb, var(--surface-highlight) 14%, transparent);
	}

	.surface-link-heading {
		display: grid;
		gap: .23rem;
		min-inline-size: 0;
	}

	.surface-link-card-kind {
		color: var(--surface-highlight-strong);
		font-size: .6875rem;
		font-weight: 800;
		line-height: 1.35;
		letter-spacing: .075em;
		text-transform: uppercase;
	}

	.surface-link-card-title {
		margin: 0;
		color: var(--ink);
		font: 700 1.04rem/1.25 var(--font-heading);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.surface-link-card-copy {
		margin: 0;
		color: var(--muted-ink);
		font-size: .94rem;
		line-height: 1.45;
		text-wrap: pretty;
	}

	@container related (width <= 35rem) {
		.surface-link-card { padding: .85rem; gap: .48rem; }
		.surface-link-card-title { font-size: 1rem; }
		.surface-link-card-copy { font-size: .91rem; }
	}
</style>
