// Usage: node scripts/build-cbrx-tech-tree.mjs /path/to/CBRX-S5
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Pass the path to the CBRX-S5 checkout.");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const tree = read("Gameplay/CBRX Tech Tree/tests/expected-tree.json");
const chart = read("Resources/Tech Tree/source/tree-data.json");
const byType = new Map(chart.technologies.map(t => [t.Type, t]));
const active = tree.technologies.filter(t => !t.Disable);
assert.equal(active.length, byType.size, "Chart and rebuilt tree disagree on active technologies");
const prerequisites = tree.prereqs.filter(([t, p]) => byType.has(t) && byType.has(p));
const groups = { U: "Units", B: "Buildings", W: "World wonders", N: "National wonders", I: "Worker actions", P: "Projects", R: "Resources" };
const gates = { P: "Pholus Mutagen", M: "Mnemosyne", J: "Jurassic Park", S: "Skynet" };
const technologies = active.map(({Type, Cost, Era, GridX, GridY}) => {
	const t = byType.get(Type);
	assert.ok(t, Type);
	for (const [key, value] of Object.entries({Cost, Era, GridX, GridY})) assert.equal(t[key], value, Type + " " + key);
	assert.deepEqual([...t.prereqs].sort(), prerequisites.filter(([tech]) => tech === Type).map(([,p]) => p).sort(), Type);
	const effects = [], items = new Map();
	for (const {kind, label, type, gate} of t.unlocks) {
		if (kind === "+" || kind === "\u2014") {
			effects.push(label);
			continue;
		}
		assert.ok(groups[kind] && (!gate || gates[gate]), "Unknown unlock kind or gate: " + Type);
		if (!items.has(kind)) items.set(kind, []);
		items.get(kind).push({label: gate ? label + " (requires " + gates[gate] + ")" : label, rawType: type});
	}
	return {Type, ID: t.ID, Description: t.Description, Era, Cost, GridX, GridY, effects,
		unlockGroups: Array.from(items, ([id, items]) => ({id, label: groups[id], items}))};
});
const eraNames = {ERA_POSTMODERN: "Atomic", ERA_FUTURE: "Information", ERA_FW_FUTURE: "Future"};
const eras = tree.eras.map(({Type}) => ({Type, Description: eraNames[Type] ?? Type[4] + Type.slice(5).toLowerCase()}));
const prereqs = prerequisites.map(([TechType, PrereqTech]) => ({TechType, PrereqTech}));
const textByTag = Object.fromEntries(chart.technologies.map(t => [t.Description, t.name]));
const content = JSON.parse(execFileSync("python3", ["-B", fileURLToPath(new URL("./cbrx-unlock-previews.py", import.meta.url)), root], {
	input: JSON.stringify(technologies), encoding: "utf8",
}));
writeFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url), JSON.stringify({eras, technologies: content.technologies, prereqs, textByTag, previews: content.previews}) + "\n");
