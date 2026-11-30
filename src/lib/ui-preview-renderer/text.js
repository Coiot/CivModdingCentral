const WHITE = [1, 1, 1, 1];
const BLACK = [0, 0, 0, 1];
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function parseColor(value, fallback = WHITE) {
	if (Array.isArray(value)) return [0, 1, 2, 3].map(i => Math.max(0, Math.min(1, number(value[i], i === 3 ? 1 : 0))));
	if (value && typeof value === 'object') return parseColor([value.r, value.g, value.b, value.a ?? 1], fallback);
	if (typeof value !== 'string') return [...fallback];
	const hex = value.match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i);
	if (hex) {
		let s = hex[1];
		if (s.length < 5) s = [...s].map(c => c + c).join('');
		return [0, 2, 4, 6].map(i => i < s.length ? parseInt(s.slice(i, i + 2), 16) / 255 : 1);
	}
	if (/^[\d.\s,+-]+$/.test(value)) return parseColor(value.split(',').map(Number), fallback);
	return [...({ white: WHITE, black: BLACK, transparent: [0, 0, 0, 0] }[value] || fallback)];
}

export function findEntry(record, name) {
	if (!record || name == null) return undefined;
	if (Object.hasOwn(record, name)) return record[name];
	const key = String(name).replace(/\\/g, '/').split('/').pop().replace(/\.(dds|png|ggxml)$/i, '').toLowerCase();
	const found = Object.keys(record).find(candidate => candidate.replace(/\\/g, '/').split('/').pop().replace(/\.(dds|png|ggxml)$/i, '').toLowerCase() === key);
	return found === undefined ? undefined : record[found];
}

export function fontMetrics(font) {
	const rawAscent = number(font.ascent);
	const height = rawAscent + number(font.descent);
	return { ascent: rawAscent - number(font.ascentAdjustment ?? font.ascadj, 2), height, leading: Math.trunc(height * 1.2) };
}

export function glyphMetrics(font, codepoint) {
	const glyphs = font.glyphs || {};
	const glyph = glyphs[codepoint] || glyphs[String.fromCodePoint(codepoint)];
	if (!glyph) return null;
	const space = codepoint === 32;
	const pad = space ? 0 : number(font.spacing);
	const width = space ? 0 : number(glyph.width);
	const height = space ? 0 : number(glyph.height);
	return {
		codepoint,
		advance: Math.trunc(number(glyph.advance, number(glyph.a) + number(glyph.b) + number(glyph.c))),
		source: { x: number(glyph.u) - pad, y: number(glyph.v) - pad, width: width + 2 * pad, height: height + 2 * pad },
		x: number(glyph.a) - pad,
		y: fontMetrics(font).ascent - number(glyph.originy) - pad,
		width: width + 2 * pad,
		height: height + 2 * pad
	};
}

/** Parse only the game's bracket markup; never interpret it as HTML. */
export function parseMarkup(text, options = {}) {
	const defaults = [options.color ?? options.colors?.[0] ?? WHITE, options.colors?.[1] ?? BLACK, options.colors?.[2] ?? BLACK].map(c => parseColor(c));
	let colors = defaults.slice();
	const stack = [defaults[0]];
	const tokens = [];
	const emit = (type, extra = {}) => tokens.push({ type, colors: colors.slice(), ...extra });
	const source = String(text ?? '');
	for (let i = 0; i < source.length;) {
		if (options.parseMarkup !== false && source[i] === '[') {
			if (source[i + 1] === '[') { emit('glyph', { codepoint: 91 }); i += 2; continue; }
			const end = source.indexOf(']', i + 1);
			if (end < 0) break;
			const tag = source.slice(i + 1, end);
			i = end + 1;
			if (tag === 'NEWLINE') emit('newline');
			else if (tag === 'ENDCOLOR') colors = defaults.slice();
			else if (tag === '/COLOR') { if (stack.length > 1) stack.pop(); colors[0] = stack.at(-1); }
			else if (tag.startsWith('ICON_')) emit('icon', { name: tag });
			else if (tag.startsWith('COLOR_')) {
				const color = findEntry(options.namedColors, tag);
				if (color) { colors[0] = parseColor(color); stack.push(colors[0]); }
			} else {
				const match = tag.match(/^COLOR([0-3])?:(-?\d+):(-?\d+):(-?\d+):(-?\d+)$/);
				if (match) {
					const color = match.slice(2).map(c => (parseInt(c.slice(0, 3), 10) & 255) / 255);
					if (match[1] === undefined) { stack.push(color); colors[0] = color; }
					else if (match[1] === '3') defaults[0] = color;
					else colors[Number(match[1])] = color;
				}
			}
			continue;
		}
		const codepoint = source.codePointAt(i);
		emit('glyph', { codepoint });
		i += codepoint > 65535 ? 2 : 1;
	}
	return tokens;
}

