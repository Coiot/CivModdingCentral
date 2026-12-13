<script>
	import { tick } from "svelte";
	import { recipeLaunchRecipes } from "../data/generatorPageData.js";
	import { referenceNavigation, standardClick, revealSelection } from "../utils/referenceNavigation.svelte.js";
	import { languageLabels, patternCategories, indexPattern, searchPatterns } from "../utils/patternLibrary.js";
	import { referenceSlug } from "../utils/siteLinks.js";
	import ReferenceToolbar from "./ReferenceToolbar.svelte";
	import Match from "./ReferenceMatch.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Copy from "./ReferenceCopy.svelte";
	import SnippetExample from "./SnippetExample.svelte";
	import AuthorReferences from "./AuthorReferences.svelte";
	import "./reference.css";

	const catalog = recipeLaunchRecipes.map(indexPattern);
	const byId = new Map(catalog.map((p) => [p.id, p]));
	byId.set("tech-reward-trigger", byId.get("tech-unlock-listener"));
	const starters = [
		["Dummy Building Scaffold", "Dummy building", "Use a hidden building to control a city bonus."],
		["Log & Debug Triage", "Debug logs", "Read database, XML and Lua errors in order."],
		["Unit Spawn Workflow", "Unit spawn", "Place a new unit and finish setup."],
		["Unique Replacement Setup", "Replacements", "Connect a unique to the correct class."],
		["Requirements Gate Pattern", "Requirements", "Check conditions before granting a reward."],
		["City Capture / Found / Construct Hooks", "City events", "React to changes in a city."],
	];
	const starterOrder = new Map(starters.map(([title], index) => [title, index]));
	const browseCatalog = [...catalog].sort(
		(a, b) => (starterOrder.get(a.title) ?? starters.length) - (starterOrder.get(b.title) ?? starters.length),
	);
	const scopes = [{ id: "all", label: "All" }, ...Object.entries(languageLabels).map(([id, label]) => ({ id, label }))];
	const sorts = [
		{ id: "relevance", label: "Relevance" },
		{ id: "name", label: "Title A to Z" },
	];
	let root, list, toolbar;
	let cursor = $state("");
	const nav = referenceNavigation("/pattern-library", () => root, restore);
	const query = $derived(nav.params.get("q") ?? "");
	const scope = $derived(scopes.find((s) => s.id === nav.params.get("language"))?.id ?? "all");
	const category = $derived(Object.hasOwn(patternCategories, nav.params.get("category")) ? nav.params.get("category") : "");
	const sort = $derived(nav.params.get("sort") === "name" ? "name" : "relevance");
	const results = $derived(searchPatterns(query.trim() ? catalog : browseCatalog, query, category, scope, sort));
	const direct = $derived(byId.get(nav.params.get("pattern")));
	const selected = $derived(byId.get(cursor) || direct || results[0]?.pattern);
	const match = $derived(results.find((item) => item.pattern === selected));
	const activeFilters = $derived(category ? [{ label: patternCategories[category], remove: clearFilters }] : []);
	const groups = $derived([
		{ label: "Start with a common task", items: starters.map(([title, shortLabel, copy]) => ({ ...lookup(referenceSlug(title)), shortLabel, copy })) },
	]);
	const sections = { example: "#example-code", test: "#test", related: "#related", requirements: "#requirements", replace: "#replace" };
	function restore(p) {
		cursor = direct ? "" : (history.state?.patternSelection ?? "");
		if (direct) nav.remember(direct.id);
		if (p.has("file") || p.has("variant")) return "#example-code";
		if (direct) return sections[p.get("section")] || ".ref-content";
		return p.size ? ".ref-tool" : null;
	}
	function link(id) {
		const keep = results.some((item) => item.pattern.id === id);
		return nav.href({ pattern: id, section: null, variant: null, file: null }, "", !keep);
	}
	function lookup(id) {
		const item = byId.get(id);
		return item && { id, label: item.title, href: link(item.id), selected: item === selected, meta: item.focus };
	}
	function change(fields, replace = false) {
		cursor = "";
		nav.go(nav.href({ pattern: null, file: null, variant: null, section: null, ...fields }), { search: true, replace });
		if (list) list.scrollTop = 0;
	}
	function clearFilters() {
		change({ category: null });
	}
	function open(event, item) {
		if (!standardClick(event)) return;
		cursor = "";
		if (!direct && results.some((row) => row.pattern.id === item.id)) history.replaceState({ ...history.state, patternSelection: item.id }, "");
		nav.visit(event, { record: item.id, target: ".ref-content", previousPage: nav.previous || location.href });
	}
	function back() {
		if (nav.previous) return history.go(-nav.previous.depth);
		const selectedId = direct?.id;
		change({});
		cursor = selectedId ?? "";
		nav.reveal(".ref-tool");
	}
	function adjacent(delta) {
		const current = results.indexOf(match);
		const next = results[Math.min(results.length - 1, Math.max(0, current + delta))]?.pattern;
		if (!next) return;
		if (delta && document.activeElement?.matches("input[type=search]")) cursor = next.id;
		else {
			cursor = "";
			if (!direct) history.replaceState({ ...history.state, patternSelection: next.id }, "");
			nav.go(link(next.id), { record: next.id, target: ".ref-content", previousPage: nav.previous || location.href });
		}
	}
	function keyboard(e) {
		if (
			e.defaultPrevented ||
			e.metaKey ||
			e.ctrlKey ||
			e.altKey ||
			e.target.closest("input,select,textarea,[contenteditable],dialog") ||
			document.querySelector("dialog[open]")
		)
			return;
		if (e.key === "/") {
			e.preventDefault();
			if (nav.compact && direct) change({});
			toolbar.focus();
		} else if (["[", "]"].includes(e.key)) {
			e.preventDefault();
			adjacent(e.key === "[" ? -1 : 1);
		} else if (e.key === "Escape" && direct && nav.compact) back();
	}
	$effect(() => {
		if (selected && !history.state?.referencePosition) tick().then(() => revealSelection(list));
	});
