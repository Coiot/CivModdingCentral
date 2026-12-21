<script>
	import { tick } from "svelte";
	import schemaData from "../data/civ-schema.json";
	import { referenceNavigation, revealSelection, standardClick } from "../utils/referenceNavigation.svelte.js";
	import { indexTable, searchTables, sqlTerm } from "../utils/schemaReference.js";
	import { schemaHref } from "../utils/siteLinks.js";
	import { siteResourcesById } from "../data/guidedPlannerData.js";
	import ReferenceToolbar from "./ReferenceToolbar.svelte";
	import Match from "./ReferenceMatch.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Copy from "./ReferenceCopy.svelte";
	import SchemaRows from "./SchemaRows.svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import "./reference.css";
	import "./schemaBrowser.css";

	const QUICK_STARTS = [
		{
			tableName: "Buildings",
			label: "Buildings",
			copy: "Find building costs, classes, yields and prerequisites.",
		},
		{
			tableName: "Units",
			label: "Units",
			copy: "Check unit costs, strength, movement and technology requirements.",
		},
		{
			tableName: "Civilizations",
			label: "Civilizations",
			copy: "Look up civilization colors, text keys, icons and related tables.",
		},
		{
			tableName: "Improvements",
			label: "Improvements",
			copy: "Check which tiles support each improvement and how their yields change.",
		},
		{
			tableName: "Technologies",
			label: "Technologies",
			copy: "Trace prerequisites and find which tables refer to each technology.",
		},
		{
			tableName: "UnitPromotions",
			label: "Unit Promotions",
			copy: "Look up promotion effects, combat modifiers and embarkation rules.",
		},
	];
	const PRIORITY_TABLES = new Set(QUICK_STARTS.map((item) => item.tableName));
	const TABLE_PREFIX_MAP = {
		Buildings: ["Building"],
		Units: ["Unit"],
		Civilizations: ["Civilization"],
		Leaders: ["Leader"],
		Policies: ["Policy"],
		Technologies: ["Tech", "Technology"],
		Traits: ["Trait"],
		Resources: ["Resource"],
		Improvements: ["Improvement"],
		Beliefs: ["Belief"],
		Resolutions: ["Resolution", "League"],
	};
	const CATEGORY_DEFS = [
		{
			id: "all",
			label: "All",
			match: () => true,
		},
		{
			id: "civs",
			label: "Civs & Leaders",
			match: (name) => /^(Civilization|Leader|Trait|Policy|Belief|Religion|Minor)/.test(name),
		},
		{
			id: "economy",
			label: "Economy & Growth",
			match: (name) => /^(Building|Improvement|Resource|Yield|Specialist|Process|Hurry|Route|Builds?$)/.test(name),
		},
		{
			id: "military",
			label: "Units & Combat",
			match: (name) => /^(Unit|Promotion|UnitAI|UnitCombat|Domain|Formation|Mission|Operation|Automate|Command|SpecialUnit|MultiUnit)/.test(name),
		},
		{
			id: "world",
			label: "World & Map",
			match: (name) => /^(Map|Terrain|Feature|Area|Plot|River|Natural|Goody|Climate)/.test(name),
		},
		{
			id: "diplomacy",
			label: "Diplomacy & Victory",
			match: (name) => /^(AI|Diplomacy|League|Resolution|Deal|Attitude|Victory|Handicap)/.test(name),
		},
		{
			id: "presentation",
			label: "Art, UI, Text",
			match: (name) => /^(ArtDefine|Audio|Animation|Icon|Color|PlayerColor|Language|Concept|Interface|Notification|Tutorial)/.test(name),
		},
		{
			id: "systems",
			label: "Tech & Systems",
			match: (name) => /^(Tech|Technology|Era|GameSpeed|Calendar|GameOption|MPOption|Project|PolicyBranch|Flavor|Defines|Global)/.test(name),
		},
	];

	const SEARCH_MODE_DEFS = [
		{ id: "all", label: "All" },
		{ id: "tables", label: "Tables" },
		{ id: "rows", label: "Rows" },
		{ id: "columns", label: "Columns" },
	];
	const TABLE_SORT_DEFS = [
		{ id: "best", label: "Best match" },
		{ id: "az", label: "A-Z" },
		{ id: "rows", label: "Most rows" },
		{ id: "columns", label: "Most columns" },
		{ id: "refs", label: "Most refs" },
	];
	const DETAIL_TAB_DEFS = [
		{ id: "rows", label: "Rows" },
		{ id: "columns", label: "Columns" },
		{ id: "sql", label: "SQL" },
		{ id: "relationships", label: "Relationships" },
		{ id: "companions", label: "Companions" },
		{ id: "lua", label: "Related Lua" },
	];
	function resolveCategoryId(tableName) {
		for (const category of CATEGORY_DEFS) {
			if (category.id !== "all" && category.match(tableName)) {
				return category.id;
			}
		}
		return "misc";
	}

	const tables = schemaData.tables.map((t) => ({ ...indexTable(t), priority: PRIORITY_TABLES.has(t.name), categoryId: resolveCategoryId(t.name) }));
	const byName = new Map(tables.map((t) => [t.name, t]));
	const tools = [
		{ label: "Lua API Explorer", href: "/lua-api-explorer?mode=schema&q=Units", description: "Find methods and events that refer to unit types." },
		{ label: "Tech Tree Viewer", href: "/tech-tree-viewer", description: "Follow prerequisites and check what a technology unlocks." },
		{ label: "Religion Support", href: "/religion-support", description: "Look up religion identifiers and the packs that define them." },
	];

	let root = $state(),
		toolbar,
		list = $state(),
		rowView = $state();
	let cursor = $state("");
	let wide = $state(false);
	let sqlDraft = $state({ active: new URLSearchParams(location.search).get("example") === "civ-create" ? "civ-create" : "current", edits: {} });
	const nav = referenceNavigation("/schema-browser", () => root, restore);
	const params = $derived(nav.params);
	const requested = $derived(params.get("table"));
	const requestedTable = $derived(requested && tables.find((t) => t.name.toLowerCase() === requested.toLowerCase()));
	const query = $derived(params.get("q") || (!requestedTable && requested) || "");
	const scope = $derived(
		SEARCH_MODE_DEFS.some((item) => item.id === params.get("mode")) ? params.get("mode") : requested && !requestedTable ? "tables" : "all",
	);
	const category = $derived(CATEGORY_DEFS.find((x) => x.id === params.get("category")) || CATEGORY_DEFS[0]);
	const sort = $derived(TABLE_SORT_DEFS.find((s) => s.id === params.get("sort"))?.id || "best");
	const search = $derived(searchTables(tables, query, scope, category.id, sort));
	const results = $derived(search.results);
	const selected = $derived(
		results.find((item) => item.table.name === (cursor || requestedTable?.name || (!query && sort === "best" ? "Buildings" : ""))) || results[0],
	);
	const table = $derived(selected?.table);
	const focused = $derived(!!(table && !cursor && (requestedTable || params.has("rowFilter") || params.has("rowIndex") || params.has("columnFilter"))));
	const tab = $derived(
		DETAIL_TAB_DEFS.find((x) => x.id === params.get("tab"))?.id || (params.has("columnFilter") ? "columns" : selected?.tab || "rows"),
	);
	const columnFilter = $derived(params.get("columnFilter") || "");
	const columns = $derived(
		(table?.columns || []).filter((c) =>
			[c.name, c.type, c.defaultValue, c.primaryKey ? "pk" : "", c.notNull ? "not null" : ""]
				.join(" ")
				.toLowerCase()
				.includes(sqlTerm(columnFilter)),
		),
	);
	const companions = $derived(
		tables.filter(
			(t) => table && t !== table && (TABLE_PREFIX_MAP[table.name] || [table.name.replace(/s$/, "")]).some((prefix) => t.name.startsWith(prefix)),
		),
	);
	const filters = $derived(category.id === "all" ? [] : [{ label: category.label, remove: () => change({ category: null }) }]);
	const groups = $derived([
		{ label: "Frequently used tables", items: QUICK_STARTS.map((item) => ({ ...shortcut(item.tableName), label: item.label, copy: item.copy })) },
	]);
	const luaPanel = $derived(tab === "lua" ? import("./SchemaLua.svelte") : null);
	const sqlPanel = $derived(tab === "sql" ? import("./SchemaSql.svelte") : null);
	function shortcut(name) {
		if (byName.has(name)) return { id: name, label: name, href: schemaHref(name), selected: table?.name === name };
	}
	function restore(p) {
		wide = false;
		cursor = "";
		if (requestedTable) nav.remember(requestedTable.name);
		return focused ? ".ref-content" : p.size ? ".ref-tool" : null;
	}
	function change(options, replace = false) {
		cursor = "";
		wide = false;
		nav.go(
			nav.href(
				{
					q: query,
					mode: scope === "all" ? null : scope,
					sort: sort === "best" ? null : sort,
					category: category.id === "all" ? null : category.id,
					...options,
				},
				"",
				true,
			),
			{ replace },
		);
	}
	function resultHref(item) {
		return nav.href({
			table: item.table.name,
			tab: item.tab,
			rowIndex: item.tab === "rows" ? item.first : null,
			columnFilter: null,
			rowFilter: null,
			querySpec: null,
			hidden: null,
			order: null,
			dir: null,
			field: null,
		});
	}
	function open(e, item) {
		if (!standardClick(e)) return;
		cursor = "";
		wide = false;
		nav.visit(e, { record: item.id, target: ".ref-content", previousPage: location.pathname + location.search });
	}
	function switchTab(event) {
		if (!standardClick(event)) return;
		wide = false;
		cursor = "";
		nav.visit(event, { source: nav.from, previousPage: nav.previous });
	}
	function back() {
		if (nav.previous) return history.go(-nav.previous.depth);
		change({});
		nav.reveal(".ref-tool");
	}
	function adjacent(delta, reverse) {
		if (!delta && focused && rowView?.matchCount() > 1) return rowView.moveMatch(reverse ? -1 : 1);
		const next = results[Math.min(results.length - 1, Math.max(0, results.indexOf(selected) + delta))];
		if (!next) return;
		if (delta && document.activeElement?.matches('input[type="search"]')) cursor = next.table.name;
		else {
			cursor = "";
			wide = false;
			nav.go(resultHref(next), { record: next.table.name, target: ".ref-content", previousPage: location.pathname + location.search });
		}
	}
	function keyboard(e) {
		if (
			e.ctrlKey ||
			e.altKey ||
			e.metaKey ||
			e.defaultPrevented ||
			e.target.closest("input,textarea,select,[contenteditable],dialog") ||
			document.querySelector("dialog[open]")
		)
			return;
		if (e.key === "Escape") wide = false;
		if (e.key.toLowerCase() === "f") {
			e.preventDefault();
			if (nav.compact && focused) change({});
			toolbar.focus();
		}
		if (e.key === "[" || e.key === "]") {
			const delta = e.key === "[" ? -1 : 1;
			if (rowView?.matchCount()) rowView.moveMatch(delta);
			else adjacent(delta);
		}
	}
	$effect(() => {
		if (table && list) tick().then(() => revealSelection(list));
	});
	$effect(() => {
		if (tab !== "columns" || !selected?.column || !root || !search.q) return;
		const name = selected.column.name;
		tick().then(() => {
			const el = Array.from(root?.querySelectorAll("[data-column]") || []).find((n) => n.dataset.column === name);
			if (el) el.parentElement.scrollTop = el.offsetTop;
		});
	});
