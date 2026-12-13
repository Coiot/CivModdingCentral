<script>
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import { alphaTile, INNER_DIAMETER, OUTPUT_SIZE } from "../civIconRenderer.js";
	import { canvasOf } from "../civIconRendering.js";
	import { fitDiameter, clamp, position, scaleAroundCenter, percent, guideBox, losesDetails } from "../utils/civIconLayout.js";

	let {
		source, edit, hover, renderer, ready, mobileCanvas, onChange, onReference, reference, onPreview,
		snap, interactive, mode = $bindable("Painted"), compare = $bindable(false),
		samples, background = $bindable(), custom = $bindable(), detailLoss = $bindable(false),
	} = $props();

	const modes = [
		["Painted", "The finished icon for the default player colors."],
		["Alpha mask", "The transparent PNG Civ V uses to tint your symbol."],
	];
	let guides = $state(false), zoom = $state(0), holding = $state(false), dragging = $state(false);
	let viewport = $state(), currentCanvas = $state(), compareCanvas = $state();
	let renderError = $state(""), rendering = $state(false);
	let drag, lastAlphaKey, lastSource;
	const split = $derived(compare && reference && !holding);
	const current = $derived(holding && reference ? reference : hover ? {...edit,...hover} : edit);
	const box = $derived(guideBox(source.bounds, current));

	$effect(() => {
		zoom; split;
		if (!viewport) return;
		for (const pane of viewport.children) {
			pane.scrollLeft = (pane.scrollWidth - pane.clientWidth) / 2;
			pane.scrollTop = (pane.scrollHeight - pane.clientHeight) / 2;
		}
	});

	function display(target, image) {
		const ctx = target.getContext("2d");
		ctx.clearRect(0,0,target.width,target.height);
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(image,0,0,target.width,target.height);
	}
	function render(canvas, state, fast, showSizes) {
		const alpha = alphaTile(source.canvas,state);
		let tile;
		if (mode === "Alpha mask") tile = alpha;
		else if (fast) tile = renderer.thumbnail(canvasOf(384),source.canvas,state);
		else tile = renderer.paint(source.canvas,state,512);
		display(canvas,tile);
		if (!showSizes) return;
		if (mobileCanvas) display(mobileCanvas,tile);
		const actual = mode === "Painted" && !fast ? renderer.paint(source.canvas,state) : tile;
		for (const sample of samples.querySelectorAll("canvas")) {
			display(sample, actual);
		}
		const key = [state.iconOffsetX,state.iconOffsetY,state.iconScale].join("/");
		if (!fast && !holding && (key !== lastAlphaKey || source !== lastSource)) {
			lastAlphaKey = key;
			lastSource = source;
			const small = canvasOf(32);
			display(small,alpha);
			detailLoss = losesDetails(alpha.getContext("2d").getImageData(0,0,256,256),small.getContext("2d").getImageData(0,0,32,32));
		}
	}

	$effect(() => {
		source; current; mobileCanvas; compareCanvas; reference; mode; samples; split;
		if (!currentCanvas || !samples) return;
		const fast = interactive || dragging || !!hover || !ready;
		rendering = true;
		const request = requestAnimationFrame(() => {
			try {
				render(currentCanvas,current,fast,true);
				if (split && compareCanvas) render(compareCanvas,reference,!ready,false);
				renderError = "";
			} catch (e) {
				renderError = e.message || "Preview unavailable.";
			} finally { rendering = false; }
		});
		return () => cancelAnimationFrame(request);
	});

	function move(x,y,doSnap = false) {
		onChange(position(source.bounds,edit.iconScale,x,y,doSnap),true);
	}
	function start(event) {
		if (event.button !== 0 || holding || dragging) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		drag = { id:event.pointerId, x:event.clientX, y:event.clientY, start:edit };
		dragging = true;
	}
	function pan(event) {
		if (!dragging || drag.id !== event.pointerId) return;
		const ratio = OUTPUT_SIZE / event.currentTarget.getBoundingClientRect().width;
		move(drag.start.iconOffsetX+(event.clientX-drag.x)*ratio,drag.start.iconOffsetY+(event.clientY-drag.y)*ratio,snap);
	}
	function nudge(event) {
		const step = event.shiftKey ? 10 : 1;
		const delta = {ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowDown:[0,step], ArrowUp:[0,-step]}[event.key];
		if (!delta) return;
		event.preventDefault();
		move(edit.iconOffsetX+delta[0],edit.iconOffsetY+delta[1]);
	}
	function wheel(node) {
		function scale(event) {
			if (event.ctrlKey || event.metaKey || !event.deltaY || holding) return;
			if (node !== document.activeElement && !event.shiftKey) return;
			event.preventDefault();
			const change = event.deltaY > 0 ? -1 : 1;
			const factor = clamp(percent(edit.iconScale)+change,1,200)/100;
			onChange(scaleAroundCenter(source.bounds,edit,factor),true);
		}
		node.addEventListener("wheel",scale,{passive:false});
		return {destroy:()=>node.removeEventListener("wheel",scale)};
	}
	function hold(event) {
		event.currentTarget.setPointerCapture(event.pointerId);
		holding = true;
	}
