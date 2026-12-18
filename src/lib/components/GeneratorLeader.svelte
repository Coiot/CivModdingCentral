<script>
	import { numericInput } from "../utils/numericInput.js";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	let confirmation;
	import { profileFor } from "../generators/generatorProject.js";
	import { leaderPlaystyle } from "../generators/leaderPlaystyle.js";
	import {
		LEADER_PERSONALITY_FIELDS,
		LEADER_MAJOR_APPROACH_FIELDS,
		LEADER_MINOR_APPROACH_FIELDS,
		LEADER_FLAVOR_FIELDS,
	} from "../generators/leaderFields.js";
	import { schemaHref } from "../utils/siteLinks.js";
	import Icon from "./ReferenceIcon.svelte";

	let { schema, tuning = $bindable(), leaderType, nav, entry } = $props();
	const groups = [
		["personality", "Personality", LEADER_PERSONALITY_FIELDS, "Leaders", "How the leader reacts to rivals, competition and diplomatic pressure."],
		[
			"major",
			"Major civilizations",
			LEADER_MAJOR_APPROACH_FIELDS,
			"Leader_MajorCivApproachBiases",
			"Higher values make a stance more likely. The leader weighs each rival separately.",
		],
		[
			"minor",
			"City-states",
			LEADER_MINOR_APPROACH_FIELDS,
			"Leader_MinorCivApproachBiases",
			"Each value gives the leader a starting preference when dealing with a city-state.",
		],
		[
			"flavors",
			"Flavors",
			LEADER_FLAVOR_FIELDS,
			"Leader_Flavors",
			"Higher values give matching choices more weight in research and production. Some stock leaders have scores above 10.",
		],
	];
	const name = (id) =>
		id
			.replace(/^LEADER_/, "")
			.toLowerCase()
			.replaceAll("_", " ")
			.replace(/\b[a-z]/g, (c) => c.toUpperCase());
	const leaders = $derived(
		(schema?.tables.find((t) => t.name === "Leaders")?.rows ?? [])
			.map((row) => row.Type)
			.filter((id) => id !== "LEADER_BARBARIAN")
			.sort(),
	);
	const source = $derived(profileFor(schema, tuning.preset));
	const playstyle = $derived(leaderPlaystyle(name(leaderType), tuning));
	const counts = $derived(
		Object.fromEntries(groups.map(([key, , fields]) => [key, fields.filter((f) => tuning[key][f.key] !== source.profile[key][f.key]).length])),
	);
	const total = $derived(Object.values(counts).reduce((n, v) => n + v, 0));
	async function preset(e) {
		const select = e.currentTarget;
		const id = select.value;
		if (total && !(await confirmation.ask("Replace edited weights?", "The new profile will replace your edits. Your leader ID will stay the same.", "Replace Weights", "Keep Editing"))) {
			select.value = tuning.preset;
			return;
		}
		Object.assign(tuning, { preset: id, ...profileFor(schema, id).profile });
	}
</script>

<ConfirmDialog bind:this={confirmation} />

