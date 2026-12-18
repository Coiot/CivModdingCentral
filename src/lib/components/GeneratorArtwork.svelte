<script>
	import { numericInput } from "../utils/numericInput.js";
	import { get } from "svelte/store";
	import { civIconPreferences, ddsPreferences } from "../stores/toolPreferences.js";
	import { schemaHref } from "../utils/siteLinks.js";
	import { buildArtColorDisplay } from "../generators/generatorFiles.js";
	import IconAtlasPlaceholderGenerator from "./IconAtlasPlaceholderGenerator.svelte";
	import Icon from "./ReferenceIcon.svelte";
	let { art = $bindable(), model, schema, nav, entry } = $props();
	const groups = [
		["identity", "Identity and colors", "PlayerColors"],
		["atlases", "Icon atlases", "IconTextureAtlases"],
		["music", "Leader music", "Audio_2DSounds"],
		["unit-art", "Unit art", "ArtDefine_UnitInfos"],
		["landmark-art", "Landmark art", "ArtDefine_Landmarks"],
	];
	const section = $derived(nav.params.get("section"));
	const usingRows = $derived(art.useImported && art.imported.length > 0);
	const options = $derived(
		[
			["unitBase", "Base unit art", "ArtDefine_UnitInfos"],
			["memberBase", "Base unit member", "ArtDefine_UnitMemberInfos"],
		].map(([key, label, table]) => ({
			key,
			label,
			values: [...new Set([art[key], ...(schema?.tables.find((t) => t.name === table)?.rows ?? []).map((row) => row.Type)])].filter(Boolean).sort(),
		})),
	);
	function href(key) {
		return nav.href({ ...entry, file: null, section: key });
	}
	function readColors() {
		const palette = get(civIconPreferences);
		art.primary = palette.primaryColor;
		art.secondary = palette.iconColor;
		art.colorsSource = "Icon Maker";
	}
	function readGrid() {
		const grid = get(ddsPreferences);
		art.cols = Number(grid.atlasCols);
		art.rows = Number(grid.atlasRows);
		art.sizes = grid.atlasSelectedSizes.join(", ");
		art.useImported = false;
	}
	function setGrid({ cols, rows }) {
		art.cols = cols;
		art.rows = rows;
	}
</script>

