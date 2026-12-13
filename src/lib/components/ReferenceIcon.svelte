<script>
	let { name, size = 17, filled = false } = $props();
	const paths = {
		arrow: "M4 12h16m-7-7 7 7-7 7",
		download: "M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
		shuffle: "M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q2 0 4-2.5M15 8q2-2 4-2h2m-3-3 3 3-3 3",
		checklist: "M3 6l2 2 3-4m4 2h9M3 13l2 2 3-4m4 2h9M4 20h3m5 0h9",
		files: "M9 3h8l4 4v10H9ZM16 3v5h5M5 7H3v14h13v-1",
		code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
		book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
		people: "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20q0-5 7-5t7 5M17 5a3.5 3.5 0 0 1 0 7m1 3q4 1 4 5",
		map: "m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15",
		tree: "M2 9h6v6H2zM16 3h6v6h-6zM16 15h6v6h-6zM8 12h4M16 6h-4v12h4",
		sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
		layers: "m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
		shield: "M12 2q4 3 8 3v6q0 7-8 11-8-4-8-11V5q4 0 8-3ZM12 3v18",
		image: "M3 4h18v16H3ZM3 16l5-5 4 4 3-3 6 6M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z",
		screen: "M2 4h20v13H2ZM12 17v4m-5 0h10",
		steam: "M12 0A12 12 0 0 0 .04 11.05l6.44 2.66a3.4 3.4 0 0 1 2.1-.72l2.9-4.2v-.06a4.55 4.55 0 1 1 4.55 4.55h-.1l-4.14 2.96a3.42 3.42 0 0 1-6.77.86L.42 15.2A12 12 0 1 0 12 0ZM19.07 8.73a3.04 3.04 0 1 1-6.08 0 3.04 3.04 0 1 1 6.08 0ZM18.31 8.73a2.28 2.28 0 1 0-4.56 0 2.28 2.28 0 1 0 4.56 0ZM6.14 17.56l1.49.62a1.91 1.91 0 1 0 1.46-3.53l-1.55-.64a2.57 2.57 0 1 1-1.4 3.55Z",
		document: "M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 5h6",
		package: "m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10M8 5l8 4",
		pulse: "M2 12h5l3-9 4 18 3-9h5",
		search: "M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0ZM15 15l6 6",
		copy: "M10 8h9q2 0 2 2v10q0 2-2 2h-9q-2 0-2-2V10q0-2 2-2ZM4 16q-1 0-1-2V4q0-2 2-2h9q2 0 2 2",
		star: "M12 2 15 8.4 22 9.3 17 14.2 18.2 21 12 17.8 5.8 21 7 14.2 2 9.3 9 8.4Z",
		recent: "M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v6l3 2",
		sort: "M7 4v16m-4-4 4 4 4-4M12 5h10m-10 4h7m-7 4h4",
		filters: "M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M7 4v4m10 2v4m-7 2v4",
		method: "M9 3H7q-2 0-2 3v3q0 3-3 3 3 0 3 3v3q0 3 2 3h2M15 3h2q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-2 3h-2",
		event: "M14 2 3 14h8l-1 8 11-12h-8Z",
		table: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 9h18M9 9v12",
		columns: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM9 3v18m6-18v18",
		expand: "M14 3h7v7M21 3l-8 8M10 21H3v-7m0 7 8-8",
		shrink: "M21 10h-7V3m0 7 7-7M3 14h7v7m0-7-7 7",
		left: "m15 6-6 6 6 6",
		right: "m9 6 6 6-6 6",
		down: "m6 9 6 6 6-6",
		up: "m6 15 6-6 6 6",
		back: "M20 12H4m7-7-7 7 7 7",
		close: "m6 6 12 12M6 18 18 6",
		check: "m4 13 5 5L20 6",
		link: "M5 19 19 5M6 5h13v13",
		pin: "M9 3h6l-1 7 4 5H6l4-5ZM12 15v7",
	};
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	stroke={name === "steam" ? "none" : "currentColor"}
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	fill={filled || name === "steam" ? "currentColor" : "none"}
	aria-hidden="true"><path d={paths[name]} /></svg
>
