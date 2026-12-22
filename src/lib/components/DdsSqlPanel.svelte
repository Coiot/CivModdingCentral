<script>
	import { onMount } from "svelte";
	import { DDS_SQL_HISTORY_KEY, buildDdsSql, ddsSqlConflicts, groupDdsHistory, mergeDdsHistory, readDdsHistory } from "../utils/ddsSql.js";

	let {
		rows = [], completed = false, batchRows = [], previewRows = [], filename = "",
		onConflicts = () => {},
	} = $props();
	let saved = $state.raw([]);
	let removed = $state.raw([]);
	let query = $state("");
	let message = $state("");
	let storageIssue = $state("");
	let expanded = $state({ current: false, batch: false });

	const currentSql = $derived(buildDdsSql(rows));
	const batchSql = $derived(buildDdsSql(batchRows));
	const savedSql = $derived(buildDdsSql(saved));
	const showBatch = $derived(batchSql && (!completed || currentSql !== batchSql || previewRows.length > rows.length));
	const groups = $derived(groupDdsHistory(saved, query));
	const conflicts = $derived(ddsSqlConflicts(previewRows.length ? previewRows : rows, saved));
	const duplicates = $derived(conflicts.filter(row => row.duplicate));
	const replacements = $derived(conflicts.filter(row => row.replaces));
	const base = $derived(filename.replace(/\.(png|zip|dds|sql)$/i, "").replace(/[^a-z0-9_-]+/gi, "_") || "Atlas");

	$effect(() => { onConflicts(conflicts.length); });

	onMount(() => {
		try {
			saved = readDdsHistory(localStorage.getItem(DDS_SQL_HISTORY_KEY));
		} catch {
			storageIssue = "Couldn’t load saved SQL from this browser.";
		}
	});

	function persist(next) {
		saved = next;
		try {
			localStorage.setItem(DDS_SQL_HISTORY_KEY, JSON.stringify(next));
			storageIssue = "";
		} catch {
			storageIssue = "SQL history is only available in this tab. Download a copy before leaving.";
		}
	}

	export function saveRows(entries) {
		if (entries?.length) persist(mergeDdsHistory(saved, entries));
	}

	function remove(row) {
		removed = row ? [row] : saved;
		persist(row ? saved.filter(entry => entry !== row) : []);
		if (!row) query = "";
		message = "";
	}

	function undoRemove() {
		// A new conversion may have completed since a clear. Keep its registrations.
		persist(mergeDdsHistory(removed, saved));
		removed = [];
		query = "";
		message = "Restored saved SQL.";
	}

	async function copy(sql, label) {
		try {
			await navigator.clipboard.writeText(sql);
			message = label + " copied.";
		} catch {
			message = "Couldn’t use the clipboard. Select and copy the SQL from the preview.";
		}
	}

	function download(sql, name) {
		const link = document.createElement("a");
		const url = URL.createObjectURL(new Blob([sql + "\n"], { type: "application/sql;charset=utf-8" }));
		link.href = url;
		link.download = name + ".sql";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
		message = "Download requested for " + link.download + ".";
	}

	function slots(entries) {
		return groupDdsHistory(entries).map(([atlas, sizes]) =>
			atlas + " (" + sizes.map(row => row.iconSize).join(", ") + " px)").join(", ");
	}
</script>

