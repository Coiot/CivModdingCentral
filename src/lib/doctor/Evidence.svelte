<script>
	import { desktop } from "../publishing/session.js";
	import { contextLines, tokens } from "./source.js";
	import { location } from "./findings.js";
	import Icon from "./Icon.svelte";

	let { refs, label, row, snapshot, copy, reveal, correction=null } = $props();
	let index = $state(0);
	let expanded = $state(false);
	let showingFix = $state(false);
	const ref = $derived(refs[index] || refs[0]);
	const lines = $derived(contextLines(ref,row.token,expanded ? 4 : 0));
	const primary = $derived(lines.find(line=>line.main));
	const suggestion = $derived(correction && primary?.text && !primary.text.includes("…") &&
		primary.text.includes(correction.from) && ["SQL","XML"].includes(ref.lang)
		? primary.text.replace(correction.from,correction.value) : "");
	const packed = $derived(snapshot.input.project?.kind==="package" && !snapshot.sources.has(ref.path));
	const platform = desktop?.platform==="darwin" ? "Finder" : desktop?.platform==="win32" ? "Explorer" : "folder";
</script>

<section class="evidence pub-stack">
	<div class="pub-head">
		<div class="pub-row path">
			<h3>{label}</h3>
			<code>{location(ref.path,ref.line,ref.record?.partialLog)}</code>
			<button class="quiet" aria-label={"Copy path for "+ref.path} title="Copy path" onclick={()=>copy(ref.path,"Path")}><Icon name="copy" size={15}/></button>
		</div>
		{#if refs.length>1}
			<div class="pub-row stepper">
				<button aria-label={"Previous "+label.toLowerCase()} disabled={index===0} onclick={()=>{index--;showingFix=false;}}>‹</button>
				<span aria-live="polite">{index+1} / {refs.length}</span>
				<button aria-label={"Next "+label.toLowerCase()} disabled={index===refs.length-1} onclick={()=>{index++;showingFix=false;}}>›</button>
			</div>
		{/if}
	</div>

	{#if lines.length}
		<div class="source-block">
			{#each lines as line}
				<div class="line" class:main={line.main}>
					<span class="gutter" aria-hidden="true">{line.number || ""}</span>
					<code>{#each tokens(line.text,ref.lang,line.main ? row.token : "") as part}<span class={part.kind}>{part.text}</span>{/each}</code>
				</div>
			{/each}
		</div>
	{/if}
	<div class="pub-row">
			{#if desktop && (packed || snapshot.sources.has(ref.path))}
				<button class="quiet" onclick={()=>reveal(snapshot,ref.path)}>Show {packed?"package ":""}in {platform}</button>
			{/if}
			{#if ref.line && ref.record?.text?.includes("\n")}
				<button class="quiet" aria-expanded={expanded} onclick={()=>expanded=!expanded}>{expanded?"Hide context":"Show context"}</button>
			{/if}
			{#if primary}<button class="quiet" onclick={()=>copy(primary.text,ref.lang==="Log"?"Log entry":"Source line")}><Icon name="copy" size={15}/> {ref.lang==="Log"?"Copy log entry":"Copy line"}</button>{/if}
			{#if suggestion}
				<button class="quiet" aria-expanded={showingFix} onclick={()=>showingFix=!showingFix}>{showingFix?"Hide suggested correction":"Show suggested correction"}</button>
			{/if}
	</div>
	{#if suggestion && showingFix}
		<div class="pub-stack fix">
			<code>{#each tokens(suggestion,ref.lang,correction.value) as part}<span class={part.kind}>{part.text}</span>{/each}</code>
			<div class="pub-head">
				<span class="muted">Use this only if you intended the stock name.</span>
				<button class="quiet" onclick={()=>copy(suggestion,"Corrected line")}>Copy corrected line</button>
			</div>
		</div>
	{/if}
</section>

<style>
	.evidence {gap:.22rem}
	.path {flex-wrap:nowrap}
	.path code {flex:0 1 auto}
	.path button, .path h3 {flex:none}
	.path code {color:var(--pub-muted)}
	.fix {padding:.6rem;background:var(--md-tint);border-radius:.5rem}
	.fix code {white-space:pre-wrap}
	@media(max-width:560px){ .path {flex-wrap:wrap} .path code {flex:1 1 45%} }
	.source-block {background:#121515;border:1px solid var(--md-line);border-radius:.6rem;padding:.45rem 0}
	.line {display:grid;grid-template-columns:minmax(2.8rem,auto) minmax(0,1fr);gap:.6rem;padding:.16rem .6rem .16rem 0;color:#c7cec4;align-items:baseline}
	.line code {white-space:pre-wrap;tab-size:2;color:inherit;overflow-wrap:anywhere}
	.line.main {background:var(--md-tint);color:#fff}
	.gutter {font:.76rem ui-monospace,monospace;color:#a4aa9d;text-align:right;padding-inline:.3rem;user-select:none}
	.match {color:#151b0a;background:var(--md-accent);border-radius:.18rem}
	.keyword {color:#b4cafd}
	.string {color:#fed68d}
	.comment {color:#9ba893}
	.number {color:#c7affe}
</style>
