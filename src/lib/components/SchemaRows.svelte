<script>
	import { tick, untrack } from "svelte";
	import { filteredRows, foreignDestination, isDefault, isEmptyCell, sqlTerm } from "../utils/schemaReference.js";
	import { standardClick } from "../utils/referenceNavigation.svelte.js";
	import Copy from "./ReferenceCopy.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Match from "./ReferenceMatch.svelte";

	let { table, selected, nav, byName, wide = $bindable() } = $props();
	let grid = $state(),
		picker = $state(),
		inspector = $state(),
		menu,
		searchColumns = $state();
	let field = $state(""),
		columnQuery = $state(""),
		showEmpty = $state(false),
		hideDefaults = $state(true);
	let collapsed = $state(false),
		modal = $state(untrack(() => !!nav.from && nav.compact)),
		picking = $state(false);
	let canLeft = $state(false),
		canRight = $state(false),
		progress = $state(0),
		fraction = $state(1);
	const params = $derived(nav.params);
	const rowFilter = $derived(params.get("rowFilter") || "");
	const order = $derived(table.ordered.find((key) => key === params.get("order")));
	const dir = $derived(params.get("dir") === "desc" ? "desc" : "asc");
	const hidden = $derived(new Set((params.get("hidden") || "").split(",").filter((n) => n && n !== table.identity && n !== "ID")));
	const visible = $derived(table.ordered.filter((name) => !hidden.has(name)));
	const rows = $derived(filteredRows(table, sqlTerm(rowFilter), params.get("querySpec"), order, dir));
	const query = $derived(sqlTerm(rowFilter) || selected.q);
	const matchSet = $derived(new Set(selected.matches));
	const matches = $derived(rowFilter ? rows : rows.filter((item) => matchSet.has(item.index)));
	const current = $derived(
		rows.find((item) => String(item.index) === params.get("rowIndex")) || rows.find((item) => item.index === selected.first) || matches[0] || rows[0],
	);
	const rowPosition = $derived(rows.indexOf(current));
	const matchPosition = $derived(matches.indexOf(current));
	const identifier = $derived(current?.row[table.identity] ?? current?.row.ID ?? "Row " + (current?.index + 1));
	const pageSize = $derived(Math.min(200, Math.max(40, Math.floor(5500 / visible.length))));
	const start = $derived(Math.max(0, Math.floor(rowPosition / pageSize) * pageSize));
	const displayed = $derived(rows.slice(start, start + pageSize));
	const fields = $derived.by(() => {
		if (!current) return [];
		const priority = ["ID", table.identity, "PrereqTech", "Cost", "Moves", "Combat", "RangedCombat", "Range", "Class", "Era", "FaithCost"];
		const score = (col) => (priority.includes(col.name) ? priority.indexOf(col.name) : priority.length);
		const query = field.trim().toLowerCase();
		return table.columns
			.filter((col) => {
				const value = current.row[col.name];
				if ((isEmptyCell(value) && !showEmpty) || (hideDefaults && isDefault(col, value))) return false;
				return (
					!query ||
					col.name.toLowerCase().includes(query) ||
					String(value ?? "")
						.toLowerCase()
						.includes(query)
				);
			})
			.sort((a, b) => score(a) - score(b));
	});
	const searchNames = $derived(table.ordered.filter((n) => n.toLowerCase().includes(columnQuery.trim().toLowerCase())));
	function display(value) {
		return value == null ? "NULL" : value === "" ? "''" : String(value);
	}
	function update(changes, replace = false) {
		nav.go(nav.href({ table: table.name, tab: "rows", ...changes }), { replace, source: nav.from, previousPage: nav.previous });
	}
	function selectRow(row, show = true) {
		if (!row) return;
		update({ rowIndex: row.index });
		if (show) {
			collapsed = false;
			if (nav.compact) modal = true;
		}
	}
	export function matchCount() {
		return matches.length;
	}
	export function moveMatch(delta) {
		if (matches.length) selectRow(matches[(matchPosition + delta + matches.length) % matches.length]);
	}
	function scrollGrid() {
		if (!grid) return;
		canLeft = grid.scrollLeft > 1;
		canRight = grid.scrollLeft + grid.clientWidth < grid.scrollWidth - 1;
		fraction = grid.clientWidth / Math.max(1, grid.scrollWidth);
		progress = grid.scrollLeft / Math.max(1, grid.scrollWidth);
	}
	function shift(delta) {
		grid.scrollBy({ left: delta * grid.clientWidth * 0.67, behavior: "smooth" });
	}
	function columnsChanged(name) {
		const next = new Set(hidden);
		if (next.has(name)) next.delete(name);
		else next.add(name);
		update({ hidden: [...next].join(","), rowIndex: current?.index }, true);
	}
	async function jump(name) {
		if (!name) return;
		if (hidden.has(name)) columnsChanged(name);
		picking = false;
		await tick();
		const cell = grid.querySelectorAll("th")[visible.indexOf(name)];
		if (!cell) return;
		const pins = Array.from(grid.querySelectorAll("th.pin"));
		const offset = pins.reduce((n, el) => n + el.offsetWidth, 0);
		grid.scrollLeft = cell.classList.contains("pin") ? 0 : cell.offsetLeft - offset;
		cell.querySelector("button")?.focus({ preventScroll: true });
	}
	function foreignClick(event) {
		if (!standardClick(event)) return;
		const source = { label: table.name + " / " + identifier, href: nav.href({ table: table.name, tab: "rows", rowIndex: current.index }), depth: 1 };
		modal = false;
		wide = false;
		nav.visit(event, {
			target: ".ref-content",
			source,
			record: new URL(event.currentTarget.href).searchParams.get("table"),
			previousPage: nav.previous,
		});
	}
	function sortBy(name) {
		update({ order: name, dir: order === name && dir === "asc" ? "desc" : "asc", rowIndex: current?.index });
	}
	function outside(event) {
		if (picking && !menu?.contains(event.target)) picking = false;
	}
	$effect(() => {
		if (!grid) return;
		const observer = new ResizeObserver(scrollGrid);
		observer.observe(grid);
		observer.observe(grid.querySelector("table"));
		return () => observer.disconnect();
	});
	$effect(() => {
		const index = current?.index;
		if (index == null || !grid) return;
		tick().then(() => {
			const tr = grid?.querySelector('[data-row="' + index + '"]');
			if (!tr) return;
			const pos = tr.getBoundingClientRect().top - grid.getBoundingClientRect().top;
			if (pos < 46 || pos + tr.offsetHeight > grid.clientHeight) grid.scrollTop += pos - grid.clientHeight / 2;
		});
	});
	$effect(() => {
		if (!nav.compact) modal = false;
		if (modal && current && picker && !picker.open) picker.showModal();
		else if (!modal || !current) picker?.close();
	});
	$effect(() => {
		if (picking) tick().then(() => searchColumns?.focus());
		else columnQuery = "";
	});
	$effect(() => {
		if (current)
			untrack(() => {
				if (inspector) inspector.scrollTop = 0;
			});
	});
