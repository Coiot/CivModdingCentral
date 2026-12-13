<script>
	import ArrowUpRight from "./ArrowUpRight.svelte";
	import { iconArchive, iconFilenames } from "../utils/civIconOutput.js";
	import { openDdsConverter, openIconPreview } from "../utils/ddsHandoff.js";
	import { download } from "../utils/ddsConversion.js";

	let {
		name = $bindable(""), busy = $bindable(false), renderFiles, onNew,
		primary, symbol, composite = false, version,
	} = $props();

	let result = $state.raw(null);
	let pending = $state("");
	const files = $derived(iconFilenames(name));
	const current = $derived(result && result.version === version && result.base === files.base ? result : null);

	function save(blob, filename) {
		const url = URL.createObjectURL(blob);
		download(url, filename);
		setTimeout(() => URL.revokeObjectURL(url), 30000);
	}

	async function run(action) {
		if (busy) return;
		const names = files;
		const entry = { base: names.base, version };
		busy = true;
		result = null;
		pending = action === "preview" ? "Opening preview…" : action === "dds" ? "Opening DDS Converter…" : "Rendering PNG…";
		try {
			if (action === "dds") {
				await openDdsConverter(renderFiles, names.base, true);
				result = { ...entry, message: "Opened the icon and alpha in DDS Converter." };
			} else if (action === "preview") {
				await openIconPreview(renderFiles, names.base, primary, symbol, composite);
				result = { ...entry, message: "Opened a preview in UI Screen Helper." };
			} else {
				const tiles = await renderFiles();
				const blob = action === "zip" ? await iconArchive(tiles, names) : tiles[action];
				const filename = names[action];
				save(blob, filename);
				result = { ...entry, blob, filename, message: "Download started · " + filename };
			}
		} catch (error) {
			result = { ...entry, error: true, message: error?.message || "Unable to export the icon. Try again." };
		} finally {
			busy = false;
			pending = "";
		}
	}

	export function previewInGame() {
		return run("preview");
	}
</script>

<section class="icon-export" aria-label="Export civilization icon">
	<div class="bar">
		<div class="names">
			<label>
				<span>Export name</span>
				<input type="text" maxlength="100" spellcheck="false" bind:value={name} disabled={busy}
					placeholder="Civilization" onblur={() => name = files.base} />
			</label>
			<div class="filenames" title={files.icon + " · " + files.alpha}>{files.icon} · {files.alpha}</div>
		</div>
		<div class="actions">
			<button type="button" class="primary" aria-label="Download PNG" title={files.icon} disabled={busy} onclick={() => run("icon")}>Download PNG</button>
			<button type="button" aria-label="Download alpha PNG" title={files.alpha} disabled={busy} onclick={() => run("alpha")}>Alpha<span>&nbsp;PNG</span></button>
			<button type="button" aria-label="Download both PNGs as ZIP" title={"Both PNGs · " + files.zip} disabled={busy} onclick={() => run("zip")}><span>Both ·&nbsp;</span>ZIP</button>
			<button type="button" class="dds" aria-label="Send icon + alpha to DDS Converter" title="Open both tiles in DDS Converter in a new tab" disabled={busy}
				onclick={() => run("dds")}><span>Send both to&nbsp;</span>DDS<span>&nbsp;Converter</span> <ArrowUpRight /></button>
		</div>
	</div>
	{#if pending || current}
		<div class="feedback" class:problem={current?.error}>
			<span role="status" title={pending || current.message}>{pending || current.message}</span>
			{#if current?.blob}
				<button type="button" onclick={() => save(current.blob, current.filename)}>Download again</button>
				<button type="button" onclick={() => onNew()}>Create another</button>
			{/if}
			{#if current}<button class="dismiss" type="button" aria-label="Dismiss export message" onclick={() => result = null}>×</button>{/if}
		</div>
	{/if}
</section>

<style>
	.icon-export {
		position: sticky;
		bottom: max(.4rem, env(safe-area-inset-bottom));
		z-index: 5;
		min-width: 0;
		border: 1px solid var(--surface-ui-border);
		border-radius: .85rem;
		padding: .65rem .9rem;
		background: var(--surface-ui-panel);
		box-shadow: 0 4px 12px #0007;
		color: var(--ink);
		font-size: .86rem;
	}
	.bar, label, .actions, .feedback { display: flex; align-items: center; gap: .55rem; }
	.bar { justify-content: space-between; gap: 1rem; }
	.names { min-width: 0; flex: 1; display: grid; gap: .22rem; grid-template-columns: minmax(0,1fr); }
	label { font-weight: 750; }
	button, input {
		font: inherit;
		color: var(--ink);
		background: var(--control-bg);
		border: 1px solid var(--surface-ui-border);
		border-radius: .5rem;
		line-height: 1.35;
	}
	input {
		min-width: 0;
		max-width: 18rem;
		flex: 1;
		padding: .35rem .55rem;
		font-weight: 500;
		background: var(--input-bg);
	}
	.filenames { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: .77rem; color: var(--muted-ink); }
	button { padding: .6rem .8rem; font-weight: 750; white-space: nowrap; cursor: pointer; }
	button:disabled { opacity: .55; cursor: default; }
	.primary {
		background: var(--surface-ui-selected);
		border-color: var(--surface-ui-highlight);
		color: var(--surface-ui-highlight-strong);
		font-weight: 600;
		--button-hover-border: var(--surface-ui-highlight);
	}
	.dds { color: var(--surface-ui-highlight); }
	.feedback { flex-wrap: wrap; border-top: 1px solid var(--surface-ui-border); margin-top: .5rem; padding-top: .42rem; font-size: .8rem; }
	.feedback span { overflow-wrap: anywhere; margin-right: auto; }
	.feedback.problem { color: #ffc588; }
	.feedback button { padding: .25rem .5rem; }
	.feedback .dismiss { background: transparent; border-color: transparent; font-size: 1.1rem; line-height: 1; }
	@media (max-width: 980px) {
		.actions .dds span { display: none; }
	}
	@media (max-width: 790px) {
		.bar { align-items: stretch; flex-direction: column; gap: .4rem; }
		input { max-width: none; font-size: 1rem; }
		.filenames { display: none; }
		.names:focus-within .filenames { display: block; }
		.actions button { flex: 1 1 auto; padding-inline: .5rem; }
		.icon-export { bottom: max(.25rem, env(safe-area-inset-bottom)); padding: .6rem; }
		.feedback { gap: .3rem; padding-top: .3rem; margin-top: .35rem; }
		.feedback span { max-width: 100%; }
		.feedback:has(.dismiss):not(.problem) span { width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
		.feedback .dismiss { margin-left: auto; }
	}
	@media (max-width: 530px) {
		.actions { gap: .32rem; font-size: .8rem; }
		.actions span { display: none; }
		.actions button { padding-inline: .3rem; }
	}
	@media (max-width: 360px) {
		.actions { font-size: .76rem; }
		.actions button { padding-inline: .18rem; }
	}
</style>
