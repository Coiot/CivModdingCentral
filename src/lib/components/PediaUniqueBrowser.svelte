<script>
	import portraits from "../data/pedia-unique-portraits.json";
	import { resolveFandomImageUrl } from "../utils/fandomImages.js";
	import { tick } from "svelte";
	import { SvelteSet } from "svelte/reactivity";
	import PediaInlineText from "./PediaInlineText.svelte";
	import { UNIQUE_INDEX, uniqueEntryHref } from "../utils/pediaUniques.js";

	let { pages, path, follow } = $props();
	const page = $derived(pages.get(path));
	const catalog = "/modded-civs-pedia";
	const categories = $derived(page?.path === UNIQUE_INDEX
		? page.children : []);
	// Stock portraits from the Game Art Gallery: Tradition, Library, Farm, Knight and Writing.
	const categoryArt = {
		buildings: "15bacdefa5d26e5b0943",
		improvements: "6bc6c820cd5af3745664",
		units: "b3568b56bca6ddcd487f",
	};
	function categoryIcon(url) {
		const kind = url.slice(UNIQUE_INDEX.length + 1).split("/")[0];
		return "/gallery-assets/images/" + (categoryArt[kind] || "66fda07c7eb4765da350") + ".png";
	}
	function portraitUrl(row) {
		const key = resolveFandomImageUrl(row.unique.artUrl) || row.href + "#" + row.unique.name;
		const file = portraits[key];
		return file ? "/pedia-unique-icons/" + file : row.unique.artUrl;
	}
	const failedPortraits = new SvelteSet();
	let dialog;
	let selected = $state(null);
	async function openDetails(row, trigger) {
		trigger.focus({ preventScroll: true });
		selected = row;
		await tick();
		dialog.showModal();
	}
</script>

