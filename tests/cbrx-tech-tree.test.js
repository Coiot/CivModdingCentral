import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("CBRX-S5 contains the playable rebuilt research graph and its mod unlocks", () => {
	const { eras, technologies, prereqs } = JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url)));
	const byType = new Map(technologies.map(t => [t.Type, t]));
	assert.equal(byType.size, 125);
	assert.equal(eras.length, 10);
	assert.equal(prereqs.length, 212);
	assert.equal(byType.has("TECH_STEALTH"), false);
	assert.equal(byType.get("TECH_OPTICS").Era, "ERA_ANCIENT");
	assert.ok(byType.get("TECH_JFD_CODE_OF_LAWS").effects.includes("Governments"));
	assert.equal(byType.get("TECH_FUTURE_TECH").Era, "ERA_FW_FUTURE");
	for (const {TechType, PrereqTech} of prereqs) assert.ok(byType.get(PrereqTech).GridX < byType.get(TechType).GridX);
	assert.equal(technologies.filter(t => !prereqs.some(p => p.TechType === t.Type)).length, 6);
	assert.ok(technologies.some(t => t.unlockGroups.some(g => g.items.some(i => i.label === "Chimera (requires Pholus Mutagen)"))));
});

test("every CBRX unlock has gameplay details, including mod requirements and worker yields", () => {
	const { technologies, previews } = JSON.parse(readFileSync(new URL("../src/lib/data/cbrx-s5-tech-tree.json", import.meta.url)));
	for (const tech of technologies) {
		for (const group of tech.unlockGroups) {
			for (const { rawType } of group.items) {
				const preview = previews[rawType];
				assert.ok(preview && (preview.description || preview.stats.length), rawType);
				assert.doesNotMatch(preview.description, /TXT_KEY_|\[ICON_/);
			}
		}
	}
	assert.match(previews.UNIT_FW_BIOTROOPER.description, /Pholus Mutagen/);
	assert.ok(previews.BUILD_FW_INDUSTRIAL_COMPLEX.stats.includes("Base yields: +2 Production"));
	assert.ok(previews.BUILD_PASTURE.stats.some(line => line.includes("Horses")));
});
