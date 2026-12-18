<script>
	import { digitInput } from "../utils/numericInput.js";
	import { tick } from "svelte";
	import { CIV5_COLOR_HEX, CIV5_COLOR_OPTIONS, STABILITY_OPTIONS, newModId } from "./manifest.js";

	let { model = $bindable(), issues = [] } = $props();
	const properties = $derived(model.properties);
	const localIssues = $derived(issues.filter(issue => issue.section === "properties"));
	const validVersion = $derived(/^\d+$/.test(model.version) && Number.isSafeInteger(Number(model.version) + 1));
	let expanded = $state(false);
	let replaceId = $state("");
	let color = $state("COLOR_YIELD_FOOD");
	let container;

	const settings = [
		["Compatibility", [
			["supportsSinglePlayer", "Single player"], ["supportsMultiplayer", "Multiplayer"],
			["supportsHotSeat", "Hot seat"], ["supportsMac", "Mac"],
		]],
		["Reload systems", [
			["reloadAudioSystem", "Audio"], ["reloadLandmarkSystem", "Landmarks"],
			["reloadStrategicViewSystem", "Strategic view"], ["reloadUnitSystem", "Units"],
		]],
	];

	export async function reveal(field) {
		const target = container.querySelector('[data-field="' + field + '"]');
		if (target?.closest("details")) expanded = true;
		await tick();
		(target || container).scrollIntoView({ block: "center" });
		(target || container).focus({ preventScroll: true });
	}

	function generate(confirmed = false) {
		if (model.modId.trim() && (!confirmed || replaceId !== model.modId)) {
			replaceId = model.modId;
			return;
		}
		model.modId = newModId();
		replaceId = "";
		reveal("modId");
	}

	function invalid(field) {
		return localIssues.some(issue => issue.field === field && issue.severity === "error");
	}

	// Render only the known Civ V tags. Imported manifest text remains plain text.
	function preview(text) {
		const stack = [];
		const segments = [];
		for (const part of text.split(/(\[(?:COLOR_\w+|ENDCOLOR|NEWLINE)\])/gi)) {
			if (!part) continue;
			const tag = part.slice(1, -1).toUpperCase();
			if (part.startsWith("[") && CIV5_COLOR_HEX[tag]) stack.push(CIV5_COLOR_HEX[tag]);
			else if (part.toUpperCase() === "[ENDCOLOR]" && stack.length) stack.pop();
			else segments.push({ text: part.toUpperCase() === "[NEWLINE]" ? "\n" : part, color: stack.at(-1) });
		}
		return segments;
	}

	async function format(field, newline) {
		const input = container.querySelector('[data-field="' + field + '"]');
		const { selectionStart: start, selectionEnd: end, value, scrollTop } = input;
		const opening = newline ? "[NEWLINE]" : "[" + color + "]";
		const caret = (newline ? end : start) + opening.length;
		properties[field] = newline ? value.slice(0, end) + opening + value.slice(end)
			: value.slice(0, start) + opening + value.slice(start, end) + "[ENDCOLOR]" + value.slice(end);
		await tick();
		input.focus({ preventScroll: true });
		input.setSelectionRange(caret, newline ? caret : caret + end - start);
		input.scrollTop = scrollTop;
	}
</script>

