<script>
	import { desktop } from "../publishing/session.js";
	import { formatBytes } from "../publishing/files.js";
	import { canPick, chooseSource, dropSource, emptyInput, logNames, mergeFiles, refreshInput } from "./scan.js";
	import Icon from "./Icon.svelte";

	let { snapshot, baseline=false, compact=false, busy, run, update, reveal, expanded=$bindable(false) } = $props();
	let folderInput, packageInput, logInput;
	let over = $state("");
	const input = $derived(snapshot?.input || emptyInput());
	const project = $derived(input.project);
	const replaceInput = $derived(input.sample ? emptyInput() : input);
	const title = $derived(baseline ? "Baseline" : "Current");
	const source = $derived(snapshot?.projectName || "Select a mod or logs");
	const files = $derived(snapshot ? snapshot.records.length - snapshot.analysis.overview.logFiles : 0);
	const fileLabel = $derived(files + (files===1 ? " project file" : " project files"));
	const totalBytes = $derived(project?.file?.size ?? snapshot?.records.reduce((total,r)=>total+(r.size||0),0));
	const visible = $derived(!snapshot || expanded);
	const fromArchive = $derived(project?.kind==="package");
	const platform = desktop?.platform==="darwin" ? "Finder" : desktop?.platform==="win32" ? "Explorer" : "folder";

	function choose(kind) {
		const fallback = {folder:folderInput,package:packageInput,logs:logInput}[kind];
		if (!canPick(kind)) { fallback.click(); return; }
		run(baseline, (signal,progress)=>chooseSource(kind,replaceInput,signal,progress));
	}
	function select(event,kind) {
		const list=Array.from(event.currentTarget.files);
		event.currentTarget.value="";
		if (list.length) run(baseline,()=>mergeFiles(replaceInput,list,kind));
	}
	function hover(event,zone) {
		event.preventDefault();
		if (!busy) over=zone;
	}
	function drop(event) {
		event.preventDefault();
		over="";
		const data=event.dataTransfer;
		run(baseline,(signal,progress)=>dropSource(data,replaceInput,signal,progress));
	}
	function removeLog(log) {
		update(baseline,{...input, logs:input.logs.filter(l=>l!==log)});
	}
</script>