</script>

<svelte:window
	onpointerdown={outside}
	onkeydown={(e) => {
		if (e.key === "Escape") picking = false;
	}}
/>

{#snippet valueLink(to, value)}
	{#if to}
		<a class="ref-link" href={nav.href(to, "", true)} title={"Open " + to.table + " · " + value} onclick={foreignClick}
			><Match text={display(value)} {query} /><Icon name="link" size={13} /></a
		>
	{:else}
		<Match text={display(value)} {query} />
	{/if}
{/snippet}
{#snippet inspection()}
	<div class="schema-inspector">
		<div class="ref-row">
			<strong>Row inspector</strong>
			<div class="ref-line">
				<button class="ref-icon" aria-label="Previous row" disabled={rowPosition <= 0} onclick={() => selectRow(rows[rowPosition - 1])}
					><Icon name="left" /></button
				>
				<button class="ref-icon" aria-label="Next row" disabled={rowPosition >= rows.length - 1} onclick={() => selectRow(rows[rowPosition + 1])}
					><Icon name="right" /></button
				>
				<button
					class="ref-icon"
					aria-label="Close inspector"
					onclick={() => {
						if (nav.compact) modal = false;
						else collapsed = true;
					}}><Icon name="close" /></button
				>
			</div>
		</div>
		{#if current}
			<div class="ref-line">
				<h3>{identifier}</h3>
				<Copy label="Copy row identifier" value={identifier} />
			</div>
			<label class="ref-field"
				><Icon name="search" /><input aria-label="Find a field" type="search" bind:value={field} placeholder="Find a field or value" /></label
			>
			<div class="ref-line schema-checks">
				<label><input type="checkbox" bind:checked={hideDefaults} /> Hide defaults</label>
				<label><input type="checkbox" bind:checked={showEmpty} /> Show empty</label>
			</div>
			<dl class="ref-fields schema-row-inspector" bind:this={inspector} data-scroll="inspector">
				{#each fields as col (col.name)}
					{@const value = current.row[col.name]}
					{@const to = foreignDestination(byName, table.foreign.get(col.name), value)}
					<div class:linked={!!to}>
						<dt><Match text={col.name} query={field} /></dt>
						<dd>{@render valueLink(to, value)}</dd>
						<Copy label={"Copy " + col.name + " value"} value={value ?? "NULL"} />
					</div>
				{/each}
			</dl>
			{#if !fields.length}<p class="ref-muted">No fields match these filters.</p>{/if}
		{:else}<p>Select a row to inspect it.</p>{/if}
	</div>
{/snippet}

<div class="schema-canvas" class:full={wide || collapsed || nav.compact}>
	<div class="schema-grid-area">
		<div class="ref-line schema-gridbar">
			<label class="ref-field"
				><Icon name="search" /><input
					aria-label="Filter rows"
					type="search"
					placeholder="Filter rows"
					value={rowFilter}
					oninput={(e) => update({ rowFilter: e.currentTarget.value, rowIndex: null }, true)}
					onkeydown={(e) => {
						if (e.key === "Enter") moveMatch(e.shiftKey ? -1 : 1);
					}}
				/></label
			>
			{#if wide || collapsed}
				<label class="ref-field schema-jump"
					><select
						aria-label="Jump to column"
						value=""
						onchange={(e) => {
							jump(e.currentTarget.value);
							e.currentTarget.value = "";
						}}
					>
						<option value="">Jump to column</option>{#each table.ordered as name}<option value={name}>{name}</option>{/each}
					</select></label
				>
			{/if}
			<div class="schema-menu" bind:this={menu}>
				<button class="ref-btn" aria-label="Visible columns" aria-expanded={picking} onclick={() => (picking = !picking)}
					><Icon name="columns" /><span>Columns</span></button
				>
				{#if picking}
					<div class="schema-picker ref-pane">
						<div class="ref-row">
							<strong>Visible columns</strong><button class="ref-icon" aria-label="Close columns" onclick={() => (picking = false)}
								><Icon name="close" /></button
							>
						</div>
						<label class="ref-field"
							><Icon name="search" /><input
								type="search"
								aria-label="Find a column"
								placeholder="Find a column"
								bind:value={columnQuery}
								bind:this={searchColumns}
							/></label
						>
						<div class="ref-row">
							<button class="ref-link" onclick={() => update({ hidden: null }, true)}>Show all</button>
							<button
								class="ref-link"
								onclick={() => update({ hidden: table.ordered.filter((n) => n !== "ID" && n !== table.identity).join(",") }, true)}
								>Only pinned</button
							>
						</div>
						<div class="schema-picker-list">
							{#each searchNames as name}
								{@const pinned = name === table.identity || name === "ID"}
								<div class="ref-row">
									<label
										><input type="checkbox" checked={!hidden.has(name)} disabled={pinned} onchange={() => columnsChanged(name)} />
										{name}</label
									>
									{#if pinned}<Icon name="pin" size={14} />{:else}
										<button class="ref-icon" aria-label={"Jump to " + name} title={"Jump to " + name} onclick={() => jump(name)}
											><Icon name="right" size={15} /></button
										>
									{/if}
								</div>
							{:else}<p>No matching columns.</p>{/each}
						</div>
					</div>
				{/if}
			</div>
			{#if !nav.compact}
				<button
					class="ref-icon"
					aria-label={wide ? "Exit wide table" : "Expand table"}
					title={wide ? "Exit wide table" : "Expand table"}
					onclick={() => (wide = !wide)}><Icon name={wide ? "shrink" : "expand"} /></button
				>
			{/if}
			{#if ((collapsed && !wide) || nav.compact) && current}<button class="ref-btn" onclick={() => selectRow(current)}>Inspect</button>{/if}
		</div>
		{#if matches.length > 1}
			<div class="ref-line schema-matchnav">
				<button class="ref-icon" aria-label="Previous match" onclick={() => moveMatch(-1)}><Icon name="left" /></button>
				<span>{matchPosition >= 0 ? matchPosition + 1 + " of " : ""}{matches.length} matches</span>
				<button class="ref-icon" aria-label="Next match" onclick={() => moveMatch(1)}><Icon name="right" /></button>
			</div>
		{/if}
		<div class="ref-grid schema-row-preview-wrap" data-scroll="grid" bind:this={grid} onscroll={scrollGrid}>
			<table class="schema-row-preview-table" aria-label={table.name + " rows"}>
				<thead
					><tr>
						{#each visible as name}
							<th
								scope="col"
								class:pin={name === "ID" || name === table.identity}
								class:identity={name === table.identity && visible[0] === "ID" && name !== "ID"}
								aria-sort={order === name ? (dir === "desc" ? "descending" : "ascending") : "none"}
							>
								<button onclick={() => sortBy(name)} title={"Sort by " + name}
									>{name}
									{#if order === name}<Icon
											name={dir === "asc" ? "up" : "down"}
											size={14}
										/>{:else if name === table.identity || name === "ID"}<Icon name="pin" size={13} />{/if}
								</button>
							</th>
						{/each}
					</tr></thead
				>
				<tbody>
					{#each displayed as item (item.index)}
						{@const active = current === item}
						<tr data-row={item.index} class:is-row-selected={active} class:match={matchSet.has(item.index)}>
							{#each visible as name}
								{@const value = item.row[name]}
								{@const hit =
									query &&
									String(value ?? "")
										.toLowerCase()
										.includes(query)}
								{@const to = active && foreignDestination(byName, table.foreign.get(name), value)}
								<td
									class:pin={name === "ID" || name === table.identity}
									class:identity={name === table.identity && visible[0] === "ID" && name !== "ID"}
									class:hit
									class:empty={isEmptyCell(value)}
									title={display(value)}
								>
									{#if to}
										{@render valueLink(to, value)}
									{:else}
										<button
											type="button"
											class="schema-cell"
											tabindex={name === table.identity ? 0 : -1}
											onclick={() => selectRow(item)}>{display(value)}</button
										>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if rows.length === 0}<p class="ref-muted">No rows match this filter.</p>{/if}
		<div class="ref-line schema-scrollbar">
			<span>{visible.length} of {table.columns.length} columns</span>
			{#if canLeft || canRight}
				<button class="ref-icon" aria-label="Scroll columns left" disabled={!canLeft} onclick={() => shift(-1)}><Icon name="left" /></button>
				<div><span style:width={100 * fraction + "%"} style:left={100 * progress + "%"}></span></div>
				<button class="ref-icon" aria-label="Scroll columns right" disabled={!canRight} onclick={() => shift(1)}><Icon name="right" /></button>
			{/if}
		</div>
		{#if rows.length > pageSize}
			<div class="ref-row schema-pages">
				<button class="ref-btn" disabled={!start} onclick={() => selectRow(rows[start - pageSize], false)}>Previous</button>
				<span>{start + 1}–{start + displayed.length} of {rows.length} rows</span>
				<button class="ref-btn" disabled={start + pageSize >= rows.length} onclick={() => selectRow(rows[start + pageSize], false)}>Next</button>
			</div>
		{/if}
	</div>
	{#if !wide && !collapsed && !nav.compact}{@render inspection()}{/if}
</div>
<dialog class="ref-dialog schema-sheet" bind:this={picker} aria-label="Row inspector" onclose={() => (modal = false)}>
	{#if modal}{@render inspection()}{/if}
</dialog>
