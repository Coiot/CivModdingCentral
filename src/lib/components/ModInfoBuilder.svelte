<script>
	import Toast from "./Toast.svelte";
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import UndoRedoIcon from "./UndoRedoIcon.svelte";
	import { onMount, onDestroy, untrack } from "svelte";
	import ToolCompanionPanel from "./ToolCompanionPanel.svelte";
	import ManifestFiles from "../publishing/ManifestFiles.svelte";
	import ManifestProperties from "../publishing/ManifestProperties.svelte";
	import ManifestLinks from "../publishing/ManifestLinks.svelte";
	import XmlOutput from "../publishing/XmlOutput.svelte";
	import { followSection } from "../utils/sectionNavigation.js";
	import { pickEntries, dropEntries, formatBytes } from "../publishing/files.js";
	import { workspace, receiveProject, sendProject, goToTool, desktop } from "../publishing/session.js";
	import { scanFiles, mergeScan, summarizeScan } from "../publishing/scan.js";
	import { companionTools, blankManifest, buildManifest, parseManifest, checkManifest, outputName } from "../publishing/manifest.js";
	import "../publishing/publish.css";

	const draftKey = "cmc.modinfo.draft.v1";
	const incoming = receiveProject("builder");
	const prior = workspace.builder;
	let restored = false;
	function loadDraft() {
		if (prior) return prior.current;
		try {
			const saved = JSON.parse(localStorage.getItem(draftKey));
			if (saved?.model) {
				const draft = JSON.parse(saved.model);
				checkManifest(draft, saved.scan);
				buildManifest(draft);
				restored = true;
				return saved;
			}
		} catch { /* Storage can be disabled or the previous draft incomplete. */ }
		return { model:JSON.stringify(blankManifest()), scan:null };
	}

	let current = {project:null, differences:null, ...loadDraft()};
	let model = $state(JSON.parse(current.model));
	let project = $state.raw(current.project ?? null);
	let scan = $state.raw(current.scan);
	let differences = $state.raw(current.differences ?? null);
	let previous = $state.raw(prior?.previous ?? []);
	let next = $state.raw(prior?.next ?? []);
	let autosave = $state(restored ? "Draft restored" : "Autosave on");
	let pending = $state.raw(null);
	let selected = $state("");
	let reading = $state(false);
	let saving = $state(false);
	let dragOver = $state(false);
	let progress = $state(null);
	let failure = $state("");
	let actionHeight = $state(0);
	let status = $state(null);
	let active = $state("source");
	let root, fileEditor, propertiesEditor, nav, folderInput, manifestInput, resetDialog, controller;
	let draftTimer, lastEdit, editTime = 0;
	const busy = $derived(reading || saving);
	const issues = $derived(checkManifest(model, project ? scan : null));
	const starting = $derived(!project && !scan && !model.originalXml && !model.files.length && !model.properties.name && !model.actions.length &&
		!model.entryPoints.length && !model.dependencies.length && !model.references.length && !model.filename && issues.length === 2);
	const errors = $derived(issues.filter(item => item.severity === "error").length);
	const warnings = $derived(issues.length - errors);
	const filename = $derived(outputName(model));
	const xml = $derived(buildManifest(model));
	const size = $derived(project?.entries.reduce((sum,row) => sum + row.file.size,0));
	const ready = $derived(!errors && !busy && !pending);
	const sections = $derived([
		["source","Source"], ["properties","Properties"], ["files","Files",model.files.length],
		["actions","Actions",model.actions.length], ["entry-points","Entry points",model.entryPoints.length],
		["dependencies","Dependencies",model.dependencies.length], ["references","References",model.references.length],
		["output","Output"],
	]);
	const checks = $derived(starting ? "Start with a folder" : errors ? errors + (errors === 1 ? " error" : " errors")
		: warnings ? warnings + (warnings === 1 ? " warning" : " warnings") : "Ready to save");

	function announce(text, kind = "success") {
		status = { text, kind };
	}

	// History keeps file handles by reference in memory. The draft stores only
	// manifest text and the last scan's suggestions, never the selected files.
	function persist() {
		clearTimeout(draftTimer);
		try {
			localStorage.setItem(draftKey, JSON.stringify({model:current.model,scan:current.scan}));
			autosave = "Draft saved";
		} catch {
			autosave = "Draft in memory only";
		}
	}

	function record(snapshot) {
		if (snapshot.model === current.model && snapshot.project === current.project && snapshot.scan === current.scan) return;
		const target = document.activeElement;
		const now = Date.now();
		const editing = target?.matches('textarea,input:not([type=checkbox],[type=radio],[type=file])');
		if (!editing || target !== lastEdit || now - editTime > 700 || current.project !== snapshot.project) {
			previous = [...previous.slice(-24), current];
		}
		next = [];
		lastEdit = editing ? target : null;
		editTime = now;
		current = snapshot;
		clearTimeout(draftTimer);
		autosave = "Saving draft…";
		draftTimer = setTimeout(persist, 400);
	}
	$effect(() => {
		const snapshot = {model:JSON.stringify(model),project,scan,differences};
		untrack(() => record(snapshot));
	});

	function travel(redo = false) {
		const stack = redo ? next : previous;
		if (busy || !stack.length) return;
		if (redo) {
			previous = [...previous,current];
			next = next.slice(0,-1);
		} else {
			next = [...next,current];
			previous = previous.slice(0,-1);
		}
		current = stack.at(-1);
		model = JSON.parse(current.model);
		project = current.project ?? null;
		scan = current.scan;
		differences = current.differences ?? null;
		lastEdit = pending = null;
		failure = "";
		persist();
		announce(redo ? "Change restored" : "Change undone");
	}

	function reset() {
		resetDialog.close();
		model = blankManifest();
		pending = project = differences = scan = null;
		failure = "";
		announce("Project reset. Undo to restore it.");
		goToTool("builder","source");
	}

	function jump(issue) {
		const {section,index,field} = issue;
		if (section === "properties") return propertiesEditor.reveal(field);
		if (index != null && ["files","actions","entry-points"].includes(section)) return fileEditor.reveal(section,index);
		const panel = root.querySelector('[data-section="' + section + '"]');
		const row = index == null ? panel : panel.querySelector('[data-row="' + index + '"]');
		const target = row?.querySelector('[data-field="' + field + '"]') ?? row ?? panel;
		target?.scrollIntoView({block:"center"});
		target?.focus({preventScroll:true});
	}

	function trackSection() {
		if (!root || !nav) return;
		const items = Array.from(root.querySelectorAll("[data-section]"));
		const threshold = nav.getBoundingClientRect().bottom + 32;
		const last = items.at(-1);
		const atOutput = last && last.getBoundingClientRect().top < innerHeight * .55 &&
			(document.activeElement === last || window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2);
		const section = atOutput ? "output" : items.findLast(item => item.getBoundingClientRect().top < threshold)?.dataset.section || "source";
		if (section === active) return;
		active = section;
		const tab = nav.querySelector('[data-tab="' + section + '"]');
		if (tab && (tab.offsetLeft < nav.scrollLeft || tab.offsetLeft + tab.offsetWidth > nav.scrollLeft + nav.clientWidth)) {
			nav.scrollLeft = tab.offsetLeft - 12;
		}
	}
	function shortcut(event) {
		if (event.target !== document.body && !root?.contains(event.target)) return;
		if (!(event.metaKey || event.ctrlKey) || event.altKey || event.defaultPrevented || resetDialog.open) return;
		const key = event.key.toLowerCase();
		if (key === "s") {
			event.preventDefault();
			if (ready) save();
			else if (errors) jump(issues[0]);
		}
		if (key === "z" || key === "y") {
			event.preventDefault();
			travel(key === "y" || event.shiftKey);
		}
	}

	async function readSource(value, fromPackager = false) {
		if (busy) return;
		failure = "";
		reading = true;
		progress = null;
		controller = new AbortController();
		const {signal} = controller;
		try {
			const source = await value;
			signal.throwIfAborted();
			if (!source.entries.length) throw new Error("Choose a folder containing mod files.");
			const manifests = source.entries.filter(entry => !entry.path.includes("/") && /\.modinfo$/i.test(entry.path));
			if (source.entries.length === 1 && manifests.length === 1 && !fromPackager) {
				if (project) {
					pending = {source:project,manifests,importOnly:true};
					selected = manifests[0].path;
				} else await applySource(null,manifests[0],"import",signal);
				return;
			}
			const differentFolder = project && project.name !== source.name;
			if (!fromPackager && (manifests.length || differentFolder || (model.files.length && !scan && !model.originalXml))) {
				pending = { source, manifests };
				selected = manifests[0]?.path || "";
				return;
			}
			if (fromPackager && manifests.length > 1) {
				pending = { source,manifests };
				selected = manifests[0].path;
				return;
			}
			await applySource(source, fromPackager ? manifests[0] : null,
				fromPackager ? (manifests.length ? "import" : "new") : "merge", signal);
		} catch (err) {
			if (signal.aborted) announce("Scan canceled", "warning");
			else failure = err.message || "Could not read the folder. Select the source again.";
		} finally {
			reading = false;
			progress = null;
		}
	}

	async function choose(mode) {
		failure = "";
		reading = true;
		controller = new AbortController();
		const {signal} = controller;
		try {
			const source = mode === "detach" ? null : pending.source;
			await applySource(source,pending.manifests.find(m => m.path === selected),mode === "detach" ? "import" : mode,signal);
		} catch (err) {
			if (signal.aborted) announce("Scan canceled", "warning");
			else failure = err.message;
		} finally {
			progress = null;
			reading = false;
		}
	}

	async function applySource(source, entry, mode, signal) {
		let base = mode === "merge" ? model : blankManifest();
		if (mode === "import") {
			try {
				base = parseManifest(await entry.file.text());
				base.filename = entry.path;
			} catch (error) {
				if (source && !pending) {
					pending = {source, manifests:source.entries.filter(e => !e.path.includes("/") && /\.modinfo$/i.test(e.path))};
					selected = entry.path;
				}
				throw error;
			}
		}
		signal.throwIfAborted();
		let result = null;
		let changes = null;
		if (source) {
			result = await scanFiles(source.entries, { signal, includePaths:base.files.map(row => row.relativePath),
				onProgress:(done,total,path) => progress = {done,total,path} });
			signal.throwIfAborted();
			changes = summarizeScan(base,result);
			base = {...base,...mergeScan(base,result,mode === "merge" ? scan : null)};
			if (!base.properties.name.trim()) base.properties.name = source.name;
		}
		model = base;
		project = source;
		scan = result;
		differences = changes;
		pending = null;
		announce(source ? "Scanned " + result.files.length + (result.files.length === 1 ? " file" : " files") : "Imported " + entry.path);
	}

	function select(input) {
		if (!input.files.length) return;
		const source = pickEntries(input.files);
		input.value = "";
		readSource(source);
	}

	function handoff(tool) {
		if (!project || busy || pending) return;
		const wanted = new Set(model.files.map(row => row.relativePath.trim().replace(/\\/g,"/")));
		const entries = project.entries.filter(({path}) => !/\.modinfo$/i.test(path));
		// Keep unlisted files available for review, with only listed assets selected by default.
		const excluded = new Set(entries.flatMap(({path},i) => wanted.has(path) ? [] : [i+1]));
		entries.unshift({path:filename,file:new File([xml],filename,{type:"application/xml"})});
		sendProject(tool, {name:project.name, entries, excluded, from:"builder"});
	}

	async function copyXml() {
		try {
			await navigator.clipboard.writeText(xml);
			announce("XML copied");
		} catch {
			announce("Clipboard unavailable. Select the text in XML preview.", "warning");
		}
	}

	async function save() {
		if (!ready) return;
		saving = true;
		try {
			const text = xml;
			const name = filename;
			if (desktop) {
				const outputFilePath = await desktop.pickModinfoSavePath(name);
				if (!outputFilePath) return;
				const result = await desktop.saveModinfoFile({outputFilePath,xml:text});
				if (!result.ok) throw new Error(result.message);
				announce("Saved " + result.data.outputFilePath);
			} else {
				const link = document.createElement("a");
				link.href = URL.createObjectURL(new Blob([text],{type:"application/xml"}));
				link.download = name;
				link.click();
				setTimeout(() => URL.revokeObjectURL(link.href),1000);
				announce("Downloaded " + name);
			}
		} catch (err) {
			failure = err.message;
			goToTool("builder","source");
		} finally { saving = false; }
	}

	onMount(() => {
		if (incoming) readSource(incoming,true);
		window.addEventListener("pagehide",persist);
		return () => window.removeEventListener("pagehide",persist);
	});
	onDestroy(() => {
		controller?.abort();
		if (draftTimer) persist();
		workspace.builder = {current,previous,next};
	});
