import { trace } from "./techExplorer.js";

// Keep the game's column order. Compress unused lanes and distribute each
// column around its midpoint so the starting technology is easy to find.
export function techLayout(eras, vertical) {
	const width = 260, height = 138, gap = 20;
	const step = (vertical ? height : width) + 56;
	const lane = (vertical ? width : height) + gap;
	// Some CBRX eras overlap. Group by GridX across the whole dataset.
	const byX = new Map();
	for (const { techs } of eras) {
		for (const tech of techs) {
			if (!byX.has(tech.gridX)) byX.set(tech.gridX, []);
			byX.get(tech.gridX).push(tech);
		}
	}
	const columns = [...byX.keys()].sort((a,b) => a-b).map(x => byX.get(x));
	const lanes = Math.max(1, ...columns.map(c => c.length));
	const nodes = [], bands = [], byId = new Map();
	for (const [index, column] of columns.entries()) {
		// Use the most common era for the band and label the exceptions on their cards.
		const counts = new Map();
		for (const { eraType } of column) {
			counts.set(eraType, (counts.get(eraType) || 0) + 1);
		}
		const era = column.reduce((a,b) => counts.get(a.eraType) >= counts.get(b.eraType) ? a : b);
		if (bands.at(-1)?.id !== era.eraType) {
			bands.push({ id: era.eraType, name: era.eraLabel, start: index * step, size: 0 });
		}
		bands.at(-1).size += step;
		column.sort((a,b) => a.gridY - b.gridY).forEach((tech, i) => {
			const major = index * step + 28;
			const minor = (i + Math.floor((lanes - column.length) / 2)) * lane + gap;
			const x = vertical ? minor : major, y = vertical ? major : minor;
			const node = { tech, x, y, index, major, minor, showEra: tech.eraType !== era.eraType };
			nodes.push(node);
			byId.set(tech.type, node);
		});
	}
	const edges = [];
	for (const to of nodes) {
		for (const ref of [...to.tech.prereqs, ...to.tech.orPrereqs]) {
			const from = byId.get(ref.type);
			if (!from) continue;
			const start = from.major + step - 56, end = to.major;
			const a = from.minor + (lane - gap) / 2, b = to.minor + (lane - gap) / 2;
			const p = (major, minor) => vertical ? minor + "," + major : major + "," + minor;
			const track = from.minor - gap / 2;
			const mid = to.index === from.index + 1
				? [p(start+28,a), p(start+28,b)]
				: [p(start+18,a), p(start+18,track), p(end-18,track), p(end-18,b)];
			const path = "M" + [p(start,a), ...mid, p(end-2,b)].join(" L") +
				" M" + p(end-8,b-4) + " L" + p(end-2,b) + " L" + p(end-8,b+4);
			edges.push({ from: ref.type, to: to.tech.type, path });
		}
	}
	const length = columns.length * step, breadth = lanes * lane + gap;
	return { nodes, bands, edges, width, height, byId,
		w: vertical ? breadth : length, h: vertical ? length : breadth };
}

export function researchPath(layout, id) {
	const parents = trace(id, key => layout.byId.get(key)?.tech.prereqs.map(r => r.type) || []);
	const children = trace(id, key => layout.byId.get(key)?.tech.leads.map(r => r.type) || []);
	return new Set([...parents, ...children]);
}
