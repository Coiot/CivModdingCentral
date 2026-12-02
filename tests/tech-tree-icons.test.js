import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const directory = "../src/lib/assets/tech-tree/";
const icons = readJson(directory + "index.json");

test("every technology has a portrait in a bundled WebP sheet", () => {
	const datasets = {
		base: readJson("../src/lib/data/tech-tree-base-data.json").tables.Technologies,
		enlightenment: readJson("../src/lib/data/enlightenment-era-tech-tree.json").technologies,
		cbrx: readJson("../src/lib/data/cbrx-s5-tech-tree.json").technologies,
	};
	const sheets = new Set();
	for (const [dataset, technologies] of Object.entries(datasets)) {
		for (const { Type } of technologies) {
			const slot = icons[dataset][Type] ?? icons.base[Type];
			assert.ok(Number.isInteger(slot) && slot >= 0, dataset + " " + Type);
		}
		for (const slot of Object.values(icons[dataset])) {
			sheets.add(Math.floor(slot / (icons.columns ** 2)));
		}
	}
	for (const sheet of sheets) {
		const file = readFileSync(new URL(directory + `icons-${sheet}.webp`, import.meta.url));
		assert.equal(file.toString("ascii", 8, 12), "WEBP");
	}
});

test("every CBRX unlock has a local portrait", () => {
	const { technologies } = readJson("../src/lib/data/cbrx-s5-tech-tree.json");
	for (const tech of technologies) {
		for (const group of tech.unlockGroups) {
			for (const { rawType } of group.items) {
				const slot = icons.cbrx[rawType] ?? icons.base[rawType];
				assert.ok(Number.isInteger(slot) && slot >= 0, tech.Type + " " + rawType);
			}
		}
	}
});
