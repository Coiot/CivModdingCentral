<script>
	let { screen, active = true, full = false, zoomed = false, onclick } = $props();
	let status = $state("loading");

	$effect(() => {
		if (!active || status !== "loading") return;
		const timeout = setTimeout(() => status = "failed", 15000);
		return () => clearTimeout(timeout);
	});

	function retry() {
		status = "loading";
	}
</script>

<div hidden={!active}>
	{#if status === "failed"}
		<div class="message" role="status">
			<span>Couldn’t load {screen.label}.</span>
			<button type="button" onclick={retry}>Try Again</button>
		</div>
	{:else}
		<button type="button" class:thumbnail={!full} class:full-image={full} class:zoomed
			aria-label={full ? (zoomed ? "Fit screenshot" : "Zoom in") : "Enlarge " + screen.label + " screenshot"}
			aria-describedby={full || !active ? undefined : "screen-image"}
			aria-haspopup={full ? undefined : "dialog"} aria-busy={status === "loading"} {onclick}>
			<img id={!full && active ? "screen-image" : undefined} alt={screen.alt}
				width="1800" height="1368" src="/workshop-screens/{screen.id}.png"
				fetchpriority={active ? "high" : "low"}
				onload={() => status = "ready"} onerror={() => status = "failed"} />
			{#if status === "loading"}<span class="message">Loading {screen.label}…</span>{/if}
		</button>
	{/if}
</div>

<style>
	.thumbnail, .full-image, .message {
		display: block;
		width: 100%;
		aspect-ratio: 1800 / 1368;
		background: #191817;
		color: var(--ink);
	}
	.thumbnail, .full-image {
		position: relative;
		padding: 0;
		cursor: zoom-in;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: .55rem;
	}
	img { display: block; width: 100%; height: auto; }
	.message { display: grid; place-content: center; justify-items: center; gap: .75rem; }
	span.message { position: absolute; inset: 0; }
	.message button {
		background: #ffba6e17;
		color: var(--control-accent);
		border: 1px solid currentColor;
		border-radius: .55rem;
		padding: .6rem 1rem;
		font-weight: 750;
		cursor: pointer;
	}
	.full-image { border-radius: 0; border: none; }
	.full-image:hover { transform: none; }
	.full-image.zoomed { width: 1800px; max-width: none; cursor: zoom-out; }
</style>
