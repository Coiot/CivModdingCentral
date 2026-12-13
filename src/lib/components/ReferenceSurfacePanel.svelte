<script>
	import SurfaceLinkCard from "./SurfaceLinkCard.svelte";

	let { title, ariaLabel, items, tone } = $props();
</script>

<section class={["reference-surface-panel", "reference-surface-panel--" + tone]} aria-label={ariaLabel}>
	<h4>{title}</h4>
	<div class="reference-surface-grid" class:four={items.length === 4}>
		{#each items as item (item.key || `${item.href}:${item.label}`)}
			<SurfaceLinkCard
				heading="h5"
				title={item.label}
				description={item.description}
				href={item.href}
				target={item.target}
				rel={item.rel}
				className="reference-surface-card"
				disabled={item.disabled}
				onClick={item.onClick}
			/>
		{/each}
	</div>
</section>

<style>
	.reference-surface-panel {
		container: related / inline-size;
		display: grid;
		gap: .8rem;
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin: 0;
		font: 700 1.1rem/1.25 var(--font-heading);
	}
	h4::after {
		content: "";
		flex: 1;
		height: 1px;
		background: var(--ref-line);
	}
	.reference-surface-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
		gap: .82rem;
	}
	@container related (33rem <= width < 67rem) {
		.four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	}
</style>
