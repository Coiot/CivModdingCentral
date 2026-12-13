<script>
	let { redo = false, size = "1.15em" } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
	<path transform={redo ? "translate(20 0) scale(-1 1)" : undefined} d="M7.5 3.5 2.5 8.5l5 5M2.5 8.5h9a6 6 0 0 1 6 6v2" />
</svg>

<style>
	svg { display: inline-block; flex: none; vertical-align: -.19em; }
</style>