</script>

<div class="preview">
	<div class="line">
		<div class="modes" role="group" aria-label="Icon preview">
			{#each modes as [label, hint]}
				<button type="button" title={hint} aria-pressed={mode===label} onclick={()=>mode=label}>{label}</button>
			{/each}
		</div>
		<button type="button" class="in-game" onclick={onPreview}>Preview in UI Screen Helper <ArrowUpRight /></button>
	</div>
	<div class="surface">
		<div class="viewport" class:split bind:this={viewport}>
			<div class="pane">
				{#if split || holding || hover}<span class="tag">{holding ? "Reference" : hover ? "Palette preview" : "Current"}</span>{/if}
				<div class="tile" style:--size={zoom ? zoom*256+"px" : "min(100cqw, 100cqh)"}>
					<canvas class="civ-icon-preview" bind:this={currentCanvas} width="512" height="512" use:wheel
						tabindex="0" aria-label="Civ icon preview canvas" aria-describedby="icon-navigation"
						onpointerdown={start} onpointermove={pan} onlostpointercapture={()=>dragging=false}
						onkeydown={nudge} class:dragging></canvas>
					{#if guides || dragging}
						<svg viewBox="0 0 256 256" aria-hidden="true">
							<path d="M128 0V256 M0 128H256"/>
							<circle cx="128" cy="128" r={INNER_DIAMETER/2}/>
							<circle cx="128" cy="128" r={fitDiameter/2} />
							<rect x={128+box.x-box.w/2} y={128+box.y-box.h/2} width={box.w} height={box.h} class:outside={box.outsideGuide}/>
						</svg>
					{/if}
				</div>
			</div>
			{#if split}
				<div class="pane">
					<span class="tag">Reference</span>
					<div class="tile" style:--size={zoom ? zoom*256+"px" : "min(100cqw, 100cqh)"}>
						<canvas width="512" height="512" bind:this={compareCanvas} aria-label="Reference compare preview"></canvas>
					</div>
				</div>
			{/if}
		</div>
		{#if (rendering || !ready) && !renderError}<span class="progress">Rendering…</span>{/if}
	</div>
	{#if renderError}<p role="alert">{renderError}</p>{/if}
	<div class="line">
		<div class="row">
			<select aria-label="Preview background" bind:value={background}>
				{#each ["Checkerboard","Dark","Light","Custom"] as option}<option>{option}</option>{/each}
			</select>
			{#if background==="Custom"}<input type="color" aria-label="Custom background" bind:value={custom}/>{/if}
			<select aria-label="Preview zoom" bind:value={zoom}>
				<option value={0}>Fit</option><option value={1}>1:1</option><option value={1.5}>150%</option><option value={2}>200%</option><option value={3}>300%</option>
			</select>
			<button type="button" aria-pressed={guides} onclick={()=>guides=!guides}>Guides</button>
		</div>
		<div class="row">
			<button type="button" onclick={()=>onReference(edit)}>Set reference</button>
			<button type="button" aria-pressed={compare} onclick={()=>compare=!compare}>A/B Compare</button>
			<button type="button" class="hold" aria-pressed={holding} onpointerdown={hold} onlostpointercapture={()=>holding=false}
				onkeydown={e=>{ if ([" ","Enter"].includes(e.key)) { e.preventDefault(); holding=true; } }}
				onkeyup={()=>holding=false} onblur={()=>holding=false}>Hold to compare</button>
		</div>
	</div>
	{#if guides}
		<p>Alpha {Math.round(box.w)} × {Math.round(box.h)} px · Rim clearance {Math.round(box.gap)} px · Margins L {box.margins[0]} · T {box.margins[1]} · R {box.margins[2]} · B {box.margins[3]} px</p>
	{/if}
	<p id="icon-navigation">Drag to move. Click the preview to scale with the wheel. Arrow keys move 1 px, Shift + arrow moves 10 px.</p>
</div>

<style>
	.preview { min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:.55rem; }
	.line,.row,.modes { display:flex; align-items:center; gap:.36rem; flex-wrap:wrap; }
	.line { justify-content:space-between; gap:.48rem; }
	.modes { background:var(--control-bg); border-radius:.55rem; padding:.15rem; gap:0; }
	.preview button,.preview select { font-size:.78rem; padding:.42rem .56rem; font-weight:700; }
	.preview select { padding-right:1.55rem; }
	.preview .modes button { background:transparent; border-color:transparent; font-weight:600; }
	.preview button[aria-pressed=true] { border-color:var(--accent); color:var(--accent); }
	.preview .modes button[aria-pressed=true] {
		background:var(--surface-ui-selected); color:var(--surface-ui-highlight-strong);
		border-color:var(--accent); --button-hover-border:var(--accent);
	}
	.preview .in-game { color:var(--accent); border:0; background:none; }
	input[type=color] { width:2rem; height:2rem; padding:.1rem; }
	.surface { background:var(--preview-bg); border-radius:.7rem; border:1px solid var(--panel-border); position:relative; overflow:hidden; }
	.viewport { display:grid; height:clamp(315px,45dvh,510px); grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(0,1fr); }
	.split { grid-template-columns:repeat(2,minmax(0,1fr)); }
	.pane { container-type:size; overflow:auto; display:flex; position:relative; }
	.split .pane + .pane { border-left:1px solid var(--panel-border); }
	.tile { width:var(--size); aspect-ratio:1; margin:auto; flex:none; position:relative; }
	.tile canvas,svg { width:100%; height:100%; display:block; }
	.civ-icon-preview { touch-action:none; cursor:grab; }
	.civ-icon-preview:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
	.dragging { cursor:grabbing; }
	svg { position:absolute; inset:0; pointer-events:none; stroke:#fff9; stroke-width:.55; fill:none; stroke-dasharray:2 2; filter:drop-shadow(0 0 1px #000); }
	svg rect { stroke:#93eac1; stroke-dasharray:none; }
	svg rect.outside { stroke:#ffae57; }
	.tag,.progress { position:absolute; z-index:1; top:.45rem; left:.45rem; background:#151319ba; color:white; font-size:.75rem; font-weight:700; border-radius:.35rem; padding:.24rem .45rem; pointer-events:none; }
	.progress { right:.45rem; left:auto; opacity:0; animation:show .1s .22s forwards; }
	@keyframes show { to { opacity:1; } }
	.hold { touch-action:none; user-select:none; }
	p { margin:0; font-size:.77rem; color:var(--muted-ink); font-weight:500; }
	p[role=alert] { color:#ffc58e; }
	@media (max-width:760px) {
		.viewport { height:clamp(228px,36dvh,340px); }
		.preview button,.preview select { font-size:.73rem; padding:.45rem .4rem; }
		.preview select { padding-right:1.35rem; }
		.line { gap:.3rem; }
		.preview .in-game { padding:.2rem 0; }
		#icon-navigation { display:none; }
	}
</style>