{#snippet messages(field)}
	{#each localIssues.filter(issue => issue.field === field) as issue}
		<span class="feedback" class:error={issue.severity === "error"}>{issue.message}</span>
	{/each}
{/snippet}

<section data-section="properties" tabindex="-1" class="pub-card pub-stack properties" bind:this={container}>
	<h2>Properties</h2>
	<div class="identity">
		<label class="pub-field">Name
			<input type="text" bind:value={properties.name} data-field="name" aria-invalid={invalid("name")} required placeholder="Mod name" />
			{@render messages("name")}
		</label>
		<label class="pub-field">Authors
			<input type="text" bind:value={properties.authors} data-field="authors" placeholder="Creator or team" />
			{@render messages("authors")}
		</label>
		<div class="pub-field">
			<div class="with-button">
				<label class="pub-field">Version
					<input type="text" inputmode="numeric" use:digitInput bind:value={model.version} data-field="version" aria-invalid={invalid("version")} required />
				</label>
				<button type="button" onclick={() => model.version = String(Number(model.version) + 1)} disabled={!validVersion}
					aria-label="Increase version by one" title="Increase version by one">+1</button>
			</div>
			{@render messages("version")}
		</div>
		<label class="pub-field">Stability
			<select bind:value={properties.stability} data-field="stability">
				{#if !STABILITY_OPTIONS.includes(properties.stability)}<option value={properties.stability}>{properties.stability}</option>{/if}
				{#each STABILITY_OPTIONS as option}<option value={option}>{option}</option>{/each}
			</select>
		</label>
	</div>
	<div class="pub-field">
		<div class="with-button uuid">
			<label class="pub-field">Mod ID (UUID)
				<input type="text" data-field="modId" required bind:value={model.modId} oninput={() => replaceId = ""}
					aria-invalid={invalid("modId")} spellcheck="false" />
			</label>
			<button type="button" disabled={!!replaceId && replaceId === model.modId} onclick={() => generate()}>Generate Mod ID</button>
		</div>
		{@render messages("modId")}
		{#if replaceId && replaceId === model.modId}
			<div class="pub-row confirm">
				<span role="status">Replacing this ID creates a separate mod. Keep the ID for updates.</span>
				<button type="button" onclick={() => replaceId = ""}>Keep ID</button>
				<button type="button" class="danger" onclick={() => generate(true)}>Replace ID</button>
			</div>
		{:else}
			<span class="muted hint">Keep this ID and increase the version when you publish an update.</span>
		{/if}
	</div>

	<div class="pub-row palette">
		<label class="color-select">
			Text color
			<span class="swatch" style:background-color={CIV5_COLOR_HEX[color]}></span>
			<select bind:value={color}>
				{#each CIV5_COLOR_OPTIONS as option}<option value={option}>{option}</option>{/each}
			</select>
		</label>
		<span class="muted">Select text in either field, then apply a color.</span>
	</div>
	<div class="editors">
		{#each ["teaser", "description"] as field}
			{@const name = field === "teaser" ? "Teaser" : "Description"}
			<div class="pub-stack editor">
				<label class="pub-field">{name}
					<textarea rows="4" bind:value={properties[field]} data-field={field}
						placeholder={field === "teaser" ? "A short summary" : "What your mod adds or changes"}></textarea>
				</label>
				<div class="pub-row">
					<button type="button" onclick={() => format(field, false)} aria-label={"Apply color to " + field}>Apply color</button>
					<button type="button" onclick={() => format(field, true)} aria-label={"Insert line break in " + field}>[NEWLINE]</button>
					<span class="muted count">{properties[field].length} characters</span>
				</div>
				{@render messages(field)}
				{#if properties[field]}
					<div class="preview">
						<span class="muted">{name} preview</span>
						<p>{#each preview(properties[field]) as part}<span style:color={part.color}>{part.text}</span>{/each}</p>
					</div>
				{/if}
			</div>
		{/each}
	</div>

	<details bind:open={expanded}>
		<summary>Advanced settings <span class="muted">Compatibility, saved games and reloads</span></summary>
		<div class="advanced">
			<fieldset>
				<legend>Game setup and saves</legend>
				<label class="check">
					<input type="checkbox" data-field="hideSetupGame" checked={/^(1|true|yes)$/i.test(properties.hideSetupGame.trim())}
						onchange={event => properties.hideSetupGame = event.currentTarget.checked ? "1" : "0"} />
					Hide game setup
				</label>
				<label class="check">
					<input type="checkbox" data-field="affectsSavedGames" checked={/^(1|true|yes)$/i.test(properties.affectsSavedGames.trim())}
						onchange={event => properties.affectsSavedGames = event.currentTarget.checked ? "1" : "0"} />
					Affects saved games
				</label>
				<label class="pub-field">Minimum compatible save version
					<input type="text" inputmode="numeric" use:digitInput bind:value={properties.minCompatibleSaveVersion} data-field="minCompatibleSaveVersion"
						aria-invalid={invalid("minCompatibleSaveVersion")} />
					{@render messages("minCompatibleSaveVersion")}
				</label>
			</fieldset>
			{#each settings as [title, flags]}
				<fieldset>
					<legend>{title}</legend>
					{#each flags as [field, label]}
						<label class="check"><input type="checkbox" data-field={field} bind:checked={properties[field]} />{label}</label>
					{/each}
				</fieldset>
			{/each}
		</div>
	</details>
</section>

<style>
	.properties { container-type: inline-size; }
	.identity, .editors, .advanced, .with-button { display: grid; gap: .75rem; align-items: start; }
	.identity { grid-template-columns: 1.6fr 1.4fr 8rem 9rem; }
	.with-button { grid-template-columns: minmax(0,1fr) auto; gap: .4rem; align-items: end; }
	.with-button button { color: var(--pub-text); }
	.uuid { max-width: 44rem; }
	.hint, summary .muted { font-weight: 400; }
	.confirm, .feedback { color: var(--pub-warn); font-size: .85rem; }
	.feedback.error { color: var(--pub-error); }
	.palette, details { padding-top: .75rem; border-top: 1px solid var(--pub-border); }
	.color-select { display: grid; align-items: center; grid-template-columns: auto auto minmax(0,1fr); gap: .5rem; font-weight: 650; }
	.color-select select { font-size: .8rem; }
	.swatch { width: 1.15rem; height: 1.15rem; border: 1px solid var(--pub-muted); border-radius: 50%; }
	.editors { grid-template-columns: 1fr 1.4fr; }
	.editor { gap: .4rem; }
	.editor textarea { resize: vertical; }
	.editor button { padding: .4rem .6rem; font-size: .8rem; }
	.count { margin-left: auto; font-size: .8rem; }
	.preview { background: var(--pub-input); padding: .65rem; border-radius: .55rem; }
	.preview p { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 14rem; overflow: auto; }
	summary .muted { margin-left: .4rem; }
	.advanced { grid-template-columns: 1.2fr 1fr 1fr; }
	fieldset { margin: 0; padding: 0; border: 0; display: grid; gap: .5rem; }
	legend { margin-bottom: .45rem; padding: 0; font-weight: 700; }
	.check { display: flex; align-items: center; gap: .5rem; }
	@container (max-width: 48rem) {
		.identity, .advanced { grid-template-columns: repeat(2, minmax(0,1fr)); }
		.advanced fieldset:first-child { grid-column: 1 / -1; }
		.editors { grid-template-columns: minmax(0,1fr); }
	}
	@container (max-width: 31rem) {
		.identity > label:nth-child(-n+2) { grid-column: 1 / -1; }
		.uuid, .advanced { grid-template-columns: minmax(0,1fr); }
		.uuid button { justify-self: start; }
		.color-select { grid-template-columns: auto minmax(0,1fr); }
		.color-select select { grid-column: 1 / -1; }
		summary .muted { display: block; margin-left: 0; }
	}
</style>
