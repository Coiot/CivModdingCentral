<script>
	import { MediaQuery } from "svelte/reactivity";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import { unitUpgradeLinks } from "../data/helpfulLinks.js";
	import flagSheet from "../assets/tech-tree/unit-flags.png";
	import seasonSixFlagSheet from "../assets/tech-tree/cbrx-s6-unit-flags.png";
	import { toggle, trace } from "../utils/techExplorer.js";
	import ArrowUpRight from "./ArrowUpRight.svelte";

	let { dataset, iconStyle, schemaRowHref, lines, units, technologies, selected, unitIds,
		domains, combat, resource, path, only, filtersOpen, filtered, choose, go, hrefFor, selection, link,
		changeFilter, starButton, identifier } = $props();
	const selectedUnit = $derived(units[selected]);
	const classes = $derived([...new Map(Object.values(units).filter(u => u.combatClass)
		.map(u => [u.combatClass.type,u.combatClass.name])).entries()].sort((a,b) => a[1].localeCompare(b[1])));
	const resources = $derived([...new Map(Object.values(units).flatMap(u => (u.resources || []).map(r => [r.type,r.name]))).entries()]
		.sort((a,b) => a[1].localeCompare(b[1])));
	const previous = $derived.by(() => {
		const map = new Map(Object.keys(units).map(id => [id,[]]));
		for (const [id,u] of Object.entries(units)) for (const next of u.next) map.get(next).push(id);
		return map;
	});
	function chain(id) {
		return new Set([...trace(id,key => previous.get(key)), ...trace(id,key => units[key].next)]);
	}
	const branch = $derived(chain(selected));
	const visible = $derived.by(() => {
		const focus = selected ? branch : new Set(unitIds.flatMap(id => [...chain(id)]));
		const filteredLines = [];
		for (const line of lines) {
			if (!line.nodes.some(n => unitIds.includes(n.id))) continue;
			const nodes = line.nodes.filter(n => (!line.standalone || unitIds.includes(n.id)) && (!only || focus.has(n.id)));
			if (!nodes.length) continue;
			const edges = line.edges.filter(e => nodes.includes(e.from) && nodes.includes(e.to));
			const lanes = [...new Set(nodes.map(n => n.row))].sort((a,b) => a-b);
			const row = n => ({ ...n, row: lanes.indexOf(n.row) });
			filteredLines.push({ ...line, nodes:nodes.map(row), rows:lanes.length, edges:edges.map(e => ({from:row(e.from),to:row(e.to)})) });
		}
		return filteredLines;
	});
	function filterResource(type) {
		changeFilter({ resource: resource === type ? "" : type });
	}
	function eraFor(u) {
		return technologies.get(u.tech)?.eraLabel || (!u.tech ? "Ancient Era" : "");
	}
	// Slots in the symbol strip follow the artwork from the CBRX S5 unit chart.
	const statSymbols = {
		attack: { slot: 0, label: "Combat strength" },
		defense: { slot: 1, label: "Combat strength" },
		ranged: { slot: 2, label: "Ranged strength" },
		range: { slot: 3, label: "Attack range" },
		moves: { slot: 4, label: "Movement" },
		paradrop: { slot: 5, label: "Paradrop range" },
	};

	function statRows(unit) {
		return [
			[[unit.ranged ? "defense" : "attack", unit.strength], ["ranged", unit.ranged]],
			[["moves", unit.domain === "Air" ? 0 : unit.moves], ["range", unit.range], ["paradrop", unit.paradrop]],
		].map(row => row.filter(([, value]) => value > 0)).filter(row => row.length);
	}

	function describeUnit(unit, rows) {
		const stats = rows.flat().map(([key, value]) => statSymbols[key].label + " " + value);
		const costs = (unit.resources || []).map(r => r.amount + " " + r.name);
		return [...stats, ...costs].join(", ");
	}

	// SVG and cards share the same grid, including when the browser scales text.
	const narrow = new MediaQuery("(max-width: 480px)");
	const cardWidth = $derived(narrow.current ? 154 : 164), cardHeight = 242;
	const stepX = $derived(cardWidth + 30), stepY = cardHeight + 20;
	function wire(from, to) {
		const x = from.col * stepX + cardWidth, end = to.col * stepX;
		const y = from.row * stepY + cardHeight / 2, dest = to.row * stepY + cardHeight / 2;
		return `M${x} ${y} H${(x + end) / 2} V${dest} H${end - 2} m-5 -4 5 4 -5 4`;
	}

	function revealMatch(element, search) {
		function scroll(term) {
			const first = term && (element.querySelector('.unit[aria-expanded="true"]') || element.querySelector(".match"));
			element.scrollLeft = first ? first.parentElement.offsetLeft - (element.clientWidth - first.offsetWidth) / 2 : 0;
		}
		$effect(() => scroll(search()));
	}

	// Reserve extra rows only where the scroller actually shows a branch.
	// The wires retain the full chart coordinates as the visible height changes.
	function fitBranches(chart, getLine) {
		const scroller = chart.parentElement;
		$effect(() => {
			const line = getLine();
			if (!(line.rows > 1)) return;
			const branches = line.nodes.filter(node => node.row > 0);
			const width = (line.columns - 1) * stepX + cardWidth;
			function fit() {
				const scale = chart.clientWidth / width;
				const left = scroller.scrollLeft / scale;
				const right = left + scroller.clientWidth / scale;
				let last = 0;
				for (const {col, row} of branches) {
					const x = col * stepX;
					if (x < right + 20 && x + cardWidth > left - 20) last = Math.max(last, row);
				}
				chart.style.maxHeight = (last * stepY + cardHeight) / 16 + "rem";
			}
			const observer = new ResizeObserver(fit);
			observer.observe(scroller);
			scroller.addEventListener("scroll", fit);
			fit();
			return () => {
				observer.disconnect();
				scroller.removeEventListener("scroll", fit);
				chart.style.removeProperty("max-height");
			};
		});
	}

	function scrollLine(e, direction) {
		const scroller = e.currentTarget.closest(".line").querySelector(".chart-scroll");
		scroller.scrollBy({left:direction * Math.max(160,scroller.clientWidth * .75)});
	}
