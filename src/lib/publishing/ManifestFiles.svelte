<script>
	import { tick } from "svelte";
	import { fileKind } from "./scan.js";

	let { files = $bindable([]), actions = $bindable([]), entryPoints = $bindable([]), issues = [] } = $props();

	const actionTypes = ["UpdateDatabase", "UpdateText", "UpdateArt", "ImportFiles", "PlayAudio"];
	const entryTypes = ["InGameUIAddin", "FrontEndUIAddin", "Custom", "Map", "MapScript", "CityViewUIAddin", "DiplomacyUIAddin"];
	const types = ["SQL", "XML", "Lua", "Artwork", "Audio", "Other"];
	const key = path => path.trim().replace(/\\/g, "/").toLowerCase();
	const pageSize = 25;
	let query = $state("");
	let kind = $state("");
	let showHashes = $state(false);
	let checked = $state.raw(new Set());
	let page = $state(0);
	let dragged = $state(-1);
	let destination = $state(-1);
	let announcement = $state("");
	let editing = $state(null);
	let root;

	const term = $derived(key(query));
	const matches = $derived(files.map((row, index) => ({ row, index })).filter(({ row }) =>
		row === editing || ((!kind || fileKind(row.relativePath) === kind) && key(row.relativePath).includes(term))));
	const pages = $derived(Math.ceil(matches.length / pageSize));
	const current = $derived(Math.max(0, Math.min(pages - 1, page)));
	const visible = $derived(matches.slice(current * pageSize, (current + 1) * pageSize));
	const selected = $derived(matches.filter(({ row }) => checked.has(row)));
	const all = $derived(!!matches.length && selected.length === matches.length);
	const rowIssues = $derived.by(() => {
		const map = new Map();
		for (const issue of issues) {
			const id = issue.section + "-" + issue.index;
			if (!map.has(id)) map.set(id, []);
			map.get(id).push(issue);
		}
		return map;
	});

	function resetResults() {
		page = 0;
		editing = null;
		checked = new Set();
	}

	async function focusRow(section, index, field) {
		await tick();
		const row = root?.querySelector('[data-manifest-row="' + section + '-' + index + '"]');
		if (!row) return;
		row.scrollIntoView({ block: "center", behavior: "instant" });
		(row.querySelector(field) ?? row).focus({ preventScroll: true });
	}

	export function reveal(section, index) {
		if (section === "files") {
			resetResults();
			query = kind = "";
			page = Math.floor(index / pageSize);
			if (!/^[a-f\d]{32}$/i.test(files[index]?.md5 || "")) {
				showHashes = true;
				return focusRow(section, index, ".digest");
			}
		}
		return focusRow(section, index, ".path");
	}

	function toggle(row) {
		const next = new Set(checked);
		if (!next.delete(row)) next.add(row);
		checked = next;
	}

	function setImport(row, value) {
		row.import = value;
		row.reason = "";
	}

	function bulkImport(value) {
		const count = selected.length;
		for (const { row } of selected) setImport(row, value);
		announcement = "Updated VFS settings for " + count + " files.";
		checked = new Set();
	}

	function removeFiles(rows) {
		const removed = new Set(rows);
		files = files.filter(row => !removed.has(row));
		const paths = new Set(rows.map(row => key(row.relativePath)));
		for (const row of files) paths.delete(key(row.relativePath));
		const keep = row => !row.reason || !paths.has(key(row.file));
		actions = actions.filter(keep);
		entryPoints = entryPoints.filter(keep);
		checked = new Set();
		announcement = "Removed " + removed.size + " from the manifest. Source files are unchanged.";
	}

	function addFile() {
		resetResults();
		query = kind = "";
		files.push({ relativePath: "", md5: "", import: false });
		showHashes = true;
		page = Math.floor((files.length - 1) / pageSize);
		focusRow("files", files.length - 1, ".path");
	}

	function rename(row, path) {
		const old = key(row.relativePath);
		// A duplicate or empty path has no unambiguous targets to rename.
		if (old && files.filter(f => key(f.relativePath) === old).length === 1) {
			for (const target of [...actions, ...entryPoints]) {
				if (key(target.file) === old) {
					target.file = path;
					target.reason = "";
				}
			}
		}
		row.relativePath = path;
		row.reason = "";
	}

	function addWiring(isAction) {
		const rows = isAction ? actions : entryPoints;
		rows.push(isAction ? { event: "OnModActivated", action: "UpdateDatabase", file: "" }
			: { type: "InGameUIAddin", file: "", name: "", description: "" });
		focusRow(isAction ? "actions" : "entry-points", rows.length - 1, ".path");
	}

	function move(from, to) {
		dragged = destination = -1;
		if (from < 0 || to < 0 || to >= actions.length || from === to) return;
		const [row] = actions.splice(from, 1);
		actions.splice(to, 0, row);
		announcement = "Moved " + (row.file || "action") + " to position " + (to + 1) + ".";
		focusRow("actions", to, from < to ? ".up" : ".down");
	}
