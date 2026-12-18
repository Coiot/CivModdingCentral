<script>
	import { numericInput } from "../utils/numericInput.js";
  import { onMount, tick, untrack } from "svelte";
  import { buildPalettes, contrastRatio, filterCivilizations, minimumContrast, paletteGroups, paletteKey, readPalettes } from "../utils/civIconPalettes.js";

  let {
    primary, symbol, original, onColors, onHover, renderPreview, version,
    lockPrimary = $bindable(false), lockSymbol = $bindable(false),
  } = $props();

  const key = "cmc:civ-icon-maker:palettes:v1";
  let group = $state("Recommended");
  let expanded = $state(false);
  let saved = $state.raw([]);
  let saving = $state(false);
  let nameInput = $state(), searchInput = $state();
  let name = $state("");
  let feedback = $state(""), storageWarning = $state("");
  let removed = $state.raw(null);
  let civs = $state.raw(null), loading = $state(false), failed = $state(false);
  let search = $state("");
  let seed = $state(1), count = $state(8);
  let lockHue = $state(false), lockSaturation = $state(false);
  let applied = $state.raw(null);
  let hovered = $state.raw(null);

  // Changing projects or replacing the active palette list can remove a
  // hovered button without firing pointerleave.
  $effect(() => {
    const item = hovered;
    if (!item || fullLock || !suggestions.some(p => p.id === item.id)) return;
    untrack(() => onHover(item.primary, item.symbol));
    return () => onHover(null);
  });

  const current = $derived({primary, symbol});
  const currentKey = $derived(paletteKey(current));
  const fullLock = $derived(lockPrimary && lockSymbol);
  const named = $derived(saved.find(p => p.label.toLowerCase() === name.trim().toLowerCase()));
  const visibleCount = $derived(group === "Recommended" ? 12 : 6);
  const generated = $derived(group !== "Civilizations" && group !== "Saved");

  // Applying a suggestion keeps its neighbors in place for easy comparison.
  // Manual color edits give the generator a new starting point.
  const base = $derived(applied?.key === currentKey ? applied.base : current);
  const suggestions = $derived.by(() => {
    let items;
    if (group === "Saved") items = saved;
    else if (group === "Civilizations") items = filterCivilizations(civs ?? {}, search);
    else items = buildPalettes(group, base, original, {
      lockPrimary, lockSymbol, lockHue, lockSaturation, seed, count:Math.max(1, Math.min(Math.round(count || 1), 24)),
    });
    return items.map(item => {
      const pair = {
        primary:lockPrimary ? primary : item.primary,
        symbol:lockSymbol ? symbol : item.symbol,
      };
      const id = paletteKey(pair);
      return { ...item, ...pair, id, source:paletteKey(item), contrast:contrastRatio(pair.primary, pair.symbol),
        favorite:saved.some(p => paletteKey(p) === id) };
    });
  });

  onMount(() => {
    try {
      saved = readPalettes(JSON.parse(localStorage.getItem(key)));
    } catch {
      storageWarning = "Couldn’t read the palettes saved in this browser.";
    }
  });

  function persist(next, text) {
    saved = next;
    feedback = text;
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      storageWarning = "";
    } catch {
      storageWarning = "Browser storage is unavailable. Palette changes will last only until you leave this page.";
    }
  }

  async function startSaving() {
    name = saved.find(p => paletteKey(p) === currentKey)?.label || "";
    saving = true;
    await tick();
    nameInput?.focus();
    nameInput?.select();
  }

  function save() {
    if (!name.trim()) return;
    const next = { label:name.trim(), ...current };
    persist([next, ...saved.filter(p => p !== named && paletteKey(p) !== currentKey)], "Saved “" + next.label + "”.");
    removed = null;
    saving = false;
  }

  function favorite(item) {
    // Removing a saved palette always acts on that row, including when
    // color locks change the preview of the pair it contains.
    const id = group === "Saved" ? item.source : item.id;
    removed = saved.find(p => paletteKey(p) === id);
    if (removed) {
      persist(saved.filter(p => p !== removed), "Removed “" + removed.label + "”.");
    } else {
      let label = item.label;
      for (let i = 2; saved.some(p => p.label.toLowerCase() === label.toLowerCase()); i++) label = item.label + " " + i;
      persist([{label, primary:item.primary, symbol:item.symbol}, ...saved], "Added “" + label + "” to Saved.");
    }
  }

  async function loadCivilizations() {
    if (loading || civs) return;
    loading = true;
    failed = false;
    try {
      civs = (await import("../ui-preview/civilizationPresetData.js")).default;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  async function selectGroup(label) {
    hovered = null;
    group = label;
    expanded = false;
    search = feedback = "";
    removed = applied = null;
    if (group === "Civilizations") {
      void loadCivilizations();
      await tick();
      searchInput?.focus({ preventScroll:true });
    }
  }

  function apply(item) {
    hovered = null;
    if (fullLock || item.id === currentKey) return;
    applied = {key:item.id, base};
    onColors(item.primary, item.symbol, "Applied “" + item.label + "”.");
  }

  function thumbnail(canvas, params) {
    let prior;
    function update({primary, symbol, version}) {
      if (prior && prior.primary === primary && prior.symbol === symbol && prior.version === version) return;
      prior = {primary, symbol, version};
      untrack(() => renderPreview(canvas, primary, symbol));
    }
    update(params);
    return {update};
  }
</script>

<section class="palettes" aria-label="Color palettes">
  <header>
    <h2>Color palettes</h2>
    <button type="button" class="save" aria-expanded={saving} onclick={() => saving ? saving = false : startSaving()}>Save palette</button>
  </header>
  {#if saving}
    <form onsubmit={e => {e.preventDefault(); save();}}>
      <i style:background={primary}></i><i style:background={symbol}></i>
      <input type="text" aria-label="Palette name" placeholder="Palette name" maxlength="55" bind:this={nameInput} bind:value={name} />
      <button type="submit" disabled={!name.trim()}>{named && paletteKey(named) !== currentKey ? "Replace palette" : "Save"}</button>
      <button type="button" onclick={() => saving = false}>Cancel</button>
    </form>
  {/if}
  <div class="tabs" role="group" aria-label="Palette category">
    {#each paletteGroups as label}
      <button type="button" aria-pressed={group === label} onclick={() => selectGroup(label)}>
        {label}{label === "Saved" && saved.length ? " (" + saved.length + ")" : ""}
      </button>
    {/each}
  </div>

  {#if generated}
    <div class="tools">
      <label><input type="checkbox" bind:checked={lockHue} /> Lock hue</label>
      <label><input type="checkbox" bind:checked={lockSaturation} /> Lock saturation</label>
      {#if group === "Randomized"}
        <label>Variations <input type="text" data-number inputmode="numeric" use:numericInput min="1" max="24" value={count} oninput={e => count = e.currentTarget.value === "" ? undefined : Number(e.currentTarget.value)}
          onchange={() => count = Math.max(1, Math.min(Math.round(count || 1), 24))} /></label>
        <button type="button" onclick={() => seed++}>Randomize again</button>
      {/if}
    </div>
  {:else if group === "Civilizations"}
    <div class="tools">
      <input type="search" aria-label="Search civilizations" placeholder="Search civilization or leader" bind:this={searchInput}
        bind:value={search} oninput={() => expanded = false} />
      {#if loading}<span role="status">Loading palettes…</span>
      {:else if failed}<span role="alert">Couldn’t load colors.</span><button type="button" onclick={loadCivilizations}>Retry</button>
      {:else}<span>{suggestions.length} {suggestions.length === 1 ? "civilization" : "civilizations"}</span>{/if}
    </div>
  {/if}
  {#if lockPrimary || lockSymbol}
    <p>{fullLock ? "Unlock a color to try palettes." : (lockPrimary ? "Background" : "Symbol") + " locked. Only the other color will change."}</p>
  {/if}
  {#if feedback}
    <p role="status">{feedback}
      {#if removed}
        <button type="button" onclick={() => {persist([removed, ...saved], "Palette restored."); removed = null;}}>Undo removal</button>
      {/if}
    </p>
  {/if}
  {#if storageWarning}<p role="status">{storageWarning}</p>{/if}

  <ul class="grid" aria-label="Color scheme suggestions">
    {#each suggestions.slice(0, expanded ? suggestions.length : visibleCount) as item (item.label + item.source)}
      {@const active = item.id === currentKey && !fullLock}
      {@const starred = group === "Saved" || item.favorite}
      <li class:active>
        <button type="button" class="option" aria-pressed={active} disabled={fullLock}
          aria-label={"Apply " + item.label + " palette · " + item.contrast.toFixed(2) + ":1 contrast"}
          onpointerenter={e => { if (e.pointerType === "mouse") hovered = item; }}
          onpointerleave={() => hovered = null} onpointercancel={() => hovered = null}
          onfocus={e => {if (e.currentTarget.matches(":focus-visible")) hovered = item;}}
          onblur={() => hovered = null} onclick={() => apply(item)}>
          <canvas width="112" height="112" use:thumbnail={{primary:item.primary, symbol:item.symbol, version}} aria-hidden="true"></canvas>
          <strong>{item.label}</strong>
          <span class="swatches" class:low={item.contrast < minimumContrast}>
            <i style:background={item.primary} title={"Background " + item.primary.toUpperCase()}></i>
            <i style:background={item.symbol} title={"Symbol " + item.symbol.toUpperCase()}></i>
            {item.contrast.toFixed(2)}:1
          </span>
        </button>
        <button class="favorite" type="button" aria-label={"Favorite " + item.label} aria-pressed={starred}
          title={starred ? "Remove from Saved" : "Add to Saved"} onclick={() => favorite(item)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l3 6.2 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1z"/></svg>
        </button>
      </li>
    {:else}
      {#if group === "Saved"}<li class="empty">Save the current colors or star a palette to reuse it with any alpha.</li>
      {:else if !loading && !failed}<li class="empty">No matching palettes.</li>{/if}
    {/each}
  </ul>
  {#if suggestions.length > visibleCount}
    <button type="button" class="more" aria-expanded={expanded} onclick={() => expanded = !expanded}>
      {expanded ? "Show fewer" : "Show all " + suggestions.length}
    </button>
  {/if}
</section>

<style>
  .palettes { display:grid; grid-template-columns:minmax(0,1fr); gap:.7rem; min-width:0; container-type:inline-size;
    padding:1rem; border:1px solid var(--panel-border); border-radius:.85rem; background:var(--surface-ui-panel); }
  header, .tools, .tabs, form, .swatches, label, p { display:flex; align-items:center; flex-wrap:wrap; gap:.4rem; }
  header { justify-content:space-between; }
  h2, p { margin:0; }
  h2 { font-size:1rem; }
  p, .tools, .empty { font-size:.82rem; color:var(--muted-ink); }
  .tools { gap:.5rem 1rem; }
  button, input { border:1px solid var(--panel-border); background:var(--control-bg); color:var(--ink); min-width:0;
    font-family:inherit; font-size:.82rem; padding:.42rem .6rem; border-radius:.45rem; }
  button { cursor:pointer; font-weight:750; }
  button:disabled { opacity:.65; cursor:default; }
  input { background:var(--input-bg); }
  input[type=checkbox] { margin:0; width:.9rem; height:.9rem; }
  .tools input[data-number] { width:4.4rem; }
  .tools input[type=search] { width:min(20rem,100%); }
  form input { flex:0 1 16rem; }
  .save, .more { color:var(--surface-ui-highlight); }
  .more { justify-self:center; }
  .tabs button { font-weight:600; }
  .tabs [aria-pressed=true] {
    background:var(--surface-ui-selected); color:var(--surface-ui-highlight-strong);
    border-color:var(--accent); --button-hover-border:var(--accent);
  }
  .grid { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:.55rem; list-style:none; margin:0; padding:0; }
  .grid .empty { grid-column:1/-1; }
  .grid li:not(.empty) { position:relative; background:var(--input-bg); border:1px solid var(--panel-border); border-radius:.7rem; }
  .grid li.active { border-color:var(--surface-ui-highlight); background:color-mix(in srgb,var(--surface-ui-highlight) 9%,var(--input-bg)); }
  .option { display:grid; width:100%; height:100%; justify-items:center; align-content:start; background:none; border:0; border-radius:inherit;
    padding:0 .45rem .68rem; overflow-wrap:anywhere; gap:.32rem; }
  .option canvas { width:6.2rem; max-width:100%; height:auto; aspect-ratio:1; margin-bottom:-.6rem; pointer-events:none; }
  .option strong { font-size:.86rem; }
  .swatches { gap:.26rem; color:var(--muted-ink); font-size:.75rem; font-weight:600; font-variant-numeric:tabular-nums; }
  .low { color:#ffc488; }
  i { display:block; width:1rem; height:1rem; border-radius:50%; border:1px solid #ffffff52; }
  .swatches i:last-of-type { margin-right:.22rem; }
  .favorite { display:grid; place-items:center; position:absolute; right:.15rem; top:.15rem; width:2rem; height:2rem;
    border:0; background:transparent; padding:0; color:var(--muted-ink); }
  .favorite svg { width:1.05rem; height:1.05rem; stroke:currentColor; stroke-width:1.6; stroke-linejoin:round; fill:none; }
  .favorite[aria-pressed=true] svg { fill:var(--surface-ui-highlight); stroke:var(--surface-ui-highlight); }
  @container (max-width:54rem) { .grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
  @container (max-width:38rem) { .grid { grid-template-columns:repeat(3,minmax(0,1fr)); } }
  @container (max-width:28rem) {
    .grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .tabs button { flex:1 0 auto; padding:.45rem .35rem; font-size:.78rem; }
    .favorite { width:2.2rem; height:2.2rem; }
    .option canvas { width:5.5rem; }
  }
</style>
