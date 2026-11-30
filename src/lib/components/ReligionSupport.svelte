<svelte:options runes={true} />

<script>
	import { onMount, tick } from "svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import religionSupportData from "../data/religion-support.json";

	const numberFormatter = new Intl.NumberFormat("en-US");
	const PACKS = religionSupportData.packs || [];
	const seasonTypes = new Set(PACKS.filter((pack) => !pack.supplemental).flatMap((pack) => pack.religions.map((religion) => religion.type)));
	const schemaHref = (table, tab = "rows") => `/schema-browser?table=${encodeURIComponent(table)}&tab=${encodeURIComponent(tab)}`;
	const luaHref = (entryId, dataset = "gameEvents") => `/lua-api-explorer?${new URLSearchParams({ dataset, entry: entryId }).toString()}`;
	const RELIGION_RELATED_TOOLS = [
		{
			label: "Religions Table",
			description: "Inspect religion rows, IDs, and text-key wiring.",
			href: schemaHref("Religions", "rows"),
		},
		{
			label: "Beliefs Table",
			description: "Cross check belief payload tables when a religion mechanic depends on founder, follower, or holy-city effects.",
			href: schemaHref("Beliefs", "rows"),
		},
		{
			label: "ReligionFounded Hook",
			description: "Useful Lua event pattern used for founder rewards, holy-city setup, and belief-aware religion logic.",
			href: luaHref("game-event-religionfounded-76"),
		},
		{
			label: "CityConvertsReligion Hook",
			description: "Use this when the mechanic needs to react to city majority religion changes instead of only the founding moment.",
			href: luaHref("game-event-cityconvertsreligion-29"),
		},
		{
			label: "Religion / Belief Pattern",
			description: "Pattern handoff for majority religion gates, dummy buildings, and belief rewards.",
			href: "/pattern-library?pattern=religion-belief-condition-check",
		},
		{
			label: "Text Screen Viewer",
			description: "Quick place to validate localized text output when religion names or pedia strings need UI checking.",
			href: "/text-screen-viewer",
		},
	];

	let dialog;
	let selectedEntry = $state(null);

	async function openEntry(pack, religion, trigger) {
		trigger.focus({ preventScroll: true });
		selectedEntry = { pack, religion };
		await tick();
		dialog.showModal();
	}

	let searchQuery = $state("");
	let selectedPacks = $state([]);

	const normalizedSearch = $derived(normalizeText(searchQuery));
	const hasPackFilter = $derived(selectedPacks.length > 0);
	const filteredPacks = $derived.by(() =>
		PACKS.map((pack) => ({
			...pack,
			religions: pack.religions.filter((religion) => {
				if (hasPackFilter && !selectedPacks.includes(pack.id)) {
					return false;
				}
				if (!normalizedSearch) {
					return true;
				}
				return matchesReligionSearch(pack, religion, normalizedSearch);
			}),
		})).filter((pack) => pack.religions.length),
	);
	const visibleReligionCount = $derived(filteredPacks.reduce((sum, pack) => sum + pack.religions.length, 0));

	onMount(() => {
		if (typeof window === "undefined") {
			return;
		}

		const handleHashNavigation = async () => {
			const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
			if (!hash) {
				return;
			}

			await tick();
			const target = document.getElementById(hash);
			target?.scrollIntoView({ block: "start", behavior: "smooth" });
		};

		void handleHashNavigation();
		window.addEventListener("hashchange", handleHashNavigation);
		return () => window.removeEventListener("hashchange", handleHashNavigation);
	});

	function clearPackFilters() {
		selectedPacks = [];
	}

	function togglePackFilter(packId) {
		selectedPacks = selectedPacks.includes(packId) ? selectedPacks.filter((entry) => entry !== packId) : [...selectedPacks, packId];
	}

	function matchesReligionSearch(pack, religion, query) {
		const fields = [
			pack.title,
			pack.folderName,
			religion.name,
			religion.type,
			religion.cbrxType,
			religion.iconAtlas,
			religion.iconString,
			religion.summary,
			religion.civilopedia,
			religion.sourceFile,
			...(religion.iconFiles || []),
		];
		return fields.some((field) => normalizeText(field).includes(query));
	}

	function normalizeText(value) {
		return String(value || "")
			.toLowerCase()
			.replace(/\s+/g, " ")
			.trim();
	}
</script>

