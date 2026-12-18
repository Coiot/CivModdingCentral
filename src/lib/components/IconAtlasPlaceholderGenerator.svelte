<script>
	import { numericInput } from "../utils/numericInput.js";
	import { MAX_IMAGE_PIXELS } from "../utils/ddsInput.js";

	let { grid = null, onGrid, linkedGrid = "conversion", fileName = $bindable("IconAtlas_Placeholder.png") } = $props();

	const CELL_SIZE = 256;
	const CIRCLE_SIZE = 174;
	const maxColumns = $derived(grid ? 64 : 10);
	const maxRows = $derived(grid ? 64 : 20);

	let columnsInput = $state("2");
	let rowsInput = $state("2");
	let previewCanvas;
	let status = $state("");

	const columns = $derived(clampInteger(grid?.cols ?? columnsInput, 1, maxColumns, 2));
	const rows = $derived(clampInteger(grid?.rows ?? rowsInput, 1, maxRows, 2));
	const atlasWidth = $derived(columns * CELL_SIZE);
	const atlasHeight = $derived(rows * CELL_SIZE);
	const cellCount = $derived(columns * rows);
	const tooLarge = $derived(atlasWidth * atlasHeight > MAX_IMAGE_PIXELS);

	function setGrid(axis, input) {
		if (!input.value) return;
		const limit = axis === "rows" ? maxRows : maxColumns;
		const value = clampInteger(input.value, 1, limit, 1);
		input.value = String(value);
		if (axis === "rows") rowsInput = value;
		else columnsInput = value;
		onGrid?.({ cols: columns, rows, [axis]: value });
	}

	function clampInteger(value, min, max, fallback) {
		const parsed = Number.parseInt(String(value || ""), 10);
		if (!Number.isFinite(parsed)) {
			return fallback;
		}
		return Math.max(min, Math.min(max, parsed));
	}

	function normalizedDownloadName() {
		const raw = String(fileName || "").trim() || "IconAtlas_Placeholder.png";
		return /\.png$/i.test(raw) ? raw : `${raw}.png`;
	}

	function drawAtlas(canvas, preview = false) {
		if (!canvas) {
			return;
		}
		// The live template can be small even for a large export grid.
		const scale = preview ? Math.min(1, 768 / Math.max(atlasWidth, atlasHeight)) : 1;
		canvas.width = Math.round(atlasWidth * scale);
		canvas.height = Math.round(atlasHeight * scale);
		const ctx = canvas.getContext("2d");
		if (!ctx) {
			return;
		}

		ctx.scale(scale, scale);
		ctx.fillStyle = "#ff0000";

		const radius = CIRCLE_SIZE / 2;
		for (let row = 0; row < rows; row += 1) {
			for (let column = 0; column < columns; column += 1) {
				const centerX = column * CELL_SIZE + CELL_SIZE / 2;
				const centerY = row * CELL_SIZE + CELL_SIZE / 2;
				ctx.beginPath();
				ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}

	function downloadAtlas() {
		if (tooLarge || typeof document === "undefined") {
			return;
		}
		const canvas = document.createElement("canvas");
		drawAtlas(canvas);
		canvas.toBlob((blob) => {
			if (!blob) {
				status = "Unable to create atlas PNG.";
				return;
			}
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = normalizedDownloadName();
			link.click();
			URL.revokeObjectURL(url);
			status = `Created ${atlasWidth}x${atlasHeight} atlas with ${cellCount} slot${cellCount === 1 ? "" : "s"}.`;
		}, "image/png");
	}

	$effect(() => {
		columns;
		rows;
		status = "";
		drawAtlas(previewCanvas, true);
	});
</script>

<section class="icon-atlas-generator" class:embedded={!!grid} aria-label="Icon art atlas placeholder generator">
	<div class="icon-atlas-generator-head">
		<div>
			{#if grid}
				<p>Each cell is 256 × 256 px. Changes here also update the {linkedGrid} grid.</p>
			{:else}
				<h3>Dynamic Icon Atlas Generator</h3>
				<p>Create a transparent PNG atlas grid to help you accurately place your icon set.</p>
			{/if}
		</div>
		<div class="icon-atlas-generator-meta">
			<span>{atlasWidth}x{atlasHeight}px</span>
			<span>{cellCount} slot{cellCount === 1 ? "" : "s"}</span>
		</div>
	</div>

	<div class="icon-atlas-generator-grid">
		<div class="icon-atlas-generator-controls">
			<label>
				Columns
				<input type="text" data-number inputmode="numeric" use:numericInput min="1" max={maxColumns} step="1" value={columns} oninput={e => setGrid("cols", e.currentTarget)} onblur={e => e.currentTarget.value = columns} />
			</label>
			<label>
				Rows
				<input type="text" data-number inputmode="numeric" use:numericInput min="1" max={maxRows} step="1" value={rows} oninput={e => setGrid("rows", e.currentTarget)} onblur={e => e.currentTarget.value = rows} />
			</label>
			<label class="icon-atlas-generator-file">
				Filename
				<input type="text" spellcheck="false" bind:value={fileName} />
			</label>
			<button type="button" class="icon-atlas-generator-button" disabled={tooLarge} onclick={downloadAtlas}>Download PNG Atlas</button>
		</div>

		<div class="icon-atlas-generator-preview" aria-label="Atlas preview">
			<canvas bind:this={previewCanvas}></canvas>
		</div>
	</div>

	{#if tooLarge}
		<p role="status" class="icon-atlas-generator-status">Reduce the grid to 512 cells or fewer to stay within the converter’s image limit.</p>
	{:else if status}
		<p role="status" class="icon-atlas-generator-status">{status}</p>
	{/if}
</section>

<style>
	.icon-atlas-generator {
		--icon-atlas-accent-border: var(--dds-accent-border, var(--wizard-accent-border, var(--surface-ui-border, var(--panel-border, rgba(255, 255, 255, 0.16)))));
		--icon-atlas-accent-highlight: var(--dds-accent-highlight, var(--wizard-accent-highlight, var(--surface-ui-highlight, #2c86b5)));
		--icon-atlas-accent-highlight-strong: var(--dds-accent-highlight-strong, var(--wizard-accent-highlight-strong, var(--surface-ui-highlight-strong, white)));
		--icon-atlas-accent-panel: var(--dds-accent-panel, var(--wizard-accent-panel, var(--surface-ui-panel, var(--panel-bg, #16191f))));

		display: grid;
		gap: 1rem;
		min-inline-size: 0;
		background: color-mix(in srgb, var(--icon-atlas-accent-panel) 22%, var(--panel-bg, #16191f) 78%);
		border: 1px solid color-mix(in srgb, var(--icon-atlas-accent-border) 72%, var(--icon-atlas-accent-highlight) 28%);
		border-radius: 0.9rem;
		box-shadow: 0 6px 10px color-mix(in srgb, black 55%, transparent);
		padding: 1rem;
	}

	.icon-atlas-generator-head,
	.icon-atlas-generator-grid,
	.icon-atlas-generator-controls {
		display: grid;
		gap: 0.85rem;
		min-inline-size: 0;
	}

	.icon-atlas-generator-head {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
	}

	.icon-atlas-generator h3,
	.icon-atlas-generator p {
		margin: 0;
	}

	.icon-atlas-generator h3 {
		font-size: 1.15rem;
	}

	.icon-atlas-generator p {
		color: var(--muted-ink, #aeb4bd);
		line-height: 1.45;
	}

	.icon-atlas-generator-meta {
		display: flex;
		flex-wrap: wrap;
		justify-content: end;
		gap: 0.45rem;
	}

	.icon-atlas-generator-meta span {
		color: color-mix(in srgb, var(--icon-atlas-accent-highlight-strong) 82%, white 18%);
		font-size: 0.78rem;
		font-weight: 700;
		background: color-mix(in srgb, var(--icon-atlas-accent-highlight) 14%, transparent);
		border: 1px solid color-mix(in srgb, var(--icon-atlas-accent-highlight) 32%, var(--panel-border, rgba(255, 255, 255, 0.16)));
		border-radius: 999px;
		padding: 0.35rem 0.6rem;
	}

	.icon-atlas-generator-grid {
		grid-template-columns: minmax(14rem, 22rem) minmax(0, 1fr);
		align-items: stretch;
	}

	.icon-atlas-generator-controls {
		align-content: start;
	}

	.icon-atlas-generator label {
		display: grid;
		gap: 0.35rem;
		color: var(--ink, #f4f6f8);
		font-size: 0.85rem;
		font-weight: 700;
	}

	.icon-atlas-generator input {
		inline-size: 100%;
		color: inherit;
		background: color-mix(in srgb, var(--input-bg, #101319) 90%, black 10%);
		border: 1px solid color-mix(in srgb, var(--panel-border, rgba(255, 255, 255, 0.16)) 82%, var(--icon-atlas-accent-highlight) 18%);
		border-radius: 0.55rem;
		padding: 0.62rem 0.7rem;
	}

	.icon-atlas-generator-button {
		inline-size: fit-content;
		color: white;
		font-weight: 800;
		background: color-mix(in srgb, var(--icon-atlas-accent-highlight) 40%, black 55%);
		border: 1px solid color-mix(in srgb, var(--icon-atlas-accent-highlight) 80%, white 10%);
		border-radius: 0.6rem;
		box-shadow: 0 4px 8px color-mix(in srgb, black 45%, transparent);
		cursor: pointer;
		padding: 0.72rem 0.95rem;
		margin-block-start: 0.5rem;
	}

	.icon-atlas-generator-button:hover,
	.icon-atlas-generator-button:focus-visible {
		background: color-mix(in srgb, var(--icon-atlas-accent-highlight) 88%, black 12%);
	}

	.icon-atlas-generator-preview {
		display: grid;
		place-items: center;
		min-block-size: 13rem;
		background:
			linear-gradient(45deg, color-mix(in srgb, white 8%, transparent) 25%, transparent 25%), linear-gradient(-45deg, color-mix(in srgb, white 8%, transparent) 25%, transparent 25%),
			linear-gradient(45deg, transparent 75%, color-mix(in srgb, white 8%, transparent) 75%), linear-gradient(-45deg, transparent 75%, color-mix(in srgb, white 8%, transparent) 75%),
			color-mix(in srgb, var(--panel-bg, #16191f) 70%, black 30%);
		background-position:
			0 0,
			0 8px,
			8px -8px,
			-8px 0;
		background-size: 16px 16px;
		border: 1px solid color-mix(in srgb, var(--panel-border, rgba(255, 255, 255, 0.16)) 80%, var(--icon-atlas-accent-highlight) 20%);
		border-radius: 0.75rem;
		overflow: hidden;
		padding: 0.75rem;
	}

	.icon-atlas-generator-preview canvas {
		inline-size: auto;
		max-inline-size: 100%;
		block-size: auto;
		max-block-size: 16rem;
		display: block;
		image-rendering: auto;
	}

	.icon-atlas-generator-status {
		font-size: 0.88rem;
	}

	.embedded {
		container-type: inline-size;
		box-shadow: none;
		font-size: .83rem;
		padding: .75rem;
		gap: .65rem;
	}

	.embedded .icon-atlas-generator-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
	.embedded .icon-atlas-generator-head { grid-template-columns: minmax(0, 1fr); gap: .4rem; }
	.embedded .icon-atlas-generator-meta { justify-content: start; }
	.embedded .icon-atlas-generator-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
	.embedded :is(.icon-atlas-generator-file, button) { grid-column: 1 / -1; }
	.embedded input { min-width: 0; padding: .45rem; }
	.embedded button { margin: 0; font-size: .85rem; padding: .6rem; }
	.embedded button:disabled { cursor: default; opacity: .6; }
	.embedded .icon-atlas-generator-preview { min-block-size: 8rem; }
	.embedded canvas { max-block-size: 11rem; }
	@container (max-width: 425px) {
		.embedded .icon-atlas-generator-grid { grid-template-columns: minmax(0, 1fr); }
	}

	@media (max-width: 720px) {
		.icon-atlas-generator-head,
		.icon-atlas-generator-grid {
			grid-template-columns: 1fr;
		}

		.icon-atlas-generator-meta {
			justify-content: start;
		}

		.icon-atlas-generator-button {
			inline-size: 100%;
		}
	}
</style>
