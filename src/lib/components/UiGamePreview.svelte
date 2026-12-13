<script>
	import { tick } from "svelte";
	import { renderScene, cancelRender } from "../ui-preview-renderer/index.js";
	import { acquirePreviewAssets } from "../ui-preview/shared-assets.js";
	import UiPreviewGuides from "./UiPreviewGuides.svelte";

	let {
		scene, images = {}, mode = "fit", zoom = 100, guides = {}, compact = false,
		onAssets = () => {}, onZoom, onFitZoom,
	} = $props();
	let viewport, canvas;
	let canvasWidth = $state(0);
	let assets = $state.raw(null);
	let loading = $state(true);
	let error = $state("");
	let retry = $state(0);
	const fit = $derived(compact || mode === "fit");
	const width = $derived(scene.width * (mode === "custom" ? zoom / 100 : 1));
	const showGuides = $derived(Object.values(guides).some(Boolean));

	$effect(() => {
		const resource = acquirePreviewAssets(retry > 0);
		let current = true;
		loading = true;
		error = "";
		assets = null;
		resource.loaded.then(result => {
			if (!current) return;
			const failure = result.errors.find(e => e.code === "manifest-load");
			if (failure) throw new Error(failure.message);
			assets = result;
			onAssets(result);
		}).catch(reason => { if (current) error = reason.message; }).finally(() => {
			if (current) loading = false;
		});
		return () => { current = false; resource.release(); };
	});
	$effect(() => {
		if (!canvas || !scene || !assets) return;
		const target = canvas, snapshot = scene, imageSources = images instanceof Map ? new Map(images) : { ...images };
		let current = true;
		error = "";
		// Small comparison cards don't need a separate full-size bitmap each.
		const dpr = compact ? Math.min(1, 960 / scene.width) : 1;
		renderScene(target, snapshot, assets, imageSources, { dpr, allowMissingIcons: true }).catch(reason => {
			if (!current) return;
			error = reason.errors?.some(e => e.code === "dynamic-image-load")
				? "An image could not be loaded. Check the source or upload a local file."
				: reason.message;
		});
		return () => { current = false; cancelRender(target); };
	});
	$effect(() => {
		if (fit && canvasWidth > 0) onFitZoom?.(Math.round(100 * canvasWidth / scene.width));
	});

	// Preserve the point under the pointer when zooming, or the viewport
	// center when zoom was changed from the toolbar.
	let anchor;
	function at(x, y) {
		const rect = canvas.getBoundingClientRect();
		return { x, y, u: (x - rect.left) / rect.width, v: (y - rect.top) / rect.height };
	}
	$effect.pre(() => {
		if (fit || !viewport || !canvas?.clientWidth) return;
		width;
		const rect = viewport.getBoundingClientRect();
		const point = anchor ?? at(rect.left + rect.width / 2, rect.top + rect.height / 2);
		anchor = null;
		tick().then(() => {
			if (!viewport || !canvas) return;
			const next = canvas.getBoundingClientRect();
			viewport.scrollBy(next.left + point.u * next.width - point.x, next.top + point.v * next.height - point.y);
		});
	});

	function setZoom(percent, x, y) {
		const next = Math.min(400, Math.max(10, Math.round(percent)));
		if (!fit && next === (mode === "custom" ? zoom : 100)) return;
		anchor = at(x, y);
		onZoom(next);
	}

	// Keep normal wheel and one-finger scrolling native. Only intercept
	// modifier-wheel and two-finger pinches over the interactive canvas.
	function navigation(node) {
		let pinch, drag;
		function wheel(event) {
			if (!onZoom || compact || !(event.ctrlKey || event.metaKey)) return;
			event.preventDefault();
			const percent = node.clientWidth * 100 / scene.width;
			setZoom(percent * Math.exp(-event.deltaY * 0.003), event.clientX, event.clientY);
		}
		function touch(event) {
			if (!onZoom || compact || event.touches.length !== 2) { pinch = null; return; }
			event.preventDefault();
			const [a, b] = event.touches;
			const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
			if (!pinch) pinch = { gap, percent: node.clientWidth * 100 / scene.width };
			else setZoom(pinch.percent * gap / pinch.gap, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
		}
		function start(event) {
			if (fit || event.button !== 0 || event.pointerType === "touch") return;
			node.setPointerCapture(event.pointerId);
			drag = { x: viewport.scrollLeft + event.clientX, y: viewport.scrollTop + event.clientY };
		}
		function move(event) {
			if (drag && node.hasPointerCapture(event.pointerId)) viewport.scrollTo(drag.x - event.clientX, drag.y - event.clientY);
		}
		const controller = new AbortController();
		const { signal } = controller;
		node.addEventListener("wheel", wheel, { passive: false, signal });
		for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
			node.addEventListener(type, touch, { passive: false, signal });
		}
		node.addEventListener("pointerdown", start, { signal });
		node.addEventListener("pointermove", move, { signal });
		node.addEventListener("lostpointercapture", () => drag = null, { signal });
		return { destroy: () => controller.abort() };
	}
</script>

<div class="preview-surface" class:actual={mode === "actual"} aria-busy={loading}>
	{#if loading}
		<p role="status">Loading game assets…</p>
	{:else if error}
		<div class="preview-error" role="alert">
			<p>Preview unavailable: {error}</p>
			<button type="button" onclick={() => retry += 1}>Retry assets</button>
		</div>
	{/if}
	<!-- Keyboard focus allows scrolling the enlarged viewport. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="screen-viewport" class:unavailable={loading || !!error} class:fit class:compact bind:this={viewport}
		tabindex={fit ? undefined : 0} role="region" aria-label="Game screen preview">
		<div class="canvas-frame" style:--aspect={scene.width / scene.height} style:inline-size={fit ? null : `${width}px`}>
			<canvas bind:this={canvas} bind:clientWidth={canvasWidth} use:navigation aria-label={scene.label || "Game screen"}>
				{scene.accessibleText || ""}
			</canvas>
			{#if showGuides}<UiPreviewGuides {scene} {guides} />{/if}
		</div>
	</div>
	{#if !compact}
		<details class="screen-text">
			<summary>Screen text</summary>
			<p>{scene.accessibleText || ""}</p>
		</details>
	{/if}
</div>

<style>
	.preview-surface { min-inline-size: 0; }
	.screen-viewport { --limit: 76vh; overflow: auto; max-block-size: var(--limit); background: #000; border: 1px solid var(--panel-border); }
	.canvas-frame { position: relative; margin-inline: auto; inline-size: min(100%, calc((var(--limit) - 2px) * var(--aspect))); }
	@media (max-width: 880px) {
		.screen-viewport:not(.compact) { --limit: 42dvh; }
	}
	canvas { display: block; inline-size: 100%; block-size: auto; }
	.screen-viewport:not(.fit) canvas { cursor: grab; user-select: none; }
	.screen-viewport:not(.fit) canvas:active { cursor: grabbing; }
	.unavailable { display: none; }
	.preview-error { padding: 1rem; border: 1px solid #ce7474; overflow-wrap: anywhere; }
	.screen-text { margin-block-start: 0.6rem; font-size: 0.85rem; color: var(--muted-ink); }
	.screen-text summary { cursor: pointer; }
	.screen-text summary:hover { color: var(--surface-ui-highlight); }
	.screen-text p { white-space: pre-line; }
</style>
