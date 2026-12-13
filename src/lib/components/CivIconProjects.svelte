<script>
	import SavedDialog from "./SavedDialog.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  let confirmation;
  import { tick } from "svelte";
  import {
    activateProject, deleteProject, listProjects, loadProject, newProjectId, saveProject,
  } from "../utils/civIconProjects.js";

  let {
    projectId, projectName = "", hasSource, status = "", saveError = "",
    onOpen, onSave, onClear, onBeforeOpen,
  } = $props();
  let dialog, nameInput = $state();
  let entries = $state.raw([]);
  let name = $state("");
  let search = $state("");
  let busy = $state(false);
  let problem = $state("");
  let message = $state("");
  const current = $derived(entries.find(entry => entry.id === projectId));
  const matches = $derived(entries.filter(entry => !search.trim() ||
    (entry.name + " " + entry.sourceName).toLowerCase().includes(search.trim().toLowerCase())));
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

  async function run(action) {
    if (busy) return;
    busy = true;
    problem = message = "";
    try {
      await action();
    } catch (error) {
      if (error?.name === "QuotaExceededError") {
        problem = "Browser storage is full. Remove an unused project or download a PNG before leaving.";
      } else {
        problem = error instanceof DOMException ? "Couldn’t access saved projects. Check browser storage and try again."
          : error?.message || "Couldn’t update this project.";
      }
    } finally {
      busy = false;
    }
  }

  async function show() {
    search = "";
    name = projectName;
    dialog.showModal();
    await run(async () => {
      if (projectId && !saveError) await onBeforeOpen?.();
      entries = await listProjects();
    });
    if (hasSource) {
      nameInput?.focus();
      nameInput?.select();
    }
  }

  function uniqueCopy(base) {
    const names = new Set(entries.map(entry => entry.name.toLowerCase()));
    let copy = base + " copy";
    for (let n = 2; names.has(copy.toLowerCase()); n++) copy = base + " copy " + n;
    return copy;
  }

  function save(copy) {
    if (!name.trim()) return;
    run(async () => {
      const next = copy && name.trim() === projectName ? uniqueCopy(name.trim()) : name.trim();
      if (await onSave(next, copy) === false) return;
      await tick();
      entries = await listProjects();
      name = projectName || next;
      search = "";
      message = "Saved “" + name + "” in this browser.";
    });
  }

  async function read(id) {
    const record = await loadProject(id);
    if (!record) {
      entries = await listProjects();
      throw new Error("That project is no longer available.");
    }
    return record;
  }

  function open(id) {
    run(async () => {
      if (await onBeforeOpen?.() === false) return;
      const record = await read(id);
      if (await onOpen(record) === false) return;
      await activateProject(id);
      dialog.close();
    });
  }

  function duplicate(id) {
    run(async () => {
      const record = await read(id);
      const copy = uniqueCopy(record.name);
      await saveProject({ ...record, id: newProjectId(), name: copy }, false);
      entries = await listProjects();
      search = "";
      message = "Created “" + copy + "”.";
    });
  }

  async function remove(entry) {
    if (!(await confirmation.ask("Delete project?", `“${entry.name}” will be removed from this browser.`, "Delete Project"))) return;
    run(async () => {
      const active = entry.id === projectId;
      if (active && await onBeforeOpen?.() === false) return;
      await deleteProject(entry.id);
      if (active) await onClear();
      entries = await listProjects();
      message = "Deleted “" + entry.name + "”.";
    });
  }
</script>

{#if saveError}
  <span class="warning" role="alert">{saveError}</span>
{:else if status}
  <span class="project-status" role="status">{status}</span>
{/if}
<button type="button" aria-haspopup="dialog" onclick={show} disabled={busy}>My projects</button>

<ConfirmDialog bind:this={confirmation} />
<SavedDialog bind:this={dialog} title="My Projects" description="Save and manage icons in this browser on this device.">
  {#if hasSource}
    <form onsubmit={e => { e.preventDefault(); save(false); }}>
      <label for="icon-project-name">Project name</label>
      <input id="icon-project-name" bind:this={nameInput} type="text" required maxlength="100" bind:value={name} />
      <button type="submit" disabled={busy || !name.trim()}>{current && name.trim() !== projectName ? "Rename" : "Save project"}</button>
      {#if current}<button type="button" disabled={busy || !name.trim()} onclick={() => save(true)}>Duplicate</button>{/if}
    </form>
  {/if}
  {#if problem || saveError}
    <p class="warning" role="alert">{problem || saveError}</p>
  {:else if message}
    <p class="success" role="status">{message}</p>
  {/if}
  {#if entries.length > 5}
    <input type="search" aria-label="Search projects" placeholder="Search projects or filenames" bind:value={search} />
  {/if}
  {#if entries.length}
    <ul aria-label="Saved icons">
      {#each matches as entry (entry.id)}
        <li class="saved-row" class:active={projectId === entry.id}>
          <button type="button" class="open" disabled={busy || entry.id === projectId}
            onclick={() => open(entry.id)} aria-label={(entry.id === projectId ? "Current project " : "Open ") + entry.name}>
            {#if entry.thumbnail}
              <img width="56" height="56" src={entry.thumbnail} alt="" />
            {:else}
              <span class="fallback" style:background={entry.settings.primaryColor}>{entry.name.charAt(0)}</span>
            {/if}
            <span>
              <strong>{entry.name}</strong>
              <small>{entry.id === projectId ? "Current · " : ""}{date.format(entry.updatedAt)}</small>
              <small>{entry.sourceName}</small>
            </span>
          </button>
          <div class="actions">
            {#if entry.id !== projectId}
              <button type="button" disabled={busy} onclick={() => open(entry.id)}>Open</button>
              <button type="button" disabled={busy} aria-label={"Duplicate " + entry.name} onclick={() => duplicate(entry.id)}>Duplicate</button>
            {/if}
            <button type="button" disabled={busy} aria-label={"Delete " + entry.name} class="danger" onclick={() => remove(entry)}>Delete</button>
          </div>
        </li>
      {:else}
        <li>No matching projects.</li>
      {/each}
    </ul>
  {:else if !busy && !problem}
    <p class="empty">{hasSource ? "Save this icon to keep a local project." : "Your saved icons will appear here."}</p>
  {/if}
</SavedDialog>

<style>
  .project-status, .warning { font-size: .8rem; color: var(--muted-ink); overflow-wrap: anywhere; }
  .warning, .danger { color: #ffc18e; }
  .success, li.active strong { color: var(--surface-ui-highlight); }
  .open, .actions { display:flex; align-items:center; gap:.5rem; }
  .actions { flex-wrap:wrap; }
  small { color:var(--muted-ink); }
  ul { list-style:none; padding:0; margin:0; }
  form label { flex-basis: 100%; font-weight: 700; }
  input[type="search"] { width: 100%; margin-block: .6rem; }
  input::placeholder { color: var(--muted-ink); }
  li .open {
    background: none;
    border-color: transparent;
    text-align: left;
    padding: .2rem;
  }
  .open span { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
  small { display: block; font-size: .76rem; font-weight: 500; }
  .open img, .fallback { flex: none; width: 3.5rem; height: 3.5rem; }
  .fallback { display: grid; place-items: center; border-radius: 50%; }
  .actions { justify-content: flex-end; font-size: .8rem; }
  .actions button { padding: .35rem .5rem; font-size: .8rem; }
  @media (max-width: 560px) {
    li { flex-direction: column; align-items: stretch; }
    .open { width:100%; }
    .actions { justify-content: flex-start; }
    .actions button { min-height: 2.2rem; }
  }
</style>