{#snippet symbol(pack, religion)}
	<span
		class="religion-symbol"
		aria-hidden="true"
		style:--sheet={`url("${pack.alphaSheet.url}")`}
		style:--sheet-size={`${pack.alphaSheet.columns * 100}% ${pack.alphaSheet.rows * 100}%`}
		style:--sheet-position={`${100 * (religion.alphaIndex % pack.alphaSheet.columns) / Math.max(1, pack.alphaSheet.columns - 1)}% ${100 * Math.floor(religion.alphaIndex / pack.alphaSheet.columns) / Math.max(1, pack.alphaSheet.rows - 1)}%`}
	></span>
{/snippet}

<section class="hero religion-hero margin-block-end">
	<div class="hero-copy">
		<h1>Religions Support</h1>
		<p>{#if religionSupportData.cbrxReligionCount}CBRX Season 5 includes {religionSupportData.cbrxReligionCount} religion choices. {/if}Browse Tomatekh’s Historical Religions and companion packs for religion types, artwork references, and Civilopedia text.</p>
	</div>
</section>

<section class="viewer-toolbar panel-surface margin-block-end" aria-label="Religion support controls">
	<label class="search-field stack quarter">
		<span>Search Religions, Packs, Or Text</span>
		<input bind:value={searchQuery} type="search" placeholder="shinto, australia, buddhism, mountain, dream..." />
	</label>

	<div class="toolbar-section">
		<div class="toolbar-section-head">
			<span class="toolbar-label uppercase">Pack Filter</span>
		</div>

		<div class="chip-group inline half flex-wrap" role="list" aria-label="Religion pack filter">
			<button class:selected={!hasPackFilter} type="button" onclick={clearPackFilters}>All packs</button>
			{#each PACKS as pack (pack.id)}
				<button class:selected={selectedPacks.includes(pack.id)} type="button" onclick={() => togglePackFilter(pack.id)}>{pack.title}</button>
			{/each}
		</div>
	</div>

	<p class="toolbar-copy">Showing {numberFormatter.format(visibleReligionCount)} catalog entries across {filteredPacks.length} {filteredPacks.length === 1 ? "pack" : "packs"}.</p>
</section>

{#if !visibleReligionCount}
	<p class="status">No religions matched that search or pack filter.</p>
{:else}
	<div class="pack-stack">
		{#each filteredPacks as pack (pack.id)}
			<section class="pack-panel panel-surface" id={pack.id} aria-labelledby={`${pack.id}-heading`}>
				<header class="pack-head inline half flex-wrap">
					<div class="pack-heading">
						<h2 id={`${pack.id}-heading`}>{pack.title}</h2>
						<p>{numberFormatter.format(pack.religions.length)} {pack.religions.length === 1 ? "entry" : "entries"} · {pack.supplemental ? "Supplemental pack outside CBRX Season 5" : pack.folderName}</p>
					</div>
				</header>

				<div class="religion-grid">
					{#each pack.religions as religion (religion.id)}
						<article class="religion-card" id={pack.supplemental && seasonTypes.has(religion.type) ? religion.id : religion.type}>
							<div class="religion-card-head">
								<div class="symbol-tile">{@render symbol(pack, religion)}</div>
								<div class="religion-heading">
									<h3>{religion.name}</h3>
									<code>{religion.type}</code>
								</div>
							</div>
							{#if religion.summary && religion.summary !== religion.name}
								<p class="card-summary">{religion.summary}</p>
							{/if}
							<button type="button" class="entry-action" aria-label={`View details for ${religion.name}`} aria-haspopup="dialog" onclick={(event) => openEntry(pack, religion, event.currentTarget)}>
								View details <span class="detail-chevron" aria-hidden="true"></span>
							</button>
						</article>
					{/each}
				</div>
			</section>
		{/each}
	</div>
{/if}

<dialog class="religion-dialog" dismissedby="any" bind:this={dialog} aria-labelledby="religion-detail-title" onclose={() => selectedEntry = null}>
	{#if selectedEntry}
		{@const { pack, religion } = selectedEntry}
		<header class="detail-head">
			<div class="symbol-tile">{@render symbol(pack, religion)}</div>
			<div class="religion-heading">
				<p>{pack.title}</p>
				<h2 id="religion-detail-title">{religion.name}</h2>
				<code>{religion.type}</code>
			</div>
			<form method="dialog"><button class="close-entry" aria-label="Close religion details">Close</button></form>
		</header>
		<div class="dialog-body">
			{#if religion.cbrxType}
				<p class="redirect">In CBRX Season 5, use <code>{religion.cbrxType}</code> for this tradition.</p>
			{/if}
			{#if religion.civilopedia && religion.civilopedia !== religion.name}
				<section class="pedia-text"><h3>Civilopedia</h3><p>{religion.civilopedia}</p></section>
			{/if}
			<dl class="entry-metadata">
				<div><dt>Source file</dt><dd>{religion.sourceFile}</dd></div>
				<div><dt>Icon atlas · portrait index</dt><dd>{religion.iconAtlas} · {religion.portraitIndex}</dd></div>
				<div><dt>Icon string</dt><dd>{religion.iconString}</dd></div>
				<div><dt>Description key</dt><dd>{religion.descriptionKey}</dd></div>
				<div><dt>Pedia key</dt><dd>{religion.civilopediaKey}</dd></div>
			</dl>
		</div>
	{/if}
</dialog>

<div class="margin-block-start">
	<HelpfulLinksPanel ariaLabel="Related religion support tools" links={RELIGION_RELATED_TOOLS} tone="support" />
</div>

<style>
	.religion-hero {
		display: grid;
		gap: 1rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-support-highlight) 18%, transparent) 0%, transparent 34%),
			linear-gradient(
				135deg,
				color-mix(in oklch, var(--surface-support-panel) 84%, var(--panel-bg) 16%) 0%,
				color-mix(in oklch, var(--surface-support-panel) 72%, var(--surface-support-highlight) 8%) 100%
			);
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 78%, var(--panel-border));
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--surface-support-highlight) 12%, transparent),
			0 8px 20px color-mix(in oklch, var(--shadow-soft) 64%, transparent);
	}

	.panel-surface,
	.religion-card {
		--panel-surface-radius: 0.9rem;
		--panel-surface-border: color-mix(in oklch, var(--surface-support-border) 72%, var(--panel-border));
		--panel-surface-background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-support-highlight) 11%, transparent) 0%, transparent 30%),
			color-mix(in oklch, var(--surface-support-panel) 74%, var(--panel-bg) 26%);
		--panel-surface-shadow: inset 0 1px 0 color-mix(in srgb, var(--surface-support-highlight) 10%, transparent), 0 8px 12px color-mix(in oklch, var(--shadow-soft) 64%, transparent);
	}

	.religion-card {
		border-radius: var(--panel-surface-radius);
		border: 1px solid var(--panel-surface-border);
		background: var(--panel-surface-background);
		box-shadow: var(--panel-surface-shadow);
	}

	.toolbar-copy,
	.pack-heading p,
	.card-summary {
		color: var(--muted-ink);
	}

	.viewer-toolbar,
	.pack-panel {
		padding: 1.05rem 1rem;
	}

	.viewer-toolbar {
		--viewer-toolbar-gap: 0.8rem;
		grid-template-columns: minmax(0, 1fr);
	}

	.toolbar-section,
	.search-field {
		display: grid;
		gap: 0.4rem;
	}

	.toolbar-section-head {
		--toolbar-section-head-gap: 0.12rem;
	}

	.toolbar-label,
	.search-field span {
		color: color-mix(in oklch, var(--surface-support-highlight-strong) 72%, var(--ink));
	}

	.toolbar-label {
		--toolbar-label-color: color-mix(in oklch, var(--surface-support-highlight-strong) 72%, var(--ink));
	}

	.search-field span {
		font-size: 0.74rem;
		font-weight: 700;
		letter-spacing: 0.13em;
		text-transform: uppercase;
	}

	.search-field input {
		inline-size: 100%;
		min-inline-size: 0;
		padding: 0.66rem 0.8rem;
		border-radius: 0.78rem;
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 74%, var(--panel-border));
		background: var(--input-bg);
		color: var(--ink);
	}

	.chip-group {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}

	.chip-group button {
		padding: 0.4rem 0.65rem;
		border-radius: 999px;
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 75%, var(--panel-border));
		background: color-mix(in oklch, var(--control-bg) 84%, var(--panel-bg) 16%);
		color: var(--ink);
		text-decoration: none;
		font-size: 0.74rem;
		line-height: 1.2;
	}

	.chip-group button.selected {
		background: color-mix(in oklch, var(--surface-support-highlight) 25%, var(--control-bg));
		border-color: color-mix(in oklch, var(--surface-support-highlight) 65%, var(--surface-support-border));
	}

	.pack-stack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.95rem;
	}

	:global(.route-shell:has(.religion-dialog)) { min-inline-size: 0; }

	.pack-head {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
		justify-content: space-between;
		align-items: flex-start;
		margin-block-end: 0.9rem;
	}

	.pack-heading {
		display: grid;
		gap: 0.22rem;
	}

	.pack-heading h2,
	.religion-heading h3 {
		margin: 0;
		font-family: "Rockwell", "Palatino Linotype", serif;
	}

	.religion-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 0.8rem;
	}

	.religion-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.85rem;
		padding: 1rem;
		min-inline-size: 0;
	}

	.religion-card:hover, .religion-card:focus-within {
		border-color: var(--surface-support-highlight);
	}

	.religion-card-head, .detail-head {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.9rem;
	}

	.symbol-tile {
		display: grid;
		place-items: center;
		inline-size: 4rem;
		block-size: 4rem;
		border-radius: 0.8rem;
		border: 1px solid var(--surface-support-border);
		background: linear-gradient(145deg, color-mix(in srgb, var(--surface-support-highlight) 12%, var(--surface-support-panel)), var(--surface-support-panel));
	}

	.religion-symbol {
		inline-size: 3rem;
		aspect-ratio: 1;
		background-color: var(--surface-support-highlight-strong);
		mask: var(--sheet) var(--sheet-position) / var(--sheet-size) no-repeat;
	}

	.religion-heading h3, .religion-heading h2 { margin: 0; line-height: 1.15; }
	.religion-heading h3 { font-size: 1.22rem; }
	.religion-heading code, .entry-metadata dd, .redirect code {
		overflow-wrap: anywhere;
		font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
		color: var(--surface-support-highlight-strong);
	}
	.religion-heading code { display: block; margin-top: 0.3rem; font-size: 0.78rem; }
	.card-summary {
		margin: 0;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		overflow: hidden;
		font-size: 0.9rem;
		line-height: 1.45;
	}
	.entry-action {
		display: inline-flex;
		align-items: center;
		gap: 0.45em;
		margin-top: auto;
		padding: 0.25rem 0;
		background: transparent;
		color: var(--surface-support-highlight);
		font-weight: 600;
		border: 0;
		cursor: pointer;
	}
	.entry-action::after { content: ""; position: absolute; inset: 0; border-radius: 0.9rem; }
	.entry-action:not(:disabled):hover { transform: none; box-shadow: none; --button-hover-bg: transparent; }
	.detail-chevron {
		inline-size: 0.45em;
		block-size: 0.45em;
		border: solid currentColor;
		border-width: 1.5px 1.5px 0 0;
		transform: rotate(45deg);
	}

	.religion-dialog {
		margin: auto;
		padding: 0;
		width: min(42rem, calc(100% - 2rem));
		max-height: min(48rem, 88dvh);
		color: var(--ink);
		background: var(--surface-support-panel);
		border: 1px solid var(--surface-support-border);
		border-radius: 1rem;
		box-shadow: 0 1rem 4rem #0009;
	}
	.religion-dialog[open] { display: flex; flex-direction: column; }
	.religion-dialog::backdrop { background: rgb(0 0 0 / 0.72); }
	:global(html:has(.religion-dialog)) { scrollbar-gutter: stable; }
	:global(html:has(.religion-dialog[open])) { overflow: hidden; }
	.detail-head {
		grid-template-columns: auto minmax(0, 1fr) auto;
		padding: 1.1rem;
		border-bottom: 1px solid var(--surface-support-border);
	}
	.detail-head p { margin: 0 0 0.35rem; color: var(--muted-ink); font-size: 0.8rem; }
	.detail-head h2 { font-family: "Rockwell", "Palatino Linotype", serif; }
	.close-entry {
		border: 1px solid var(--surface-support-border);
		border-radius: 0.5rem;
		background: var(--control-bg);
		color: var(--ink);
		padding: 0.4rem 0.65rem;
		cursor: pointer;
	}
	.dialog-body { overflow: auto; overscroll-behavior: contain; padding: 1.1rem; }
	.pedia-text h3 { margin: 0 0 0.6rem; font-size: 1rem; }
	.pedia-text p { white-space: pre-line; line-height: 1.55; margin: 0 0 1.3rem; }
	.redirect { margin: 0 0 1rem; }
	.entry-metadata { margin: 0; }
	.entry-metadata div {
		display: grid;
		grid-template-columns: minmax(7rem, 1fr) minmax(0, 2fr);
		gap: 0.75rem;
		padding: 0.55rem 0;
		border-top: 1px solid var(--surface-support-border);
		font-size: 0.85rem;
	}
	.entry-metadata dt { color: var(--muted-ink); }
	.entry-metadata dd { margin: 0; }
	@media (max-width: 640px) {
		.religion-grid { grid-template-columns: minmax(0, 1fr); }
	}
</style>
