<script>
	import ArrowUpRight from "../components/ArrowUpRight.svelte";
	import { desktop, goToTool } from "../publishing/session.js";
	import { isDoctorLog } from "../utils/modDoctorInput.js";
	import { sourceRefs, findingText } from "./source.js";
	import { suggestionFor } from "./findings.js";
	import Evidence from "./Evidence.svelte";
	import Icon from "./Icon.svelte";

	let { row, first, snapshot, mark, copy, reveal } = $props();
	const refs = $derived(sourceRefs(row,snapshot.records));
	const logs = $derived(refs.filter(r=>isDoctorLog(r.path)));
	const sources = $derived(refs.filter(r=>!isDoctorLog(r.path)));
	const correction = $derived(suggestionFor(row));
	const reviewed = $derived(snapshot.reviewed.has(row.id));
	let linkError = $state("");
	async function openTool(tool) {
		linkError="";
		if (tool.section) goToTool("builder",tool.section);
		else {
			try {
				const result=await desktop.openDoctorLink(tool.href);
				if (!result.ok) linkError=result.message;
			} catch { linkError="Unable to open this link in your browser."; }
		}
	}
</script>

<article class="diagnosis pub-card pub-stack" aria-label="Selected finding">
	<div class="pub-head">
		<div class="pub-row">
			<span class={"level "+row.level}><Icon name={row.level}/>{row.level}{first && row.level!=="Note" ? " · Check first" : ""}</span>
			{#if row.change}<strong class:resolved={row.change==="Resolved"}>{row.change}</strong>{/if}
			<span class="muted">{row.certainty}{row.count>1?" · "+row.count+" occurrences":""}</span>
		</div>
		<button class="quiet" aria-pressed={reviewed} onclick={()=>mark(row)}><Icon name="check"/>{reviewed?"Reviewed":"Mark reviewed"}</button>
	</div>
	<h2>{row.title}</h2>
	{#if row.change==="Resolved"}<p class="resolved">This finding only appeared in the baseline. Locations below refer to that scan.</p>{/if}
	{#if row.evidence && row.evidence!==row.title}<p>{row.evidence}</p>{/if}
	<p class="muted">{row.why}</p>
	{#if row.category==="Missing file"}
		<div class="pub-row"><code>{row.path}</code><button class="quiet" onclick={()=>copy(row.path,"Path")}>Copy missing path</button></div>
	{/if}
	{#if logs.length}<Evidence refs={logs} label="Log entry" {row} {snapshot} {copy} {reveal}/>{/if}
	{#if sources.length}
		<Evidence refs={sources} {correction} label={row.log ? "Possible source" : "Source"} {row} {snapshot} {copy} {reveal}/>
	{:else if row.log}
		<p class="muted">{snapshot.input.project?"No matching project line found.":"Add the mod folder or package to look for matching source lines."}</p>
	{/if}
	{#if row.advice.length || correction}
		<section class="advice pub-stack">
			<h3>What to check</h3>
			{#if correction}
				<div class="pub-row">
					<span>{correction.label}</span>
					<code>{correction.from} → <strong class="tone">{correction.value}</strong></code>
					<button class="quiet" onclick={()=>copy(correction.value,"Suggestion")}><Icon name="copy" size={15}/>Copy suggestion</button>
				</div>
			{/if}
			{#each row.advice as tip}<p>{tip}</p>{/each}
		</section>
	{/if}
	<div class="pub-head">
		<div class="pub-row">
			{#each row.tools as tool}
				{#if tool.section || desktop}
					<button onclick={()=>openTool(tool)}>{tool.label}</button>
				{:else}
					<a href={tool.href} target="_blank" rel="noopener noreferrer">{tool.label} <ArrowUpRight /></a>
				{/if}
			{/each}
		</div>
		<button class="quiet" onclick={()=>copy(findingText(row,refs),"Finding")}><Icon name="copy" size={15}/>Copy finding</button>
	</div>
	{#if linkError}<p class="error" role="alert">{linkError}</p>{/if}
</article>

<style>
	.diagnosis h2 {font-size:1.3rem}
	.advice {background:var(--md-tint);padding:.9rem;gap:.48rem;border-radius:.6rem}
	.advice h3, a {color:var(--md-accent)}
	a {font-weight:650;font-size:.88rem;padding:.38rem .2rem}
</style>
