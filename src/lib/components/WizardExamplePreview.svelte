<script>
	import { onMount, tick } from "svelte";
	import { buildZipBlob } from "../map/zip.js";
	import { nameList, artModel } from "../generators/generatorProject.js";
	import { starterModel, starterFilesFor, namingFiles, leaderFiles, artFiles, parseHexColorValue } from "../generators/generatorFiles.js";
	import { needsExplicitId, stockScaffoldIds, scaffoldInputErrors, nameIdError } from "../generators/civilizationStarter.js";
	import { normalizeKey } from "../generators/values.js";
	import { schemaHref } from "../utils/siteLinks.js";
	import SnippetExample from "./SnippetExample.svelte";
	import GeneratorArtwork from "./GeneratorArtwork.svelte";
	import GeneratorLeader from "./GeneratorLeader.svelte";
	import Icon from "./ReferenceIcon.svelte";
	let { nav, project = $bindable(), cards, current, importError, switchTo } = $props();

	let schema = $state.raw(null),
		loadFailed = $state(false),
		download = $state("");
	onMount(() => {
		import("../data/civ-schema.json").then((data) => (schema = data.default)).catch(() => (loadFailed = true));
	});
	const stock = $derived(schema ? stockScaffoldIds(schema) : null);
	const part = $derived(current.part),
		starter = $derived(project.starter),
		naming = $derived(project.naming),
		tuning = $derived(project.tuning),
		art = $derived(project.art);
	const model = $derived(starterModel(starter)),
		identity = $derived(model.identity),
		archiveName = $derived(identity.fileStem + "_Skeleton.zip");
	const civType = $derived(normalizeKey(naming.override ?? identity.civType, "CIVILIZATION_", "CUSTOM_CIV"));
	const leaderType = $derived(normalizeKey(tuning.override ?? identity.leaderType, "LEADER_", "CUSTOM_LEADER"));
	const lists = $derived({ cities: nameList(naming.cities, civType, false, naming.strip), spies: nameList(naming.spies, civType, true, naming.strip) });
	const artwork = $derived(artModel(starter, art));
	const scaffoldErrors = $derived(scaffoldInputErrors(starter.civ, starter.leader, starter.unit, starter.kind, starter.second, stock, starter.ids));
	const entry = $derived({ generator: current.id });
	const example = $derived.by(() => {
		if (part === "starter") return starterFilesFor(model);
		if (part === "naming") return namingFiles(identity.fileStem, civType, lists.cities.entries, lists.spies.entries);
		if (part === "tuning") return leaderFiles(identity.fileStem, leaderType, tuning);
		return artFiles(artwork, art);
	});
	const fields = $derived([
		["civ", "Civilization name", identity.civType, "Civilizations"],
		["leader", "Leader name", identity.leaderType, "Leaders"],
		["unit", "Unique unit name", model.primary.type, "Units"],
		[
			"second",
			"Second unique name",
			model.secondary.type,
			{ unit: "Units", building: "Buildings", improvement: "Improvements" }[starter.kind],
		],
	]);
	const checks = $derived.by(() => {
		const errors = [],
			warnings = [],
			tips = [];
		const issue = (set, target, text) => set.push({ target, text });
		if (part === "starter") {
			for (const [key, label] of fields) if (scaffoldErrors[key]) issue(errors, key, label + " · " + scaffoldErrors[key]);
			if (loadFailed) issue(errors, "civ", "Stock IDs could not be checked. Reload to retry.");
		}
		if (part === "naming" || part === "tuning") {
			const names = part === "naming",
				key = names ? "civ" : "leader",
				id = names ? civType : leaderType;
			const override = names ? naming.override : tuning.override;
			if (override === null ? nameIdError(starter[key], starter.ids[key]) : !/^[a-z0-9]+(_[a-z0-9]+)*$/i.test(override.trim()))
				issue(errors, "target", "Enter a valid " + (names ? "civilization" : "leader") + " ID.");
			if (stock?.has(id)) issue(warnings, "target", id + " belongs to the base game. Confirm you want to modify it.");
		}
		if (part === "naming") {
			if (!lists.cities.entries.length && !lists.spies.entries.length) issue(errors, "cities", "Add at least one city or spy name.");
			for (const [key, title, target] of [
				["cities", "Cities", 30],
				["spies", "Spies", 10],
			]) {
				const list = lists[key];
				for (const row of list.issues) {
					issue(
						row.conflict ? errors : warnings,
						key,
						title +
							" · Lines " +
							row.first +
							" and " +
							row.line +
							(row.duplicate ? " repeat “" + row.name + "”" : "") +
							(row.conflict ? (row.duplicate ? " and share " : " share ") + row.tag : "") +
							".",
					);
				}
				if (list.entries.length < target) issue(tips, key, title + " · " + (target - list.entries.length) + " more to reach the starter target.");
			}
		}
		if (part === "tuning") {
			for (const group of ["personality", "major", "minor", "flavors"]) {
				const limit = group === "flavors" ? 12 : 10;
				for (const [key, value] of Object.entries(tuning[group]))
					if (!Number.isInteger(value) || value < 0 || value > limit)
						issue(errors, key, "Set " + key + " to a whole number from 0 to " + limit + ".");
			}
		}
		if (part === "art") {
			for (const key of ["civ", "leader", ...(art.unitArt ? ["unit"] : [])]) {
				const error = nameIdError(artwork.fields[key], key in art.overrides ? null : starter.ids[key]);
				if (error) issue(errors, "art-" + key, error);
			}
			for (const key of ["primary", "secondary"]) if (!parseHexColorValue(art[key])) issue(errors, key, "Enter a valid hex color.");
			if (art.primary.toLowerCase() === art.secondary.toLowerCase()) issue(warnings, "primary", "The background and icon colors are identical.");
			if (stock?.has(artwork.identity.playerColor))
				issue(warnings, "art-civ", "The chosen player color ID is already registered in Brave New World.");
			if (art.useImported && art.imported.length) {
				if (!art.imported.some((i) => i.atlas.toUpperCase() === artwork.identity.iconAtlas))
					issue(
						warnings,
						"atlases",
						"Imported atlases have no entry for " + artwork.identity.iconAtlas + ". Check that your civilization uses the imported IDs.",
					);
			} else {
				for (const key of ["sizes", "alpha", "flags", ...(art.ui ? ["uiSizes"] : [])]) {
					const sizes = art[key].split(",").map(Number);
					if (sizes.some((n) => !Number.isSafeInteger(n) || n <= 0) || new Set(sizes).size !== sizes.length)
						issue(errors, key, "Use distinct positive whole numbers for the atlas sizes.");
				}
				for (const key of ["cols", "rows"])
					if (!Number.isInteger(art[key]) || art[key] < 1 || art[key] > 64) issue(errors, key, "Use a grid between 1 and 64 cells per side.");
				if (art.cols * art.rows < 4) issue(warnings, "cols", "The starter uses four portraits. Choose a grid with at least four cells.");
			}
			if (art.landmarkArt && !(Number(art.scale) > 0)) issue(errors, "scale", "Landmark scale must be positive.");
			for (const key of [
				...(art.unitArt ? ["model", "strategic"] : []),
				...(art.landmarkArt ? ["landmark", "landmarkModel", "landmarkAsset"] : []),
				"peace",
				"war",
			]) {
				if (!artwork.fields[key].trim()) issue(errors, "art-" + key, "Complete the empty art or music field.");
			}
			if (artwork.fields.peace === artwork.fields.war) issue(warnings, "art-war", "Both music tracks use the same file.");
		}
		return { errors, warnings, tips };
	});
	$effect(() => {
		if (part !== "starter" || !stock || checks.errors.length) {
			download = "";
			return;
		}
		const url = URL.createObjectURL(buildZipBlob(example.zipEntries));
		download = url;
		return () => URL.revokeObjectURL(url);
	});
	async function focusField(key) {
		const field = document.getElementById("gen-" + key);
		if (!field) return;
		for (let node = field.parentElement; node; node = node.parentElement) if (node.tagName === "DETAILS") node.open = true;
		await tick();
		field.scrollIntoView({ block: "center" });
		field.focus({ preventScroll: true });
	}
