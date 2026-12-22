<script>
	import { pageShortcuts } from "../utils/shortcuts.js";
  import ArrowUpRight from "./ArrowUpRight.svelte";
  import { onDestroy, onMount } from "svelte";
  import { followSection } from "../utils/sectionNavigation.js";
  import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
  import { ddsConverterLinks } from "../data/artToolLinks.js";
  import { get } from "svelte/store";
  import { ddsPreferences, syncDdsPreferences } from "../stores/toolPreferences.js";
  import { clearGalleryImport, galleryImportId, loadGalleryFile } from "../utils/galleryTools.js";
  import { readPngDimensions } from "../utils/ddsInput.js";
  import { buildDdsSql } from "../utils/ddsSql.js";
  import { checkEncoder, convertPng, batchArchive, download } from "../utils/ddsConversion.js";
  import { readDdsImport, openScreenPreview, openArtGenerator, ddsPreviewTarget } from "../utils/ddsHandoff.js";
  import { workflows, settingsFor, initialSettings, planExport, suggestedSettings, sourceName, gallerySettings, dimensions, bytes } from "../utils/ddsWorkflows.js";
  import DdsArtworkPreview from "./DdsArtworkPreview.svelte";
  import DdsControls from "./DdsControls.svelte";
  import DdsSetups from "./DdsSetups.svelte";
  import DdsSqlPanel from "./DdsSqlPanel.svelte";
  import DdsStockReference from "./DdsStockReference.svelte";

  let serial = 0;
  let inspections = Promise.resolve();
  function entry(settings, file = null, name = "", manual = false) {
    return {id:++serial, file, settings, name:name || (file ? sourceName(file.name,settings.workflow) : ""), manual,
      info:null, src:"", problem:"", error:"", version:0, result:null};
  }
  function startingSettings() {
    return initialSettings(get(ddsPreferences), typeof window === "undefined" ? "" : location.search);
  }
  let draft = $state(entry(startingSettings()));
  let jobs = $state([]);
  let selected = $state(null);
  let encoder = $state("checking");
  let analysis = $state.raw(null);
  let session = $state.raw(null);
  let running = $state(null);
  let progress = $state(0);
  let packing = $state(false);
  let message = $state("");
  let problem = $state("");
  let dragging = $state(false);
  let importing = $state(false);
  let shortcuts = $state(false);
  let conflicts = $state(0);
  let picker, sqlPanel, probe, importRequest, replace = false, disposed = false;

  function item(job) {
    const plan = planExport(job, encoder);
    const reason = !job.file ? "Choose a PNG to start." : job.problem || (!job.info ? "Checking PNG…" : plan.issues[0] || plan.serviceIssue);
    const completed = job.result?.version === job.version;
    return {job, plan, reason, completed};
  }
  const queue = $derived(jobs.map(item));
  const active = $derived(queue.find(i => i.job.id === selected) || queue[0] || item(draft));
  const job = $derived(active.job);
  const plan = $derived(active.plan);
  const settings = $derived(job.settings);
  const suggestions = $derived(suggestedSettings(job.info, settings));
  const results = $derived(queue.filter(i => i.completed).map(i => i.job.result));
  const batchRows = $derived(results.flatMap(r => r.rows));
  const rows = $derived(job.info && !plan.issues.length ? plan.sqlRows : []);
  const previewRows = $derived(queue.flatMap(i => i.job.info && !i.plan.issues.length ? i.plan.sqlRows : []));
  const ready = $derived(queue.filter(i => !i.reason && !i.completed && !i.job.error && i.job.id !== running));
  const duplicates = $derived.by(() => {
    const names = new Set(), duplicate = new Set();
    for (const i of queue) {
      if (i.reason && !i.completed) continue;
      for (const file of i.plan.files) {
        const key = file.filename.toLowerCase();
        if (names.has(key)) duplicate.add(key);
        names.add(key);
      }
    }
    return duplicate;
  });
  const busy = $derived(Boolean(session) || packing);
  const preview = $derived(job.info && !plan.mismatch && plan.validGrid && ddsPreviewTarget(settings.workflow,settings.preset,settings.cols,settings.rows));
  const suggestion = $derived(plan.mismatch && suggestions.length === 1 ? suggestions[0] : null);
  const hasGrid = $derived(Boolean(plan.grid) && !plan.spec.single);
  const validSetup = $derived(plan.validGrid && plan.files.length >= (plan.spec.minimum || 1));
  const conversionAction = $derived(job.error ? "Retry conversion" : plan.files.length > 1 ? "Generate " + plan.files.length + " DDS files" : "Convert to DDS");

  function saveSettings(s) {
    const actual = settingsFor(s.workflow,s);
    if (actual.sizes.length < (workflows[s.workflow].minimum || 1) && workflows[s.workflow].cell) return;
    const byWorkflow = {...get(ddsPreferences).byWorkflow, [s.workflow]:actual};
    const shared = {workflow:s.workflow, byWorkflow};
    if (workflows[s.workflow].cell) Object.assign(shared, {selectedAtlasPresetId:s.preset || "mixed-core",
      atlasRows:s.rows, atlasCols:s.cols, atlasSelectedSizes:[...s.sizes]});
    syncDdsPreferences(shared);
  }
  function cancel() {
    if (!session) return;
    session.controller.abort();
    running = null;
    session = null;
    message = "Conversion cancelled. Completed files are still available.";
  }
  function edit(target, patch) {
    if (session?.ids.includes(target.id)) cancel();
    if (patch.settings && target.file && !target.manual && target.name === sourceName(target.file.name,target.settings.workflow)) {
      target.name = sourceName(target.file.name,patch.settings.workflow);
    }
    Object.assign(target, patch);
    target.version++;
    target.error = "";
    problem = "";
  }
  function changeSettings(next) {
    message = "";
    if (next.workflow !== settings.workflow || next.preset !== settings.preset) {
      const url = new URL(location.href);
      url.searchParams.set("workflow", next.workflow);
      if (next.preset) url.searchParams.set("preset", next.preset);
      else url.searchParams.delete("preset");
      window.history.replaceState(window.history.state, "", url);
    }
    edit(job, {settings:next});
    if (planExport(job,encoder).validGrid) saveSettings(next);
  }
  function workflow(id) {
    changeSettings(settingsFor(id, get(ddsPreferences).byWorkflow?.[id]));
  }
  function applyChoice(choice) {
    const id = choice.workflow;
    const saved = settings.workflow === id ? settings : get(ddsPreferences).byWorkflow?.[id];
    const next = {...saved,...choice};
    if (choice.preset && choice.preset !== saved?.preset) delete next.sizes;
    changeSettings(settingsFor(id, next));
    message = active.reason ? "" : "Applied " + choice.label + ".";
  }
  function setName(value) {
    message = "";
    edit(job,{ name:value ?? (job.file ? sourceName(job.file.name,settings.workflow) : ""), manual:value !== null });
  }
  function applyAll() {
    for (const target of jobs) if (target.id !== job.id) edit(target, {settings:settingsFor(settings.workflow,settings)});
    message = "Applied settings to " + jobs.length + " files.";
  }

  function release(target) {
    if (target.src) URL.revokeObjectURL(target.src);
    if (target.result) URL.revokeObjectURL(target.result.url);
  }
  function remove(target) {
    if (busy) return;
    const idx = jobs.findIndex(i => i.id === target.id);
    if (idx < 0) return;
    release(target);
    jobs.splice(idx,1);
    if (!jobs.length) draft = entry(target.settings);
    if (selected === target.id) selected = jobs[Math.min(idx, jobs.length-1)]?.id;
    problem = message = "";
  }
  async function inspect(id,file) {
    if (disposed || !jobs.some(j => j.id === id)) return;
    let src;
    try {
      const info = await readPngDimensions(file);
      // A valid IHDR alone doesn't guarantee a readable PNG.
      const image = new Image();
      src = URL.createObjectURL(file);
      image.src = src;
      await image.decode();
      const target = jobs.find(j => j.id === id);
      if (!target || disposed) return;
      target.info = info;
      target.src = src;
      src = null;
    } catch (error) {
      const target = jobs.find(j => j.id === id);
      if (target && !disposed) target.problem = src ? "Couldn’t decode this PNG. Replace it with a readable file." : error.message;
    } finally {
      if (src) URL.revokeObjectURL(src);
    }
  }
  function addFiles(items, replacing = false) {
    if (disposed || !items.length || busy) return;
    message = problem = "";
    const current = job;
    const index = jobs.findIndex(j => j.id === current.id);
    const created = items.map((input,i) => {
      const {file} = input;
      const keepName = i === 0 && (replacing || !current.file) && current.manual;
      const config = input.workflow ? settingsFor(input.workflow, input) : current.settings;
      return entry(config, file, input.name || (keepName ? current.name : ""), keepName);
    });
    if (replacing && index >= 0) {
      release(current);
      jobs.splice(index,1,...created);
    } else jobs.push(...created);
    selected = created[0].id;
    // Limit simultaneous full-size decodes when a folder of large sheets is dropped.
    for (const next of created) inspections = inspections.then(() => inspect(next.id,next.file));
  }
  function choose(mode = false) {
    replace = mode;
    picker.click();
  }
  function onInput(event) {
    const files = [...event.currentTarget.files];
    event.currentTarget.value = "";
    addFiles(files.map(file => ({file})), replace);
    replace = false;
  }
  function drop(event) {
    dragging = false;
    if (!event.dataTransfer?.files.length) return;
    event.preventDefault();
    if (importing || busy) return;
    addFiles([...event.dataTransfer.files].map(file => ({file})));
  }
  function paste(event) {
    if (event.defaultPrevented || busy || importing || document.querySelector("dialog[open]")) return;
    const files = [...(event.clipboardData?.files || [])];
    if (!files.length) return;
    event.preventDefault();
    addFiles(files.map(file => ({file})));
  }
  function keydown(event) {
    if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (event.key === "Escape") { shortcuts = false; cancel(); return; }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!busy && !active.reason) void convert([active]);
    } else if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.("input,textarea,select,[contenteditable]")) {
      if (event.key === "?" && !event.repeat) shortcuts = !shortcuts;
      if (!event.repeat && event.key.toLowerCase() === "o" && !busy && !importing) {event.preventDefault(); choose();}
    }
  }

  async function reconnect() {
    probe?.abort();
    probe = new AbortController();
    const signal = probe.signal;
    encoder = "checking";
    const controller = probe;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try { encoder = await checkEncoder(signal); }
    catch { if (signal === probe.signal) encoder = "failed"; }
    finally { clearTimeout(timeout); }
  }
  async function loadImport() {
    const gallery = galleryImportId();
    if (!gallery && !location.hash.startsWith("#dds-icons=")) return;
    importing = true;
    importRequest = new AbortController();
    try {
      if (gallery) {
        const {entry:stock,file} = await loadGalleryFile(gallery,importRequest.signal);
        if (disposed) return;
        addFiles([{file,...(gallerySettings(stock) || {workflow:"ui"})}]);
        clearGalleryImport();
      } else {
        const imports = await readDdsImport();
        if (imports?.length) addFiles(imports);
      }
    } catch (error) { if (!disposed) problem = error.message; }
    finally { importing = false; }
  }
  function restoreWorkflow() {
    if (location.pathname !== "/dds-converter" || importing || busy) return;
    if (!jobs.length) {
      draft.settings = startingSettings();
      return;
    }
    // A search for a preset applies to the selected file only. Keep the rest of the batch intact.
    const params = new URLSearchParams(location.search);
    const workflow = params.get("workflow");
    if (!Object.hasOwn(workflows, workflow)) return;
    const next = startingSettings();
    if (workflow === settings.workflow && (!params.has("preset") || next.preset === settings.preset)) return;
    edit(job, {settings: next});
  }
  onMount(() => { void reconnect(); void loadImport(); });
  onDestroy(() => {
    disposed = true;
    probe?.abort();
    importRequest?.abort();
    session?.controller.abort();
    jobs.forEach(release);
  });

  async function convert(items, batch = false) {
    if (busy || !items.length || items.some(i => i.reason)) return;
    message = problem = "";
    const run = {ids:items.map(i => i.job.id), controller:new AbortController()};
    session = run;
    const signal = run.controller.signal;
    progress = 0;
    let failures = 0;
    for (const {job:target, plan:output} of items) {
      if (signal.aborted) return;
      running = target.id;
      target.error = "";
      try {
        const result = await convertPng(target,output,signal);
        if (signal.aborted) return;
        const url = URL.createObjectURL(result.blob);
        if (target.result) URL.revokeObjectURL(target.result.url);
        target.result = {...result,url,version:target.version};
        sqlPanel?.saveRows(result.rows);
        if (!batch) download(url,result.name);
      } catch (error) {
        if (signal.aborted) return;
        target.error = error.message || "Couldn’t convert this file. Try again.";
        failures++;
      }
      progress++;
    }
    session = null;
    running = null;
    if (batch) {
      message = (items.length-failures) + " converted" + (failures ? ", " + failures + " failed. Select a failed file to retry." : ".");
      if (results.length && !failures) await downloadBatch();
    }
  }
  async function downloadBatch() {
    if (!results.length || busy) return;
    packing = true;
    problem = "";
    try {
      const archive = await batchArchive(results,buildDdsSql(batchRows));
      if (disposed) return;
      const url = URL.createObjectURL(archive);
      download(url,"Civ5_DDS.zip");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) { problem = error.message; }
    finally { packing = false; }
  }
  function status(i) {
    if (running === i.job.id) return "Converting…";
    if (i.job.error || i.job.problem) return "Failed";
    if (i.completed) return "Done";
    if (!i.job.info) return "Checking…";
    if (i.reason) return "Needs attention";
    return "Ready";
  }
  async function send(action) {
    problem = "";
    try { await action(); } catch(error) { problem = error.message; }
  }
