<script>
	import { tick } from "svelte";
	import { severityNames, changes, location, matchingRows } from "./findings.js";
	import { findingText } from "./source.js";
	import { fullReport, summaryText } from "./report.js";
	import Icon from "./Icon.svelte";
	import Diagnosis from "./Diagnosis.svelte";

	let { current, baseline, comparison, view=$bindable(), mark, copy, reveal } = $props();
	const pageSize=10;
	const rows=$derived(comparison ? comparison.rows : current.findings);
	const groups=$derived(comparison ? changes : severityNames);
	const types=$derived([...new Set(rows.flatMap(row=>row.tags))].sort());
	const snapshotFor=row=>row.change==="Resolved"?baseline:current;
	const reviewed=$derived(new Set(rows.filter(row=>snapshotFor(row).reviewed.has(row.id)).map(row=>row.id)));
	const visible=$derived(matchingRows(rows,{...view,reviewed}));
	const selection=$derived(Math.max(0,visible.findIndex(row=>row.id===view.id)));
	const selected=$derived(visible[selection]);
	const page=$derived(Math.floor(selection/pageSize));
	const pageRows=$derived(visible.slice(page*pageSize,(page+1)*pageSize));
	const filtered=$derived(!!(view.group || view.query || view.type || view.hideReviewed));
	const complete=$derived(fullReport(current.analysis,comparison,comparison ? baseline : null,current.projectName,current.skippedFiles,current.scannedTextFileCount));
	let list=$state(), detail=$state();
	let expanded = $state(false);

	function clearFilters() {
		view={group:"",query:"",type:"",hideReviewed:false,id:""};
	}
	async function jump(index,focusList=false) {
		view.id=visible[index].id;
		await tick();
		const target=focusList ? list : detail;
		if (focusList || window.matchMedia("(max-width: 860px)").matches || target.getBoundingClientRect().top < 0) {
			target.focus({preventScroll:true});
			target.scrollIntoView({block:"start"});
			if (focusList) list.querySelector("[aria-current]")?.focus({preventScroll:true});
		}
	}
	function filteredText() {
		return [current.projectName+" · "+visible.length+" of "+rows.length+" findings",
			...current.skippedFiles,...(comparison?.notes||[]),...visible.map(row=>findingText(row))].join("\n\n");
	}
</script>

