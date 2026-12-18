<script>
	import { numericInput, numericValue } from "../utils/numericInput.js";
	import { centerAt, fitEmblem, guideBox, percent, rounded, position, scaleAroundCenter, clamp, fitDiameter, guard } from "../utils/civIconLayout.js";
	import { contrastRatio, minimumContrast } from "../utils/civIconPalettes.js";

	let { edit, bounds, onChange, snap = $bindable(false), detailLoss } = $props();
	const scale = $derived(percent(edit.iconScale));
	const fit = $derived(fitEmblem(bounds));
	const center = $derived(centerAt(bounds,edit.iconScale));
	const box = $derived(guideBox(bounds,edit));
	const checks = $derived.by(() => {
		const items = [];
		if (bounds.opaque) items.push("Opaque PNG. The whole rectangle will be tinted. Use a transparent background to isolate your symbol.");
		if (bounds.isolated) items.push("An isolated pixel touches the symbol bounds. Check the source for stray marks before fitting.");
		if (edit.iconScale > (bounds.stock ? fit.iconScale : 1) + .01) items.push("The symbol is enlarged. A higher resolution source can keep edges sharp.");
		if (box.clipped) items.push("Part of the symbol extends beyond the painted disk. Reduce its scale or recenter it.");
		else if (box.outsideGuide) items.push("The alpha extends beyond the safety guide. Fit and center leaves at least " + guard + " px at the rim.");
		else if (Math.max(box.w,box.h) < fitDiameter*.55) items.push("The symbol uses little of the disk. Try Fit and center.");
		if (detailLoss) items.push("Fine details may merge or disappear at 32 px. Check the smallest preview.");
		if (contrastRatio(edit.primaryColor,edit.iconColor) < minimumContrast) items.push("Low contrast. Use the contrast controls above to separate the colors.");
		return items;
	});

	function resize(value, continuous=false) {
		if (Number.isFinite(value)) onChange(scaleAroundCenter(bounds,edit,clamp(Math.round(value),1,200)/100),continuous);
	}
	function offset(key, input) {
		const next = {...edit,[key]:numericValue(input)};
		if (Number.isFinite(numericValue(input))) onChange(position(bounds,edit.iconScale,next.iconOffsetX,next.iconOffsetY));
		input.value = rounded(edit[key]);
	}
	function align(axis, sign) {
		const x = axis === "x" ? center.iconOffsetX + sign*Math.max(0,(fitDiameter-box.w)/2) : edit.iconOffsetX;
		const y = axis === "y" ? center.iconOffsetY + sign*Math.max(0,(fitDiameter-box.h)/2) : edit.iconOffsetY;
		onChange(position(bounds,edit.iconScale,x,y));
	}
</script>

<section class="position">
	<div class="line">
		<h2>Position &amp; size</h2>
		<label class="snap"><input type="checkbox" bind:checked={snap} />Snap to center</label>
	</div>
	<div class="scale">
		<label for="icon-scale">Scale</label>
		<input aria-label="Scale slider" type="range" min="1" max="200" step="1" value={scale} oninput={e=>resize(e.currentTarget.valueAsNumber,true)} />
		<div class="percent">
			<input id="icon-scale" type="text" data-number inputmode="numeric" use:numericInput min="1" max="200" step="1" value={scale}
				onchange={e=>{ resize(numericValue(e.currentTarget)); e.currentTarget.value=scale; }}
				onkeydown={e=>{if(e.key==="Enter") e.currentTarget.blur();}} />
			<span>%</span>
		</div>
	</div>
	<div class="axes">
		{#each ["X","Y"] as axis,i}
			{@const key = "iconOffset"+axis}
			<label>Offset {axis}
				<input type="text" data-number inputmode="decimal" use:numericInput step="0.01" value={rounded(edit[key])}
					onchange={e=>offset(key,e.currentTarget)} onkeydown={e=>{if(e.key==="Enter") e.currentTarget.blur();}} />
			</label>
			<div class="align" role="group" aria-label={i ? "Vertical alignment" : "Horizontal alignment"}>
				{#each i ? ["Top","Middle","Bottom"] : ["Left","Center","Right"] as label,j}
					<button type="button" title={"Align "+label.toLowerCase()} aria-label={"Align "+label.toLowerCase()}
						onclick={()=>align(i?"y":"x",j-1)}>
						<svg viewBox="0 0 20 20" class:vertical={i} aria-hidden="true">
							<path d={"M"+(2+j*8)+" 2v16"}/>
							<rect x={4+j*1.5} y="5" width="9" height="4" rx=".5"/>
							<rect x={4+j*3} y="11" width="6" height="4" rx=".5"/>
						</svg>
					</button>
				{/each}
			</div>
		{/each}
	</div>
	<div class="line tools">
		<button type="button" onclick={()=>onChange(fit)}>Fit and center</button>
		<button type="button" onclick={()=>onChange(center)}>Center</button>
		<button type="button" onclick={()=>onChange(fit)} title="Restore the original fit and position">Reset transform</button>
	</div>
</section>
<section class="checks" aria-label="Icon checks">
	<div class="line">
		<h2>Icon checks</h2>
		<span class:warn={checks.length} role="status">{checks.length ? checks.length+" to review" : "✓ Looks good"}</span>
	</div>
	<div class="stats">Symbol {bounds.width} × {bounds.height} px · {bounds.opaque ? "Opaque" : "Transparency detected"}</div>
	{#if checks.length}
		<ul>{#each checks as check}<li>{check}</li>{/each}</ul>
	{/if}
</section>

<style>
	.position,.checks { display:grid; grid-template-columns:minmax(0,1fr); gap:.65rem; padding-top:.85rem; border-top:1px solid var(--panel-border); font-size:.82rem; }
	.line,.scale,.align,label,.percent { display:flex; align-items:center; gap:.45rem; }
	.line { justify-content:space-between; flex-wrap:wrap; }
	label { white-space:nowrap; font-weight:650; }
	.snap { color:var(--muted-ink); font-size:.78rem; cursor:pointer; }
	.scale { gap:.6rem; }
	.scale input[type=range] { min-width:0; flex:1; }
	.scale input[data-number] { width:4.45rem; font-variant-numeric:tabular-nums; }
	.axes { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:.5rem .8rem; }
	.axes input { width:100%; }
	.position input[data-number] { padding:.4rem .51rem; font:inherit; background:var(--input-bg); font-weight:600; }
	.position button { font-weight:700; }
	.align { gap:.24rem; }
	.align button { padding:.4rem .54rem; }
	svg { width:1.08rem; display:block; fill:currentColor; }
	svg path { stroke:currentColor; stroke-width:1.6; }
	.vertical { transform:rotate(90deg); }
	.tools { justify-content:flex-start; }
	.tools button { padding:.43rem .58rem; font-size:.78rem; }
	.tools button:first-child { color:var(--accent); }
	.checks { gap:.4rem; }
	.checks span { color:#98e7be; font-weight:750; }
	.checks .warn,li::marker { color:#ffc88b; }
	.stats,ul { color:var(--muted-ink); font-size:.79rem; }
	ul { margin:0; padding-inline-start:1rem; display:grid; gap:.25rem; }
</style>
