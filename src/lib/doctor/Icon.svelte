<script>
	let { name, size=17 } = $props();
	const paths = {
		folder:"M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v3M3 7v12a1 1 0 0 0 1 1h15l3-9H6l-3 9",
		log:"M6 3h8l5 5v13H5V3h1M14 3v6h5M9 13h6M9 17h4",
		package:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l10 5",
		search:"M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
		compare:"M3 4h18v16H3zM12 4v16",
		swap:"M4 8h16l-4-4M20 16H4l4 4",
		rescan:"M4 10a8 8 0 0 1 15-2l1 2m0-6v6h-6M20 14a8 8 0 0 1-15 2l-1-2m0 6v-6h6",
		copy:"M9 9h11v12H9zM15 6V3H4v12h2",
		check:"M5 12l4 4L19 6",
		Error:"M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9l6 6m0-6-6 6",
		Warning:"M12 3l10 18H2zM12 10v4m0 3v.3",
		Note:"M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 11v6m0-10v.3",
	};
</script>
<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
	<path d={paths[name]} />
</svg>