<div class="pub-stack">
	{#if comparison?.notes.length}
		<div class="pub-card warning">{#each comparison.notes as note}<p>{note}</p>{/each}</div>
	{/if}
	{#if !rows.length}
		<div class="pub-card pub-stack">
			{#if comparison && !comparison.comparable}
				<h2>No matching inputs</h2>
				<p class="muted">Choose two projects or add complete logs of the same kind to both sides.</p>
			{:else}
				<h2 class="pub-row resolved"><Icon name="check"/>{comparison ? "No findings in the compared files" : "No issues detected in scanned content"}</h2>
				<p class="muted">{current.skippedFiles.length ? "Review the coverage notes under Scan details before continuing." : current.input.project ? "Run the mod in Civ V and add the game logs to check for runtime errors." : "Add your mod folder or package to check the project files too."}</p>
			{/if}
		</div>
	{:else}
		<div class="filters pub-head">
			<div class="pub-row" role="group" aria-label={comparison?"Filter by change":"Filter by severity"}>
				<button aria-pressed={!view.group} onclick={()=>view.group=""}>All {rows.length}</button>
				{#each groups as group}
					{@const count=rows.filter(r=>r.level===group || r.change===group).length}
					<button aria-pressed={view.group===group} onclick={()=>view.group=group}>
						{#if !comparison}<span class={"level "+group}><Icon name={group} size={16}/></span>{/if}
						{group}{comparison?"":"s"} {count}
					</button>
				{/each}
			</div>
			<div class="search pub-row">
				<label class="query"><Icon name="search"/><input type="search" aria-label="Search findings" placeholder="File, table, key or message" bind:value={view.query}/></label>
				<select aria-label="Filter by type" bind:value={view.type}>
					<option value="">All types</option>
					{#each types as type}<option value={type}>{type}</option>{/each}
				</select>
			</div>
		</div>

		<div class="browser">
			<section bind:this={list} tabindex="-1" class="pub-card list pub-stack" aria-label="Findings">
				<div class="pub-head">
					<h2>Findings <span class="muted" aria-live="polite">{visible.length}{filtered?" of "+rows.length:""}</span></h2>
					<label class="pub-row muted"><input type="checkbox" bind:checked={view.hideReviewed}/>Hide reviewed{reviewed.size?" ("+reviewed.size+")":""}</label>
				</div>
				{#if filtered}<button class="quiet reset-filter" onclick={clearFilters}>Clear filters</button>{/if}
				{#if pageRows.length}
					<div class="rows">
						{#each pageRows as row,i (row.id)}
							<button class="finding" aria-current={selected.id===row.id?"true":undefined} onclick={()=>jump(page*pageSize+i)}>
								<span class={"level "+row.level} aria-label={row.level}><Icon name={row.level} size={18}/></span>
								<span>
									{#if row.change}<small class:resolved={row.change==="Resolved"}>{row.change}</small>{/if}
									<strong>{row.title}</strong>
									<span class="muted">{location(row.path,row.line,row.partial) || row.category}</span>
								</span>
								<span class="flags">
									{#if row.count>1}<span class="count">×{row.count}</span>{/if}
									{#if reviewed.has(row.id)}<span aria-label="Reviewed" class="tone"><Icon name="check"/></span>{/if}
								</span>
							</button>
						{/each}
					</div>
					{#if visible.length>pageSize}
						<div class="pub-head stepper">
							<button disabled={page===0} onclick={()=>jump((page-1)*pageSize,true)}>Previous page</button>
							<span>{page+1} / {Math.ceil(visible.length/pageSize)}</span>
							<button disabled={(page+1)*pageSize>=visible.length} onclick={()=>jump((page+1)*pageSize,true)}>Next page</button>
						</div>
					{/if}
				{:else}<p class="muted">No findings match these filters.</p>{/if}
			</section>
			{#if selected}
				<section class="pub-stack detail" tabindex="-1" bind:this={detail} aria-label="Finding details">
					{#key selected}
						<Diagnosis first={rows[0]===selected && !comparison} row={selected} snapshot={snapshotFor(selected)} {mark} {copy} {reveal}/>
					{/key}
					<div class="pub-head">
						<button class="quiet return" onclick={()=>jump(selection,true)}>Back to findings</button>
						<div class="pub-row stepper">
							<button aria-label="Previous finding" disabled={!selection} onclick={()=>jump(selection-1)}>‹</button>
							<span aria-live="polite">{selection+1} of {visible.length}</span>
							<button aria-label="Next finding" disabled={selection===visible.length-1} onclick={()=>jump(selection+1)}>›</button>
						</div>
					</div>
				</section>
			{/if}
		</div>
	{/if}
	<div class="pub-card pub-stack">
		<div class="pub-head">
			<button class="quiet" aria-expanded={expanded} onclick={()=>expanded=!expanded}>{expanded ? "Hide full report" : "View full report"}</button>
			<div class="pub-row">
				<button onclick={()=>copy(summaryText(current,rows,comparison),"Summary")}>Copy summary</button>
				{#if filtered && visible.length}<button onclick={()=>copy(filteredText(),"Filtered report")}>Copy filtered ({visible.length})</button>{/if}
				<button class="primary" onclick={()=>copy(complete,"Full report")}><Icon name="copy"/>Copy full report</button>
			</div>
		</div>
		{#if expanded}<textarea aria-label="Full report" rows="16" readonly value={complete}></textarea>{/if}
	</div>
</div>

<style>
	.search {flex:1 1 21rem;max-width:36rem}
	.search select {width:auto;max-width:100%}
	.query {flex:1 1 12rem;display:flex;position:relative;align-items:center}
	.query :global(svg) {position:absolute;left:.7rem;color:var(--pub-muted);pointer-events:none}
	.query input {padding-left:2.15rem}
	.browser {display:grid;grid-template-columns:minmax(18rem,37fr) minmax(0,63fr);gap:1rem;align-items:start}
	.detail,.list {scroll-margin-top:1rem}
	.detail {position:sticky;top:1rem}
	.detail .pub-head {justify-content:flex-end}
	.rows {display:grid;gap:.4rem}
	.rows .finding {text-align:left;align-items:start;justify-content:stretch;display:grid;grid-template-columns:1.2rem minmax(0,1fr) auto;gap:.55rem;padding:.75rem;background:var(--md-field);font-weight:500}
	.finding .level {margin-top:.04rem}
	.finding strong,.finding .muted,.finding small {display:block;overflow-wrap:anywhere}
	.finding .muted {margin-top:.16rem;font-size:.79rem}
	.finding[aria-current] {border-color:var(--md-accent);background:var(--md-tint)}
	.flags {display:grid;gap:.32rem;justify-items:end}
	.count {background:var(--md-tint);border-radius:.4rem;font-size:.76rem;padding:.1rem .36rem}
	.return {display:none}
	.reset-filter {justify-self:start}
	textarea {font: .8rem/1.45 ui-monospace, monospace}
	@media(max-width:860px){
		.browser {grid-template-columns:minmax(0,1fr)}
		.rows {max-height:40vh;overflow:auto;padding:4px}
		.detail {position:static}
		.detail .pub-head {justify-content:space-between}
		.return {display:inline-flex}
	}
</style>
