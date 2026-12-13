import { schemaHref } from "../utils/siteLinks.js";

// Keep the task IDs stable so changing the design preserves existing links and progress.
export const secondUniques = {
	unit: {
		label: "Second Unique Unit",
		table: "Units",
		code: "Give the second unit its own class replacement, training requirements and upgrade path.",
		setup: {
			title: "Choose a different unit class",
			copy: "Check the original unit's class and technology. Assign the second override to your civilization without replacing the first unique unit.",
		},
		verify: {
			title: "Train both units",
			copy: "Use a city that meets the requirements. Check that both replacements are available at the right time and upgrade into the intended classes.",
		},
		ready: "Both unique units replace the intended classes and can train and upgrade independently.",
		pattern: "unique-replacement-setup",
		portrait: "Choose a pose and silhouette that distinguish this unit from both the base unit and your first unique.",
		background: "Keep the outline of the figure clear of the scenery. Compare both units at production list size.",
		iconCheck: "Compare the two unit icons in the production menu and Civilopedia. Check that they occupy different atlas slots.",
		iconReady: "Both units have distinct portraits in production and in the Civilopedia.",
		dds: "icon_sheet&preset=units",
		entry: "Introduce the second unit, the force it served in and the role that sets it apart from the first.",
		example: "Describe when to train it, what it replaces and one situation where its special ability matters.",
		model: "Check movement, combat and idle animations for both unique units. Verify each uses its own intended art definition.",
		design: "Name the two unit classes and how each unit supports the unique ability. Give them distinct roles or moments to shine.",
	},
	building: {
		label: "Unique Building",
		table: "Buildings",
		code: "Replace the intended building in eligible cities and verify its benefits.",
		setup: {
			title: "Choose the building class",
			copy: "Compare the original building's class, technology, cost and location rules. Set the civilization's building class override to your new building.",
		},
		verify: {
			title: "Check city production",
			copy: "Look for the replacement in an eligible city, then test a city that lacks a requirement. Check that another civilization still gets the original building.",
		},
		ready: "An eligible city can build the replacement and receives the expected effect exactly once.",
		pattern: "building-class-override-pattern",
		portrait: "Frame the structure so the roofline or entrance gives the building a distinctive silhouette.",
		background: "Leave clear sky around the outline. Check that details remain visible at production list size.",
		iconCheck: "Open the building in city production and the Civilopedia. Confirm the new portrait appears in place of the original building.",
		iconReady: "City production and the Civilopedia show the right building portrait at each size.",
		dds: "icon_sheet&preset=buildings",
		entry: "Explain what the building was used for and why it matters to the civilization's cities.",
		example: "Name the original building, the conditions a city must meet and the bonus it gains after construction.",
		model: "Check idle, movement and combat animations for your unique unit. If the building reuses existing art, verify its portrait separately in production.",
		design: "Name the base unit and building your uniques replace. Describe how constructing the building changes a city and how that complements the unit.",
	},
	improvement: {
		label: "Unique Improvement",
		table: "Improvements",
		code: "Connect the improvement to a worker action and test its terrain rules and yields.",
		setup: {
			title: "Define the worker action",
			copy: "Link the build action to the improvement and the worker. Set the civilization, technology, terrain and resource rules for placement.",
		},
		verify: {
			title: "Test different tiles",
			copy: "Try the worker on a valid tile and an invalid one. Check that the action is unavailable to other civilizations, then test pillaging and repair.",
		},
		ready: "Workers can build on valid tiles only and the intended yields return after repair.",
		pattern: "build-finished-trigger",
		portrait: "Show the defining feature of the improved tile. Keep the worker action portrait distinct from the terrain behind it.",
		background: "Use a simple patch of terrain. Prepare a separate silhouette for the strategic map symbol.",
		iconCheck: "Inspect the worker action and Civilopedia portrait, then switch to strategic view and check the map symbol on the tile.",
		iconReady: "The worker action and Civilopedia show the intended portrait and the strategic map shows the correct symbol.",
		dds: "sv&preset=improvement-sv",
		entry: "Describe the local practice behind this improvement and the landscape where it was used.",
		example: "Name a valid tile, the worker action and the expected yields. Include any adjacency or resource requirements.",
		model: "Check the unit in motion. For the improvement, inspect construction, completion, pillage and repair on different terrain.",
		design: "Choose a unit replacement and a tile improvement. Describe how the improvement changes where players settle or send workers.",
	},
};

