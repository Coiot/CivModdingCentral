<script>
	import { onDestroy, tick } from "svelte";
	import { civilizationWalkthrough } from "../data/schemaCivilizationExamples.js";
	import { generalSqlExamples } from "../data/schemaSqlExamples.js";
	import { newProject, projectKey, restoreProject } from "../generators/generatorProject.js";
	import { scaffoldInputErrors, stockScaffoldIds } from "../generators/civilizationStarter.js";
	import { tableQuery } from "../utils/schemaSql.js";
	import ConfirmDialog from "./ConfirmDialog.svelte";
	import Copy from "./ReferenceCopy.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Field from "./SchemaSqlField.svelte";

	let { table, row, tables, draft = $bindable(), wide = $bindable() } = $props();
	const sample = newProject().starter;
	function readStarter() {
		try {
			const raw = localStorage.getItem(projectKey);
			const legacy = sessionStorage.getItem("cmc.civilizationStarter.session.v1");
			if (raw || legacy) return restoreProject(raw, legacy).starter;
		} catch {
			// The sample is also available when browser storage is unavailable.
		}
		return null;
	}
	let savedStarter = $state.raw(readStarter());
	const stock = $derived(stockScaffoldIds({ tables }));
	const projectIssue = $derived.by(() => {
		if (!savedStarter) return "";
		const { civ, leader, unit, kind, second, ids } = savedStarter;
		if (!["unit", "building", "improvement"].includes(kind)) return "Choose a second unique type.";
		return Object.values(scaffoldInputErrors(civ, leader, unit, kind, second, stock, ids))[0] ?? "";
	});
	const starter = $derived(savedStarter && !projectIssue ? savedStarter : sample);
	const walkthrough = $derived(civilizationWalkthrough(starter));
	const civilizationExamples = $derived(walkthrough.civilizationExamples);
	const sqlExamples = $derived([...civilizationExamples, ...generalSqlExamples]);
	const prefix = $derived(JSON.stringify(starter) + "/");
	const groups = $derived([...new Set(sqlExamples.map((example) => example.group))].map((name) => ({
		name, items: sqlExamples.filter((example) => example.group === name),
	})));
	const example = $derived(sqlExamples.find((item) => item.id === draft.active));
	const step = $derived(civilizationExamples.indexOf(example));
	const stepCount = $derived(civilizationExamples.length - 1);
	const combined = $derived(step === stepCount);
	const key = $derived(draft.active === "current" ? table.name : editKey(draft.active));
	const original = $derived(combined ? walkthrough.combinedCivilizationSql(draft.edits, prefix)
		: example?.script ?? (draft.active === "blank" ? "" : tableQuery(table, row)));
	const version = $derived(draft.edits[key]);
	const script = $derived(version?.script ?? original);
	const check = $derived(version ? version.check : example?.check ?? null);
	const tableName = $derived(example?.table ?? table.name);
	let compare = $state(true);
	let before = $state(false);
	const shortcut = /mac|iphone|ipad/i.test(navigator.platform) ? "⌘" : "Ctrl";
	let confirmation;
	let scriptEditor;
	let addTestQuery = $state();
	let testEditor = $state();
	let feedback = $state();
	let output = $state.raw(null);
	let index = $state(0);
	const selected = $derived(output?.results[index]);
	const result = $derived(before && selected?.before ? selected.before : selected);
	let status = $state("");
	let error = $state("");
	let worker, timer;

	function editKey(id) {
		return id.startsWith("civ-") ? prefix + id : id;
	}
	function syncStarter(event) {
		if (event.storageArea !== localStorage || (event.key !== null && event.key !== projectKey)) return;
		const next = readStarter();
		if (JSON.stringify(next) === JSON.stringify(savedStarter)) return;
		if (step >= 0) {
			stop();
			clearResults();
		}
		savedStarter = next;
	}
	function stop(message = "") {
		clearTimeout(timer);
		worker?.terminate();
		worker = null;
		status = "";
		error = message;
	}
	onDestroy(() => stop());

	function clearResults() {
		output = null;
		error = "";
		before = false;
	}
	function edit(nextScript, nextCheck) {
		clearResults();
		if (nextScript === original && nextCheck === (example?.check ?? null)) delete draft.edits[key];
		else draft.edits[key] = { script: nextScript, check: nextCheck };
	}
	function loadExample(id) {
		clearResults();
		draft.active = id;
	}
	async function reset() {
		const clearing = draft.active === "blank";
		const title = clearing ? "Clear script" : "Reset example";
		const message = clearing
			? "This will clear your SQL script and remove its test query."
			: combined ? "This will rebuild the script from your current steps and restore its test query."
			: "This will restore the original SQL and test query for this example.";
		if (!(await confirmation.ask(title + "?", message, title))) return;
		clearResults();
		delete draft.edits[key];
		await tick();
		scriptEditor?.focus();
	}
	async function toggleCheck() {
		const adding = check === null;
		if (check?.trim() && !(await confirmation.ask("Remove test query?", "This will discard the test query.", "Remove test query"))) return;
		edit(script, adding ? "" : null);
		await tick();
		if (adding) testEditor?.focus();
		else addTestQuery?.focus();
	}
	function run() {
		if (worker || !script.trim()) return;
		clearResults();
		status = "Preparing game data…";
		// A disposable worker isolates SQLite's virtual filesystem and lets Stop
		// interrupt even a query which never yields its first row.
		try {
			const active = new Worker(new URL("../workers/schemaSql.worker.js", import.meta.url), { type: "module" });
			worker = active;
			timer = setTimeout(() => stop("SQLite took too long to load. Check your connection and try again."), 30000);
			active.onerror = () => {
				if (worker === active) stop("SQLite could not start. Reload the page and try again.");
			};
			active.onmessage = ({ data }) => {
				if (worker !== active) return;
				if (data.running) {
					clearTimeout(timer);
					status = "Running SQL…";
					timer = setTimeout(() => stop("Stopped after 10 seconds. Narrow the query or check your joins."), 10000);
					return;
				}
				stop(data.error);
				if (data.result) {
					output = data.result;
					index = output.results.length - 1;
				}
				tick().then(() => feedback?.scrollIntoView({ block: "nearest" }));
			};
			active.postMessage({ tables, script, check, compare, setup: example?.setup });
		} catch (e) {
			stop(e.message);
		}
	}