</script>

{#snippet guidance(text)}
	{#each text.split(/(“(?:[A-Z.][\w.:() ]*|nil)”)/) as part, i}
		{#if i % 2}
			<code><Match text={part.slice(1, -1)} query={query.trim()} /></code>
		{:else}
			<Match text={part} query={query.trim()} />
		{/if}
	{/each}
{/snippet}

<svelte:window onkeydown={keyboard} />
<section bind:this={root} class="recipe-page reference-page themed-controls" class:show-detail={!!direct}>
	<header class="page-header">
		<h1>Pattern Library</h1>
		<p>Find an example by task, table, Lua event or filename. Adapt it to your mod and check the result.</p>
	</header>
	<ReferenceToolbar
		bind:this={toolbar}
		patterns
		{nav}
		{query}
		placeholder="Search patterns, code, tables and events…"
		{scopes}
		{scope}
		{sorts}
		{sort}
		{groups}
		{lookup}
		onSearch={(q) => change({ q }, !!history.state?.referenceSearch)}
		onScope={(s) => change({ language: s === "all" ? null : s })}
		onSort={(s) => change({ sort: s === "name" ? s : null })}
		{activeFilters}
		{clearFilters}
		onNavigate={adjacent}
		onOpen={open}
		focused={!!direct}
	>
		{#snippet filters()}
			<div class="ref-line">
				<span class="recipe-toolbar-kicker">Pattern Type</span>
				{#each Object.entries(patternCategories) as [id, label]}
					<button class="ref-btn" aria-pressed={id === category} onclick={() => change({ category: id === category ? null : id })}
						>{label}</button
					>
				{/each}
			</div>
		{/snippet}
	</ReferenceToolbar>
	<div class="ref-board">
		<aside class="ref-side ref-pane" aria-label="Patterns">
			<div class="ref-row">
				<h2>Patterns</h2>
				<span aria-live="polite">{results.length} of {catalog.length}</span>
			</div>
			<div class="ref-results" data-scroll="entries" bind:this={list}>
				{#each results as { pattern: p, context } (p.id)}
					<a
						class="ref-result"
						aria-current={selected === p ? "true" : undefined}
						data-section={p.id}
						href={link(p.id)}
						onclick={(e) => open(e, p)}
					>
						<span class="ref-glyph"><Icon name={p.languages.includes("lua") ? "method" : "table"} /></span>
						<span
							><strong><Match text={p.title} query={query.trim()} /></strong>
							<small>{patternCategories[p.category]} · {p.languages.map((l) => languageLabels[l]).join(", ")}</small>
							{#if context}<small class="match"><Match text={context} query={query.trim()} /></small>{/if}</span
						>
						<Icon name="right" />
					</a>
				{:else}
					<p>No patterns match your search.</p>
					<button class="ref-btn" onclick={() => change({ category: null, q: null, language: null })}>Clear search and filters</button>
				{/each}
			</div>
		</aside>
		{#if selected}
			{@const p = selected}
			{@const saved = nav.favorites.includes(p.id)}
			<section class="ref-content" aria-label="Selected pattern" tabindex="-1">
				<button class="ref-back ref-mobile" onclick={back}><Icon name="back" />Back to patterns</button>
				{#key p.id}
					<article class="ref-pane">
						<header class="ref-hero recipe-card-heading">
							<div class="ref-line">
								<h3><Match text={p.title} query={query.trim()} /></h3>
								<button
									class="ref-icon ref-star"
									aria-label={saved ? "Remove favorite" : "Add favorite"}
									aria-pressed={saved}
									onclick={() => nav.toggle(p.id)}><Icon name="star" filled={saved} size={20} /></button
								>
								<Copy label="Copy link" value={new URL(nav.href({ pattern: p.id }, "", true), location.origin).href} showLabel />
							</div>
							<p><Match text={p.when} query={query.trim()} /></p>
							<div class="ref-line summary">
								<span class="ref-label">{patternCategories[p.category]}</span>
								{#each p.languages as language}<span>{languageLabels[language]}</span>{/each}
								{#if p.variants}<span>{p.variants.length} alternatives</span>{:else if p.example.files.length > 1}<span
										>{p.example.files.length} related files</span
									>{/if}
							</div>
						</header>
						<div class="recipe-body">
							<div id="requirements" class="guidance" tabindex="-1">
								<section>
									<h4>How it works</h4>
									<p>{@render guidance(p.copy)}</p>
								</section>
								<section>
									<h4>What you need</h4>
									<ul>
										{#each p.deliverables as item}<li>{@render guidance(item)}</li>{/each}
									</ul>
								</section>
							</div>
							<SnippetExample
								example={p.example}
								replaceAdvice={p.replace}
								variant="recipe"
								entry={{ pattern: p.id }}
								{nav}
								points={p.touchpoints}
								variants={p.variants ?? []}
								hit={match?.hit}
								query={query.trim()}
							/>
							<div class="notes" id="test" tabindex="-1">
								<section>
									<h4>Common mistake</h4>
									<p>{p.mistake}</p>
								</section>
								<section>
									<h4>How to test</h4>
									<p>{p.test}</p>
									<div class="ref-line">
										<a class="ref-link" href="/mod-doctor?section=logs">Mod Doctor <Icon name="right" size={14} /></a>
										{#if p.id !== "log-debug-triage"}<a
												class="ref-link"
												href={link("log-debug-triage")}
												onclick={(e) => open(e, byId.get("log-debug-triage"))}
												>Log &amp; Debug Triage <Icon name="right" size={14} /></a
											>{/if}
									</div>
								</section>
							</div>
							<AuthorReferences points={p.touchpoints} {nav} patterns />
						</div>
					</article>
				{/key}
			</section>
		{:else}
			<div class="ref-content ref-pane empty">Try a table such as Buildings or an event such as CityTrained.</div>
		{/if}
	</div>
</section>

<style>
	.recipe-page.reference-page {
		--ref: var(--surface-pattern-accent);
		--ref-panel: #1d1b18;
		--ref-head: #302a1c;
		--ref-line: #403b31;
		--ref-edge: #594f35;
		--ref-field: #12110f;
		--ref-wash: #40371f;
		--ref-muted: #cdc8bc;
		--accent: var(--ref);
	}
	.recipe-page .recipe-card-heading h3 {
		font-size: clamp(1.28rem, 2vw, 1.7rem);
		line-height: 1.2;
		flex: 1 1 15rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.recipe-card-heading .summary {
		color: var(--ref-muted);
		margin: 0.6rem 0 0.25rem;
		font-size: 0.86rem;
	}
	.recipe-body {
		min-width: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.95rem;
		padding: 1rem 1.25rem 1.25rem;
	}
	.recipe-body p,
	.recipe-body ul,
	.empty {
		color: var(--ref-muted);
		line-height: 1.55;
		margin: 0.45rem 0;
		font-size: 0.95rem;
	}
	.guidance {
		display: grid;
		gap: 1rem;
		padding-block-end: 1rem;
		border-bottom: 1px solid var(--ref-line);
		scroll-margin-top: 1rem;
		overflow-wrap: anywhere;
	}
	.guidance p, .guidance ul {
		margin: 0.35rem 0 0;
	}
	.guidance ul {
		list-style: disc;
		padding-inline-start: 1.5rem;
	}
	.guidance li {
		padding-inline-start: 0.2rem;
	}
	.guidance li + li {
		margin-block-start: 0.35rem;
	}
	.guidance li::marker {
		color: var(--ref);
	}
	.guidance code {
		font: 0.9em var(--ref-mono);
		color: var(--ref);
	}
	.empty {
		padding: 1.5rem;
	}
	.recipe-page :global(.ref-tool .ref-btn[aria-pressed="true"]) {
		background: var(--ref-wash);
		color: var(--ref);
		border-color: var(--ref);
	}
	.recipe-toolbar-kicker {
		font-weight: 700;
	}
	.match {
		overflow-wrap: anywhere;
		font-family: var(--ref-mono);
		font-size: 0.8rem;
	}
	.recipe-page .notes {
		display: grid;
		gap: 1.25rem;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
		border-block: 1px solid var(--ref-line);
		padding: 1rem 0;
		scroll-margin-top: 1rem;
	}
	.recipe-body h4 {
		font-size: 1.05rem;
		margin: 0;
	}
	.notes .ref-link {
		padding: 0;
	}
	@media (max-width: 760px) {
		.recipe-body {
			padding: 0.85rem;
		}
		.recipe-card-heading h3 {
			flex-basis: 100% !important;
		}
		.recipe-card-heading .ref-star {
			margin-left: 0;
		}
	}
</style>