</script>

<svelte:window onkeydown={keyboard} />

{#snippet filtersPanel()}
	<div class="ref-line">
		<strong>Category</strong>
		{#each CATEGORY_DEFS as item}
			<button class="ref-btn" aria-pressed={category === item} onclick={() => change({ category: item.id === "all" ? null : item.id })}
				>{item.label}
				<small>{item.id === "all" ? [...search.counts.values()].reduce((a, b) => a + b, 0) : search.counts.get(item.id) || 0}</small></button
			>
		{/each}
	</div>
{/snippet}

<section class="schema-page reference-page themed-controls" class:show-detail={focused} bind:this={root}>
	<header class="page-header">
		<h1>Schema Browser</h1>
		<p>Explore Civ V tables, columns and relationships with all DLC, or test mod SQL in your browser.</p>
	</header>
	<ReferenceToolbar
		bind:this={toolbar}
		{nav}
		{query}
		{focused}
		placeholder="Search tables, columns or values such as UNIT_ARCHER…"
		scopes={SEARCH_MODE_DEFS}
		{scope}
		sorts={TABLE_SORT_DEFS}
		{sort}
		{groups}
		lookup={shortcut}
		onSearch={(q) => change({ q }, true)}
		onScope={(id) => change({ mode: id })}
		onSort={(id) => change({ sort: id })}
		filters={filtersPanel}
		activeFilters={filters}
		clearFilters={() => change({ category: null })}
		onNavigate={adjacent}
		onOpen={open}
	/>
	<div class="ref-board" class:wide>
		<aside class="ref-side ref-pane" aria-label="Schema tables">
			<div class="ref-row">
				<h2>Tables</h2>
				<span aria-live="polite">{results.length} {results.length === 1 ? "match" : "matches"}</span>
			</div>
			<div class="ref-results schema-table-list" bind:this={list} data-scroll="tables">
				{#each results as item (item.table.name)}
					{@const t = item.table}
					<a
						class="ref-result schema-table-card"
						aria-current={selected === item ? "true" : undefined}
						href={resultHref(item)}
						onclick={(event) => open(event, { id: t.name })}
					>
						<span class="ref-glyph"><Icon name="table" /></span>
						<span
							><strong><Match text={t.name} query={search.q} /></strong>
							{#if item.tab === "columns" && item.column}<small>Column · <Match text={item.column.name} query={search.q} /></small>
							{:else if item.matches.length}<small>{item.matches.length} matching {item.matches.length === 1 ? "row" : "rows"}</small>
							{:else}<small>{t.columnCount} columns · {t.rowCount.toLocaleString("en-US")} rows</small>{/if}
						</span>
						<Icon name="right" />
					</a>
				{:else}
					<p>No matching tables.</p>
					<button class="ref-btn" onclick={() => change({ q: null, mode: null, category: null })}>Clear search</button>
				{/each}
			</div>
		</aside>
		{#if table}
			{@const saved = nav.favorites.includes(table.name)}
			<section class="ref-content" aria-label="Selected table details" tabindex="-1">
				<button class="ref-back ref-mobile" onclick={back}><Icon name="back" />Back to results</button>
				<article class="ref-pane schema-detail-panel">
					<div class="ref-hero schema-detail-hero">
						{#if nav.from}
							<a
								class="ref-back"
								href={nav.from.href}
								onclick={(e) => {
									if (standardClick(e)) {
										e.preventDefault();
										history.go(-nav.from.depth);
									}
								}}><Icon name="back" />{nav.from.label}</a
							>
						{/if}
						<div class="ref-line schema-detail-hero-copy">
							<h2>{table.name}</h2>
							<Copy label="Copy table name" value={table.name} />
							<div class="schema-metrics">
								<span><b>{table.rowCount.toLocaleString("en-US")}</b> rows</span><span><b>{table.columnCount}</b> columns</span><span
									><b>{table.foreignKeys.length}</b> outgoing references</span
								>
							</div>
							<button
								class="ref-icon ref-star"
								aria-label={saved ? "Remove favorite" : "Add favorite"}
								aria-pressed={saved}
								onclick={() => nav.toggle(table.name)}><Icon name="star" filled={saved} size={20} /></button
							>
						</div>
					</div>
					<div class="ref-tabs" role="tablist" aria-label="Selected table views">
						{#each DETAIL_TAB_DEFS as item}
							<a href={nav.href({ table: table.name, tab: item.id })} role="tab" aria-selected={tab === item.id} onclick={switchTab}
								>{item.label}</a
							>
						{/each}
					</div>
					{#if tab === "rows"}
						{#key table.name}
							<SchemaRows bind:this={rowView} {table} {nav} {byName} {selected} bind:wide />
						{/key}
					{:else if sqlPanel}
						{#await sqlPanel}<p class="ref-article">Loading SQL editor…</p>
						{:then module}
							{#key table.name}
								<module.default
									{table}
									row={table.rows[params.get("rowIndex") ?? selected.first]}
									tables={schemaData.tables}
									bind:draft={sqlDraft}
									bind:wide
								/>
							{/key}
						{:catch}<p class="ref-article">The SQL editor could not load. Reload the page to try again.</p>{/await}
					{:else if tab === "columns"}
						<div class="ref-article">
							<div class="ref-row">
								<h3>Columns <small>{columns.length} of {table.columnCount}</small></h3>
								<label class="ref-field"
									><Icon name="search" /><input
										type="search"
										aria-label="Filter columns"
										placeholder="Filter columns"
										value={columnFilter}
										oninput={(e) =>
											nav.go(nav.href({ table: table.name, tab: "columns", columnFilter: e.currentTarget.value }), {
												replace: true,
												source: nav.from,
												previousPage: nav.previous,
											})}
									/></label
								>
							</div>
							<div class="schema-columns" data-scroll="columns">
								{#each columns as col}
									{@const link = table.foreign.get(col.name)}
									<div class="ref-line" class:hit={search.q && col === selected.column} data-column={col.name}>
										<strong><Match text={col.name} query={search.q} /></strong>
										<Copy value={col.name} label={"Copy column " + col.name} />
										<code>{col.type || "untyped"}</code>
										{#if col.primaryKey}<span class="ref-label">Primary key</span>{/if}
										{#if col.notNull}<span class="ref-label">NOT NULL</span>{/if}
										{#if col.defaultValue != null}<span class="ref-label">Default {col.defaultValue}</span>{/if}
										{#if link}<a
												class="ref-link"
												href={schemaHref(link.toTable, "columns") + "&columnFilter=" + encodeURIComponent(link.toColumn)}
												>{link.toTable}.{link.toColumn}<Icon name="link" /></a
											>{/if}
									</div>
								{:else}<p>No columns match this filter.</p>{/each}
							</div>
						</div>
					{:else if tab === "relationships"}
						<div class="ref-article">
							{#each [true, false] as outgoing}
								{@const refs = outgoing ? table.foreignKeys : table.incomingForeignKeys}
								<section>
									<h3>{outgoing ? "Outgoing" : "Incoming"} foreign keys <small>{refs.length}</small></h3>
									{#each refs as ref}
										{@const other = outgoing ? ref.toTable : ref.fromTable}
										{@const column = outgoing ? ref.toColumn : ref.fromColumn}
										<div class="ref-line schema-relation">
											<code>{outgoing ? ref.from : ref.toColumn}</code>{outgoing ? "→" : "←"}
											<a class="ref-link" href={schemaHref(other, "columns") + "&columnFilter=" + encodeURIComponent(column)}
												>{other}.{column}<Icon name="link" /></a
											>
										</div>
									{:else}<p>No {outgoing ? "outgoing" : "incoming"} keys in this table.</p>{/each}
								</section>
							{/each}
						</div>
					{:else if tab === "companions"}
						<div class="ref-article">
							<h3>Companion tables</h3>
							{#each companions as item}
								<div class="ref-row schema-relation">
									<a class="ref-link" href={schemaHref(item.name)}><Icon name={siteResourcesById["schema-browser"].icon} />{item.name}</a><small
										>{item.columnCount} columns · {item.rowCount} rows</small
									>
								</div>
							{:else}<p>No companion tables found.</p>{/each}
						</div>
					{:else if luaPanel}
						{#await luaPanel}<p class="ref-article">Loading Lua entries…</p>
						{:then module}<module.default table={table.name} />
						{:catch}<p class="ref-article">Lua entries could not load. <a href="/lua-api-explorer">Open Lua API Explorer</a></p>{/await}
					{/if}
				</article>
			</section>
		{/if}
	</div>
	<HelpfulLinksPanel links={tools} tone="schema" />
</section>
