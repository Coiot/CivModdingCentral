<script>
	import { numericInput, numericValue } from "../utils/numericInput.js";
	import { tick, untrack } from "svelte";
	import IconAtlasPlaceholderGenerator from "./IconAtlasPlaceholderGenerator.svelte";
	import { inspectDdsArtwork, gridFitsArtwork } from "../utils/ddsArtwork.js";

	let {
		src = "", width = 0, height = 0, grid = null, sizes = [], showTemplate = false,
		onAnalysis = () => {}, onGrid,
	} = $props();

	let viewport = $state(), frame = $state();
	let viewportWidth = $state(0), viewportHeight = $state(0);
	let zoom = $state(0), channel = $state(false), showGrid = $state(true);
	let background = $state("checker"), color = $state("#345079");
	let loaded = $state.raw(null);
	let failed = $state("");
	let selected = $state(0), inspecting = $state(false), templateOpen = $state(false);

	const image = $derived(loaded && loaded.src === src ? loaded.image : null);
	const cols = $derived(grid?.cols || 0);
	const rows = $derived(grid?.rows || 0);
	const cellSize = $derived(grid?.cellSize || 0);
	const atlas = $derived(gridFitsArtwork(width, height, { cols, rows, cellSize }));
	const fit = $derived(Math.min(8, viewportWidth / width, viewportHeight / height) || 1);
	const scale = $derived(zoom || fit);
	const analysis = $derived.by(() => {
		if (!image) return null;
		try {
			return inspectDdsArtwork(image, atlas ? { cols, rows, cellSize } : null);
		} catch {
			return null;
		}
	});

	$effect(() => {
		const result = analysis;
		untrack(() => onAnalysis(result));
	});
	$effect(() => {
		if (!src) loaded = null;
		zoom = 0;
		channel = false;
	});
	$effect(() => {
		src; cols; rows; cellSize;
		selected = 0;
		inspecting = false;
	});

	async function resize(next, x, y) {
		const bounds = frame.getBoundingClientRect();
		const area = viewport.getBoundingClientRect();
		x ??= area.left + area.width / 2;
		y ??= area.top + area.height / 2;
		const u = (x - bounds.left) / bounds.width;
		const v = (y - bounds.top) / bounds.height;
		zoom = next ? Math.min(8, Math.max(Math.min(fit, .1), next)) : 0;
		await tick();
		if (!viewport || !frame) return;
		const updated = frame.getBoundingClientRect();
		viewport.scrollBy(updated.left + u * updated.width - x, updated.top + v * updated.height - y);
	}

	// Let touch scrolling pan natively. Capture the mouse only after the
	// drag threshold so clicking a cell still opens its inspector.
	function navigation(node) {
		let start;
		const controller = new AbortController();
		const { signal } = controller;
		node.addEventListener("wheel", event => {
			if (!event.ctrlKey && !event.metaKey) return;
			event.preventDefault();
			resize(scale * Math.exp(-event.deltaY * .003), event.clientX, event.clientY);
		}, { signal, passive: false });
		node.addEventListener("pointerdown", event => {
			if (event.button !== 0 || event.pointerType === "touch" || scale <= fit) return;
			start = { x: event.clientX, y: event.clientY, left: node.scrollLeft, top: node.scrollTop };
		}, { signal });
		node.addEventListener("pointermove", event => {
			if (!start || !(event.buttons & 1)) return;
			const dx = start.x - event.clientX, dy = start.y - event.clientY;
			if (Math.hypot(dx, dy) < 4) return;
			node.setPointerCapture(event.pointerId);
			node.scrollTo(start.left + dx, start.top + dy);
		}, { signal });
		for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
			node.addEventListener(type, () => start = null, { signal });
		}
		return { destroy: () => controller.abort() };
	}

	function selectCell(index, focusCell = false) {
		selected = Math.min(cols * rows - 1, Math.max(0, Math.round(index || 0)));
		inspecting = true;
		const cell = frame.querySelector("[data-index='" + selected + "']");
		if (focusCell) cell?.focus({ preventScroll: true });
		if (cell && scale > fit) {
			viewport.scrollTo(cell.offsetLeft - (viewport.clientWidth - cell.offsetWidth) / 2,
				cell.offsetTop - (viewport.clientHeight - cell.offsetHeight) / 2);
		}
	}

	function navigateCells(event, index) {
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[event.key];
		if (!step) return;
		event.preventDefault();
		selectCell(index + step, true);
	}

	function sample(canvas, params) {
		function draw({ image, selected, cols, cellSize, size }) {
			const context = canvas.getContext("2d");
			context.clearRect(0, 0, size, size);
			context.imageSmoothingQuality = "high";
			context.drawImage(image, selected % cols * cellSize, Math.floor(selected / cols) * cellSize, cellSize, cellSize, 0, 0, size, size);
		}
		draw(params);
		return { update: draw };
	}