export const uniqueTaskIds = ["design", "art-defines", "uc2", "uc2-icon", "uc2-pedia", "models", "unit-flags", "gameplay-test"];

export function adaptUniqueTask(task, type) {
	if (!Object.hasOwn(secondUniques, type) || !uniqueTaskIds.includes(task.id)) return task;
	const spec = secondUniques[type];
	const { label, table } = spec;
	const improvement = type === "improvement";
	const instructions = task.instructions.slice();
	const resourceHrefs = { ...task.resourceHrefs };
	const result = { ...task, instructions, resourceHrefs };
	function addResource(id, href) {
		if (!result.resourceIds.includes(id)) result.resourceIds = [...result.resourceIds, id];
		resourceHrefs[id] = href;
	}
	if (task.id.startsWith("uc2")) addResource("schema-browser", schemaHref(table));

	switch (task.id) {
		case "design":
			instructions[1] = { title: "Sketch the uniques", copy: spec.design };
			break;
		case "uc2":
			result.label = label;
			result.summary = spec.code;
			result.readyWhen = spec.ready;
			result.primary = { resource: "schema-browser", label: `View ${table} Table` };
			resourceHrefs["pattern-library"] = "/pattern-library?pattern=" + spec.pattern;
			if (type === "unit") {
				resourceHrefs["tech-tree-viewer"] = "/tech-tree-viewer?view=upgrades";
				result.dependencies = ["core-code", "art-defines"];
			}
			instructions[0] = spec.setup;
			instructions[1] = spec.verify;
			break;
		case "uc2-icon":
			result.label = label + " Icon";
			result.summary = spec.portrait;
			result.readyWhen = spec.iconReady;
			instructions[0] = {
				title: "Choose the viewpoint",
				copy: `Compare the stock ${type} portraits. Match the viewing angle and lighting so your icon fits the set.`,
			};
			instructions[1] = { title: "Simplify the background", copy: spec.background };
			instructions[3] = { title: "Check the icon in play", copy: spec.iconCheck };
			resourceHrefs["dds-converter"] = "/dds-converter?workflow=" + spec.dds;
			if (!improvement) {
				result.primary = { resource: "dds-converter", label: type === "unit" ? "Convert Unit Icon" : "Convert Building Icon" };
				resourceHrefs["ui-screen-viewer"] = "/ui-screen-viewer?screen=production-menu";
			}
			break;
		case "uc2-pedia":
			result.label = label + " Entry";
			result.summary = `Write a Civilopedia entry for the ${label.toLowerCase()} that connects its history to its role in play.`;
			instructions[0] = { title: "Introduce the " + type, copy: spec.entry };
			instructions[2] = { title: "Give a practical example", copy: spec.example };
			instructions[3] = {
				title: "Verify the article",
				copy: `Open the ${type} in the Civilopedia. Check the name, portrait, requirements and benefits against what you observed in the game.`,
			};
			result.readyWhen = `The Civilopedia explains the ${type}'s historical role and accurately describes its requirements and benefits.`;
			break;
		case "art-defines":
			instructions[1] = {
				...instructions[1],
				copy: `Check the portrait index and atlas on the ${table} row. Count cells from zero, left to right. Every size should use the same slot and grid.`,
			};
			break;
		case "models":
			instructions[2] = { title: "Check the model in play", copy: spec.model };
			if (improvement) {
				result.summary = "Check unit and improvement models, textures and changes to the tile during play.";
				resourceHrefs["template-generators"] = "/template-generators?generator=art-audio-setup&section=landmark-art";
				result.primary = { resource: "template-generators", label: "Set Up Landmark Art" };
				addResource("schema-browser", schemaHref("ArtDefine_Landmarks"));
			}
			break;
		case "unit-flags":
			if (type === "unit") {
				result.summary = "Give each unique unit a distinct flag that stays legible on the map.";
				instructions[0] = {
					title: "Choose two distinct shapes",
					copy: "Place the two flags side by side at map size. Use different outlines so players can identify each unit without reading a label.",
				};
				result.readyWhen = "Both flags can be told apart on light and dark terrain, whether selected or unselected.";
			}
			break;
		case "gameplay-test":
			result.summary = "Test the unique ability, unique unit and " + label.toLowerCase() + " together in a game.";
			break;
	}
	return result;
}
