<script>
  import { onMount, tick } from "svelte";
  import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
  import UndoRedoIcon from "./UndoRedoIcon.svelte";
  import { uiScreenHelperLinks } from "../data/artToolLinks.js";
  import UiGamePreview from "./UiGamePreview.svelte";
  import UiPreviewValidation from "./UiPreviewValidation.svelte";
  import UiPreviewToolbar from "./UiPreviewToolbar.svelte";
  import UiPreviewGrid from "./UiPreviewGrid.svelte";
  import UiScreenSettings from "./UiScreenSettings.svelte";
  import UiSavedPresets from "./UiSavedPresets.svelte";
  import { FIELDS, SCREEN_DEFINITIONS, screenState, buildScreen } from "../ui-preview/index.js";
  import { newProject, screenData, screenDefaults, resolveArtwork, editScreen, resetScreen, history, change, step } from "../ui-preview/project.js";
  import { openDrafts } from "../ui-preview/drafts.js";
  import { loadCivilizationPresets } from "../ui-preview/civilizationPresets.js";
  import { readScreenImport, screenImportPatch } from "../utils/ddsHandoff.js";
  import { clearGalleryImport, loadGalleryFlag } from "../utils/galleryTools.js";

  let pageUrl = $state(typeof window === "undefined" ? null : new URL(window.location.href));
  const galleryId = $derived(pageUrl?.searchParams.get("gallery"));
  const selected = $derived(SCREEN_DEFINITIONS.find(s => s.id === pageUrl?.searchParams.get("screen")) || SCREEN_DEFINITIONS[0]);
  const screenId = $derived(selected.id);
  const fields = $derived.by(() => {
    const result = selected.fields.map(field => {
      if (field.key === "buildingArtUrl") return { ...field, label: screenId === "city-banner" ? "Production portrait" : "Second unique portrait" };
      if (field.key === "buildingName") return { ...field, label: "Building / second unique" };
      return field;
    });
    if (screenId === "city-banner") result.push({ ...FIELDS.unitFlagUrl, label: "Garrison flag" });
    return result;
  });

  let stack = $state.raw(history());
  const project = $derived(stack.current);
  const state = $derived(screenState(selected, project.states[screenId]));
  const data = $derived(screenData(project, screenId));
  const defaults = $derived(screenDefaults(project, screenId));
  const previewData = $derived(resolveArtwork(data));
  const [width, height] = $derived(project.resolution.split("x").map(Number));
  let assets = $state.raw(null);
  const scene = $derived(buildScreen({ screen: screenId, width, height, data: previewData, state }, assets || {}));

  let database = $state.raw(null);
  let ready = $state(false);
  let saved = $state("Loading draft…");
  let civilizations = $state.raw([]);
  let presetError = $state("");
  let galleryLoading = $state(false);
  let galleryError = $state("");
  let ddsPreview = $state.raw(null);
  let ddsError = $state("");
  let settings = $state(true);
  let view = $state("preview");
  let fullscreen = $state(false);
  let zoom = $state(0);
  let fitZoom = $state(100);
  let guides = $state({ bounds: false, text: false, safe: false, alignment: false });
  let sidebarWidth = $state(334);
  let workspace, panel, tabs, sidebar, saveTimer;
  let resizeStart;
  let revision = 0;

  function flush() {
    if (!saveTimer || !database) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    const version = revision;
    database.save(project).then(() => {
      if (version === revision) saved = "Draft saved locally";
    }).catch(() => {
      if (version === revision) saved = "Draft not saved. Check browser storage.";
    });
  }
  function record(next) {
    if (next === stack) return;
    stack = next;
    if (!database || ddsPreview) return;
    saved = "Saving…";
    revision++;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 180);
  }
  function commit(next, key = "") {
    record(change(stack, next, key && screenId + ":" + key));
  }
  function clearImport() {
    if (!galleryId) return;
    clearGalleryImport();
    pageUrl = new URL(window.location.href);
  }
  function load(next) {
    clearImport();
    commit(next);
  }
  function restore(redo = false) {
    const next = step(stack, redo);
    if (next !== stack) clearImport();
    record(next);
  }
  function edit(patch, key) {
    clearImport();
    commit(editScreen(project, screenId, patch), key);
  }
  function editState(key, value) {
    commit({ ...project, states: { ...project.states, [screenId]: { ...state, [key]: value } } });
  }
  function setResolution(resolution) {
    if (resolution !== project.resolution) commit({ ...project, resolution });
  }
  function finishPreview(keep) {
    const next = project;
    stack = ddsPreview.original;
    ddsPreview = null;
    if (keep) commit(next);
  }
  function setZoom(percent) {
    zoom = percent === 0 ? 0 : Math.max(10, Math.min(400, Math.round(percent)));
  }
  function screenHref(id) {
    const params = new URLSearchParams(pageUrl?.search);
    params.set("screen", id);
    return (pageUrl?.pathname ?? "/ui-screen-viewer") + "?" + params + (pageUrl?.hash ?? "");
  }
  function showPreview(event) {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) view = "preview";
  }
  function tabKey(event, index) {
    const length = SCREEN_DEFINITIONS.length;
    const next = { ArrowRight: (index + 1) % length, ArrowLeft: (index + length - 1) % length, Home: 0, End: length - 1, " ": index }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const tab = document.getElementById("screen-tab-" + SCREEN_DEFINITIONS[next].id);
    tab.focus();
    tab.click();
  }
  function shortcut(event) {
    if (event.defaultPrevented || event.target.closest("dialog")) return;
    if (fullscreen && event.key === "Escape" && !document.fullscreenElement) fullscreen = false;
    if (!(event.metaKey || event.ctrlKey) || event.altKey || !ready || galleryLoading) return;
    if (event.target.closest("input, textarea, [contenteditable=true]") && !panel.contains(event.target)) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    event.preventDefault();
    restore(key === "y" || event.shiftKey);
  }
  async function toggleFullscreen() {
    if (document.fullscreenElement === workspace) return document.exitFullscreen();
    if (fullscreen) { fullscreen = false; return; }
    try { await workspace.requestFullscreen(); } catch { fullscreen = true; }
  }
  function resize(value) {
    sidebarWidth = Math.max(280, Math.min(510, value));
  }
  function resizeKey(event) {
    const value = { ArrowLeft: sidebarWidth - 12, ArrowRight: sidebarWidth + 12, Home: 280, End: 510 }[event.key];
    if (value !== undefined) { event.preventDefault(); resize(value); }
  }

  onMount(() => {
    let active = true;
    const incoming = readScreenImport().catch(error => { ddsError = error.message; });
    pageUrl = new URL(window.location.href);
    openDrafts().then(async db => {
      if (!active) { db.close(); return; }
      const draft = await db.read().catch(error => { db.close(); throw error; });
      if (!active) { db.close(); return; }
      database = db;
      if (draft) stack = history(draft);
      saved = draft ? "Draft restored" : "Autosave on";
    }).catch(() => saved = "Local storage unavailable").then(async () => {
      const item = await incoming;
      if (!active || !item || item.screenId !== screenId) return;
      if (!fields.some(field => field.key === item.fieldKey && field.type === "image")) {
        ddsError = "This screen cannot preview that artwork.";
        return;
      }
      // Keep the user's autosaved draft intact until they opt into the preview.
      const next = editScreen(project, screenId, screenImportPatch(item));
      // A saved state can hide the incoming slot, e.g. strategic icons off.
      const states = { ...next.states, [screenId]: item.religionName ? { religionStatus: "available" } : selected.defaultState };
      const source = item.religionName ? "Religions Support" : item.alphaDataUrl ? "Civ Icon Maker" : "DDS Converter";
      ddsPreview = { original: stack, name: item.name, source, painted: item.alphaDataUrl ? item.dataUrl : "" };
      stack = history({ ...next, states });
    }).finally(() => ready = true);
    loadCivilizationPresets().then(items => civilizations = items)
      .catch(() => presetError = "Couldn’t load civilization presets.");
    return () => { active = false; flush(); database?.close(); };
  });

  $effect(() => {
    const id = screenId;
    function revealTab() {
      const tab = document.getElementById("screen-tab-" + id);
      if (!tab || !tabs) return;
      const offset = tab.getBoundingClientRect().left - tabs.getBoundingClientRect().left;
      if (offset < 0 || offset + tab.offsetWidth > tabs.clientWidth) tabs.scrollBy({ left: offset - (tabs.clientWidth - tab.offsetWidth) / 2 });
    }
    tick().then(() => { sidebar?.scrollTo(0, 0); revealTab(); });
    const observer = new ResizeObserver(revealTab);
    observer.observe(tabs);
    return () => observer.disconnect();
  });

  $effect(() => {
    if (!ready) return;
    galleryError = "";
    galleryLoading = Boolean(galleryId);
    if (!galleryId) return;
    const controller = new AbortController();
    loadGalleryFlag(galleryId, controller.signal).then(sample => {
      if (controller.signal.aborted) return;
      const id = sample.civilianName ? "civilian-unit" : "combat-unit";
      sample.unitFlagUrl = new URL(sample.unitFlagUrl, window.location.origin).href;
      if (sample.unitArtUrl) sample.unitArtUrl = new URL(sample.unitArtUrl, window.location.origin).href;
      commit(editScreen(project, id, sample));
    }).catch(error => {
      if (!controller.signal.aborted) galleryError = error.message;
    }).finally(() => {
      if (!controller.signal.aborted) galleryLoading = false;
    });
    return () => controller.abort();
  });
