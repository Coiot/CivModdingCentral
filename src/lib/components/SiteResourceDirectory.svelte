<script>
	import { resourceSurfaceClass } from "../utils/siteLinks.js";
	import Icon from "./ReferenceIcon.svelte";
	import "./resourceColors.css";

	let {
		groups = [],
		title = "All Tools & Resources",
		showArrows = true,
		compact = false,
		currentPath = "",
		onNavigate,
	} = $props();
</script>

<svelte:element
	this={compact ? "div" : "section"}
	class={["resource-directory", compact ? "compact" : "home-section home-resource-directory"]}
>
	{#if !compact}<h2 class="section-title">{title}</h2>{/if}
	{#each groups as group (group.id)}
		<section class="surface-group">
			<header>
				<svelte:element this={compact ? "h2" : "h3"} class="section-title">{group.label}</svelte:element>
				{#each group.items.filter(item => item.disabled) as item (item.id)}
					<span class="resource-status" aria-disabled="true">{item.label} · {item.statusLabel || item.status}</span>
				{/each}
			</header>
			<div class="surface-card-grid" class:reference-grid={group.id === "reference"}>
				{#each group.items.filter(item => !item.disabled) as resource (resource.id)}
					{@const current = currentPath === resource.href || currentPath.startsWith(resource.href + "/")}
					<a
						class={["surface-card", resourceSurfaceClass(resource.href)]}
						class:mod-doctor-card={resource.href === "/mod-doctor"}
						href={resource.href}
						aria-current={current ? "page" : undefined}
						onclick={onNavigate}
					>
						<div class="surface-heading">
							<span class="surface-icon">
								<Icon name={resource.icon} size={compact ? 19 : 21} />
								{#if current}<span class="current-marker"><Icon name="check" size={12} /></span>{/if}
							</span>
							<svelte:element this={compact ? "span" : "h4"} class="card-title">{resource.label}</svelte:element>
							{#if !compact && showArrows}<Icon name="arrow" size={18} />{/if}
						</div>
						<p class="card-copy">{resource.description}</p>
						{#if !compact && resource.tags?.length}
							<div class="tags">
								{#each resource.tags as tag}<span>{tag}</span>{/each}
							</div>
						{/if}
					</a>
				{/each}
			</div>
		</section>
	{/each}
</svelte:element>

<style>
	.resource-directory {
		container: resources / inline-size;
		display: grid;
		gap: 1.4rem;
		min-inline-size: 0;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: .5rem 1rem;
		margin-block-end: .75rem;
	}
	header::after {
		content: "";
		height: 1px;
		flex: 1;
		background: var(--home-muted-border, var(--panel-border));
	}
	.resource-status {
		font-size: .8rem;
		color: var(--muted-ink);
		border: 1px dashed var(--panel-border);
		padding: .2rem .55rem;
		border-radius: .4rem;
	}

	.surface-card-grid {
		display: grid;
		gap: .85rem;
		grid-template-columns: minmax(0, 1fr);
	}

	.surface-card {
		display: grid;
		align-content: start;
		gap: .6rem;
		color: var(--ink);
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-highlight) 16%, transparent) 0%, transparent 55%),
			color-mix(in srgb, var(--surface-panel) 90%, #16110f);
		border: 1px solid color-mix(in srgb, var(--surface-highlight) 26%, var(--surface-border));
		border-radius: .85rem;
		padding: 1rem;
		text-decoration: none;
		overflow-wrap: anywhere;
		transition: border-color 160ms ease, box-shadow 160ms ease;
	}
	.surface-card:is(:hover, :focus-visible) {
		border-color: var(--surface-highlight);
		box-shadow: inset 0 0 0 1px var(--surface-highlight);
	}
	.surface-heading {
		display: grid;
		grid-template-columns: auto 1fr;
		grid-auto-flow: column;
		align-items: center;
		color: var(--surface-highlight-strong);
		gap: .65rem;
	}
	.surface-icon {
		display: grid;
		place-items: center;
		inline-size: 2.25rem;
		aspect-ratio: 1;
		background: color-mix(in srgb, var(--surface-highlight) 14%, transparent);
		border-radius: .6rem;
	}
	.card-title { font-size: 1.04rem; line-height: 1.25; }
	.card-copy { font-size: .94rem; line-height: 1.45; }
	.tags { display: flex; flex-wrap: wrap; gap: .4rem; align-self: end; }
	.tags span {
		white-space: nowrap;
		font-size: .72rem;
		font-weight: 800;
		letter-spacing: .03em;
		color: var(--surface-highlight-strong);
		padding: .12rem .42rem;
		border-radius: .32rem;
		background: color-mix(in srgb, var(--surface-highlight) 10%, transparent);
	}

	@container resources (min-width: 36rem) {
		.surface-card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.home-resource-directory .surface-card {
			grid-row: span 3;
			grid-template-rows: subgrid;
		}
	}
	@container resources (min-width: 62rem) {
		.surface-card-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
		.reference-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
	@container resources (max-width: 36rem) {
		.surface-card-grid { gap: .6rem; }
		.surface-card { padding: .8rem; gap: .45rem; }
	}

	.compact { gap: .7rem; }
	.compact header { gap: .4rem .75rem; margin-block-end: .45rem; }
	.compact .section-title { font-size: 1.04rem; line-height: 1.35; }
	.compact .resource-status { font-size: .72rem; padding: .1rem .4rem; }
	.compact .surface-card-grid {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: .55rem;
	}
	.compact .surface-card {
		grid-template-columns: auto minmax(0, 1fr);
		align-content: center;
		align-items: center;
		gap: .5rem;
		min-block-size: 3rem;
		border-radius: .7rem;
		padding: .4rem .5rem;
	}
	.compact .surface-heading { display: contents; }
	.compact .surface-icon {
		position: relative;
		inline-size: 2rem;
	}
	.compact .card-title { font-size: .94rem; font-weight: 700; }
	.compact .card-copy { display: none; font-size: .81rem; line-height: 1.35; }
	.compact .surface-card:focus-visible {
		outline: 2px solid var(--surface-highlight-strong);
		outline-offset: 2px;
	}
	.surface-card[aria-current] {
		box-shadow: inset 0 0 0 1px var(--surface-highlight);
		border-color: var(--surface-highlight);
	}
	.current-marker {
		position: absolute;
		inset: auto -.2rem -.2rem auto;
		display: grid;
		place-items: center;
		width: .95rem;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--surface-highlight-strong);
		color: #16110f;
	}
	@container resources (min-width: 54rem) {
		.compact .surface-card-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
		.compact .reference-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }

		@media (height >= 42rem) {
			.compact .surface-card { padding: .45rem .55rem; gap: .1rem .55rem; }
			.compact .surface-icon { grid-row: 1 / 3; }
			.compact .card-copy { display: block; }
		}
		@media (height >= 49rem) and (width >= 70rem) {
			.compact .surface-card { padding: .65rem .75rem; gap: .2rem .65rem; }
		}
	}
	@container resources (54rem <= width < 62rem) {
		.compact .card-title { font-size: .875rem; }
		.compact .card-copy { font-size: .78rem; }
	}
	@container resources (width < 54rem) {
		.compact header { margin-block-end: .35rem; }
		.compact .surface-card-grid { gap: .4rem; }
	}
	@container resources (width < 32rem) {
		.compact .section-title { font-size: .95rem; }
		.compact .surface-card { padding: .35rem; gap: .4rem; }
		.compact .card-title { font-size: .82rem; }
		.compact .surface-icon { inline-size: 1.75rem; }
	}
	@container resources (width < 17rem) {
		.compact .surface-card-grid { grid-template-columns: 1fr; }
	}
</style>
