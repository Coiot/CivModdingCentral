<script>
	import { onDestroy, tick } from "svelte";
	import Icon from "./ReferenceIcon.svelte";
	let { value, label, showLabel = false } = $props();
	let copied = $state(false);
	let dialog = $state(),
		manual = $state(),
		timer;
	let denied = $state(false);
	onDestroy(() => clearTimeout(timer));
	async function copy() {
		try {
			await navigator.clipboard.writeText(String(value));
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 1600);
		} catch {
			denied = true;
			await tick();
			if (!dialog) return;
			dialog.showModal();
			manual.select();
		}
	}
</script>

<button
	type="button"
	class="ref-copy"
	class:success={copied}
	aria-live="polite"
	aria-label={copied ? "Copied" : label}
	title={copied ? "Copied" : label}
	onclick={copy}
>
	<Icon name={copied ? "check" : "copy"} size={16} />
	{#if showLabel}{copied ? "Copied" : label}{:else if copied}<span class="ref-tooltip">Copied</span>{/if}
</button>
{#if denied}
	<dialog bind:this={dialog} onclose={() => (denied = false)} class="ref-dialog" aria-label={label}>
		<div class="ref-row"><strong>{label}</strong><button class="ref-btn" onclick={() => dialog.close()}>Close</button></div>
		<p>Clipboard access is unavailable. Copy the selected text manually.</p>
		<textarea aria-label="Selected text" bind:this={manual} readonly value={String(value)}></textarea>
	</dialog>
{/if}
