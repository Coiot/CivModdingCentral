<script>
	import { onDestroy } from "svelte";
	import Icon from "./ReferenceIcon.svelte";
	import ManualCopyDialog from "./ManualCopyDialog.svelte";
	let { value, label, showLabel = false } = $props();
	let copied = $state(false);
	let manualCopy;
	let timer;
	onDestroy(() => clearTimeout(timer));
	async function copy() {
		try {
			await navigator.clipboard.writeText(String(value));
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 1600);
		} catch {
			await manualCopy?.show(value, label);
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
<ManualCopyDialog bind:this={manualCopy} />
