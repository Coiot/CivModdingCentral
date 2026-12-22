<script>
	import { numericInput, numericValue } from "../utils/numericInput.js";
  import { RESOLUTIONS } from "../ui-preview/project.js";

  let {
    resolution, onResolution, view = $bindable(), settings = $bindable(),
    zoom, fitZoom, onZoom, guides = $bindable(), fullscreen, toggleFullscreen,
  } = $props();
  const stops = [50, 100, 150, 200];
  const views = { preview: "Preview", compare: "Resolutions", overview: "All screens" };
  const guideNames = { bounds: "Bounding boxes", text: "Text boundaries", safe: "Safe area", alignment: "Center lines" };
  let showGuides = $state(false);
  let customSize = $state(false);
  let customZoom = $state(false);
  const editingSize = $derived(customSize || !RESOLUTIONS.includes(resolution));
  const editingZoom = $derived(customZoom || (zoom && !stops.includes(zoom)));
  const [width, height] = $derived(resolution.split("x").map(Number));
  function resize(event, horizontal) {
    const input = event.currentTarget;
    const value = Math.max(+input.min, Math.min(+input.max, Math.round(numericValue(input) || 0)));
    input.value = value;
    onResolution(horizontal ? value + "x" + height : width + "x" + value);
  }
</script>

<div class="screen-toolbar">
  <button type="button" aria-expanded={settings} aria-controls="screen-settings" onclick={() => settings = !settings}>
    <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="3" width="16" height="14" rx="2"/><path d="M8 3v14M5 7h.2M5 10h.2M5 13h.2" /></svg>
    Settings
  </button>
  <div class="segments" role="group" aria-label="Preview layout">
    {#each Object.entries(views) as [key, label]}
      <button type="button" aria-pressed={view === key} onclick={() => view = key}>{label}</button>
    {/each}
  </div>
  {#if view !== "compare"}
    <select aria-label="Resolution" title="Resolution" value={editingSize ? "custom" : resolution}
      onchange={e => {
        const choice = e.currentTarget.value;
        customSize = choice === "custom";
        if (!customSize) onResolution(choice);
      }}>
      {#each RESOLUTIONS as size}<option value={size}>{size.replace("x", " × ")}</option>{/each}
      <option value="custom">Custom</option>
    </select>
    {#if editingSize}
      <div class="custom">
        <input aria-label="Custom width" type="text" data-number inputmode="numeric" use:numericInput min="640" max="5120" value={width} onchange={e => resize(e, true)} />
        ×
        <input aria-label="Custom height" type="text" data-number inputmode="numeric" use:numericInput min="360" max="2880" value={height} onchange={e => resize(e, false)} />
      </div>
    {/if}
  {/if}
  {#if view === "preview"}
    <div class="segments" role="group" aria-label="Zoom controls">
      <button type="button" title="Zoom out" aria-label="Zoom out" onclick={() => onZoom(Math.max(10, (zoom || fitZoom) - 10))}>−</button>
      <select aria-label="Zoom" value={editingZoom ? "custom" : String(zoom)}
        onchange={e => {
          const value = e.currentTarget.value;
          customZoom = value === "custom";
          onZoom(customZoom ? zoom || fitZoom : Number(value));
        }}>
        <option value="0">Fit{!zoom && fitZoom ? " (" + fitZoom + "%)" : ""}</option>
        {#each stops as percent}<option value={String(percent)}>{percent}%{percent === 100 ? " (actual size)" : ""}</option>{/each}
        <option value="custom">Custom</option>
      </select>
      {#if editingZoom}
        <input aria-label="Custom zoom percent" type="text" data-number inputmode="numeric" use:numericInput min="10" max="400" value={zoom}
          onchange={e => { customZoom = true; onZoom(numericValue(e.currentTarget) || 100); }} />
      {/if}
      <button type="button" title="Zoom in" aria-label="Zoom in" onclick={() => onZoom((zoom || fitZoom) + 10)}>+</button>
    </div>
    <button type="button" aria-expanded={showGuides} class:enabled={Object.values(guides).some(Boolean)} onclick={() => showGuides = !showGuides}>Guides</button>
  {/if}
  <button type="button" class="full" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"} title={fullscreen ? "Exit fullscreen" : "Fullscreen"} onclick={toggleFullscreen}>
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d={fullscreen ? "M1 6h5V1M19 6h-5V1M1 14h5v5M19 14h-5v5" : "M3 8V3h5M12 3h5v5M3 12v5h5M12 17h5v-5"} /></svg>
  </button>
  {#if showGuides && view === "preview"}
    <div class="guides">
      {#each Object.entries(guideNames) as [key, label]}
        <label><input type="checkbox" bind:checked={guides[key]} /> {label}</label>
      {/each}
    </div>
  {/if}
</div>

<style>
  .screen-toolbar, .guides, .custom { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
  .screen-toolbar { padding-block: .2rem; }
  .segments { display: flex; min-width: 0; }
  .segments > :not(:first-child) { border-start-start-radius: 0; border-end-start-radius: 0; margin-left: -1px; }
  .segments > :not(:last-child) { border-start-end-radius: 0; border-end-end-radius: 0; }
  .screen-toolbar [aria-pressed=true], .screen-toolbar .enabled { color: var(--accent); background-color: var(--button-hover-bg); border-color: var(--accent); position: relative; z-index: 1; }
  .screen-toolbar button, .screen-toolbar select, .screen-toolbar input[data-number] { display: inline-flex; align-items: center; gap: .4rem; height: 2.2rem; font-size: .84rem; font-weight: 700; }
  .screen-toolbar input[data-number] { width: 4.6rem; }
  .screen-toolbar select { max-width: 9rem; }
  .full { margin-inline-start: auto; }
  svg { width: 1.05rem; height: 1.05rem; stroke: currentColor; stroke-width: 1.7; fill: none; stroke-linecap: round; }
  .guides { width: 100%; gap: .4rem 1.2rem; padding-block-start: .3rem; }
  label { cursor: pointer; }
  @media (max-width: 680px) {
    .screen-toolbar { gap: .35rem; }
    .screen-toolbar button, .screen-toolbar select { font-size: .76rem; padding-inline-start: .46rem; }
    .screen-toolbar button { padding-inline-end: .46rem; }
    .screen-toolbar .segments:first-of-type { order: -2; }
    .full { order: -1; }
  }
</style>
