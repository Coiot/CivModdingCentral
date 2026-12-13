<script>
	import SavedDialog from "./SavedDialog.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  let confirmation;
  import { onMount } from "svelte";
  import { settingsFor, workflows } from "../utils/ddsWorkflows.js";

  let {settings, onLoad, valid} = $props();
  let dialog, input;
  let presets = $state.raw([]);
  let label = $state("");
  let message = $state("");
  const key = "cmc:dds-setups:v1";
  const match = $derived(presets.find(p => p.label.toLowerCase() === label.trim().toLowerCase()));

  onMount(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || "[]");
      presets = stored.filter(p => typeof p?.label === "string" && Object.hasOwn(workflows, p.settings?.workflow));
    } catch { message = "Saved setups could not be read in this browser."; }
  });
  function persist(next, text) {
    presets = next;
    message = text;
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { message = "Browser storage is unavailable. Changes will last until you leave this page."; }
  }
  async function remove(item) {
    if (!(await confirmation.ask("Delete setup?", `“${item.label}” will be removed from this browser.`, "Delete Setup"))) return;
    persist(presets.filter(p => p !== item), "Removed " + item.label + ".");
  }
  function save() {
    if (!valid || !label.trim()) return;
    const item = {label:label.trim(), settings:settingsFor(settings.workflow,settings)};
    persist([item,...presets.filter(p => p !== match)], "Saved " + item.label + ".");
    label = "";
  }
</script>

<button type="button" aria-haspopup="dialog" onclick={() => {dialog.showModal(); input.focus()}}>Saved setups</button>
<ConfirmDialog bind:this={confirmation} />
<SavedDialog bind:this={dialog} title="Saved Setups" description="Each workflow remembers its last settings. Save a named setup to reuse these settings on this device.">
  <form onsubmit={e => {e.preventDefault(); save()}}>
    <input bind:this={input} bind:value={label} aria-label="Setup name" maxlength="60" placeholder="Setup name" />
    <button type="submit" disabled={!valid || !label.trim()}>{match ? "Replace setup" : "Save setup"}</button>
  </form>
  {#if !valid}<p>Fix the grid or output sizes before saving.</p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
  {#each presets as item (item.label)}
    <div class="saved-row">
      <div><strong>{item.label}</strong><p>{workflows[item.settings.workflow].label}</p></div>
      <button type="button" onclick={() => {onLoad(settingsFor(item.settings.workflow,item.settings)); dialog.close()}}>Load</button>
      <button class="danger" type="button" onclick={() => remove(item)}>Delete</button>
    </div>
  {:else}
    <p class="empty">Your saved DDS setups will appear here.</p>
  {/each}
</SavedDialog>
