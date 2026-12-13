<script>
	import SurfaceLinkCard from "./SurfaceLinkCard.svelte";

	let {
		ariaLabel = "Helpful links",
		title = "Helpful Links",
		copy = "",
		links = [],
		tone = "tool",
	} = $props();
</script>

<section
	class={["helpful-links-panel", "helpful-links-panel--" + tone]}
	class:tool-companion-panel={tone === "publish"}
	aria-label={ariaLabel}
>
	<header class="helpful-links-head">
		<h2>{title}</h2>
		{#if copy}<p>{copy}</p>{/if}
	</header>

	<div
		class="helpful-links-grid"
		class:tool-companion-grid={tone === "publish"}
		class:three={links.length === 3}
		class:paired={links.length === 6}
		class:seven={links.length === 7}
	>
		{#each links as link (link.href)}
			<SurfaceLinkCard
				title={link.label}
				description={link.description}
				href={link.href}
				target={link.target ?? "_blank"}
				rel={link.rel ?? "noopener noreferrer"}
				className={tone === "publish" ? "tool-companion-card" : "helpful-links-card"}
			/>
		{/each}
	</div>
</section>

<style>
	.helpful-links-panel {
		--section-tone: var(--surface-tool-highlight);
		container: related / inline-size;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-inline-size: 0;
		gap: .86rem;
		padding: 1.16rem 1.2rem 1.2rem;
		box-shadow: 0 5px 14px #0005;
		border-radius: 1rem;
		border: 1px solid color-mix(in srgb, var(--section-tone) 15%, var(--panel-border));
		background:
			radial-gradient(ellipse 32% 125% at top right, color-mix(in srgb, var(--section-tone) 9%, transparent), transparent),
			#1b191a;
	}

	.helpful-links-panel--ui {
		margin-block-start: 1rem;
		--section-tone: var(--surface-ui-highlight);
	}
	.helpful-links-panel--publish { --section-tone: var(--surface-publish-highlight); }
	.helpful-links-panel--support { --section-tone: var(--surface-support-highlight); }
	.helpful-links-panel--schema { --section-tone: var(--surface-schema-highlight); }
	.helpful-links-panel--lua { --section-tone: var(--surface-lua-highlight); }

	.helpful-links-head h2 {
		display: flex;
		align-items: center;
		gap: 1rem;
		font: 700 1.16rem/1.25 var(--font-heading);
		color: var(--ink);
		margin: 0;
	}
	.helpful-links-head h2::after {
		content: "";
		flex: 1;
		height: 1px;
		background: color-mix(in srgb, var(--section-tone) 8%, var(--panel-border));
	}
	.helpful-links-head p {
		margin: .4rem 0 0;
		color: var(--muted-ink);
	}

	.helpful-links-grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: .82rem;
	}

	@container related (width > 68rem) {
		/* Each card spans two tracks. Keep adjacent references together in a column. */
		.paired {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			grid-template-rows: repeat(4, auto);
			grid-auto-flow: column;
		}
		/* Map Viewer has three tables, followed by four Lua and pattern links. */
		.seven { grid-template-columns: repeat(12, minmax(0, 1fr)); }
		.seven > :global(.surface-link-card) { grid-column: span 3; }
		.seven > :global(.surface-link-card:nth-child(-n+3)) { grid-column: span 4; }
	}
	@container related (35rem < width <= 68rem) {
		.helpful-links-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.seven > :global(.surface-link-card:last-child) { grid-column: 1 / -1; }
	}
	@container related (width > 48rem) {
		.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
	@container related (width <= 48rem) {
		.three { grid-template-columns: minmax(0, 1fr); }
	}
	@container related (width <= 35rem) {
		.helpful-links-grid { grid-template-columns: minmax(0, 1fr); gap: .68rem; }
		.helpful-links-head h2 { font-size: 1.07rem; }
	}
	@media (width <= 640px) {
		.helpful-links-panel { padding: .85rem; gap: .72rem; }
	}
</style>
