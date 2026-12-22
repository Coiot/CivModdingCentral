<script>
	import Toast from "./Toast.svelte";
	import { onMount } from "svelte";
	import { assetHref, galleryGroupLabel, galleryHref, relatedArtwork } from "../data/gameArtGallery.js";
	import { siteResourceForHref } from "../data/guidedPlannerData.js";
	import { galleryPngName, galleryToolLinks } from "../utils/galleryTools.js";
	import Icon from "./ReferenceIcon.svelte";

	let { selected, entries, results, favorite, onFavorite, onClose, onSelect } = $props();
	let dialog;
	let stage = $state();
	let startTouch;
	let feedback = $state("");
	let zoom = $state(0);
	let background = $state("transparent");
	let customColor = $state("#405782");
	let scene = $derived(selected.category === "Leader scenes");
	let small = $derived(Math.max(selected.width, selected.height) <= 128);
	let position = $derived(results.indexOf(selected));
	let tools = $derived(galleryToolLinks(selected));
	let related = $derived(relatedArtwork(selected, entries));
	let leaders = $derived(entries.filter((entry) => entry.category === "Leader scenes"));
	let fields = $derived([
		["Name", selected.name],
		["Artist", selected.artist],
		["Civilization", selected.civilization],
		["Variant", selected.variant],
		["Release", selected.origin],
		["Type", selected.gameType],
		["Atlas", selected.atlas],
		[selected.indexField || "Index", selected.index],
		[selected.source.startsWith("ICON_") ? "Text icon" : "Filename", selected.source],
		["Resolution", selected.width + " × " + selected.height],
	].filter(([, value]) => value != null && value !== ""));

	onMount(() => {
		dialog.showModal();
	});

	$effect(() => {
		// A new selection starts centered and fitted, including after a history traversal.
		if (selected.id) {
			zoom = 0;
			feedback = "";
			dialog.scrollTop = 0;
		}
	});

	$effect(() => {
		if (stage && zoom) {
			stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
			stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
		}
	});

	function step(direction) {
		if (position < 0 || results.length < 2) return;
		const index = (position + direction + results.length) % results.length;
		onSelect(results[index].id);
	}

	function handleKey(event) {
		if (event.target.matches("input, select") || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		event.preventDefault();
		step(event.key === "ArrowRight" ? 1 : -1);
	}

	function swipeStart(event) {
		startTouch = event.touches.length === 1 && !zoom ? event.touches[0] : null;
	}

	function swipeEnd(event) {
		if (!startTouch) return;
		const dx = event.changedTouches[0].clientX - startTouch.clientX;
		const dy = event.changedTouches[0].clientY - startTouch.clientY;
		if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
		startTouch = null;
	}

	async function imageBlob(url) {
		const response = await fetch(url);
		if (!response.ok) throw new Error();
		return response.blob();
	}

	async function copy(label, value) {
		const id = selected.id;
		let message, kind = "success";
		try {
			if (value == null) {
				await navigator.clipboard.write([new ClipboardItem({ "image/png": imageBlob(selected.url) })]);
			} else {
				await navigator.clipboard.writeText(String(value));
			}
			message = label + " copied";
		} catch {
			kind = "error";
			message = "Couldn’t copy. Check clipboard permissions.";
		}
		if (id !== selected.id) return;
		feedback = { text: message, kind };
	}

	function itemKind(entry) {
		if (entry.category === "Leader scenes") return "3D leader scene";
		if (entry.category === "Alpha masks") return entry.group === "Civilization emblems" ? "Civilization alpha" : "Unit flag";
		return galleryGroupLabel(entry.variant || entry.group || "");
	}

	function copyLink() {
		return copy("Link", new URL(assetHref(selected), window.location.href).href);
	}
</script>

{#snippet browseCivilization()}
	<a class="collection" href={galleryHref({ category: "All art", civilization: selected.civilization })}>
		Browse {selected.civilization} <span aria-hidden="true">→</span>
	</a>
{/snippet}

<dialog bind:this={dialog} class:scene aria-label={selected.name + (scene ? " leader scene" : " preview")}
	onkeydown={handleKey} oncancel={(event) => { event.preventDefault(); onClose(); }}
	onclose={() => { if (dialog?.isConnected) onClose(); }}>
	<header>
		{#if scene}
			<select class="scene-picker" aria-label="Choose a leader" value={selected.id} onchange={(event) => onSelect(event.currentTarget.value)}>
				{#each leaders as leader}
					<option value={leader.id}>{leader.name}, {leader.detail}</option>
				{/each}
			</select>
			<div class="scene-actions">
				<button type="button" aria-label="Copy link" title="Copy link" onclick={copyLink}>
					<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
						<path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>
					</svg>
				</button>
				<button type="button" aria-label="Favorite" title={favorite ? "Remove from favorites" : "Add to favorites"}
					aria-pressed={favorite} onclick={onFavorite}>{favorite ? "★" : "☆"}</button>
			</div>
		{:else}
			<h2>{selected.name}</h2>
		{/if}
		<div class="navigation">
			{#if position >= 0 && results.length > 1}
				<button type="button" aria-label="Previous item" title="Previous (←)" onclick={() => step(-1)}>‹</button>
				<span>{position + 1} / {results.length}</span>
				<button type="button" aria-label="Next item" title="Next (→)" onclick={() => step(1)}>›</button>
			{/if}
			<button type="button" aria-label="Close" title="Close (Esc)" onclick={onClose}>×</button>
		</div>
	</header>
	<div class="preview">
		{#if scene}
			{#key selected.id}
				<iframe title={'Interactive scene of ' + selected.name}
					src={'/gallery-assets/viewer/index.html?embed=1&leader=' + encodeURIComponent(selected.id)} allow="fullscreen"></iframe>
			{/key}
		{:else}
			<div class="image-panel">
				<div class="stage" role="group" aria-label="Image preview" class:checker={background === "transparent"} class:fit={!zoom} bind:this={stage}
					style:background-color={background} ontouchstart={swipeStart} ontouchend={swipeEnd}>
					<img src={selected.url} alt={selected.name} class:small
						style:width={zoom ? selected.width * zoom + "px" : undefined} />
				</div>
				<div class="image-options">
					<div role="group" aria-label="Zoom">
						{#each [0, 1, 2, 4] as scale}
							<button type="button" aria-pressed={zoom === scale} onclick={() => zoom = scale}>{scale ? scale + "×" : "Fit"}</button>
						{/each}
					</div>
					<div role="group" aria-label="Preview background">
						{#each ["transparent", "black", "white"] as color}
							<button type="button" class="swatch" class:checker={color === "transparent"} aria-pressed={background === color}
								title={color === "transparent" ? "Checkerboard" : color} aria-label={color === "transparent" ? "Checkerboard" : color + " background"}
								style:background-color={color} onclick={() => background = color}></button>
						{/each}
						<input type="color" aria-label="Custom background" title="Custom background" value={customColor}
							class:chosen={background === customColor} onclick={() => background = customColor}
							oninput={(event) => { customColor = event.currentTarget.value; background = customColor; }} />
					</div>
				</div>
			</div>
			<aside aria-label="Asset details">
				<div class="actions">
					<a class="primary" href={selected.url} download={galleryPngName(selected)}>Download PNG</a>
					<button type="button" onclick={() => copy("Image")}>Copy image</button>
					<button type="button" onclick={copyLink}>Copy link</button>
					<button type="button" aria-pressed={favorite} onclick={onFavorite}>
						<span aria-hidden="true">{favorite ? "★" : "☆"}</span> {favorite ? "Saved" : "Favorite"}
					</button>
				</div>
				<dl>
					{#each fields as [label, value]}
						<div>
							<dt>{label}</dt>
							<dd>
								<span>{value}</span>
								<button type="button" class="copy" aria-label={"Copy " + label.toLowerCase()} title={"Copy " + label.toLowerCase()}
									onclick={() => copy(label, value)}>
									<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
										<rect x="8" y="8" width="12" height="13" rx="2"/>
										<path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>
									</svg>
								</button>
							</dd>
						</div>
					{/each}
				</dl>
				{#if tools.length}
					<div class="tools">
						<h3>Open in</h3>
						{#each tools as tool}
							<a href={tool.href}><Icon name={siteResourceForHref(tool.href)?.icon ?? "link"} />{tool.label}</a>
						{/each}
					</div>
				{/if}
				{#if selected.civilization}
					{@render browseCivilization()}
				{/if}
			</aside>
		{/if}
	</div>
	{#if related.length}
		<section class="related" aria-label="Related artwork">
			<div class="related-heading">
				<h3>Related artwork</h3>
				{#if scene && selected.civilization}
					{@render browseCivilization()}
				{/if}
			</div>
			{#key selected.id}
				<div class="strip">
					{#each related as entry (entry.id)}
						<a href={assetHref(entry)}>
							<img src={entry.thumbnail} alt="" loading="lazy" />
							<strong>{entry.name}</strong>
							<small>{itemKind(entry)}</small>
						</a>
					{/each}
				</div>
			{/key}
		</section>
	{/if}
	<Toast notice={feedback} />
</dialog>

<style>
	:global(html:has(.gallery dialog[open])) { overflow: hidden; }
	dialog {
		width: min(80rem, 96vw); max-width: 96vw; max-height: 94dvh; margin: auto; color: var(--ink);
		background: #211c21; border: 1px solid var(--surface-ui-border); border-radius: .85rem;
		overscroll-behavior: contain;
	}
	dialog::backdrop { background: #09070aea; }
	header, .navigation, .actions, .image-options, .image-options div, dd, .tools {
		display: flex; align-items: center; gap: .5rem;
	}
	header {
		position: sticky; top: 0; z-index: 1; justify-content: space-between; padding: .7rem 1rem;
		background: #211c21; border-bottom: 1px solid var(--surface-ui-border);
	}
	h2, .scene-picker { font: 700 clamp(1rem, 2vw, 1.3rem)/1.3 var(--font-heading); min-width: 0; overflow-wrap: anywhere; }
	h3 { font-size: .92rem; }
	.navigation { font-size: .85rem; flex: none; color: var(--muted-ink); font-variant-numeric: tabular-nums; }
	button, a, select {
		padding: .45rem .7rem; border-radius: .5rem; background-color: var(--input-bg); border: 1px solid var(--surface-ui-border);
		color: var(--ink); text-decoration: none; font-size: .9rem;
	}
	select { color-scheme: dark; padding-right: 2rem; }
	.navigation button { width: 2.5rem; height: 2.5rem; padding: 0; font-size: 1.5rem; line-height: 1; }
	.navigation button:last-child { margin-left: .5rem; }
	a:hover, button[aria-pressed="true"] { border-color: var(--control-accent); color: var(--control-accent); }
	.primary {
		background: var(--surface-ui-selected);
		border-color: var(--surface-ui-highlight);
		color: var(--surface-ui-highlight-strong);
		font-weight: 600;
		--button-hover-border: var(--surface-ui-highlight);
	}
	.primary:hover { background: var(--button-hover-bg); color: var(--surface-ui-highlight-strong); }
	.preview { display: grid; grid-template-columns: minmax(0, 1fr) minmax(19rem, 28%); }
	.image-panel { display: grid; grid-template-rows: 1fr auto; min-height: min(58dvh, 40rem); background: #171417; }
	.stage {
		display: flex; overflow: auto; min-width: 0; min-height: 0; height: 0; align-self: stretch;
		min-block-size: 100%; overscroll-behavior: contain;
	}
	.stage img { max-inline-size: none; flex: none; margin: auto; align-self: flex-start; }
	.stage.fit { touch-action: pan-y pinch-zoom; }
	.fit img { max-width: 100%; max-height: 100%; object-fit: contain; }
	.fit img.small { width: min(100%, 16rem); }
	img.small { image-rendering: pixelated; }
	.checker { background: repeating-conic-gradient(#272528 0% 25%, #2e2b2f 0% 50%) 0 0 / 16px 16px; }
	.image-options { flex-wrap: wrap; justify-content: space-between; padding: .7rem 1rem; }
	.image-options div { gap: .35rem; }
	.swatch, input[type="color"] {
		width: 2rem; height: 2rem; padding: 0; border-radius: .45rem; border: 1px solid #7c707a;
	}
	.swatch[aria-pressed="true"], .chosen { outline: 2px solid var(--control-accent); outline-offset: 1px; }
	aside { padding: 1rem; display: flex; flex-direction: column; align-items: flex-start; gap: .9rem; min-width: 0; }
	.actions, .tools { flex-wrap: wrap; }
	.actions { display: grid; grid-template-columns: auto auto; width: 100%; text-align: center; }
	.actions > * { white-space: nowrap; padding-inline: .45rem; }
	.tools h3 { flex-basis: 100%; }
	.tools a { display: inline-flex; align-items: center; gap: .5rem; }
	.collection, .tools a :global(svg) { color: var(--control-accent); }
	.collection { background: none; padding: 0; border: 0; font-weight: 700; }
	.collection:hover { text-decoration: underline; }
	dl { width: 100%; font-size: .84rem; }
	dl > div { display: grid; grid-template-columns: 32% minmax(0,1fr); align-items: center; gap: .5rem; border-top: 1px solid var(--surface-ui-border); padding: .2rem 0; }
	dt, small { color: var(--muted-ink); }
	dt, dd { overflow-wrap: anywhere; }
	dd { justify-content: space-between; }
	.copy { padding: .45rem; background: transparent; border: none; color: var(--muted-ink); flex: none; }
	.scene .preview { display: block; }
	.scene-picker { text-overflow: ellipsis; }
	.scene-actions { display: flex; gap: .35rem; margin-right: auto; }
	.scene-actions button { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; font-size: 1.3rem; }
	.related-heading { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; }
	iframe { display: block; width: 100%; height: min(calc(54vw + 6rem), calc(91dvh - 8rem)); min-height: 20rem; border: 0; }
	.related { border-top: 1px solid var(--surface-ui-border); padding: .9rem 1rem; }
	.strip { display: flex; gap: .6rem; overflow-x: auto; margin: .4rem -.25rem -.25rem; padding: .25rem; }
	.strip a { flex: 0 0 9rem; padding: .5rem; overflow-wrap: anywhere; }
	.strip img { width: 100%; height: 4.25rem; object-fit: contain; margin-bottom: .4rem; }
	.strip small { display: block; }
	@media (max-width: 54rem) {
		.preview { grid-template-columns: minmax(0,1fr); }
		.image-panel { min-height: 0; grid-template-rows: clamp(13rem, 42dvh, 30rem) auto; }
		.image-options { padding: .6rem; gap: .65rem; }
		.actions { display: flex; }
		.navigation { gap: .25rem; }
		.navigation span { display: none; }
		.navigation button:last-child { margin-left: .15rem; }
		header { padding: .6rem; }
		aside { padding: .8rem; }
		.image-options button { padding-inline: .55rem; }
	}
	@media (max-width: 30rem) {
		.image-options { justify-content: center; }
		.image-options div { gap: .25rem; }
		.image-options button { padding-inline: .4rem; }
		.actions { display: grid; }
		.scene header, .scene-actions { gap: .25rem; }
		.navigation button, .scene-actions button { width: 2.2rem; }
		.related { padding-inline: .65rem; }
		.related-heading .collection { text-align: right; }
		.scene-picker { font-size: .9rem; }
	}
</style>
