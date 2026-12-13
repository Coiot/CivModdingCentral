<script>
	import { tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import { techLayout, researchPath } from "../utils/techLayout.js";

	let { eras, selected, vertical, change, choose, itemRow, onEra, activeEra, fullscreen, toggleFullscreen } = $props();
	let surface, zoom = $state(1), hover = $state(""), dragging = $state(false);
	let drag;
	let destination;
	const layout = $derived(techLayout(eras, vertical));
	const path = $derived(researchPath(layout, selected));
	const adjacent = $derived(new Set(layout.edges.filter(e => e.from === hover || e.to === hover).flatMap(e => [e.from, e.to])));
	const lit = e => (hover && (e.from === hover || e.to === hover)) || (selected && path.has(e.from) && path.has(e.to));
	const narrow = new MediaQuery("(max-width: 600px)");
	const offset = $derived(vertical ? (narrow.current ? 28 : 116) : 36);
	const overview = $derived(zoom < .55);

	function locate(x, y) {
		surface.scrollTo({ left: x * zoom - (surface.clientWidth - (vertical ? offset : 0)) / 2,
			top: y * zoom - (surface.clientHeight - (vertical ? 0 : offset)) / 2 });
	}
	function majorScroll() { return vertical ? surface.scrollTop : surface.scrollLeft; }
	function markEra(id) {
		// At the far edge multiple eras can share the same clamped scroll origin.
		destination = {id, start:majorScroll()};
		onEra(id);
	}
	export function center(id = selected) {
		const node = layout.byId.get(id) || layout.nodes[0];
		if (!node || !surface) return;
		locate(node.x + layout.width / 2, node.y + layout.height / 2);
		markEra(node.tech.eraType);
	}
	export function jump(id) {
		const band = layout.bands.find(b => b.id === id);
		if (!band) {
			// A filtered era may only have a card in a neighboring era's column.
			const node = layout.nodes.find(n => n.tech.eraType === id);
			if (node) center(node.tech.type);
			return;
		}
		surface[vertical ? "scrollTop" : "scrollLeft"] = band.start * zoom;
		markEra(id);
	}
	export function position() {
		return { x: surface.scrollLeft, y: surface.scrollTop, zoom, era:activeEra };
	}
	export async function restore(pos) {
		zoom = pos.zoom;
		await tick();
		if (!surface) return;
		surface.scrollTo(pos.x, pos.y);
		markEra(pos.era);
	}
	function sync() {
		const position = majorScroll();
		if (destination?.start === position) return;
		destination = null;
		const max = vertical ? surface.scrollHeight - surface.clientHeight : surface.scrollWidth - surface.clientWidth;
		const band = max > 0 && position >= max - 1 ? layout.bands.at(-1)
			: layout.bands.findLast(b => b.start <= position / zoom + 48);
		if (band && band.id !== activeEra) onEra(band.id);
	}
	async function scale(next, fit = false) {
		const x = (surface.scrollLeft + Math.min(layout.w * zoom, surface.clientWidth - (vertical ? offset : 0)) / 2) / zoom;
		const y = (surface.scrollTop + Math.min(layout.h * zoom, surface.clientHeight - (vertical ? 0 : offset)) / 2) / zoom;
		zoom = Math.max(.025, Math.min(2, next));
		await tick();
		if (fit) surface.scrollTo(0, 0);
		else locate(x, y);
	}
	async function resetView() {
		zoom = 1;
		await tick();
		center();
	}
	function fitAll() {
		scale(Math.min((surface.clientWidth - (vertical ? offset : 0) - 4) / layout.w,
			(surface.clientHeight - (vertical ? 0 : offset) - 4) / layout.h, 1), true);
	}
	function start(event) {
		if (event.pointerType === "touch" || event.button !== 0 || event.target.closest(".dense-preview")) return;
		drag = { x: event.clientX, y: event.clientY, left: surface.scrollLeft, top: surface.scrollTop };
	}
	function move(event) {
		if (!drag || !event.buttons) return;
		const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
		if (!dragging && Math.hypot(dx,dy) < 5) return;
		surface.setPointerCapture(event.pointerId);
		dragging = true;
		hover = "";
		surface.scrollTo(drag.left + dx, drag.top + dy);
	}
	function stop() { drag = null; dragging = false; }
</script>

<div class="map-tools">
	<button aria-pressed={!vertical} onclick={() => change("horizontal")}>Horizontal</button>
	<button aria-pressed={vertical} onclick={() => change("vertical")}>Vertical</button>
	<button aria-label="Zoom out" disabled={zoom <= .1} onclick={() => scale(zoom / 1.2)}>−</button>
	<button title="Reset zoom" onclick={() => scale(1)}>{Math.round(zoom * 100)}%</button>
	<button aria-label="Zoom in" disabled={zoom >= 2} onclick={() => scale(zoom * 1.2)}>+</button>
	<button onclick={fitAll}>Fit to view</button>
	<button class="center-selection" onclick={resetView} title={selected ? "Return to the selected technology at 100% zoom" : "Return to the first technology at 100% zoom"}>Reset view</button>
	<button onclick={toggleFullscreen}>{fullscreen ? "Exit fullscreen" : "Fullscreen"}</button>
</div>
<div class="viewport" bind:this={surface} class:dragging class:vertical role="region" aria-label="Research tree"
	onscroll={sync} onpointerdown={start} onpointermove={move} onpointerup={stop} onpointercancel={stop} onpointerleave={() => { if (!dragging) stop(); }}>
	<div class="plane" style:--band-size={offset+"px"} style:width={layout.w * zoom + (vertical ? offset : 0) + "px"} style:height={layout.h * zoom + (vertical ? 0 : offset) + "px"}>
		<div class="bands">
			{#each layout.bands as band}
				<div class="band" class:current={band.id === activeEra} style:flex-basis={band.size * zoom + "px"} title={band.name}>
					{band.size * zoom > 60 ? band.name.replace(/ Era$/, "") : "·"}
				</div>
			{/each}
		</div>
		<div class="world" class:overview style:transform={"scale(" + zoom + ")"} style:width={layout.w+"px"} style:height={layout.h+"px"}>
			<svg width={layout.w} height={layout.h} aria-hidden="true">
				{#each layout.edges as edge}
					<path d={edge.path} class:lit={lit(edge)} class:muted={!!(selected || hover) && !lit(edge)}/>
				{/each}
			</svg>
			{#each layout.nodes as node (node.tech.type)}
				{@const t = node.tech}
				{@const visibleIcons = t.icons.slice(0, t.unlockCount > 5 ? 4 : 5)}
				{@const more = t.unlockCount - visibleIcons.length}
				<div id={t.type} class="node" role="group" aria-label={t.title}
					class:dim={!!selected && !path.has(t.type) && !adjacent.has(t.type)}
					class:related={adjacent.has(t.type) || path.has(t.type)} class:chosen={selected === t.type}
					style:left={node.x+"px"} style:top={node.y+"px"} style:width={layout.width+"px"} style:height={layout.height+"px"}
					onpointermove={() => { if (!dragging) hover = t.type; }} onpointerleave={() => hover = ""}
					onfocusin={() => hover = t.type} onfocusout={() => hover = ""}>
					<button class="node-heading" aria-haspopup="dialog" aria-expanded={selected === t.type}
						title={overview ? t.title + " · " + t.cost.toLocaleString() + " science" : undefined}
						onclick={e => choose(t.type,e.currentTarget)}>
						<span class="portrait" style={t.icon}></span>
						<span class="node-copy">
							<strong>{t.title}</strong>
							<small>{node.showEra ? t.eraLabel.replace(/ Era$/, "") + " · " : ""}{t.cost.toLocaleString()} science</small>
						</span>
					</button>
					<div class="node-icons">
						{#if t.match || !visibleIcons.length}
							<small class="node-note">{t.match?.reason || t.effects[0] || t.eraLabel}</small>
						{:else}
							{#each visibleIcons as item, i}
								{@render itemRow(item, "tree-" + t.type + "-" + i, false, false, true)}
							{/each}
							{#if more > 0}
								<button class="remaining" aria-haspopup="dialog" aria-label={"Show all " + t.title + " unlocks"}
									onclick={e => choose(t.type,e.currentTarget)}>+{more}</button>
							{/if}
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	.map-tools { display:flex; flex-wrap:wrap; gap:.35rem; margin-bottom:.6rem; }
	.map-tools button { font-variant-numeric: tabular-nums; }
	.viewport { overflow:auto; cursor:grab; height:clamp(24rem,68dvh,56rem); border:1px solid var(--panel-border); border-radius:.8rem; background:var(--input-bg); user-select:none; overscroll-behavior-x:contain; }
	.plane { overflow:clip; position:relative; margin-inline:auto; }
	.viewport:not(.vertical) { display:grid; align-items:safe center; justify-items:safe center }
	.world { transform-origin:0 0; position:absolute; top:var(--band-size); left:0; }
	.vertical .world { left:var(--band-size); top:0; }
	.bands { display:flex; position:sticky; top:0; height:var(--band-size); z-index:2; background:var(--bg-grad-a); }
	.vertical .bands { flex-direction:column; left:0; width:var(--band-size); height:100%; }
	@media(max-width:600px) {
		.vertical .band { writing-mode:vertical-rl; transform:rotate(180deg); }
	}
	.band { display:grid; place-items:center; text-align:center; overflow:hidden; flex-shrink:0; font-weight:800; font-size:.84rem; border:1px solid var(--panel-border); color:var(--muted-ink); }
	.current { color:var(--accent-soft); background:color-mix(in srgb,var(--accent) 10%,transparent); }
	svg { position:absolute; inset:0; fill:none; stroke:var(--muted-ink); stroke-width:1.6; stroke-linejoin:round; }
	path { opacity:.55; }
	.lit { stroke:var(--accent-soft); stroke-width:3; opacity:1; }
	.muted { opacity:.15; }
	.node {
		position:absolute; display:grid; container-type:size; overflow:hidden; box-sizing:border-box;
		grid-template-columns:minmax(0,1fr); grid-template-rows:57% 43%; padding:0;
		text-align:left; line-height:1.16; border-radius:12px; background:var(--panel-bg); border:1px solid var(--line);
	}
	.node.related { border-color:var(--selected-border); }
	.node.chosen { outline:2px solid var(--accent-soft); outline-offset:2px; background:var(--soft); }
	.node.dim { opacity:.46; }
	.node.dim:is(:hover,:focus-within) { opacity:1; }
	.node-heading {
		display:flex; align-items:center; gap:4cqw; padding:0 4cqw; min-height:0; text-align:left;
		border:0; border-radius:0; line-height:inherit; background:transparent;
	}
	/* Stretch the main action over the card, leaving the unlock buttons above it. */
	.node-heading::after {content:""; position:absolute; inset:0}
	.node-heading:hover,.remaining:hover {transform:none}
	.node-heading:focus-visible {outline-offset:-3px}
	.portrait { flex:none; width:min(24cqw,46cqh); aspect-ratio:1 }
	.node-copy { display:grid; min-width:0; gap:3px }
	.node strong { font-size:clamp(14px,6.2cqw,16px); font-weight:800; overflow-wrap:anywhere; text-wrap:balance }
	.node small { font-size:clamp(12px,5cqw,13px); font-weight:550; font-variant-numeric:tabular-nums }
	.node-icons {
		display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); align-items:center; justify-items:center;
		padding-inline:3cqw; border-top:1px solid var(--line); background:color-mix(in srgb,var(--input-bg) 46%,transparent);
	}
	.node-icons :global(.dense-item-row) {
		position:relative; display:grid; width:min(100%,36cqh); aspect-ratio:1;
		min-width:0; min-height:0; place-items:center;
	}
	.node-icons :global(.dense-item-icon) {width:100%}
	.node .remaining {position:relative; padding:7px; border-radius:7px; background:var(--soft); color:var(--accent-soft); font-weight:800}
	.node-note { grid-column:1/-1; justify-self:start; padding-inline:2cqw; overflow-wrap:anywhere; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden }
	.overview .node-heading { grid-row:1/-1; justify-content:center }
	.overview .portrait { width:86cqh }
	.overview .node-copy { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) }
	.overview .node-icons { display:none }
	.dragging,.dragging .node { cursor:grabbing; }
</style>