{#snippet field(key, label)}
	<div class="field">
		<label for={"gen-art-" + key}>{label}</label>
		<input id={"gen-art-" + key} value={model.fields[key]} oninput={(event) => (art.overrides[key] = event.currentTarget.value)} />
		{#if Object.hasOwn(art.overrides, key)}
			<div class="ref-line">
				<small>Manual</small><button class="ref-link" onclick={() => delete art.overrides[key]}
					>Use {model.defaults[key] || "project value"}</button
				>
			</div>
		{:else}<small>From project</small>{/if}
	</div>
{/snippet}
{#snippet sectionHead(group)}
	{@const [, title, table] = group}
	<div class="ref-row">
		<h3>{title}</h3>
		<a href={schemaHref(table, "columns")} class="schema-link">{table}<Icon name="link" size={13} /></a>
	</div>
{/snippet}
<nav class="ref-line" aria-label="Art and audio sections">
	{#each groups as [key, title]}
		<a
			class="ref-btn"
			aria-current={section === key ? "location" : undefined}
			href={href(key)}
			onclick={(e) => nav.visit(e, { target: "#gen-" + key, previousPage: nav.previous })}>{title}</a
		>
	{/each}
</nav>
<section class="gen-section" id="gen-identity" tabindex="-1">
	{@render sectionHead(groups[0])}
	<div class="gen-cols">
		<div class="gen-fields">
			{@render field("civ", "Civilization name")}
			{@render field("leader", "Leader name")}
		</div>
		<div class="gen-fields">
			{#each [["primary", "Background"], ["secondary", "Icon"]] as [key, label]}
				{@const color = buildArtColorDisplay(art[key], key === "primary" ? "#1f4f99" : "#f4de9a")}
				<div class="field">
					<label for={"gen-" + key}>{label} color</label>
					<div class="color-row">
						<input
							type="color"
							aria-label={label + " color picker"}
							value={color.hex}
							oninput={(e) => {
								art[key] = e.currentTarget.value;
								art.colorsSource = "Manual";
							}}
						/>
						<input
							id={"gen-" + key}
							value={art[key]}
							oninput={(e) => {
								art[key] = e.currentTarget.value;
								art.colorsSource = "Manual";
							}}
							spellcheck="false"
						/>
					</div>
					<small>{color.rgb} · {color.hsl}</small>
				</div>
			{/each}
		</div>
	</div>
	<div class="ref-row">
		<code class="identifier">{model.identity.playerColor}</code>
		<div class="ref-line">
			<span class="gen-note">{art.colorsSource} colors</span>
			<button class="ref-btn" onclick={readColors}>Use Icon Maker colors</button><a class="ref-link" href="/civ-icon-maker"
				>Icon Maker <Icon name="right" /></a
			>
		</div>
	</div>
</section>
<section class="gen-section" id="gen-atlases" tabindex="-1">
	{@render sectionHead(groups[1])}
	<div class="ref-row">
		<div class="ref-line">
			{#if art.imported.length}
				<button class="ref-btn" aria-pressed={usingRows} onclick={() => (art.useImported = true)}>Imported rows ({art.imported.length})</button>
				<button class="ref-btn" aria-pressed={!usingRows} onclick={() => (art.useImported = false)}>Manual settings</button>
			{:else}<span class="gen-note">Send atlas rows from DDS Converter or enter the grid and sizes here.</span>{/if}
		</div>
		<div class="ref-line">
			<button class="ref-btn" onclick={readGrid}>Use DDS grid and sizes</button>
			<a class="ref-link" href="/dds-converter?workflow=icon_bundle">DDS Converter <Icon name="right" /></a>
		</div>
	</div>
	{#if usingRows}
		<div class="gen-stack subpanel">
			<p>Only these imported atlas rows will be registered. Your manual settings are saved separately.</p>
			{#each art.imported as row}
				<div class="ref-row">
					<code class="identifier">{row.atlas} · {row.iconSize} px</code><span class="gen-note"
						>{row.filename} · {row.iconsPerRow} × {row.iconsPerColumn}</span
					>
				</div>
			{/each}
		</div>
	{:else}
		<div class="gen-cols">
			<div class="gen-fields">
				<label class="field">Columns<input id="gen-cols" type="text" data-number inputmode="numeric" use:numericInput min="1" max="64" value={art.cols} oninput={e => art.cols = e.currentTarget.value === "" ? undefined : Number(e.currentTarget.value)} /></label>
				<label class="field">Rows<input id="gen-rows" type="text" data-number inputmode="numeric" use:numericInput min="1" max="64" value={art.rows} oninput={e => art.rows = e.currentTarget.value === "" ? undefined : Number(e.currentTarget.value)} /></label>
			</div>
			<div class="gen-fields">
				{#each [["sizes", "Icon sizes", "iconAtlas"], ["alpha", "Alpha sizes", "alphaAtlas"], ["flags", "Unit flag sizes", "unitFlagAtlas"]] as [key, label, id]}
					<label class="field">{label} (px)<input id={"gen-" + key} bind:value={art[key]} /><code>{model.identity[id]}</code></label>
				{/each}
				<div class="gen-stack">
					<label class="check-label"><input type="checkbox" bind:checked={art.ui} />Include UI atlas</label>
					{#if art.ui}<label class="field">UI sizes (px)<input id="gen-uiSizes" bind:value={art.uiSizes} /></label>{/if}
				</div>
			</div>
		</div>
		<details class="placeholder">
			<summary>Generate a placeholder atlas · {art.cols} × {art.rows}</summary>
			<IconAtlasPlaceholderGenerator
				linkedGrid="icon atlas"
				grid={{ cols: art.cols, rows: art.rows }}
				onGrid={setGrid}
				bind:fileName={art.placeholder}
			/>
		</details>
	{/if}
</section>
<section class="gen-section" id="gen-music" tabindex="-1">
	{@render sectionHead(groups[2])}
	<div class="gen-fields">{@render field("peace", "Peace track filename")}{@render field("war", "War track filename")}</div>
	<p>
		Enter the audio filename without its extension. <a class="ref-link" href="/pattern-library?pattern=leader-civ-music-setup"
			>Leader music setup <Icon name="right" size={14} /></a
		>
	</p>
</section>

{#each groups.slice(3) as group}
	{@const key = group[0]}
	{@const unit = key === "unit-art"}
	{@const enabled = unit ? "unitArt" : "landmarkArt"}
	<details class="optional" open={section === key || art[enabled]} id={"gen-" + key} tabindex="-1">
		<summary>{group[1]} <span class="gen-note">{art[enabled] ? "Included" : "Optional"}</span></summary>
		<div class="gen-stack">
			<div class="ref-row">
				<label class="check-label"><input type="checkbox" bind:checked={art[enabled]} />Include {group[1].toLowerCase()} in SQL</label>
				<a class="schema-link" href={schemaHref(group[2], "columns")}>{group[2]}<Icon name="link" size={13} /></a>
			</div>
			{#if unit}
				<div class="gen-fields">
					{@render field("unit", "Unit name")}
					{#each options as option}
						<label class="field"
							>{option.label}
							<select bind:value={art[option.key]}
								>{#each option.values as value}<option {value}>{value}</option>{/each}</select
							>
						</label>
					{/each}
				</div>
				<div class="gen-cols">{@render field("model", "Unit model")}{@render field("strategic", "Strategic view asset")}</div>
				<code class="identifier">{model.unit.unitType} · {model.unit.artDefType}</code>
			{:else}
				<div class="gen-fields">
					<label class="field"
						>Landmark type<select bind:value={art.kind}
							><option value="improvement">Improvement</option><option value="feature">Feature</option></select
						></label
					>
					{@render field("landmark", "Landmark name")}
					<label class="field">Scale<input id="gen-scale" type="text" data-number inputmode="decimal" use:numericInput min="0.01" step="0.01" value={art.scale} oninput={e => art.scale = e.currentTarget.value === "" ? undefined : Number(e.currentTarget.value)} /></label>
				</div>
				<div class="gen-cols">{@render field("landmarkModel", "Landmark model")}{@render field("landmarkAsset", "Strategic view asset")}</div>
				<code class="identifier">{model.landmark.type}</code>
			{/if}
		</div>
	</details>
{/each}

<style>
	.optional,
	.placeholder {
		scroll-margin-top: 1rem;
		border: 1px solid var(--ref-edge);
		border-radius: 0.8rem;
		padding: 1rem;
		min-width: 0;
	}
	.optional summary span {
		margin-left: 0.55rem;
	}
	.optional[open] summary,
	.placeholder[open] summary {
		margin-bottom: 1rem;
	}
	.color-row {
		display: grid;
		grid-template-columns: 2.9rem minmax(0, 1fr);
		align-items: stretch;
		gap: 0.65rem;
	}
	.color-row input[type="color"] {
		padding: 0.16rem;
		border-radius: 0.6rem;
		border: 1px solid var(--ref-edge);
		background: var(--ref-field);
		height: 100%;
		width: 100%;
	}
	.field .ref-link {
		font-size: 0.81rem;
		padding: 0;
	}
	.gen-section .gen-fields {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
	}
	.optional select {
		max-width: 100%;
	}
	.placeholder :global(.icon-atlas-generator) {
		--control-accent: var(--ref);
	}
</style>
