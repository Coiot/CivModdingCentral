<script>
	import PediaArtwork, { uniquePortrait } from "./PediaArtwork.svelte";
	import PediaInlineText from "./PediaInlineText.svelte";
	import PediaVersionSwitch from "./PediaVersionSwitch.svelte";
	import { selectReaderVersion, viewPediaVersion } from "../utils/pediaVersions.js";
	import { slugifyPediaValue } from "../utils/moddedCivsPedia.js";

	let { entry, errors, source, onchange } = $props();
	let requested = $state("");
	const label = $derived(selectReaderVersion(entry.versionSet, requested));
	const view = $derived(viewPediaVersion(entry, label));
	const href = $derived("/modded-civs-pedia/civilizations/" + slugifyPediaValue(entry.slug));
	const artwork = [
		["iconImageUrl", "Civilization icon"], ["mapImageUrl", "Map"], ["leaderSceneImageUrl", "Leader scene"],
	];
	const missing = $derived([
		...artwork.filter(([key]) => !view.presentation[key]).map(([, title]) => title),
		...view.uniques.filter(u => !uniquePortrait(u, href)).map(u => u.name || "Unnamed unique"),
	]);
</script>

<div class="review">
	<section class="preview" aria-label="Civilization preview">
		<div class="identity">
			<div class="icon"><PediaArtwork src={view.presentation.iconImageUrl} initials={view.title?.slice(0, 1) || "?"} /></div>
			<div>
				<p class="eyebrow">{source}</p>
				<h3>{view.title || "Untitled civilization"}</h3>
				<p>{[view.leader, ...view.authors].filter(Boolean).join(" · ")}</p>
			</div>
		</div>
		{#if entry.versionSet}
			<PediaVersionSwitch group={entry.versionSet} value={label} onchange={value => requested = value} />
		{/if}
		{#if view.summary}<PediaInlineText as="p" text={view.summary} templateRefs={view.templateRefs} />{/if}
		{#if view.identity.requiredContent.length}<p>Requires {view.identity.requiredContent.join(", ")}</p>{/if}
		{#each view.uniques as u}
			<div class="component">
				<div class="portrait"><PediaArtwork src={uniquePortrait(u, href)} initials={u.name?.slice(0, 1) || "?"} /></div>
				<div>
					<p class="eyebrow">{u.slot}</p>
					<strong>{u.name || "Unnamed unique"}{u.replaces ? " · " + u.replaces : ""}</strong>
					{#each [u.body, ...u.bullets].filter(Boolean) as line}
						<PediaInlineText as="p" text={line} templateRefs={[...u.templateRefs, ...view.templateRefs]} />
					{/each}
				</div>
			</div>
		{/each}
		<div class="media">
			{#each artwork.slice(1) as [key, title]}
				{#if view.presentation[key]}<div><PediaArtwork src={view.presentation[key]} alt={title} enlarge /></div>{/if}
			{/each}
		</div>
	</section>

	<div class="checks">
		<h3>Check entry</h3>
		<label> Civilization
			<input type="text" value={entry.title} oninput={event => onchange("title", event.currentTarget.value)} aria-invalid={!entry.title.trim()} />
		</label>
		<label> Leader
			<input type="text" value={entry.leader} oninput={event => onchange("leader", event.currentTarget.value)} aria-invalid={!entry.leader.trim()} />
		</label>
		{#if errors.length}
			<div role="alert" class="problems">
				{#each errors as error}<p>{error.label ? error.label + " · " : ""}{error.message}</p>{/each}
				{#if errors.some(e => !["title","leader"].includes(e.field))}<p>Correct the source file or markup and import it again.</p>{/if}
			</div>
		{/if}
		{#if missing.length}
			<strong>Missing artwork</strong>
			<p>{missing.join(", ")}</p>
			<p class="hint">Add image URLs in the entry editor after saving, or update the source and import again.</p>
		{/if}
		{#if !view.uniques.length}<p>No uniques found. Check the Unique Attributes section in your source.</p>{/if}
		{#if entry.issues?.length}
			<details open>
				<summary>Import notes ({entry.issues.length})</summary>
				<ul>{#each entry.issues as issue}<li>{issue}</li>{/each}</ul>
			</details>
		{/if}
	</div>
</div>

<style>
	.review { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(18rem, 1fr); gap: 1rem; overflow-wrap: anywhere; }
	.preview, .checks { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; align-content: start; }
	.preview { padding: 1.15rem; border: 1px solid var(--pedia-border); border-radius: .9rem; background: var(--pedia-panel-soft); }
	.identity, .component { display: grid; grid-template-columns: auto minmax(0,1fr); align-items: center; gap: 1rem; }
	.icon { width: 4rem; aspect-ratio: 1; font-size: 1.7rem; }
	.portrait { width: 3.25rem; aspect-ratio: 1; }
	.component { border-top: 1px solid var(--pedia-border); padding-top: .7rem; }
	.media { display: flex; gap: .5rem; }
	.media > div { min-width: 0; max-height: 11rem; }
	h3 { font: bold 1.4rem var(--font-heading); margin: 0; }
	p, li, .preview :global(p) { margin: 0; line-height: 1.5; }
	.hint, .component :global(p) { color: var(--muted-ink); font-size: .95rem; }
	label { display: grid; gap: .35rem; min-width: 0; }
	input { field-sizing: fixed; min-width: 0; width: 100%; color: var(--ink); padding: .65rem; border-radius: .6rem; border: 1px solid var(--pedia-border); font: inherit; background: var(--control-bg); }
	.problems { color: var(--pedia-accent-strong); }
	summary { font-weight: 700; cursor: pointer; }
	ul { padding-left: 1.2rem; list-style: disc; }
	@media (max-width: 850px) {
		.review { grid-template-columns: minmax(0,1fr); }
		.checks { order: -1; }
	}
</style>
