// The root used for the title and first lane is a presentation choice.
// All connections, including side branches and merges, come from Unit_ClassUpgrades.
const titles = {
	UNIT_WARRIOR: "Infantry", UNIT_ARCHER: "Ranged", UNIT_HORSEMAN: "Cavalry and Armor",
	UNIT_SPEARMAN: "Polearms and Anti-tank", UNIT_CATAPULT: "Siege", UNIT_SCOUT: "Recon",
	UNIT_PARATROOPER: "Special Operations", UNIT_ANTI_AIRCRAFT_GUN: "Air Defense",
	UNIT_TRIREME: "Naval Melee", UNIT_GALLEASS: "Naval Ranged", UNIT_SUBMARINE: "Submarines",
	UNIT_CARRIER: "Carriers", UNIT_TRIPLANE: "Fighters", UNIT_WWI_BOMBER: "Bombers",
};

export function buildUpgradeLines(units) {
	const parents = new Map(Object.keys(units).map(id => [id, []]));
	for (const [id, unit] of Object.entries(units)) {
		for (const target of unit.next) parents.get(target).push(id);
	}

	const lines = [];
	const visited = new Set();
	const singles = new Map();
	for (const start of new Set([...Object.keys(titles), ...Object.keys(units)])) {
		if (!units[start] || visited.has(start)) continue;
		const members = [];
		function collect(id) {
			if (visited.has(id)) return;
			visited.add(id);
			members.push(id);
			for (const neighbor of [...units[id].next, ...parents.get(id)]) collect(neighbor);
		}
		collect(start);
		const domain = units[start].domain;
		if (members.length === 1) {
			if (!singles.has(domain)) singles.set(domain, []);
			singles.get(domain).push(start);
			continue;
		}

		// Align short feeder paths with the unit they join, rather than the chart's left edge.
		const depths = new Map();
		function remaining(id) {
			if (!depths.has(id)) depths.set(id, 1 + Math.max(0, ...units[id].next.map(remaining)));
			return depths.get(id);
		}
		const columns = Math.max(...members.map(remaining));
		const nodes = [];
		const placed = new Map();
		let rows = 0;
		function place(id, row) {
			if (placed.has(id)) return;
			const node = { id, row, col: columns - remaining(id) };
			placed.set(id, node);
			nodes.push(node);
			units[id].next.forEach((target, index) => {
				if (!placed.has(target)) place(target, index === 0 ? row : rows++);
			});
		}
		for (const root of members.filter(id => !parents.get(id).length)) place(root, rows++);
		// Side branches can share a lane when their column ranges don't overlap.
		const lanes = [];
		for (let row = 1; row < rows; row++) {
			const branch = nodes.filter(node => node.row === row);
			const first = Math.min(...branch.map(node => node.col));
			const last = Math.max(...branch.map(node => node.col));
			let lane = lanes.findIndex(spans => spans.every(([start, end]) => end < first || last < start));
			if (lane === -1) lane = lanes.push([]) - 1;
			for (const node of branch) node.row = lane + 1;
			lanes[lane].push([first, last]);
		}
		const edges = nodes.flatMap(from => units[from.id].next.map(id => ({ from, to: placed.get(id) })));
		lines.push({ id: start, title: titles[start] || units[start].name, domain, nodes, edges, rows: 1 + lanes.length, columns });
	}
	for (const [domain, ids] of singles) {
		const nodes = ids.sort((a, b) => units[a].name.localeCompare(units[b].name)).map(id => ({ id }));
		lines.push({ id: domain, title: 'Standalone units', domain, nodes, edges: [], standalone: true });
	}
	return lines;
}
