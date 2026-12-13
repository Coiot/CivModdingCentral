<script>
	import { onDestroy } from "svelte";
	let { text, label, language = "SQL" } = $props();
	let notice = $state("");
	let preview;
	let timeout;
	onDestroy(() => clearTimeout(timeout));
	const tokens = $derived(text.split(/(<!--[^]*?-->|--[^\n]*|'(?:''|[^'])*'|"[^"]*"|<\/?[\w:]+|\b(?:INSERT|INTO|VALUES|NULL|TABLE|CREATE|NOT|EXISTS|INTEGER|TEXT|SELECT|FROM|WHERE|UPDATE|local|function|return|if|then|else|end|and|or|for|in|do|true|false|nil)\b|\b\d+\b)/gi));
	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			notice = "Copied";
		} catch {
			const range = document.createRange();
			range.selectNodeContents(preview);
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			notice = "Selected";
		}
		clearTimeout(timeout);
		timeout = setTimeout(() => notice = "", 2000);
	}
</script>

<section>
	<header><strong>{label}</strong><button type="button" aria-live="polite" onclick={copy}>{notice || "Copy " + language}</button></header>
	<pre aria-label={label} bind:this={preview}><code>{#each tokens as token, i}{#if i % 2}<span class:literal={/^['"\d]/.test(token)} class:comment={/^(--|<!--)/.test(token)}>{token}</span>{:else}{token}{/if}{/each}</code></pre>
</section>

<style>
	section { min-width:0; }
	header { display:flex; align-items:center; justify-content:space-between; font-size:.86rem; margin-bottom:.4rem; gap:.4rem; }
	button { cursor:pointer; padding:.48rem .65rem; color:#d8efa5; background:#303425; border-radius:.48rem; border:1px solid #68774b; font:inherit; font-weight:700; }
	pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:18rem; overflow:auto; padding:.75rem; border:1px solid #494535; background:#121312; color:#eee; border-radius:.55rem; margin:0; }
	code { white-space:inherit; font: .82rem/1.55 ui-monospace, monospace; }
	span {color:#a8d4ff} .literal {color:#f6c990} .comment {color:#b5ce9c}
</style>
