<script>
 import { onDestroy, onMount } from "svelte";
 import UiGamePreview from "./UiGamePreview.svelte";
 import { DEFAULT_DATA, SCREEN_DEFINITIONS, buildScreen } from "../ui-preview/index.js";
 import { resolveFandomImageUrl } from "../utils/fandomImages.js";
 import { clearGalleryImport, loadGalleryFlag } from "../utils/galleryTools.js";
 let data = $state({ ...DEFAULT_DATA });
 let pageUrl = $state(typeof window === "undefined" ? null : new URL(window.location.href));
 const galleryId = $derived(pageUrl?.searchParams.get("gallery"));
 let galleryLoading = $state(false);
 let galleryError = $state("");
 const requestedScreen = $derived(pageUrl?.searchParams.get("screen"));
 const screenId = $derived(SCREEN_DEFINITIONS.find(s => s.id === requestedScreen)?.id ?? SCREEN_DEFINITIONS[0].id);
 let resolution = $state("1920x1080");
 let mode = $state("fit");
 let states = $state(Object.fromEntries(SCREEN_DEFINITIONS.map(s => [s.id, { ...s.defaultState }])));
 let uploads = $state({});
 let uploadErrors = $state({});
 let resetVersion = $state(0);
 let renderAssets = $state(null);
 const selected = $derived(SCREEN_DEFINITIONS.find(s => s.id === screenId));
 const dimensions = $derived(resolution.split("x").map(Number));
 const previewData = $derived.by(() => {
   const result = { ...data };
   for (const [key, value] of Object.entries(result)) {
     if (key.endsWith("Url")) result[key] = uploads[key] || (value ? resolveFandomImageUrl(value) : "");
   }
   return result;
 });
 const scene = $derived(buildScreen({ screen: screenId, width: dimensions[0], height: dimensions[1], data: previewData, state: states[screenId] }, renderAssets || {}));
 const textFields = $derived(selected.fields.filter(f => f.type !== "image"));
 const cityBanner = $derived(screenId === "city-banner");
 const primaryStates = $derived(cityBanner ? selected.states.filter(s => s.key === "ownership") : selected.states);
 const primaryFields = $derived(cityBanner ? textFields.filter(f => f.type !== "number") : textFields);
 const imageFields = $derived(selected.fields.filter(f => f.type === "image"));
 function releaseUploads() {
   for (const url of Object.values(uploads)) URL.revokeObjectURL(url);
   uploads = {};
 }
 function reset() {
   if (galleryId) {
     clearGalleryImport();
     pageUrl = new URL(window.location.href);
   }
   releaseUploads(); data = { ...DEFAULT_DATA };
   states = Object.fromEntries(SCREEN_DEFINITIONS.map(s => [s.id, { ...s.defaultState }]));
   uploadErrors = {}; resetVersion += 1;
 }
 function upload(key, event) {
   const file = event.currentTarget.files?.[0];
   if (!file) return;
   if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
     uploadErrors[key] = "Choose a PNG, JPEG, or WebP image."; return;
   }
   if (uploads[key]) URL.revokeObjectURL(uploads[key]);
   uploads[key] = URL.createObjectURL(file); uploadErrors[key] = "";
 }
 function clearUpload(key) {
   if (uploads[key]) URL.revokeObjectURL(uploads[key]);
   delete uploads[key]; uploadErrors[key] = ""; resetVersion += 1;
 }
 function screenHref(id) {
   const params = new URLSearchParams(pageUrl?.search);
   params.set("screen", id);
   return (pageUrl?.pathname ?? "/ui-screen-viewer") + "?" + params + (pageUrl?.hash ?? "");
 }
 onMount(() => {
   const syncLocation = () => { pageUrl = new URL(window.location.href); };
   window.addEventListener("popstate", syncLocation);
   return () => window.removeEventListener("popstate", syncLocation);
 });
 $effect(() => {
   galleryError = "";
   galleryLoading = Boolean(galleryId);
   if (!galleryId) return;
   const controller = new AbortController();
   loadGalleryFlag(galleryId, controller.signal).then(sample => {
     if (controller.signal.aborted) return;
     sample.unitFlagUrl = new URL(sample.unitFlagUrl, window.location.origin).href;
     if (sample.unitArtUrl) sample.unitArtUrl = new URL(sample.unitArtUrl, window.location.origin).href;
     Object.assign(data, sample);
   }).catch(error => {
     if (!controller.signal.aborted) galleryError = error.message;
   }).finally(() => {
     if (!controller.signal.aborted) galleryLoading = false;
   });
   return () => controller.abort();
 });
 function tabKey(event, index) {
   const length = SCREEN_DEFINITIONS.length;
   let next;
   if (event.key === "ArrowRight") next = (index + 1) % length;
   else if (event.key === "ArrowLeft") next = (index + length - 1) % length;
   else if (event.key === "Home") next = 0;
   else if (event.key === "End") next = length - 1;
   else if (event.key === " ") next = index;
   else return;
   event.preventDefault();
   const tab = document.getElementById("screen-tab-" + SCREEN_DEFINITIONS[next].id);
   tab.focus();
   tab.click();
 }
 onDestroy(releaseUploads);