</script>

<svelte:window onpopstate={restoreWorkflow} onpaste={paste} onkeydown={keydown}
  ondragover={e => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); dragging = true; } }}
  ondragleave={e => {if (!e.relatedTarget) dragging = false;}}
  ondrop={drop} />

<section use:followSection={"workflow"} class="dds-page themed-controls" class:dragging>
  <header class="top split">
    <div class="page-header">
      <h1>PNG to DDS Converter</h1>
      <p>Prepare Civilization V textures, icon atlases and SQL registrations.</p>
    </div>
    <div class="actions">
      <DdsStockReference {encoder} onApply={applyChoice} />
      <DdsSetups {settings} valid={validSetup} onLoad={changeSettings} />
      <button type="button" aria-label="Keyboard shortcuts" aria-expanded={shortcuts} onclick={() => shortcuts = !shortcuts}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/></svg>
      </button>
    </div>
  </header>
  {#if shortcuts}
    <div class="card actions shortcuts">
      {#each pageShortcuts["/dds-converter"] as [key, description]}
        <span><kbd>{key}</kbd> {description}</span>
      {/each}
    </div>
  {/if}

  {#if queue.length > 1}
    <section class="card queue" aria-label="File queue">
      <div class="split">
        <h2>Queue <span>{jobs.length} files, {results.length} done, {ready.length} ready</span></h2>
        <div class="actions compact">
          <button type="button" disabled={busy || !validSetup} onclick={applyAll}>Apply settings to all</button>
          {#if results.length}
            <button type="button" disabled={busy} onclick={downloadBatch}>Download completed ZIP ({results.length})</button>
          {/if}
        </div>
      </div>
      <div class="files">
        {#each queue as i (i.job.id)}
          <button type="button" aria-pressed={i.job.id === job.id} onclick={() => { selected = i.job.id; message = problem = ""; }}>
            {#if i.job.src}<img src={i.job.src} alt="" />{/if}
            <span class="file-data"><strong>{i.job.file.name}</strong>
              <span class:warn={i.job.error || i.reason} class:success={i.completed}>
                {status(i)}{i.job.info ? ", " + dimensions(i.job.info) : ""}
              </span>
            </span>
          </button>
        {/each}
      </div>
      {#if duplicates.size}
        <p class="warn">Two files would produce {Array.from(duplicates)[0]}. Rename one export to combine them in a ZIP.</p>
      {/if}
    </section>
  {/if}

  <div class="workspace">
    <section class="card source" aria-label="Source artwork">
      <div class="split">
        <h2>Source PNG</h2>
        {#if job.file}
          <div class="actions compact">
            <button type="button" disabled={busy} onclick={() => choose(true)}>Replace</button>
            <button type="button" disabled={busy} onclick={() => remove(job)}>Remove</button>
            <button type="button" disabled={busy} onclick={() => choose()}>+ Add files</button>
          </div>
        {:else}
          <span class="dds-note">Single or batch</span>
        {/if}
      </div>
      <div class="dds-file-dropzone" class:hasFile={job.file}>
        <input type="file" accept="image/png,.png" multiple bind:this={picker} onchange={onInput} aria-label="Upload PNG files" hidden />
        {#if !job.file}
          <button type="button" class="drop" disabled={importing} onclick={() => choose()}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <rect x="5" y="10" width="46" height="41" rx="6" />
              <circle cx="18" cy="23" r="4" />
              <path d="m6 44 13-12 8 7 11-13 12 12" />
              <circle cx="48" cy="46" r="13" fill="var(--surface-ui-panel)" />
              <path d="M48 40v12m-6-6h12"/>
            </svg>
            <strong>{importing ? "Loading artwork…" : dragging ? "Drop to add files" : "Drop PNG files here"}</strong>
            <span class="dds-note">or paste from the clipboard</span>
            <span class="browse">Choose PNGs</span>
            <span class="dds-note">{#if plan.expected}{dimensions(plan.expected)} px, {/if}20 MiB max per PNG</span>
          </button>
        {:else}
          <div class="split">
            <strong class="filename">{job.file.name}</strong>
            <span class="dds-note">{job.info ? dimensions(job.info) + " px, " : ""}{bytes(job.file.size)}{analysis ? (analysis.alpha ? " (transparent)" : " (opaque)") : ""}</span>
          </div>
          {#if job.problem}<p class="warn" role="alert">{job.problem}</p>
          {:else if !job.info}<p>Checking PNG…</p>{/if}
        {/if}
      </div>
      <DdsArtworkPreview src={job.src} width={job.info?.width} height={job.info?.height}
        grid={plan.validGrid ? plan.grid : null} sizes={settings.sizes} showTemplate={settings.workflow === "icon_bundle" && plan.validGrid}
        onGrid={patch => changeSettings({...settings,...patch})} onAnalysis={value => analysis = value} />
      {#if preview}
        <button type="button" class="preview-link" onclick={() => send(() => openScreenPreview(job.file,preview.screenId,preview.fieldKey))}>Preview in UI Screen Helper <ArrowUpRight /></button>
      {/if}
      {#if settings.workflow === "religion_alpha_bundle"}
        <a class="context" href="/religion-support" target="_blank" rel="noreferrer">Religion support <ArrowUpRight /></a>
      {/if}
    </section>

    <section class="card config" data-section={settings.workflow} tabindex="-1" aria-label="Configure conversion">
      {#if job.info && suggestions.length}
        <div class="suggestions">
          <strong>{plan.mismatch ? "Matches for " + dimensions(job.info) : "Other matches"}</strong>
          {#each suggestions as choice}
            <button type="button" onclick={() => applyChoice(choice)}>Use {choice.label}</button>
          {/each}
        </div>
      {/if}
      <DdsControls {job} {plan} onSettings={changeSettings} onWorkflow={workflow} onName={setName} />
      <section class="checks" aria-label="Conversion checks">
        <div class="split"><h2>Conversion checks</h2>
          {#if encoder === "failed" || encoder === "fallback" && plan.spec.native}
            <button type="button" disabled={busy} onclick={reconnect}>Reconnect encoder</button>
          {/if}
        </div>
        <div class="checks-list">
          {#if plan.expected}
            <span class:ok={job.info && !plan.mismatch} class:warn={plan.mismatch}>{job.info && !plan.mismatch ? "PNG matches" : "Required PNG"}, {dimensions(plan.expected)} px</span>
          {:else if job.info}<span class="ok">PNG verified</span>{/if}
          {#if hasGrid && plan.validGrid && !plan.mismatch}
            <span class:ok={job.info}>{settings.cols} × {settings.rows} grid, {settings.cols * settings.rows} {settings.cols * settings.rows === 1 ? "slot" : "slots"}</span>
          {/if}
          {#if plan.grid && plan.files.length}
            <span class:ok={plan.files.length >= (plan.spec.minimum || 1)}>{plan.files.length} {plan.files.length === 1 ? "size" : "sizes"} selected</span>
          {/if}
          {#if analysis?.alpha}<span class="ok">Transparency detected</span>{/if}
          {#if encoder === "native"}<span class="ok">Native encoder ready</span>
          {:else if encoder === "fallback" && !plan.spec.native}<span class="ok">{plan.format} compatibility encoder</span>
            <button class="text-button" type="button" disabled={busy} onclick={reconnect}>Check native encoder</button>
          {/if}
        </div>
        {#each plan.issues as issue}<p class="warn">{issue}</p>{/each}
        {#if plan.serviceIssue}<p class:warn={encoder !== "checking"}>{plan.serviceIssue}</p>{/if}
        {#if analysis && !analysis.alpha && settings.workflow.endsWith("_alpha_bundle")}
          <p class="warn">This mask is opaque. Check the alpha channel before converting.</p>
        {/if}
        {#if analysis?.empty.length}
          <p>Empty cells — {analysis.empty.slice(0,16).join(", ")}{analysis.empty.length > 16 ? " and " + (analysis.empty.length-16) + " more" : ""}</p>
        {/if}
        {#if analysis?.crossings.length}
          <p class="warn">Artwork touches across cell edges. Check PortraitIndex {analysis.crossings.slice(0,12).join(", ")}{analysis.crossings.length > 12 ? "…" : ""}.</p>
        {/if}
        {#if conflicts}<p class="warn">Review {conflicts} atlas {conflicts === 1 ? "conflict" : "conflicts"} in SQL below.</p>{/if}
      </section>
    </section>
  </div>

  {#if job.result}
    {@const result = job.result}
    <section class="card result" aria-label="Conversion result">
      <div class="split">
        <div class="result-label">
          <strong class:success={active.completed}>{active.completed ? "Conversion complete" : "Settings changed since export"}</strong>
          <div class="filename">{result.name}, {bytes(result.blob.size)}, {result.format}, {result.files.length} DDS {result.files.length === 1 ? "file" : "files"}</div>
        </div>
        <div class="actions">
          <a class:dds-download={active.completed} href={result.url} download={result.name}>Download again</a>
          <button type="button" disabled={busy} onclick={() => choose()}>Convert another</button>
        </div>
      </div>
      <details><summary>Conversion details</summary>
        <div class="dds-meta">{#each result.details as [label,value]}<span>{label}: {value}</span>{/each}</div>
        {#each result.files as f}<div class="dds-note">{f.filename}, {dimensions(f)} px</div>{/each}
      </details>
    </section>
  {/if}

  <div class="dock">
    <div aria-live="polite" class="dds-status" id="dds-conversion-status">
      {#if session}
        <strong>Converting {jobs.find(j => j.id === running)?.file.name}, {progress+1} of {session.ids.length}</strong>
        {#if session.ids.length > 1}<progress value={progress} max={session.ids.length}></progress>{:else}<progress></progress>{/if}
      {:else if packing}<strong>Preparing ZIP…</strong>
      {:else}
        <strong class:warn={problem || job.error || job.file && active.reason}>
          {problem || job.error || message || active.reason || (active.completed ? "Download started" : "Ready to convert")}
        </strong>
        {#if plan.files.length}
          <span>{plan.filename || (plan.files.length > 1 ? "ZIP with " + plan.files.length + " DDS files" : "1 DDS file")}, {plan.format}{plan.mipmaps ? ", mipmaps" : ""}</span>
        {/if}
      {/if}
    </div>
    <div class="actions">
      {#if session}<button type="button" onclick={cancel}>Cancel</button>
      {:else}
        {#if suggestion && (queue.length <= 1 || !ready.length)}
          <button type="button" class="apply-suggestion" disabled={busy} onclick={() => applyChoice(suggestion)}>Apply recommended settings</button>
        {/if}
        <button type="button" class:primary={queue.length <= 1 || ready.length === 0 || duplicates.size > 0}
          aria-describedby="dds-conversion-status" disabled={busy || Boolean(active.reason)} onclick={() => convert([active])}>{conversionAction}</button>
        {#if queue.length > 1 && ready.length}
          <button type="button" class="primary" disabled={busy || Boolean(duplicates.size)} onclick={() => convert(ready,true)}>Convert ready ({ready.length})</button>
        {/if}
      {/if}
    </div>
  </div>

  <DdsSqlPanel bind:this={sqlPanel} {rows} {batchRows} {previewRows} filename={job.name} completed={active.completed} onConflicts={n => conflicts = n} />
  {#if rows.length || batchRows.length}
    <div class="actions transfer">
      {#if rows.length}<button type="button" onclick={() => send(() => openArtGenerator(rows))}>Send atlas to Art + Audio <ArrowUpRight /></button>{/if}
      {#if batchRows.length && results.length > 1}
        <button type="button" onclick={() => send(() => openArtGenerator(batchRows))}>Send completed atlases <ArrowUpRight /></button>
      {/if}
    </div>
  {/if}
</section>

<HelpfulLinksPanel ariaLabel="Helpful links for DDS Converter" links={ddsConverterLinks(settings)} tone="ui" />

<style>
  .dds-page {
    --accent:var(--surface-ui-highlight); --control-accent:var(--accent); --panel-border:var(--surface-ui-border);
    --warning:#ffc588; --green:#92e2ba; --button-hover-border:var(--accent);
    color:var(--ink); min-width:0; font-size:.9rem; line-height:1.45;
    display:grid; grid-template-columns:minmax(0,1fr); align-content:start; gap:.85rem;
  }
  .dds-page :global(:where(button,select,input[type="text"],input[type="number"],input[type="search"],textarea)), .result a {
    min-width:0; font:inherit; color:var(--ink); border:1px solid var(--panel-border);
    border-radius:.48rem; padding:.48rem .68rem; background-color:var(--control-bg); line-height:1.35;
  }
  .dds-page :global(:where(select,input[type="text"],input[type="number"])) {
    width:100%; min-height:2.42rem; font-weight:500; background-color:var(--input-bg); field-sizing:fixed;
  }
  .dds-page :global(:where(select)) { padding-inline-end:1.85rem; }
  .dds-page :global(:where(button)),.result a { cursor:pointer; font-weight:700; text-decoration:none; }
  .dds-page :global(:where(button:disabled)) { opacity:.55; cursor:default; }
  .dds-page :global(:where(select,input,textarea):hover),.result a:hover { border-color:var(--accent); }
  .dds-page :global(summary) { cursor:pointer; font-weight:700; }
  .dds-page :global(details[open] > summary)::before { content:"−"; }
  .dds-page :global(h2) { margin:0; font-size:1rem; line-height:1.4; }
  p { margin:0; }
  .split,.actions,.dock,.checks-list,.dds-meta { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; }
  .split,.dock { justify-content:space-between; }
  .top { gap:.75rem; }
  .top :global(button),.compact button,.context,.dds-note,.dds-meta,.result details,.transfer button,h2 span { font-size:.82rem; }
  .compact button { padding:.36rem .6rem; }
  svg { width:1.25rem; height:1.25rem; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; vertical-align:middle; }
  .card,.dock {
    background:var(--surface-ui-panel); border:1px solid var(--panel-border);
    border-radius:.85rem; box-shadow:0 3px 6px #0002; padding:1rem; min-width:0;
  }
  .card:not(.shortcuts) { display:grid; align-content:start; grid-template-columns:minmax(0,1fr); gap:.85rem; }
  .shortcuts { gap:1.4rem; font-size:.85rem; padding:.8rem 1rem; }
  kbd { padding:.12rem .3rem; color:var(--accent); background:var(--control-bg); border-radius:.28rem; }
  .workspace { display:grid; gap:.85rem; align-items:start; grid-template-columns:minmax(0,1.08fr) minmax(0,1fr); }
  .filename,.dds-status,.file-data,.result,.suggestions { overflow-wrap:anywhere; min-width:0; }
  .files { display:flex; gap:.48rem; overflow:auto; padding:.2rem; scroll-snap-type:x proximity; }
  .files button { flex:none; max-width:min(15rem,90%); display:flex; gap:.6rem; align-items:center; text-align:left; scroll-snap-align:start; }
  .files button[aria-pressed=true] { background:var(--button-hover-bg); border-color:var(--accent); }
  .files img { width:2.25rem; height:2.25rem; object-fit:contain; }
  .file-data { display:grid; font-size:.78rem; color:var(--muted-ink); font-weight:500; }
  .file-data strong { color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:.85rem; }
  .dds-note,.dds-meta,.dds-status span,h2 span { color:var(--muted-ink); font-weight:500; }
  h2 span { margin-left:.5rem; }
  .drop {
    width:100%; min-height:clamp(17rem,39vh,27rem); display:flex; flex-direction:column; justify-content:center;
    align-items:center; gap:.55rem; padding:1rem; border:1.5px dashed color-mix(in srgb,var(--panel-border),var(--accent) 45%);
    border-radius:.7rem; background:radial-gradient(ellipse at 50% 25%,color-mix(in srgb,var(--accent) 7%,transparent), transparent 72%),var(--input-bg);
  }
  .dragging .source,.dragging .drop { border-color:var(--accent); background:var(--button-hover-bg); }
  .drop strong { font-size:1.18rem; }
  .drop svg { width:3.5rem; height:3.5rem; color:var(--accent); margin-bottom:.3rem; stroke-width:2.4; }
  .drop .browse { color:var(--accent); border:1px solid var(--accent); border-radius:.5rem; padding:.5rem 1rem; margin:.5rem 0; }
  .hasFile { display:grid; gap:.4rem; }
  .context { justify-self:start; color:var(--muted-ink); text-decoration:none; }
  .context:hover { color:var(--accent); text-decoration:underline; }
  .preview-link { color:var(--accent); justify-self:start; font-size:.82rem; }
  .checks,.suggestions { font-size:.8rem; color:var(--muted-ink); }
  .suggestions { display:flex; flex-wrap:wrap; align-items:center; gap:.38rem; padding-bottom:.8rem; border-bottom:1px solid var(--panel-border); }
  .suggestions button,.checks button { padding:.3rem .52rem; color:var(--accent); font-size:.78rem; }
  .checks { display:grid; gap:.52rem; border-top:1px solid var(--panel-border); padding-top:.75rem; }
  .checks h2 { font-size:.9rem; color:var(--ink); }
  .checks-list { gap:.38rem 1rem; }
  .ok::before { content:"✓ "; color:var(--green); font-weight:900; }
  .warn,.dds-status strong.warn { color:var(--warning); }
  .success { color:var(--green); }
  .text-button { border:0; background:none; }
  .dock { position:sticky; bottom:.45rem; gap:.6rem; z-index:5; padding:.7rem 1rem; background:var(--surface-ui-panel); box-shadow:0 4px 12px #0007; }
  .dock .apply-suggestion { color:var(--accent); border-color:var(--accent); }
  .dock .primary { color:var(--accent); background:var(--surface-ui-selected); font-weight:800; border-color:var(--accent); min-height:2.6rem; padding:.63rem 1.1rem; }
  .dock .primary:enabled:hover { background:color-mix(in srgb,var(--accent) 20%,var(--surface-ui-panel))!important; }
  .dds-status { display:grid; gap:.15rem; flex:1 1 14rem; font-size:.86rem; }
  .dds-status span { font-size:.8rem; }
  progress { width:100%; max-width:20rem; accent-color:var(--accent); }
  .result { border-color:color-mix(in srgb,var(--green) 48%,var(--panel-border)); }
  .result-label { min-width:0; display:grid; gap:.15rem; }
  .dds-meta { gap:.3rem .9rem; padding:.5rem 0; }
  .transfer { justify-content:flex-end; }
  @media (max-width:900px) {
    .workspace { grid-template-columns:minmax(0,1fr); }
    .drop { min-height:15rem; }
    .card,.dock { padding:.8rem; }
  }
  @media (max-width:650px) {
    .dock { bottom:.25rem; padding:.65rem; gap:.4rem; }
    .dock .actions,.dds-status { width:100%; }
    .dock button { flex:auto; }
    .dock .actions button { font-size:.83rem; padding:.6rem; }
    .top .actions { gap:.35rem; }
    .top :global(button) { font-size:.78rem; }
    .dds-status span { white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
    .drop .dds-note { font-size:.76rem; }
    .dds-status { font-size:.8rem; }
  }
</style>