{#snippet output(id, title, copyLabel, sql, file)}
	<div class="scope">
		<button type="button" class="toggle" aria-expanded={expanded[id]} onclick={() => expanded[id] = !expanded[id]}>
			<span aria-hidden="true">{expanded[id] ? "−" : "+"}</span> {title}
		</button>
		<div class="actions">
			<button type="button" onclick={() => copy(sql, title)}>{copyLabel}</button>
			<button type="button" onclick={() => download(sql, file)}>{id === "batch" ? "Download batch .sql" : "Download .sql"}</button>
		</div>
	</div>
	{#if expanded[id]}
		<textarea aria-label={title} readonly rows="6" value={sql} spellcheck="false"></textarea>
	{/if}
{/snippet}

{#if currentSql || batchSql || saved.length || removed.length || storageIssue || conflicts.length}
	<section class="sql-panel" aria-label="Atlas SQL">
		{#if conflicts.length}
			<div class="conflicts" role="status">
				{#if duplicates.length}
					<p><strong>Duplicate atlas sizes in queue</strong> {slots(duplicates)}</p>
					<p>Rename one export or choose different sizes. Combined SQL uses the last row for each atlas and size.</p>
				{/if}
				{#if replacements.length}
					<p><strong>These sizes will replace saved SQL rows</strong> {slots(replacements)}</p>
				{/if}
			</div>
		{/if}
		{#if currentSql}
			{@render output("current", completed ? "SQL for this export" : "Preview SQL", "Copy SQL for this export", currentSql, base)}
		{/if}
		{#if showBatch}
			{@render output("batch", "Batch SQL for completed exports", "Copy batch SQL", batchSql, "DDS_batch")}
		{/if}
		{#if saved.length || removed.length}
			<details class="dds-history">
				<summary>Saved SQL history ({saved.length})</summary>
				{#if saved.length}
					<div class="scope tools">
						<input type="search" aria-label="Search SQL history" placeholder="Search atlas, file or size" bind:value={query} />
						<div class="actions">
							<button type="button" onclick={() => copy(savedSql, "All saved SQL")}>Copy all saved SQL</button>
							<button type="button" onclick={() => download(savedSql, "DDS_history")}>Download history .sql</button>
							<button type="button" class="clear" onclick={() => remove()}>Clear history</button>
						</div>
					</div>
					<div class="groups">
						{#each groups as [atlas, entries] (atlas)}
							<div class="group">
								<strong>{atlas}</strong>
								{#each entries as entry (entry.iconSize)}
									<div class="entry">
										<span>{entry.iconSize} px</span>
										<span>{entry.filename}</span>
										<span>{entry.iconsPerRow} × {entry.iconsPerColumn}</span>
										<button type="button" aria-label={"Remove " + entry.filename} onclick={() => remove(entry)}>Remove</button>
									</div>
								{/each}
							</div>
						{:else}
							<p>No matching rows. Try a different atlas, filename or size.</p>
						{/each}
					</div>
					<details class="history-code">
						<summary>View all saved SQL</summary>
						<textarea aria-label="Saved SQL" readonly rows="8" value={savedSql} spellcheck="false"></textarea>
					</details>
				{/if}
			</details>
		{/if}
		{#if removed.length}
			<div class="actions undo">
				<span role="status">Removed {removed.length} saved {removed.length === 1 ? "row" : "rows"}.</span>
				<button type="button" onclick={undoRemove}>Undo</button>
			</div>
		{/if}
		{#if message}<p role="status">{message}</p>{/if}
		{#if storageIssue}<p class="conflicts" role="status">{storageIssue}</p>{/if}
	</section>
{/if}

<style>
	.sql-panel {
		display: grid;
		gap: .65rem;
		min-width: 0;
		padding: .8rem 1rem;
		border: 1px solid var(--surface-ui-border);
		border-radius: .85rem;
		background: var(--surface-ui-panel);
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.scope, .actions { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; min-width: 0; }
	.scope { justify-content: space-between; }
	.tools { padding-block: .55rem; }
	input, button, textarea {
		color: var(--ink);
		font: inherit;
		font-size: .875rem;
		background: var(--input-bg);
		border: 1px solid var(--surface-ui-border);
		border-radius: .5rem;
		padding: .5rem .75rem;
		min-width: 0;
	}
	input { field-sizing: fixed; flex: 1 1 13rem; max-width: 24rem; }
	button, summary { cursor: pointer; font-weight: 700; }
	.toggle, summary { text-align: start; padding: .3rem 0; font-size: .95rem; }
	.toggle { border: 0; background: none; }
	.toggle span, strong, .undo button { color: var(--surface-ui-highlight); }
	.toggle span { margin-right: .25rem; }
	details[open] > summary::before { content: "−"; }
	.dds-history:not(:first-child) { border-top: 1px solid var(--surface-ui-border); padding-top: .4rem; }
	.history-code { margin-top: .5rem; }
	.history-code summary { font-size: .85rem; }
	.groups { display: grid; gap: .5rem; max-height: 17rem; overflow-y: auto; padding: .35rem; }
	.group { display: grid; gap: .35rem; font-size: .85rem; }
	.entry {
		display: grid;
		align-items: center;
		grid-template-columns: 4rem minmax(0,1fr) 4rem auto;
		gap: .45rem;
		padding-top: .3rem;
		border-top: 1px solid var(--panel-border);
	}
	.entry span { color: var(--muted-ink); }
	.entry button { padding: .3rem .6rem; font-size: .8rem; }
	.clear { color: #ffb4ac; }
	textarea {
		field-sizing: fixed;
		width: 100%;
		resize: vertical;
		font: .82rem/1.55 ui-monospace, monospace;
	}
	p, .undo { margin: 0; font-size: .85rem; color: var(--muted-ink); }
	.conflicts {
		background: var(--control-bg);
		border-inline-start: 3px solid var(--surface-ui-highlight);
		border-radius: .35rem;
		padding: .6rem .8rem;
	}
	.conflicts p + p { margin-top: .25rem; }
	@media (max-width: 600px) {
		.sql-panel { padding: .7rem; }
		button, input { min-height: 2.55rem; }
		input { font-size: 1rem; max-width: none; }
		.entry { grid-template-columns: 3.5rem minmax(0,1fr) auto; }
		.entry span:nth-child(2) { grid-row: 1 / 3; grid-column: 2; }
		.entry button { grid-row: 1 / 3; grid-column: 3; }
	}
</style>
