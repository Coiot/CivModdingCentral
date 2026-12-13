import { wizardCards } from "../data/generatorPageData.js";
import { atlasSizes, createScaffoldIdentity, buildScaffoldUnitRecord, buildScaffoldSecondaryUnique } from "./civilizationStarter.js";
import { normalizeIdentifier, stripPrefix, normalizeKey } from "./values.js";
import { personalityColumns } from "./leaderProfile.js";
import { mergeDdsHistory } from "../utils/ddsSql.js";

export const projectKey = "cmc:generator-project:v1";
export const sections = ["starter", "naming", "tuning", "art"];
const [starter, naming, leader, art] = wizardCards.map((w) => w.example.preview.formDefaults);

export function exampleProfile() {
	return {
		personality: { ...leader.personality },
		major: { ...leader.majorBiases },
		minor: { ...leader.minorBiases },
		flavors: { ...leader.flavorValues },
	};
}
export function newProject(example = true, colors = {}, dds = {}) {
	return {
		starter: {
			civ: example ? starter.civilizationName : "",
			leader: example ? starter.leaderName : "",
			unit: example ? starter.primaryUniqueUnitName : "",
			kind: starter.secondUniqueType,
			second: example ? starter.secondUniqueName : "",
			ids: {},
		},
		naming: { override: null, cities: example ? naming.cityNames.join("\n") : "", spies: example ? naming.spyNames.join("\n") : "", strip: false },
		tuning: { override: null, preset: "", ...exampleProfile() },
		art: {
			overrides: {},
			primary: colors.primaryColor || "#1f4f99",
			secondary: colors.iconColor || "#f4de9a",
			colorsSource: colors.primaryColor ? "Icon Maker" : "Project",
			placeholder: "IconAtlas_Placeholder.png",
			cols: Number(dds.atlasCols) || 2,
			rows: Number(dds.atlasRows) || 2,
			sizes: (dds.atlasSelectedSizes?.length ? dds.atlasSelectedSizes : atlasSizes.IconAtlas).join(", "),
			alpha: atlasSizes.AlphaAtlas.join(", "),
			flags: atlasSizes.UnitFlagAtlas.join(", "),
			ui: false,
			uiSizes: "45, 64",
			imported: [],
			useImported: false,
			unitArt: false,
			unitBase: art.unitBaseArtType,
			memberBase: art.unitBaseMemberType,
			landmarkArt: false,
			kind: art.landmarkKind,
			scale: 0.12,
		},
	};
}
export function restoreProject(raw, legacy, colors, dds) {
	const defaults = newProject(true, colors, dds);
	const saved = raw ? JSON.parse(raw) : legacy ? { starter: JSON.parse(legacy) } : {};
	for (const part of sections) {
		if (!saved?.[part] || typeof saved[part] !== "object") continue;
		const data = defaults[part];
		for (const key of Object.keys(data)) {
			const value = saved[part][key];
			if (value == null) continue;
			if (key === "imported") {
				if (Array.isArray(value)) data.imported = mergeDdsHistory([], value);
				continue;
			}
			if (["overrides", "ids"].includes(key)) {
				data[key] = Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "string"));
			} else if (typeof data[key] === "object" && data[key] !== null) {
				for (const field in data[key]) if (Number.isFinite(value[field])) data[key][field] = value[field];
			} else if (typeof data[key] === typeof value || (key === "override" && typeof value === "string")) data[key] = value;
		}
	}
	return defaults;
}

export function profileFor(schema, id) {
	const profile = exampleProfile();
	const rows = (name) => schema?.tables.find((t) => t.name === name)?.rows ?? [];
	const source = rows("Leaders").find((r) => r.Type === id);
	const missing = [],
		duplicates = [];
	if (source) {
		for (const key of personalityColumns) profile.personality[key] = source[key];
		for (const [section, table, key, weight] of [
			["major", "Leader_MajorCivApproachBiases", "MajorCivApproachType", "Bias"],
			["minor", "Leader_MinorCivApproachBiases", "MinorCivApproachType", "Bias"],
			["flavors", "Leader_Flavors", "FlavorType", "Flavor"],
		]) {
			const seen = new Set();
			for (const row of rows(table)) {
				if (row.LeaderType !== id || !Object.hasOwn(profile[section], row[key])) continue;
				if (seen.has(row[key])) {
					duplicates.push(row[key]);
					continue;
				}
				profile[section][row[key]] = row[weight];
				seen.add(row[key]);
			}
			missing.push(...Object.keys(profile[section]).filter((key) => !seen.has(key)));
		}
	}
	return { profile, missing, duplicates };
}

