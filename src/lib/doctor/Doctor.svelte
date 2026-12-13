<script>
	import { onMount,onDestroy,tick } from "svelte";
	import { workspace, desktop, receiveProject, goToTool } from "../publishing/session.js";
	import { followSection } from "../utils/sectionNavigation.js";
	import { handoffInput, hasInput, scan, logNames } from "./scan.js";
	import { comparisonFor } from "./findings.js";
	import { sampleInput } from "./sample.js";
	import Inputs from "./Inputs.svelte";
	import Results from "./Results.svelte";
	import Icon from "./Icon.svelte";
	import "../publishing/publish.css";
	import "./doctor.css";

	let { related=undefined } = $props();
	const saved = workspace.doctor || {};
	const section = () => !desktop && new URLSearchParams(location.search).get("section");
	const emptyView = () => ({id:"",group:"",query:"",type:"",hideReviewed:false});
	let current = $state.raw(saved.current);
	let baseline = $state.raw(saved.baseline);
	let views = $state(saved.views || {scan:emptyView(),compare:emptyView()});
	let comparing = $state(section()==="compare" || (!section() && !!saved.comparing));
	let editing = $state(!!section() && section()!=="compare");
	let editingBaseline = $state(false);
	let progress = $state(null);
	let feedback = $state("");
	const inlineNotice = $derived(!!current && /^(Scan complete|Baseline ready)/.test(feedback));
	let failure = $state("");
	let copying = $state("");
	let platform = $state((desktop?.platform || navigator.platform).toLowerCase().includes("mac") || desktop?.platform==="darwin" ? "macOS" : /linux/i.test(desktop?.platform || navigator.platform) ? "Linux" : "Windows");
	const comparison = $derived(comparing ? comparisonFor(baseline,current) : null);
	const busy = $derived(!!progress);
	const samplePair = $derived(current?.input.sample && baseline?.input.sample);
	const mode = $derived(comparing?"compare":"scan");
	const origin = $derived(current?.input.from);
	const toolNames = {builder:".modinfo Builder",packager:".civ5mod Packager",new:"New Upload",update:"Update Existing"};
	const paths = {
		Windows:"%USERPROFILE%\\Documents\\My Games\\Sid Meier's Civilization 5\\Logs",
		macOS:"~/Library/Application Support/Sid Meier's Civilization 5/Logs",
		Linux:"~/.local/share/Aspyr/Sid Meier's Civilization 5/Logs",
	};
	let controller, feedbackTimer, root;
	let reportArea=$state();
	function announce(message) {
		clearTimeout(feedbackTimer);
		feedback=message;
		feedbackTimer=setTimeout(()=>feedback="",3300);
	}
	function toggle(value,write=true) {
		comparing=value;
		editing=editingBaseline=false;
		if (write && !desktop) {
			const url=new URL(location.href);
			if (value) url.searchParams.set("section","compare");
			else url.searchParams.delete("section");
			history.replaceState(history.state,"",url);
		}
	}
	function restoreMode() {
		if (desktop || location.pathname!=="/mod-doctor") return;
		toggle(section()==="compare",false);
		if (section() && !comparing) editing=true;
	}
	function showErrors(err) {
		failure=err?.name==="NotReadableError" || err?.name==="NotFoundError" ?
			"A file changed or is unavailable. Choose the folder, package or log again to refresh it." :
			err?.message || "Unable to scan these files. Try selecting them again.";
	}
	async function run(before,getInput,rescan=false,focus="") {
		if (controller) return;
		controller=new AbortController();
		const {signal}=controller;
		const updateProgress=value=>{ if(!signal.aborted) progress=value; };
		const previous=before ? baseline : current;
		progress={message:"Selecting files…"};
		failure=feedback=copying="";
		try {
			const input=await getInput(signal,updateProgress);
			signal.throwIfAborted();
			const result=await scan(input,signal,updateProgress);
			signal.throwIfAborted();
			const retain=previous && (rescan || previous.input.project && previous.input.project===input.project);
			const ids=new Set(result.findings.map(row=>row.id));
			const reviewed=new Set(retain?[...previous.reviewed].filter(id=>ids.has(id)):[]);
			const snapshot={...result,reviewed};
			if (before) {
				baseline=snapshot;
				editingBaseline=false;
			} else {
				if (!input.sample && baseline?.input.sample && !comparing) baseline=null;
				current=snapshot;
				editing=false;
				if (!retain) views.scan=emptyView();
				if (focus && ids.has(focus)) views.scan.id=focus;
				if (rescan && views.scan.id && !ids.has(views.scan.id)) views.scan=emptyView();
			}
			views.compare=emptyView();
			announce((before ? "Baseline ready" : "Scan complete")+" · "+result.findings.length+(result.findings.length===1?" finding":" findings"));
			if (focus) {
				await tick();
				reportArea?.scrollIntoView({block:"start"});
			}
		} catch (error) {
			if (signal.aborted || error?.name==="AbortError") {
				if (controller?.signal===signal) announce("Scan cancelled");
			} else if (controller?.signal===signal) showErrors(error);
		} finally {
			if (controller?.signal===signal) { controller=null; progress=null; }
		}
	}
	function replace(before,input) {
		if (hasInput(input)) run(before,()=>input);
		else clear(before);
	}
	function clear(before) {
		if (before) {baseline=null;editingBaseline=false;}
		else {
			if (!comparing && baseline?.input.sample) baseline=null;
			current=null;
			editing=false;
			views.scan=emptyView();
		}
		views.compare=emptyView();
		failure=feedback=copying="";
	}
	function pin() {
		baseline=current;
		views.compare=emptyView();
		toggle(true);
		editing=true;
		announce("Baseline saved. Choose the next version or rescan after editing.");
	}
	function swap() {
		[baseline,current]=[current,baseline];
		views.scan=emptyView();
		views.compare=emptyView();
		editing=editingBaseline=false;
	}
	async function sample() {
		await run(false,()=>sampleInput());
		if (current?.input.sample && !baseline && !failure) await run(true,()=>sampleInput(true));
	}
	function mark(row) {
		const before=row.change==="Resolved";
		const snapshot=before?baseline:current;
		const reviewed=new Set(snapshot.reviewed);
		if (reviewed.has(row.id)) reviewed.delete(row.id);
		else reviewed.add(row.id);
		if (before) baseline={...snapshot,reviewed};
		else current={...snapshot,reviewed};
	}
	async function copy(text,label) {
		copying="";
		try { await navigator.clipboard.writeText(text); announce(label+" copied"); }
		catch { copying=text; await tick(); root.querySelector(".manual-copy")?.select(); }
	}
	async function reveal(snapshot,path) {
		const project=snapshot.input.project;
		try {
			const result=project?.kind==="package" && (!path || !snapshot.sources.has(path))
				? await desktop.showUpload(project.path || desktop.filePath(project.file))
				: await desktop.showDoctorFile(snapshot.sources.get(path));
			if (!result.ok) throw new Error(result.message);
		} catch (error) { showErrors(error); }
	}
	export function loadPublishingProject() {
		const project=receiveProject("doctor");
		if (!project) return;
		controller?.abort();
		controller=null;
		toggle(false,false);
		void run(false,()=>handoffInput(project),false,project.findingId);
	}
	onMount(loadPublishingProject);
	// Save before the outgoing page finishes its fade so a quick Back restores it.
	$effect(()=>{
		workspace.doctor={current,baseline,views:$state.snapshot(views),comparing};
	});
	onDestroy(()=>{
		controller?.abort();
		clearTimeout(feedbackTimer);
	});