</script>

<svelte:window onpopstate={() => pageUrl = new URL(window.location.href)} onpagehide={flush} onkeydown={shortcut} />
<svelte:document onfullscreenchange={() => fullscreen = document.fullscreenElement === workspace} />

<section class="ui-helper-page" class:fullscreen bind:this={workspace}>
  <header class="helper-heading">
    <h1>UI Screen Helper</h1>
    <div class="project-actions" inert={!ready || galleryLoading}>
      <span class="save-status">{ddsPreview ? "Autosave paused" : saved}</span>
      <button type="button" disabled={!stack.previous.length} title="Undo (Ctrl / Cmd + Z)" aria-label="Undo" onclick={() => restore()}>
        <UndoRedoIcon size="1.1rem" />
      </button>
      <button type="button" disabled={!stack.next.length} title="Redo (Ctrl / Cmd + Shift + Z)" aria-label="Redo" onclick={() => restore(true)}>
        <UndoRedoIcon redo size="1.1rem" />
      </button>
      <UiSavedPresets {database} {project} onLoad={load} />
      <button type="button" onclick={() => load(newProject())}>Reset project</button>
    </div>
  </header>

  <div class="tab-strip">
    <button type="button" aria-label="Scroll screens left" onclick={() => tabs.scrollBy({ left: -tabs.clientWidth * .75, behavior: "smooth" })}>‹</button>
    <div bind:this={tabs} class="screen-tabs" role="tablist" aria-label="Game screens">
      {#each SCREEN_DEFINITIONS as screen, index}
        <a href={screenHref(screen.id)} role="tab" id={"screen-tab-" + screen.id} aria-selected={screenId === screen.id}
          aria-controls="game-screen-panel" tabindex={screenId === screen.id ? 0 : -1}
          onclick={showPreview} onkeydown={event => tabKey(event, index)}>{screen.label}</a>
      {/each}
    </div>
    <button type="button" aria-label="Scroll screens right" onclick={() => tabs.scrollBy({ left: tabs.clientWidth * .75, behavior: "smooth" })}>›</button>
  </div>
  <UiPreviewToolbar resolution={project.resolution} onResolution={setResolution}
    bind:view bind:settings {zoom} {fitZoom} onZoom={setZoom} bind:guides {fullscreen} {toggleFullscreen} />
  {#if ddsPreview}
    <div class="project-actions dds-preview">
      <span role="status">Previewing <strong>{ddsPreview.name}</strong> from {ddsPreview.source}. Your draft is unchanged.</span>
      {#if ddsPreview.painted && fields.some(field => field.key === "iconUrl")}
        <div class="icon-mode" role="group" aria-label="Civilization icon preview">
          <button type="button" aria-pressed={data.civIconMode === "custom"} onclick={() => edit({ iconUrl: ddsPreview.painted })}>Painted</button>
          <button type="button" aria-pressed={data.civIconMode === "composite"} onclick={() => edit({ iconUrl: "" })}>Recolored</button>
        </div>
      {/if}
      <button type="button" onclick={() => finishPreview(true)}>Use in project</button>
      <button type="button" onclick={() => finishPreview(false)}>Dismiss preview</button>
    </div>
  {/if}
  {#if ddsError}<div role="alert">{ddsError}</div>{/if}
  {#if galleryLoading}<div role="status">Loading gallery flag…</div>{/if}
  {#if galleryError || presetError}<div role="alert">{galleryError || presetError}</div>{/if}

  <div id="game-screen-panel" role="tabpanel" aria-labelledby={"screen-tab-" + screenId}
    class="screen-workspace" class:collapsed={!settings} bind:this={panel} style:--sidebar={sidebarWidth + "px"} inert={!ready || galleryLoading}>
    <aside id="screen-settings" class="screen-controls" aria-label={selected.label + " settings"} bind:this={sidebar} hidden={!settings}>
      <div class="sidebar-title">
        <h2>{selected.label}</h2>
        <button type="button" onclick={() => load(resetScreen(project, screenId))}>Reset screen</button>
      </div>
      <label class="civilizations">Civilization preset
        <select aria-label="Civilization preset" title="Start all screens from a civilization preset. Undo restores your edits." value={project.preset} disabled={!civilizations.length} onchange={e => {
          const preset = civilizations.find(item => item.id === e.currentTarget.value);
          load({ ...newProject(preset), resolution: project.resolution });
        }}>
          <option value="">Ethiopia (stock sample)</option>
          {#each civilizations as preset}<option value={preset.id}>{preset.name}</option>{/each}
        </select>
      </label>
      {#key screenId}
        <UiScreenSettings screen={selected} {scene} {fields} {data} {defaults} {state} {assets} onEdit={edit} onState={editState} />
      {/key}
    </aside>
    {#if settings}
      <div class="splitter" role="slider" tabindex="0" aria-orientation="horizontal" aria-label="Settings width" aria-controls="screen-settings"
        aria-valuenow={sidebarWidth} aria-valuemin="280" aria-valuemax="510" onkeydown={resizeKey}
        onpointerdown={e => { resizeStart = e.clientX - sidebarWidth; e.currentTarget.setPointerCapture(e.pointerId); }}
        onpointermove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(Math.round(e.clientX - resizeStart)); }}>
      </div>
    {/if}
    <div class="stage" class:single={view === "preview"}>
      <div class="game-preview" hidden={view !== "preview"}>
        <UiGamePreview {scene} mode={!zoom ? "fit" : zoom === 100 ? "actual" : "custom"} {zoom} {guides}
          onZoom={setZoom} onFitZoom={value => fitZoom = value} onAssets={value => assets = value} />
        {#if view === "preview"}
          <UiPreviewValidation {scene} data={previewData} {fields} {assets} />
        {/if}
      </div>
      {#if view !== "preview" && assets}
        <UiPreviewGrid {project} screen={selected} overview={view === "overview"} {assets} {screenHref} onOpen={showPreview}
          onSize={size => { setResolution(size); view = "preview"; }} />
      {/if}
    </div>
  </div>
</section>

<HelpfulLinksPanel ariaLabel="Helpful links for UI Screen Helper" links={uiScreenHelperLinks(screenId)} tone="ui" />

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
    color: var(--ink);
    font-size: .875rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: .75rem;
    align-content: start;
  }
  .ui-helper-page.fullscreen { position: fixed; inset: 0; width: 100%; height: 100dvh; overflow: auto; padding: 1rem; z-index: 500; background: var(--surface-ui-panel); }
  .ui-helper-page :global(:where(button, input:not([type=checkbox],[type=range]), textarea, select)) {
    background-color: var(--control-bg); border: 1px solid var(--panel-border); border-radius: .4rem;
    padding: .45rem .6rem; color: var(--ink); font: inherit; line-height: 1.4; min-inline-size: 0;
  }
  .ui-helper-page :global(:where(select)) { padding-inline-end: 2rem; }
  .ui-helper-page :global(:where(button)) { cursor: pointer; font-weight: 650; }
  .ui-helper-page :global(:where(button:disabled)) { opacity: .45; cursor: default; }
  .ui-helper-page :global(:where(input,select,textarea):hover) { border-color: var(--accent); }
  .ui-helper-page :global(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 1px; }
  .ui-helper-page :global(details[open] > summary)::before { content: "−"; }
  .screen-controls :global(:where(input,textarea,select)) { width: 100%; min-width: 0; field-sizing: fixed; }
  .screen-controls :global(:where(input[type=file])) { display: none; }
  .helper-heading, .sidebar-title, .project-actions, .tab-strip, .screen-tabs { display: flex; gap: .45rem; align-items: center; }
  .helper-heading, .sidebar-title { justify-content: space-between; }
  .helper-heading, .project-actions { flex-wrap: wrap; }
  h2 { font-size: 1rem; line-height: 1.3; margin: 0; }
  .dds-preview { font-size: .85rem; overflow-wrap: anywhere; }
  .dds-preview span { margin-inline-end: auto; }
  .icon-mode { display: inline-flex; gap: .2rem; }
  .icon-mode button[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); }
  .save-status { color: var(--muted-ink); margin-inline-end: .4rem; font-size: .8rem; }
  .project-actions :global(button) { display: inline-flex; align-items: center; font-size: .8rem; min-height: 2.15rem; }
  .tab-strip { gap: .25rem; border-block-end: 1px solid var(--panel-border); padding-bottom: .45rem; }
  .tab-strip button { font-size: 1.35rem; line-height: 1; padding: .42rem .55rem; }
  .screen-tabs { white-space: nowrap; overflow-x: auto; padding: .2rem; scrollbar-width: none; flex: 1; overscroll-behavior-inline: contain; }
  .screen-tabs::-webkit-scrollbar { display: none; }
  .screen-tabs a { text-decoration: none; color: var(--ink); font-weight: 600; background-color: var(--surface-ui-panel); border: 1px solid var(--panel-border); border-radius: .45rem; padding: .5rem .75rem; }
  .screen-tabs a:hover { border-color: var(--accent); }
  .screen-tabs a[aria-selected="true"] { color: var(--surface-ui-highlight-strong); background: var(--surface-ui-selected); border-color: var(--accent); }
  .screen-workspace { display: grid; grid-template-columns: var(--sidebar) 1rem minmax(0, 1fr); align-items: start; }
  .screen-workspace.collapsed { grid-template-columns: minmax(0, 1fr); }
  .screen-controls { position: sticky; top: .6rem; max-height: max(26rem, calc(100dvh - 18rem)); overflow-y: auto; background: var(--surface-ui-panel); border: 1px solid var(--panel-border); border-radius: .65rem; scrollbar-width: thin; }
  .sidebar-title { padding: .85rem 1rem .65rem; }
  .sidebar-title button { flex: none; font-size: .75rem; padding: .3rem .45rem; }
  .civilizations { display: grid; gap: .3rem; padding: 0 1rem 1rem; color: var(--muted-ink); font-weight: 650; }
  .civilizations select { color: var(--ink); }
  .splitter { align-self: stretch; cursor: col-resize; touch-action: none; display: grid; justify-items: center; }
  .splitter::after { content: ""; width: .22rem; margin-top: 10rem; height: 2.6rem; border-radius: 1rem; background: var(--panel-border); }
  .splitter:hover::after, .splitter:focus-visible::after { background: var(--accent); }
  .stage { min-inline-size: 0; }
  .stage.single { position: sticky; top: .6rem; }
  .game-preview:not([hidden]) { display: grid; gap: .75rem; }
  .game-preview :global(.screen-viewport) { border-radius: .6rem; }
  .fullscreen .screen-controls { max-height: calc(100dvh - 13rem); }
  @media (max-width: 880px) {
    .screen-workspace { grid-template-columns: minmax(0,1fr); gap: .7rem; }
    .stage { grid-row: 1; }
    .stage.single, .screen-controls { position: static; }
    .splitter { display: none; }
    .screen-controls, .fullscreen .screen-controls { max-height: 46dvh; }
    .screen-workspace:not(.collapsed) .stage:not(.single) { max-height: 42dvh; overflow-y: auto; }
    .game-preview :global(.screen-viewport) { max-height: 42dvh; }
    .game-preview :global(.validation) { max-height: 8rem; overflow-y: auto; }
  }
  @media (max-width: 660px) {
    .ui-helper-page { gap: .5rem; }
    .ui-helper-page.fullscreen { padding: .55rem; }
    .save-status { order: 1; font-size: .7rem; margin-inline-end: 0; }
    .project-actions { gap: .3rem; }
    .project-actions :global(button) { padding-inline: .45rem; font-size: .75rem; }
    .screen-tabs a { font-size: .8rem; }
  }
</style>
