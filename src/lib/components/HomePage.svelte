<script module>
	import { linkSurfaceClass } from "../utils/siteLinks.js";
	import SiteResourceDirectory from "./SiteResourceDirectory.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import PediaArtwork, { uniquePortrait } from "./PediaArtwork.svelte";
	import luaData from "../data/civ-lua-api.json";
	import { siteResourceGroups } from "../data/guidedPlannerData.js";
	import { libraryGroups, sampleEntries } from "../data/homeLibrary.js";
	import { BUILTIN_MODDED_CIVS } from "../data/moddedCivsPedia.js";
	import { CURRENT_VERSION, bundledTools, workshopUploaderDownloadCards, workshopPlatformIcons } from "../data/workshopUploaderReleaseData.js";

	const library = libraryGroups(luaData);
	const civilizations = BUILTIN_MODDED_CIVS.filter(entry => entry.slug && entry.title && entry.leader);
	const publishing = siteResourceGroups.find(group => group.id === "ship").items;
	const stepLabels = {
		"modinfo-builder": "Build manifest",
		"mod-doctor": "Check mod",
		"civ5mod-packager": "Package",
		"workshop-uploader": "Upload",
	};

	// Keep the same picks when visitors return to the homepage with Back.
	let selectedCuratedEntries = $state.raw(pickLibrary());
	let selectedPediaEntries = $state.raw(sampleEntries(civilizations, 3));

	function pickLibrary(previous = []) {
		return library.flatMap(group => sampleEntries(group, 1, previous));
	}
</script>

<script>
	let announcement = $state("");
	let failedMaps = $state({});

	function refreshCuratedEntries() {
		selectedCuratedEntries = pickLibrary(selectedCuratedEntries);
		announcement = "New library picks. " + selectedCuratedEntries.map(entry => entry.title).join(", ");
	}

	function refreshHomepagePediaEntries() {
		selectedPediaEntries = sampleEntries(civilizations, 3, selectedPediaEntries);
		announcement = "New civilizations. " + selectedPediaEntries.map(entry => entry.title).join(", ");
	}
</script>

