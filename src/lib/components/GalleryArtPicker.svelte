<script>
  import { tick } from "svelte";
  import { loadGalleryArtwork, matchingArtwork } from "../ui-preview/galleryArtwork.js";

  let { field, onSelect, civilian = false } = $props();
  let trigger;
  let input = $state();
  let open = $state(false);
  let failed = $state(false);
  let search = $state("");
  let entries = $state.raw(null);
  let results = $derived(matchingArtwork(entries ?? [], field.key, search, civilian));

  async function load() {
    failed = false;
    try {
      entries = await loadGalleryArtwork();
    } catch {
      failed = true;
    }
  }

  async function toggle() {
    open = !open;
    if (open) {
      search = "";
      if (!entries) load();
      await tick();
      input?.focus();
    } else {
      trigger.focus();
    }
  }

  function closeOnEscape(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    toggle();
  }
</script>

<button type="button" class="gallery-trigger" bind:this={trigger} aria-expanded={open}
  aria-label={`Browse gallery for ${field.label}`} onclick={toggle}>
  {open ? "Close gallery" : "Browse gallery"}
</button>
{#if open}
  <div class="gallery-picker" role="group" aria-label={field.label + " gallery"}>
    <input type="search" placeholder="Search artwork…" aria-label={"Search gallery for " + field.label}
      bind:this={input} bind:value={search} onkeydown={closeOnEscape} />
    {#if failed}
      <span role="alert">Couldn’t load the gallery.</span>
      <button type="button" onclick={load} onkeydown={closeOnEscape}>Retry</button>
    {:else if !entries}
      <span role="status">Loading gallery…</span>
    {:else}
      <span role="status">{results.length ? `${results.length} compatible ${results.length === 1 ? "image" : "images"}` : "No matching images"}</span>
      {#if results.length}
        {#key search}
          <div class="gallery-choices">
            {#each results as entry (entry.id)}
              {@const name = entry.variant ? `${entry.name} · ${entry.variant}` : entry.name}
              <button type="button" title={`${name} · ${entry.width} × ${entry.height} · ${entry.source}`} onkeydown={closeOnEscape}
                onclick={() => { toggle(); onSelect(new URL(entry.url, location.origin).href, entry); }}>
                <img src={entry.thumbnail} loading="lazy" decoding="async" alt="" />
                <span>{name}</span>
              </button>
            {/each}
          </div>
        {/key}
      {/if}
    {/if}
  </div>
{/if}

<style>
  button, input {
    color: var(--ink);
    font: inherit;
    font-size: 0.8rem;
    background: var(--control-bg);
    border: 1px solid var(--panel-border);
    border-radius: 6px;
    padding: 0.4rem 0.55rem;
  }
  button { cursor: pointer; }
  button:is(:hover, [aria-expanded="true"]) { border-color: var(--accent); background: var(--button-hover-bg); }
  .gallery-picker {
    display: grid;
    gap: 0.4rem;
    flex: 1 0 100%;
    order: 1;
    grid-column: 1 / -1;
    min-inline-size: 0;
    font-size: 0.78rem;
    color: var(--muted-ink);
  }
  input { inline-size: 100%; min-inline-size: 0; }
  .gallery-choices {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(4.5rem, 100%), 1fr));
    max-block-size: 16rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    gap: 0.35rem;
  }
  .gallery-choices button {
    display: grid;
    align-content: start;
    min-inline-size: 0;
    gap: 0.27rem;
    font-size: 0.72rem;
    padding: 0.35rem;
    overflow-wrap: anywhere;
  }
  .gallery-choices button:focus-visible { outline-offset: -2px; }
  .gallery-choices img { width: 100%; height: 3.4rem; object-fit: contain; }
</style>
