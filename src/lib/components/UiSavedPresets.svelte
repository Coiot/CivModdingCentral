<script>
	import SavedDialog from "./SavedDialog.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  let confirmation;
  let { database, project, onLoad } = $props();
  let dialog;
  let name = $state("");
  let names = $state([]);
  let message = $state("");
  let busy = $state(false);
  async function run(action) {
    busy = true;
    message = "";
    try {
      await action();
      names = await database.names();
    } catch {
      message = "Couldn’t access local presets. Check browser storage and try again.";
    } finally {
      busy = false;
    }
  }
  function open() {
    name = "";
    dialog.showModal();
    run(() => {});
  }
  function save(event) {
    event.preventDefault();
    const key = name.trim();
    if (!key || busy) return;
    run(async () => {
      await database.save(project, key);
      message = "Saved “" + key + "” on this device.";
      name = "";
    });
  }
  async function remove(key) {
    if (!(await confirmation.ask("Delete preset?", `“${key}” will be removed from this browser.`, "Delete Preset"))) return;
    run(() => database.remove(key));
  }
  function load(key) {
    run(async () => {
      const stored = await database.read(key);
      if (!stored) throw new Error("Missing preset");
      onLoad(stored);
      dialog.close();
    });
  }
</script>
<button type="button" aria-haspopup="dialog" onclick={open} disabled={!database}>My presets</button>
<ConfirmDialog bind:this={confirmation} />
<SavedDialog bind:this={dialog} title="My Presets" description="Save all screens and artwork in this browser. You can undo loading a preset.">
  <form onsubmit={save}>
    <input type="text" aria-label="Preset name" placeholder="Preset name" maxlength="80" bind:value={name} />
    <button type="submit" disabled={busy || !name.trim()}>{names.includes(name.trim()) ? "Overwrite" : "Save preset"}</button>
  </form>
  {#if message}<p role="status">{message}</p>{/if}
  {#each names as key}
    <div class="saved-row">
      <strong>{key}</strong>
      <button type="button" disabled={busy} onclick={() => load(key)}>Load</button>
      <button class="danger" type="button" disabled={busy} onclick={() => remove(key)}>Delete</button>
    </div>
  {:else}
    {#if !busy}<p class="empty">Your saved screen presets will appear here.</p>{/if}
  {/each}
</SavedDialog>
