<script>
  import { onMount } from "svelte";
  import { parseHexInput } from "../map/pins.js";
  import { colorValues, contrastRatio, improveContrast, minimumContrast } from "../utils/civIconPalettes.js";

  let { primary, symbol, onColors, lockPrimary = $bindable(false), lockSymbol = $bindable(false) } = $props();
  const ratio = $derived(contrastRatio(primary, symbol));
  const low = $derived(ratio < minimumContrast);
  const recentKey = "cmc:civ-icon-maker:recent-colors:v1";
  let recent = $state.raw([[], []]);
  let storageWarning = $state("");
  let feedback = $state("");
  let clearFeedback;

  function remember(bg, fg) {
    const next = [bg, fg].map((color, i) => [color, ...recent[i].filter(v => v !== color)].slice(0, 7));
    recent = next;
    try {
      localStorage.setItem(recentKey, JSON.stringify(next));
      storageWarning = "";
    } catch {
      storageWarning = "Recent colors are only available in this tab.";
    }
  }
  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(recentKey));
      if (Array.isArray(saved)) recent = [0, 1].map(i => Array.isArray(saved[i])
        ? saved[i].filter(c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 7) : []);
    } catch {
      storageWarning = "Couldn’t load recent colors.";
    }
    return () => clearTimeout(clearFeedback);
  });

  $effect(() => {
    // Debounce native picker drags so intermediate shades don't fill the list.
    const bg = primary.toLowerCase(), fg = symbol.toLowerCase();
    const timer = setTimeout(() => remember(bg, fg), 450);
    return () => clearTimeout(timer);
  });

  function update(index, value) {
    const hex = parseHexInput(value)?.toLowerCase();
    if (hex) onColors(index === 0 ? hex : primary, index === 1 ? hex : symbol);
  }

  function fixContrast() {
    const next = improveContrast(primary, symbol, {lockPrimary, lockSymbol});
    onColors(next.primary, next.symbol, "Improved color contrast.");
  }

  async function copy(label, value) {
    clearTimeout(clearFeedback);
    try {
      await navigator.clipboard.writeText(value);
      feedback = label + " copied.";
    } catch {
      feedback = "Couldn’t copy. Select the value to copy it manually.";
    }
    clearFeedback = setTimeout(() => feedback = "", 2200);
  }
</script>

