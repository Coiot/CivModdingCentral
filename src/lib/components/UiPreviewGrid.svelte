<script>
  import ArrowUpRight from "./ArrowUpRight.svelte";
  import UiGamePreview from "./UiGamePreview.svelte";
  import UiPreviewValidation from "./UiPreviewValidation.svelte";
  import { SCREEN_DEFINITIONS, buildScreen } from "../ui-preview/index.js";
  import { RESOLUTIONS, resolveArtwork, screenData } from "../ui-preview/project.js";

  let { project, screen, overview, assets, screenHref, onOpen, onSize } = $props();
  const sizes = $derived([...new Set([project.resolution, ...RESOLUTIONS])]);
  const cards = $derived((overview ? SCREEN_DEFINITIONS : sizes).map(item => {
    const definition = overview ? item : screen;
    const size = overview ? project.resolution : item;
    const [width, height] = size.split("x").map(Number);
    const data = resolveArtwork(screenData(project, definition.id));
    const scene = buildScreen({ screen: definition.id, width, height, state: project.states[definition.id], data }, assets || {});
    return { definition, size, data, scene };
  }));
</script>

<div class="grid" class:overview>
  {#each cards as { definition, size, data, scene } (overview ? definition.id : size)}
    <article>
      {#if overview}
        <a href={screenHref(definition.id)} onclick={onOpen}>{definition.label} <span><ArrowUpRight /></span></a>
      {:else}
        <button type="button" onclick={() => onSize(size)}>{size.replace("x", " × ")} <span>{#if size === project.resolution}Current{:else}Open <ArrowUpRight />{/if}</span></button>
      {/if}
      <UiGamePreview {scene} compact />
      {#if !overview}
        <UiPreviewValidation {scene} {data} fields={definition.fields} {assets} />
      {/if}
    </article>
  {/each}
</div>

<style>
  .grid { display: grid; gap: .8rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
  .overview { grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); }
  article { min-width: 0; border: 1px solid var(--panel-border); border-radius: .55rem; background: var(--surface-ui-panel); overflow: hidden; }
  article button, article a { display: flex; align-items: center; justify-content: space-between; width: 100%; text-decoration: none; padding: .65rem .8rem; border: none; color: var(--ink); background: transparent; font-weight: 800; }
  a:hover, span { color: var(--accent); }
  article :global(.validation) { border: 0; }
  article :global(.validation h3) { font-size: .78rem; }
</style>
