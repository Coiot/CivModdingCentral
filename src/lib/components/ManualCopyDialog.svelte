<script>
	import { tick } from "svelte";

	let entry = $state(null);
	let dialog = $state();
	let field = $state();

	export async function show(value, title = "Copy this value") {
		entry = { value: String(value), title };
		await tick();
		if (!dialog?.isConnected) return;
		dialog.showModal();
		field.focus();
		field.select();
	}
</script>

{#if entry}
	<dialog class="manual-copy-dialog" bind:this={dialog} aria-label={entry.title} onclose={() => (entry = null)}>
		<h2>{entry.title}</h2>
		<p>Clipboard access is unavailable. Copy the selected text manually.</p>
		<textarea aria-label="Selected text" bind:this={field} readonly rows="3" value={entry.value}></textarea>
		<form method="dialog">
			<button type="submit">Close</button>
		</form>
	</dialog>
{/if}

<style>
	dialog {
		margin: auto;
		width: min(30rem, 92vw);
		max-height: 90dvh;
		overflow: auto;
		padding: 1.25rem;
		border: 1px solid var(--ref-edge, var(--line, var(--panel-border)));
		border-radius: 1rem;
		background: var(--ref-panel, var(--panel-bg));
		color: var(--ink);
		box-shadow: 0 1rem 4rem #0009;
	}
	dialog::backdrop { background: #080709b8; }
	h2 { margin: 0; font: 700 1.2rem/1.4 var(--font-heading); }
	p { margin: .65rem 0; color: var(--muted-ink); }
	textarea {
		display: block;
		field-sizing: fixed;
		width: 100%;
		padding: .65rem;
		border: 1px solid var(--ref-edge, var(--line, var(--panel-border)));
		border-radius: .55rem;
		background: var(--ref-field, var(--input-bg));
		color: var(--ink);
		font: .9rem/1.4 var(--ref-mono, monospace);
		overflow-wrap: anywhere;
	}
	form { display: flex; justify-content: flex-end; margin-top: .8rem; }
	button {
		border: 1px solid var(--ref-edge, var(--line, var(--panel-border)));
		border-radius: .55rem;
		padding: .55rem .8rem;
		background: var(--control-bg);
		color: var(--ink);
		font: 700 .9rem var(--font-body);
		cursor: pointer;
	}
</style>