<div class="field leader-preset">
	<label for="gen-profile">Starting profile</label>
	<select id="gen-profile" aria-describedby="gen-profile-note" value={tuning.preset} disabled={!schema} onchange={preset}>
		<option value="">Example profile</option>
		{#each leaders as id}<option value={id}>{name(id)}</option>{/each}
	</select>
	<p id="gen-profile-note">
		{leaders.length} stock leaders · Keeps your leader ID{#if total}{" · "}{total} {total === 1 ? "edit" : "edits"}{/if}
	</p>
</div>
{#if source.missing.length || source.duplicates.length}
	<p class="fallback">
		{#if source.missing.length}Using example values for {source.missing.join(", ")} because these rows are missing.
		{/if}
		{#if source.duplicates.length}Using the first stock row for {source.duplicates.join(", ")} because the source has duplicates.{/if}
	</p>
{/if}
<nav class="ref-line" aria-label="Tuning sections">
	{#each groups as [key, title]}
		<a
			class="ref-btn"
			aria-current={nav.params.get("section") === key ? "location" : undefined}
			href={nav.href({ ...entry, section: key, file: null })}
			onclick={(e) => nav.visit(e, { target: "#gen-" + key, previousPage: nav.previous })}
			>{title}{#if counts[key]}
				· {counts[key]}{/if}</a
		>
	{/each}
</nav>
<div class="leader-layout">
	<div class="gen-stack">
		{#each groups as [key, title, fields, table, note]}
			{@const max = key === "flavors" ? 12 : 10}
			<section class="gen-section" id={"gen-" + key} tabindex="-1">
				<h3>{title}</h3>
				<p>
					{note}
					<a href={schemaHref(table, tuning.preset ? "rows" : "columns", tuning.preset || undefined)} class="schema-link"
						>{table}<Icon name="link" size={13} /></a
					>
				</p>
				<div class="weights">
					{#each fields as item (item.key)}
						{@const base = source.profile[key][item.key]}
						{@const weight = tuning[key][item.key]}
						{@const description = "gen-note-" + item.key}
						<div class="weight" class:edited={base !== weight}>
							<div>
								<label for={"gen-" + item.key}>{item.label}</label>
								{#if base !== weight}<span>was {base}</span>{/if}
								<small id={description}>{item.note}</small>
							</div>
							<input
								type="range"
								min="0"
								{max}
								step="1"
								aria-label={item.label + " slider"}
								aria-describedby={description}
								bind:value={tuning[key][item.key]}
							/>
							<input
								type="text" data-number inputmode="numeric" use:numericInput
								id={"gen-" + item.key}
								aria-describedby={description}
								min="0"
								{max}
								step="1"
								value={tuning[key][item.key]} oninput={e => tuning[key][item.key] = e.currentTarget.value === "" ? undefined : Number(e.currentTarget.value)}
								onblur={() => {
									if (!Number.isFinite(weight)) tuning[key][item.key] = base;
								}}
							/>
						</div>
					{/each}
				</div>
			</section>
		{/each}
	</div>
	<aside class="gen-stack subpanel">
		<h3>Likely playstyle</h3>
		<p>These estimates reflect the current weights. The game also considers map conditions and other players.</p>
		{#each playstyle as item, i}
			<details open={i === 0}>
				<summary>{item.title}</summary>
				<p>{item.text}</p>
			</details>
		{/each}
		<a
			class="ref-link"
			href={nav.href({ ...entry, file: "game-defines", section: null })}
			onclick={(e) => nav.visit(e, { target: "#example-code", previousPage: nav.previous })}>View SQL <Icon name="down" /></a
		>
	</aside>
</div>

<style>
	.field.leader-preset {
		grid-template-columns: min(22rem, 50%) minmax(0, 1fr);
		align-items: center;
		column-gap: 1rem;
	}
	.leader-preset label {
		grid-column: 1 / -1;
	}
	.leader-preset p {
		font-weight: 450;
	}
	.leader-layout {
		display: grid;
		grid-template-columns: minmax(0, 2.1fr) minmax(17rem, 1fr);
		gap: 1.3rem;
		align-items: start;
	}
	.leader-layout aside {
		position: sticky;
		top: 1rem;
		max-height: calc(100dvh - 2rem);
		overflow: auto;
	}
	.leader-layout aside details p {
		margin-top: 0.6rem;
	}
	.weight {
		display: grid;
		align-items: center;
		grid-template-columns: minmax(0, 1.8fr) minmax(6rem, 1fr) 4rem;
		gap: 1rem;
		padding: 0.55rem 0.7rem;
		border-top: 1px solid var(--ref-line);
	}
	.weight.edited {
		background: var(--ref-head);
		box-shadow: inset 3px 0 var(--ref);
		border-radius: 0.4rem;
	}
	.weight label {
		font-weight: 650;
		font-size: 0.95rem;
	}
	.weight small {
		display: block;
		color: var(--ref-muted);
		margin: 0.25rem 0 0;
		line-height: 1.35;
	}
	.weight span {
		color: var(--ref);
		font-size: 0.82rem;
		margin-left: 0.5rem;
	}
	.weight input[type="range"] {
		width: 100%;
		accent-color: var(--ref);
		margin: 0;
		cursor: pointer;
	}
	.gen-section .weights .weight input[data-number] {
		font-weight: 700;
		text-align: center;
		padding: 0.45rem 0.25rem;
	}
	.leader-layout section p {
		overflow-wrap: anywhere;
	}
	.leader-layout .schema-link {
		max-width: 100%;
		word-break: break-word;
	}
	.fallback {
		word-break: break-word;
	}
	@media (max-width: 920px) {
		.leader-layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.leader-layout aside {
			position: static;
			grid-row: 1;
			max-height: none;
		}
	}
	@media (max-width: 760px) {
		.field.leader-preset {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 560px) {
		.weight {
			grid-template-columns: minmax(0, 1fr) 4rem;
			gap: 0.45rem;
		}
		.weight > div {
			grid-column: 1/-1;
		}
	}
</style>
