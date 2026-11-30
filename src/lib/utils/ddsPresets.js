export const SCREEN_PRESETS = [
	{ id: "diplo-wide", label: "Leaderscene", width: 1600, height: 900 },
	{ id: "map-load", label: "Map", width: 360, height: 412 },
	{ id: "dom-standard", label: "Dawn of Man (DOM)", width: 1024, height: 768 },
	{ id: "wonder-splash", label: "Wonder", width: 972, height: 568 },
	{ id: "city-state-bg", label: "City-State", width: 523, height: 300 },
	{ id: "era-change", label: "Era Change", width: 924, height: 472 },
	{ id: "ideology-tab", label: "Ideology Tab", width: 964, height: 668 },
	{ id: "policy-panel", label: "Policy Panel", width: 192, height: 292 },
	{ id: "victory", label: "Victory", width: 956, height: 532 },
];

export const SV_PRESETS = [
	{ id: "unit-sv", label: "Unit SV", size: 128 },
	{ id: "improvement-sv", label: "Improvement SV", size: 256 },
	{ id: "resource-sv", label: "Resource SV", size: 256 },
];

export function recommendDdsPreset(workflow, dimensions, selectedId) {
	if (!dimensions) return null;
	let matches;
	if (workflow === "screen") {
		matches = SCREEN_PRESETS.filter(({ width, height }) => width === dimensions.width && height === dimensions.height);
	} else if (workflow === "sv") {
		matches = SV_PRESETS.filter(({ size }) => size === dimensions.width && size === dimensions.height);
	} else {
		return null;
	}
	return matches.length === 1 && matches[0].id !== selectedId ? matches[0] : null;
}
