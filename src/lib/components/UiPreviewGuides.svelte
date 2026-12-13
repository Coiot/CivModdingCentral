<script>
	let { scene, guides } = $props();

	// Nine-slice grids are single controls. Draw their perimeter without
	// exposing the seams of the nine individual texture tiles.
	const boxes = $derived.by(() => {
		const result = [];
		const commands = scene.commands;
		for (let i = 0; i < commands.length; i++) {
			const c = commands[i];
			if (c.type === "text") {
				if (guides.text) result.push(c);
			} else if (guides.bounds && c.id !== "NativeBackdrop" && c.id !== "Backdrop" && c.id !== "BG0") {
				const last = commands[i + 8];
				if (c.id.endsWith(".0") && last?.id === c.id.slice(0, -1) + "8") {
					result.push({ ...c, width: last.x + last.width - c.x, height: last.y + last.height - c.y });
					i += 8;
				} else if (c.width > 0 && c.height > 0) {
					result.push(c);
				}
			}
		}
		return result;
	});
</script>

<svg aria-hidden="true" class="guides" viewBox={`0 0 ${scene.width} ${scene.height}`} preserveAspectRatio="none">
	{#each boxes as box}
		<rect class:text={box.type === "text"} x={box.x} y={box.y} width={box.width} height={box.height} />
	{/each}
	{#if guides.safe}
		<rect class="safe" x="5%" y="5%" width="90%" height="90%" />
	{/if}
	{#if guides.alignment}
		<line x1="50%" y1="0" x2="50%" y2="100%" />
		<line x1="0" y1="50%" x2="100%" y2="50%" />
	{/if}
</svg>

<style>
	.guides {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		fill: none;
		stroke: #66dbff;
		filter: drop-shadow(0 0 1px #000);
	}
	rect, line { vector-effect: non-scaling-stroke; }
	.text { stroke: #ffe16c; }
	.safe { stroke: #97ff9e; stroke-dasharray: 6 4; }
	line { stroke: #ff99cf; stroke-dasharray: 3 2; }
</style>