</script>

{#snippet statValue(key, value)}
	<span class="stat-value" title={statSymbols[key].label}>
		<span class="stat-symbol" style:--position={statSymbols[key].slot * 20 + "%"} aria-hidden="true"></span>
		{value}
	</span>
{/snippet}

{#snippet flag(unit)}
	<span class="flag-medallion" title={unit.name + " unit flag"}>
		<svg class="flag" aria-hidden="true" viewBox={`${unit.flag * 32} 0 32 32`}>
			<image href={dataset === "cbrx" ? seasonSixFlagSheet : flagSheet} />
		</svg>
	</span>
{/snippet}

{#snippet resourceToken(resource)}
	<span class="resource-token" data-resource={resource.type} role="img" aria-label={resource.amount + " " + resource.name}
		title={resource.amount + " " + resource.name}>
		<span class="resource-art" style={iconStyle(resource.type)}></span>
		{#if resource.amount > 1}<b>{resource.amount}</b>{/if}
	</span>
{/snippet}

{#snippet related(label, ids)}
	{#if ids.length}
		<div><dt>{label}</dt><dd>{#each ids as id}
			<a href={hrefFor(selection(id))} onclick={e => link(e,selection(id))}>{units[id].name}</a>
		{/each}</dd></div>
	{/if}
{/snippet}

<div class="upgrade-browser">
	{#if filtersOpen}
		<div class="tools filters" role="group" aria-label="Unit domain">
			<span>Domain</span>
			<button aria-pressed={!domains.length} onclick={() => changeFilter({domain:""})}>All</button>
			{#each [...new Set(Object.values(units).map(u => u.domain))] as domain}
				<button aria-pressed={domains.includes(domain)} onclick={() => changeFilter({domain:toggle(domains,domain).join(",")})}>{domain}</button>
			{/each}
			<select aria-label="Combat class" value={combat} onchange={e => changeFilter({combat:e.currentTarget.value})}>
				<option value="">All combat classes</option>
				{#each classes as [id,name]}<option value={id}>{name}</option>{/each}
			</select>
			<select aria-label="Strategic resource" value={resource} onchange={e => changeFilter({resource:e.currentTarget.value})}>
				<option value="">All resources</option>
				{#each resources as [id,name]}<option value={id}>{name}</option>{/each}
			</select>
			<select aria-label="Upgrade path" value={path} onchange={e => changeFilter({path:e.currentTarget.value})}>
				<option value="">All paths</option>
				{#each lines as line}<option value={line.id}>{line.title}{line.standalone ? ", "+line.domain : ""}</option>{/each}
			</select>
			<button aria-pressed={only} onclick={() => go({only:only ? "" : "1"})}>Hide unrelated branches</button>
		</div>
	{/if}
	<div class="tools legend">
		{#each Object.entries(statSymbols) as [key,symbol]}
			{#if key !== "defense"}{@render statValue(key,symbol.label)}{/if}
		{/each}
	</div>
	{#each visible as line (line.id)}
		{@const chartWidth = ((line.columns || 1) - 1) * stepX + cardWidth}
		{@const domainLabel = [...new Set(line.nodes.map(node => units[node.id].domain))].join(", ")}
		<section class="line" class:traced={line.nodes.some(n => n.id === selected)} aria-label={domainLabel + ", " + line.title}>
			<header><h2>{line.title}</h2><span>{domainLabel}</span>
				{#if line.columns > 1}
					<div class="tools">
						<button aria-label={"Scroll " + line.title + " left"} onclick={e=>scrollLine(e,-1)}>‹</button>
						<button aria-label={"Scroll " + line.title + " right"} onclick={e=>scrollLine(e,1)}>›</button>
					</div>
				{/if}
			</header>
			<div class="chart-scroll" use:revealMatch={() => selected || (filtered && unitIds.join())}>
				<div class:singles={line.standalone} class="chart" use:fitBranches={() => line}
					style:--width={chartWidth / 16 + "rem"} style:--card-width={cardWidth / 16 + "rem"}
					style:--height={((line.rows || 1) * stepY - stepY + cardHeight) / 16 + "rem"} style:--card-height={cardHeight / 16 + "rem"}>
					{#if line.edges.length}
						<svg class="wires" aria-hidden="true" preserveAspectRatio="none" viewBox={`0 0 ${(line.columns - 1) * stepX + cardWidth} ${(line.rows - 1) * stepY + cardHeight}`}>
							{#each line.edges as {from, to}}
								<path class:lit={branch.has(from.id) && branch.has(to.id)} d={wire(from,to)} />
							{/each}
						</svg>
					{/if}
					{#each line.nodes as node (node.id)}
						{@const u = units[node.id]}
						{@const rows = statRows(u)}
						<div class="unit-slot"
							style:--x={(node.col || 0) * stepX / 16 + "rem"} style:--y={(node.row || 0) * stepY / 16 + "rem"}>
							<button class="unit" type="button" id={"upgrade-" + node.id} class:match={filtered && unitIds.includes(node.id)} class:related={branch.has(node.id)}
								aria-label={u.name} aria-describedby={"stats-" + node.id} aria-expanded={selected === node.id}
								onclick={() => selected === node.id ? go({unit:""}) : choose(node.id)}>
								<span hidden id={"stats-" + node.id}>{describeUnit(u,rows)}</span>
								<span class="unit-art">
									{#if u.portrait}<img class="portrait" src={u.portrait} alt="" loading="lazy" />
									{:else}<span class="portrait" aria-hidden="true" style={iconStyle(node.id)}></span>{/if}
									{@render flag(u)}
								</span>
								<strong class:long-word={u.name.split(" ").some(word => word.length > 11)}>{u.name}</strong>
								<span class="unit-stats">
									{#each rows as row}
										<span class="stat-row">{#each row as [key, value]}{@render statValue(key, value)}{/each}</span>
									{/each}
								</span>
								<span class="unit-requirements">
									<span class="unit-tech">{u.techName || "Starting unit"}</span>
									<small>{eraFor(u)}</small>
									{#if u.gate}<small>{u.gate}</small>{/if}
								</span>
							</button>
							{#if u.resources}
								<div class="card-resources">
									{#each u.resources as r}
										<button title={"Filter by " + r.name} aria-label={"Filter by " + r.name} aria-pressed={resource === r.type} onclick={() => filterResource(r.type)}>{@render resourceToken(r)}</button>
									{/each}
								</div>
							{/if}
						</div>
					{/each}
				</div>
			</div>
			{#if selected && line.nodes.some(n => n.id === selected)}
				{@const u = units[selected]}
				<div class="unit-details">
					<div class="detail-heading">
						{@render flag(u)}
						<div><h3>{u.name}</h3><span>{u.domain} unit</span></div>
						<div class="tools detail-tools">
							{@render starButton(selected,u.name)}
							{@render identifier(selected)}
						</div>
						<button class="close-detail" type="button" aria-label="Close unit details" onclick={() => {
							document.getElementById("upgrade-" + selected)?.focus({ preventScroll: true });
							go({unit:""});
						}}>×</button>
					</div>
					<dl class="stats">
						{#each statRows(u).flat() as [key, value]}
							<div><dt>{statSymbols[key].label}</dt><dd>{@render statValue(key, value)}</dd></div>
						{/each}
					</dl>
					<dl class="unit-facts">
						{@render related("Upgrades from", previous.get(selected))}
						{@render related("Upgrades to", u.next)}
						{#if u.tech}<div><dt>Technology</dt><dd><a href={hrefFor(selection(u.tech))} onclick={e=>link(e,selection(u.tech))}>{u.techName}</a></dd></div>{/if}
						{#if u.combatClass?.schemaRow != null}
							<div><dt>Combat class</dt><dd>
								<a class="schema-link" href={schemaRowHref("UnitCombatInfos", u.combatClass.type, u.combatClass.schemaRow)} target="_blank" rel="noopener noreferrer">{u.combatClass.name} <ArrowUpRight /></a>
							</dd></div>
						{/if}
						{#if u.schemaRow != null}
							<div><dt>{dataset === "base" ? "Unit schema" : "Base game unit schema"}</dt><dd>
								<a class="schema-link" href={schemaRowHref("Units", selected, u.schemaRow)} target="_blank" rel="noopener noreferrer"><code>{selected}</code> <ArrowUpRight /></a>
							</dd></div>
						{/if}
						{#if u.combatClass && u.combatClass.schemaRow == null}<div><dt>Combat class</dt><dd>{u.combatClass.name}</dd></div>{/if}
						{#if u.grantedBy}<div><dt>Granted by</dt><dd>{u.grantedBy}</dd></div>{/if}
						{#if u.gate}<div><dt>Requires</dt><dd>{u.gate}</dd></div>{/if}
						{#if u.resources}<div><dt>Resources</dt><dd>{#each u.resources as resource}<button class="named-resource" title={"Filter by " + resource.name} onclick={() => filterResource(resource.type)}>{@render resourceToken(resource)}{resource.amount} {resource.name}</button>{/each}</dd></div>{/if}
						{#if u.productionFallback}
							<div><dt>Training</dt><dd>Stays available until a successor has its required technology, wonder and resources.</dd></div>
						{/if}
					</dl>
				</div>
			{/if}
		</section>
	{/each}
</div>

<HelpfulLinksPanel ariaLabel="Related unit upgrade tools" links={unitUpgradeLinks(selected, selectedUnit)} />

<style>
	.upgrade-browser { display: grid; gap: 1rem; min-width: 0; margin-bottom: 1rem; }
	.line header { display: flex; flex-wrap: wrap; align-items: center; }
	.line { min-width: 0; padding: .9rem; border-radius: .85rem; border: 1px solid var(--surface-tool-border); background: var(--surface-tool-panel); }
	.line header { gap: .7rem; margin-bottom: .7rem; }
	.line h2, .line h3 { margin: 0; }
	.line h2 { font-size: 1.22rem; }
	.line header span, dt { color: var(--muted-ink); font-size: .78rem; }
	.chart-scroll { position: relative; overflow-x: auto; padding: .2rem .2rem .45rem; }
	.chart { position:relative; width:var(--width); height:var(--height); overflow:clip; overflow-clip-margin:4px }
	.chart.singles { width: auto; height: auto; display: grid; grid-template-columns:repeat(auto-fill,minmax(9rem,1fr)); gap:.7rem; }
	.wires { position: absolute; inset: 0; width: 100%; height:var(--height); fill: none; stroke: var(--accent-soft); stroke-width: 1.8; stroke-linejoin: round; pointer-events: none; }
	.unit-slot {position:absolute; left:var(--x); top:var(--y); width:var(--card-width); height:var(--card-height)}
	.unit { display:grid; grid-template-columns:minmax(0,1fr); grid-template-rows:5.25rem 2.25rem 2.65rem minmax(0,1fr); place-items:center;
		gap:.14rem; width:100%; height:100%; padding:.4rem 0 0; border:1px solid var(--surface-tool-border);
		border-radius: .65rem; background: var(--control-bg); color: var(--ink); text-align: center; cursor: pointer; }
	.singles .unit-slot { position:relative; width:100%; max-width:12rem }
	.unit:hover {transform:none}
	.unit:hover, .unit.match, .unit[aria-expanded="true"] { border-color: var(--selected-border); background: var(--soft); }
	.unit:focus-visible { outline: 2px solid var(--accent-soft); outline-offset: 1px; }
	.portrait {display:block; width:100%; height:100%; object-fit:contain}
	.unit strong {padding:0 .4rem; font-family:var(--font-heading); font-size:.91rem; line-height:1.16; text-wrap:balance; overflow-wrap:anywhere}
	.unit strong.long-word {font-size:.86rem; letter-spacing:-.02em}
	.unit-stats {display:grid; justify-items:center; gap:.17rem; font-variant-numeric:tabular-nums}
	.stat-row, .stat-value { display: inline-flex; align-items: center; }
	.stat-row { gap:.82rem; font-size:.84rem; line-height:1.15; color:var(--ink); }
	.stat-value { gap: .2rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.stat-symbol { width: 1.05em; height: 1.05em; flex: none; background: currentColor;
		mask: url("../assets/tech-tree/unit-stat-symbols.png") var(--position) center / 600% 100% no-repeat; }
	.unit-requirements {display:grid; align-content:center; gap:.1rem; width:100%; height:100%; padding-inline:.35rem;
		border-top:1px solid var(--line); background:color-mix(in srgb,var(--input-bg) 35%,transparent); border-radius:0 0 .6rem .6rem}
	.unit-tech {font-size:.78rem; font-weight:650; line-height:1.15; text-wrap:balance; overflow-wrap:anywhere}
	.unit small { font-size:.74rem; line-height:1.15; color:var(--accent-soft); }
	.unit-art { position:relative; height:100%; aspect-ratio:1 }
	.flag-medallion { display: inline-grid; flex: none; place-items: center; padding: 2px; border-radius: 50%;
		background: var(--control-bg); border: 1px solid var(--surface-tool-border); color: var(--ink); }
	.unit-art .flag-medallion {position:absolute; right:-.95rem; bottom:.12rem; box-shadow:0 1px 4px var(--shadow-soft)}
	.unit-art .flag { --size: 1.5rem; }
	.flag { display: block; width: var(--size); height: var(--size); overflow: hidden; }
	.card-resources, .named-resource { display: inline-flex; align-items: center; gap: .3rem; }
	.card-resources {position:absolute; top:.25rem; left:.18rem; flex-direction:column; gap:.12rem}
	.card-resources button {padding:.18rem;display:grid;place-items:center;background:transparent;border-color:transparent}
	.resource-token { width: 1.4rem; height: 1.4rem; display: inline-grid; position: relative;
		border-radius: 50%; border: 1px solid var(--resource-rim, #aabaca); background: #252529; }
	.resource-token[data-resource="RESOURCE_URANIUM"] { --resource-rim: #9bd379; }
	.resource-token[data-resource="RESOURCE_NANOMAT"] { --resource-rim: #bb90e5; }
	.resource-token[data-resource="RESOURCE_HORSE"] { --resource-rim: #c99a71; }
	.resource-token b { position: absolute; font-size: .6rem; line-height: 1; right: -.24rem; bottom: -.1rem;
		padding: .07rem .13rem; border-radius: .2rem; background: #242427; color: white; }
	.resource-art { border-radius: inherit; }
	.unit-details { margin-top: .75rem; padding: .85rem 1rem; border: 1px solid var(--surface-tool-border);
		border-radius: .7rem; background: var(--control-bg); display: grid; gap: .7rem; grid-template-columns: minmax(0,1fr); }
	.detail-heading { display: flex; gap: .65rem; align-items: center; grid-column: 1 / -1; }
	.detail-heading .flag { --size: 2rem; }
	.detail-heading h3 { font-family: var(--font-heading); line-height: 1.2; }
	.detail-heading div > span { font-size: .8rem; color: var(--muted-ink); }
	.close-detail { border: 1px solid var(--surface-tool-border); color: var(--ink); background: var(--panel-bg); cursor: pointer;
		margin-left: auto; width: 2rem; height: 2rem; padding: 0; border-radius: 50%; font-size: 1.3rem; }
	.unit-details dl { margin: 0; display: flex; flex-wrap: wrap; gap: .7rem 1.4rem; }
	.stats { grid-column: 1 / -1; padding-block-end: .65rem; border-bottom: 1px solid var(--panel-border); }
	.stats div, .named-resource { display: inline-flex; align-items: baseline; gap: .4rem; }

	.unit-details dd { display: flex; align-items: center; flex-wrap: wrap; gap: .4rem; margin: 0; font-size: .9rem; }
	.stats dd { font-size: 1rem; font-weight: 800; }
	.unit-facts .schema-link { --accent: var(--surface-schema-highlight); color: var(--surface-schema-highlight-strong); }
	.unit-facts dd { margin-top: .25rem; }
	.unit-facts > div, .unit-facts a { max-width: 100%; }
	.unit-facts code { font-size: .8rem; overflow-wrap: anywhere; }
	.named-resource { align-items: center; }
	.close-detail:hover { border-color: var(--selected-border); }
	.filters select {min-width:0;max-width:100%}
	.legend {color:var(--muted-ink);font-size:.8rem;gap:.7rem 1rem}
	.line header .tools {margin-left:auto}
	.line header button {font-size:1.25rem;line-height:1.1;width:2.2rem;padding:.35rem .6rem}
	.unit.related {border-color:var(--accent-soft)}
	.traced .unit:not(.related,:focus,:hover) {opacity:.48}
	.traced .wires path:not(.lit) {opacity:.25}
	.lit {stroke-width:3}
	.detail-heading {flex-wrap:wrap}
	.detail-tools {margin-left:auto}
	.unit-facts a {color:var(--accent-soft)}
	.detail-heading .close-detail {margin-left:0}
	.upgrade-browser {grid-template-columns:minmax(0,1fr)}
	@media(max-width:760px) {
		.detail-heading .detail-tools {order:3;width:100%}
		.detail-heading .close-detail {margin-left:auto}
		.line {padding:.55rem}
	}
</style>