function styleLayers(font, style) {
	const styles = font.styles || { '': [''] };
	const layers = styles[style] ?? Object.values(styles)[0] ?? [];
	return (Array.isArray(layers) ? layers : layers.layers || []).slice(0, 3).map(layer => {
		const key = typeof layer === 'string' ? layer : layer.tex;
		return font.textures?.[key] ?? font.pages?.find(page => page.name === key)?.texture ?? key;
	});
}

/** Pure bitmap layout. Sizes are font-native virtual pixels, never CSS font sizes. */
export function layoutBitmapText(text, fontOrName, options = {}) {
	const manifest = options.manifest || {};
	const font = typeof fontOrName === 'object' ? fontOrName : findEntry(manifest.fonts, fontOrName);
	const errors = [];
	if (!font) return { width: 0, height: 0, lines: [], glyphs: [], errors: [{ code: 'missing-font', key: fontOrName }], truncated: false };
	const metrics = fontMetrics(font);
	const layers = styleLayers(font, options.fontStyle ?? options.style);
	const tokens = parseMarkup(text, { ...options, namedColors: options.namedColors ?? manifest.colors });
	const items = tokens.map(token => {
		if (token.type === 'newline') return token;
		let glyph, texture, iconFont;
		if (token.type === 'icon') {
			const icon = findEntry(manifest.icons, token.name);
			iconFont = icon && findEntry(manifest.fonts, icon.font);
			glyph = iconFont && glyphMetrics(iconFont, Number(icon.ch));
			texture = iconFont && styleLayers(iconFont)[0];
			if (!glyph) errors.push({ code: 'missing-icon', key: token.name });
		} else glyph = glyphMetrics(font, token.codepoint) || glyphMetrics(font, 32);
		return { ...token, glyph, texture, advance: glyph?.advance || 0, space: token.type === 'glyph' && (!glyph || glyph.codepoint === 32) };
	});
	const truncateWidth = number(options.truncateWidth, -1);
	const wrapWidth = truncateWidth > 0 ? -1 : number(options.wrapWidth, -1);
	let lines = [{ items: [], width: 0 }], skipSpaces = false;
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (item.type === 'newline') { lines.push({ items: [], width: 0 }); skipSpaces = false; continue; }
		let line = lines.at(-1);
		if (skipSpaces && item.space) continue;
		let wordWidth = 0;
		if (!item.space && (i === 0 || items[i - 1].space || items[i - 1].type === 'newline')) {
			for (let j = i; j < items.length && !items[j].space && items[j].type !== 'newline'; j++) wordWidth += items[j].advance;
		}
		if (wrapWidth >= 0 && line.items.length && (line.width + item.advance > wrapWidth || (wordWidth > 0 && wordWidth < wrapWidth && line.width + wordWidth >= wrapWidth))) {
			line = { items: [], width: 0 }; lines.push(line); skipSpaces = true;
			if (item.space) continue;
		}
		line.items.push(item); line.width += item.advance; skipSpaces = false;
	}
	const truncated = truncateWidth > 0 && lines.some(line => line.width > truncateWidth);
	if (truncated) {
		const dot = glyphMetrics(font, 46) || glyphMetrics(font, 32);
		const dotsWidth = (dot?.advance || 0) * 3;
		outer: for (let l = 0; l < lines.length; l++) {
			const line = lines[l]; let pen = 0;
			for (let i = 0; i < line.items.length; i++) {
				const item = line.items[i];
				if (pen + item.advance + dotsWidth > truncateWidth) {
					line.items = line.items.slice(0, i).concat(Array.from({ length: 3 }, () => ({ type: 'glyph', glyph: dot, advance: dot?.advance || 0, colors: item.colors })));
					line.width = pen + dotsWidth; lines = lines.slice(0, l + 1); break outer;
				}
				pen += item.advance;
			}
		}
	}
	const leading = options.lineHeight > 0 ? number(options.lineHeight) : metrics.leading + number(options.leadingOffset);
	const width = Math.max(0, ...lines.map(line => line.width));
	const height = metrics.ascent + leading * (lines.length - 1);
	const glyphs = [], icons = [], byLayer = layers.map(() => []);
	lines.forEach((line, lineIndex) => {
		const available = number(options.width, width);
		let pen = options.align === 'center' ? (available - line.width) / 2 : ['right', 'end'].includes(options.align) ? available - line.width : 0;
		for (const item of line.items) {
			const g = item.glyph;
			if (g && g.width > 0 && g.height > 0) {
				const quad = { source: g.source, x: pen + g.x, y: lineIndex * leading + g.y, width: g.width, height: g.height, codepoint: g.codepoint };
				if (item.type === 'icon') icons.push({ ...quad, y: quad.y + metrics.ascent, texture: item.texture, tint: WHITE });
				else layers.forEach((texture, layer) => byLayer[layer].push({ ...quad, texture, tint: item.colors[layer] }));
			}
			pen += item.advance;
		}
	});
	for (let i = byLayer.length - 1; i >= 0; i--) glyphs.push(...byLayer[i]);
	glyphs.push(...icons);
	return { width, height, leading, lines, glyphs, errors, truncated };
}
