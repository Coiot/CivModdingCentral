<script>
	import { tick, untrack } from "svelte";
	import Icon from "./ReferenceIcon.svelte";
	import { localList, storeList } from "../utils/referenceNavigation.svelte.js";

	let {
		nav,
		lua = false,
		patterns = false,
		query,
		placeholder,
		scopes,
		scope,
		sorts,
		sort,
		groups,
		lookup,
		onSearch,
		onScope,
		onSort,
		filters,
		activeFilters,
		clearFilters,
		onNavigate,
		onOpen,
		focused,
	} = $props();

	const preference = untrack(() => (patterns ? "cmc:patterns:launcher" : lua ? "cmc:lua:launcher" : "cmc:schema:launcher"));
	let expanded = $state(
		untrack(() => {
			const [saved] = localList(preference);
			return saved ? saved === "expanded" : lua;
		}),
	);
	let openPanel = $state(null);
	let filtering = $state(false);
	let input;
	const allShortcuts = $derived(groups.flatMap((group) => group.items));
	const quick = $derived(
		lua
			? ["PlayerDoTurn", "Cities", "GetUnitType", "GetCapitalCity", "InitUnit"]
					.map((name) => allShortcuts.find((item) => item.label === name))
					.filter(Boolean)
			: allShortcuts,
	);
	const panel = $derived(openPanel ?? (expanded && !focused && !query && scope === "all" && !activeFilters.length ? "popular" : ""));
	const saved = $derived((panel === "favorites" ? nav.favorites : nav.recent).map(lookup).filter(Boolean));

	function toggle(name) {
		openPanel = panel === name ? "" : name;
		if (name === "popular") {
			expanded = openPanel === "popular";
			storeList(preference, [expanded ? "expanded" : "collapsed"]);
		}
	}
	export async function focus() {
		await tick();
		input?.focus();
		input?.select();
	}
	function keydown(event) {
		if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter") {
			event.preventDefault();
			onNavigate(event.key === "Enter" ? 0 : event.key === "ArrowDown" ? 1 : -1, event.shiftKey);
		}
	}
</script>

{#snippet shortcut(item)}
	<a class="ref-shortcut" class:selected={item.selected} href={item.href} onclick={(e) => onOpen(e, item)} title={item.copy ?? item.label}>
		<strong
			>{#each item.label.split(/(?<=[a-z])(?=[A-Z])/) as word, i}{#if i}<wbr />{/if}{word}{/each}</strong
		>{#if item.meta}<span>{item.meta}</span>{/if}
	</a>
{/snippet}

<div class="ref-tool">
	<div class="ref-line ref-searchline">
		<label class="ref-field ref-query">
			<Icon name="search" size={19} />
			<input
				type="search"
				bind:this={input}
				aria-label={patterns ? "Search patterns" : lua ? "Search Lua references" : "Search schema data"}
				{placeholder}
				value={query}
				oninput={(event) => {
					openPanel = null;
					onSearch(event.currentTarget.value);
				}}
				onkeydown={keydown}
			/>
		</label>
		<div class="ref-segment" role={lua ? "tablist" : "group"} aria-label={lua ? "Lua datasets" : "Search scope"}>
			{#each scopes as item}
				<button
					type="button"
					role={lua ? "tab" : undefined}
					aria-selected={lua ? scope === item.id : undefined}
					aria-pressed={lua ? undefined : scope === item.id}
					onclick={() => {
						openPanel = null;
						onScope(item.id);
					}}
				>
					{item.label}{#if item.count != null}<small aria-hidden="true">{item.count.toLocaleString("en-US")}</small>{/if}
				</button>
			{/each}
		</div>
		<label class="ref-sort ref-field"
			><Icon name="sort" /><select
				aria-label={patterns ? "Sort patterns" : lua ? "Sort entries" : "Sort tables"}
				value={sort}
				onchange={(e) => onSort(e.currentTarget.value)}
			>
				{#each sorts as item}<option value={item.id}>{item.label}</option>{/each}
			</select></label
		>
		<button type="button" class="ref-btn ref-filter" aria-label="Filters" aria-expanded={filtering} onclick={() => (filtering = !filtering)}>
			<Icon name="filters" /><span>Filters</span>{#if activeFilters.length}{activeFilters.length}{/if}
		</button>
	</div>
	{#if filtering}
		<div class="ref-filters">{@render filters()}</div>
	{/if}
	{#if activeFilters.length}
		<div class="ref-line ref-active">
			{#each activeFilters as filter}
				<button class="ref-btn" onclick={filter.remove} aria-label={"Remove " + filter.label}>{filter.label}<Icon name="close" size={14} /></button
				>
			{/each}
			<button class="ref-link" onclick={clearFilters}>Clear filters</button>
		</div>
	{/if}
	<div class="ref-line ref-shortbar">
		<button class="ref-action" aria-expanded={panel === "popular"} onclick={() => toggle("popular")}>
			{patterns ? "Starter recipes" : "Frequently used"}
			<Icon name={panel === "popular" ? "up" : "down"} />
		</button>
		<div class="ref-shortinline">
			{#if panel !== "popular"}
				{#each patterns ? quick.slice(0, 3) : quick as item}<a href={item.href} onclick={(e) => onOpen(e, item)}>{item.shortLabel ?? item.label}</a
					>{/each}
			{/if}
		</div>
		<button class="ref-action" aria-expanded={panel === "favorites"} onclick={() => toggle("favorites")}><Icon name="star" />Favorites</button>
		<button class="ref-action" aria-expanded={panel === "recent"} onclick={() => toggle("recent")}><Icon name="recent" />Recent</button>
	</div>
	{#if panel === "popular"}
		<div class="ref-launch" aria-label={patterns ? "Starter recipes" : lua ? "Frequently used Lua entries" : "Frequently used tables"}>
			{#each groups as group}
				<section>
					<h2>{group.label} <small>{group.items.length}</small></h2>
					<div class="ref-shortcuts" class:tables={!lua}>
						{#each group.items as item}
							{#if lua}
								{@render shortcut(item)}
							{:else}
								<a class="ref-shortcut" class:selected={item.selected} href={item.href} onclick={(e) => onOpen(e, item)}>
									<strong>{item.label}</strong><span>{item.copy}</span>
								</a>
							{/if}
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{:else if panel}
		{#if saved.length}
			<div class="ref-shortcuts">
				{#each saved as item}{@render shortcut(item)}{/each}
			</div>
		{:else}
			<p class="ref-muted">{panel === "favorites" ? "Use the star beside a name to save it here." : "Entries you open will appear here."}</p>
		{/if}
	{/if}
</div>