</script>

<svelte:window onstorage={syncStarter} />
<ConfirmDialog bind:this={confirmation} />

<div class="ref-article schema-sql">
	<div class="ref-row sql-heading">
		<h3>SQL editor</h3>
		<div class="ref-line">
			<label class="ref-field sql-examples">
				<span>Examples</span>
				<select aria-label="Load example" disabled={!!status} value={draft.active} onchange={(event) => loadExample(event.currentTarget.value)}>
					<option value="current">Query {table.name}{draft.edits[table.name] ? " (edited)" : ""}</option>
					<option value="blank">{draft.edits.blank ? "My script" : "Blank script"}</option>
					{#each groups as group}
						<optgroup label={group.name}>
							{#each group.items as item}
								<option value={item.id}>{item.label}{draft.edits[editKey(item.id)] ? " (edited)" : ""}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
			</label>
			<button class="ref-icon sql-expand" aria-label={wide ? "Exit wide editor" : "Expand editor"} title={wide ? "Exit wide editor" : "Expand editor"}
				onclick={() => (wide = !wide)}><Icon name={wide ? "shrink" : "expand"} /></button>
		</div>
	</div>
	{#if step >= 0}
		<div class="sql-lesson">
			<div class="ref-row">
				<strong>{starter.civ} · {combined ? "All steps" : `Step ${step + 1} of ${stepCount}`}</strong>
				<div class="ref-line">
					{#if step > 0}
						<button class="ref-link" disabled={!!status} onclick={() => loadExample(civilizationExamples[step - 1].id)}>
							<Icon name="left" /> Previous
						</button>
					{/if}
					{#if step < stepCount - 1}
						<button class="ref-link" disabled={!!status} onclick={() => loadExample(civilizationExamples[step + 1].id)}>
							Next <Icon name="right" />
						</button>
					{/if}
					{#if !combined}
						<button class="ref-link" disabled={!!status} onclick={() => loadExample(civilizationExamples[stepCount].id)}>
							All steps <Icon name="code" />
						</button>
					{/if}
				</div>
			</div>
			{#if projectIssue}
				<p>Showing the sample. Check your <a class="ref-link" href="/template-generators?generator=civilization-starter" target="_blank" rel="noopener">Civilization Starter project</a> to use its IDs. {projectIssue}</p>
			{/if}
			<p>{example.hint}</p>
			{#if combined}
				<small>{version ? "This draft is separate. Reset it to include your latest step edits." : "Includes your edits to individual steps. Editing here creates a separate draft."}</small>
			{:else if step > 0}
				<small>Preview includes {step === 1 ? "the original first step" : `original steps 1–${step}`}. Copy SQL copies only this step.</small>
			{:else}
				<small>Run SQL to see your new civ. Choose All steps to combine your edits into one script.</small>
			{/if}
		</div>
	{:else if example && !version}
		<p>{example.hint}</p>
	{:else if !version}
		<div class="ref-row">
			<p>Type <code>{table.name}.</code> to see columns. Inside single quotes, type <code>UNIT_AR</code> to find <code>UNIT_ARCHER</code>.</p>
			<button class="ref-link" disabled={!!status} onclick={() => loadExample(civilizationExamples[0].id)}>
				Build a civilization <Icon name="arrow" />
			</button>
		</div>
	{/if}
	{#if version}
		<div class="ref-row">
			<small>Edits stay with this script until you leave the Schema Browser.</small>
			<button class="ref-link" aria-haspopup="dialog" disabled={!!status} onclick={reset}>
				{draft.active === "blank" ? "Clear script" : "Reset example"}
			</button>
		</div>
	{/if}
	<Field label="SQL script" bind:this={scriptEditor} {tables} {tableName} value={script} readonly={!!status} onrun={run}
		oninput={(value) => edit(value, check)} />
	{#if check !== null}
		<div class="ref-row sql-check">
			<div><strong>Test query</strong> <small>Runs separately from the script.</small></div>
			<div class="ref-line">
				<label><input type="checkbox" disabled={!!status} bind:checked={compare} onchange={clearResults} /> Compare before and after</label>
				<button class="ref-icon" aria-label="Remove test query" aria-haspopup={check.trim() ? "dialog" : undefined}
					disabled={!!status} onclick={toggleCheck}><Icon name="close" /></button>
			</div>
		</div>
		<Field label="Test query" compact bind:this={testEditor} {tables} {tableName} value={check} readonly={!!status}
			onrun={run} oninput={(value) => edit(script, value)} />
	{/if}
	<div class="ref-row">
		<div class="ref-line">
			{#if status}
				<button class="ref-btn" onclick={() => stop("Run stopped.")}>Stop</button>
			{:else}
				<button class="ref-btn sql-run" onclick={run} disabled={!script.trim()} aria-label="Run SQL">
					Run SQL <kbd>{shortcut} Enter</kbd>
				</button>
			{/if}
			{#if check === null}
				<button class="ref-link" bind:this={addTestQuery} disabled={!!status} onclick={toggleCheck}>+ Add test query</button>
			{/if}
		</div>
		{#key key}<Copy label="Copy SQL" value={script} showLabel />{/key}
	</div>
	<small>Each run starts with a fresh copy of all {tables.length} gameplay tables in your browser.</small>
	{#if combined}
		<p>For the matching files, open <a class="ref-link" href="/template-generators?generator=civilization-starter" target="_blank" rel="noopener">Civilization Starter</a>
			and use the {starter.civ} project. Use this script in place of the starter’s generated <code>GameDefines.sql</code> when setting up a new mod.
			Fill in <code>GameText.xml</code>, extend the city and spy lists, and supply the artwork before testing in Civ V.</p>
	{/if}
	{#if error}
		<p role="alert" bind:this={feedback}>{error}</p>
	{:else}
		<div role="status" bind:this={feedback}>
			{#if status}{status}
			{:else if output}
				{output.statements} {output.statements === 1 ? "statement" : "statements"} ·
				{output.changes.toLocaleString("en-US")} {output.changes === 1 ? "row" : "rows"} affected
				{#if output.omitted} · Showing the last {output.results.length} results{/if}
			{/if}
		</div>
	{/if}
	{#if output?.comparisonError}
		<p>Couldn’t run the test on the original data. {output.comparisonError}</p>
	{/if}
	{#if result}
		<div>
			<div class="ref-line">
				{#if output.results.length > 1}
					<label class="ref-field">
						<select aria-label="Result set" bind:value={index} onchange={() => (before = false)}>
							{#each output.results as item, i}<option value={i}>{item.label}</option>{/each}
						</select>
					</label>
				{:else}
					<h3>{result.label.startsWith("Test") ? "Test results" : "Results"}</h3>
				{/if}
				{#if selected.before}
					<div class="ref-segment" role="group" aria-label="Compare results">
						<button aria-pressed={before} onclick={() => (before = true)}>Before</button>
						<button aria-pressed={!before} onclick={() => (before = false)}>After</button>
					</div>
				{/if}
				<small aria-live="polite">{result.rows.length} {result.rows.length === 1 ? "row" : "rows"}{result.truncated ? " shown · Preview limited" : ""}</small>
			</div>
			{#if !result.rows.length}
				<p>No matching rows.</p>
			{:else}
				{#key result}
					<div class="ref-grid">
						<table aria-label="SQL results" class={{ "sql-report": combined && check === example.check && result.label === "Test query 1" }}>
							<thead><tr>{#each result.columns as name}<th scope="col">{name}</th>{/each}</tr></thead>
							<tbody>
								{#each result.rows as values}
									<tr>
										{#each values as value}
											<td class={{ empty: value == null || value === "" }}>{value == null ? "NULL" : value === "" ? "''" : value}</td>
										{/each}
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/key}
			{/if}
		</div>
	{/if}
	<details>
		<summary>Using this SQL in a mod</summary>
		<p>Use Ctrl + Space for suggestions and {shortcut} + / to comment out selected lines. The test query checks the result without becoming part of your script.</p>
		<p>Use Copy SQL to paste the script into a .sql file, then add that file to UpdateDatabase in your .modinfo file. Test it in Civ V with your mod load order.</p>
		<p>This preview excludes localization and other mods, treats blank fields as NULL and leaves foreign key checks off. Some SQLite features may be unavailable in Civ V.</p>
		<p>The affected row count includes repeated updates, trigger actions and changes rolled back by the script. Use a test query to check the final values.</p>
	</details>
</div>
