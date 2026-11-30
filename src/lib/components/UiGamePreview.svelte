<script>
	import { onMount } from "svelte";
	import { loadAssets, renderScene, cancelRender } from "../ui-preview-renderer/index.js";
	let { scene, images = {}, mode = "fit", onAssets = () => {} } = $props();
	let canvas;
	let assets = $state(null);
	let loading = $state(true);
	let error = $state("");
	let retry = $state(0);
	let mounted = $state(false);
	onMount(() => { mounted = true; return () => { mounted = false; }; });
	$effect(() => {
		if (!mounted) return;
		retry;
		let current = true;
		let ownedAssets;
		const controller = new AbortController();
		loading = true;
		error = "";
		assets = null;
		loadAssets("/ui-preview/manifest.json", { signal: controller.signal }).then(result => {
			ownedAssets = result;
			if (current) { assets = result; onAssets(result); }
			else result.dispose();
		}).catch(reason => { if (current) error = reason.message; }).finally(() => {
			if (current) loading = false;
		});
		return () => { current = false; controller.abort(); ownedAssets?.dispose(); };
	});
	$effect(() => {
		if (!canvas || !scene || !assets) return;
		const target = canvas, snapshot = scene, imageSources = images instanceof Map ? new Map(images) : { ...images };
		let current = true;
		error = "";
		Promise.resolve(renderScene(target, snapshot, assets, imageSources, { dpr: 1 })).catch(reason => { if (current) error = reason.message; });
		return () => { current = false; cancelRender(target); };
	});
</script>

<div class="preview-surface" class:actual={mode === "actual"} aria-busy={loading}>
	{#if loading}
		<p role="status">Loading game assets...</p>
	{:else if error}
		<div class="preview-error" role="alert">
			<p>Preview unavailable: {error}</p>
			<button type="button" onclick={() => retry += 1}>Retry assets</button>
		</div>
	{/if}
	<!-- Keyboard focus allows scrolling the actual-size viewport. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="screen-viewport" class:unavailable={loading || !!error} tabindex="0" role="region" aria-label="Game screen preview">
		<canvas bind:this={canvas} style:--screen-width={`${scene?.width || 1920}px`} aria-label={scene?.label || "Game screen"}>
			{scene?.accessibleText || ""}
		</canvas>
	</div>
	<details class="screen-text">
		<summary>Screen text</summary>
		<p>{scene?.accessibleText || ""}</p>
	</details>
</div>

<style>
	.preview-surface { min-inline-size: 0; }
	.screen-viewport { overflow: auto; max-block-size: 76vh; background: #000; border: 1px solid var(--panel-border); }
	canvas { display: block; inline-size: 100%; block-size: auto; }
	.actual canvas { inline-size: var(--screen-width); max-inline-size: none; }
	.unavailable { display: none; }
	.preview-error { padding: 1rem; border: 1px solid #ce7474; overflow-wrap: anywhere; }
	.screen-text { margin-block-start: 0.6rem; font-size: 0.85rem; color: var(--muted-ink); }
	.screen-text summary { cursor: pointer; }
	.screen-text summary:hover { color: var(--surface-ui-highlight); }
	.screen-text p { white-space: pre-line; }
</style>