<section class="pub-card source-panel" class:compact aria-label={title+" scan inputs"}>
	<input bind:this={folderInput} aria-label={title+" folder"} type="file" webkitdirectory multiple hidden onchange={e=>select(e,"folder")} />
	<input bind:this={packageInput} aria-label={title+" package"} type="file" accept=".civ5mod" hidden onchange={e=>select(e,"package")} />
	<input bind:this={logInput} aria-label={title+" logs"} type="file" multiple accept=".log,text/plain" hidden onchange={e=>select(e,"logs")} />
	{#if snapshot}
		<div class="pub-head">
			<div class="summary">
				<div class="tile"><Icon name={fromArchive ? "package" : project ? "folder" : "log"} size={22}/></div>
				<div>
					{#if compact}<strong class="tone">{title}</strong>{/if}
					<h2>{source}{input.sample ? " · Sample" : ""}</h2>
					<div class="muted">{[files && fileLabel, ...snapshot.analysis.logTriage.logNames.map(n=>logNames.find(l=>l.toLowerCase()===n) || n)].filter(Boolean).join(" · ")}</div>
				</div>
			</div>
			<div class="pub-row">
				<button disabled={busy} aria-expanded={expanded} onclick={()=>expanded=!expanded}>{expanded ? "Hide scan details" : "Scan details"}</button>
				<button aria-label={"Rescan "+title.toLowerCase()} disabled={busy} onclick={()=>run(baseline,(signal,progress)=>refreshInput(input,signal,progress),true)}><Icon name="rescan"/> Rescan</button>
			</div>
		</div>
	{:else}
		<div class="pub-head"><h2>{compact ? title : "Scan a mod or its logs"}</h2><span class="muted">Scanned locally</span></div>
	{/if}
	{#if visible}
		{#if input.sample}<p class="muted">Choosing your own files starts a separate scan and removes the sample files.</p>{/if}
		<div class="drop-pair">
			<div class="drop" class:dragging={over==="files"} role="group" aria-label={title+" mod drop area"}
				ondragover={e=>hover(e,"files")} ondragleave={()=>over=""} ondrop={drop}>
				<div class="summary">
					<div class="tile"><Icon name={fromArchive?"package":"folder"} size={22}/></div>
					<div>
						<h3>{project?.name || "Mod folder or package"}</h3>
						<p class="muted">{project ? fileLabel : "Drop a folder containing .modinfo or a .civ5mod file."}</p>
					</div>
				</div>
				<div class="pub-row">
					<button class:primary={!project} data-section={!baseline ? "folder" : undefined} disabled={busy} onclick={()=>choose("folder")}>{project ? "Replace with folder" : "Choose folder"}</button>
					<button data-section={!baseline ? "package" : undefined} disabled={busy} onclick={()=>choose("package")}>{project ? "Replace with package" : "Choose package"}</button>
					{#if project}
						<button class="quiet danger" disabled={busy} onclick={()=>update(baseline,{...emptyInput(),logs:input.logs})}>Remove</button>
						{#if desktop && fromArchive}<button class="quiet" onclick={()=>reveal(snapshot)}>Show in {platform}</button>{/if}
					{/if}
				</div>
			</div>
			<div class="drop" class:dragging={over==="logs"} role="group" aria-label={title+" log drop area"}
				ondragover={e=>hover(e,"logs")} ondragleave={()=>over=""} ondrop={drop}>
				<div class="summary">
					<div class="tile"><Icon name="log" size={22}/></div>
					<div><h3>Game logs</h3><p class="muted">Drop logs from one run. A log with the same name replaces the previous one.</p></div>
				</div>
				{#each input.logs as log}
					<div class="pub-head log">
						<span>{log.file.name} <span class="muted">· {formatBytes(log.file.size)}</span></span>
						<div class="pub-row">
							{#if desktop && snapshot?.sources.has(log.file.name)}<button class="quiet" onclick={()=>reveal(snapshot,log.file.name)}>Show in {platform}</button>{/if}
							<button disabled={busy} class="quiet danger" aria-label={"Remove "+log.file.name} onclick={()=>removeLog(log)}>Remove</button>
						</div>
					</div>
				{/each}
				<div class="pub-row"><button data-section={!baseline ? "logs" : undefined} disabled={busy} onclick={()=>choose("logs")}>{input.logs.length ? "Add or replace logs" : "Add logs"}</button></div>
			</div>
		</div>
	{/if}
	{#if snapshot && (visible || snapshot.skippedFiles.length)}
		<details class="coverage">
			<summary>Scan coverage <span class="muted">· {snapshot.scannedTextFileCount} text files read{snapshot.skippedFiles.length ? " · "+snapshot.skippedFiles.length+" coverage notes" : ""}</span></summary>
			<div class="pub-stack">
				<p class="muted">{snapshot.records.length} files inventoried{totalBytes ? " · "+formatBytes(totalBytes)+(project?.file?" package":" total") : ""} · {snapshot.analysis.overview.modinfoFiles} manifests · {snapshot.analysis.overview.sqlFiles} SQL · {snapshot.analysis.overview.xmlFiles} XML · {snapshot.analysis.overview.luaFiles} Lua</p>
				{#if snapshot.analysis.overview.detectedEcosystems.length}<p>{snapshot.analysis.overview.detectedEcosystems.map(item=>item.label).join(", ")}</p>{/if}
				{#if snapshot.skippedFiles.length}<ul class="warning">{#each snapshot.skippedFiles as note}<li>{note}</li>{/each}</ul>{/if}
				{#each snapshot.records.filter(item=>item.path.toLowerCase().endsWith(".log")) as log}
					<p class="muted">{log.path} · {formatBytes(log.size)} · {log.partialLog?"Recent lines only":typeof log.text==="string" ? "Read" : "Skipped"}</p>
				{/each}
				{#if snapshot.analysis.overview.rootCauses.length}
					<h3>Likely causes</h3>
					{#each snapshot.analysis.overview.rootCauses as cause}
						<p><strong>{cause.title}</strong> · {cause.copy}</p>
					{/each}
				{/if}
				{#if !input.sample && project?.kind==="folder" && !project.handle}
					<p class="muted">Rescan checks the selected files. Choose the folder again to include new files or refresh an unavailable file.</p>
				{/if}
			</div>
		</details>
	{/if}
</section>

<style>
	.source-panel {display:grid;align-content:start;gap:1rem}
	.summary {display:flex;align-items:center;gap:.85rem}
	.tile {width:2.95rem;aspect-ratio:1;flex:none;display:grid;place-items:center;border-radius:.65rem;background:var(--md-tint);color:var(--md-accent)}
	.drop-pair {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.9rem}
	.compact .drop-pair {grid-template-columns:1fr}
	.drop {border:1px dashed var(--md-line);border-radius:.7rem;background:var(--md-field);padding:1rem;display:grid;gap:.85rem;align-content:space-between}
	.dragging {border-color:var(--md-accent);background:var(--md-tint)}
	.log {padding:.35rem 0;border-top:1px solid var(--md-line);font-size:.85rem}
	.coverage {border-top:1px solid var(--md-line);padding-top:.72rem;font-size:.85rem}
	.coverage span {font-weight:500}
	@media(max-width:780px){ .drop-pair{grid-template-columns:1fr} }
</style>
