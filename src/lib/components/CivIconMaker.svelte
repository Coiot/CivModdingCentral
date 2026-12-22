<script>
	import Toast from "./Toast.svelte";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	let confirmation;
	import { onMount, onDestroy, tick } from "svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import { civIconMakerLinks } from "../data/artToolLinks.js";
	import { canvasOf } from "../civIconRendering.js";
	import { imageCanvas, createIconRenderer, alphaTile } from "../civIconRenderer.js";
	import { inspectEmblem, fitEmblem, restoreStockFit, percent, rounded, clamp } from "../utils/civIconLayout.js";
	import { iconExportBase } from "../utils/civIconOutput.js";
	import { clearActive, newProjectId, readLast, saveProject } from "../utils/civIconProjects.js";
	import { sanitizeHexColor } from "../map/pins.js";
	import { syncCivIconPreferences } from "../stores/toolPreferences.js";
	import { clearGalleryImport, galleryImportId, loadGalleryFile } from "../utils/galleryTools.js";
	import CivIconColors from "./CivIconColors.svelte";
	import CivIconPalettes from "./CivIconPalettes.svelte";
	import CivIconSource from "./CivIconSource.svelte";
	import CivIconTransform from "./CivIconTransform.svelte";
	import CivIconPreview from "./CivIconPreview.svelte";
	import CivIconExport from "./CivIconExport.svelte";
	import CivIconProjects from "./CivIconProjects.svelte";

	const defaults = { primaryColor:"#1f4f99", iconColor:"#f4de9a" };
	const renderer = createIconRenderer();
	const galleryRequest = new AbortController();
	let source = $state.raw(null), edit = $state.raw(defaults), original = $state.raw(defaults);
	let reference = $state.raw(null), compare = $state(false), mode = $state("Painted"), hover = $state.raw(null);
	let history = $state.raw([]), index = $state(0), interactive = $state(false);
	let projectId = $state(""), projectName = $state(""), exportName = $state("");
	let lockPrimary = $state(false), lockSymbol = $state(false), snap = $state(false), keepColors = $state(true);
	let ready = $state(false), detailLoss = $state(false), busy = $state(false), loading = $state(true);
	let status = $state(""), saveError = $state(""), problem = $state(""), notice = $state(""), lightingError = $state("");
	let dragging = $state(false), mobileCanvas = $state(), samples = $state();
	let background = $state("Checkerboard"), custom = $state("#375275");
	const previewBackground = $derived(background === "Checkerboard"
		? "repeating-conic-gradient(#28262b 0 25%,#302f34 0 50%) 0 0 / 24px 24px"
		: background === "Custom" ? custom : background === "Light" ? "#e9e9ed" : "#151519");
	let picker = $state(), output = $state(), historyPanel = $state();
	let saveTimer, editTimer, pendingSave, lastSaved, disposed = false;
	const version = $derived(source?.key + JSON.stringify(edit));
	const settled = $derived(history[index] ?? edit);
	const geometry = $derived([source?.key,ready,settled.iconScale,settled.iconOffsetX,settled.iconOffsetY].join("/"));
	const record = $derived(source && projectId ? {
		id:projectId, name:projectName, sourceName:source.name, sourceDataUrl:source.dataUrl,
		settings:{...edit,original,history,index,reference,compare,exportName,lockPrimary,lockSymbol,snap,mode},
	} : null);

	function notify(text, kind = "success") {
		notice = { text, kind };
	}
	function finishEdit() {
		clearTimeout(editTimer);
		interactive = false;
		if (!source || JSON.stringify(edit) === JSON.stringify(history[index])) return;
		// Keep the original fit reachable even after a long editing session.
		let steps = [...history.slice(0,index+1), edit];
		if (steps.length > 51) steps = [steps[0], ...steps.slice(-50)];
		history = steps;
		index = history.length-1;
	}
	function change(patch, continuous=false) {
		if (!source || busy || loading) return;
		if (!continuous) finishEdit();
		edit = {...edit, ...patch};
		hover = null;
		clearTimeout(editTimer);
		if (continuous) {
			interactive = true;
			editTimer = setTimeout(finishEdit,220);
		} else finishEdit();
	}
	function onColors(primaryColor,iconColor,message) {
		change({primaryColor:primaryColor.toLowerCase(),iconColor:iconColor.toLowerCase()},!message);
		if (message) notify(message);
	}
	function goTo(step) {
		finishEdit();
		if (!history[step]) return;
		index = step;
		edit = history[step];
		hover = null;
	}
	function undo() { finishEdit(); goTo(index-1); }
	function redo() { finishEdit(); goTo(index+1); }
	function shortcuts(event) {
		if (event.defaultPrevented || busy || loading || !source || document.querySelector("dialog[open]")) return;
		if (event.key === "Escape") { historyPanel.open = false; return; }
		if (event.target.closest?.('input[type=text],input[type=number],input[type=search],textarea,[contenteditable=true]')) return;
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
			event.preventDefault();
			if (event.shiftKey) redo(); else undo();
		}
	}
	function describe(step, previous) {
		if (!previous) return "Starting point";
		const changes = [];
		if (step.primaryColor !== previous.primaryColor) changes.push("Background "+step.primaryColor.toUpperCase());
		if (step.iconColor !== previous.iconColor) changes.push("Symbol "+step.iconColor.toUpperCase());
		if (step.iconScale !== previous.iconScale) changes.push("Scale "+percent(step.iconScale)+"%");
		if (step.iconOffsetX !== previous.iconOffsetX) changes.push("X "+rounded(step.iconOffsetX));
		if (step.iconOffsetY !== previous.iconOffsetY) changes.push("Y "+rounded(step.iconOffsetY));
		return changes.join(", ");
	}
	function setReference(step) {
		reference = step;
		historyPanel.open = false;
		notify("Reference updated.");
	}
	function historyThumb(canvas,entry) {
		const draw = ({step})=>renderer.thumbnail(canvas,source.canvas,step);
		draw(entry);
		return {update:draw};
	}
	function renderPreview(canvas,primaryColor,iconColor) {
		if (source) renderer.thumbnail(canvas,source.canvas,{...settled,primaryColor,iconColor});
	}
	function reset() {
		change({...defaults,...fitEmblem(source.bounds)});
		snap = lockPrimary = lockSymbol = compare = false;
		mode = "Painted";
		notify("Default colors and fit restored. Undo to restore your previous design.");
	}

	function save(data) {
		clearTimeout(saveTimer);
		if (!data || data === lastSaved) return pendingSave;
		const thumbnail = renderer.thumbnail(canvasOf(96),source.canvas,edit).toDataURL();
		status = "Saving…";
		const request = saveProject({...data,thumbnail}).then(()=>{
			if (data.id === projectId) {
				lastSaved = data;
				saveError = "";
				status = "Saved locally";
			}
			return true;
		},()=>{
			saveError = "Couldn't save locally. Check browser storage or download a PNG.";
			status = "";
			return false;
		});
		pendingSave = request;
		return request;
	}
	function flush() {
		finishEdit();
		return save(record);
	}
	async function saveNamed(name,copy) {
		finishEdit();
		const id = projectId, previous = projectName;
		projectName = name;
		if (copy || !id) projectId = newProjectId();
		if (await save(record) === false) {
			projectName = previous;
			projectId = id;
			return false;
		}
		if (galleryImportId()) clearGalleryImport();
		return true;
	}

	$effect(()=>{
		const data = record;
		if (!data || interactive || loading) return;
		saveTimer = setTimeout(()=>save(data),340);
		return ()=>clearTimeout(saveTimer);
	});
	$effect(()=>{
		if (projectId && source) syncCivIconPreferences({primaryColor:edit.primaryColor,iconColor:edit.iconColor});
	});

	async function decode(url,name) {
		const image = new Image();
		image.src = url;
		try { await image.decode(); } catch { throw new Error("Couldn't read this PNG. Choose another image."); }
		const canvas = imageCanvas(image);
		const bounds = inspectEmblem(canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height));
		return {canvas, bounds, name, key:newProjectId(),dataUrl:url.startsWith("data:") ? url : canvas.toDataURL("image/png")};
	}
	function colors(settings) {
		return {
			primaryColor:sanitizeHexColor(settings?.primaryColor,defaults.primaryColor).toLowerCase(),
			iconColor:sanitizeHexColor(settings?.iconColor,defaults.iconColor).toLowerCase(),
		};
	}
	function show(next, id, name, settings={}) {
		clearTimeout(saveTimer);
		clearTimeout(editTimer);
		renderer.clear();
		if (galleryImportId() && id) clearGalleryImport();
		loading = interactive = detailLoss = false;
		source = next;
		status = id ? "Autosave on" : "Save this preview in My projects to keep it";
		projectId = id;
		projectName = name;
		hover = lastSaved = pendingSave = null;
		problem = notice = saveError = "";
		const fit = fitEmblem(next.bounds);
		const snapshot = state=>({
			...colors(state),
			iconScale:clamp(Number(state?.iconScale)||fit.iconScale,.005,2),
			iconOffsetX:Number.isFinite(state?.iconOffsetX) ? state.iconOffsetX : fit.iconOffsetX,
			iconOffsetY:Number.isFinite(state?.iconOffsetY) ? state.iconOffsetY : fit.iconOffsetY,
		});
		edit = snapshot(settings);
		history = settings.history?.length ? settings.history.map(snapshot) : [edit];
		index = clamp(Number(settings.index)||0,0,history.length-1);
		original = colors(settings.original ?? (settings.suggestionBaseLocked ? {
			primaryColor:settings.suggestionBasePrimary,iconColor:settings.suggestionBaseIcon,
		} : edit));
		reference = snapshot(settings.reference ?? settings.compareReference ?? edit);
		compare = !!(settings.compare ?? settings.compareEnabled);
		mode = settings.mode === "Alpha mask" ? "Alpha mask" : "Painted";
		snap = !!settings.snap;
		lockPrimary = !!settings.lockPrimary;
		lockSymbol = !!settings.lockSymbol;
		exportName = settings.exportName ?? iconExportBase(next.name);
		if (historyPanel) historyPanel.open = false;
		window.scrollTo(0,0);
	}
	async function open(record) {
		const next = await decode(record.sourceDataUrl,record.sourceName);
		if (!disposed) show(next,record.id,record.name,restoreStockFit(next.bounds, record.settings ?? {}));
	}

	async function canLeave() {
		if (!source) return true;
		if (!projectId) return (!interactive && index === 0) || confirmation.ask("Discard preview edits?", "Save this icon in My Projects first if you want to keep your edits.", "Discard Changes", "Keep Editing");
		return await flush() !== false || confirmation.ask("Leave without saving?", "Local saving failed. Leaving this icon will discard your unsaved edits.", "Discard Changes", "Keep Editing");
	}

	async function replace(getSource, preset) {
		if (busy || disposed) return;
		loading = true;
		problem = "";
		try {
			const next = await getSource();
			if (disposed || !await canLeave()) return;
			const chosen = source && keepColors ? edit : preset ?? (source ? defaults : edit);
			show(next,newProjectId(),iconExportBase(next.name),colors(chosen));
		} catch (e) {
			if (!disposed) problem = e.message;
		} finally { loading = false; }
	}
	async function fileSource(file) {
		const header = new DataView(await file.slice(0,8).arrayBuffer());
		if (header.byteLength < 8 || header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a) throw new Error("Choose a PNG with a transparent background.");
		const url = URL.createObjectURL(file);
		try { return await decode(url,file.name); }
		finally { URL.revokeObjectURL(url); }
	}
	function fromFile(file) { return replace(()=>fileSource(file)); }
	function fromStock(preset) { return replace(()=>decode(preset.alphaIconUrl,preset.civName+".png"),preset); }
	function drop(event) {
		dragging = false;
		if (!event.dataTransfer?.files.length) return;
		event.preventDefault();
		if (!busy && !loading && !document.querySelector("dialog[open]")) fromFile(event.dataTransfer.files[0]);
	}
	function clearEditor() {
		clearTimeout(editTimer);
		clearTimeout(saveTimer);
		if (galleryImportId()) clearGalleryImport();
		projectId = projectName = status = saveError = problem = "";
		source = lastSaved = pendingSave = null;
		edit = defaults;
		interactive = false;
		history = [];
		renderer.clear();
	}
	async function close() {
		if (!await canLeave()) return;
		if (source && projectId) {
			try { await clearActive(); } catch { notify("Browser storage unavailable. A previous version may reopen on your next visit.", "warning"); }
		}
		clearEditor();
	}
	async function restore() {
		try {
			const gallery = galleryImportId();
			if (gallery) {
				const {file,entry} = await loadGalleryFile(gallery,galleryRequest.signal,{emblemOnly:true});
				const next = await fileSource(file);
				const {default: presets} = await import("../ui-preview/civilizationPresetData.js");
				if (!disposed) show({...next,name:entry.name+".png"},"",entry.name,colors(presets[entry.gameType]));
			} else {
				const last = await readLast();
				if (last?.sourceDataUrl) await open(last);
				else if (last) edit = colors(last.settings);
			}
		} catch (error) {
			if (!disposed) problem = error.name === "AbortError" ? "" : "Couldn't open the previous icon. "+error.message;
		} finally { loading = false; }
	}
	async function lights() {
		lightingError = "";
		try { await renderer.ready(); ready=true; }
		catch (e) { lightingError=e.message; }
	}
	onMount(()=>{ void lights(); void restore(); });
	onDestroy(()=>{
		disposed = true;
		galleryRequest.abort();
		if (source && projectId) void flush();
		clearTimeout(saveTimer);
		clearTimeout(editTimer);
	});

	function png(canvas) {
		return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error("PNG export failed.")),"image/png"));
	}
	async function renderFiles() {
		const {canvas} = source, snapshot = edit;
		await tick();
		await renderer.ready();
		ready = true;
		lightingError = "";
		const [icon,alpha] = await Promise.all([png(renderer.paint(canvas,snapshot)),png(alphaTile(canvas,snapshot))]);
		return {icon,alpha};
	}
