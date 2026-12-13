<script>
	import data from "../data/civ-lua-api.json";
	import { luaCatalog } from "../utils/luaReference.js";
	import { luaHref } from "../utils/siteLinks.js";
	import Icon from "./ReferenceIcon.svelte";
	let { table } = $props();
	const { entries } = luaCatalog(data);
	const links = $derived(
		entries.filter((e) => e.tables.includes(table)).sort((a, b) => Number(!!b.example) - Number(!!a.example) || a.title.localeCompare(b.title)),
	);
</script>

<div class="ref-article">
	{#each [false, true] as event}
		{@const group = links.filter((e) => e.event === event)}
		{#if group.length}
			<section>
				<h3>{event ? "GameEvents" : "Methods"} <small>{group.length}</small></h3>
				{#each group as entry}
					{@const names = entry.parameters.filter((p) => p.schemaTables.includes(table)).map((p) => p.name)}
					<div class="ref-row schema-lua-row">
						<Icon name={event ? "event" : "method"} />
						<div>
							<a class="ref-link" href={luaHref(entry.id, entry.dataset)}>{entry.title}<Icon name="link" size={15} /></a>
							<p>{entry.summary || entry.signature}</p>
						</div>
						{#if names.length}<span class="ref-label">{names.join(", ")}</span>{/if}
					</div>
				{/each}
			</section>
		{/if}
	{/each}
	{#if !links.length}
		<p>No Lua entries are linked to this table yet.</p>
		<a class="ref-link" href="/lua-api-explorer">Browse Lua API Explorer <Icon name="link" /></a>
	{/if}
</div>
