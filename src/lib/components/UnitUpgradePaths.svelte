<script>
	import catalog from "../data/unit-upgrade-paths.json";
	import flagSheet from "../assets/tech-tree/unit-flags.png";
	import { buildUpgradeLines } from "../utils/unitUpgradeLines.js";

	let { dataset, iconStyle, schemaRowHref, query, domains } = $props();
	let selected = $state("");
	const units = $derived(catalog[dataset]);
	const lines = $derived(buildUpgradeLines(units));
	const term = $derived(query.trim().toLowerCase());
	const filtering = $derived(Boolean(term || domains.length));
	const matches = unit => (!domains.length || domains.includes(unit.domain)) && unit.name.toLowerCase().includes(term);
	const visible = $derived(lines.filter(line => line.nodes.some(node => matches(units[node.id]))));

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
	const stepX = 150, stepY = 173, cardWidth = 126, cardHeight = 160;
	function wire(from, to) {
		const x = from.col * stepX + cardWidth, end = to.col * stepX;
		const y = from.row * stepY + cardHeight / 2, dest = to.row * stepY + cardHeight / 2;
		return `M${x} ${y} H${(x + end) / 2} V${dest} H${end - 2} m-5 -4 5 4 -5 4`;
	}

	function revealMatch(element, search) {
		function scroll(term) {
			const first = term && element.querySelector(".match");
			element.scrollLeft = first ? first.offsetLeft - (element.clientWidth - first.offsetWidth) / 2 : 0;
		}
		$effect(() => scroll(search()));
	}

	function techHref(tech) {
		const url = new URL(window.location.href);
		url.searchParams.delete("view");
		url.hash = tech;
		return url.pathname + url.search + url.hash;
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
			<image href={flagSheet} />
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

<div class="upgrade-browser">
	{#if !visible.length}
		<p role="status">No unit paths match these filters.</p>
	{/if}
	{#each visible as line (line.id)}
		{@const chartWidth = ((line.columns || 1) - 1) * stepX + cardWidth}
		{@const domainLabel = [...new Set(line.nodes.map(node => units[node.id].domain))].join(" · ")}
		<section class="line" aria-label={domainLabel + " · " + line.title}>
			<header><h2>{line.title}</h2><span>{domainLabel}</span></header>
			<div class="chart-scroll" use:revealMatch={() => term + domains.join(",")}>
				<div class:singles={line.standalone} class="chart" style:--width={chartWidth / 16 + "rem"} style:--min-width={chartWidth / 18 + "rem"} style:--card-width={cardWidth / chartWidth * 100 + "%"}
					style:--height={((line.rows || 1) * stepY - stepY + cardHeight) / 16 + "rem"} style:--card-height={cardHeight / 16 + "rem"}>
					{#if line.edges.length}
						<svg class="wires" aria-hidden="true" preserveAspectRatio="none" viewBox={`0 0 ${(line.columns - 1) * stepX + cardWidth} ${(line.rows - 1) * stepY + cardHeight}`}>
							{#each line.edges as {from, to}}
								<path d={wire(from,to)} />
							{/each}
						</svg>
					{/if}
					{#each line.nodes.filter(n => !line.standalone || matches(units[n.id])) as node (node.id)}
						{@const u = units[node.id]}
						{@const rows = statRows(u)}
						<button class="unit" type="button" id={"upgrade-" + node.id} class:match={filtering && matches(u)}
							style:--x={(node.col || 0) * stepX / chartWidth * 100 + "%"} style:--y={(node.row || 0) * stepY / 16 + "rem"}
							aria-label={u.name} aria-description={describeUnit(u, rows)} aria-expanded={selected === node.id}
							onclick={() => selected = selected === node.id ? "" : node.id}>
							<span class="unit-art" class:resource-pair={u.resources?.length > 1}>
								{#if u.portrait}<img class="portrait" src={u.portrait} alt="" loading="lazy" />
								{:else}<span class="portrait" aria-hidden="true" style={iconStyle(node.id)}></span>{/if}
								{@render flag(u)}
							</span>
							<strong class:long-word={u.name.split(" ").some(word => word.length > 11)}>{u.name}</strong>
							{#each rows as row}
								<span class="stat-row">{#each row as [key, value]}{@render statValue(key, value)}{/each}</span>
							{/each}
							{#if u.resources}
								<span class="card-resources">{#each u.resources as resource}{@render resourceToken(resource)}{/each}</span>
							{/if}
							{#if u.gate}<small>{u.gate}</small>{/if}
						</button>
					{/each}
				</div>
			</div>
			{#if selected && line.nodes.some(n => n.id === selected && (!line.standalone || matches(units[n.id])))}
				{@const u = units[selected]}
				<div class="unit-details">
					<div class="detail-heading">
						{@render flag(u)}
						<div><h3>{u.name}</h3><span>{u.domain} unit</span></div>
						<button class="close-detail" type="button" aria-label="Close unit details" onclick={() => {
							document.getElementById("upgrade-" + selected)?.focus({ preventScroll: true });
							selected = "";
						}}>×</button>
					</div>
					<dl class="stats">
						{#each statRows(u).flat() as [key, value]}
							<div><dt>{statSymbols[key].label}</dt><dd>{@render statValue(key, value)}</dd></div>
						{/each}
					</dl>
					<dl class="unit-facts">
						{#if u.tech}<div><dt>Technology</dt><dd><a href={techHref(u.tech)}>{u.techName}</a></dd></div>{/if}
						{#if u.combatClass?.schemaRow != null}
							<div><dt>Combat class</dt><dd>
								<a class="schema-link" href={schemaRowHref("UnitCombatInfos", u.combatClass.type, u.combatClass.schemaRow)} target="_blank" rel="noopener noreferrer">{u.combatClass.name}</a>
							</dd></div>
						{/if}
						{#if u.schemaRow != null}
							<div><dt>{dataset === "base" ? "Unit schema" : "Base game unit schema"}</dt><dd>
								<a class="schema-link" href={schemaRowHref("Units", selected, u.schemaRow)} target="_blank" rel="noopener noreferrer"><code>{selected}</code></a>
							</dd></div>
						{/if}
						{#if u.combatClass && u.combatClass.schemaRow == null}<div><dt>Combat class</dt><dd>{u.combatClass.name}</dd></div>{/if}
						{#if u.grantedBy}<div><dt>Granted by</dt><dd>{u.grantedBy}</dd></div>{/if}
						{#if u.gate}<div><dt>Requires</dt><dd>{u.gate}</dd></div>{/if}
						{#if u.resources}<div><dt>Resources</dt><dd>{#each u.resources as resource}<span class="named-resource">{@render resourceToken(resource)}{resource.amount} {resource.name}</span>{/each}</dd></div>{/if}
					</dl>
				</div>
			{/if}
		</section>
	{/each}
</div>

<style>
	.upgrade-browser { display: grid; gap: 1rem; min-width: 0; margin-bottom: 1rem; }
	.line header { display: flex; flex-wrap: wrap; align-items: center; }
	.line { min-width: 0; padding: .9rem; border-radius: .85rem; border: 1px solid var(--surface-tool-border); background: var(--surface-tool-panel); }
	.line header { gap: .7rem; margin-bottom: .7rem; }
	.line h2, .line h3 { margin: 0; }
	.line h2 { font-size: 1.22rem; }
	.line header span, dt { color: var(--muted-ink); font-size: .78rem; }
	.chart-scroll { position: relative; overflow-x: auto; padding: .2rem .2rem .45rem; }
	.chart { position: relative; width: clamp(var(--min-width), 100%, var(--width)); height: var(--height); }
	.chart.singles { width: auto; height: auto; display: flex; flex-wrap: wrap; gap: .65rem; }
	.wires { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--accent-soft); stroke-width: 1.8; stroke-linejoin: round; pointer-events: none; }
	.unit { position: absolute; left: var(--x); top: var(--y); display: flex; align-items: center; justify-content: center;
		flex-direction: column; gap: .18rem; width: var(--card-width); height: var(--card-height); padding: .3rem; border: 1px solid var(--surface-tool-border);
		border-radius: .65rem; background: var(--control-bg); color: var(--ink); text-align: center; cursor: pointer; }
	.singles .unit { position: relative; width: 7.875rem; }
	.unit:hover, .unit.match, .unit[aria-expanded="true"] { border-color: var(--accent); background: color-mix(in srgb, var(--control-bg), var(--accent) 12%); }
	.unit:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
	.portrait { display: block; flex: none; width: 4.25rem; height: 4.25rem; }
	.unit strong { font-family: var(--font-heading); font-size: .87rem; line-height: 1.15; overflow-wrap: anywhere; }
	.unit strong.long-word { font-size: .8rem; letter-spacing: -.025em; }
	.stat-row, .stat-value { display: inline-flex; align-items: center; }
	.stat-row { gap: .55rem; font-size: .78rem; line-height: 1.15; color: var(--ink); }
	.stat-value { gap: .2rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.stat-symbol { width: 1.05em; height: 1.05em; flex: none; background: currentColor;
		mask: url("../assets/tech-tree/unit-stat-symbols.png") var(--position) center / 600% 100% no-repeat; }
	.unit small { font-size: .68rem; line-height: 1.15; color: var(--accent-soft); }
	.unit-art { display: flex; align-items: flex-end; }
	.unit-art.resource-pair { transform: translateX(-.8rem); }
	.flag-medallion { display: inline-grid; flex: none; place-items: center; padding: 2px; border-radius: 50%;
		background: var(--control-bg); border: 1px solid var(--surface-tool-border); color: var(--ink); }
	.unit-art .flag-medallion { margin-left: -.85rem; position: relative; }
	.unit-art .flag { --size: 1.65rem; }
	.flag { display: block; width: var(--size); height: var(--size); overflow: hidden; }
	.card-resources, .named-resource { display: inline-flex; align-items: center; gap: .3rem; }
	.card-resources { position: absolute; top: .32rem; right: .3rem; flex-direction: column; }
	.resource-token { width: 1.18rem; height: 1.18rem; display: inline-grid; position: relative;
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
	.unit-facts .resource-token { width: 1.4rem; height: 1.4rem; }
	.unit-facts .schema-link { --accent: var(--surface-schema-highlight); color: var(--surface-schema-highlight-strong); }
	.unit-facts dd { margin-top: .25rem; }
	.unit-facts > div, .unit-facts a { max-width: 100%; }
	.unit-facts code { font-size: .8rem; overflow-wrap: anywhere; }
	.named-resource { align-items: center; }
	.close-detail:hover { border-color: var(--accent); }
</style>