</script>

<svelte:window onkeydown={shortcut} onscroll={trackSection} onresize={trackSection} />

<div class="publish builder" bind:this={root} use:followSection>
	<header class="pub-hero">
		<div class="page-header">
			<h1>.modinfo Builder</h1>
			<p>Scan your mod folder, review how files load and build the manifest for Civ V.</p>
		</div>
		<div class="pub-row">
			<span class="muted">{autosave}</span>
			<button disabled={!previous.length || busy} onclick={() => travel()} title="Undo (Ctrl or ⌘ Z)"><UndoRedoIcon /> Undo</button>
			<button disabled={!next.length || busy} onclick={() => travel(true)} title="Redo (Ctrl or ⌘ Shift Z)"><UndoRedoIcon redo /> Redo</button>
			<button disabled={busy} onclick={() => resetDialog.showModal()}>Reset project</button>
		</div>
	</header>

	<dialog bind:this={resetDialog} aria-labelledby="reset-title">
		<div class="pub-stack">
			<h2 id="reset-title">Reset this project?</h2>
			<p>This clears the current draft and detaches the folder. Your source files will stay unchanged.</p>
			<div class="pub-row">
				<button onclick={() => resetDialog.close()}>Cancel</button>
				<button class="danger" onclick={reset}>Reset project</button>
			</div>
		</div>
	</dialog>

	<nav aria-label="Manifest sections" bind:this={nav}>
		{#each sections as [id,label,count]}
			<button data-tab={id} aria-current={active === id ? "location" : undefined} onclick={() => goToTool("builder",id)}>
				{label}{#if count != null} <small>{count}</small>{/if}
			</button>
		{/each}
	</nav>

	<section data-section="source" tabindex="-1" class="pub-card pub-stack">
		<div class="pub-head">
			<h2>Source</h2>
			<span class="muted">Your files stay on this device.</span>
		</div>
		<input type="file" hidden bind:this={folderInput} webkitdirectory multiple onchange={() => select(folderInput)} />
		<input type="file" hidden bind:this={manifestInput} accept=".modinfo" onchange={() => select(manifestInput)} />
		<!-- svelte-ignore a11y_no_static_element_interactions (the two buttons provide keyboard equivalents) -->
		<div class="drop pub-head" class:dragOver
			ondragover={event => { event.preventDefault(); dragOver = true; }}
			ondragleave={() => dragOver = false}
			ondrop={event => { event.preventDefault(); dragOver = false; if (!busy) readSource(dropEntries(event.dataTransfer)); }}>
			<div>
				{#if project}
					<strong>{project.name}</strong>
					<p class="muted">{project.entries.length} source {project.entries.length === 1 ? "file" : "files"} · {formatBytes(size)} · Select the folder again to detect changes on disk.</p>
				{:else if model.originalXml || scan}
					<strong>{filename}</strong>
					<p class="muted">Select the source folder to verify files and continue to Packager.</p>
				{:else}
					<strong>Drop a mod folder or .modinfo here</strong>
					<p class="muted">Scanning adds files, calculates MD5 hashes and suggests how to load them.</p>
				{/if}
			</div>
			<div class="pub-row">
				<button class="primary" disabled={busy} onclick={() => folderInput.click()}>{project || scan ? "Rescan folder" : "Choose folder"}</button>
				<button disabled={busy} onclick={() => manifestInput.click()}>Import .modinfo</button>
			</div>
		</div>
		{#if pending && !reading}
			<div class="pub-stack prompt">
				{#if pending.importOnly}
					<strong>Import {selected} and scan {pending.source.name}?</strong>
					<p class="muted">Choose whether to verify files in the attached folder or open just the manifest.</p>
				{:else if pending.manifests.length}
					<strong>{pending.manifests.length === 1 ? "Found " + selected : "Choose a manifest to update"}</strong>
					{#if pending.manifests.length > 1}
						<select aria-label="Manifest to update" bind:value={selected}>
							{#each pending.manifests as item}<option value={item.path}>{item.path}</option>{/each}
						</select>
					{/if}
					<p class="muted">Update the existing manifest to keep its ID, version, file settings and load order.</p>
				{:else}
					<strong>Use the current draft for {pending.source.name}?</strong>
				{/if}
				<div class="pub-row">
					{#if pending.importOnly}
						<button class="primary" onclick={() => choose("import")}>Import and rescan</button>
						<button onclick={() => choose("detach")}>Import without folder</button>
					{:else}
						{#if pending.manifests.length}
							<button class="primary" onclick={() => choose("import")}>Update existing</button>
						{/if}
						{#if model.files.length || model.properties.name || model.originalXml}
							<button class:primary={!pending.manifests.length} onclick={() => choose("merge")}>Keep current edits and rescan</button>
						{/if}
						<button onclick={() => choose("new")}>Create new manifest</button>
					{/if}
					<button onclick={() => {pending = null; failure = "";}}>Cancel</button>
				</div>
			</div>
		{/if}
		{#if reading}
			<div class="pub-head">
				<span role="status">{progress ? "Scanning " + progress.done + " of " + progress.total + " · " + progress.path : "Reading files…"}</span>
				<button onclick={() => controller.abort()}>Cancel scan</button>
			</div>
			{#if progress}<progress aria-label="Files scanned" value={progress.done} max={progress.total}></progress>{/if}
		{/if}
		{#if failure}<p role="alert">{failure}</p>{/if}
		{#if differences && !pending}
			<details>
				<summary>Scan results · {differences.added.length} added · {differences.changed.length} changed · {differences.removed.length} missing</summary>
				<div class="changes">
					{#each [["added","Added"],["changed","Changed"],["removed","Missing"]] as [key,title]}
						{#if differences[key].length}
							<div><h3>{title}</h3>{#each differences[key] as path}<p class="muted">{path}</p>{/each}</div>
						{/if}
					{/each}
					{#if !Object.values(differences).some(list => list.length)}<p class="muted">All listed files match the scan.</p>{/if}
				</div>
				<p class="muted">Review suggestions in Files, Actions and Entry points. Existing choices take priority. Undo restores the previous scan.</p>
			</details>
		{/if}
	</section>

	<ManifestProperties bind:this={propertiesEditor} bind:model issues={starting ? [] : issues}/>
	<ManifestFiles bind:this={fileEditor} bind:files={model.files} bind:actions={model.actions} bind:entryPoints={model.entryPoints} {issues} />
	<ManifestLinks section="dependencies" bind:rows={model.dependencies} {issues} />
	<ManifestLinks section="references" bind:rows={model.references} {issues} />

	<section data-section="output" tabindex="-1" class="pub-card pub-stack">
		<div class="pub-head">
			<h2>Output</h2>
			<button disabled={!project || busy || !!pending} onclick={() => handoff("doctor")}>Check with Mod Doctor →</button>
		</div>
		<label class="pub-field">Output filename
			<input type="text" data-field="filename" bind:value={model.filename} placeholder={filename} aria-invalid={issues.some(item => item.section === "output")} />
		</label>
		<p class="muted">{project ? "Save this manifest in the root of your mod folder. Packager selects the listed files for you and lets you review the rest." :
			"Attach your mod folder in Source to verify hashes, run Mod Doctor or continue to Packager."}</p>
		{#if issues.length}
			<div class="pub-stack">
				<h3>Manifest checks · {errors} {errors === 1 ? "error" : "errors"} · {warnings} {warnings === 1 ? "warning" : "warnings"}</h3>
				<div class="checks">
					{#each issues as issue}
						<button class:danger={issue.severity === "error"} onclick={() => jump(issue)}>{issue.severity === "error" ? "Fix" : "Review"} · {issue.message} <ArrowUpRight /></button>
					{/each}
				</div>
			</div>
		{:else}
			<p class="success">{project ? "All checks passed." : "Manifest checks passed. File contents have not been verified."}</p>
		{/if}
		<XmlOutput {xml} original={model.originalXml} oncopy={copyXml} />
	</section>

	<div class="actions pub-head" bind:clientHeight={actionHeight} style:--toast-bottom={(actionHeight + 20) + "px"}>
		<div class="pub-row">
			<button class:danger={errors > 0 && !starting && !pending} class:success={!issues.length} onclick={() => goToTool("builder",pending || starting ? "source" : "output")}>
				{pending ? "Choose a manifest" : checks} {#if issues.length}<ArrowUpRight />{:else}✓{/if}
			</button>
			<span class="muted">{filename}</span>
		</div>
		<div class="pub-row">
			<button onclick={copyXml}>Copy XML</button>
			<button class="primary" disabled={!ready} onclick={save} title="Save .modinfo (Ctrl or ⌘ S)">
				{saving ? "Saving…" : desktop ? "Save .modinfo" : "Download .modinfo"}
			</button>
			<button disabled={!ready || !project} onclick={() => handoff("packager")} title={project ? "Review your files and manifest" : "Attach the source folder first"}>Continue to Packager →</button>
		</div>
		<Toast notice={status} />
	</div>
	<ToolCompanionPanel tools={companionTools} />
</div>

<style>
	.builder { overflow-wrap: anywhere; }
	.builder :global([data-section]) { scroll-margin-top: 4.7rem; scroll-margin-bottom: 6rem; }
	.builder :global(:is(input,select,textarea,button,summary)) { scroll-margin-block: 5rem 7rem; }
	nav, .actions { position: sticky; z-index: 6; border: 1px solid var(--pub-border); background: #1e1b1a; padding: .45rem; border-radius: .85rem; box-shadow: 0 5px 18px #0005; }
	nav { top: .35rem; display:flex; gap: .3rem; overflow-x:auto; scrollbar-width:thin; }
	nav button { flex: 1 0 auto; font-weight: 600; white-space: nowrap; background:transparent; border-color:transparent; padding:.55rem .7rem; }
	nav button[aria-current] { background:#473629; color:var(--pub-accent); border-color:#825d3b; }
	small { font-variant-numeric: tabular-nums; margin-left:.17rem; font-size:.8rem; font-weight:500; }
	.actions { bottom:.45rem; padding:.65rem; box-shadow: 0 -3px 18px #0005; }
	.actions span { overflow:hidden; text-overflow:ellipsis; max-width: min(22vw,21rem); white-space:nowrap; }

	.drop, .prompt { padding:1.15rem; border:1px dashed #856447; border-radius:.65rem; background:#1b1816; }
	.drop.dragOver { border-color:var(--pub-accent); background:#392b1f; }
	.prompt { border-style:solid; }
	.drop p { margin-top:.2rem; }
	.drop strong { font-size:1.05rem; }
	.changes { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(14rem,100%),1fr)); gap:.8rem; max-height:14rem; overflow:auto; margin-bottom:.55rem; }
	.checks { display:grid; gap:.35rem; max-height:15rem; overflow:auto; }
	.checks button { text-align:left; color:var(--pub-warn); }
	.checks button.danger, [role=alert] { color:var(--pub-error); }
	.success { color:var(--pub-ok); }
	dialog { width:min(95vw,27rem); background:var(--pub-panel); color:inherit; border:1px solid var(--pub-border); border-radius:.8rem; }
	dialog::backdrop { background:#000a; }
	progress { width:100%; }
	@media(max-width:980px) {
		.actions span { display:none; }
	}
	@media(max-width:720px) {
		.actions { display:grid; grid-template-columns: repeat(2,minmax(0,1fr)); padding:.4rem; gap:.35rem; bottom:0; }
		.actions .pub-row { display: contents; }
		.actions button { padding:.3rem; font-size:.79rem; }
		.builder :global([data-section]) { scroll-margin-bottom: 8rem; }
		.pub-hero .muted { flex-basis:100%; }
		.pub-hero button { font-size:.82rem; padding-inline:.55rem; }
		.drop { padding:.85rem; gap:.85rem; }
	}
</style>
