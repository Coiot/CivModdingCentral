const nonnegative = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;

export function validRect(rect) {
	return rect && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(rect[key])) && rect.width > 0 && rect.height > 0;
}

/** Centered image fitting within a destination; omitted/unknown modes stretch. */
export function fitImageRects(source, target, fit = 'stretch') {
	if (!validRect(source) || !validRect(target)) return null;
	const src = { ...source }, rect = { ...target };
	if (fit === 'cover') {
		const scale = Math.max(target.width / source.width, target.height / source.height);
		src.width = target.width / scale; src.height = target.height / scale;
		src.x += (source.width - src.width) / 2; src.y += (source.height - src.height) / 2;
	} else if (fit === 'contain') {
		const scale = Math.min(target.width / source.width, target.height / source.height);
		rect.width = source.width * scale; rect.height = source.height * scale;
		rect.x += (target.width - rect.width) / 2; rect.y += (target.height - rect.height) / 2;
	}
	return { source: src, rect };
}

/** Clamp opposing borders proportionally, including undersized destinations. */
export function nineSliceRects(source, target, borders = {}) {
	if (!validRect(source) || !validRect(target)) return [];
	const pair = (a, b, size) => {
		a = nonnegative(a); b = nonnegative(b);
		const scale = a + b > size ? size / (a + b) : 1;
		return [a * scale, b * scale];
	};
	const [sl, sr] = pair(borders.left, borders.right, source.width);
	const [st, sb] = pair(borders.top, borders.bottom, source.height);
	const [dl, dr] = pair(sl, sr, target.width);
	const [dt, db] = pair(st, sb, target.height);
	const sx = [source.x, source.x + sl, source.x + source.width - sr, source.x + source.width];
	const sy = [source.y, source.y + st, source.y + source.height - sb, source.y + source.height];
	const dx = [target.x, target.x + dl, target.x + target.width - dr, target.x + target.width];
	const dy = [target.y, target.y + dt, target.y + target.height - db, target.y + target.height];
	const result = [];
	for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
		const src = { x: sx[x], y: sy[y], width: sx[x + 1] - sx[x], height: sy[y + 1] - sy[y] };
		const dst = { x: dx[x], y: dy[y], width: dx[x + 1] - dx[x], height: dy[y + 1] - dy[y] };
		if (validRect(src) && validRect(dst)) result.push({ source: src, rect: dst, corner: x !== 1 && y !== 1 });
	}
	return result;
}
