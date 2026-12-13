export function gridFitsArtwork(width, height, grid) {
	return Boolean(grid && Number.isInteger(grid.cols) && Number.isInteger(grid.rows) &&
		grid.cols > 0 && grid.rows > 0 && grid.cols <= 64 && grid.rows <= 64 &&
		grid.cols * grid.cellSize === width && grid.rows * grid.cellSize === height);
}

// Read bounded tiles so inspecting a large sheet doesn't require a second
// full-size bitmap. Include one pixel from adjacent tiles to detect seams.
export function inspectDdsArtwork(image, grid, canvas = document.createElement("canvas")) {
	const width = image.naturalWidth || image.width;
	const height = image.naturalHeight || image.height;
	const { cellSize, cols, rows } = grid || {};
	const atlas = gridFitsArtwork(width, height, grid);
	const occupied = new Set(), touching = new Set();
	let alpha = false;
	canvas.width = Math.min(width, 1025);
	canvas.height = Math.min(height, 257);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	ctx.globalCompositeOperation = "copy";

	for (let top = 0; top < height; top += 256) {
		for (let left = 0; left < width; left += 1024) {
			const x0 = Math.max(0, left - 1), y0 = Math.max(0, top - 1);
			const w = Math.min(left + 1024, width) - x0;
			const h = Math.min(top + 256, height) - y0;
			ctx.drawImage(image, x0, y0, w, h, 0, 0, w, h);
			const { data } = ctx.getImageData(0, 0, w, h);
			for (let y = top - y0; y < h; y++) {
				const row = atlas ? Math.floor((y + y0) / cellSize) : 0;
				const topEdge = row > 0 && y + y0 === row * cellSize;
				for (let x = left - x0; x < w; x++) {
					const offset = (y * w + x) * 4 + 3;
					if (data[offset] < 255) {
						alpha = true;
						if (!atlas) return { alpha, empty: [], crossings: [] };
					}
					if (!atlas || data[offset] === 0) continue;
					const col = Math.floor((x + x0) / cellSize);
					const index = row * cols + col;
					occupied.add(index);
					if (col > 0 && x + x0 === col * cellSize && data[offset - 4]) touching.add(index - 1).add(index);
					if (topEdge && data[offset - w * 4]) touching.add(index - cols).add(index);
				}
			}
		}
	}
	const empty = [];
	if (atlas) {
		for (let i = 0; i < cols * rows; i++) if (!occupied.has(i)) empty.push(i);
	}
	// A fully opaque sheet has no silhouette from which to infer crossings.
	return { alpha, empty, crossings: alpha ? [...touching].sort((a, b) => a - b) : [] };
}
