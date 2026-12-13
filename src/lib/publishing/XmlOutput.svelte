<script>
	let { xml, original, oncopy } = $props();
	let comparing = $state(false);
	let expanded = $state(false);
	let limit = $state(250);

	// Match lines in source order, ignoring indentation. Index by content to avoid
	// building a quadratic comparison matrix for mods with large file lists.
	function compare(before, after) {
		const old = before.trimEnd().split(/\r?\n/);
		const positions = new Map();
		for (let i = old.length - 1; i >= 0; i--) {
			const key = old[i].trim();
			if (!positions.has(key)) positions.set(key, []);
			positions.get(key).push(i);
		}
		let start = 0;
		const rows = [];
		function removeTo(end) {
			while (start < end) rows.push({ type: "removed", line: old[start++], label: "−" });
		}
		for (const line of after) {
			const candidates = positions.get(line.trim());
			while (candidates?.at(-1) < start) candidates.pop();
			if (candidates?.length) {
				removeTo(candidates.pop());
				start++;
				rows.push({line, label: " "});
			} else rows.push({type:"added", line, label:"+"});
		}
		removeTo(old.length);
		return rows;
	}
	const rows = $derived.by(() => {
		if (!expanded) return [];
		const lines = xml.trimEnd().split("\n");
		return comparing && original ? compare(original, lines) : lines.map((line,i) => ({line,label:String(i+1)}));
	});
</script>

<details bind:open={expanded}>
	<summary>XML preview</summary>
	<div class="pub-head">
		{#if original}
			<label class="pub-row"><input type="checkbox" bind:checked={comparing}/> Compare with imported XML</label>
		{/if}
		{#if comparing && original}
			<span class="muted">+ {rows.filter(row => row.type === 'added').length} added · − {rows.filter(row => row.type === 'removed').length} removed</span>
		{/if}
		<button onclick={oncopy}>Copy XML</button>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard scrolling for long XML) -->
	<pre tabindex="0" aria-label="Generated XML">{#each rows.slice(0,limit) as row}<span class={row.type}><i>{row.label}</i>{#each row.line.split(/(<[^>]*>)/g) as part}{#if part.startsWith("<")}<b>{part}</b>{:else}{part}{/if}{/each}</span>{/each}</pre>
	{#if rows.length > limit}
		<button onclick={() => limit += 500}>Show more lines ({rows.length - limit} left)</button>
	{/if}
</details>

<style>
	pre { margin: .65rem 0 0; padding: .7rem 0; overflow: auto; max-height: 26rem; border-radius: .5rem; background:#151415; tab-size: 2; color: #fff3cd; }
	pre > span { display: block; width: max-content; min-width:100%; padding-inline-end:.8rem; }
	b { font-weight: normal; color:#9bd9ff; }
	i { font-style: normal; user-select: none; display:inline-block; width:4rem; text-align:right; padding-right:1rem; color:#b0a29b; }
	.removed { background:#502625; }
	.added { background:#1a4134; }
</style>
