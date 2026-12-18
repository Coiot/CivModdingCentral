<script>
	import { digitInput } from "../utils/numericInput.js";
	import { tick } from "svelte";
	import { COMMON_DEPENDENCY_PRESETS, COMMON_REFERENCE_PRESETS, parseManifest } from "./manifest.js";

	let { section, rows = $bindable([]), issues = [] } = $props();
	const required = $derived(section === "dependencies");
	const label = $derived(required ? "dependency" : "reference");
	const presets = $derived(required ? COMMON_DEPENDENCY_PRESETS : COMMON_REFERENCE_PRESETS);
	const localIssues = $derived(issues.filter(issue => issue.section === section));
	let query = $state("");
	let message = $state("");
	let expanded = $state(false);
	let picker;
	let container;

	const matches = $derived(presets.filter(preset =>
		(preset.title + " " + preset.id).toLowerCase().includes(query.trim().toLowerCase())));

	function findRow(item) {
		return rows.findIndex(row => row.id.trim().toLowerCase() === item.id.trim().toLowerCase()
			&& (!required || row.type === item.type));
	}

	async function add(item) {
		const index = item.id ? findRow(item) : -1;
		if (index === -1) rows.push({ ...item });
		message = index === -1 ? "" : item.title + " already appears in this list. Check the version range below.";
		expanded = false;
		query = "";
		await tick();
		const row = container.querySelector('[data-row="' + (index === -1 ? rows.length - 1 : index) + '"]');
		row?.querySelector("input")?.focus({ preventScroll: true });
		row?.scrollIntoView({ block: "nearest" });
	}

	function addMod(item = { title: "", id: "", minversion: "0", maxversion: "999" }) {
		return add(required ? { type: "Mod", ...item } : item);
	}

	async function importLink() {
		const file = picker.files[0];
		if (!file) return;
		picker.value = "";
		message = "";
		try {
			const { properties, modId, version } = parseManifest(await file.text());
			if (!modId?.trim()) throw new Error("This manifest is missing its mod ID.");
			const minimum = /^\d+$/.test(version) ? version : "0";
			await addMod({
				id: modId,
				title: properties.name.trim() || file.name.replace(/\.modinfo$/i, ""),
				minversion: minimum,
				maxversion: String(Math.max(999, Number(minimum))),
			});
		} catch (error) {
			message = "Could not import " + file.name + ". " + error.message;
		}
	}
</script>

<section class="pub-card pub-stack links" data-section={section} tabindex="-1" bind:this={container}>
	<div class="pub-head">
		<h2>{required ? "Dependencies" : "References"} <span class="muted">{rows.length}</span></h2>
		<div class="pub-row">
			<input type="file" hidden accept=".modinfo" bind:this={picker} onchange={importLink} />
			<button type="button" onclick={() => picker.click()} title="Use another mod’s ID, name and version">Import .modinfo</button>
			<button type="button" onclick={() => addMod()}>Add {label}</button>
		</div>
	</div>
	<p class="muted">
		{required ? "Players must enable these mods or own the required DLC to use your mod."
			: "Optional mods load before yours when enabled. Use a dependency if your mod requires them."}
		Import a .modinfo file to use its ID, title and version as the minimum.
	</p>
	<details bind:open={expanded}>
		<summary>Choose a {label} preset</summary>
		<div class="pub-stack">
			<input type="search" placeholder="Search presets by name or ID" aria-label={"Search " + label + " presets"} bind:value={query} />
			<div class="preset-list">
				{#each matches as preset}
					{@const added = findRow(preset) !== -1}
					<button type="button" class="preset" disabled={added} title={preset.id} onclick={() => add(preset)}>
						{preset.title}
						<span class="muted">{added ? "Added" : preset.type === "Dlc" ? "DLC" : "v" + preset.minversion + " – " + preset.maxversion}</span>
					</button>
				{:else}
					<p class="muted">No presets match this search.</p>
				{/each}
			</div>
		</div>
	</details>
	{#if message}<p class="feedback" role="status">{message}</p>{/if}
	{#each rows as row, index}
		<div class="link-row" data-row={index} tabindex="-1">
			<div class="fields" class:required>
				{#if required}
					<label class="pub-field">Type
						<select bind:value={row.type} data-field="type">
							<option value="Mod">Mod</option>
							<option value="Dlc">DLC</option>
						</select>
					</label>
				{/if}
				<label class="pub-field">Title
					<input type="text" bind:value={row.title} data-field="title" placeholder="Name" />
				</label>
				<label class="pub-field identity">{row.type === "Dlc" ? "DLC" : "Mod"} ID
					<input type="text" bind:value={row.id} data-field="id" spellcheck="false" placeholder="UUID" />
				</label>
				<label class="pub-field">Min version
					<input type="text" inputmode="numeric" use:digitInput bind:value={row.minversion} data-field="minversion" placeholder="0" />
				</label>
				<label class="pub-field">Max version
					<input type="text" inputmode="numeric" use:digitInput bind:value={row.maxversion} data-field="maxversion" placeholder="999" />
				</label>
				<button type="button" class="danger" aria-label={"Remove " + label + " " + (row.title || index + 1)}
					onclick={() => { rows.splice(index, 1); message = ""; }}>Remove</button>
			</div>
			{#each localIssues.filter(issue => issue.index === index) as issue}
				<p class="feedback" class:error={issue.severity === "error"}>{issue.message}</p>
			{/each}
		</div>
	{/each}
</section>

<style>
	.links { container-type: inline-size; }
	h2 .muted { font-size: .8em; padding-left: .25rem; }
	.preset-list { display: grid; gap: .45rem; grid-template-columns: repeat(auto-fit, minmax(min(16rem,100%),1fr)); }
	.preset-list .preset { display: flex; justify-content: space-between; align-items: center; gap: .6rem; text-align: left; }
	.preset .muted { white-space: nowrap; font-weight: 500; flex-shrink: 0; }
	.link-row { padding-top: .7rem; border-top: 1px solid var(--pub-border); }
	.fields { display: grid; align-items: end; grid-template-columns: 1fr 1.8fr 6.5rem 6.5rem auto; gap: .5rem; }
	.fields.required { grid-template-columns: 5.5rem 1fr 1.8fr 6.5rem 6.5rem auto; }
	.feedback { color: var(--pub-warn); font-size: .85rem; margin-top: .3rem; }
	.feedback.error { color: var(--pub-error); }
	@container (max-width: 58rem) {
		.fields, .fields.required { grid-template-columns: repeat(2, minmax(0,1fr)); }
		.identity, .fields:not(.required) label:first-child { grid-column: 1 / -1; }
		.fields .danger { justify-self: start; }
	}
	@container (max-width: 31rem) {
		.link-row { background: var(--pub-input); border-radius: .7rem; border: 1px solid var(--pub-border); padding: .6rem; }
	}
</style>
