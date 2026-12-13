<script>
	import { onDestroy, tick } from "svelte";
	import { communityGroups } from "../data/communityLinks.js";
	import { siteResourcesById } from "../data/guidedPlannerData.js";
	import { followSection } from "../utils/sectionNavigation.js";
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import CommunityLogo from "./CommunityLogo.svelte";
	import Icon from "./ReferenceIcon.svelte";

	let copied = $state(null);
	let manual = $state(null);
	let copyField = $state();
	let timer;
	let request = 0;

	async function copyLink(item) {
		const id = ++request;
		clearTimeout(timer);
		copied = manual = null;
		try {
			await navigator.clipboard.writeText(item.url);
			if (id !== request) return;
			copied = item;
			timer = setTimeout(() => copied = null, 2000);
		} catch {
			if (id !== request) return;
			manual = item;
			await tick();
			copyField?.select();
		}
	}

	onDestroy(() => {
		request++;
		clearTimeout(timer);
	});
</script>

<section class="directory-page" use:followSection={["resource", "section"]}>
	<h1>Community Links</h1>
	<div class="directory-grid">
		{#each communityGroups as group (group.id)}
			<section class="directory-group" class:featured={group.id === "cmc"} data-section={group.id} tabindex="-1" aria-labelledby={"group-" + group.id}>
				<h2 id={"group-" + group.id}>{group.title}</h2>
				<div class="entries">
					{#each group.items as item (item.id)}
						<div class="resource" data-platform={item.platform}>
							<a class="destination" data-section={item.id} href={item.url} target="_blank" rel="noopener noreferrer">
								<CommunityLogo {item} />
								<span class="content">
									<span class="caption">
										<strong>{item.name}</strong>
										{#if !item.name.endsWith(item.platform)}
											<span class="platform">{item.platform}</span>
										{/if}
									</span>
									<span class="description">{item.description}</span>
								</span>
								<span class="external"><ArrowUpRight /></span>
								<span class="sr-only">Opens in a new tab</span>
							</a>
							<button class="copy" class:success={copied?.id === item.id} aria-label={"Copy link to " + item.name} onclick={() => copyLink(item)}>
								<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
									{#if copied?.id === item.id}
										<path d="m5 12 4 4L19 6" />
									{:else}
										<rect x="8" y="8" width="13" height="13" rx="2.5" />
										<path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1" />
									{/if}
								</svg>
								<span aria-hidden="true">{copied?.id === item.id ? "Copied" : "Copy link"}</span>
							</button>
							{#if manual?.id === item.id}
								<div class="manual">
									<input readonly bind:this={copyField} value={item.url} aria-label={"Link to " + item.name} onfocus={event => event.currentTarget.select()} />
									<button onclick={() => manual = null}>Close</button>
								</div>
							{/if}
						</div>
					{/each}
				</div>
				{#if group.id === "help"}
					<details>
						<summary>What to include when asking for help</summary>
						<ul>
							<li>Describe what you expected, what happened and how to reproduce it.</li>
							<li>Test with only your mod and its required dependencies enabled. Say whether the problem still occurs.</li>
							<li>Share the relevant log lines or a Mod Doctor finding. Remove personal file paths first.</li>
						</ul>
						<a href="/mod-doctor?section=logs"><Icon name={siteResourcesById["mod-doctor"].icon} />Check logs in Mod Doctor</a>
					</details>
				{/if}
			</section>
		{/each}
	</div>
	<span class="sr-only" role="status">{copied ? "Copied link to " + copied.name : manual ? "Select and copy the link manually." : ""}</span>
</section>

<style>
	.directory-page {
		--logo-size: 3.5rem;
		--control-accent: var(--accent-soft);
		--divider: color-mix(in srgb, var(--panel-border) 82%, transparent);
		display: grid;
		gap: 1.15rem;
	}
	h2 { margin: 0; line-height: 1.15; }
	h2 { font-family: var(--font-heading); font-size: clamp(1.15rem, 1.6vw, 1.35rem); margin-bottom: .4rem; }
	.directory-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		align-items: start;
	}
	.directory-group {
		background: var(--panel-bg);
		border: 1px solid var(--panel-border);
		border-radius: 1rem;
		padding: 1.25rem clamp(1rem, 1.6vw, 1.4rem) .4rem;
		box-shadow: 0 4px 12px color-mix(in srgb, var(--shadow-soft) 60%, transparent);
	}
	.featured {
		border-color: color-mix(in srgb, var(--accent) 48%, var(--panel-border));
		background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 9%, var(--panel-bg)), var(--panel-bg) 78%);
	}
	.directory-grid:not(:has(details[open])) .featured {
		align-self: stretch;
		display: grid;
		grid-template-rows: auto 1fr;
	}
	.featured .entries { display: grid; }
	.resource {
		--platform: var(--muted-ink);
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		position: relative;
	}
	.resource[data-platform="Discord"] { --platform: #aab5ff; }
	.resource[data-platform="Reddit"] { --platform: #ff9b73; }
	.resource[data-platform="Google Maps"] { --platform: #87d9c5; }
	.resource[data-platform="Google Sheets"] { --platform: #98e4a6; }
	.resource[data-platform="Fandom"] { --platform: #efb1d7; }
	.resource + .resource, details { border-top: 1px solid var(--divider); }
	.resource::before {
		content: "";
		position: absolute;
		inset: 2px -.55rem;
		pointer-events: none;
		border-radius: .65rem;
	}
	.resource:has(.destination:hover)::before { background: color-mix(in srgb, var(--platform) 6%, transparent); }
	.resource:focus-within::before {
		background: color-mix(in srgb, var(--platform) 10%, transparent);
		box-shadow: inset 0 0 0 1px var(--platform);
	}
	.destination {
		position: relative;
		display: grid;
		grid-template-columns: var(--logo-size) minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		padding: 1.25rem .55rem 1.25rem 0;
		color: var(--ink);
		text-decoration: none;
		align-self: stretch;
	}
	.destination:focus { outline: none; }
	@media (forced-colors: active) {
		.destination:focus { outline: 2px solid Highlight; }
	}
	.destination:is(:hover, :focus) .external { color: var(--platform); }
	.external { display: flex; font-size: 1.25rem; color: var(--muted-ink); }
	.content { display: grid; gap: .2rem; overflow-wrap: anywhere; }
	.caption { display: flex; gap: .12rem .6rem; align-items: baseline; flex-wrap: wrap; }
	strong { font-size: 1.06rem; font-weight: 700; line-height: 1.25; letter-spacing: -.015em; }
	.platform { font-size: .76rem; font-weight: 650; color: var(--platform); }
	.description { color: var(--muted-ink); font-size: .92rem; line-height: 1.4; }
	button { font: inherit; cursor: pointer; color: var(--muted-ink); background: transparent; border: 0; border-radius: .45rem; }
	.copy {
		--button-hover-bg: var(--control-bg);
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		position: relative;
	}
	.copy:is(:hover, :focus-visible) { color: var(--ink); }
	.copy.success { color: var(--surface-support-highlight); }
	.copy span {
		position: absolute;
		right: 0;
		bottom: 100%;
		padding: .23rem .48rem;
		border: 1px solid var(--panel-border);
		border-radius: .38rem;
		background: var(--input-bg);
		font-size: .78rem;
		font-weight: 650;
		white-space: nowrap;
		pointer-events: none;
		visibility: hidden;
	}
	.copy.success span, .copy:focus-visible span { visibility: visible; }
	@media (hover: hover) {
		.copy:hover span { visibility: visible; }
	}
	.manual { display: flex; gap: .5rem; padding-bottom: .6rem; grid-column: 1 / -1; }
	.manual input { flex: 1; min-width: 0; padding: .45rem; color: var(--ink); background: var(--input-bg); border: 1px solid var(--panel-border); }
	details { font-size: .88rem; font-weight: 650; color: var(--accent-soft); }
	details a, summary {
		display: flex;
		align-items: center;
		gap: .3rem;
		color: inherit;
		text-decoration: none;
		min-height: 2.85rem;
		cursor: pointer;
	}
	summary:hover { color: var(--ink); }
	summary { list-style: none; gap: .5rem; }
	summary::-webkit-details-marker { display: none; }
	summary::before { content: "+"; font-size: 1.2rem; }
	details[open] summary::before { content: "−"; }
	ul { margin: 0; padding-inline-start: 1.2rem; color: var(--muted-ink); font-weight: 450; line-height: 1.45; }
	li + li { margin-top: .45rem; }
	details a { width: fit-content; color: var(--surface-support-highlight); }
	details a:hover { text-decoration: underline; }
	.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	@media (max-width: 880px) {
		.directory-grid { grid-template-columns: minmax(0, 1fr); }
	}
	@media (max-width: 550px) {
		.directory-page { --logo-size: 2.75rem; gap: .9rem; }
		.directory-grid { gap: .8rem; }
		.directory-group { padding: 1rem .85rem .25rem; }
		.destination { gap: .55rem; padding: 1rem .25rem 1rem 0; }
		.caption { column-gap: .35rem; }
		strong { font-size: 1rem; }
		.description { font-size: .86rem; }
		.copy { margin-inline-end: -.35rem; }
	}
	@media (pointer: coarse) {
		.copy { width: 44px; height: 44px; }
	}
</style>
