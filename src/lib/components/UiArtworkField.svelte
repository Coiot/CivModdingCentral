<script>
  import { onDestroy } from "svelte";
  import GalleryArtPicker from "./GalleryArtPicker.svelte";
  import { recommendedSize } from "../ui-preview/validation.js";
  import { resolveFandomImageUrl } from "../utils/fandomImages.js";

  let { field, value, onChange, assets, civilian, sample } = $props();
  const uploaded = $derived(value?.startsWith("data:image/"));
  const recommendation = $derived(recommendedSize(field.key));
  const stock = $derived.by(() => {
    const key = {
      iconUrl: "civIcon", alphaIconUrl: "civAlphaIcon", leaderPortraitUrl: "leaderPortrait",
      leaderArtUrl: "leaderScene", mapArtUrl: "mapImage", dawnArtUrl: "dawnOfMan",
      unitArtUrl: civilian ? "workerPortrait" : "unitPortrait", buildingArtUrl: "buildingPortrait",
      unitFlagUrl: civilian ? "workerFlagIcon" : "unitFlagIcon",
    }[field.key];
    const entry = assets?.manifest.defaults?.ethiopia?.[key];
    return entry?.sizes ? (entry.sizes[64] || Object.values(entry.sizes).at(-1)) : entry;
  });
  const src = $derived(value ? resolveFandomImageUrl(value) : sample || stock?.url || assets?.manifest.textures[stock?.texture]?.url);
  const crop = $derived(!value && stock?.sourceRect);
  let size = $state("");
  $effect(() => { if (src) size = "Loading…"; });
  let error = $state("");
  let fileInput;
  let reader;
  let dragging = $state(false);

  onDestroy(() => reader?.abort());
  function change(next) {
    reader?.abort();
    error = "";
    onChange(next);
  }
  function upload(file) {
    if (!file) return;
    reader?.abort();
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      error = "Choose a PNG, JPEG or WebP image.";
      return;
    }
    const original = value;
    reader = new FileReader();
    reader.onerror = () => error = "Could not read the file.";
    reader.onload = () => {
      if (original === value) change(reader.result);
    };
    reader.readAsDataURL(file);
  }
  function paste(event) {
    const file = event.clipboardData?.files[0];
    if (file) {
      event.preventDefault();
      upload(file);
    }
  }
</script>

<div class="artwork" onpaste={paste}>
  <input type="file" hidden aria-label={"Upload " + field.label} bind:this={fileInput}
    accept="image/png,image/jpeg,image/webp" onchange={event => { upload(event.currentTarget.files[0]); fileInput.value = ""; }} />
  <button type="button" class="drop" class:dragging onclick={() => fileInput.click()}
    ondragover={event => { event.preventDefault(); dragging = true; }} ondragleave={() => dragging = false}
    ondrop={event => { event.preventDefault(); dragging = false; upload(event.dataTransfer.files[0]); }}>
    <span class="thumbnail">
      {#key src}
        {#if src && crop}
          <svg viewBox={crop.join(" ")} aria-hidden="true"><image href={src} /></svg>
        {:else if src}
          <img {src} alt="" onload={event => size = event.currentTarget.naturalWidth + " × " + event.currentTarget.naturalHeight}
            onerror={() => size = "Image unavailable"} />
        {:else}+{/if}
      {/key}
    </span>
    <span><strong>{value ? "Replace" : "Upload"}</strong> (or drop or paste)
      <small>{crop ? crop.slice(2).join(" × ") : src ? size : "PNG, JPEG or WebP"}{!value && src ? " (default)" : ""}</small>
      {#if recommendation}<small>{field.key === "leaderArtUrl" ? "Game size" : "Suggested"} {recommendation.join(" × ")}</small>{/if}
    </span>
  </button>
  <div class="source">
    <GalleryArtPicker {field} {civilian} onSelect={url => change(url)} />
    <input id={"field-" + field.key} aria-label={field.label} type="url" value={uploaded ? "" : value}
      placeholder={uploaded ? "Replace via URL" : "Image URL"} oninput={event => change(event.currentTarget.value.trim())} />
  </div>
  {#if error}<small role="alert">{error}</small>{/if}
</div>

<style>
  .artwork { display: grid; gap: .4rem; min-width: 0; }
  .source { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
  .source input { min-width: 0; flex: 1; }
  .artwork .drop { background: transparent; display: flex; gap: .6rem; align-items: center; border-style: dashed; text-align: left; }
  .drop > span { pointer-events: none; }
  .drop.dragging { border-color: var(--accent); background: var(--button-hover-bg); }
  .thumbnail { flex: 0 0 3.5rem; height: 3.5rem; display: grid; place-items: center; background: repeating-conic-gradient(#333 0% 25%, #292929 0% 50%) 0 / 12px 12px; border-radius: 4px; }
  .thumbnail :is(img,svg) { width: 100%; height: 3.5rem; object-fit: contain; }
  strong { font-size: .8rem; }
  small { display: block; color: var(--muted-ink); }
  small[role="alert"] { color: var(--accent); }
</style>