</script>

{#snippet notes(section, index)}
	{#each rowIssues.get(section + "-" + index) ?? [] as issue}
		<span class="notice" class:error={issue.severity === "error"}>{issue.message}</span>
	{/each}
{/snippet}

<div class="pub-stack manifest-files" bind:this={root}>
	<section class="pub-card pub-stack" data-section="files" tabindex="-1">
		<div class="pub-head">
			<h2>Files <span class="muted">{files.length}</span></h2>
			<div class="pub-row">
				{#if files.length}
					<button type="button" aria-pressed={showHashes} onclick={() => showHashes = !showHashes}>{showHashes ? "Hide" : "Show"} MD5</button>
				{/if}
				<button type="button" onclick={addFile}>Add file</button>
			</div>
		</div>

		{#if !files.length}
			<p class="muted">Choose a folder to fill the file list and calculate MD5 hashes, or add a path and hash manually.</p>
		{:else}
			<p class="muted">Import into VFS makes a file available by name. Enable it for artwork and Lua includes. Database scripts usually need only an action.</p>
			<div class="filters">
				<input type="search" bind:value={query} oninput={resetResults} aria-label="Search files" placeholder="Search name, folder or extension" />
				<select bind:value={kind} onchange={resetResults} aria-label="Filter by file type">
					<option value="">All file types</option>
					{#each types as label}<option value={label}>{label}</option>{/each}
				</select>
				{#if query || kind}
					<button type="button" onclick={() => { query = kind = ""; resetResults(); }}>Clear filters</button>
				{/if}
			</div>
			<div class="pub-row">
				<label class="tick">
					<input type="checkbox" checked={all} indeterminate={!!selected.length && !all} disabled={!matches.length}
						onchange={() => checked = all ? new Set() : new Set(matches.map(item => item.row))} />
					Select {term || kind ? "matches" : "all"} ({matches.length})
				</label>
				{#if selected.length}
					<button type="button" onclick={() => bulkImport(true)}>Enable VFS</button>
					<button type="button" onclick={() => bulkImport(false)}>Disable VFS</button>
					<button class="danger" type="button" onclick={() => removeFiles(selected.map(item => item.row))}>Remove {selected.length}</button>
				{/if}
			</div>

			<div class="rows">
				{#each visible as { row, index } (index)}
					<div class="item" tabindex="-1" data-manifest-row={"files-" + index}>
						<div class="file-grid">
							<input type="checkbox" aria-label={"Select " + (row.relativePath || "file " + (index + 1))}
								checked={checked.has(row)} onchange={() => toggle(row)} />
							<div class="paths">
								<input class="path" type="text" value={row.relativePath} placeholder="Relative path" spellcheck="false"
									aria-label={"File path " + (index + 1)} onfocus={() => editing = row}
									onblur={() => editing = null} onchange={event => rename(row, event.currentTarget.value)} />
								{#if showHashes}
									<input class="digest" type="text" bind:value={row.md5} placeholder="MD5 hash" spellcheck="false"
										aria-label={"MD5 for " + (row.relativePath || "file " + (index + 1))} />
								{/if}
							</div>
							<label class="tick">
								<input type="checkbox" checked={row.import} onchange={event => setImport(row, event.currentTarget.checked)} />
								Import into VFS
							</label>
							<button type="button" class="danger" aria-label={"Remove file " + (row.relativePath || (index + 1))}
								onclick={() => removeFiles([row])}>Remove</button>
						</div>
						{#if row.reason && /[.](lua|xml)$/i.test(row.relativePath)}
							<span class="why">{row.reason}</span>
						{/if}
						{@render notes("files", index)}
					</div>
				{:else}
					<p class="muted">No files match these filters.</p>
				{/each}
			</div>
			{#if pages > 1}
				<div class="pub-row">
					<button type="button" disabled={!current} onclick={() => page = current - 1}>Previous</button>
					<label class="tick">Page
						<select value={current} onchange={event => page = Number(event.currentTarget.value)}>
							{#each Array(pages) as _, index}<option value={index}>{index + 1}</option>{/each}
						</select>
						of {pages}
					</label>
					<button type="button" disabled={current + 1 >= pages} onclick={() => page = current + 1}>Next</button>
				</div>
			{/if}
		{/if}
	</section>

	<datalist id="modinfo-file-options">
		{#each files as row}
			{#if row.relativePath}<option value={row.relativePath}></option>{/if}
		{/each}
	</datalist>
	{#each ["actions", "entry-points"] as section}
		{@const isAction = section === "actions"}
		{@const rows = isAction ? actions : entryPoints}
		<section class="pub-card pub-stack" data-section={section} tabindex="-1">
			<div class="pub-head">
				<h2>{isAction ? "Actions" : "Entry Points"} <span class="muted">{rows.length}</span></h2>
				<button type="button" onclick={() => addWiring(isAction)}>Add {isAction ? "action" : "entry point"}</button>
			</div>
			<p class="muted">{isAction ? "Actions run in order within each event. Drag a handle or use the arrows to change the order."
				: "Register independent Lua scripts, UI contexts and maps here. Files loaded with include() usually need only VFS."}</p>
			{#if rows.length}
				<div class="rows">
					{#each rows as row, index (index)}
						<div class="item" class:target={isAction && destination === index} tabindex="-1" data-manifest-row={section + "-" + index}
							role="group" aria-label={(isAction ? "Action " : "Entry point ") + (index + 1)}
							ondragover={e => { if (isAction && dragged >= 0) { e.preventDefault(); destination = index; } }}
							ondrop={e => { if (isAction && dragged >= 0) { e.preventDefault(); move(dragged, index); } }}>
							<div class="wire-grid" class:entry={!isAction} oninput={() => row.reason = ""} onchange={() => row.reason = ""}>
								{#if isAction}
									<div class="order">
										<span class="grip" title="Drag to reorder" draggable="true" aria-hidden="true"
											ondragstart={e => { e.dataTransfer.setData("text/plain", String(index + 1)); dragged = index; }}
											ondragend={() => dragged = destination = -1}>⠿ {index + 1}</span>
										<button type="button" class="up" disabled={!index} onclick={() => move(index, index - 1)}
											aria-label={"Move action " + (index + 1) + " up"}>↑</button>
										<button type="button" class="down" disabled={index === rows.length - 1} onclick={() => move(index, index + 1)}
											aria-label={"Move action " + (index + 1) + " down"}>↓</button>
									</div>
									<label>Event<input type="text" bind:value={row.event} /></label>
								{/if}
								<label>{isAction ? "Action" : "Type"}
									{#if isAction}
										<select bind:value={row.action}>
											{#if !actionTypes.includes(row.action)}<option value={row.action}>{row.action}</option>{/if}
											{#each actionTypes as option}<option value={option}>{option}</option>{/each}
										</select>
									{:else}
										<select bind:value={row.type}>
											{#if !entryTypes.includes(row.type)}<option value={row.type}>{row.type}</option>{/if}
											{#each entryTypes as option}<option value={option}>{option}</option>{/each}
										</select>
									{/if}
								</label>
								<label>File<input class="path" type="text" list="modinfo-file-options" bind:value={row.file} spellcheck="false" /></label>
								{#if !isAction}
									<label>Name<input type="text" bind:value={row.name} /></label>
									<label>Description<input type="text" bind:value={row.description} /></label>
								{/if}
								<button type="button" class="danger" aria-label={"Remove " + (isAction ? "action " : "entry point ") + (index + 1)}
									onclick={() => rows.splice(index, 1)}>Remove</button>
							</div>
							{#if row.reason}<span class="why">Suggested · {row.reason}</span>{/if}
							{@render notes(section, index)}
						</div>
					{/each}
				</div>
			{/if}
		</section>
	{/each}
	<span class="announce" role="status">{announcement}</span>
</div>

<style>
	.manifest-files, .rows, .item, .paths, .filters, .wire-grid > label { min-width: 0; }
	.manifest-files { container-type: inline-size; }
	.manifest-files h2 .muted { font-size: .8em; margin-left: .25rem; }
	.filters, .paths, .file-grid, .wire-grid { display: grid; gap: .5rem; align-items: center; }
	.filters { grid-template-columns: minmax(0, 1fr) auto auto; }
	.paths { grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr)); }
	.file-grid { grid-template-columns: auto minmax(0, 1fr) auto auto; }
	.wire-grid { grid-template-columns: auto 1fr 1fr 1.65fr auto; align-items: end; }
	.wire-grid.entry { grid-template-columns: 1fr 1.6fr 1fr 1.2fr auto; }
	.wire-grid label { display: grid; gap: .25rem; }
	.manifest-files .tick, .order, .grip { display: flex; gap: .35rem; align-items: center; }
	.manifest-files .tick { font-weight: 600; white-space: nowrap; }
	.tick select { width: auto; }
	.grip { cursor: grab; user-select: none; padding: .5rem .15rem; white-space: nowrap; }
	.order button { padding-inline: .65rem; }
	.item { padding-block: .6rem; border-top: 1px solid var(--pub-border); }
	.item:focus-within, .item.target { background: color-mix(in srgb, var(--pub-accent) 6%, transparent); }
	.item.target { outline: 2px dashed var(--pub-accent); }
	.digest { font-family: ui-monospace, monospace; font-size: .82rem; }
	.why, .notice { font-size: .82rem; color: var(--pub-muted); overflow-wrap: anywhere; display: block; margin-top: .35rem; }
	.notice { color: var(--pub-warn); }
	.notice.error { color: var(--pub-error); }
	.announce { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	@container (max-width: 62rem) {
		.wire-grid, .wire-grid.entry { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.wire-grid .order { grid-column: 1 / -1; }
		.wire-grid button.danger { justify-self: end; }
	}
	@container (max-width: 42rem) {
		.file-grid { grid-template-columns: auto minmax(0, 1fr) auto; }
		.paths { grid-column: span 2; }
		.file-grid .tick { grid-column: span 2; }
		.filters { grid-template-columns: minmax(0, 1fr) auto; }
	}
	@container (max-width: 31rem) {
		.wire-grid, .wire-grid.entry, .filters { grid-template-columns: minmax(0, 1fr); }
		.item { background: var(--pub-input); border: 1px solid var(--pub-border); border-radius: .7rem; padding: .6rem; }
		.rows { display: grid; gap: .6rem; }
		.file-grid { column-gap: .3rem; }
		.file-grid .tick { font-size: .77rem; }
		.file-grid button { font-size: .8rem; padding-inline: .5rem; }
	}
</style>
