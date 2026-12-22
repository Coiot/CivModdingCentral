<script>
	import { numericInput } from "../utils/numericInput.js";
  import { workflowGroups, workflows, settingsFor, dimensions } from "../utils/ddsWorkflows.js";

  let { job, plan, onSettings, onName, onWorkflow } = $props();
  const s = $derived(job.settings);
  const spec = $derived(plan.spec);
  const options = $derived(spec.options || plan.preset?.sizes || []);
  const presetSizes = $derived(plan.preset?.sizes ?? options);
  const update = patch => onSettings({ ...s, ...patch });
  function choosePreset(preset) {
    const sizes = settingsFor(s.workflow, { preset }).sizes;
    update({preset, sizes});
  }
  function setGrid(key, value) {
    update({[key]: value === "" ? null : Number(value)});
  }
  function size(size, checked) {
    update({sizes: options.filter(n => n === size ? checked : s.sizes.includes(n))});
  }
</script>

<div class="header">
  <h2>Conversion settings</h2>
  <button type="button" class="small" onclick={() => onSettings(settingsFor(s.workflow))} title="Restore this workflow’s defaults">Reset</button>
</div>
<div class="fields">
  <label class:wide={!spec.field && s.workflow !== "terrain"}>
    Workflow
    <select aria-label="Workflow" value={s.workflow} onchange={e => onWorkflow(e.currentTarget.value)}>
      {#each workflowGroups as group}
        <optgroup label={group}>
          {#each Object.entries(workflows).filter(([,w]) => w.group === group) as [id, w]}
            <option value={id}>{w.label}</option>
          {/each}
        </optgroup>
      {/each}
    </select>
  </label>
  {#if spec.field}
    <label>
      {spec.field}
      <select aria-label={spec.field} value={s.preset} onchange={e => choosePreset(e.currentTarget.value)}>
        {#each spec.presets as p}
          <option value={p.id}>{p.label}{p.width ? ", " + dimensions(p) : p.size ? ", " + p.size + " px" : ""}</option>
        {/each}
      </select>
    </label>
  {:else if s.workflow === "terrain"}
    <label>Compression
      <select aria-label="Compression" value={s.compression} onchange={e => update({compression:e.currentTarget.value})}>
        <option>DXT1</option><option>DXT5</option>
      </select>
    </label>
  {/if}
  <p class="wide hint">{spec.description}</p>
  {#if plan.grid && !spec.single}
    <label>Columns
      <input type="text" data-number inputmode="numeric" use:numericInput min="1" max="64" step="1" value={s.cols} oninput={e => setGrid("cols",e.currentTarget.value)} />
    </label>
    <label>Rows
      <input type="text" data-number inputmode="numeric" use:numericInput min="1" max="64" step="1" value={s.rows} oninput={e => setGrid("rows",e.currentTarget.value)} />
    </label>
  {/if}
  {#if options.length}
    <div class="wide sizes">
      <div class="header">
        <strong>Icon sizes <span>(px)</span></strong>
        {#if !spec.single && options.length > 1}
          <div class="tools">
            {#if plan.preset}<button type="button" onclick={() => update({sizes:options.filter(n => presetSizes.includes(n))})}>Preset</button>{/if}
            <button type="button" onclick={() => update({sizes:[...options]})}>All</button>
            <button type="button" onclick={() => update({sizes:[]})}>None</button>
          </div>
        {/if}
      </div>
      <div class="choices" role="group" aria-label="Output icon sizes">
        {#each options as n}
          {#if spec.single || options.length === 1}
            <span class="fixed">{n}</span>
          {:else}
            <label class="chip" class:chosen={s.sizes.includes(n)}>
              <input type="checkbox" checked={s.sizes.includes(n)} onchange={e => size(n,e.currentTarget.checked)} />
              {n}
            </label>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
</div>
<div class="naming">
  <div class="header">
    <label for="dds-export">Export Name</label>
    {#if job.manual && job.file}
      <button type="button" class="small" onclick={() => onName(null)}>Use filename</button>
    {/if}
  </div>
  <input id="dds-export" type="text" value={job.name} maxlength="100" placeholder="Uses the PNG filename" spellcheck="false"
    oninput={e => onName(e.currentTarget.value)} />
  {#if s.workflow === "unit_alpha_bundle"}
    <label class="atlas-naming">
      <input type="checkbox" checked={s.atlasNaming} onchange={e => update({atlasNaming:e.currentTarget.checked})} />
      Use atlas filename
    </label>
  {/if}
  {#if plan.atlasName}<p class="hint">Atlas <code>{plan.atlasName}</code></p>{/if}
</div>
{#if plan.files.length}
  <details>
    <summary>
      <strong>Output files</strong>
      <span>{plan.files.length > 1 ? plan.files.length + " sheets in ZIP" : "1 DDS"}, {plan.format}{plan.mipmaps ? ", " + plan.mipLevels + " mip levels" : ""}</span>
    </summary>
    {#each plan.files as file}
      <div class="file"><code>{file.filename || (file.size ? file.size + " px icon" : "DDS texture")}</code>
        <span>{file.width && file.height ? dimensions(file) : "Source size"}{file.padded ? " padded" : ""}</span>
      </div>
    {/each}
  </details>
  {#if plan.padded}
    <p class="warning">{plan.format} pads output edges to multiples of 4 px. Check the sheet dimensions above.</p>
  {/if}
{/if}

<style>
  .fields, .naming, .sizes, label { display:grid; gap:.4rem; min-width:0; }
  .fields { grid-template-columns:repeat(2,minmax(0,1fr)); gap:.72rem .7rem; }
  .wide { grid-column:1 / -1; }
  .hint { color:var(--muted-ink); line-height:1.45; font-size:.8rem; margin:0; overflow-wrap:anywhere; }
  label,.header strong { font-weight:750; font-size:.85rem; }
  .header, .tools, .choices, .file { display:flex; align-items:center; flex-wrap:wrap; gap:.4rem; }
  .header,.file { justify-content:space-between; }
  .tools button,.small { font-size:.75rem; padding:.25rem .45rem; }
  .choices { display:grid; grid-template-columns:repeat(6, minmax(0,1fr)); }
  .chip,.fixed { justify-content:center; display:inline-flex; gap:.32rem; padding:.38rem .45rem; border-radius:.38rem; border:1px solid var(--panel-border); font-size:.8rem; align-items:center; }
  .chip { cursor:pointer; background:var(--control-bg); }
  .chip:hover,.chip:focus-within { border-color:var(--accent); }
  .atlas-naming { display:flex; align-items:center; gap:.4rem; justify-self:start; cursor:pointer; }
  .chip input,.atlas-naming input { width:.9rem; height:.9rem; margin:0; }
  .chosen { color:var(--accent); border-color:color-mix(in srgb,var(--accent) 55%,transparent); background:color-mix(in srgb,var(--accent) 8%,var(--control-bg)); }
  code { font-size:.8rem; color:var(--ink); overflow-wrap:anywhere; }
  .header span,details span { color:var(--muted-ink); font-size:.8rem; font-weight:500; }
  details { border-top:1px solid var(--panel-border); padding-top:.7rem; }
  summary span { margin-left:.4rem; }
  .file { margin-top:.4rem; }
  .warning { margin:0; color:var(--warning); font-size:.82rem; }
  .sizes { container-type:inline-size; }
  @container (min-width:42rem) {
    .choices:has(:nth-child(11)) { grid-template-columns:repeat(11, minmax(0,1fr)); }
  }
  @container (max-width:23rem) {
    .choices { grid-template-columns:repeat(4,minmax(0,1fr)); }
  }
  @media (max-width:530px) {
    label:has(select) { grid-column:1/-1; }
    .chip { min-height:2.25rem; }
  }
</style>