<section class="browser" aria-label={page?.title || "Unique lists"}>
	<nav class="crumbs" aria-label="Pedia breadcrumbs">
		<a class="control" href={catalog} onclick={(e) => follow(e, catalog)}><span aria-hidden="true">←</span> Back to civilizations</a>
		{#if path !== UNIQUE_INDEX}
			<span aria-hidden="true">›</span><a href={UNIQUE_INDEX} onclick={(e) => follow(e, UNIQUE_INDEX)}>Browse uniques</a>
		{/if}
		{#if page?.parent && page.parent !== UNIQUE_INDEX}
			<span aria-hidden="true">›</span><a href={page.parent} onclick={(e) => follow(e, page.parent)}>{pages.get(page.parent).title}</a>
		{/if}
	</nav>
	{#if path !== UNIQUE_INDEX}
	<header class="page-heading">
		{#if !page || page.parent === UNIQUE_INDEX}
			<img class="heading-icon" src={categoryIcon(path)} alt="" />
		{/if}
		<h2 class="section-title">{page?.title || "Unique list unavailable"}</h2>
		{#if page && path !== UNIQUE_INDEX}<span class="count">{page.rows.length} {page.rows.length === 1 ? "unique" : "uniques"}</span>{/if}
	</header>
	{/if}
	{#if page?.path === UNIQUE_INDEX}
		<div class="categories">
			{#each categories as group (group.path)}
				<section class="category surface">
					<a class="category-link" href={group.path} onclick={(e) => follow(e, group.path)}>
						<img class="category-icon" src={categoryIcon(group.path)} alt="" />
						<div>
							<h3>{group.title}</h3>
							<span class="metadata">{group.rows.length} {group.rows.length === 1 ? "unique" : "uniques"}</span>
						</div>
						<span class="forward" aria-hidden="true">›</span>
					</a>
					{@render replacements(group)}
				</section>
			{/each}
		</div>
		{#if !page.children.length}<p>No uniques recorded yet.</p>{/if}
	{:else if page}
		{@render replacements(page)}
		<div class="results" role="list">
			{#each page.rows as row (row)}
				<article class="result surface" role="listitem">
					{@render portrait(row)}
					<div class="result-copy">
						<h3><a class="name" href={uniqueEntryHref(row)} onclick={(e) => follow(e, uniqueEntryHref(row))}>{row.unique.name}</a></h3>
						<p class="metadata">{row.title}{row.leader ? " · " + row.leader : ""}</p>
						{#if row.versions.length}
							<div class="related">{#each row.versions as version}<a href={uniqueEntryHref(row, version)}>{version}</a>{/each}</div>
						{/if}
						{#if page.parent === UNIQUE_INDEX && row.links.length}
							<div class="related">{#each row.links as link}<a href={link.path} onclick={(e) => follow(e, link.path)}>{link.label}</a>{/each}</div>
						{/if}
						{#if row.unique.body || row.unique.bullets?.length}
							<button class="control" type="button" aria-haspopup="dialog" aria-label={"Details for " + row.unique.name}
								onclick={(e) => openDetails(row, e.currentTarget)}>Details <span aria-hidden="true">›</span></button>
						{/if}
					</div>
				</article>
			{/each}
		</div>
	{:else}
		<p>No matching uniques were found in the Pedia.</p>
	{/if}
</section>

{#snippet replacements(group)}
	{#if group.children.length}
		<details class="replacements">
			<summary>Browse by replacement <span class="count">{group.children.length}</span></summary>
			<nav class="chips" aria-label={group.title + " by replacement"}>
				{#each group.children as child (child.path)}
					<a href={child.path} onclick={(e) => follow(e, child.path)}>{child.label} <span>{child.rows.length}</span></a>
				{/each}
			</nav>
		</details>
	{/if}
{/snippet}

{#snippet portrait(row)}
	{@const src = portraitUrl(row)}
	<div class="portrait" aria-hidden="true">
		{#if src && !failedPortraits.has(src)}
			<img {src} alt="" loading="lazy" referrerpolicy="no-referrer" onerror={() => failedPortraits.add(src)} />
		{:else}
			<span>{row.unique.name.trim().slice(0, 1)}</span>
		{/if}
	</div>
{/snippet}

<dialog bind:this={dialog} aria-labelledby="pedia-unique-detail-title" class="unique-dialog" onclose={() => selected = null}>
	{#if selected}
		<header class="detail-head">
			{@render portrait(selected)}
			<div>
				<h2 id="pedia-unique-detail-title">{selected.unique.name}</h2>
				<p class="metadata">{selected.title}{selected.leader ? " · " + selected.leader : ""}</p>
			</div>
			<button type="button" class="control" onclick={() => dialog.close()}>Close</button>
		</header>
		<div class="detail-copy">
			{#if selected.unique.body}<PediaInlineText as="p" text={selected.unique.body} templateRefs={selected.templateRefs} />{/if}
			{#if selected.unique.bullets?.length}
				<ul>{#each selected.unique.bullets as bullet}<li><PediaInlineText text={bullet} templateRefs={selected.templateRefs} /></li>{/each}</ul>
			{/if}
		</div>
	{/if}
</dialog>

<style>
	.browser, .unique-dialog {
		color: var(--ink);
		background: var(--pedia-panel);
		border: 1px solid var(--pedia-border);
		border-radius: 1rem;
		box-shadow: var(--pedia-shadow);
	}
	.browser { display: grid; gap: 1rem; min-width: 0; padding: clamp(1rem, 2vw, 1.5rem); }
	.browser a, .control { text-decoration: none; }
	.crumbs, .related, .chips { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
	.crumbs { color: var(--muted-ink); font-size: .86rem; }
	.crumbs a, .related a {
		color: var(--pedia-accent-strong);
		font-weight: 650;
	}
	.crumbs a:not(.control):hover, .related a:hover, .name:hover, .category-link:hover h3 { text-decoration: underline; text-underline-offset: .18em; }
	.page-heading { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; }
	.heading-icon { width: 3rem; height: 3rem; object-fit: contain; }
	.count, .chips a span { color: var(--pedia-accent-strong); font-size: .8rem; font-weight: 750; }
	.page-heading .count {
		padding: .25rem .65rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--pedia-accent) 10%, var(--pedia-panel-soft));
	}
	.categories, .results { display: grid; gap: .9rem; }
	.categories { grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); align-items: start; }
	.results { grid-template-columns: repeat(auto-fill, minmax(min(100%, 21rem), 1fr)); }
	.surface {
		min-width: 0;
		border: 1px solid var(--pedia-border);
		border-radius: 1rem;
		background: radial-gradient(ellipse at top right, color-mix(in srgb, var(--pedia-accent) 12%, transparent), transparent 62%), var(--pedia-panel-soft);
		box-shadow: var(--pedia-shadow-soft);
	}
	.category-link, .result, .detail-head { display: grid; align-items: center; gap: 1rem; padding: 1rem; }
	.category-link { grid-template-columns: auto 1fr auto; color: var(--ink); border-radius: inherit; }
	.category-icon { width: 4.25rem; height: 4.25rem; object-fit: contain; }
	.browser h3, .detail-head h2 { font: 700 1.2rem/1.25 var(--font-heading); }
	.forward { color: var(--pedia-accent-strong); font-size: 1.5rem; }
	.metadata { color: var(--muted-ink); font-size: .92rem; line-height: 1.4; }
	.replacements { background: var(--pedia-panel-soft); border: 1px solid var(--pedia-border); border-radius: .8rem; }
	.category .replacements { border-width: 1px 0 0; border-radius: 0 0 1rem 1rem; }
	.replacements summary { display: flex; align-items: center; gap: .5rem; cursor: pointer; padding: .75rem 1rem; font-weight: 700; font-size: .9rem; }
	.replacements summary::before { content: "›"; margin: 0 .15rem 0 0; color: var(--pedia-accent-strong); font-size: 1.25rem; line-height: 1; }
	.replacements[open] summary::before { transform: rotate(90deg); }
	.chips { padding: 0 1rem 1rem; }
	.chips a, .control {
		display: inline-flex; align-items: baseline; gap: .5rem; width: fit-content;
		background: color-mix(in srgb, var(--pedia-panel-soft) 88%, var(--control-bg));
		border: 1px solid var(--pedia-border); border-radius: .6rem; padding: .43rem .7rem;
		color: var(--ink); font: 700 .86rem/1.25 var(--font-body);
	}
	.chips a { border-radius: 999px; }
	.chips a:hover, .control:hover { background: color-mix(in srgb, var(--pedia-accent) 14%, var(--pedia-panel-soft)); border-color: var(--pedia-accent); }
	.control span { color: var(--pedia-accent-strong); }
	.result { grid-template-columns: auto minmax(0, 1fr); align-content: start; }
	.portrait {
		width: clamp(5rem, 6.5vw, 6.75rem); aspect-ratio: 1; display: grid; place-items: center;
	}
	.portrait span {
		width: 100%; height: 100%; display: grid; place-items: center;
		border-radius: 50%; background: radial-gradient(circle, var(--pedia-panel-soft), color-mix(in srgb, var(--pedia-accent) 12%, var(--pedia-panel)));
		box-shadow: inset 0 0 0 1px var(--pedia-border);
		color: var(--pedia-accent-strong); font: 700 2rem var(--font-heading);
	}
	.portrait img { width: 100%; height: 100%; object-fit: contain; }
	.result-copy { display: grid; gap: .35rem; overflow-wrap: anywhere; }
	.name { color: var(--ink); }
	.name:hover { color: var(--pedia-accent-strong); }
	.related { font-size: .8rem; }
	.result-copy .control { margin-top: .25rem; }
	.unique-dialog { margin: auto; padding: 0; width: min(36rem, calc(100% - 2rem)); max-height: 85dvh; }
	.unique-dialog[open] { display: flex; flex-direction: column; }
	.unique-dialog::backdrop { background: rgb(0 0 0 / .72); }
	:global(html:has(.unique-dialog[open])) { overflow: hidden; }
	:global(html:has(.unique-dialog)) { scrollbar-gutter: stable; }
	.detail-head { grid-template-columns: auto minmax(0,1fr) auto; border-bottom: 1px solid var(--pedia-border); }
	.detail-head .portrait { width: 4rem; }
	.detail-head h2 { overflow-wrap: anywhere; }
	.detail-copy { overflow: auto; overscroll-behavior: contain; padding: 1.25rem; line-height: 1.6; }
	.detail-copy ul { padding-inline-start: 1.25rem; list-style: disc; }
	.detail-copy li + li, .detail-copy ul:not(:first-child) { margin-top: .5rem; }
	@media (max-width: 640px) {
		.categories { grid-template-columns: 1fr; }
		.result, .detail-head { gap: .7rem; padding: .85rem; }
		.detail-head .portrait { width: 3rem; }
	}
</style>
