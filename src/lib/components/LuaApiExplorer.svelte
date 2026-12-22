<script>
	import { tick } from "svelte";
	import api from "../data/civ-lua-api.json";
	import { luaCatalog, luaSearch, highlightLua } from "../utils/luaReference.js";
	import { referenceNavigation, revealSelection, standardClick } from "../utils/referenceNavigation.svelte.js";
	import { schemaHref, luaHref } from "../utils/siteLinks.js";
	import { siteResourceForHref, siteResourcesById } from "../data/guidedPlannerData.js";
	import ReferenceToolbar from "./ReferenceToolbar.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Copy from "./ReferenceCopy.svelte";
	import Match from "./ReferenceMatch.svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import "./reference.css";

	const { entries, byId, frequent } = luaCatalog(api);
	const modes = [
		{ id: "all", label: "All fields" },
		{ id: "names", label: "Names" },
		{ id: "signatures", label: "Signatures" },
		{ id: "parameters", label: "Parameters" },
		{ id: "schema", label: "Database tables" },
	];
	const sorts = [
		{ id: "relevance", label: "Best match" },
		{ id: "alpha", label: "A–Z" },
		{ id: "params", label: "Most parameters" },
		{ id: "schema", label: "Most table links" },
	];
	const tools = [
		{
			label: "Schema Browser",
			href: schemaHref("Units", "columns"),
			description: "Check unit types, field names and the tables used in your Lua code.",
		},
		{
			label: "Per Turn City Scanner",
			href: "/pattern-library?pattern=per-turn-city-scanner",
			description: "Walk through a player’s cities and apply a recurring effect.",
		},
		{
			label: "Requirements Gate",
			href: "/pattern-library?pattern=requirements-gate-pattern",
			description: "Use GameEvents to check whether a player or city meets a requirement.",
		},
	];
	let root,
		toolbar,
		list = $state();
	let limit = $state(80);
	let active = $state("");
	let cursor = $state("");
	let direct = $state(false);
	const nav = referenceNavigation("/lua-api-explorer", () => root, restore);
	const params = $derived(nav.params);
	const query = $derived(params.get("q") || "");
	const dataset = $derived(
		params.get("dataset") === "gameEvents"
			? "game-events"
			: ["methods", "game-events"].includes(params.get("dataset"))
				? params.get("dataset")
				: "all",
	);
	const mode = $derived(modes.find((m) => m.id === params.get("mode")) || modes[0]);
	const sort = $derived(sorts.find((s) => s.id === params.get("sort"))?.id || "relevance");
	const family = $derived(api.families.find((f) => f.name === params.get("family"))?.name);
	const scope = $derived(api.gameEventScopes.find((s) => s.name === params.get("scope"))?.name);
	const matches = $derived(luaSearch(entries, query, mode.id, sort));
	const methods = $derived(matches.filter((e) => !e.event && (!family || e.family === family)));
	const events = $derived(matches.filter((e) => e.event && (!scope || e.scope === scope)));
	const datasets = $derived([
		{ id: "all", label: "All", count: methods.length + events.length },
		{ id: "methods", label: "Methods", count: methods.length },
		{ id: "game-events", label: "GameEvents", count: events.length },
	]);
	const results = $derived(
		dataset === "methods"
			? methods
			: dataset === "game-events"
				? events
				: family || scope
					? matches.filter((e) => (e.event ? !scope || scope === e.scope : !family || family === e.family))
					: matches,
	);
	const selected = $derived(
		results.find((e) => e.id === (cursor || params.get("entry"))) ||
			(!query && sort === "relevance" && results.find((e) => e.id === (dataset === "game-events" ? frequent[1] : frequent[0]).items[0].id)) ||
			results[0],
	);
	const position = $derived(results.indexOf(selected));
	const first = $derived(Math.max(0, position - limit + 1));
	const rendered = $derived(results.slice(first, Math.max(0, position) + limit));
	const focused = $derived(Boolean(selected && !cursor && (params.has("entry") || direct)));
	const filters = $derived([
		...(mode.id === "all" ? [] : [{ label: mode.label, remove: () => change({ mode: null }) }]),
		...(family ? [{ label: family, remove: () => change({ family: null }) }] : []),
		...(scope ? [{ label: "Scope (" + scope + ")", remove: () => change({ scope: null }) }] : []),
	]);
	const groups = $derived(frequent.map((g) => ({ ...g, items: g.items.map((e) => shortcut(e.id)) })));
	function shortcut(id) {
		const e = byId.get(id);
		return e && { id, label: e.name, meta: e.family || e.scope, href: luaHref(e.id, e.dataset), selected: selected === e };
	}
	const related = $derived.by(() => {
		if (!selected) return [];
		const links = new Map();
		for (const e of entries) {
			if (e.name === selected.name && e.id !== selected.id) links.set(e.id, { label: e.title, entry: e });
		}
		for (const item of selected.links) {
			const entry = byId.get(item.entryId);
			if (entry) links.set(entry.id, { label: entry.title, entry, note: item.note });
			else if (item.href) links.set(item.href, item);
		}
		return [...links.values()];
	});
	const sections = $derived(
		selected
			? [
					...(selected.event ? [["behavior", "Behavior"]] : []),
					...(selected.parameters.length ? [["parameters", "Parameters"]] : []),
					...(selected.example?.code ? [["example", "Example"]] : []),
					...(selected.notes.length ? [["notes", "Notes"]] : []),
					...(selected.gotchas.length ? [["gotchas", "Gotchas"]] : []),
					...(selected.tables.length || related.length ? [["related", "Related"]] : []),
				]
			: [],
	);

	function restore(p, hash) {
		cursor = "";
		limit = history.state?.referenceLimit || 80;
		const section = hash.startsWith("#lua-doc-") ? hash.slice("#lua-doc-".length) : "";
		active = sections.some(([id]) => id === section) ? section : "";
		// Existing site links can point to a single named event without its entry ID.
		direct = !!(section || (query && results.length === 1 && p.has("dataset") && p.get("mode") === "names" && !history.state?.referenceSearch));
		if (p.has("entry") || direct) {
			if (selected && selected.id === p.get("entry")) nav.remember(selected.id);
			if (active || section === "signature" || (section === "summary" && selected?.summary && selected.summary !== selected.trigger))
				return "#lua-doc-" + section;
			if (["schema", "see-also"].includes(section) && sections.some(([id]) => id === "related")) return "#lua-doc-related";
			return selected ? ".ref-content" : ".ref-tool";
		}
		return p.size ? ".ref-tool" : null;
	}
	function change(options, replace = false) {
		cursor = "";
		limit = 80;
		active = "";
		direct = false;
		nav.go(nav.href({ entry: null, ...options }), { replace, search: true });
	}
	function showMore() {
		limit += 80;
		history.replaceState({ ...history.state, referenceLimit: limit }, "");
	}
	function clearFilters() {
		change({ mode: null, family: null, scope: null });
	}
	function reveal(event, item) {
		if (!standardClick(event)) return;
		cursor = "";
		active = "";
		nav.visit(event, { record: item.id, target: ".ref-content", previousPage: nav.previous || location.href });
	}
	function back() {
		if (nav.previous) return history.go(-nav.previous.depth);
		change({});
		nav.reveal(".ref-tool");
	}
	function adjacent(delta) {
		const next = results[Math.min(results.length - 1, Math.max(0, position + delta))];
		if (!next) return;
		if (delta && document.activeElement?.matches('input[type="search"]')) cursor = next.id;
		else {
			cursor = "";
			active = "";
			nav.go(nav.href({ entry: next.id }), { record: next.id, target: ".ref-content", previousPage: location.href });
		}
	}
	function keyboard(event) {
		if (
			event.ctrlKey ||
			event.altKey ||
			event.metaKey ||
			event.defaultPrevented ||
			event.target.closest("input,select,textarea,[contenteditable],dialog") ||
			document.querySelector("dialog[open]")
		)
			return;
		if (event.key.toLowerCase() === "f") {
			event.preventDefault();
			if (nav.compact && focused) change({});
			toolbar.focus();
		}
		if (event.key === "[" || event.key === "]") adjacent(event.key === "[" ? -1 : 1);
	}
	function track() {
		if (!root || !sections.length) return;
		let current = sections[0][0];
		for (const [id] of sections) {
			const el = root.querySelector("#lua-doc-" + id);
			if (el && el.getBoundingClientRect().top <= 110) current = id;
		}
		active = current;
	}
	$effect(() => {
		if (selected && list) tick().then(() => revealSelection(list));
	});