</script>

{#snippet stateControl(state)}
 <label>{state.label}<select aria-label={state.label} bind:value={states[screenId][state.key]}>{#each state.options as option}<option value={option.value}>{option.label}</option>{/each}</select></label>
{/snippet}

{#snippet contentControl(field)}
 <label>{field.label}
   {#if field.type === "textarea"}<textarea rows="4" bind:value={data[field.key]}></textarea>
   {:else if field.type === "number"}<input type="number" min={field.min} max={field.max} step={field.max === 1 ? 0.05 : 1} bind:value={data[field.key]} />
   {:else if field.type === "color"}<input type="color" bind:value={data[field.key]} />
   {:else}<input type="text" bind:value={data[field.key]} />{/if}
 </label>
{/snippet}

<section class="ui-helper-page stack">
 <header class="hero"><h1>UI Screen Helper</h1><p>Preview how your mod's artwork, text, and colors look in the game.</p></header>
 <div class="screen-tabs" role="tablist" aria-label="Game screens">
   {#each SCREEN_DEFINITIONS as screen, index}
     <a href={screenHref(screen.id)} role="tab" id={"screen-tab-" + screen.id} aria-selected={screenId === screen.id} aria-controls="game-screen-panel" tabindex={screenId === screen.id ? 0 : -1} onkeydown={event => tabKey(event, index)}>{screen.label}</a>
   {/each}
 </div>
 <div class="screen-toolbar">
   <label>Resolution<select aria-label="Resolution" bind:value={resolution}><option>1366x768</option><option>1920x1080</option><option>2560x1440</option></select></label>
   <fieldset class="scale-options"><legend>Preview size</legend>
     <label><input type="radio" bind:group={mode} value="fit" /> Fit</label>
     <label><input type="radio" bind:group={mode} value="actual" /> Actual size</label>
   </fieldset>
   <button type="button" class="reset-button" onclick={reset}>Reset sample</button>
 </div>
 {#if galleryLoading}<p role="status">Loading gallery flag…</p>{/if}
 {#if galleryError}<p class="upload-error" role="alert">{galleryError}</p>{/if}
 <div id="game-screen-panel" role="tabpanel" tabindex="0" aria-labelledby={"screen-tab-" + screenId} class="screen-workspace" inert={galleryLoading}>
   <aside class="screen-controls" aria-label={selected.label + " settings"}>
     <h2>{selected.label}</h2>
     {#if primaryStates.length}
       <fieldset><legend>Screen state</legend>
         {#each primaryStates as state}{@render stateControl(state)}{/each}
       </fieldset>
     {/if}
     <fieldset><legend>Content</legend>
       {#each primaryFields as field (field.key)}{@render contentControl(field)}{/each}
     </fieldset>
     {#if cityBanner}
       <div class="optional-settings">
         <details><summary>Banner appearance</summary>
           <div>{#each selected.states.filter(s => s.key !== "ownership") as state}{@render stateControl(state)}{/each}</div>
         </details>
         <details><summary>City stats and progress</summary>
           <div>{#each textFields.filter(f => f.type === "number") as field (field.key)}{@render contentControl(field)}{/each}</div>
         </details>
       </div>
     {/if}
     {#if imageFields.length}
       <fieldset><legend>Artwork</legend>
         {#each imageFields as field (field.key)}
           <div class="image-field">
             <label>{field.label}<input type="url" placeholder="Image URL" bind:value={data[field.key]} /></label>
             {#key resetVersion}<input aria-label={"Upload " + field.label} type="file" accept="image/png,image/jpeg,image/webp" onchange={event => upload(field.key, event)} />{/key}
             {#if uploads[field.key]}<button type="button" onclick={() => clearUpload(field.key)}>Clear uploaded image</button>{/if}
             {#if uploadErrors[field.key]}<p class="upload-error" role="alert">{uploadErrors[field.key]}</p>{/if}
           </div>
         {/each}
       </fieldset>
     {/if}
   </aside>
   <div class="game-preview"><UiGamePreview {scene} {mode} onAssets={value => renderAssets = value} /></div>
 </div>
</section>

<style>
 .ui-helper-page {
   --accent: var(--surface-ui-highlight);
   --panel-border: var(--surface-ui-border);
   --button-hover-bg: color-mix(in srgb, var(--accent) 16%, var(--control-bg));
   --button-hover-border: var(--accent);
   --scrollbar-thumb: color-mix(in oklch, var(--accent) 65%, var(--surface-ui-panel));
   --scrollbar-thumb-hover: var(--accent);
   accent-color: var(--accent);
   min-inline-size: 0;
 }
 .hero {
   --page-hero-border: var(--surface-ui-border);
   --page-hero-bg: linear-gradient(135deg, var(--surface-ui-panel), color-mix(in srgb, var(--surface-ui-panel) 90%, var(--accent)));
 }
 .screen-tabs { display: flex; gap: 0.4rem; flex-wrap: wrap; border-bottom: 1px solid var(--panel-border); padding-block-end: 0.75rem; }
 button, select, input, textarea, .screen-tabs a { font: inherit; color: var(--ink); }
 button, select, .screen-tabs a { background-color: var(--control-bg); border: 1px solid var(--panel-border); border-radius: 6px; padding: 0.5rem 0.7rem; }
 .screen-tabs a { text-decoration: none; }
 select { padding-inline-end: 2rem; }
 button { cursor: pointer; }
 .screen-tabs a:hover, .screen-tabs a[aria-selected="true"] { border-color: var(--accent); background: var(--button-hover-bg); }
 .screen-tabs a[aria-selected="true"] { color: var(--surface-ui-highlight-strong); box-shadow: inset 0 -2px var(--accent); }
 .ui-helper-page :global(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 3px; }
 .screen-toolbar { display: flex; align-items: end; flex-wrap: wrap; gap: 1rem; }
 .screen-toolbar > label { font-size: 0.8rem; }
 .scale-options { display: flex; gap: 0.8rem; border: 0; padding: 0; margin: 0; }
 .scale-options legend { font-size: 0.8rem; margin-bottom: 0.45rem; }
 .scale-options label { display: flex; align-items: center; }
 .reset-button { margin-inline-start: auto; }
 .screen-workspace { display: grid; grid-template-columns: minmax(230px, 300px) minmax(0, 1fr); gap: 1rem; align-items: start; }
 .screen-controls { max-block-size: 80vh; overflow-y: auto; padding: 1rem; border: 1px solid var(--panel-border); border-radius: 8px; background: var(--surface-ui-panel); }
 h2 { font-size: 1.05rem; margin: 0 0 1rem; }
 fieldset { min-inline-size: 0; border: 0; border-top: 1px solid var(--panel-border); padding: 0.7rem 0 0; margin: 0 0 1rem; display: grid; gap: 0.65rem; }
 legend { color: var(--surface-ui-highlight-strong); font-weight: 700; font-size: 0.9rem; padding-inline-end: 0.5rem; }
 .optional-settings { margin-block-end: 1rem; }
 .optional-settings details { border-top: 1px solid var(--panel-border); }
 .optional-settings summary { cursor: pointer; padding-block: 0.55rem; font-weight: 700; font-size: 0.85rem; }
 .optional-settings summary:hover, .scale-options label:hover { color: var(--accent); }
 .optional-settings details > div { display: grid; gap: 0.65rem; padding-block: 0.25rem 0.75rem; }
 label { display: grid; gap: 0.3rem; font-size: 0.85rem; }
 input:not([type="radio"]), textarea, select { min-inline-size: 0; inline-size: 100%; }
 input:not([type="radio"]), textarea { background: var(--control-bg); border: 1px solid var(--panel-border); border-radius: 5px; padding: 0.45rem; }
 input:not([type="radio"]):hover, textarea:hover, select:hover { border-color: var(--accent); }
 input[type="color"] { block-size: 2.5rem; padding: 0.2rem; }
 input[type="file"] { font-size: 0.75rem; }
 input[type="file"]::file-selector-button {
   font: inherit;
   color: var(--surface-ui-highlight-strong);
   background: var(--surface-ui-panel);
   border: 1px solid var(--panel-border);
   border-radius: 4px;
   padding: 0.2rem 0.45rem;
 }
 input[type="file"]:hover::file-selector-button { border-color: var(--accent); background: var(--button-hover-bg); }
 textarea { resize: vertical; }
 .image-field { display: grid; gap: 0.4rem; padding-block: 0.3rem; }
 .image-field button { font-size: 0.8rem; }
 .game-preview { min-inline-size: 0; position: sticky; top: 1rem; }
 .upload-error { font-size: 0.8rem; color: #f2a6a6; margin: 0; }
 @media (max-width: 850px) { .screen-workspace { grid-template-columns: 1fr; } .game-preview { grid-row: 1; position: static; } .screen-controls { max-block-size: none; } }
</style>
