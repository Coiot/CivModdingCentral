<script>
	import WorkshopScreenshot from "./WorkshopScreenshot.svelte";

	const screens = [
		{ id: "new", label: "New Upload", alt: "An Ancient Harbors mod package, preview image and private listing ready for review." },
		{ id: "update", label: "Update Existing", alt: "Updating a public Workshop mod while keeping its existing preview image." },
		{ id: "items", label: "My Workshop Items", alt: "Six sample Workshop listings with search, visibility filters and item IDs." },
		{ id: "builder", label: ".modinfo Builder", alt: "Reviewing the files and manifest for Ancient Harbors." },
		{ id: "packager", label: ".civ5mod Packager", alt: "A package ready to build after checking its manifest, files and hashes." },
		{ id: "doctor", label: "Mod Doctor", alt: "Five findings from a sample scan, with a database error traced to a misspelled table in the mod’s SQL." },
	];

	let index = $state(0);
	let screen = $derived(screens[index]);
	let dialog;
	let open = $state(false);
	let nearby = $state(false);

	// Keep each tab's image mounted once the preview is close to view.
	function warmScreens(node) {
		const observer = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) {
				nearby = true;
				observer.disconnect();
			}
		}, { rootMargin: "800px" });
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	function enlarge() {
		open = true;
		dialog.showModal();
	}

	let zoomed = $state(false);

	function select(next) {
		index = (next + screens.length) % screens.length;
		zoomed = false;
	}

	function navigate(event) {
		const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: screens.length - 1 };
		if (!Object.hasOwn(keys, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		select(keys[event.key]);
		event.currentTarget.querySelectorAll('[role="tab"]')[index].focus();
	}

	function navigateDialog(event) {
		if (zoomed || event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === "ArrowLeft") select(index - 1);
		if (event.key === "ArrowRight") select(index + 1);
	}
</script>

<section use:warmScreens data-section="screenshots" tabindex="-1">
	<div class="browser">
		<h2 class="section-title">App Preview</h2>
		<p>Development build v1.1.8 · Sample data</p>
		<div class="tabs" role="tablist" tabindex="-1" aria-label="Workshop Uploader screens" aria-orientation="vertical" onkeydown={navigate}>
			{#each screens as item, i (item.id)}
				<button type="button" role="tab" id="screen-{item.id}" aria-controls="workshop-screen"
					tabindex={i === index ? 0 : -1} aria-selected={i === index} onclick={() => select(i)}>
					{item.label}
				</button>
			{/each}
		</div>
	</div>
	<div role="tabpanel" id="workshop-screen" aria-labelledby="screen-{screen.id}">
		{#each screens as item, i (item.id)}
			{#if nearby || i === index}
				<WorkshopScreenshot screen={item} active={i === index} onclick={enlarge} />
			{/if}
		{/each}
	</div>

	<dialog class="workshop-preview" bind:this={dialog} aria-label="Workshop Uploader screenshots" closedby="any" onkeydown={navigateDialog} onclose={() => { open = false; zoomed = false; }}>
		<header>
			<strong aria-live="polite">{screen.label}</strong>
			<button type="button" class="zoom" aria-label={zoomed ? "Fit to window" : "Zoom screenshot"} onclick={() => zoomed = !zoomed}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6M7 10h6" />
					{#if !zoomed}<path d="M10 7v6" />{/if}
				</svg>
			</button>
			<button type="button" aria-label="Previous screenshot" onclick={() => select(index - 1)}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
			</button>
			<span>{index + 1} / {screens.length}</span>
			<button type="button" aria-label="Next screenshot" onclick={() => select(index + 1)}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
			</button>
			<button type="button" aria-label="Close screenshot" onclick={() => dialog.close()}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19" /></svg>
			</button>
		</header>
		<div class="viewport">
			{#if open}
				{#key screen.id}
					<WorkshopScreenshot {screen} full {zoomed} onclick={() => zoomed = !zoomed} />
				{/key}
			{/if}
		</div>
	</dialog>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(15rem, 1fr) minmax(0, 2.1fr);
		gap: 1.25rem;
		border: 1px solid var(--line);
		background: linear-gradient(115deg, #241e1b, #191817);
		border-radius: 1rem;
		padding: 1.2rem;
	}
	h2, p { margin: 0; }
	p { margin-top: .4rem; color: var(--muted-ink); font-size: .9rem; }
	.tabs { display: grid; gap: .4rem; margin-top: 1.25rem; }
	button {
		color: var(--ink);
		border: 1px solid var(--line);
		background: #191817;
		font-weight: 750;
		border-radius: .55rem;
		cursor: pointer;
	}
	.tabs button { padding: .8rem 1rem; text-align: left; }
	.tabs [aria-selected="true"] {
		background: #ffba6e17;
		color: var(--control-accent);
		border-color: var(--control-accent);
	}
	[role="tabpanel"] { align-self: center; }
	svg {
		width: 1.2rem;
		height: 1.2rem;
		fill: none;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2;
	}

	:global(html:has(dialog.workshop-preview[open])) { overflow: hidden; }
	dialog {
		background: #1d1c1b;
		border: 1px solid var(--line);
		color: var(--ink);
		border-radius: 1rem;
		padding: 0;
		margin: auto;
		width: min(96vw, max(30rem, (96dvh - 4rem) / .76), 1800px);
		max-width: 96vw;
		max-height: 96dvh;
	}
	dialog::backdrop { background: #080706df; }
	header { display: flex; gap: .6rem; align-items: center; padding: .5rem .75rem; }
	header strong { margin-right: auto; }
	header span { white-space: nowrap; font-size: .9rem; color: var(--muted-ink); }
	header button { display: grid; place-items: center; width: 2.6rem; height: 2.6rem; padding: 0; }
	.viewport { overflow: auto; max-height: calc(96dvh - 4rem); overscroll-behavior: contain; }
	@media (max-width: 760px) {
		section { grid-template-columns: minmax(0, 1fr); padding: .9rem; gap: .8rem; }
		h2 { font-size: 1.3rem; }
		.tabs { display: flex; flex-wrap: wrap; margin-top: .8rem; }
		.tabs button { font-size: .88rem; padding: .6rem; flex: 1 0 auto; text-align: center; min-height: 2.7rem; }
	}
	@media (max-width: 520px) {
		header { display: grid; grid-template-columns: 1fr auto auto auto; gap: .4rem; }
		header strong { grid-column: 1 / 4; }
		header button:last-child { grid-area: 1 / 4; }
		header .zoom { margin-right: auto; }
		.viewport { max-height: calc(96dvh - 7rem); }
	}
</style>
