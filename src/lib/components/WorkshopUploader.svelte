<script>
	import { onMount } from "svelte";
	import { workshopPlatform } from "../utils/workshopPlatform.js";
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import WorkshopScreens from "./WorkshopScreens.svelte";
	import { followSection } from "../utils/sectionNavigation.js";
	import { communityGroups } from "../data/communityLinks.js";
	import { CURRENT_VERSION, bundledTools, releaseUrl, workshopPlatformIcons, workshopUploaderDownloadCards as downloadCards } from "../data/workshopUploaderReleaseData.js";
	import ToolCompanionPanel from "./ToolCompanionPanel.svelte";

	const cmc = communityGroups.find(group => group.id === "cmc");
	const discord = cmc.items.find(item => item.id === "cmc-discord");
	const subreddit = cmc.items.find(item => item.id === "cmc-reddit");

	const featureCards = [
		{
			title: "OS Agnostic",
			copy: "Publish Civ V mods to the Steam Workshop from macOS, Windows, or Linux.",
		},
		{
			title: "New Uploads",
			copy: "Create a brand new Civilization V Workshop item with your own .civ5mod, preview image, title, description, visibility, and tags.",
		},
		{
			title: "Update Existing",
			copy: "Keep the same publishedfileid while replacing content, preview, metadata, tags, and change notes from one native workflow.",
		},
		{
			title: "My Workshop Items",
			copy: "Load your current Steam account's published items and prefill the update form from the item you want to maintain.",
		},
		{
			title: "Built-in Mod Tools",
			copy: bundledTools,
		},
		{
			title: "Contemporary Steam Uploading",
			copy: "A faster and more feature rich ModBuddy replacement for Workshop uploads now that the 2010-era tool is unsupported with no longer public components.",
		},
	];

	const requirements = [
		"Steam desktop client logged into the account that owns or will publish the mod.",
		"Steam copy of Civilization V installed, with Steam Cloud enabled for the game.",
		"A release <code>.civ5mod</code> with one <code>.modinfo</code> manifest at the root, and a separate preview image. Civ V uses the manifest Name and version for the installed MODS folder. The Workshop listing title and numeric Steam item ID are separate.",
		"For updates, the correct <code>publishedfileid</code> selected from <strong>My Workshop Items</strong> or the mod’s Workshop ID in its URL.",
	];

	const installSteps = [
		"Download the desktop package for your platform.",
		"Open the app and choose <strong>New Upload</strong> or <strong>Update Existing</strong>.",
		"If you are updating, use <strong>My Workshop Items</strong> to prefill the correct item and avoid editing the wrong <code>publishedfileid</code>.",
		"Select your <code>.civ5mod</code> file, preview image, and metadata, then commit the upload.",
		"Verify the resulting Workshop page in Steam after the upload completes.",
	];

	const companionTools = [
		{
			title: ".modinfo Builder",
			href: "/modinfo-builder?section=source",
			copy: "Scan your mod folder to generate the file list and MD5 hashes.",
		},
		{
			title: ".civ5mod Packager",
			href: "/civ5mod-packager?section=package",
			copy: "Package your mod folder as a .civ5mod archive for Civ V.",
		},
		{
			title: "Mod Doctor",
			href: "/mod-doctor?section=logs",
			copy: "Check your game logs for errors before publishing.",
		},
		{
			title: "Community Links",
			href: "/community-links?section=cmc",
			copy: "Share your release and ask for feedback on Discord or Reddit.",
		},
	];

	let platform = $state(null);
	let copied = $state(false);
	let manualLink = $state("");
	let resetCopy;

	onMount(() => {
		workshopPlatform(navigator).then(result => platform = result);
		return () => clearTimeout(resetCopy);
	});

	async function copyDownloadLink() {
		const url = new URL("/workshop-uploader?section=downloads", location.origin).href;
		try {
			await navigator.clipboard.writeText(url);
			manualLink = "";
			copied = true;
			clearTimeout(resetCopy);
			resetCopy = setTimeout(() => copied = false, 2500);
		} catch {
			copied = false;
			manualLink = url;
		}
	}
</script>