{#snippet copyIcon()}
  <svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true">
    <rect x="7" y="6" width="10" height="12" rx="2" /><path d="M4.5 14H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2" />
  </svg>
{/snippet}

{#snippet field(index, label, hex, locked)}
  <div class="field">
    <div class="row">
      <label for={"civ-hex-" + index}>{label}</label>
      <button type="button" class="icon" aria-label={"Lock " + label.toLowerCase()} aria-pressed={locked}
        title={locked ? "Unlock for palette changes" : "Keep this color when applying palettes"}
        onclick={() => { if (index === 0) lockPrimary = !lockPrimary; else lockSymbol = !lockSymbol; }}>
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="4" y="8" width="12" height="10" rx="2" />
          <path d={locked ? "M6 8V6a4 4 0 0 1 8 0v2" : "M6 8V5.5a4 4 0 0 1 7.9-1"} />
          <path d="M10 12v2" />
        </svg>
      </button>
    </div>
    <div class="entry">
      <div class="picker" style:background={hex}>
        <input type="color" value={hex} aria-label={label + " color"} oninput={e => update(index, e.currentTarget.value)} />
      </div>
      <input type="text" class="color-hex-input" id={"civ-hex-" + index} aria-label={label + " HEX"} value={hex}
        spellcheck="false" autocomplete="off" maxlength="7" pattern={"#?[0-9a-fA-F]{6}"} title="Six hexadecimal digits"
        oninput={e => update(index, e.currentTarget.value)}
        onblur={e => e.currentTarget.value = hex}
        onkeydown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <button type="button" class="icon" aria-label={"Copy " + label.toLowerCase() + " HEX"} title="Copy HEX"
        onclick={() => copy(label + " HEX", hex.toUpperCase())}>{@render copyIcon()}</button>
    </div>
    {#if recent[index].some(c => c !== hex.toLowerCase())}
      <div class="recent" role="group" aria-label={"Recent " + label.toLowerCase() + " colors"}>
        {#each recent[index].filter(c => c !== hex.toLowerCase()).slice(0, 6) as color}
          <button type="button" aria-label={"Use recent " + label.toLowerCase() + " " + color.toUpperCase()}
            title={"Recent " + color.toUpperCase()} onclick={() => update(index, color)}>
            <span style:background={color}></span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

<section class="colors" aria-label="Colors">
  <div class="row heading">
    <h2>Colors</h2>
    <span class:low title="Contrast between the background and symbol colors">
      {low ? "Low contrast" : "Contrast"} {ratio.toFixed(2)}:1
    </span>
  </div>
  <div class="fields">
    {@render field(0, "Background", primary, lockPrimary)}
    {@render field(1, "Symbol", symbol, lockSymbol)}
  </div>
  {#if low}
    <div class="row warning">
      <span>{lockPrimary && lockSymbol ? "Unlock a color to improve contrast." : "The symbol may fade at small sizes."}</span>
      {#if !lockPrimary || !lockSymbol}
        <button type="button" onclick={fixContrast}>Improve contrast</button>
      {/if}
    </div>
  {/if}
  <details>
    <summary>RGB and HSL values</summary>
    {#each [primary, symbol] as hex, i}
      {@const label = i === 0 ? "Background" : "Symbol"}
      {@const values = colorValues(hex)}
      {@const formats = [["RGB", values.rgb.join(", ")], ["HSL", Math.round(values.h) % 360 + "° " + Math.round(values.s) + "% " + Math.round(values.l) + "%"]]}
      <div class="values">
        <strong>{label}</strong>
        {#each formats as [format, text]}
          <button type="button" aria-label={"Copy " + label.toLowerCase() + " " + format} title={"Copy " + format}
            onclick={() => copy(label + " " + format, text)}>
            {format} {text} {@render copyIcon()}
          </button>
        {/each}
      </div>
    {/each}
  </details>
  {#if feedback || storageWarning}<p role="status">{feedback || storageWarning}</p>{/if}
</section>

<style>
  .colors { container-type:inline-size; display:grid; gap:.35rem; min-width:0; color:var(--ink); }
  .row { display:flex; gap:.3rem; align-items:center; justify-content:space-between; flex-wrap:wrap; }
  h2, p { margin:0; }
  h2 { font-size:1rem; }
  button { font:inherit; background:none; border:1px solid transparent; border-radius:.35rem; min-width:0; padding:0; color:inherit; cursor:pointer; }
  .heading span, p, summary { font-size:.77rem; color:var(--muted-ink); }
  .heading span { font-variant-numeric:tabular-nums; }
  .fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.75rem; }
  .field { min-width:0; }
  .entry { display:grid; grid-template-columns:2rem minmax(0,1fr) 1.8rem; align-items:center; gap:.2rem; background:var(--input-bg); border:1px solid var(--panel-border); border-radius:.5rem; padding:.14rem; }
  label { font-size:.83rem; font-weight:700; }
  .picker { position:relative; height:2rem; border-radius:.35rem; border:1px solid #ffffff3d; }
  .picker:focus-within { outline:2px solid var(--surface-ui-highlight); }
  .picker input { position:absolute; inset:0; opacity:0; width:100%; height:100%; padding:0; margin:0; cursor:pointer; }
  .entry .color-hex-input { min-width:0; width:100%; padding:.16rem; border:0; background:transparent; color:var(--ink); font: .84rem/1.6 ui-monospace,monospace; text-transform:uppercase; }
  .color-hex-input:invalid { color:#ffc488; }
  .icon { display:grid; place-items:center; min-height:1.8rem; width:1.8rem; color:var(--muted-ink); }
  .icon[aria-pressed=true] { color:var(--surface-ui-highlight); background:var(--button-hover-bg); }
  svg { fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; }
  .recent { display:flex; align-items:center; margin-top:.2rem; }
  .recent button { display:grid; place-items:center; width:1.7rem; height:1.65rem; }
  .recent span { width:1.15rem; height:1.15rem; border-radius:50%; border:1px solid #ffffff52; }
  .heading .low, .warning { color:#ffc488; }
  .warning { font-size:.77rem; }
  .warning button { padding:.3rem .48rem; font-weight:750; border-color:var(--panel-border); }
  summary { cursor:pointer; font-weight:650; }
  .values { margin-top:.42rem; font-size:.77rem; display:flex; flex-wrap:wrap; gap:.3rem; }
  .values strong { flex-basis:100%; }
  .values button { display:flex; align-items:center; gap:.35rem; border-color:var(--panel-border); padding:.28rem .45rem; }
  @container (max-width:20rem) {
    .entry { grid-template-columns:1.6rem minmax(0,1fr) 1.5rem; gap:.1rem; }
    .entry .icon { width:1.5rem; }
    .fields { gap:.4rem; }
  }
  @container (max-width:16rem) {
    .fields { grid-template-columns:minmax(0,1fr); }
  }
</style>