</script>

<svelte:window onpopstate={restoreMode} />
<section class="publish mod-doctor-page" use:followSection bind:this={root}>
	<header class="pub-head">
		<div class="pub-row">
			<h1>Mod Doctor</h1>
			{#if origin && toolNames[origin]}
				<button class="quiet" disabled={busy} onclick={()=>goToTool(origin,origin==="builder"?"output":origin==="packager"?"package":"")}>Back to {toolNames[origin]}</button>
			{/if}
		</div>
		<div class="pub-row">
			{#if !current}
				<button class="quiet" disabled={busy} onclick={sample}>Try sample scan</button>
			{:else if !comparing && !baseline}
				<button class="quiet" disabled={busy} onclick={pin}>Use current scan as baseline</button>
			{/if}
			<div class="modes pub-row" role="group" aria-label="Report view">
				<button aria-pressed={!comparing} disabled={busy} onclick={()=>toggle(false)}>Scan</button>
				<button data-section="compare" aria-pressed={comparing} disabled={busy} onclick={()=>toggle(true)}><Icon name="compare"/>Compare</button>
			</div>
		</div>
	</header>

	{#if comparing}
		<div class="pub-head">
			<div class="pub-row">
				{#if current}<button disabled={busy} onclick={pin}>{baseline?"Replace baseline with current scan":"Use current scan as baseline"}</button>{/if}
				{#if baseline && current}<button disabled={busy} onclick={swap}><Icon name="swap"/>Swap scans</button>{/if}
			</div>
			{#if baseline}<button class="quiet danger" disabled={busy} onclick={()=>clear(true)}>Clear baseline</button>{/if}
		</div>
	{/if}

	<div class="inputs" class:pair={comparing}>
		{#if comparing}<Inputs snapshot={baseline} baseline compact {busy} {run} update={replace} {reveal} bind:expanded={editingBaseline}/>{/if}
		<Inputs snapshot={current} compact={comparing} {busy} {run} update={replace} {reveal} bind:expanded={editing}/>
	</div>
	{#if progress}
		<div class="pub-card pub-stack">
			<div class="pub-head" role="status">
				<span>{progress.message}{progress.total ? " · "+progress.value+" / "+progress.total : ""}</span>
				<button onclick={()=>controller?.abort()}>Cancel scan</button>
			</div>
			<progress aria-label="Scan progress" max={progress.total||1} value={progress.value}></progress>
		</div>
	{/if}
	{#if failure}
		<div class="pub-card pub-head error" role="alert"><div>{failure}{current||baseline?" Previous results have been kept.":""}</div><button onclick={()=>failure=""}>Dismiss</button></div>
	{/if}
	{#if copying}
		<div class="pub-card pub-stack"><div class="pub-head">Copy the selected text from this field.<button onclick={()=>copying=""}>Close</button></div><textarea class="manual-copy" aria-label="Text to copy" readonly value={copying}></textarea></div>
	{/if}
	{#if feedback && !inlineNotice}<span class="notice" role="status">{feedback}</span>{/if}

	{#if !current || editing || editingBaseline || (comparing && !baseline)}
		<details class="log-guide">
			<summary>Where to find your logs</summary>
			<div class="pub-stack">
				<div class="pub-row">{#each Object.keys(paths) as os}<button aria-pressed={platform===os} onclick={()=>platform=os}>{os}</button>{/each}</div>
				<div class="pub-row"><code>{paths[platform]}</code><button class="quiet" onclick={()=>copy(paths[platform],"Path")}>Copy path</button></div>
				<p>{platform==="macOS"?"In Finder, use Go to Folder.":platform==="Windows"?"Paste the path in File Explorer. If Documents is redirected, start in your Documents folder.":"Paste the path in your file manager. For Proton, look under Documents in the game's Windows prefix."}</p>
				<p>Set <code>LoggingEnabled = 1</code> in the game’s <code>config.ini</code>, then run the mod again. Choose {logNames.join(", ")} from that run.</p>
			</div>
		</details>
	{/if}
	{#if current || (comparing && baseline)}
		<div class="pub-head utility">
			{#if inlineNotice}
				<span class="tone" role="status">{feedback}</span>
			{:else}
				<span class="muted">{comparing && !comparison ? "Add both scans to compare the same types of evidence." : samplePair ? (comparing ? "Sample projects · Select a change to inspect the evidence." : "Sample project · Try Compare to see the previous version.") : "Files stay on this device."}</span>
			{/if}
			{#if current}
				<div class="pub-row">
					{#if !editing && !comparing && !current.input.logs.length}
						<button class="quiet" disabled={busy} onclick={()=>editing=true}>Add game logs</button>
					{/if}
					<button disabled={busy} class="quiet danger" onclick={()=>clear(false)}>Clear current scan</button>
				</div>
			{/if}
		</div>
	{/if}
	{#if current && (!comparing || comparison)}
		<div bind:this={reportArea} class="report-area">
			{#key mode}
				<Results {current} {baseline} {comparison} bind:view={views[mode]} {mark} {copy} {reveal}/>
			{/key}
		</div>
	{/if}
</section>
{@render related?.(current?.analysis)}