</script>

{#if src && width && height}
	<section class="artwork" aria-label="PNG preview" class:alpha={channel}
		style:--preview-bg={background === "custom" ? color : background === "light" ? "#fafafa" : "#131416"}
		class:checker={background === "checker"}>
		<div class="controls">
			<div class="zoom" role="group" aria-label="Preview zoom">
				<button type="button" aria-label="Zoom out" disabled={scale <= Math.min(fit, .1)} onclick={() => resize(scale / 1.5)}>−</button>
				<span>{Math.round(scale * 100)}%</span>
				<button type="button" aria-label="Zoom in" disabled={scale >= 8} onclick={() => resize(scale * 1.5)}>+</button>
				<button type="button" aria-pressed={!zoom} onclick={() => resize(0)}>Fit</button>
				<button type="button" title="Actual size" aria-pressed={zoom === 1} onclick={() => resize(1)}>1:1</button>
			</div>
			<div class="layers">
				<select aria-label="Preview background" bind:value={background} disabled={channel}>
					<option value="checker">Checkerboard</option>
					<option value="light">Light</option>
					<option value="dark">Dark</option>
					<option value="custom">Custom</option>
				</select>
				{#if background === "custom"}<input type="color" aria-label="Custom background" bind:value={color} disabled={channel} />{/if}
				<button type="button" aria-pressed={channel} onclick={() => channel = !channel} title="View alpha channel">Alpha</button>
				{#if atlas}
					<button type="button" aria-pressed={showGrid} onclick={() => showGrid = !showGrid}>Grid</button>
				{/if}
			</div>
		</div>
		<!-- The scroll area is keyboard focusable when the image can be panned. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="viewport backing" class:pannable={scale > fit} use:navigation bind:this={viewport}
			bind:clientWidth={viewportWidth} bind:clientHeight={viewportHeight}
			tabindex={scale > fit ? 0 : undefined} role="region" aria-label="Artwork">
			<div class="frame" bind:this={frame} style:width={width * scale + "px"} style:height={height * scale + "px"}>
				{#key src}
					<img {src} alt="Selected PNG preview" draggable="false"
						onload={e => { loaded = { src, image: e.currentTarget }; failed = ""; }}
						onerror={() => { loaded = null; failed = src; }} />
				{/key}
				{#if atlas && showGrid && image}
					<div class="overlay" style:--columns={cols} style:--rows={rows}>
						{#each Array(cols * rows) as _, index}
							<button class="cell" type="button" data-index={index} tabindex={selected === index ? 0 : -1}
								aria-label={"Inspect PortraitIndex " + index} aria-pressed={inspecting && selected === index}
								onclick={() => selectCell(index)} onkeydown={e => navigateCells(e, index)}>
								{#if scale * cellSize >= 26 + 6 * (String(index).length - 1)}<span>{index}</span>{/if}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>
		{#if failed === src}
			<small role="alert">The PNG could not be decoded. Try another file.</small>
		{:else if image && !analysis}
			<small role="status">Transparency checks are unavailable for this image.</small>
		{:else if channel}
			<small>White is opaque. Black is transparent.</small>
		{/if}
		{#if image && atlas}
			<details class="inspector" bind:open={inspecting}>
				<summary>Inspect icon <span>PortraitIndex {selected}</span></summary>
				{#if inspecting}
					<div class="controls">
						<label>PortraitIndex
							<input type="text" data-number inputmode="numeric" use:numericInput min="0" max={cols * rows - 1} value={selected}
								onchange={e => { selectCell(numericValue(e.currentTarget)); e.currentTarget.value = selected; }} />
						</label>
						<small>Row {Math.floor(selected / cols) + 1} · Column {selected % cols + 1}
							{#if analysis?.empty.includes(selected)} · Empty
							{:else if analysis?.crossings.includes(selected)} · Check edges{/if}
						</small>
					</div>
					<div class="samples">
						{#each sizes.length ? sizes : [cellSize] as size (size)}
							<figure>
								<div class="backing">
									<canvas use:sample={{image, selected, cols, cellSize, size}} width={size} height={size} aria-label={size + " px icon"}></canvas>
								</div>
								<figcaption>{size} px</figcaption>
							</figure>
						{/each}
					</div>
					<small>Size previews use the source PNG before DDS compression.</small>
				{/if}
			</details>
		{/if}
	</section>
{/if}

{#if showTemplate}
	<details class="template" bind:open={templateOpen}>
		<summary>Create atlas template</summary>
		{#if templateOpen}<IconAtlasPlaceholderGenerator {grid} {onGrid} />{/if}
	</details>
{/if}

<style>
	.artwork { --highlight: var(--surface-ui-highlight); display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; min-width: 0; }
	.controls, .layers, .zoom, .controls label { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
	.controls { justify-content: space-between; gap: .5rem; }
	.controls :is(button, select, input) {
		height: 2.1rem; font: inherit; font-size: .8rem; font-weight: 750; background-color: var(--control-bg); color: var(--ink);
		padding: .28rem .55rem; border: 1px solid var(--panel-border); border-radius: .5rem; width: auto; cursor: pointer;
	}
	.controls select { padding-inline-end: 2rem; }
	.controls :disabled { opacity: .55; cursor: default; }
	.controls label { font-size: .84rem; }
	.controls input[data-number] { width: 5rem; cursor: text; }
	.controls input[type=color] { width: 2.1rem; padding: .15rem; }
	.controls [aria-pressed=true] { color: var(--highlight); border-color: var(--highlight); background-color: var(--button-hover-bg); }
	.zoom span { min-width: 4.5ch; text-align: center; font-size: .8rem; font-variant-numeric: tabular-nums; }
	.zoom button:is(:first-child, :nth-child(3)) { width: 2.1rem; font-size: 1rem; line-height: 1; }
	.backing { background: var(--preview-bg); }
	.checker .backing { background: repeating-conic-gradient(#26252a 0 25%, #333238 0 50%) 0 0 / 20px 20px; }
	.alpha .backing { background: #000; }
	.alpha :is(img, canvas) { filter: brightness(0) invert(1); }
	.viewport {
		height: clamp(280px, 40vh, 420px); display: flex; overflow: auto; min-width: 0;
		border: 1px solid var(--panel-border); border-radius: .65rem; user-select: none;
	}
	.frame { position: relative; flex: none; margin: auto; }
	.frame img { display: block; width: 100%; height: 100%; max-width: none; }
	.overlay {
		display: grid; position: absolute; inset: 0;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
	}
	button.cell {
		background: transparent; padding: 0; border: 0; border-radius: 0;
		min-height: 0; min-width: 0; width: 100%; height: 100%; display: grid; place-items: start;
		box-shadow: inset 0 0 0 1px #ffffff85, inset 0 0 0 2px #0006; cursor: pointer;
	}
	button.cell:is([aria-pressed=true], :hover, :focus-visible) {
		transform: none; box-shadow: inset 0 0 0 2px var(--highlight), inset 0 0 0 3px #222;
		background-color: color-mix(in srgb, var(--highlight) 7%, transparent) !important;
	}
	.cell[aria-pressed=true] span { color: #221b22; background: var(--highlight); }
	.cell span {
		font-size: .7rem; font-weight: 800; border-radius: .2rem; line-height: 1.3;
		color: white; background: #121116d9; padding: .1rem .22rem; margin: .2rem;
	}
	.pannable, .pannable button { cursor: grab; }
	.pannable:active, .pannable:active button { cursor: grabbing; }
	details { min-width: 0; }
	summary { cursor: pointer; font-size: .86rem; font-weight: 800; }
	summary:hover { color: var(--surface-ui-highlight); }
	details[open] summary { margin-bottom: .65rem; }
	details[open] > summary::before { content: "−"; }
	small, summary span, figcaption { font-size: .78rem; font-weight: 500; color: var(--muted-ink); }
	summary span { margin-left: .5rem; }
	.samples { display: flex; overflow-x: auto; gap: .85rem; align-items: flex-end; padding: .75rem 0; }
	figure { margin: 0; display: grid; justify-items: center; flex: none; }
	canvas { display: block; max-width: none; }
	figcaption { margin-top: .3rem; white-space: nowrap; }
</style>