</script>

<ConfirmDialog bind:this={confirmation} />
<svelte:window onkeydown={shortcuts} onpagehide={()=>{if(source && projectId) void flush();}}
	ondragover={e=>{ if(e.dataTransfer?.types.includes("Files")) { e.preventDefault(); dragging=true; } }}
	ondragleave={e=>{if(!e.relatedTarget) dragging=false;}} ondrop={drop}/>

<section class="civ-icon-maker-page themed-controls" class:dragging style:--preview-bg={previewBackground}>
	<header class="top" inert={busy || loading}>
		<div class="heading">
			<h1>Civ Icon Maker</h1>
			{#if source}<span class="project" title={projectName}>{projectName}</span>{/if}
		</div>
		<div class="actions">
			<CivIconProjects {projectId} {projectName} hasSource={!!source} {status} {saveError}
				onOpen={open} onClear={clearEditor} onSave={saveNamed} onBeforeOpen={canLeave}/>
			{#if source}
				<button type="button" onclick={close} title="Close this icon and return to upload">Close</button>
			{/if}
		</div>
	</header>
	{#if !source && !loading}<p class="intro">Create a Civilization V icon and its matching alpha mask from one PNG.</p>{/if}
	{#if problem}<p class="warning" role="alert">{problem}</p>{/if}
	{#if lightingError}
		<div class="warning" role="alert">{lightingError} <button type="button" onclick={lights}>Reload lighting</button></div>
	{/if}
	{#if loading}<p role="status">Loading icon…</p>{/if}
	{#if !loading || source}
		<div class="file" inert={busy || loading}>
			<CivIconSource bind:this={picker} {source} onFile={fromFile} onStock={fromStock} busy={busy || loading} bind:keepColors/>
		</div>
	{/if}

	{#if source}
		<div class="workspace" inert={busy || loading}>
			<section class="panel stage" aria-label="Icon preview">
				{#key source}
					<CivIconPreview {mobileCanvas} {source} {edit} {hover} {renderer} {ready} {reference} {interactive}
						{samples} bind:background bind:custom bind:mode bind:compare bind:detailLoss {snap} onReference={setReference}
						onChange={change} onPreview={()=>output.previewInGame()}/>
				{/key}
			</section>
			<aside class="panel controls" aria-label="Icon controls">
				<div class="actions edit-actions">
					<canvas width="96" height="96" aria-label="Live icon preview" bind:this={mobileCanvas}></canvas>
					<button type="button" disabled={index<=0 && !interactive} onclick={undo} title="Undo (⌘/Ctrl + Z)">Undo</button>
					<button type="button" disabled={index>=history.length-1 || interactive} onclick={redo} title="Redo (⌘/Ctrl + Shift + Z)">Redo</button>
					<button type="button" onclick={reset} class="reset">Reset settings</button>
				</div>
				<details bind:this={historyPanel} class="history">
					<summary>Recent edits <span>({Math.max(0,history.length-1)})</span></summary>
					<div class="steps">
						{#each history as step,i (step)}
							<div class="step">
								<button class="civ-icon-history-step" type="button" aria-current={index===i?"step":undefined} onclick={()=>goTo(i)}>
									<canvas width="56" height="56" use:historyThumb={{step,ready}} aria-hidden="true"></canvas>
									<span>{describe(step,history[i-1])}</span>
									{#if index===i}<strong>Current</strong>{/if}
								</button>
								<button type="button" aria-label={"Use edit "+i+" as reference"} onclick={()=>setReference(step)}
									title="Use for comparison">Set reference</button>
							</div>
						{/each}
					</div>
				</details>
				<CivIconColors primary={edit.primaryColor} symbol={edit.iconColor} {onColors} bind:lockPrimary bind:lockSymbol/>
				<CivIconTransform {edit} bounds={source.bounds} onChange={change} bind:snap {detailLoss} />
			</aside>
		</div>

		<section class="panel sizes" aria-labelledby="sizes-heading">
			<div class="heading">
				<h2 id="sizes-heading">Actual sizes</h2>
				<span>{mode}{hover && mode !== "Alpha mask" ? ", Palette preview" : ""}</span>
			</div>
			<div class="samples" bind:this={samples}>
				{#each [256,128,80,64,45,32] as size}
					<figure>
						<canvas width={size} height={size} aria-label={size+" px "+mode+" sample"}></canvas>
						<figcaption>{size} px</figcaption>
					</figure>
				{/each}
			</div>
		</section>

		<div class="palette-section" inert={busy || loading}>
			{#key source}
				<CivIconPalettes {original} primary={settled.primaryColor} symbol={settled.iconColor} {onColors}
					bind:lockPrimary bind:lockSymbol {renderPreview} version={geometry}
					onHover={(primaryColor,iconColor)=>hover=primaryColor ? {primaryColor,iconColor} : null}/>
			{/key}
		</div>
		<CivIconExport bind:this={output} bind:name={exportName} bind:busy {renderFiles}
			primary={edit.primaryColor} symbol={edit.iconColor} {version} composite={mode!=="Painted"} onNew={()=>picker.choose()}/>
	{/if}
	<Toast {notice} />
	{#if dragging}<div class="drop-overlay">{source ? "Drop a PNG to replace the alpha" : "Drop an alpha PNG here"}</div>{/if}
</section>

<HelpfulLinksPanel ariaLabel="Helpful links for Civ Icon Maker" links={civIconMakerLinks} tone="ui" />

<style>
	.civ-icon-maker-page {
		--accent:var(--surface-ui-highlight); --control-accent:var(--accent); --panel-border:var(--surface-ui-border);
		color:var(--ink); min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:.86rem;
		align-content:start; line-height:1.45; font-size:.9rem;
	}
	:where(.civ-icon-maker-page) :global(:where(button,select,input[type="number"],input[type="text"],input[type="search"])) {
		font:inherit; font-weight:700; line-height:1.35; color:var(--ink); min-width:0;
		background-color:var(--control-bg); border:1px solid var(--panel-border); border-radius:.48rem; padding:.45rem .68rem;
	}
	:where(.civ-icon-maker-page) :global(:where(input[type="number"],input[type="text"],input[type="search"])) { font-weight:500; background-color:var(--input-bg); }
	:where(.civ-icon-maker-page) :global(button) { cursor:pointer; }
	:where(.civ-icon-maker-page) :global(button:disabled) { cursor:default; opacity:.55; }
	.civ-icon-maker-page :global(input) { accent-color:var(--accent); }
	.civ-icon-maker-page :global(h2) { font-size:1rem; margin:0; }
	.top,.heading,.actions { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; min-width:0; }
	.top { justify-content:space-between; gap:.7rem; }
	.heading { gap:.4rem 1rem; }
	.project { max-width:min(21rem,70vw); text-overflow:ellipsis; overflow:hidden; white-space:nowrap; color:var(--muted-ink); font-weight:700; }
	.intro { margin:-.4rem 0 .35rem; color:var(--muted-ink); }
	.actions { font-size:.81rem; }
	.file,.panel { min-width:0; }
	.workspace { display:grid; gap:.9rem; align-items:start; grid-template-columns:minmax(0,1.55fr) minmax(380px,1fr); }
	.panel { padding:1rem; background:var(--surface-ui-panel); border:1px solid var(--panel-border); border-radius:.85rem; box-shadow:0 3px 6px #0002; }
	.stage { position:sticky; top:.4rem; }
	.sizes { container-type:inline-size; }
	.sizes .heading { gap:.7rem; margin-bottom:.65rem; }
	.sizes span { color:var(--muted-ink); font-size:.8rem; }
	.samples { display:grid; grid-template-columns:repeat(6,auto); justify-content:space-evenly; align-items:stretch;
		background:var(--preview-bg); border:1px solid var(--panel-border); border-radius:.7rem;
		overflow:hidden; gap:.75rem .5rem; padding:.45rem 0 .8rem; }
	.samples figure { margin:0; display:grid; align-items:center; justify-items:center; grid-template-rows:1fr auto; gap:.25rem; }
	.samples canvas { display:block; max-width:none; height:auto; }
	.samples figcaption { font-size:.75rem; font-weight:700; font-variant-numeric:tabular-nums;
		color:#fff; background:#151319ce; border-radius:.3rem; padding:.14rem .4rem; white-space:nowrap; }
	@container (max-width:43rem) {
		.samples { grid-template-columns:repeat(4,auto); }
		.samples figure:first-child { grid-row:1/3; }
		.samples figure:nth-child(2) { grid-column:2/4; }
	}
	@container (max-width:31rem) {
		.samples { grid-template-columns:repeat(5,auto); }
		.samples figure:first-child { grid-row:1; grid-column:1/-1; }
		.samples figure:nth-child(2) { grid-column:auto; }
	}
	@container (max-width:27rem) {
		.samples { grid-template-columns:repeat(6,minmax(0,1fr)); gap:.65rem 0; }
		.samples figure { grid-column:span 2; grid-template-columns:minmax(0,1fr); }
		.samples figure:nth-child(2),.samples figure:nth-child(3) { grid-column:span 3; }
	}
	.edit-actions canvas { display:none; }
	.actions > button { padding:.45rem .65rem; font-weight:700; }
	.civ-icon-maker-page :global(details[open] > summary)::before { content:"−"; }
	.controls { display:grid; grid-template-columns:minmax(0,1fr); gap:.8rem; }
	.edit-actions button { padding:.36rem .65rem; font-size:.78rem; }
	.edit-actions .reset { color:var(--muted-ink); margin-left:auto; }
	.history { border-bottom:1px solid var(--panel-border); padding-bottom:.7rem; }
	summary { font-size:.82rem; cursor:pointer; font-weight:750; }
	summary span { color:var(--muted-ink); }
	.steps { margin-top:.5rem; max-height:15rem; overflow:auto; display:flex; flex-direction:column-reverse; gap:.36rem; }
	.step { display:flex; align-items:center; gap:.2rem; }
	.step button { font-size:.73rem; padding:.32rem .42rem; }
	.civ-icon-history-step { display:flex; gap:.45rem; align-items:center; flex:1; text-align:left; }
	.civ-icon-history-step[aria-current] { border-color:var(--accent); }
	.civ-icon-history-step strong { margin-left:auto; color:var(--accent); }
	.civ-icon-history-step canvas { width:2.5rem; height:2.5rem; flex:none; }
	.warning { color:#ffc690; background:var(--surface-ui-panel); border:1px solid var(--panel-border); padding:.66rem .85rem; margin:0; border-radius:.5rem; }
	.drop-overlay { position:fixed; z-index:22; inset:1rem; background:#15131aed; border:2px dashed var(--accent); color:var(--accent);
		border-radius:.8rem; display:grid; place-items:center; font-size:1.2rem; font-weight:900; pointer-events:none; }
	@media (max-width:960px) {
		.workspace { grid-template-columns:minmax(0,1fr); }
		.panel { padding:.8rem; }
		.stage { position:static; }
		.edit-actions { position:sticky; z-index:3; top:0; background:var(--surface-ui-panel); padding:.16rem 0; }
		.edit-actions canvas { display:block; width:clamp(58px,19vw,86px); margin:-.2rem; }
		.edit-actions button { padding:.42rem .36rem; font-size:.73rem; }
		.controls { scroll-margin-top:.5rem; }
		.controls :global(input) { scroll-margin-block:6rem 8rem; }
	}
	@media (max-width:640px) {
		.top { gap:.6rem; }
		.panel { padding:.62rem; }
		.actions { gap:.32rem; }
		.civ-icon-maker-page { gap:.7rem; }

	}
</style>
