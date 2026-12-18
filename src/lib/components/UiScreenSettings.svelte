<script>
	import { numericInput, numericValue } from "../utils/numericInput.js";
  import UiArtworkField from "./UiArtworkField.svelte";
  import UiMarkupField from "./UiMarkupField.svelte";
  import { civIconPreferences } from "../stores/toolPreferences.js";

  let { screen, scene, fields, data, defaults, state, onEdit, onState, assets } = $props();
  const city = $derived(screen.id === "city-banner");
  const groups = $derived([
    ["Screen state", screen.states.filter(s => !city || s.key === "ownership"), true],
    ["Content", fields.filter(f => !["image", "color"].includes(f.type) && !(city && f.type === "number")), true],
    ["Banner appearance", city ? screen.states.filter(s => s.key !== "ownership") : []],
    ["City stats and progress", city ? fields.filter(f => f.type === "number") : []],
    ["Colors", fields.filter(f => f.type === "color")],
    ["Artwork", fields.filter(f => f.type === "image")],
  ]);
  const sliders = ["hp", "experience", "productionProgress", "growthProgress"];
  function edit(key, value, merge = true) {
    onEdit({ [key]: value }, merge ? key : "");
  }
  function channel(hex, index, value) {
    const byte = Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
    return hex.slice(0, index) + byte + hex.slice(index + 2);
  }
</script>

{#snippet colorInput(field, hex)}
  <div class="color-picker">
    <input id={"field-" + field.key} type="color" value={hex} oninput={e => edit(field.key, e.currentTarget.value)} />
    <input type="text" aria-label={field.label + " hex"} value={hex} maxlength="7" spellcheck="false"
      oninput={e => {
        const value = e.currentTarget.value.replace(/^#/, "");
        if (/^[0-9a-f]{6}$/i.test(value)) edit(field.key, "#" + value.toLowerCase());
      }} onblur={e => e.currentTarget.value = hex} />
    {#each ["Red", "Green", "Blue"] as name, i}
      {@const pos = i * 2 + 1}
      {@const byte = parseInt(hex.slice(pos, pos + 2), 16)}
      <label>{name[0]}<input type="text" data-number inputmode="numeric" use:numericInput aria-label={field.label + " " + name} min="0" max="255" value={byte}
        oninput={e => { if (e.currentTarget.value) edit(field.key, channel(hex, pos, numericValue(e.currentTarget))); }}
        onblur={e => e.currentTarget.value = byte} /></label>
    {/each}
  </div>
{/snippet}

{#snippet numberInput(field, value)}
  {@const slider = sliders.includes(field.key)}
  {@const step = field.max === 1 ? .01 : 1}
  <div class="numeric">
    {#if slider}
      <input type="range" aria-label={field.label + " slider"} min={field.min} max={field.key === "experience" ? Math.max(1, data.nextLevelExperience, value) : field.max}
        {step} {value} oninput={e => edit(field.key, e.currentTarget.valueAsNumber)} />
    {/if}
    <input type="text" data-number inputmode="decimal" use:numericInput id={"field-" + field.key} min={field.min} max={field.max} {step} {value}
      oninput={e => {
        const input = e.currentTarget;
        if (input.value) edit(field.key, Math.min(field.max, Math.max(field.min, numericValue(input))));
      }} onblur={e => e.currentTarget.value = value} />
  </div>
{/snippet}

{#each groups as [title, items, expanded]}
  {#if items.length}
    <details open={expanded}>
      <summary>{title}</summary>
      <div class="fields">
        {#each items as field (field.key)}
          {@const key = field.key}
          {@const value = field.options ? state[key] : data[key]}
          {@const original = field.options ? field.default : defaults[key]}
          <div class="setting">
            <div class="line">
              <label for={"field-" + key}>{field.label}</label>
              <button type="button" class="reset" title={"Reset " + field.label} aria-label={"Reset " + field.label}
                disabled={value === original} onclick={() => field.options ? onState(key, original) : edit(key, original, false)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3v5h5M3 8a7 7 0 1 1 1 6"/></svg>
              </button>
            </div>
            {#if field.options}
              <select id={"field-" + key} value={value} onchange={e => onState(key, e.currentTarget.value)}>
                {#each field.options as option}<option value={option.value}>{option.label}</option>{/each}
              </select>
            {:else if field.type === "number"}
              {@render numberInput(field, value)}
            {:else if field.type === "color"}
              {@render colorInput(field, value)}
            {:else if field.type === "image"}
              <UiArtworkField {field} {value} {assets} sample={scene.commands.find(c => c.imageField === key)?.url} civilian={screen.id === "civilian-unit"} onChange={url => edit(key, url, !url.startsWith("data:"))} />
            {:else}
              <UiMarkupField {field} {value} onChange={text => edit(key, text)} />
            {/if}
          </div>
        {/each}
        {#if title === "Colors"}
          {#if data.civIconMode === "custom" && fields.some(f => f.key === "iconUrl")}
            <small>Custom colored icons keep their artwork colors. Reset the colored icon to use the alpha and these colors.</small>
          {/if}
          <div class="palette">
            <button type="button" onclick={() => onEdit({ primaryColor: data.iconColor, iconColor: data.primaryColor })}>Swap colors</button>
            <button type="button" onclick={() => onEdit({ primaryColor: $civIconPreferences.primaryColor, iconColor: $civIconPreferences.iconColor })}>Use Civ Icon Maker colors</button>
          </div>
        {/if}
      </div>
    </details>
  {/if}
{/each}

<style>
  details { border-top: 1px solid var(--panel-border); }
  summary { cursor: pointer; font-weight: 800; font-size: .92rem; padding: .8rem 1rem; }
  summary::marker { color: var(--accent); font-size: .8em; }
  summary:hover { color: var(--accent); }
  .fields, .setting { display: grid; min-width: 0; gap: .2rem; }
  .fields { padding: 0 1rem 1rem; gap: .55rem; }
  .line, .numeric, .palette { display: flex; align-items: center; gap: .5rem; }
  .palette { flex-wrap: wrap; gap: .3rem; }
  .palette button { font-size: .78rem; }
  .line { justify-content: space-between; }
  .line label { color: var(--muted-ink); font-weight: 650; }
  .line .reset { display: grid; place-items: center; background: transparent; border-color: transparent; padding: .2rem; color: var(--accent); }
  .line .reset:disabled { opacity: .3; color: var(--muted-ink); }
  svg { width: .9rem; height: .9rem; stroke: currentColor; stroke-width: 1.7; fill: none; }
  .numeric input[type=range] { flex: 1; padding: 0; }
  .numeric input[type=range] + input { width: 5rem; }
  .color-picker { display: grid; grid-template-columns: 2.2rem 5rem repeat(3, 1fr); align-items: end; gap: .3rem; }
  .color-picker input { padding-inline: .2rem; text-align: center; }
  .color-picker input[data-number] { appearance: textfield; -moz-appearance: textfield; }
  .color-picker input::-webkit-inner-spin-button { -webkit-appearance: none; }
  .color-picker input[type=color] { padding: .15rem; height: 2.25rem; cursor: pointer; }
  .color-picker label { font-size: .7rem; color: var(--muted-ink); text-align: center; min-width: 0; }
  .color-picker label input { font-size: .85rem; }
</style>
