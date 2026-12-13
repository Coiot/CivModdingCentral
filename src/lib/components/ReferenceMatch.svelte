<script>
	let { text, query } = $props();
	const start = $derived(query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1);
</script>

{#if start < 0}{text}{:else}{text.slice(0, start)}<mark>{text.slice(start, start + query.length)}</mark>{text.slice(start + query.length)}{/if}