</script>

{#snippet schemaLink(table)}
	<a class="schema-link" href={schemaHref(table, "columns")}>{table}<Icon name="link" size={13} /></a>
{/snippet}

{#snippet issues()}
	{#if checks.errors.length || checks.warnings.length || checks.tips.length}
		<div class="issues" aria-live="polite">
			{#each [["errors", "Errors"], ["warnings", "Warnings"], ["tips", "Recommendations"]] as [key, title]}
				{#if checks[key].length}
					<div class={key}>
						<strong>{title}</strong>
						<div>
							{#each checks[key] as item}
								<button onclick={() => focusField(item.target)}>{item.text}</button>
							{/each}
						</div>
					</div>
				{/if}
			{/each}
		</div>
	{/if}
{/snippet}
{#snippet target(obj, value, label)}
	<div class="target ref-line">
		<label class="field"
			>{label} ID
			<input id="gen-target" value={obj.override ?? value} spellcheck="false" oninput={(e) => (obj.override = e.currentTarget.value)} />
		</label>
		{#if obj.override != null}
			<div class="gen-stack">
				<small class="identifier">{part === "naming" ? civType : leaderType}</small>
				<button class="ref-link" onclick={() => (obj.override = null)}>Use project ID</button>
			</div>
		{:else}<span class="gen-note">From Civilization Starter</span>{/if}
	</div>
{/snippet}
{#snippet nameField(field)}
	{@const [key, label, id, table] = field}
	<div class="gen-stack name-field">
		<div class="ref-row">
			<label for={"gen-" + key}>{label}</label>
			{@render schemaLink(table)}
		</div>
		<div class="field">
			<input
				id={"gen-" + key}
				bind:value={starter[key]}
				aria-invalid={!!scaffoldErrors[key]}
				aria-describedby={"hint-" + key}
				placeholder={label}
			/>
			{#if needsExplicitId(starter[key])}
				<label class="field">Database ID<input bind:value={starter.ids[key]} spellcheck="false" /></label>
			{/if}
			{#if scaffoldErrors[key]}
				<small id={"hint-" + key} class="form-error">{scaffoldErrors[key]}</small>
			{:else}
				<code id={"hint-" + key}>{id}</code>
			{/if}
		</div>
	</div>
{/snippet}

{#if part === "starter"}
	{@const steps = current.example.preview.steps}
	<div class="starter-steps">
		<section class="subpanel gen-stack" id="gen-identity" tabindex="-1">
			<h3><span>Step 1</span> {steps[0].title}</h3>
			{@render nameField(fields[0])}
			{@render nameField(fields[1])}
			<p>Replace the example names with your own. The database IDs below each name update automatically.</p>
		</section>
		<section class="subpanel gen-stack">
			<h3><span>Step 2</span> {steps[1].title}</h3>
			{@render nameField(fields[2])}
			<label class="field">
				Second unique type
				<select bind:value={starter.kind}>
					<option value="unit">Unique unit</option>
					<option value="building">Unique building</option>
					<option value="improvement">Unique improvement</option>
				</select>
			</label>
			{@render nameField(fields[3])}
		</section>
		<section class="subpanel gen-stack" id="gen-files" tabindex="-1">
			<h3><span>Step 3</span> {steps[2].title}</h3>
			<dl>
				<dt>Root folder</dt>
				<dd>{identity.folderName}</dd>
				<dt>Archive name</dt>
				<dd>{archiveName}</dd>
			</dl>
			<p>The ZIP includes only the six starter files and project folders. Add your artwork, gameplay effects, text and .modinfo file before playing.</p>
		</section>
	</div>
	<div class="gen-stack" id="gen-download" tabindex="-1">
		{@render issues()}
		<div class="starter-export">
			<div>
				<h3>Get started with your new civilization</h3>
				<p>Unzip the project and open the Core folder to start editing your civilization’s abilities and game text.</p>
			</div>
			{#if download}
				<a class="starter-download" href={download} download={archiveName}>
					<strong>Download starter ZIP</strong>
					<small>{archiveName}</small>
					<Icon name="download" size={30} />
				</a>
			{:else}
				<button class="starter-download" disabled>
					<strong>Download starter ZIP</strong>
					<small>{loadFailed ? "Reload to check stock IDs." : checks.errors.length ? "Resolve the errors above to download." : "Checking stock IDs…"}</small>
				</button>
			{/if}
		</div>
	</div>
{:else if part === "naming"}
	<div class="ref-row">
		{@render target(naming, identity.civType, "Civilization")}
		<label class="check-label"><input type="checkbox" bind:checked={naming.strip} />Strip bullets and numbering</label>
	</div>
	<div class="gen-cols">
		{#each [["cities", "City names", 30, "Civilization_CityNames"], ["spies", "Spy names", 10, "Civilization_SpyNames"]] as [key, title, goal, table]}
			{@const list = lists[key]}
			<div class="gen-stack">
				<div class="ref-row">
					<label for={"gen-" + key}><strong>{title}</strong> · {list.entries.length} / {goal}</label>{@render schemaLink(table)}
				</div>
				<label class="field"
					><textarea
						id={"gen-" + key}
						aria-label={title}
						rows="7"
						placeholder="One name per line"
						bind:value={naming[key]}
						onblur={() => (naming[key] = list.clean)}
					></textarea></label
				>
				<div class="ref-row">
					<details class="key-list">
						<summary>Generated keys ({list.entries.length})</summary>
						{#each list.entries as row}<div><strong>{row.line} · {row.text}</strong> <code>{row.tag}</code></div>{/each}
					</details>
					{#if list.issues.length}<button class="ref-btn" onclick={() => (naming[key] = list.unique)}>Remove duplicates</button>{/if}
				</div>
			</div>
		{/each}
	</div>
	<p>Paste one name per line. Blank lines and extra space around names are removed automatically. The counts are starter targets.</p>
	{@render issues()}
{:else if part === "tuning"}
	{@render target(tuning, identity.leaderType, "Leader")}
	{@render issues()}
	<GeneratorLeader bind:tuning={project.tuning} {schema} {leaderType} {nav} {entry} />
{:else}
	{#if importError}<p role="alert">{importError}</p>{/if}
	{@render issues()}
	<GeneratorArtwork bind:art={project.art} model={artwork} {schema} {nav} {entry} />
{/if}
{#if !checks.errors.length}
	<SnippetExample {example} {nav} {entry} points={current.touchpoints} variant="wizard" rowsOnly={part === "naming"} />
{:else}<p>Resolve the errors above to generate code.</p>{/if}

{#if part === "starter"}
	<div class="gen-stack tasks">
		<strong>Finish your civilization</strong>
		<p>Use these generators to replace the example sections in your downloaded files. They share the names you entered above.</p>
		<div class="ref-line">
			{#each cards.slice(1) as card}
				<a
					href={nav.href({ generator: card.id }, "", true)}
					class="ref-btn"
					onclick={(e) => {
						if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
							e.preventDefault();
							switchTo(card.id);
						}
					}}>{card.title}<Icon name="right" size={14} /></a
				>
			{/each}
		</div>
	</div>
{/if}

<style>
	.name-field.gen-stack {
		gap: 0.42rem;
	}
	.name-field .ref-row {
		min-height: 2rem;
		font-weight: 650;
	}
	.starter-steps, .starter-export {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
		overflow-wrap: anywhere;
	}
	.starter-steps h3, .starter-export h3 {
		margin: 0;
		font-size: 1.1rem;
		line-height: 1.35;
	}
	.starter-steps h3 span, .starter-steps dt {
		font: 800 .76rem/1.4 var(--font-body);
		text-transform: uppercase;
		letter-spacing: .07em;
		color: var(--ref);
	}
	.starter-steps h3 span {
		margin-right: .4rem;
		white-space: nowrap;
	}
	.starter-steps dl {
		display: grid;
		margin: 0;
		gap: .5rem;
	}
	.starter-steps dt {
		margin-top: .45rem;
		color: var(--ref-muted);
	}
	.starter-steps dd {
		margin: 0;
		padding: .72rem .8rem;
		border: 1px solid var(--ref-line);
		border-radius: .6rem;
		background: var(--ref-head);
	}
	.starter-export {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
		padding: 1rem 1.15rem;
		background: linear-gradient(115deg, #463957, #251e2d 56%, #1b181f);
		border: 1px solid var(--ref-edge);
		border-radius: .95rem;
	}
	.starter-export h3 {
		margin-bottom: .4rem;
		font-size: 1.2rem;
	}
	.starter-export .starter-download {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: .35rem .85rem;
		text-align: left;
		padding: 1rem 1.2rem;
		color: white;
		border: 2px solid #f5b6ef;
		background: linear-gradient(115deg, #2d132d, #472052 50%, #302059);
		box-shadow: 0 0 1rem #d675dd24, inset 0 1px 0 #fff3;
		border-radius: .9rem;
	}
	.starter-download strong {
		font: 900 clamp(1.35rem, 2vw, 1.8rem)/1.15 var(--font-body);
		text-transform: capitalize;
	}
	.starter-download small {
		grid-column: 1;
		font-size: .92rem;
		font-weight: 650;
		color: #f8e5ff;
	}
	.starter-download :global(svg) {
		grid-area: 1 / 2 / 3 / 3;
		color: #fad1ff;
	}
	.starter-export a.starter-download:is(:hover, :focus-visible) {
		border-color: white;
		box-shadow: 0 0 1.1rem #d675dd47, inset 0 0 2rem #db86f522;
		color: white;
		text-decoration: none;
	}
	.starter-export button:disabled {
		opacity: .76;
		background: var(--ref-panel);
		border-color: var(--ref-edge);
		box-shadow: none;
	}
	@media (max-width: 980px) {
		.starter-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		#gen-files { grid-column: 1 / -1; }
	}
	@media (max-width: 820px) {
		.starter-export { grid-template-columns: minmax(0, 1fr); }
	}
	@media (max-width: 760px) {
		.starter-steps { grid-template-columns: minmax(0, 1fr); }
		.starter-export, .starter-export .starter-download { padding: .85rem; }
	}
	@media (max-width: 460px) {
		.starter-download :global(svg) { grid-row: 1; width: 1.35rem; }
		.starter-download strong { font-size: clamp(1.05rem, 5vw, 1.35rem); }
		.starter-download small { grid-column: 1 / -1; font-size: .84rem; }
		.starter-export .starter-download { column-gap: .4rem; }
	}
	@media (max-width: 360px) {
		.starter-export, .starter-export .starter-download { padding-inline: .6rem; }
		.starter-download small { font-size: .78rem; }
		.starter-download :global(svg) { display: none; }
	}
	.tasks.gen-stack {
		gap: 0.6rem;
		border-top: 1px solid var(--ref-line);
		padding-top: 1rem;
	}
	.issues {
		display: grid;
		gap: 0.5rem;
		max-height: 13rem;
		overflow: auto;
	}
	.issues > div {
		display: flex;
		align-items: baseline;
		gap: 0.35rem 0.9rem;
		flex-wrap: wrap;
		font-size: 0.9rem;
		border-left: 3px solid currentColor;
		padding-left: 0.7rem;
	}
	.issues .errors {
		color: #ffb69e;
	}
	.issues .warnings {
		color: #ffe5a3;
	}
	.issues .tips {
		color: var(--ref);
	}
	.issues > div > div {
		display: grid;
		justify-items: start;
		min-width: 0;
	}
	.issues div button {
		color: var(--ref-muted);
		font-weight: 500;
		text-align: left;
		padding: 0.1rem;
	}
	.target .field {
		min-width: min(100%, 22rem);
	}
	.target {
		align-items: end;
	}
	.target .gen-note {
		padding-bottom: 0.7rem;
	}
	.key-list {
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}
	.key-list[open] {
		width: 100%;
		max-height: 15rem;
		overflow: auto;
	}
	.key-list div {
		padding: 0.45rem 0;
		border-bottom: 1px solid var(--ref-line);
	}
	.key-list code {
		color: var(--ref);
	}
	@media (max-width: 640px) {
		.target .field {
			min-width: 0;
			width: 100%;
		}
	}
</style>