<section class="home-page">
	<header class="hero home-hero">
		<div class="hero-copy stack">
			<h1>Civ Modding Central</h1>
			<p>Build a civilization for Civ V, from initial research and planning to its Workshop release.</p>
		</div>
	</header>

	<section class="home-section home-onramp">
		<header class="section-heading">
			<h2 class="section-title">Getting Started</h2>
			<p class="section-copy">
				The fastest way to get unstuck is to stop treating civ modding like one huge task.
				Use our templates to get past the blank page and our planner to guide you through the rest, one step at a time.
			</p>
		</header>
		<div class="onramp-grid">
			<a class="onramp-card is-generator" href="/template-generators?generator=civilization-starter">
				<span class="onramp-kicker">Step 1</span>
				<h3 class="card-title">Civilization Starter</h3>
				<p class="card-copy">
					Copying someone else’s civ can be intimidating when you’re not sure which parts are safe to change.
					The starter gives you a fresh set of files to experiment with.
				</p>
				<ul>
					<li>Try the example names or fill in your own civ, leader, and uniques.</li>
					<li>Download six starter files for your civ’s code, text, art, and mod support in one ZIP.</li>
					<li>Try writing your civ’s description first. The code can wait.</li>
				</ul>
			</a>
			<a class="onramp-card is-path" href="/guided-planner">
				<span class="onramp-kicker">Step 2</span>
				<h3 class="card-title">Guided Planner</h3>
				<p class="card-copy">
					You don’t need to know how to do everything before you start. Pick a part you’re excited about, like drawing your civ’s icon, and the planner will guide you from there.
				</p>
				<ul>
					<li>See which tasks depend on others and how much work each takes.</li>
					<li>Follow step-by-step instructions with links to tools and examples.</li>
					<li>Check off what you’ve finished. Your progress is saved in this browser.</li>
				</ul>
			</a>
		</div>
	</section>

	<span class="sr-only" role="status">{announcement}</span>
	<section class="home-section home-curated">
		<header class="section-heading spotlight-heading">
			<h2 class="section-title">Explore the Library</h2>
			<p class="section-copy">
				Have an idea but aren’t sure how to make it work? We have code examples you can adapt,
				game data you can look up, and learning resources that help you build your mod.
			</p>
			<div class="section-actions">
				<button type="button" class="section-refresh" onclick={refreshCuratedEntries} aria-controls="library-picks">
					<Icon name="shuffle" /> Shuffle picks
				</button>
			</div>
		</header>
		<div class="curated-grid" id="library-picks">
			{#each selectedCuratedEntries as entry (entry.href)}
				<a class={["curated-card", linkSurfaceClass(entry.href)]} class:mod-doctor-card={entry.href === "/mod-doctor"} href={entry.href}>
					<span class="surface-badge">{entry.kicker}</span>
					<h3 class="card-title">{entry.title}</h3>
					{#if entry.identifier}<code>{entry.identifier}</code>{/if}
					<p class="card-copy">{entry.copy}</p>
					<span class="card-link">{entry.action} <Icon name="arrow" /></span>
				</a>
			{/each}
		</div>
	</section>

	<section class="home-section home-pedia-spotlight">
		<header class="section-heading spotlight-heading">
			<h2 class="section-title">Modded Civs Pedia Spotlight</h2>
			<p class="section-copy">
				Looking for ideas for your own civ? Open an entry to see how other modders turned history into unique abilities, units, and buildings.
			</p>
			<div class="section-actions">
				<a class="card-link" href="/modded-civs-pedia">Browse all civilizations <Icon name="arrow" /></a>
				<button type="button" class="section-refresh" onclick={refreshHomepagePediaEntries} aria-controls="spotlight-picks">
					<Icon name="shuffle" /> More civilizations
				</button>
			</div>
		</header>
		<div class="pedia-spotlight-grid" id="spotlight-picks">
			{#each selectedPediaEntries as entry (entry.id)}
				{@const href = "/modded-civs-pedia/civilizations/" + entry.slug}
				{@const art = entry.presentation}
				{@const showMap = art?.mapImageUrl && !failedMaps[entry.id]}
				<a class="pedia-spotlight-card" class:has-map={showMap} {href}
					style:--spotlight-background={art?.colors?.background || "#3b2d20"}
					style:--catalog-accent={art?.colors?.icon || "#d5b36b"}>
					<div class="pedia-spotlight-main">
						<span class="pedia-spotlight-icon">
							<PediaArtwork src={art?.iconImageUrl} initials={entry.title.replace(/^The /i, "").slice(0, 2).toUpperCase()} />
						</span>
						<div>
							<h3 class="card-title">{entry.title}</h3>
							<div class="pedia-spotlight-meta">
								<span><strong>Leader</strong> {entry.leader}</span>
								{#if entry.identity?.capital}<span><strong>Capital</strong> {entry.identity.capital}</span>{/if}
							</div>
						</div>
					</div>
					{#if showMap}
						<img class="spotlight-map" src={art.mapImageUrl} alt={entry.title + " map"} loading="lazy"
							referrerpolicy="no-referrer" onerror={() => failedMaps[entry.id] = true} />
					{/if}
					<div class="pedia-spotlight-uniques">
						{#each entry.uniques as unique}
							<figure title={unique.name || unique.slot}>
								<span class="unique-portrait">
									<PediaArtwork src={uniquePortrait(unique, href)} alternate={unique.artUrl} initials={unique.name.slice(0, 1) || "?"} />
								</span>
								<figcaption>{unique.name || unique.slot}</figcaption>
							</figure>
						{/each}
					</div>
				</a>
			{/each}
		</div>
	</section>

	<section class="home-section home-workshop is-publish">
		<header class="section-heading">
			<div class="section-toolbar">
				<h2 class="section-title">Release & Distribute</h2>
				<a class="card-link" href="/community-links">Community help <Icon name="arrow" /></a>
			</div>
			<p class="section-copy">
				Ready to share your first civ? The first three tools below help you tell Civ V which files to load, catch common errors,
				and package your mod into a single file. You can do all three in your browser.
			</p>
		</header>
		<article class="workshop-feature-card">
			<div class="workshop-download-copy">
				<div class="workshop-overview">
					<div class="release-info">
						<span class="workshop-kicker">Standalone App</span>
						<span>v{CURRENT_VERSION}</span>
					</div>
					<h3 class="card-title">CMC Workshop Uploader</h3>
					<p>{bundledTools}</p>
					<p>
						The uploader comes with QoL enhancements which makes it a better, faster alternative to the now deprecated and unsupported ModBuddy.
					</p>
				</div>
				<div class="workshop-setup">
					<h3 class="card-title"><Icon name="steam" size={24} /> Steam sign-in</h3>
					<p>Sign in to Steam with an account that owns Civilization V.</p>
					<a class="card-link" href="/workshop-uploader?section=installation">Setup instructions <Icon name="arrow" /></a>
				</div>
			</div>
			<div class="workshop-download-stack">
				{#each workshopUploaderDownloadCards as card (card.id)}
					<svelte:element this={card.available ? "a" : "span"} class="platform-download" href={card.href || undefined}
						target={card.available ? "_blank" : undefined} rel={card.available ? "noopener noreferrer" : undefined}
						aria-disabled={!card.available || undefined}>
						<svg viewBox="0 0 640 640" aria-hidden="true"><path d={workshopPlatformIcons[card.id]} /></svg>
						<span>
							<strong>{card.available ? "Download for " : ""}{card.title}</strong>
							<small>{card.formats}{#if !card.available} · {card.actionLabel}{/if}</small>
						</span>
					</svelte:element>
				{/each}
			</div>
		</article>
		<ol class="release-steps">
			{#each publishing as tool, index (tool.id)}
				<li>
					<a href={tool.href}>
						<span class="step-number">{index + 1}</span>
						<span><strong>{stepLabels[tool.id]}</strong><small>{tool.label}</small></span>
						<Icon name="arrow" />
					</a>
				</li>
			{/each}
		</ol>
	</section>

	<SiteResourceDirectory groups={siteResourceGroups} showArrows={false} />
</section>

<style>
	.home-page {
		display: grid;
		gap: 1.6rem;
		grid-template-columns: minmax(0, 1fr);
		--home-border: color-mix(in srgb, var(--border-color, rgba(255, 255, 255, 0.14)) 82%, #85511a 5%);
		--home-muted-border: color-mix(in srgb, var(--border-color, rgba(255, 255, 255, 0.14)) 92%, white 8%);
		--home-panel: color-mix(in srgb, var(--surface-color, rgba(14, 18, 24, 0.94)) 88%, #1e140d 12%);
		--home-shadow: 0 6px 10px color-mix(in srgb, black 70%, transparent);
	}

	.home-hero {
		display: flex;
		align-items: flex-end;
		min-block-size: 235px;
		background:
			linear-gradient(90deg, rgb(14 16 17 / 92%), rgb(14 16 17 / 55%) 45%, transparent 78%),
			#201f19 url("/brand/civ-terrain-hero.jpg") center / cover;
		padding: 2rem;
		border-radius: 8px;
	}

	.home-hero h1 {
		font-size: 2.75rem;
		line-height: 1.07;
		color: white;
	}

	.home-hero p {
		max-inline-size: 34ch;
		color: #f4f1e9;
		line-height: 1.45;
	}

	.home-hero,
	.home-section {
		box-shadow: var(--home-shadow);
		border: 1px solid var(--home-border);
	}

	.home-section {
		border-radius: 1.15rem;
	}

	.hero-copy {
		align-content: start;
		--hero-copy-gap: 1rem;
	}

	.onramp-card.is-generator {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-generator-highlight) 22%, transparent) 0%, transparent 36%),
			linear-gradient(
				168deg,
				color-mix(in srgb, var(--surface-generator-panel) 78%, var(--control-bg)) 0%,
				color-mix(in srgb, #1b1323 56%, var(--control-bg)) 58%,
				color-mix(in srgb, var(--control-bg) 76%, #171018 24%) 100%
			);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--surface-generator-highlight) 18%, transparent),
			0 6px 10px color-mix(in srgb, #0f0914 34%, transparent);
		border-color: color-mix(in srgb, var(--surface-generator-highlight) 62%, var(--home-muted-border));
	}

	.onramp-card.is-generator:hover {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-generator-highlight) 32%, transparent) 0%, transparent 38%),
			linear-gradient(
				168deg,
				color-mix(in srgb, var(--surface-generator-panel) 84%, var(--control-bg)) 0%,
				color-mix(in srgb, #20152b 60%, var(--control-bg)) 58%,
				color-mix(in srgb, var(--control-bg) 68%, #171018 32%) 100%
			);
		border-color: color-mix(in srgb, var(--surface-generator-highlight) 82%, var(--home-muted-border));
	}

	.onramp-card.is-path {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-planner-highlight) 20%, transparent) 0%, transparent 34%),
			linear-gradient(
				168deg,
				color-mix(in srgb, var(--surface-planner-panel) 76%, var(--control-bg)) 0%,
				color-mix(in srgb, #2f2619 54%, var(--control-bg)) 58%,
				color-mix(in srgb, var(--control-bg) 80%, #1c160f 20%) 100%
			);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, var(--surface-planner-highlight) 18%, transparent),
			0 6px 8px color-mix(in srgb, #15110a 34%, transparent);
		border-color: color-mix(in srgb, var(--surface-planner-highlight) 62%, var(--home-muted-border));
	}

	.onramp-card.is-path:hover {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-planner-highlight) 30%, transparent) 0%, transparent 38%),
			linear-gradient(
				168deg,
				color-mix(in srgb, var(--surface-planner-panel) 84%, var(--control-bg)) 0%,
				color-mix(in srgb, #382d1e 60%, var(--control-bg)) 58%,
				color-mix(in srgb, var(--control-bg) 72%, #1c160f 28%) 100%
			);
		border-color: color-mix(in srgb, var(--surface-planner-highlight) 82%, var(--home-muted-border));
	}

	@media (max-width: 600px) {
		.home-hero {
			padding: 1.15rem;
			background-image: linear-gradient(0deg, rgb(14 16 17 / 96%), rgb(14 16 17 / 66%) 58%, transparent), url("/brand/civ-terrain-hero.jpg");
			background-position: 60% center;
		}

		.home-hero h1 {
			font-size: 2rem;
		}
	}

	.home-section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding: 1.25rem;
		background: var(--home-panel);
	}
	.section-toolbar, .section-actions, .release-info {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: .5rem 1.25rem;
	}
	.section-title { line-height: 1.25; }
	.section-refresh, .card-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: .5rem;
		text-decoration: none;
		font-weight: 800;
		font-size: .92rem;
		color: var(--surface-highlight-strong, var(--surface-schema-highlight-strong));
	}
	.card-link:hover, a:hover .card-link, a:focus-visible .card-link {
		text-decoration: underline;
		text-underline-offset: .2em;
	}
	.section-refresh {
		min-block-size: 2.75rem;
		background: var(--control-bg);
		border: 1px solid var(--home-muted-border);
		color: var(--ink);
		padding: .5rem 1rem;
		border-radius: 2rem;
	}
	.section-refresh:hover { border-color: var(--surface-schema-highlight); }
	.onramp-grid, .curated-grid, .pedia-spotlight-grid, .release-steps {
		display: grid;
		gap: 1rem;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.onramp-card, .curated-card, .pedia-spotlight-card, .workshop-feature-card {
		min-width: 0;
		border: 1px solid var(--home-muted-border);
		border-radius: 1rem;
		color: var(--ink);
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.onramp-card, .curated-card {
		display: flex;
		flex-direction: column;
		gap: .6rem;
		padding: 1.1rem;
	}
	.onramp-kicker, .workshop-kicker, .surface-badge {
		font-size: .75rem;
		letter-spacing: .08em;
		text-transform: uppercase;
		font-weight: 800;
	}
	.onramp-card.is-generator .onramp-kicker { color: var(--surface-generator-highlight-strong); }
	.onramp-card.is-path .onramp-kicker { color: var(--surface-planner-highlight-strong); }
	.onramp-card ul {
		display: grid;
		gap: .45rem;
		margin-block-start: .2rem;
		padding-inline-start: 1.15rem;
		color: var(--muted-ink);
	}

	.curated-grid, .release-steps { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.curated-card {
		align-items: flex-start;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-highlight) 22%, transparent), transparent 55%),
			var(--surface-panel);
		border-color: color-mix(in srgb, var(--surface-highlight) 44%, var(--surface-border));
	}
	.curated-card code {
		max-inline-size: 100%;
		white-space: normal;
		overflow-wrap: anywhere;
		color: var(--surface-highlight-strong);
		font-size: .85rem;
	}
	.curated-card .card-link { margin-block-start: auto; padding-block-start: .5rem; }
	.surface-badge {
		color: var(--surface-highlight-strong);
		background: color-mix(in srgb, var(--surface-highlight) 12%, transparent);
		border: 1px solid color-mix(in srgb, var(--surface-highlight) 44%, transparent);
		border-radius: 2rem;
		padding: .25rem .65rem;
	}
	.curated-card:is(:hover, :focus-visible) { box-shadow: inset 0 0 0 1px var(--surface-highlight); }

	.home-curated {
		background:
			radial-gradient(circle at top right, color-mix(in srgb, #8dc7ff 8%, transparent) 0%, transparent 28%),
			radial-gradient(circle at 20% 90%, color-mix(in srgb, #7de0ae 8%, transparent) 0%, transparent 30%), color-mix(in srgb, var(--home-panel) 94%, #0f1315 6%);
	}

	.home-pedia-spotlight {
		--surface-highlight-strong: var(--surface-pedia-highlight-strong);
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, #d1a755 10%, transparent) 0%, transparent 36%),
			linear-gradient(160deg, color-mix(in srgb, #17202c 30%, var(--home-panel)) 0%, color-mix(in srgb, var(--home-panel) 92%, #0f1013 8%) 100%);
	}
	.spotlight-heading .section-actions { justify-self: start; }
	@media (min-width: 1024px) {
		.spotlight-heading { grid-template-columns: 1fr auto; align-items: center; }
		.spotlight-heading .section-copy { grid-column: 1 / -1; }
		.spotlight-heading .section-actions { grid-area: 1 / 2; }
	}
	.pedia-spotlight-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.pedia-spotlight-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding: 1rem;
		background:
			radial-gradient(ellipse at top right, color-mix(in srgb, var(--catalog-accent) 16%, transparent), transparent 60%),
			linear-gradient(135deg, color-mix(in srgb, var(--spotlight-background) 36%, #111318), #161719);
		border-color: color-mix(in srgb, var(--catalog-accent) 50%, var(--home-border));
	}
	.pedia-spotlight-card:is(:hover, :focus-visible) {
		border-color: color-mix(in srgb, var(--catalog-accent) 60%, white);
	}
	.pedia-spotlight-main {
		display: grid;
		grid-template-columns: 24% minmax(0, 1fr);
		align-items: center;
		gap: 1rem;
	}
	.pedia-spotlight-icon {
		width: 100%;
		aspect-ratio: 1;
		filter: drop-shadow(0 2px 3px #000a);
	}
	.pedia-spotlight-meta {
		display: flex;
		flex-wrap: wrap;
		gap: .3rem;
		margin-block-start: .55rem;
		font-size: .84rem;
	}
	.pedia-spotlight-meta span {
		padding: .22rem .45rem;
		background: color-mix(in srgb, var(--catalog-accent) 24%, #141517);
		border: 1px solid color-mix(in srgb, var(--catalog-accent) 42%, #494949);
		border-radius: .45rem;
		color: white;
	}
	.pedia-spotlight-meta strong {
		font-weight: 800;
		font-size: .68rem;
		text-transform: uppercase;
		letter-spacing: .06em;
		margin-right: .2rem;
	}
	.spotlight-map {
		align-self: center;
		width: 100%;
		aspect-ratio: 7 / 8;
		object-fit: contain;
	}
	.pedia-spotlight-uniques {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		align-items: start;
		align-self: center;
		gap: .5rem;
		text-align: center;
	}
	.unique-portrait {
		display: block;
		width: min(4rem, 100%);
		aspect-ratio: 1;
		margin: 0 auto;
	}
	.pedia-spotlight-uniques figcaption { margin-top: .45rem; font-size: .84rem; line-height: 1.25; }

	@media (min-width: 901px) {
		.pedia-spotlight-card {
			grid-row: span 2;
			grid-template-rows: subgrid;
		}
		.pedia-spotlight-card.has-map { grid-template-columns: minmax(0, 1fr) 24%; }
		.pedia-spotlight-main { grid-column: 1 / -1; }
		.has-map .pedia-spotlight-uniques {
			grid-auto-flow: row;
			grid-auto-rows: minmax(0, 1fr);
			align-self: stretch;
			align-items: stretch;
		}
		.has-map figure {
			container-type: size;
			display: grid;
			place-items: center;
		}
		.has-map .unique-portrait { width: min(100cqi, 100cqb); }
		.has-map figcaption {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
	}

	.home-workshop {
		background: linear-gradient(135deg, color-mix(in oklch, var(--surface-panel) 92%, black), color-mix(in oklch, var(--surface-panel) 95%, var(--surface-highlight)));
		border-color: color-mix(in oklch, var(--surface-highlight) 64%, var(--surface-border));
	}
	.release-steps { padding: 0; margin: 0; list-style: none; gap: .6rem; }
	.release-steps a, .platform-download {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: .75rem;
		align-items: center;
		height: 100%;
		color: var(--ink);
		text-decoration: none;
		border: 1px solid var(--surface-border);
		border-radius: .75rem;
		background: var(--surface-panel);
		overflow-wrap: anywhere;
	}
	.release-steps a {
		margin: 0;
		padding: .5rem .75rem;
		gap: .6rem;
		line-height: 1.25;
	}
	.release-steps a:hover, a.platform-download:hover { border-color: var(--surface-highlight); }
	.step-number {
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: color-mix(in srgb, var(--surface-highlight) 18%, transparent);
		color: var(--surface-highlight-strong);
		width: 1.75rem;
		aspect-ratio: 1;
		font-weight: 800;
	}
	.home-workshop small {
		display: block;
		color: var(--muted-ink);
		font-size: .85rem;
		line-height: 1.4;
	}
	.workshop-feature-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(18rem, .8fr);
		align-items: center;
		gap: 1.5rem;
		padding: 1.2rem;
		background: var(--surface-panel);
		border-color: var(--surface-border);
	}
	.workshop-download-copy, .workshop-overview, .workshop-setup, .workshop-download-stack { display: grid; gap: .7rem; }
	.workshop-overview, .workshop-setup { justify-items: start; }
	.workshop-setup h3 { display: none; }
	.workshop-download-copy p { color: var(--muted-ink); text-wrap: pretty; }
	.release-info { color: var(--surface-highlight-strong); font-size: .88rem; }
	.platform-download {
		grid-template-columns: auto minmax(0, 1fr);
		background: radial-gradient(120% 95% at 100% 0%, color-mix(in oklch, var(--surface-highlight) 30%, transparent), transparent 58%),
			color-mix(in oklch, var(--surface-panel) 88%, var(--surface-highlight));
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 12%, transparent),
			0 4px 8px color-mix(in srgb, #180d08 72%, transparent);
		border-radius: 1rem;
		border-color: color-mix(in oklch, var(--surface-highlight) 80%, var(--surface-border));
		padding: .65rem 1rem;
	}
	.platform-download[aria-disabled] { opacity: .7; }
	.platform-download svg { width: 2rem; fill: var(--surface-highlight-strong); }

	@media (min-width: 1200px) {
		.workshop-feature-card {
			grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
			gap: 2rem;
		}
		.workshop-download-copy {
			grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr);
			align-items: center;
			gap: 2rem;
		}
		.workshop-setup {
			border-inline-start: 1px solid var(--surface-border);
			padding: 1rem 0 1rem 2rem;
		}
		.workshop-setup h3 { display: flex; align-items: center; gap: .6rem; }
	}
	@media (max-width: 1100px) {
		.curated-grid, .release-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.pedia-spotlight-grid { gap: .65rem; }
		.pedia-spotlight-card { padding: .75rem; gap: .75rem; }
		.pedia-spotlight-main { gap: .6rem; }
	}
	@media (max-width: 900px) {
		.pedia-spotlight-grid { grid-template-columns: minmax(0, 1fr); }
		.pedia-spotlight-icon { max-width: 6rem; }
	}
	@media (min-width: 601px) and (max-width: 900px) {
		.pedia-spotlight-card.has-map { grid-template-columns: minmax(0, 1fr) 39%; }
		.spotlight-map { grid-column: 2; grid-row: 1 / 3; }
	}
	@media (max-width: 850px) {
		.workshop-feature-card { grid-template-columns: minmax(0, 1fr); }
		.workshop-feature-card { gap: 1rem; }
	}
	@media (max-width: 720px) {
		.home-page { gap: 1.15rem; }
		.home-section:not(.home-workshop) { padding: 0; border: 0; box-shadow: none; gap: .75rem; }
		.home-workshop { padding: .75rem; gap: .75rem; }
		.home-onramp { background: none; }
		.section-title { font-size: 1.3rem; }
		.onramp-grid, .release-steps { grid-template-columns: minmax(0, 1fr); gap: .6rem; }
		.onramp-card, .curated-card, .workshop-feature-card { padding: .9rem; gap: .4rem; }
		.workshop-feature-card { gap: .9rem; }
		.section-actions { gap: .25rem .75rem; }
		.section-toolbar .card-link, .section-actions .card-link { min-height: 2.75rem; }
	}
	@media (max-width: 600px) {
		.curated-grid { grid-template-columns: minmax(0, 1fr); gap: .7rem; }
		.section-refresh { padding-inline: .75rem; }
		.section-toolbar .card-link, .section-actions .card-link, .section-refresh { font-size: .86rem; }
		.section-toolbar { gap: .4rem .65rem; }
		.section-actions { width: 100%; }
		.spotlight-map { max-height: 22rem; }
		.unique-portrait { width: min(3.25rem, 100%); }
	}
</style>