<section use:followSection class="workshop-app-page themed-controls">
	<header class="workshop-app-hero">
		<h1>CMC Workshop Uploader</h1>
		<span class="badge">v{CURRENT_VERSION}</span>
		<p class="intro">Download the desktop uploader for Civilization V Workshop publishing and updates.<br /> Prepare your files in the browser or use the desktop tools. Publish directly from the app.</p>
	</header>

	<section class="workshop-app-panel features">
		<h2 class="section-title">What the App Facilitates</h2>
		<div class="feature-grid">
			{#each featureCards as card (card.title)}
				<article>
					<h3 class="card-title">{card.title}</h3>
					<p>{card.copy}</p>
				</article>
			{/each}
		</div>
	</section>

	<section class="workshop-app-panel" data-section="downloads" tabindex="-1">
		<div class="section-head">
			<h2 class="section-title">Downloads</h2>
			<a class="text-link" href={releaseUrl} target="_blank" rel="noopener noreferrer">Release notes <ArrowUpRight /></a>
			<p>Choose your platform. The Windows and Linux downloads are available for community testing.</p>
		</div>
		<div class="copy-link">
			<button type="button" onclick={copyDownloadLink} aria-live="polite">
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="m10 13 4-4m-5.5 0-3 3a4.6 4.6 0 0 0 6.5 6.5l3-3M15.5 15l3-3A4.6 4.6 0 0 0 12 5.5l-3 3" />
				</svg>
				{copied ? "Link copied" : "Copy download page link"}
			</button>
			{#if manualLink}
				<label>Copy this link to open on your computer
					<input type="text" readonly value={manualLink} onfocus={event => event.currentTarget.select()} />
				</label>
			{/if}
		</div>

		<div class="workshop-app-release-grid">
			{#each downloadCards as card (card.id)}
				<article class="workshop-app-release-card" class:match={platform === card.id && card.available} data-section={card.id} tabindex="-1">
					<div class="platform">
						<h3 class="card-title">
							<svg viewBox="0 0 640 640" fill="currentColor" aria-hidden="true"><path d={workshopPlatformIcons[card.id]} /></svg>
							<span>{card.title}</span>
						</h3>
						<span class="architecture">{card.architecture}</span>
						{#if card.testBuild}<span class="badge">Test build</span>{/if}
					</div>
					<p>{card.copy}</p>
					{#if card.available}
						<a class="workshop-app-button" href={card.href} aria-label="{card.actionLabel} for {card.title} {card.architecture}">
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" /></svg>
							{card.actionLabel}
						</a>
						{#each card.alternatives as alternate (alternate.href)}
							<a class="text-link" href={alternate.href}>{alternate.label}</a>
						{/each}
					{:else}
						<span class="workshop-app-button" aria-disabled="true">{card.actionLabel}</span>
					{/if}
				</article>
			{/each}
		</div>
	</section>

	<div class="setup-grid">
		<section data-section="requirements" tabindex="-1">
			<h2 class="section-title">Requirements</h2>
			<ul>
				{#each requirements as item (item)}
					<li>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
						<div>{@html item}</div>
					</li>
				{/each}
			</ul>
		</section>
		<section data-section="installation" tabindex="-1">
			<h2 class="section-title">Install and Upload Flow</h2>
			<ol>
				{#each installSteps as step (step)}
					<li><div>{@html step}</div></li>
				{/each}
			</ol>
		</section>
	</div>

	<WorkshopScreens />

	<section class="troubleshooting" data-section="troubleshooting" tabindex="-1">
		<h2 class="section-title">Troubleshooting</h2>
		<details>
			<summary>Why can’t the uploader detect Steam?</summary>
			<p>Open the Steam desktop client and sign in to the account that owns Civilization V. Check that Steam Cloud is enabled for the game, then reconnect to Steam in the uploader.</p>
		</details>
		<details>
			<summary>Where do I find my Workshop item ID?</summary>
			<p>Open your mod’s Workshop page and look for the number after <code>?id=</code> in the URL. In <code>?id=123456789</code>, the item ID is <code>123456789</code>. You can also select the mod in <strong>My Workshop Items</strong> to fill in the <code>publishedfileid</code>.</p>
		</details>
		<details>
			<summary>Why is my mod missing from My Workshop Items?</summary>
			<p>Make sure Steam is signed in to the account that published the mod. Refresh <strong>My Workshop Items</strong>. If the listing is still missing, use its numeric ID in <strong>Update Existing</strong> and verify the title before uploading.</p>
		</details>
		<details>
			<summary>What should I check if an upload fails?</summary>
			<p>Check the Workshop page first to see if Steam received the upload. Read the error in the app log, check your preview image, and confirm the <code>.civ5mod</code> has one <code>.modinfo</code> file at its root.</p>
			<a class="text-link" href="/mod-doctor?section=package">Check the package in Mod Doctor <ArrowUpRight /></a>
		</details>
		<details>
			<summary>How do I report a problem with a test build?</summary>
			<p>Include your operating system, uploader version, the steps you took, and the error message. Remove personal details and local file paths before sharing logs or screenshots.</p>
			<div class="report-links">
				<a class="text-link" href={discord.url} target="_blank" rel="noopener noreferrer">Report on CMC Discord <ArrowUpRight /></a>
				<a class="text-link" href={subreddit.url} target="_blank" rel="noopener noreferrer">Report on the CMC subreddit <ArrowUpRight /></a>
			</div>
		</details>
	</section>

	<ToolCompanionPanel copy="The app comes bundled with everything you need, but you can use the tools here independently." tools={companionTools} />
</section>

<style>
	.workshop-app-page {
		--control-accent: #ffba6e;
		--line: #4e4035;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.6rem;
		overflow-wrap: anywhere;
	}

	h1, h2, h3, p { margin: 0; }
	p, li { color: var(--muted-ink); line-height: 1.5; }
	h2 { font-size: 1.5rem; }
	h3 { font-size: 1.12rem; }
	.workshop-app-panel { display: grid; gap: 1rem; }

	.workshop-app-hero {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: .5rem 1rem;
	}
	.intro { flex-basis: 100%; }
	.features { margin-block-start: clamp(.75rem, 1.2vw, 1.1rem); }
	.badge {
		color: #ffca95;
		background: #ffb46416;
		border: 1px solid #ffb46450;
		border-radius: .42rem;
		font: 750 .8rem/1.3 var(--font-body);
		padding: .25rem .53rem;
		white-space: nowrap;
	}
	.feature-grid, .workshop-app-release-grid, .setup-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
	}
	.feature-grid { column-gap: 2rem; }
	.feature-grid article {
		border-top: 1px solid var(--line);
		padding-top: .85rem;
	}
	.feature-grid p { margin-top: .35rem; font-size: .95rem; }

	.section-head {
		grid-template-columns: 1fr auto;
		align-items: center;
	}
	.section-head p { grid-column: 1 / -1; }
	.text-link {
		display: inline-flex;
		align-items: center;
		gap: .3rem;
		color: var(--control-accent);
		font-weight: 750;
		font-size: .93rem;
		text-decoration: none;
	}
	.text-link:hover { text-decoration: underline; text-underline-offset: .22em; }
	.copy-link { display: none; }
	.copy-link button {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: .4rem;
		min-height: 2.75rem;
		width: 100%;
		font-weight: 750;
		border-radius: .6rem;
		background: var(--control-bg);
		border: 1px solid var(--line);
		color: var(--control-accent);
	}
	.copy-link label { display: grid; gap: .3rem; margin-top: .75rem; }
	.copy-link input { width: 100%; min-width: 0; field-sizing: fixed; }
	.workshop-app-release-card {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: .9rem;
		border-radius: 1rem;
		padding: clamp(.9rem, 1.3vw, 1.15rem);
		background: linear-gradient(115deg, #261f1c, #211e1d);
		border: 1px solid #745133;
	}
	.workshop-app-release-card.match {
		border-color: var(--control-accent);
		box-shadow: inset 0 0 0 1px #ffba6e45;
		background: linear-gradient(115deg, #33271d, #241f1e);
	}
	.platform, .platform h3, .workshop-app-button {
		display: flex;
		align-items: center;
		gap: .55rem;
	}
	.platform { flex-wrap: wrap; min-height: 1.9rem; }
	.platform h3 { font-size: 1.33rem; line-height: 1; gap: .4rem; }
	.platform h3 span, .architecture { text-box: trim-both cap alphabetic; }
	.platform svg { width: 1.5em; height: 1.5em; margin-inline: -.15em; flex: none; }
	.platform .badge { margin-left: auto; font-size: .76rem; }
	.architecture { font-size: .85rem; color: #ded1c7; font-weight: 650; }
	.workshop-app-release-card p { font-size: .94rem; }
	.workshop-app-button {
		margin-top: auto;
		justify-content: center;
		background: #121110;
		color: #fff;
		border: 1px solid var(--control-accent);
		min-height: 3rem;
		padding: .55rem .35rem;
		border-radius: .6rem;
		text-decoration: none;
		font-size: 1rem;
		font-weight: 750;
		flex-wrap: wrap;
	}
	.workshop-app-button svg { color: var(--control-accent); }
	a.workshop-app-button:is(:hover, :focus-visible) { background: #39291b; border-color: #ffdcad; }
	.workshop-app-button[aria-disabled] { background: var(--control-bg); color: var(--muted-ink); }
	@container (max-width: 19rem) {
		.platform { gap: .45rem; }
		.platform h3 { font-size: 1.16rem; }
		.platform .badge { font-size: .72rem; padding-inline: .4rem; }
		.workshop-app-button { font-size: .88rem; gap: .32rem; padding-inline: .2rem; }
		.workshop-app-button span { font-size: .8rem; padding-left: .32rem; }
	}
	.workshop-app-button svg, .copy-link svg, li svg {
		width: 1.2rem;
		height: 1.2rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.setup-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.setup-grid section {
		padding: 1.15rem;
		background: #1d1c1b;
		border: 1px solid var(--line);
		border-radius: 1rem;
	}
	.setup-grid h2 { font-size: 1.25rem; }
	ul, ol {
		display: grid;
		list-style: none;
		counter-reset: step;
		gap: .75rem;
		padding: 0;
		margin: 1rem 0 0;
	}
	li {
		display: grid;
		grid-template-columns: 1.5rem minmax(0, 1fr);
		gap: .65rem;
		font-size: .95rem;
	}
	li svg { color: var(--control-accent); margin: .13rem; }
	ol li::before {
		counter-increment: step;
		content: counter(step);
		border-radius: 50%;
		background: #ffbc7919;
		color: #ffc587;
		width: 1.5rem;
		height: 1.5rem;
		display: grid;
		place-items: center;
		font-weight: 850;
		font-size: .8rem;
	}
	.workshop-app-page :global(strong) { color: var(--ink); }
	.workshop-app-page :global(code) {
		white-space: nowrap;
		font-size: .9em;
		background: #ffffff09;
		color: #ffce98;
		border-radius: .25rem;
		padding: .08rem .2rem;
	}
	.troubleshooting h2 { margin-bottom: .8rem; }
	details { border-top: 1px solid var(--line); }
	details:last-child { border-bottom: 1px solid var(--line); }
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: .7rem;
		cursor: pointer;
		padding: .9rem 0;
		font-weight: 750;
		list-style: none;
	}
	summary::before { order: 1; margin: 0; color: var(--control-accent); font-size: 1.25rem; }
	details[open] summary::before { content: "−"; }
	details[open] summary, summary:hover { color: var(--control-accent); }
	details p { max-width: 85ch; padding-bottom: 1rem; }
	details .text-link { margin-bottom: 1rem; }
	.report-links { display: flex; flex-wrap: wrap; column-gap: 1.5rem; }

	@media (max-width: 980px) {
		.feature-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.workshop-app-release-grid { grid-template-columns: 1fr; }
		.workshop-app-release-card { gap: .7rem; }
	}
	@media (min-width: 680px) and (max-width: 980px) {
		.workshop-app-release-card {
			display: grid;
			grid-template-columns: 1fr 19rem;
			gap: .4rem 1.25rem;
		}
		.platform .badge { margin-left: 0; }
		.workshop-app-button { grid-area: 1 / 2 / 3; margin: 0; align-self: center; }
	}
	@media (max-width: 760px), (pointer: coarse) {
		.copy-link { display: block; }
	}
	@media (max-width: 760px) {
		.setup-grid { grid-template-columns: 1fr; }
		.intro br { display: none; }
	}
	@media (max-width: 640px) {
		.workshop-app-page { gap: 1.25rem; }
		.workshop-app-hero { gap: .5rem; }
		.workshop-app-hero .badge { font-size: .72rem; padding-inline: .4rem; }
		.workshop-app-hero h1 { font-size: clamp(1.125rem, 5.85vw, 1.85rem); }
		h2 { font-size: 1.3rem; }
		.workshop-app-panel { gap: .75rem; }
		.feature-grid { grid-template-columns: 1fr; gap: .7rem; }
		.feature-grid article { padding-top: .7rem; }
		.feature-grid p, p, li { font-size: .91rem; }
		.platform h3 { font-size: 1.18rem; }
		.text-link { font-size: .84rem; }
		.setup-grid section { padding: .9rem; }
	}
</style>