export function nameList(value, civType, spies = false, strip = false) {
	const suffix = stripPrefix(normalizeKey(civType, "CIVILIZATION_", "CUSTOM_CIV"), "CIVILIZATION_");
	const entries = [],
		issues = [],
		unique = [];
	const names = new Map(),
		tags = new Map();
	for (const [i, line] of value.split(/\r?\n/).entries()) {
		let text = line.trim();
		if (strip) text = text.replace(/^(?:(?:[-*•▪–—]|\(?\d+[.):\-])\s+)+/u, "").trim();
		if (!text) continue;
		const lineNo = i + 1;
		const slug = normalizeIdentifier(text, "CITY_" + (entries.length + 1));
		const tag = spies
			? "TXT_KEY_SPY_NAME_" + suffix + "_" + entries.length
			: "TXT_KEY_CITY_NAME_" + (slug.startsWith(suffix + "_") ? slug : suffix + "_" + slug);
		const name = text.normalize("NFC").replace(/\s+/g, " ").toLowerCase();
		const duplicate = names.get(name),
			conflict = tags.get(tag);
		if (duplicate || conflict)
			issues.push({ line: lineNo, first: duplicate || conflict, name: text, tag, duplicate: !!duplicate, conflict: !!conflict });
		else unique.push(text);
		if (!duplicate) names.set(name, lineNo);
		if (!conflict) tags.set(tag, lineNo);
		entries.push({ text, tag, line: lineNo });
	}
	return { entries, issues, unique: unique.join("\n"), clean: entries.map((e) => e.text).join("\n") };
}

export function artModel(starter, art) {
	const manual = art.overrides;
	const names = { ...starter, ...manual };
	const ids = Object.fromEntries(Object.entries(starter.ids).filter(([key]) => !Object.hasOwn(manual, key)));
	const identity = createScaffoldIdentity(names.civ, names.leader, ids);
	const unit = buildScaffoldUnitRecord("primary", names.unit, identity.civSuffix, ids.unit);
	const suffix = stripPrefix(unit.type, "UNIT_");
	const landmarkName = manual.landmark ?? (starter.kind === "improvement" ? starter.second : "Lotus Sanctuary");
	const landmarkSuffix = normalizeIdentifier(landmarkName, "CUSTOM_LANDMARK");
	const lm =
		starter.kind === "improvement" && !manual.landmark
			? stripPrefix(buildScaffoldSecondaryUnique(identity, starter.kind, starter.second, ids.second).type, "IMPROVEMENT_")
			: identity.civSuffix + "_" + landmarkSuffix;
	const base = lm.toLowerCase();
	const defaults = {
		civ: starter.civ,
		leader: starter.leader,
		unit: starter.unit,
		landmark: starter.kind === "improvement" ? starter.second : "Lotus Sanctuary",
		peace: identity.fileStem + "_Peace",
		war: identity.fileStem + "_War",
		model: suffix.toLowerCase() + ".fxsxml",
		strategic: identity.civStem + "_UnitFlagAtlas_128.dds",
		landmarkModel: base + ".fxsxml",
		landmarkAsset: base + "_sref.dds",
	};
	const fields = { ...defaults, ...manual };
	return {
		defaults,
		fields,
		identity: { ...identity, uiAtlas: identity.civSuffix + "_UI_ATLAS" },
		unit: {
			artDefType: "ART_DEF_UNIT_" + suffix,
			memberType: "ART_DEF_UNIT_MEMBER_" + suffix,
			baseArtType: normalizeIdentifier(art.unitBase, "CUSTOM_UNIT"),
			baseMemberType: normalizeIdentifier(art.memberBase, "CUSTOM_MEMBER"),
			modelFile: fields.model,
			strategicAsset: fields.strategic,
			displayName: fields.unit,
			unitType: unit.type,
		},
		landmark: {
			displayName: fields.landmark,
			kind: art.kind,
			type: (art.kind === "feature" ? "ART_DEF_FEATURE_" : "ART_DEF_IMPROVEMENT_") + lm,
			modelFile: fields.landmarkModel,
			strategicAsset: fields.landmarkAsset,
			scale: Number(art.scale) || 0.12,
		},
	};
}
