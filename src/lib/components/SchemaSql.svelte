<script>
	import { onDestroy, tick } from "svelte";
	import { tableQuery } from "../utils/schemaSql.js";
	import Copy from "./ReferenceCopy.svelte";
	import Icon from "./ReferenceIcon.svelte";

	let { table, row, tables, draft = $bindable() } = $props();
	const examples = [
		{
			label: "Join units and technologies",
			script: "SELECT u.Type, u.Cost, u.PrereqTech, t.Era\nFROM Units AS u\nJOIN Technologies AS t ON t.Type = u.PrereqTech\nWHERE t.Era = 'ERA_ANCIENT'\nORDER BY u.Cost;",
		},
		{
			label: "Change Archer cost",
			script: "UPDATE Units\nSET Cost = Cost + 5\nWHERE Type = 'UNIT_ARCHER';",
			check: "SELECT Type, Cost FROM Units\nWHERE Type = 'UNIT_ARCHER';",
		},
		{
			label: "Add culture to Libraries",
			script: "INSERT INTO Building_YieldChanges (BuildingType, YieldType, Yield)\nVALUES ('BUILDING_LIBRARY', 'YIELD_CULTURE', 1);",
			check: "SELECT * FROM Building_YieldChanges\nWHERE BuildingType = 'BUILDING_LIBRARY';",
		},
	];
	const script = $derived(draft?.script ?? tableQuery(table, row));
	const check = $derived(draft?.check ?? null);
	const shortcut = /mac|iphone|ipad/i.test(navigator.platform) ? "⌘" : "Ctrl";
	let testEditor = $state(), feedback = $state();
	let output = $state.raw(null);
	let index = $state(0);
	const result = $derived(output?.results[index]);
	let status = $state("");
	let error = $state("");
	let worker, timer;

	function stop(message = "") {
		clearTimeout(timer);
		worker?.terminate();
		worker = null;
		status = "";
		error = message;
	}
	onDestroy(() => stop());

	function edit(nextScript, nextCheck, edited = true) {
		output = null;
		error = "";
		draft = { script: nextScript, check: nextCheck, edited };
	}
	function loadExample(select) {
		const example = examples[select.value];
		select.value = "";
		if (draft?.edited && (script.trim() || check?.trim()) && !confirm("Replace your SQL script and test query with this example?")) return;
		edit(example?.script ?? tableQuery(table, row), example?.check ?? null, false);
	}
	async function toggleCheck() {
		if (check?.trim() && !confirm("Remove the test query?")) return;
		edit(script, check === null ? "" : null);
		await tick();
		testEditor?.focus();
	}
	function download() {
		const link = document.createElement("a");
		link.href = URL.createObjectURL(new Blob([script], { type: "application/sql;charset=utf-8" }));
		link.download = "ModChanges.sql";
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	}

	function run() {
		if (worker || !script.trim()) return;
		output = null;
		error = "";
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
			active.postMessage({ tables, script, check });
		} catch (e) {
			stop(e.message);
		}
	}
	function keydown(event) {
		if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
			event.preventDefault();
			run();
		}
	}
</script>

<div class="ref-article schema-sql">
	<div class="ref-row">
		<h3>SQL editor</h3>
		<label class="ref-field">
			<Icon name="code" />
			<select aria-label="Load example" disabled={!!status} onchange={(event) => loadExample(event.currentTarget)}>
				<option value="" disabled selected>Load example</option>
				<option value="current">Query {table.name}</option>
				{#each examples as example, i}<option value={i}>{example.label}</option>{/each}
			</select>
		</label>
	</div>
	<p>Each run uses a fresh copy of all {tables.length} gameplay tables in your browser. Changes last for one run.</p>
	<textarea
		aria-label="SQL script"
		rows="5"
		spellcheck="false"
		autocapitalize="off"
		autocomplete="off"
		readonly={!!status}
		value={script}
		oninput={(event) => edit(event.currentTarget.value, check)}
		onkeydown={keydown}
	></textarea>
	{#if check !== null}
		<div class="ref-row sql-check">
			<label for="schema-sql-test"><strong>Test query</strong> <small>Runs after the script. Excluded from copies and downloads.</small></label>
			<button class="ref-icon" aria-label="Remove test query" disabled={!!status} onclick={toggleCheck}><Icon name="close" /></button>
		</div>
		<textarea
			id="schema-sql-test"
			aria-label="Test query"
			rows="3"
			spellcheck="false"
			autocapitalize="off"
			autocomplete="off"
			placeholder="SELECT …"
			bind:this={testEditor}
			readonly={!!status}
			value={check}
			oninput={(event) => edit(script, event.currentTarget.value)}
			onkeydown={keydown}
		></textarea>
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
				<button class="ref-link" disabled={!!status} onclick={toggleCheck}>+ Add test query</button>
			{/if}
		</div>
		<div class="ref-line">
			<Copy label="Copy SQL" value={script} showLabel />
			<button class="ref-btn" onclick={download} disabled={!script.trim()}><Icon name="download" />Download .sql</button>
		</div>
	</div>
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
	{#if result}
		<div>
			<div class="ref-line">
				{#if output.results.length > 1}
					<label class="ref-field">
						<select aria-label="Result set" bind:value={index}>
							{#each output.results as item, i}<option value={i}>{item.label}</option>{/each}
						</select>
					</label>
				{:else}
					<h3>{result.label.startsWith("Test") ? "Test results" : "Results"}</h3>
				{/if}
				<small>{result.rows.length} {result.rows.length === 1 ? "row" : "rows"}{result.truncated ? " shown · Preview limited" : ""}</small>
			</div>
			{#key result}
				<div class="ref-grid">
					<table aria-label="SQL results">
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
		</div>
	{/if}
	<details>
		<summary>Using this SQL in a mod</summary>
		<p>Copy or download the script and add it to UpdateDatabase in your .modinfo file. Test it in Civ V with your mod load order.</p>
		<p>This preview excludes localization and other mods, treats blank fields as NULL and leaves foreign key checks off. Some SQLite features may be unavailable in Civ V.</p>
		<p>The affected row count includes repeated updates, trigger actions and changes rolled back by the script. Use a test query to check the final values.</p>
	</details>
</div>
