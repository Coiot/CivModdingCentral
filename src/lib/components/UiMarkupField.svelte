<script module>
  import { loadGalleryArtwork } from "../ui-preview/galleryArtwork.js";
  import { STOCK_TEXT_MANIFEST } from "../ui-preview/text-metrics.js";
  const tokens = Object.keys(STOCK_TEXT_MANIFEST.icons).sort();
  const colors = { HIGHLIGHT_TEXT: "Highlight", POSITIVE_TEXT: "Positive", NEGATIVE_TEXT: "Negative", YIELD_GOLD: "Gold", YIELD_FOOD: "Food", YIELD_PRODUCTION: "Production", CYAN: "Cyan", WHITE: "White" };
  let iconImages;
  function loadIcons() {
    iconImages ??= loadGalleryArtwork()
      .then(entries => Object.fromEntries(entries.filter(item => item.group === "Game text symbols").map(item => [item.id, item.thumbnail])))
      .catch(() => ({}));
    return iconImages;
  }
</script>

<script>
  import { tick } from "svelte";
  let { field, value, onChange } = $props();
  let editor = $state();
  let search = $state();
  let open = $state(false);
  let filter = $state("");
  const matches = $derived(tokens.filter(id => id.includes(filter.toUpperCase().replaceAll(" ", "_").replace(/[\[\]]/g, ""))));
  const multiline = $derived(field.type === "textarea");
  async function showIcons() {
    open = !open;
    filter = "";
    await tick();
    search?.focus();
  }
  async function insert(prefix, suffix = "") {
    const { selectionStart: start, selectionEnd: end } = editor;
    const selection = suffix ? value.slice(start, end) : "";
    onChange(value.slice(0, start) + prefix + selection + suffix + value.slice(end));
    open = false;
    await tick();
    editor.focus();
    editor.setSelectionRange(start + prefix.length, start + prefix.length + selection.length);
  }
</script>

<div class:single={!multiline} class="formatted">
  {#if multiline}
    <textarea rows="4" id={"field-" + field.key} bind:this={editor} {value} oninput={event => onChange(event.currentTarget.value)}></textarea>
  {:else}
    <input type="text" id={"field-" + field.key} bind:this={editor} {value} oninput={event => onChange(event.currentTarget.value)} />
  {/if}
  <button type="button" class="icon-button" aria-expanded={open} aria-label={"Insert icon in " + field.label} title="Insert game icon" onclick={showIcons}>
    {multiline ? "+ Icon" : "✦"}
  </button>
  {#if multiline}
    <select aria-label={"Text color for " + field.label} onchange={event => {
      const color = event.currentTarget.value;
      event.currentTarget.value = "";
      if (color) insert("[COLOR_" + color + "]", "[ENDCOLOR]");
    }}>
      <option value="">Color</option>
      {#each Object.entries(colors) as [id, name]}<option value={id}>{name}</option>{/each}
    </select>
    <button type="button" onclick={() => insert("[NEWLINE]")}>New line</button>
  {/if}
</div>
{#if open}
  <div class="icons">
    <input type="search" placeholder="Search icons…" aria-label="Search game icons" bind:value={filter} bind:this={search}
      onkeydown={event => {
        if (event.key === "Escape") { open = false; editor.focus(); }
        if (event.key === "Enter" && matches.length) { event.preventDefault(); insert("[" + matches[0] + "]"); }
      }} />
    <div class="matches">
      {#await loadIcons() then images}
        {#each matches as id}
          <button type="button" title={"[" + id + "]"} onclick={() => insert("[" + id + "]")}>
            {#if images[id]}<img src={images[id]} alt="" width="20" height="20" loading="lazy" />{/if}
            {id.slice(5).replaceAll("_", " ").toLowerCase()}
          </button>
        {:else}No matching icons{/each}
      {/await}
    </div>
  </div>
{/if}

<style>
  .formatted { display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: .3rem; }
  .formatted textarea { grid-column: 1 / -1; resize: vertical; }
  .formatted.single { grid-template-columns: 1fr auto; gap: 0; }
  .single input { border-radius: .38rem 0 0 .38rem; }
  .single button { border-radius: 0 .38rem .38rem 0; border-left: 0; }
  .formatted button, .formatted select { font-size: .78rem; padding-block: .3rem; }
  .icon-button { color: var(--accent); }
  .matches { display: grid; max-height: 10rem; overflow-y: auto; margin-block-start: .3rem; }
  .matches button { display: flex; align-items: center; gap: .5rem; text-transform: capitalize; background: none; border-color: transparent; text-align: left; }
</style>