</script>

<svelte:window onkeydown={keyboard} onscroll={track} />

{#snippet filtersPanel()}
	<div class="ref-line">
		<strong>Search in</strong>
		{#each modes as option}<button
				class="ref-btn"
				aria-pressed={mode.id === option.id}
				onclick={() => change({ mode: option.id === "all" ? null : option.id })}>{option.label}</button
			>{/each}
	</div>
	{#if dataset !== "game-events"}
		<div class="ref-line">
			<strong>Method family</strong>
			{#each api.families as f}
				<button
					class="ref-btn"
					aria-pressed={family === f.name}
					onclick={() => change({ family: family === f.name ? null : f.name, dataset: "methods" })}
					>{f.name} <small>{matches.filter((e) => e.family === f.name).length}</small></button
				>
			{/each}
		</div>
	{/if}
	{#if dataset !== "methods"}
		<div class="ref-line">
			<strong>Event scope</strong>
			{#each api.gameEventScopes as s}
				<button
					class="ref-btn"
					aria-pressed={scope === s.name}
					onclick={() => change({ scope: scope === s.name ? null : s.name, dataset: "game-events" })}
					>{s.name} <small>{matches.filter((e) => e.scope === s.name).length}</small></button
				>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet codeBlock(text)}
	<code
		>{#each highlightLua(text) as token}<span class={token.kind}>{token.text}</span>{/each}</code
	>
{/snippet}
{#snippet dbLink(name)}
	<a class="ref-link" href={schemaHref(name, "columns")}><Icon name={siteResourcesById["schema-browser"].icon} size={16} />{name}</a>
{/snippet}

<section class="lua-page reference-page themed-controls" class:show-detail={focused} bind:this={root}>
	<header class="page-header">
		<h1>Lua API Explorer</h1>
		<p>Find Civ V methods and GameEvents, check parameters and see examples.</p>
	</header>
	<ReferenceToolbar
		bind:this={toolbar}
		{nav}
		lua
		{query}
		{focused}
		placeholder="Search names, parameters, signatures or tables…"
		scopes={datasets}
		scope={dataset}
		{sorts}
		{sort}
		{groups}
		lookup={shortcut}
		onSearch={(q) => change({ q }, true)}
		onScope={(id) => change({ dataset: id === "all" ? null : id, family: null, scope: null })}
		onSort={(id) => change({ sort: id })}
		filters={filtersPanel}
		activeFilters={filters}
		{clearFilters}
		onNavigate={adjacent}
		onOpen={reveal}
	/>
	<div class="ref-board">
		<aside class="ref-side ref-pane" aria-label="Lua entries">
			<div class="ref-row">
				<h2>Results</h2>
				<span aria-live="polite">{results.length.toLocaleString("en-US")} {results.length === 1 ? "match" : "matches"}</span>
			</div>
			<div class="ref-results lua-entry-list" bind:this={list} data-scroll="entries">
				{#if first}<button class="ref-btn ref-more" onclick={showMore}>Show previous results</button>{/if}
				{#each rendered as e (e.id)}
					<a
						class="ref-result lua-entry-card"
						aria-current={selected === e ? "true" : undefined}
						href={nav.href({ entry: e.id })}
						onclick={(event) => reveal(event, e)}
					>
						<span class="ref-glyph"><Icon name={e.event ? "event" : "method"} /></span>
						<span
							><strong><Match text={e.event ? e.name : e.title} query={query.trim()} /></strong>
							<small
								>{e.event ? "GameEvent, " + e.scope : "Method, " + (e.returnType || "unknown")}, {e.parameters.length}
								{e.parameters.length === 1 ? "parameter" : "parameters"}</small
							>
						</span><Icon name="right" />
					</a>
				{:else}
					<p>No entries match these filters.</p>
					{#if (dataset === "methods" && events.length) || (dataset === "game-events" && methods.length)}
						<button class="ref-link" onclick={() => change({ dataset: null })}>Search both collections</button>
					{/if}
					<button class="ref-btn" onclick={() => change({ q: null, mode: null, family: null, scope: null, dataset: null })}>Clear search</button>
				{/each}
				{#if first + rendered.length < results.length}<button class="ref-btn ref-more" onclick={showMore}>Show more results</button>{/if}
			</div>
		</aside>

		{#if selected}
			{@const e = selected}
			{@const saved = nav.favorites.includes(e.id)}
			<section class="ref-content" aria-label="Selected entry details" tabindex="-1">
				<button class="ref-back ref-mobile" onclick={back}><Icon name="back" />Back to results</button>
				<article class="ref-pane lua-detail-panel">
					<div class="ref-hero lua-detail-hero">
						<div class="ref-line lua-detail-hero-copy">
							<h2><span>{e.event ? "GameEvents." : e.family + e.callSurface[0]}</span><wbr />{e.name}</h2>
							<Copy value={e.name} label="Copy name" />
							<span class="ref-label"
								>{e.event
									? e.scope
									: e.returnType === "nil" || e.returnType === "void"
										? "No return"
										: "Returns " + (e.returnType || "unknown")}</span
							>
							<button
								class="ref-icon ref-star"
								aria-label={saved ? "Remove favorite" : "Add favorite"}
								aria-pressed={saved}
								onclick={() => nav.toggle(e.id)}><Icon name="star" filled={saved} size={20} /></button
							>
						</div>
						{#if e.summary && e.summary !== e.trigger}<p id="lua-doc-summary">{e.summary}</p>{/if}
						<div class="ref-signature" id="lua-doc-signature">
							{@render codeBlock(e.signature)}
							<Copy label="Copy signature" value={e.signature} />
						</div>
					</div>
					{#if sections.length}
						<nav class="ref-tabs" aria-label="On this page">
							{#each sections as [id, label]}
								<a
									href={nav.href({ entry: e.id }, "#lua-doc-" + id)}
									aria-current={id === (active || sections[0][0]) ? "location" : undefined}
									onclick={(event) => {
										if (standardClick(event)) {
											active = id;
											nav.visit(event, { target: "#lua-doc-" + id, previousPage: nav.previous });
										}
									}}
								>
									{label}{#if id === "parameters"}
										<small>{e.parameters.length}</small>{/if}
								</a>
							{/each}
						</nav>
						<div class="ref-article">
							{#if e.event}
								<section id="lua-doc-behavior">
									<dl class="ref-facts">
										<div>
											<dt>When it fires</dt>
											<dd>{e.trigger}</dd>
										</div>
										<div>
											<dt>Return value</dt>
											<dd>{e.rule.returns}</dd>
										</div>
										<div>
											<dt>Multiple listeners</dt>
											<dd>{e.rule.listeners}</dd>
										</div>
										<div>
											<dt>Callback</dt>
											<dd><code>function({e.parameters.map((p) => p.name).join(", ")})</code></dd>
										</div>
									</dl>
									<Copy showLabel value={e.registration} label="Copy event registration" />
								</section>
							{/if}
							{#if e.parameters.length}
								<section id="lua-doc-parameters" aria-label="Parameters">
									<table class="ref-params">
										<thead><tr><th>Parameter</th><th>Type</th><th>Description</th></tr></thead>
										<tbody
											>{#each e.parameters as param}
												<tr
													><th scope="row"><Match text={param.name} query={query.trim()} /></th>
													<td><Match text={param.type || "untyped"} query={query.trim()} /></td>
													<td
														>{param.description || (param.optional || param.schemaTables.length ? "" : "—")}
														{#if param.optional}<span class="ref-label"
																>Optional{param.defaultValue !== "" ? ", Default " + param.defaultValue : ""}</span
															>{/if}
														{#each param.schemaTables as table}{@render dbLink(table)}{/each}
													</td>
												</tr>
											{/each}</tbody
										>
									</table>
								</section>
							{/if}
							{#if e.example?.code}
								<section id="lua-doc-example">
									<div class="ref-row">
										<h3>Example</h3>
										<Copy label="Copy code" showLabel value={e.example.code} />
									</div>
									{#if e.example.summary}<p>{e.example.summary}</p>{/if}
									<pre>{@render codeBlock(e.example.code)}</pre>
								</section>
							{/if}
							{#each ["notes", "gotchas"] as kind}
								{#if e[kind].length}
									<section id={"lua-doc-" + kind} class:ref-caution={kind === "gotchas"}>
										<h3>{kind === "notes" ? "Notes" : "Gotchas"}</h3>
										<ul>
											{#each e[kind] as line}<li>{line}</li>{/each}
										</ul>
									</section>
								{/if}
							{/each}
							{#if e.tables.length || related.length}
								<section class="ref-related" id="lua-doc-related">
									{#if e.tables.length}
										<div class="ref-line" id="lua-doc-schema">
											<h3>Related database tables</h3>
											{#each e.tables as name}{@render dbLink(name)}{/each}
										</div>
										{#each e.relatedSchemaNotes as note}{#if note.note}<p><strong>{note.table}</strong>, {note.note}</p>{/if}{/each}
									{/if}
									{#if related.length}
										<div class="ref-line" id="lua-doc-see-also">
											<h3>Related Lua and tools</h3>
											{#each related as link}
												{#if link.entry}
													<a
														class="ref-link"
														title={link.note}
														href={luaHref(link.entry.id, link.entry.dataset)}
														onclick={(event) => reveal(event, link.entry)}><Icon name={siteResourcesById["lua-api-explorer"].icon} size={16} />{link.label}</a
													>
												{:else}
													<a class="ref-link" title={link.note} href={link.href}>
														<Icon name={siteResourceForHref(link.href)?.icon ?? "link"} size={16} />{link.label}
													</a>
												{/if}
											{/each}
										</div>
									{/if}
								</section>
							{/if}
						</div>
					{/if}
				</article>
			</section>
		{/if}
	</div>
	<HelpfulLinksPanel links={tools} tone="lua" />
</section>
