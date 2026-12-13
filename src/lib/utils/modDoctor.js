import { decodeXmlText } from "../civ5mod/modinfo.js";

import stockReference from "../data/mod-doctor-stock.json" with { type: "json" };
import { LOG_FILE_NAMES, normalizeDoctorPath } from "./modDoctorInput.js";
export { normalizeDoctorPath, isTextLikeDoctorFile } from "./modDoctorInput.js";

const stockTextKeys = new Set(stockReference.textKeys);
const stockAtlases = new Set(stockReference.atlases);

const COMMUNITY_PATCH_SHARED_ID = "d1b6328c-ff44-4b0d-aad7-c657f83610cd";
const COMMUNITY_BALANCE_PATCH_ID = "8411a7a8-dad3-4622-a18e-fcc18324c799";
const JFD_CULTURAL_DIVERSITY_ID = "31a31d1c-b9d7-45e1-842c-23232d66cd47";
const JFD_EVENTS_DECISIONS_ID = "1f941088-b185-4159-865c-472df81247b2";
const JFD_RTP_ID = "eea66053-7579-481a-bb8d-2f3959b59974";
const JFD_CID_ID = "10e9728f-d61c-4317-be4f-7d52d6bae6f4";

const MODINFO_ACTION_TAGS = [
	"UpdateDatabase",
	"UpdateXML",
	"UpdateText",
	"UpdateAudio",
	"UpdateIcons",
	"ImportFiles",
	"ImportIntoVFS",
	"ReloadLandmarkSystem",
	"ReloadStrategicViewSystem",
	"ReloadUnitSystem",
	"ReloadUnitMemberSystem",
	"ReloadGameData",
	"ModLua",
	"Lua",
	"InGameUIAddin",
	"FrontEndUIAddin",
	"EntryPoint",
];

const DLL_TEMPLATE_BLOCKS = [
	{
		id: "community-patch-reference",
		title: "Optional Community Patch reference",
		copy: "Use when the mod can run without CP, but should advertise that it understands the CP path.",
		xml: `<References>\n\t<Mod id="${COMMUNITY_PATCH_SHARED_ID}" minversion="0" maxversion="999" title="Community Patch" />\n</References>`,
	},
	{
		id: "vmc-dependency",
		title: "Required VMC dependency",
		copy: "Use when the mod should refuse to load without Various Mod Components.",
		xml: `<Dependencies>\n\t<Mod id="${COMMUNITY_PATCH_SHARED_ID}" minversion="72" maxversion="999" title="Various Mod Components" />\n</Dependencies>`,
	},
	{
		id: "cbp-reference",
		title: "Optional Community Balance Patch reference",
		copy: "Use when your mod supports Vox Populi but can run without it.",
		xml: `<References>\n\t<Mod id="${COMMUNITY_BALANCE_PATCH_ID}" minversion="0" maxversion="999" title="Community Balance Patch" />\n</References>`,
	},
];

const ECOSYSTEM_LABELS = {
	communityPatch: "Community Patch",
	vmc: "Various Mod Components",
	voxPopuli: "Vox Populi / CBP",
	sharedDll: "Custom DLL (CP / VMC family)",
	jfd: "JFD ecosystem",
};

export function analyzeModDoctorRecords(records) {
	const normalizedRecords = (records || []).map((record) => ({
		...record,
		path: normalizeDoctorPath(record.path || record.name || ""),
		lowerPath: normalizeDoctorPath(record.path || record.name || "").toLowerCase(),
		text: String(record.text || ""),
	}));

	const packages = buildPackages(normalizedRecords);
	const packageAnalyses = packages.map((pkg) => analyzePackage(pkg));
	const projectPackages = packageAnalyses.filter((pkg) => pkg.records.some((record) => !LOG_FILE_NAMES.has(baseName(record.lowerPath))));
	const globalTouchedTables = mergeTouchedTables(packageAnalyses.map((pkg) => pkg.touchedTables));
	const packageNameByPath = buildPackageNameByPath(packageAnalyses);
	const logRecords = normalizedRecords.filter((record) => LOG_FILE_NAMES.has(baseName(record.lowerPath)));
	const projectRecords = normalizedRecords.filter((record) => !LOG_FILE_NAMES.has(baseName(record.lowerPath)));
	const allIssues = collectLogIssues(logRecords, projectRecords, globalTouchedTables, packageNameByPath);
	const allDuplicateTypes = packageAnalyses.flatMap((pkg) => pkg.duplicateTypes);
	const allOverrides = packageAnalyses.flatMap((pkg) => pkg.riskyOverrides);
	const allEcosystemNotes = packageAnalyses.flatMap((pkg) => pkg.ecosystemNotes);
	const allDllFindings = packageAnalyses.flatMap((pkg) => pkg.dllFindings);
	const allUnwiredFiles = packageAnalyses.flatMap((pkg) => pkg.unwiredFiles);
	const allListedOnlyFiles = packageAnalyses.flatMap((pkg) => pkg.listedOnlyFiles);
	const allMissingProjectFiles = packageAnalyses.flatMap((pkg) => pkg.missingProjectFiles);
	const allWeakLuaBindings = packageAnalyses.flatMap((pkg) => pkg.weakLuaBindings);
	const allActionOrderIssues = packageAnalyses.flatMap((pkg) => pkg.actionOrderIssues);
	const allMissingTextKeys = packageAnalyses.flatMap((pkg) => pkg.missingTextKeys);
	const allArtAudioIssues = packageAnalyses.flatMap((pkg) => pkg.artAudioIssues);
	const allModinfoReasoning = packageAnalyses.flatMap((pkg) => pkg.modinfoReasoning);
	const allDetectedEcosystems = mergeEcosystemEvidence(packageAnalyses.flatMap((pkg) => pkg.detectedEcosystems));
	const modpackCollisions = buildModpackCollisions(packageAnalyses);
	const rootCauses = buildLikelyRootCauses({
		logIssues: allIssues,
		riskyOverrides: allOverrides,
		missingProjectFiles: allMissingProjectFiles,
		actionOrderIssues: allActionOrderIssues,
		artAudioIssues: allArtAudioIssues,
		modinfoReasoning: allModinfoReasoning,
	});

	return {
		overview: {
			totalFiles: normalizedRecords.length,
			modinfoFiles: normalizedRecords.filter((record) => record.lowerPath.endsWith(".modinfo")).length,
			sqlFiles: normalizedRecords.filter((record) => record.lowerPath.endsWith(".sql")).length,
			xmlFiles: normalizedRecords.filter((record) => record.lowerPath.endsWith(".xml")).length,
			luaFiles: normalizedRecords.filter((record) => record.lowerPath.endsWith(".lua")).length,
			logFiles: normalizedRecords.filter((record) => LOG_FILE_NAMES.has(baseName(record.lowerPath))).length,
			packageCount: projectPackages.length,
			priorityChecks: buildPriorityChecks({
				issues: allIssues,
				riskyOverrides: allOverrides,
				unwiredFiles: allUnwiredFiles,
				listedOnlyFiles: allListedOnlyFiles,
				missingProjectFiles: allMissingProjectFiles,
				weakLuaBindings: allWeakLuaBindings,
				actionOrderIssues: allActionOrderIssues,
				missingTextKeys: allMissingTextKeys,
				artAudioIssues: allArtAudioIssues,
				modinfoReasoning: allModinfoReasoning,
				modpackCollisions,
			}),
			rootCauses,
			packages: projectPackages.map((pkg) => ({
				name: pkg.name,
				rootPath: pkg.rootPath,
				modTitles: pkg.modTitles,
				totalFiles: pkg.records.length,
				modinfoFiles: pkg.modinfoRecords.length,
				sqlFiles: pkg.sqlRecords.length,
				xmlFiles: pkg.xmlRecords.length,
				luaFiles: pkg.luaRecords.length,
				logFiles: pkg.logRecords.length,
				detectedEcosystems: pkg.detectedEcosystems,
			})),
			detectedEcosystems: allDetectedEcosystems,
		},
		logTriage: {
			issues: allIssues.sort((left, right) => severityRank(right.severity) - severityRank(left.severity) || right.count - left.count),
			logCount: logRecords.length,
			logNames: unique(logRecords.map((record) => baseName(record.lowerPath))),
		},
		compatibility: {
			duplicateTypes: allDuplicateTypes,
			riskyOverrides: allOverrides,
			guardWarnings: allOverrides.filter((entry) => entry.needsGuard),
			ecosystemNotes: allEcosystemNotes,
			modpackCollisions,
			unwiredFiles: allUnwiredFiles,
			listedOnlyFiles: allListedOnlyFiles,
			missingProjectFiles: allMissingProjectFiles,
			weakLuaBindings: allWeakLuaBindings,
			actionOrderIssues: allActionOrderIssues,
			missingTextKeys: allMissingTextKeys,
			artAudioIssues: allArtAudioIssues,
			modinfoReasoning: allModinfoReasoning,
		},
		dll: {
			findings: allDllFindings,
			templates: DLL_TEMPLATE_BLOCKS,
			helperNotes: [
				"Use <References> when CP, CBP, or VMC support is optional.",
				"Use <Dependencies> only when the mod should refuse to load without the DLL mod present.",
				"If Lua behavior changes under CP, VMC, or VP, add an active mod safety check before the special path runs.",
			],
		},
	};
}

function analyzePackage(pkg) {
	const modinfoRelations = pkg.modinfoRecords.flatMap((record) => parseModinfoRelationships(record.text, record.path));
	const manifests = pkg.modinfoRecords.map((record) => parseManifestWiring(record.text, record.path));
	const modinfoActionEntries = manifests.flatMap((manifest) => manifest.actions);
	const listedFiles = manifests.flatMap((manifest) => manifest.files);
	const wiredActions = manifests.flatMap((manifest) => [...manifest.actions, ...manifest.uiCompanions]);
	const modinfoListedPaths = uniqueByKey(listedFiles, (entry) => entry.path.toLowerCase()).map((entry) => entry.path);
	const vfsPaths = new Set([
		...listedFiles.filter((file) => file.imported),
		...modinfoActionEntries.filter((entry) => entry.mode === "import"),
	].map((entry) => entry.path.toLowerCase()));
	const modinfoLoadPaths = unique([...vfsPaths, ...wiredActions.map((entry) => entry.path)]);
	const touchedTables = collectTouchedTables(pkg.sqlRecords, pkg.xmlRecords);
	const typeDefinitions = collectTypeDefinitions(pkg.sqlRecords, pkg.xmlRecords);
	const textTagDefinitions = collectTextTagDefinitions(pkg.sqlRecords, pkg.xmlRecords);
	const unwiredFiles = collectUnwiredFiles(pkg, [...modinfoLoadPaths, ...modinfoListedPaths]).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const listedOnlyFiles = collectListedOnlyFiles(pkg, modinfoListedPaths, modinfoLoadPaths).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const missingProjectFiles = collectMissingProjectFiles(pkg, modinfoActionEntries, modinfoListedPaths).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const weakLuaBindings = collectWeakLuaBindings(pkg, wiredActions, modinfoListedPaths, vfsPaths).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const actionOrderIssues = collectActionOrderIssues(pkg, modinfoActionEntries).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const modinfoReasoning = [...manifests.flatMap((manifest) => manifest.repeatedUpdates), ...collectModinfoReasoning(pkg, modinfoActionEntries, modinfoListedPaths, vfsPaths)].map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const missingTextKeys = collectMissingTextKeys(pkg, textTagDefinitions).map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const duplicateTypes = [...typeDefinitions.values()]
		.filter((entries) => entries.length > 1)
		.map((entries) => ({
			type: entries[0].type,
			table: entries[0].table,
			count: entries.length,
			packageName: pkg.name,
			entries,
		}))
		.sort((left, right) => right.count - left.count || left.type.localeCompare(right.type));
	const riskyOverrides = [...collectSqlOverrides(pkg.sqlRecords), ...collectXmlOverrides(pkg.xmlRecords)].map((entry) => ({
		...entry,
		packageName: pkg.name,
	}));
	const ecosystemRelations = modinfoRelations.map((relation) => ({ ...relation, key: ecosystemRelationKey(relation) })).filter((relation) => relation.key);
	const detectedEcosystems = mergeEcosystemEvidence([
		...detectEcosystems(pkg.records),
		...ecosystemRelations.filter((relation) => !/^blocks$/i.test(relation.section)).map(({ key, path }) => ({ key, files: [path] })),
	]);
	const logIssues = collectLogIssues(pkg.logRecords, pkg.records, touchedTables).map((issue) => ({
		...issue,
		packageName: pkg.name,
	}));
	const artAudioIssues = collectArtAudioIssues({
		packageName: pkg.name,
		sqlRecords: pkg.sqlRecords,
		xmlRecords: pkg.xmlRecords,
		logIssues,
	});
	const ecosystemNotes = buildEcosystemNotes({
		packageName: pkg.name,
		detectedEcosystems,
		ecosystemRelations,
		hasManifest: pkg.modinfoRecords.length > 0,
	});
	const dllFindings = buildDllFindings({
		packageName: pkg.name,
		detectedEcosystems,
		ecosystemRelations,
	});

	return {
		...pkg,
		modinfoRelations,
		modinfoActionEntries,
		modinfoLoadPaths,
		modinfoListedPaths,
		touchedTables,
		textTagDefinitions,
		unwiredFiles,
		listedOnlyFiles,
		missingProjectFiles,
		weakLuaBindings,
		actionOrderIssues,
		modinfoReasoning,
		missingTextKeys,
		duplicateTypes,
		riskyOverrides,
		detectedEcosystems,
		logIssues,
		artAudioIssues,
		ecosystemNotes,
		dllFindings,
		typeDefinitions,
	};
}

function buildPackages(records) {
	const modinfoRoots = records
		.filter((record) => record.lowerPath.endsWith(".modinfo"))
		.map((record) => directoryName(record.path))
		.sort((left, right) => right.length - left.length);

	const packageMap = new Map();
	for (const record of records) {
		const rootPath = findPackageRoot(record.path, modinfoRoots);
		const existing = packageMap.get(rootPath) || {
			name: baseName(rootPath) || "Root Upload",
			rootPath,
			records: [],
		};
		existing.records.push(record);
		packageMap.set(rootPath, existing);
	}

	return [...packageMap.values()]
		.map((pkg) => {
			const modinfoRecords = pkg.records.filter((record) => record.lowerPath.endsWith(".modinfo"));
			const modTitles = unique(modinfoRecords.map((record) => parseModinfoDisplayName(record.text, record.path)).filter(Boolean));
			return {
				...pkg,
				name: modTitles[0] || pkg.name,
				modTitles,
				modinfoRecords,
				sqlRecords: pkg.records.filter((record) => record.lowerPath.endsWith(".sql")),
				xmlRecords: pkg.records.filter((record) => record.lowerPath.endsWith(".xml")),
				luaRecords: pkg.records.filter((record) => record.lowerPath.endsWith(".lua")),
				logRecords: pkg.records.filter((record) => LOG_FILE_NAMES.has(baseName(record.lowerPath))),
			};
		})
		.sort((left, right) => left.name.localeCompare(right.name));
}

function mergeTouchedTables(touchedMaps) {
	const merged = new Map();
	for (const touchedMap of touchedMaps || []) {
		for (const [table, paths] of touchedMap?.entries?.() || []) {
			for (const path of paths || []) {
				pushToMapArray(merged, table, path);
			}
		}
	}
	return merged;
}

function buildPackageNameByPath(packageAnalyses) {
	const packageNameByPath = new Map();
	for (const pkg of packageAnalyses || []) {
		for (const record of pkg.records || []) {
			if (LOG_FILE_NAMES.has(baseName(record.lowerPath || ""))) {
				continue;
			}
			packageNameByPath.set(String(record.lowerPath || "").toLowerCase(), pkg.name);
		}
	}
	return packageNameByPath;
}

function findPackageRoot(path, modinfoRoots) {
	for (const root of modinfoRoots) {
		if (!root || path.toLowerCase().startsWith(`${root.toLowerCase()}/`)) {
			return root;
		}
	}
	const first = String(path || "").split("/")[0] || "";
	return first || "Root Upload";
}

function mergeEcosystemEvidence(entries) {
	const hits = new Map();
	for (const { key, files } of entries) {
		if (!hits.has(key)) hits.set(key, new Set());
		for (const path of files) hits.get(key).add(path);
	}
	return Array.from(hits, ([key, files]) => ({ key, label: ECOSYSTEM_LABELS[key], files: [...files].sort() }));
}

function ecosystemRelationKey(relation) {
	const id = relation.id.toLowerCase();
	const title = relation.title.trim().replace(/^\(\d+\)\s*|^DLL\s*-\s*/i, "");
	if (id === COMMUNITY_BALANCE_PATCH_ID) return "voxPopuli";
	if ([JFD_CULTURAL_DIVERSITY_ID, JFD_EVENTS_DECISIONS_ID, JFD_RTP_ID, JFD_CID_ID].includes(id)) return "jfd";
	const vmcTitle = /^(?:various mod components|VMC)$/i.test(title);
	const cpTitle = /^community patch$/i.test(title);
	if (id === COMMUNITY_PATCH_SHARED_ID) {
		if (vmcTitle) return "vmc";
		if (cpTitle) return "communityPatch";
		return Number(relation.minversion) >= 72 ? "vmc" : "sharedDll";
	}
	if (/^(?:vox populi|community balance patch|CBP)$/i.test(title)) return "voxPopuli";
	if (vmcTitle) return "vmc";
	if (cpTitle) return "communityPatch";
	if (/^(?:JFD(?:'s)?\s+)?(?:rise to power|cultural diversity|cities in development)$/i.test(title)) return "jfd";
	return "";
}

function ecosystemTableKey(table) {
	if (/^CustomModOptions$/i.test(table)) return "sharedDll";
	if (/^CommunityBalancePatch$/i.test(table)) return "voxPopuli";
	if (/^(?:Civilization_JFD_(?:CultureTypes|Governments|ColonialCityNames)|JFD_GlobalUserSettings)$/i.test(table)) return "jfd";
	return "";
}

function detectEcosystems(records) {
	const evidence = [];
	for (const { lowerPath, path, text } of records) {
		const keys = new Set();
		if (lowerPath.endsWith(".sql")) {
			// Mask literals as well as comments: localization rows can contain sample SQL.
			const sql = text.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/g,
				(token) => /^"\w+"$/.test(token) ? token : " ");
			for (const match of sql.matchAll(/\b(?:INTO|UPDATE(?:\s+OR\s+\w+)?|FROM|JOIN)\s+["\[]?(\w+)/gi)) {
				keys.add(ecosystemTableKey(match[1]));
			}
		} else if (lowerPath.endsWith(".xml")) {
			const xml = text.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, "");
			for (const match of xml.matchAll(/<([\w]+)\b([^<>]*)>/g)) {
				keys.add(ecosystemTableKey(match[1]));
				if (/^(?:Insert|Update|Delete|Table)$/i.test(match[1])) {
					keys.add(ecosystemTableKey(match[2].match(/\btable\s*=\s*["'](\w+)["']/i)?.[1] || ""));
				}
			}
		} else if (lowerPath.endsWith(".lua")) {
			const lua = text.replace(/(?:--)?\[(=*)\[[\s\S]*?\]\1\]|--[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,
				(token) => /^["'][\da-f-]{36}["']$/i.test(token) ? token : " ");
			if (/\bGame_IsCPActive\s*\(/i.test(lua)) keys.add("communityPatch");
			if (/\bGame_IsVMCActive\s*\(/i.test(lua)) keys.add("vmc");
			if (/\bGame\.IsCustomModOption\s*\(/.test(lua)) keys.add("sharedDll");
			for (const match of lua.matchAll(/(?:\bisModActive\s*\(\s*|\.ID\s*==\s*)["']([\da-f-]{36})["']/gi)) {
				keys.add(ecosystemRelationKey({ id: match[1], title: "", minversion: "" }));
			}
			for (const match of lua.matchAll(/\bGameInfo\s*\.\s*(\w+)/g)) keys.add(ecosystemTableKey(match[1]));
		}
		for (const key of keys) {
			if (key) evidence.push({ key, files: [path] });
		}
	}
	return evidence;
}

function parseModinfoDisplayName(text, path) {
	const explicitName = String(text || "")
		.match(/<Name>\s*([^<]+?)\s*<\/Name>/i)?.[1]
		?.trim();
	if (explicitName) {
		return explicitName;
	}
	const titleAttr = String(text || "")
		.match(/\btitle="([^"]+)"/i)?.[1]
		?.trim();
	if (titleAttr) {
		return titleAttr;
	}
	return baseName(path)
		.replace(/\.modinfo$/i, "")
		.trim();
}

function parseModinfoRelationships(text, path) {
	const relationships = [];
	text = text.replace(/<!--[\s\S]*?-->/g, "");
	const sectionPattern = /<(Dependencies|References|Blocks)\b[^>]*?(?<!\/)>([\s\S]*?)<\/\1>/gi;
	let sectionMatch = sectionPattern.exec(text);
	while (sectionMatch) {
		const section = String(sectionMatch[1] || "");
		const body = String(sectionMatch[2] || "");
		const modPattern = /<Mod\b([^>]*)\/?>/gi;
		let modMatch = modPattern.exec(body);
		while (modMatch) {
			const attrs = parseXmlAttributes(modMatch[1] || "");
			relationships.push({
				section,
				path,
				id: attrs.id || "",
				title: attrs.title || "",
				minversion: attrs.minversion || "",
				maxversion: attrs.maxversion || "",
			});
			modMatch = modPattern.exec(body);
		}
		sectionMatch = sectionPattern.exec(text);
	}
	return relationships;
}

// Only inspect path-bearing manifest sections. In particular, reload properties
// are flags and an EntryPoint's Name and Description are not filenames.
function* modinfoElements(xml, names, offset = 0) {
	const pattern = new RegExp(String.raw`<(${names})\b((?:[^>"']|"[^"]*"|'[^']*')*?)(?:\s*/>|>([\s\S]*?)</\1\s*>)`, "gi");
	for (const match of xml.matchAll(pattern)) {
		const start = offset + match.index;
		yield { tagName: match[1], attrs: parseXmlAttributes(match[2]), body: match[3] || "", start, bodyStart: start + 2 + match[1].length + match[2].length };
	}
}

function parseManifestWiring(text, modinfoPath) {
	const actions = [];
	const files = [];
	const uiContextPaths = new Set();
	const activationUpdates = new Map();
	const lineAt = sourceLineLookup(text);
	const xml = text.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\r\n]/g, " "));
	for (const section of modinfoElements(xml, "Files|Actions|EntryPoints")) {
		if (section.tagName.toLowerCase() === "files") {
			for (const { attrs, body } of modinfoElements(section.body, "File")) {
				const path = resolveModinfoRelativePath(body.trim() || attrs.file || attrs.path, modinfoPath);
				if (path) files.push({ path, imported: /^(?:1|true)$/i.test(attrs.import || "") });
			}
			continue;
		}
		const tags = section.tagName.toLowerCase() === "entrypoints" ? "EntryPoint" : MODINFO_ACTION_TAGS.join("|");
		const activations = [...modinfoElements(section.body, "OnModActivated", section.bodyStart)];
		for (const { tagName, attrs, body, start } of modinfoElements(section.body, tags, section.bodyStart)) {
			const mode = actionModeForTag(tagName);
			const targets = attrs.file || attrs.path ? [attrs.file || attrs.path]
				: mode === "entry" ? []
				: body.includes("<") ? Array.from(modinfoElements(body, "File"), (file) => file.body.trim() || file.attrs.file || file.attrs.path)
				: [body];
			for (const target of targets) {
				const path = resolveModinfoRelativePath(target, modinfoPath);
				if (!path) continue;
				const location = { path: modinfoPath, line: lineAt(start) };
				actions.push({ tagName, mode, path, location });
				if (/^UpdateDatabase$/i.test(tagName) && activations.some((event) => start >= event.bodyStart && start < event.bodyStart + event.body.length)) {
					const key = path.toLowerCase();
					if (!activationUpdates.has(key)) activationUpdates.set(key, { path, locations: [] });
					activationUpdates.get(key).locations.push(location);
				}
				if (mode === "entry" && /^(?:InGame|FrontEnd)UIAddin$/i.test(attrs.type) && /\.(?:xml|lua)$/i.test(path)) {
					// LoadNewContext receives the addin path without its extension.
					uiContextPaths.add(path.toLowerCase().replace(/\.(xml|lua)$/, (_, ext) => ext === "xml" ? ".lua" : ".xml"));
				}
			}
		}
	}
	const uiCompanions = files.filter((file) => uiContextPaths.has(file.path.toLowerCase())).map(({ path }) => ({ mode: "ui", path }));
	const repeatedUpdates = [...activationUpdates.values()].filter((item) => item.locations.length > 1).map(({ path, locations }) => ({
		path: modinfoPath, kind: "Modinfo", severity: "high", locations,
		summary: `${path.slice(modinfoPath.lastIndexOf("/") + 1)} is scheduled ${locations.length} times in OnModActivated.`,
		advice: "Keep one UpdateDatabase action for this file so its rows are not applied twice.",
	}));
	return { actions, files, uiCompanions, repeatedUpdates };
}

function resolveModinfoRelativePath(target, modinfoPath) {
	const parts = [];
	for (const part of normalizeDoctorPath(decodeXmlText(target).trim()).split("/")) {
		if (!part || part === ".") continue;
		if (part === "..") {
			if (parts.length && parts.at(-1) !== "..") parts.pop();
			else parts.push(".."); // Preserve out-of-package references as missing.
		} else {
			parts.push(part);
		}
	}
	return parts.length ? [directoryName(modinfoPath), ...parts].filter(Boolean).join("/") : "";
}

function collectUnwiredFiles(pkg, referencedPaths) {
	if (!pkg.modinfoRecords.length) {
		return [];
	}
	const referenced = new Set(referencedPaths.map((entry) => entry.toLowerCase()));
	return [...pkg.sqlRecords, ...pkg.xmlRecords, ...pkg.luaRecords]
		.filter((record) => !referenced.has(record.lowerPath))
		.map((record) => ({
			path: record.path,
			kind: record.lowerPath.endsWith(".sql") ? "SQL" : record.lowerPath.endsWith(".xml") ? "XML" : "Lua",
			severity: record.lowerPath.endsWith(".lua") ? "medium" : "high",
			summary: `${baseName(record.path)} does not appear to be referenced by the uploaded .modinfo actions.`,
		}));
}

function collectListedOnlyFiles(pkg, modinfoListedPaths, modinfoLoadPaths) {
	if (!pkg.modinfoRecords.length) {
		return [];
	}
	const loaded = new Set(modinfoLoadPaths.map((entry) => entry.toLowerCase()));
	const recordByPath = new Map(pkg.records.map((record) => [record.lowerPath, record]));
	return modinfoListedPaths
		.filter((path) => /\.(sql|xml|lua)$/i.test(path))
		.filter((path) => !loaded.has(path.toLowerCase()))
		.map((path) => recordByPath.get(path.toLowerCase()))
		.filter(Boolean)
		.map((record) => ({
			path: record.path,
			kind: record.lowerPath.endsWith(".sql") ? "SQL" : record.lowerPath.endsWith(".xml") ? "XML" : "Lua",
			severity: "low",
			summary: `${baseName(record.path)} is listed in .modinfo, but it does not look like it ever loads or runs.`,
		}));
}

function collectMissingProjectFiles(pkg, modinfoActionEntries, modinfoListedPaths) {
	const knownPaths = new Set(pkg.records.map((record) => record.lowerPath));
	const referencedPaths = uniqueByKey([...modinfoListedPaths, ...modinfoActionEntries.map((entry) => entry.path)], (path) => path.toLowerCase());
	return referencedPaths
		.filter((path) => !knownPaths.has(path.toLowerCase()))
		.map((path) => ({
			path,
			kind: baseName(path).match(/\.([^.]+)$/)?.[1].toUpperCase() || "File",
			severity: "medium",
			summary: `${baseName(path)} is named in .modinfo, but the file was not found in the uploaded folder.`,
		}));
}

function collectWeakLuaBindings(pkg, modinfoActionEntries, modinfoListedPaths, vfsPaths) {
	if (!pkg.luaRecords.length) {
		return [];
	}
	const bindingMap = new Map();
	for (const entry of modinfoActionEntries) {
		if (!entry.path.toLowerCase().endsWith(".lua")) {
			continue;
		}
		pushToMapArray(bindingMap, entry.path, entry.mode);
	}
	const listedSet = new Set(modinfoListedPaths.map((entry) => entry.toLowerCase()));
	return pkg.luaRecords
		.filter((record) => {
			const modes = bindingMap.get(record.lowerPath) || [];
			if (vfsPaths.has(record.lowerPath) || modes.some((mode) => ["gameplay", "ui", "entry"].includes(mode))) {
				return false;
			}
			return listedSet.has(record.lowerPath) || modes.length > 0;
		})
		.map((record) => ({
			path: record.path,
			kind: "Lua",
			severity: "low",
			summary: `${baseName(record.path)} is present in .modinfo, but it does not look attached to gameplay, UI, or an entry point.`,
		}));
}

function collectActionOrderIssues(pkg, modinfoActionEntries) {
	if (!pkg.modinfoRecords.length || !modinfoActionEntries.length) {
		return [];
	}
	const issues = [];
	const actionEntries = modinfoActionEntries.filter((entry) => entry.mode === "data" && /\.(sql|xml)$/i.test(entry.path));
	const firstTextIndex = actionEntries.findIndex((entry) => entry.tagName === "UpdateText");
	const firstDataIndex = actionEntries.findIndex((entry) => ["UpdateDatabase", "UpdateXML", "ReloadGameData"].includes(entry.tagName));
	if (firstTextIndex >= 0 && (firstDataIndex < 0 || firstTextIndex < firstDataIndex)) {
		issues.push({
			path: actionEntries[firstTextIndex].path,
			kind: "Order",
			severity: "low",
			summary: `${baseName(actionEntries[firstTextIndex].path)} loads text before the main data files seem to load.`,
		});
	}

	const baseDataIndices = actionEntries
		.map((entry, index) => ({ entry, index }))
		.filter(({ entry }) => ["UpdateDatabase", "UpdateXML", "ReloadGameData"].includes(entry.tagName) && !isCompatibilityPath(entry.path));
	const firstBaseDataIndex = baseDataIndices.length ? baseDataIndices[0].index : -1;

	for (const { entry, index } of actionEntries.map((entry, index) => ({ entry, index }))) {
		if (!isCompatibilityPath(entry.path)) {
			continue;
		}
		if (firstBaseDataIndex >= 0 && index < firstBaseDataIndex) {
			issues.push({
				path: entry.path,
				kind: "Order",
				severity: "medium",
				summary: `${baseName(entry.path)} looks like a compatibility file, but it seems to load before the base data files.`,
			});
		}
	}

	return uniqueByKey(issues, (entry) => `${entry.kind}|${entry.path}|${entry.summary}`);
}

function collectModinfoReasoning(pkg, modinfoActionEntries, modinfoListedPaths, vfsPaths) {
	const issues = [];
	const actionByPath = new Map();
	for (const entry of modinfoActionEntries) {
		pushToMapArray(actionByPath, entry.path.toLowerCase(), entry);
	}

	for (const record of [...pkg.sqlRecords, ...pkg.xmlRecords, ...pkg.luaRecords]) {
		const entries = actionByPath.get(record.lowerPath) || [];
		const dataAction = entries.find((entry) => entry.mode === "data");
		const scriptAction = entries.find((entry) => ["gameplay", "ui", "entry"].includes(entry.mode));
		const databaseFile = record.lowerPath.endsWith(".sql") || (record.lowerPath.endsWith(".xml") && /<GameData\b/i.test(record.text));
		const updateDatabase = entries.find((entry) => /^UpdateDatabase$/i.test(entry.tagName));
		if (updateDatabase && record.lowerPath.endsWith(".xml") && /^\s*<Context(?=[\s/>])/i.test(record.text.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, ""))) {
			issues.push({
				path: record.path, kind: "Modinfo", severity: "high", locations: [updateDatabase.location],
				summary: `${baseName(record.path)} is a UI layout, not database XML.`,
				advice: "Remove its UpdateDatabase action. Load the layout through its UI context, or use an InGameUIAddin entry point for a new in-game screen.",
			});
		}
		if (record.lowerPath.endsWith(".lua") && dataAction) {
			issues.push({
				path: record.path,
				kind: "Modinfo",
				severity: "medium",
				summary: `${baseName(record.path)} is Lua, but it is loaded through ${dataAction.tagName}.`,
			});
		}
		if (databaseFile && scriptAction) {
			issues.push({
				path: record.path,
				kind: "Modinfo",
				severity: "high",
				summary: `${baseName(record.path)} is database content, but it is wired through ${scriptAction.tagName}.`,
			});
		}
		if (databaseFile && !dataAction && vfsPaths.has(record.lowerPath)) {
			issues.push({
				path: record.path,
				kind: "Modinfo",
				severity: "low",
				summary: `${baseName(record.path)} is imported into VFS. Import alone does not apply database changes.`,
			});
		}
	}

	const listedSet = new Set(modinfoListedPaths.map((entry) => entry.toLowerCase()));
	for (const record of pkg.records) {
		if (!listedSet.has(record.lowerPath)) {
			continue;
		}
		if (!/\.(dds|gr2|fxsxml|ftsxml|fsmxml|ggxml|dge|ogg|wav|mp3|bnk)$/i.test(record.lowerPath)) {
			continue;
		}
		if (vfsPaths.has(record.lowerPath)) {
			continue;
		}
		issues.push({
			path: record.path,
			kind: "Modinfo",
			severity: "low",
			summary: `${baseName(record.path)} is listed in .modinfo, but it does not look imported into VFS.`,
		});
	}

	return uniqueByKey(issues, (entry) => `${entry.path}|${entry.summary}`);
}

function collectArtAudioIssues({ packageName, sqlRecords, xmlRecords, logIssues }) {
	const issues = [
		...collectStrategicViewDataIssues(sqlRecords, xmlRecords).map((entry) => ({ ...entry, packageName })),
		...collectIconAtlasIssues(sqlRecords, xmlRecords).map((entry) => ({ ...entry, packageName })),
	];
	for (const issue of logIssues) {
		if (issue.kind === "Constraint failure" && /ArtDefine_StrategicView/i.test(issue.title)) {
			issues.push({
				kind: "Art",
				severity: "high",
				path: issue.relatedPaths?.[0] || "",
				summary: "Strategic view rows collide on StrategicViewType and TileType.",
				sourceLog: issue.logName, sourceGroup: issue.groupKey,
				detail: "At least one strategic view entry is being inserted more than once.",
				count: issue.count || 1,
			});
		}
		if (issue.kind === "Invalid reference" && /ArtDefine_Landmarks\.LayoutHandler\b/i.test(issue.title) && /does not exist in ArtDefine_LandmarkTypes\b/i.test(issue.excerpt)) {
			const missingValue = issue.excerpt.match(/"([^"]+)"/)?.[1] || "";
			issues.push({
				kind: "Art",
				severity: "high",
				path: issue.relatedPaths?.[0] || "",
				summary: `ArtDefine_Landmarks points at a missing landmark type${missingValue ? `: ${missingValue}` : ""}.`,
				sourceLog: issue.logName, sourceGroup: issue.groupKey,
				detail: "A landmark row uses a LayoutHandler value that is not present in ArtDefine_LandmarkTypes.",
				count: issue.count || 1,
			});
		}
		if (issue.kind === "Missing entry" && /^Missing entry: UNIT_/i.test(issue.title) && /\bUnitGameplay2DScripts\b/i.test(issue.excerpt)) {
			issues.push({
				kind: "Audio",
				severity: "medium",
				path: issue.relatedPaths?.[0] || "",
				summary: `${issue.title} in UnitGameplay2DScripts.`,
				sourceLog: issue.logName, sourceGroup: issue.groupKey,
				detail: "A unit is missing a UnitGameplay2DScripts entry. This often shows up as a validation problem during XML checks.",
				count: issue.count || 1,
			});
		}
	}
	return uniqueByKey(issues, (entry) => `${entry.kind}|${entry.summary}|${entry.path}`);
}

function collectStrategicViewDataIssues(sqlRecords, xmlRecords) {
	const byKey = new Map();
	for (const [records, readEntries] of [[sqlRecords, strategicViewSqlEntries], [xmlRecords, strategicViewXmlEntries]]) {
		for (const record of records) {
			const lineAt = sourceLineLookup(record.text);
			for (const entry of readEntries(record.text)) {
				const pair = JSON.stringify([entry.strategicViewType, entry.tileType]);
				const locations = byKey.get(pair) || [];
				locations.push({ path: record.path, line: lineAt(entry.offset) });
				byKey.set(pair, locations);
			}
		}
	}

	return [...byKey.entries()]
		.filter(([, locations]) => locations.length > 1)
		.map(([pair, locations]) => {
			const [strategicViewType, tileType] = JSON.parse(pair);
			return {
				kind: "Art",
				severity: "medium",
				path: locations[0].path,
				summary: `Strategic view key ${strategicViewType} / ${tileType} appears more than once.`,
				detail: locations.map(({ path, line }) => `${path}:${line}`).join(" | "),
				count: locations.length,
				locations,
			};
		});
}

function sourceLineLookup(text) {
	const starts = [0];
	for (const match of text.matchAll(/\r\n|\r|\n/g)) starts.push(match.index + match[0].length);
	return (offset) => {
		let low = 0;
		let high = starts.length;
		while (low + 1 < high) {
			const middle = (low + high) >>> 1;
			if (starts[middle] <= offset) low = middle;
			else high = middle;
		}
		return low + 1;
	};
}

function* strategicViewSqlEntries(text) {
	for (const { code, start } of splitSqlStatementsWithOffsets(text)) {
		const parsed = parseInsertStatement(code);
		if (!parsed || parsed.table.toLowerCase() !== "artdefine_strategicview") continue;
		const typeIndex = parsed.columns.indexOf("strategicviewtype");
		const tileIndex = parsed.columns.indexOf("tiletype");
		if (typeIndex < 0 || tileIndex < 0) continue;
		for (const [index, row] of parsed.rows.entries()) {
			const strategicViewType = sqlLiteralText(row[typeIndex]);
			const tileType = sqlLiteralText(row[tileIndex]);
			if (strategicViewType !== null && tileType !== null && Number.isInteger(parsed.rowOffsets[index])) {
				yield { strategicViewType, tileType, offset: start + parsed.rowOffsets[index] };
			}
		}
	}
}

function sqlLiteralText(value) {
	const match = /^N?'((?:[^']|'')*)'(?:\s+AS\s+\w+)?\s*;?$/i.exec(String(value ?? "").trim());
	return match ? match[1].replace(/''/g, "'") : null;
}

function* strategicViewXmlEntries(text) {
	for (const { table, fields, offset } of iterateGameDataRows(text)) {
		if (table.toLowerCase() !== "artdefine_strategicview") continue;
		if (fields.strategicviewtype !== undefined && fields.tiletype !== undefined) {
			yield { strategicViewType: fields.strategicviewtype, tileType: fields.tiletype, offset };
		}
	}
}

function collectIconAtlasIssues(sqlRecords, xmlRecords) {
	const referenced = new Map();
	const defined = new Set();
	function reference(atlas, path) {
		if (!referenced.has(atlas)) referenced.set(atlas, new Set());
		referenced.get(atlas).add(path);
	}

	for (const record of xmlRecords) {
		const xml = record.text.replace(/<!--[\s\S]*?-->/g, "");
		for (const match of xml.matchAll(/\bIconAtlas\s*=\s*["']([^"']+)["']|<IconAtlas>\s*([^<]+?)\s*<\/IconAtlas>/gi)) {
			reference(match[1] || match[2], record.path);
		}
		for (const [, rows] of xml.matchAll(/<IconTextureAtlases\b[^>]*>([\s\S]*?)<\/IconTextureAtlases>/gi)) {
			for (const match of rows.matchAll(/\bAtlas\s*=\s*["']([^"']+)["']|<Atlas>\s*([^<]+?)\s*<\/Atlas>/gi)) {
				defined.add(match[1] || match[2]);
			}
		}
	}

	for (const record of sqlRecords) {
		for (const statement of splitSqlStatements(record.text)) {
			const parsed = parseInsertStatement(statement);
			if (!parsed) {
				continue;
			}
			if (parsed.table.toLowerCase() === "icontextureatlases") {
				const atlasIndex = parsed.columns.indexOf("atlas");
				if (atlasIndex >= 0) {
					for (const row of parsed.rows) {
						const atlas = unwrapSqlString(row[atlasIndex]);
						if (atlas) {
							defined.add(atlas);
						}
					}
				}
			}
			const iconAtlasIndex = parsed.columns.indexOf("iconatlas");
			if (iconAtlasIndex >= 0) {
				for (const row of parsed.rows) {
					const atlas = unwrapSqlString(row[iconAtlasIndex]);
					if (atlas) {
						reference(atlas, record.path);
					}
				}
			}
		}
	}

	return [...referenced.entries()]
		.filter(([atlas]) => !defined.has(atlas) && !stockAtlases.has(atlas))
		.map(([atlas, paths]) => ({
			kind: "Art",
			severity: "low",
			path: [...paths][0],
			summary: `Icon atlas ${atlas} was not found in this package or the stock atlas index. Check whether a dependency supplies it.`,
			detail: [...paths].join(" | "),
			count: paths.size,
		}));
}

function isCompatibilityPath(path) {
	return /(?:^|\/)(?:compat|compatibility|cp|cbp|vp|vox[ _-]?populi|vmc|jfd)(?:\/|[_-])/i.test(String(path || ""));
}

function actionModeForTag(tagName) {
	const value = String(tagName || "").toLowerCase();
	if (value === "modlua" || value === "lua") {
		return "gameplay";
	}
	if (value === "ingameuiaddin" || value === "frontenduiaddin") {
		return "ui";
	}
	if (value === "entrypoint") {
		return "entry";
	}
	if (value === "importfiles" || value === "importintovfs") {
		return "import";
	}
	return "data";
}

function parseXmlAttributes(source) {
	const attrs = {};
	const attrPattern = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
	let match = attrPattern.exec(source);
	while (match) {
		attrs[match[1].toLowerCase()] = match[2] ?? match[3];
		match = attrPattern.exec(source);
	}
	return attrs;
}

function collectTextTagDefinitions(sqlRecords, xmlRecords) {
	const tags = new Set();
	for (const record of xmlRecords) {
		const tagPattern = /\bTag\s*=\s*"(TXT_KEY_[A-Z0-9_]+)"/g;
		let match = tagPattern.exec(record.text);
		while (match) {
			tags.add(match[1]);
			match = tagPattern.exec(record.text);
		}
	}

	for (const record of sqlRecords) {
		for (const statement of splitSqlStatements(record.text)) {
			const parsed = parseInsertStatement(statement);
			if (!parsed) {
				continue;
			}
			if (!/^language_/i.test(parsed.table)) {
				continue;
			}
			const tagIndex = parsed.columns.indexOf("tag");
			if (tagIndex < 0) {
				continue;
			}
			for (const row of parsed.rows) {
				const tag = unwrapSqlString(row[tagIndex]);
				if (/^TXT_KEY_[A-Z0-9_]+$/.test(tag)) {
					tags.add(tag);
				}
			}
		}
	}

	return tags;
}

function collectMissingTextKeys(pkg, textTagDefinitions) {
	const references = new Map();
	for (const record of [...pkg.sqlRecords, ...pkg.xmlRecords, ...pkg.luaRecords]) {
		const keyPattern = /\bTXT_KEY_[A-Z0-9_]+\b/g;
		let match = keyPattern.exec(record.text);
		while (match) {
			const key = String(match[0] || "");
			if (textTagDefinitions.has(key) || stockTextKeys.has(key)) {
				match = keyPattern.exec(record.text);
				continue;
			}
			if (!references.has(key)) references.set(key, new Set());
			references.get(key).add(record.path);
			match = keyPattern.exec(record.text);
		}
	}

	return [...references.entries()]
		.map(([key, paths]) => ({
			key,
			paths: [...paths],
			severity: "low",
			summary: `${key} is referenced, but no matching text entry was found in the uploaded files.`,
		}))
		.sort((left, right) => left.key.localeCompare(right.key));
}

function collectTouchedTables(sqlRecords, xmlRecords) {
	const touched = new Map();
	for (const record of sqlRecords) {
		for (const table of extractSqlTouchedTables(record.text)) {
			pushToMapArray(touched, table, record.path);
		}
	}
	for (const record of xmlRecords) {
		for (const table of extractXmlTouchedTables(record.text)) {
			pushToMapArray(touched, table, record.path);
		}
	}
	return touched;
}

function extractSqlTouchedTables(text) {
	const tables = [];
	for (const statement of splitSqlStatements(text)) {
		const mutation = readSqlMutation(statement);
		if (mutation) tables.push(mutation.table);
	}
	return unique(tables);
}

function extractXmlTouchedTables(text) {
	const tables = [];
	const tablePattern = /<(Table|Insert|Update|Delete)\b[^>]*table="([^"]+)"/gi;
	let match = tablePattern.exec(text);
	while (match) {
		tables.push(String(match[2] || ""));
		match = tablePattern.exec(text);
	}
	return unique(tables);
}

// The scanner also runs in a worker without DOMParser. Track element depth so
// only a table's direct Row elements and their direct scalar fields contribute.
function* iterateGameDataRows(xml) {
	const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([\w:.-]+)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>|([^<]+)/g;
	const stack = [];
	let fields = null;
	let fieldText = "";
	let rowOffset = 0;
	for (const match of xml.matchAll(tokens)) {
		const [, cdata, closing, name, attrs, text] = match;
		if (!name) {
			if (fields && stack.length === 4) fieldText += cdata ?? decodeXmlText(text);
			continue;
		}
		if (!closing) {
			stack.push(name);
			if (stack.length === 3 && /^GameData$/i.test(stack[0]) && /^(Row|InsertOrAbort)$/i.test(name)) {
				fields = Object.create(null);
				rowOffset = match.index;
				for (const [key, value] of Object.entries(parseXmlAttributes(attrs))) fields[key] = decodeXmlText(value);
			} else if (fields && stack.length === 4) {
				fieldText = "";
			}
			if (!attrs.trimEnd().endsWith("/")) continue;
		}
		if (stack.at(-1) !== name) return;
		if (fields && stack.length === 4) fields[name.toLowerCase()] = fieldText.trim();
		if (fields && stack.length === 3) {
			yield { table: stack[1], fields, offset: rowOffset, operation: name };
			fields = null;
		}
		stack.pop();
	}
}

function collectTypeDefinitions(sqlRecords, xmlRecords) {
	const definitions = new Map();
	for (const record of xmlRecords) {
		for (const { table, fields } of iterateGameDataRows(record.text)) {
			if (fields.type) pushTypeDefinition(definitions, { table, type: fields.type, path: record.path, source: "XML" });
		}
	}

	for (const record of sqlRecords) {
		for (const definition of extractSqlTypeDefinitions(record.text, record.path)) {
			pushTypeDefinition(definitions, definition);
		}
	}
	return definitions;
}

function pushTypeDefinition(definitions, entry) {
	// SQLite table identifiers are case insensitive; Type column values are data.
	const key = JSON.stringify([entry.table.toLowerCase(), entry.type]);
	const list = definitions.get(key) || [];
	list.push(entry);
	definitions.set(key, list);
}

function extractSqlTypeDefinitions(text, path) {
	const definitions = [];
	for (const statement of splitSqlStatements(text)) {
		const parsed = parseInsertStatement(statement);
		if (!parsed || parsed.typeIndex < 0) {
			continue;
		}
		for (const row of parsed.rows) {
			// A SELECT expression or source column is not a known literal Type.
			const type = sqlLiteralText(row[parsed.typeIndex]);
			if (!type) {
				continue;
			}
			definitions.push({
				type,
				path,
				source: "SQL",
				table: parsed.table,
			});
		}
	}
	return definitions;
}

// Keep SQLite comments, quoted identifiers, literals, and bind parameters atomic.
const SQL_TOKEN = /--[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:''|[^'])*(?:'|$)|"(?:""|[^"])*(?:"|$)|\x60(?:\x60\x60|[^\x60])*(?:\x60|$)|\[[^\]]*(?:\]|$)|[:@$]?[\w$\p{L}\p{M}]+|[^\s]/gu;

// Offsets index the original JS string. The optional terminator is included;
// code masks interior comments without changing character offsets or newlines.
export function* splitSqlStatementsWithOffsets(source) {
	let start = -1;
	let end = 0;
	let comments = [];
	let header = "";
	let trigger = false;
	let previous = "";
	function entry() {
		const statement = source.slice(start, end);
		let cursor = start;
		const parts = [];
		for (const [from, to] of comments) {
			if (from >= end) break;
			parts.push(source.slice(cursor, from), source.slice(from, to).replace(/[^\r\n]/g, " "));
			cursor = to;
		}
		return { statement, start, end, code: parts.length ? parts.join("") + source.slice(cursor, end) : statement };
	}
	for (const { 0: token, index } of source.matchAll(SQL_TOKEN)) {
		if (token.startsWith("--") || token.startsWith("/*")) {
			if (start >= 0) comments.push([index, index + token.length]);
			continue;
		}
		if (start < 0) {
			if (token === ";") continue;
			start = index;
			header = token.toUpperCase();
			trigger = false;
		} else if (header === "CREATE" || header === "CREATE TEMP") {
			if (/^TRIGGER$/i.test(token)) trigger = true;
			header = header === "CREATE" && /^(TEMP|TEMPORARY)$/i.test(token) ? "CREATE TEMP" : "";
		}
		end = index + token.length;
		// Trigger programs contain semicolons; the body's final command ends in "; END".
		if (trigger && previous === ";" && /^END$/i.test(token)) trigger = false;
		if (token === ";" && !trigger) {
			yield entry();
			start = -1;
			comments = [];
		}
		previous = token;
	}
	if (start >= 0) yield entry();
}

function* splitSqlStatements(source) {
	for (const { code } of splitSqlStatementsWithOffsets(source)) yield code;
}

function* outerSqlTokens(statement) {
	let depth = 0;
	for (const [token] of statement.matchAll(SQL_TOKEN)) {
		if (token === "(") {
			if (!depth) yield "()";
			depth++;
		} else if (token === ")") {
			depth--;
		} else if (!depth) {
			yield token;
		}
	}
}

function readSqlMutation(statement) {
	const tokens = outerSqlTokens(statement);
	const next = () => tokens.next().value || "";
	let action = next().toUpperCase();
	if (action === "WITH") {
		// CTE bodies have been collapsed; stop at the outer command, even if it's a SELECT.
		do {
			action = next().toUpperCase();
		} while (action && !/^(?:UPDATE|DELETE|INSERT|REPLACE|SELECT|VALUES)$/.test(action));
	}
	if (!["UPDATE", "DELETE", "INSERT", "REPLACE"].includes(action)) return null;
	let target = next();
	if (["UPDATE", "INSERT"].includes(action) && /^OR$/i.test(target)) {
		if (!/^(?:ROLLBACK|ABORT|REPLACE|FAIL|IGNORE)$/i.test(next())) return null;
		target = next();
	}
	if (action === "DELETE" || action === "INSERT" || action === "REPLACE") {
		if (target.toUpperCase() !== (action === "DELETE" ? "FROM" : "INTO")) return null;
		target = next();
	}
	let afterTable = next();
	if (afterTable === ".") {
		target = next();
		afterTable = next();
	}
	let table = target;
	if (/^["'\x60\[]/.test(table)) {
		const quote = table[0];
		table = table.slice(1, -1);
		if (quote !== "[") table = table.replaceAll(quote + quote, quote);
	} else if (!/^[\w$\u0080-\uFFFF]+$/u.test(table)) {
		return null;
	}
	if (action === "DELETE" || action === "UPDATE") {
		while (afterTable && !/^WHERE$/i.test(afterTable)) afterTable = next();
	}
	return { table, action: action === "DELETE" ? "DELETE FROM" : action, hasWhere: /^WHERE$/i.test(afterTable) };
}

function parseInsertStatement(statement) {
	const identifier = '(?:[A-Za-z_][\\w]*|"(?:""|[^"])+"|`(?:``|[^`])+`|\\[[^\\]]+\\])';
	const headerMatch = statement.match(new RegExp(`^INSERT(?:\\s+OR\\s+\\w+)?\\s+INTO\\s+(?:${identifier}\\s*\\.\\s*)?(${identifier})\\s*\\(([^)]*)\\)\\s*`, "i"));
	if (!headerMatch) {
		return null;
	}
	const table = String(headerMatch[1] || "").replace(/^["`\[]|["`\]]$/g, "").replace(/""/g, '"').replace(/``/g, "`");
	const columns = String(headerMatch[2] || "")
		.split(",")
		.map((column) =>
			column
				.replace(/[\[\]`"' ]/g, "")
				.trim()
				.toLowerCase(),
		);
	const typeIndex = columns.indexOf("type");
	const headerEnd = headerMatch[0].length;
	const afterHeader = statement.slice(headerEnd);
	const rowOffsets = [];
	if (/^values\b/i.test(afterHeader)) {
		const valuesEnd = /^values\b\s*/i.exec(afterHeader)[0].length;
		const rows = parseSqlTuples(afterHeader.slice(valuesEnd), rowOffsets);
		return {
			table,
			columns,
			typeIndex,
			rows,
			rowOffsets: rowOffsets.map((offset) => headerEnd + valuesEnd + offset),
		};
	}
	if (/^select\b/i.test(afterHeader)) {
		const rows = parseInsertSelectRows(afterHeader, rowOffsets);
		return {
			table,
			columns,
			typeIndex,
			rows,
			rowOffsets: rowOffsets.map((offset) => headerEnd + offset),
		};
	}
	return null;
}

function parseInsertSelectRows(source, rowOffsets = []) {
	const rows = [];
	const segments = splitUnionSelectSegments(source);
	let cursor = 0;
	for (const segment of segments) {
		const offset = source.indexOf(segment, cursor);
		cursor = offset + segment.length;
		const clause = extractSelectClause(segment);
		if (!clause) {
			continue;
		}
		rows.push(splitTopLevelCsv(clause).map((entry) => entry.trim()));
		rowOffsets.push(offset);
	}
	return rows;
}

function splitUnionSelectSegments(source) {
	const segments = [];
	let current = "";
	let inString = false;
	let depth = 0;
	for (let index = 0; index < source.length; index += 1) {
		const char = source[index];
		const next = source[index + 1];
		if (inString) {
			current += char;
			if (char === "'" && next === "'") {
				current += next;
				index += 1;
				continue;
			}
			if (char === "'") {
				inString = false;
			}
			continue;
		}
		if (char === "'") {
			inString = true;
			current += char;
			continue;
		}
		if (char === "(") {
			depth += 1;
			current += char;
			continue;
		}
		if (char === ")") {
			depth -= 1;
			current += char;
			continue;
		}
		if (depth === 0 && source.slice(index).match(/^UNION(?:\s+ALL)?\b/i)) {
			if (current.trim()) {
				segments.push(current.trim());
			}
			current = "";
			const unionMatch = source.slice(index).match(/^UNION(?:\s+ALL)?\b/i);
			index += unionMatch[0].length - 1;
			continue;
		}
		current += char;
	}
	if (current.trim()) {
		segments.push(current.trim());
	}
	return segments;
}

function extractSelectClause(segment) {
	const selectMatch = segment.match(/^SELECT\s+([\s\S]+)$/i);
	if (!selectMatch) {
		return "";
	}
	const content = selectMatch[1];
	let inString = false;
	let depth = 0;
	for (let index = 0; index < content.length; index += 1) {
		const char = content[index];
		const next = content[index + 1];
		if (inString) {
			if (char === "'" && next === "'") {
				index += 1;
				continue;
			}
			if (char === "'") {
				inString = false;
			}
			continue;
		}
		if (char === "'") {
			inString = true;
			continue;
		}
		if (char === "(") {
			depth += 1;
			continue;
		}
		if (char === ")") {
			depth -= 1;
			continue;
		}
		if (depth === 0 && content.slice(index).match(/^(FROM|WHERE|ORDER\s+BY|GROUP\s+BY|LIMIT)\b/i)) {
			return content.slice(0, index).trim();
		}
	}
	return content.trim();
}

function splitTopLevelCsv(source) {
	const values = [];
	let current = "";
	let inString = false;
	let depth = 0;
	for (let index = 0; index < source.length; index += 1) {
		const char = source[index];
		const next = source[index + 1];
		if (inString) {
			current += char;
			if (char === "'" && next === "'") {
				current += next;
				index += 1;
				continue;
			}
			if (char === "'") {
				inString = false;
			}
			continue;
		}
		if (char === "'") {
			inString = true;
			current += char;
			continue;
		}
		if (char === "(") {
			depth += 1;
			current += char;
			continue;
		}
		if (char === ")") {
			depth -= 1;
			current += char;
			continue;
		}
		if (char === "," && depth === 0) {
			values.push(current.trim());
			current = "";
			continue;
		}
		current += char;
	}
	if (current.trim()) {
		values.push(current.trim());
	}
	return values;
}

function parseSqlTuples(source, rowOffsets = []) {
	const tuples = [];
	let tuple = [];
	let value = "";
	let depth = 0;
	let inString = false;
	let tupleOffset = 0;
	for (let index = 0; index < source.length; index += 1) {
		const char = source[index];
		const next = source[index + 1];
		if (inString) {
			value += char;
			if (char === "'" && next === "'") {
				value += next;
				index += 1;
				continue;
			}
			if (char === "'") {
				inString = false;
			}
			continue;
		}
		if (char === "'") {
			inString = true;
			value += char;
			continue;
		}
		if (char === "(") {
			if (depth === 0) tupleOffset = index;
			if (depth > 0) {
				value += char;
			}
			depth += 1;
			continue;
		}
		if (char === ")") {
			depth -= 1;
			if (depth === 0) {
				tuple.push(value.trim());
				tuples.push(tuple);
				rowOffsets.push(tupleOffset);
				tuple = [];
				value = "";
			} else {
				value += char;
			}
			continue;
		}
		if (char === "," && depth === 1) {
			tuple.push(value.trim());
			value = "";
			continue;
		}
		if (depth >= 1) {
			value += char;
		}
	}
	return tuples;
}

function unwrapSqlString(value) {
	const raw = String(value || "").trim();
	if (!raw) {
		return "";
	}
	if (raw.startsWith("N'") && raw.endsWith("'")) {
		return raw.slice(2, -1).replace(/''/g, "'");
	}
	if (raw.startsWith("'") && raw.endsWith("'")) {
		return raw.slice(1, -1).replace(/''/g, "'");
	}
	return raw;
}

function collectSqlOverrides(sqlRecords) {
	const issues = [];
	for (const record of sqlRecords) {
		let lineAt;
		for (const { statement, start, code } of splitSqlStatementsWithOffsets(record.text)) {
			const mutation = readSqlMutation(code);
			if (!mutation || mutation.hasWhere || !["UPDATE", "DELETE FROM"].includes(mutation.action)) continue;
			const { action, table } = mutation;
			lineAt ??= sourceLineLookup(record.text);
			issues.push({
				kind: "SQL override",
				severity: "high",
				path: record.path,
				line: lineAt(start),
				excerpt: statement.length > 240 ? statement.slice(0, 237) + "..." : statement,
				table,
				action,
				needsGuard: true,
				summary: `${action} on ${table} runs without an outer WHERE clause.`,
				links: buildSchemaLink(table),
			});
		}
	}
	return issues;
}

function collectXmlOverrides(xmlRecords) {
	const issues = [];
	for (const record of xmlRecords) {
		const pattern = /<(Update|Delete)\b[^>]*>([\s\S]*?)<\/\1>/gi;
		let lineAt;
		let match = pattern.exec(record.text);
		while (match) {
			const action = String(match[1] || "");
			const body = String(match[2] || "");
			if (/<Where\b/i.test(body)) {
				match = pattern.exec(record.text);
				continue;
			}
			lineAt ??= sourceLineLookup(record.text);
			issues.push({
				kind: "XML override",
				line: lineAt(match.index),
				excerpt: match[0].slice(0, 240),
				severity: "medium",
				path: record.path,
				table: "",
				action,
				needsGuard: true,
				summary: `${action} block has no <Where> filter.`,
				links: [{ label: "Pattern Library", href: "/pattern-library" }],
			});
			match = pattern.exec(record.text);
		}
	}
	return issues;
}

function buildEcosystemNotes({ packageName, detectedEcosystems, ecosystemRelations, hasManifest }) {
	const notes = [];
	for (const { key, label, files } of detectedEcosystems) {
		// A block is not support, but it is an explicit decision about that ecosystem.
		const signaled = ecosystemRelations.some((rel) =>
			rel.key === key || (key === "sharedDll" && rel.key !== "jfd") ||
			(rel.key === "sharedDll" && ["communityPatch", "vmc"].includes(key)) ||
			(rel.key === "voxPopuli" && key === "communityPatch"));
		if (hasManifest && !signaled) {
			notes.push({
				severity: "low",
				title: `${packageName}: review ${label} compatibility metadata`,
				copy: `${files.join(", ")} uses a recognizable API or table, but the manifest has no matching relation. Optional compatibility code does not imply a required dependency.`,
			});
		}
	}
	for (const rel of ecosystemRelations) {
		if (rel.key === "vmc" && !/^blocks$/i.test(rel.section) && rel.id.toLowerCase() === COMMUNITY_PATCH_SHARED_ID && Number(rel.minversion) < 72) {
			notes.push({
				severity: "low",
				title: `${packageName}: VMC relation may be ambiguous`,
				copy: `${rel.path}: VMC and Community Patch share this mod ID. Check the minimum version on this relation.`,
			});
		}
	}
	return notes;
}

function collectLogIssues(logRecords, records, touchedTables, packageNameByPath = new Map()) {
	const issues = [];
	const seen = new Map();
	const correlationIndex = buildCorrelationIndex(records, touchedTables, packageNameByPath);
	for (const record of logRecords) {
		const lines = record.text.split(/\r?\n/);
		for (const [index, line] of lines.entries()) {
			const issue = parseLogLine(line, record.path, correlationIndex);
			if (!issue) {
				continue;
			}
			const key = record.path + "|" + (issue.groupKey || issue.excerpt);
			const existing = seen.get(key);
			if (existing) {
				existing.count += 1;
				existing.lines.push(index + 1);
				existing.relatedPaths = unique([...(existing.relatedPaths || []), ...(issue.relatedPaths || [])]);
				existing.relatedPackages = unique([...(existing.relatedPackages || []), ...(issue.relatedPackages || [])]);
				continue;
			}
			const next = { ...issue, excerpt: line.trim(), count: 1, logPath: record.path, lineNumber: index + 1, lines: [index + 1], partialLog: Boolean(record.partialLog) };
			seen.set(key, next);
			issues.push(next);
		}
	}
	return issues;
}

function buildCorrelationIndex(records, touchedTables, packageNameByPath = new Map()) {
	const fileByBase = new Map();
	for (const record of records) {
		pushToMapArray(fileByBase, baseName(record.path).toLowerCase(), record.path);
	}
	return {
		fileByBase,
		touchedTables,
		packageNameByPath,
	};
}

function parseLogLine(line, path, correlationIndex) {
	const text = String(line || "").trim();
	if (!text) {
		return null;
	}

	if (baseName(path).toLowerCase() === "stopwatch.log") {
		return parseStopwatchLine(text);
	}

	const fileHint = extractFileHint(text);
	const fileMatches = correlateFileHint(fileHint, correlationIndex);
	const tableFromText = extractTableHint(text);
	const tableMatches = correlateTableHint(tableFromText, correlationIndex);

	const noTable = text.match(/no such table[:\s]+([A-Za-z_][\w]*)/i);
	if (noTable) {
		const table = noTable[1];
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "high",
				kind: "Missing table",
				groupKey: `missing-table|${table}`,
				title: `Missing table: ${table}`,
				excerpt: text,
				table,
				fileHint,
				links: buildIssueLinks({ table, isLua: false }),
				nextSteps: [
					`Check whether ${table} is created by a required dependency or another SQL/XML file that is not loading yet.`,
					"Confirm the .modinfo action order so the file that creates the table runs before files that use it.",
				],
			},
			unique([...fileMatches, ...correlateTableHint(table, correlationIndex)]),
			correlationIndex,
		);
	}

	const noColumn = text.match(/(?:has no column named\s+|no such column[:\s]+)([A-Za-z_][\w.]*)/i);
	if (noColumn) {
		const targetTable = tableFromText || (noColumn[1].includes(".") ? noColumn[1].split(".")[0] : "");
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "high",
				kind: "Missing column",
				groupKey: `missing-column|${targetTable}|${noColumn[1]}`,
				title: `Missing column: ${noColumn[1]}`,
				excerpt: text,
				table: targetTable,
				fileHint,
				links: buildIssueLinks({ table: targetTable, isLua: false }),
				nextSteps: [
					"Check the target table in Schema Browser and confirm the column name matches the current schema.",
					"If a dependency adds the column, confirm it is active and creates the column before this statement runs.",
				],
			},
			unique([...fileMatches, ...correlateTableHint(targetTable, correlationIndex)]),
			correlationIndex,
		);
	}

	const constraint = text.match(/constraint failed:\s*([A-Za-z_][\w.]*(?:,\s*[A-Za-z_][\w.]*)*)/i);
	if (constraint) {
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "high",
				kind: "Constraint failure",
				groupKey: `constraint|${constraint[1]}`,
				title: `Constraint failed: ${constraint[1]}`,
				excerpt: text,
				table: tableFromText,
				fileHint,
				links: buildIssueLinks({ table: tableFromText, isLua: false }),
				nextSteps: /\bUNIQUE constraint/i.test(text)
					? ["Find the INSERT for the reported key. Check whether the same key already exists in the game database or is inserted twice."]
					: ["Check the constraint named in the log and inspect the values supplied by the failing statement."],
			},
			unique([...fileMatches, ...tableMatches]),
			correlationIndex,
		);
	}

	const invalidReference = text.match(/Invalid Reference on\s+([A-Za-z_][\w]*)\.([A-Za-z_][\w]*)\s+-\s+"([^"]+)"\s+does not exist in\s+([A-Za-z_][\w]*)/i);
	if (invalidReference) {
		const [, sourceTable, sourceColumn, missingValue, targetTable] = invalidReference;
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "high",
				kind: "Invalid reference",
				groupKey: `invalid-reference|${sourceTable}|${sourceColumn}|${missingValue}|${targetTable}`,
				title: `Invalid reference: ${sourceTable}.${sourceColumn}`,
				excerpt: text,
				table: sourceTable,
				fileHint,
				links: uniqueByKey([...buildSchemaLink(sourceTable), ...buildSchemaLink(targetTable), { label: "Pattern Library", href: "/pattern-library" }], (entry) => entry.href),
				nextSteps: [
					`If "${missingValue}" is meant to be custom, add it to ${targetTable} before ${sourceTable} rows load.`,
					`If "${missingValue}" should already exist, check the spelling in ${sourceTable}.${sourceColumn}.`,
					`If another file adds "${missingValue}" to ${targetTable}, load that parent file earlier in .modinfo.`,
				],
			},
			unique([...fileMatches, ...correlateTableHint(sourceTable, correlationIndex), ...correlateTableHint(targetTable, correlationIndex)]),
			correlationIndex,
		);
	}

	const missingEntry = text.match(/Missing Entry for\s+([A-Za-z_][\w]*)/i);
	if (missingEntry) {
		const entryType = missingEntry[1];
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "medium",
				kind: "Missing entry",
				groupKey: `missing-entry|${entryType}`,
				title: `Missing entry: ${entryType}`,
				excerpt: text,
				table: "",
				fileHint,
				links: [{ label: "Pattern Library", href: "/pattern-library" }],
				nextSteps: [
					`Check whether ${entryType} is expected to exist in this mod setup or whether another mod removed or renamed it.`,
					"Look for art, audio, or gameplay support tables that still reference the missing entry.",
				],
			},
			fileMatches,
			correlationIndex,
		);
	}

	if (/validation failed/i.test(text)) {
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "medium",
				kind: "Validation failed",
				groupKey: `validation-failed|${baseName(path)}`,
				title: "Game database validation failed",
				excerpt: text,
				table: "",
				fileHint,
				links: [{ label: "Pattern Library", href: "/pattern-library" }],
				nextSteps: [
					"Check the lines just above this one in Database.log or xml.log. That is usually where the real cause is shown.",
					"If stopwatch.log is present, compare the failure time against validation stages to see whether the break happens during foreign key checks or later DLL loading.",
				],
			},
			fileMatches,
			correlationIndex,
		);
	}

	if (/runtime error|stack traceback|attempt to (?:index|call)|nil value/i.test(text)) {
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: "high",
				kind: "Lua runtime error",
				groupKey: "lua-runtime|" + normalizeLogExcerpt(text),
				title: "Lua runtime error",
				excerpt: text,
				table: "",
				fileHint,
				links: buildIssueLinks({ table: "", isLua: true }),
				nextSteps: [
					"Open the named Lua file first and look for nil access, missing methods, or bad event parameters near the failing line.",
					"If this path is only meant for CP, VP, or VMC, add an active mod safety check before it runs.",
				],
			},
			fileMatches,
			correlationIndex,
		);
	}

	if (/error|failed/i.test(text)) {
		return withCorrelatedPackages(
			{
				logName: baseName(path),
				severity: /warning/i.test(text) ? "medium" : "high",
				kind: "General log error",
				groupKey: `general|${tableFromText || ""}|${fileHint || ""}|${normalizeLogExcerpt(text)}`,
				title: "General log error",
				excerpt: text,
				table: tableFromText,
				fileHint,
				links: buildIssueLinks({ table: tableFromText, isLua: /lua/i.test(baseName(path)) }),
				nextSteps: ["Check the related files first, then compare the table or hook name against Schema Browser or Lua API Explorer."],
			},
			unique([...fileMatches, ...tableMatches]),
			correlationIndex,
		);
	}

	return null;
}

function parseStopwatchLine(text) {
	const match = text.match(/^\[\d+\.\d+\]\s*,\s*(.+?),\s*([\d.]+)\s*$/);
	if (!match) {
		return null;
	}
	const stage = String(match[1] || "")
		.replace(/\t+/g, " ")
		.trim();
	const duration = Number(match[2] || 0);
	const normalizedStage = stage.toLowerCase();

	if (normalizedStage.includes("validate fk constraints")) {
		return {
			logName: "stopwatch.log",
			severity: duration >= 1 ? "medium" : "low",
			kind: "Validation stage",
			groupKey: `stopwatch-validation-${stage}`,
			title: "Foreign key validation stage ran",
			excerpt: `${stage} took ${duration.toFixed(3)} seconds.`,
			table: "",
			fileHint: "",
			relatedPaths: [],
			links: [{ label: "Pattern Library", href: "/pattern-library" }],
			nextSteps: [
				"Check Database.log for invalid reference or constraint errors from the same run.",
				"If the game crashes near this point, the root cause is often a bad table reference rather than the stopwatch stage itself.",
			],
		};
	}

	if (normalizedStage.includes("loadunitlibraries via database") && duration >= 3) {
		return {
			logName: "stopwatch.log",
			severity: "medium",
			kind: "Slow load stage",
			groupKey: `stopwatch-unit-libraries-${stage}`,
			title: "Unit libraries took a long time to load",
			excerpt: `${stage} took ${duration.toFixed(3)} seconds.`,
			table: "",
			fileHint: "",
			relatedPaths: [],
			links: [{ label: "Pattern Library", href: "/pattern-library" }],
			nextSteps: [
				"Check art, unit, and strategic view changes if the game stalls or crashes after database loading.",
				"If Database.log also has art or duplicate row errors, fix those first before chasing the timing note.",
			],
		};
	}

	if ((normalizedStage.includes("reload gamecore dll") || normalizedStage.includes("setactivedlcandmods")) && duration >= 1.25) {
		return {
			logName: "stopwatch.log",
			severity: "low",
			kind: "DLL load stage",
			groupKey: `stopwatch-dll-stage-${stage}`,
			title: "DLL related load stage took noticeable time",
			excerpt: `${stage} took ${duration.toFixed(3)} seconds.`,
			table: "",
			fileHint: "",
			relatedPaths: [],
			links: [{ label: "Pattern Library", href: "/pattern-library" }],
			nextSteps: [
				"If the game crashes right after activation, compare this timing note with Database.log and xml.log errors from the same run.",
				"Mods that depend on CP, VMC, or VP often break here when the database is already in a bad state.",
			],
		};
	}

	return null;
}

function withCorrelatedPackages(issue, relatedPaths, correlationIndex) {
	const normalizedPaths = unique(relatedPaths || []);
	const relatedPackages = resolvePackageNames(normalizedPaths, correlationIndex);
	return {
		...issue,
		relatedPaths: normalizedPaths,
		relatedPackages,
		packageName: issue.packageName || (relatedPackages.length === 1 ? relatedPackages[0] : ""),
	};
}

function resolvePackageNames(paths, correlationIndex) {
	const relatedPackages = [];
	for (const path of paths || []) {
		const packageName = correlationIndex.packageNameByPath.get(normalizeDoctorPath(path).toLowerCase());
		if (packageName) {
			relatedPackages.push(packageName);
		}
	}
	return unique(relatedPackages).sort();
}

function normalizeLogExcerpt(text) {
	return String(text || "")
		.replace(/^(?:\[[\d.]+\]\s*|\d+\t)/, "")
		.replace(/\s+/g, " ")
		.trim();
}

function buildIssueLinks({ table, isLua }) {
	const links = [];
	if (table) {
		links.push(...buildSchemaLink(table));
	}
	if (isLua) {
		links.push({ label: "Lua API Explorer", href: "/lua-api-explorer" });
	}
	links.push({ label: "Pattern Library", href: "/pattern-library" });
	return uniqueByKey(links, (entry) => entry.href);
}

function correlateFileHint(fileHint, correlationIndex) {
	if (!fileHint) {
		return [];
	}
	const hits = correlationIndex.fileByBase.get(baseName(fileHint).toLowerCase()) || [];
	return hits.slice(0, 4);
}

function correlateTableHint(table, correlationIndex) {
	const normalized = String(table || "").trim();
	if (!normalized) {
		return [];
	}
	return (correlationIndex.touchedTables.get(normalized.toLowerCase()) || []).slice(0, 4);
}

function extractFileHint(text) {
	const match = text.match(/([A-Za-z0-9_./\\-]+\.(?:sql|xml|lua|modinfo))/i);
	return match ? normalizeDoctorPath(match[1]) : "";
}

function extractTableHint(text) {
	const match = text.match(/\b(?:table|from|into|update)\s+([A-Za-z_][\w]*)/i);
	return match ? match[1] : "";
}

function buildDllFindings({ packageName, detectedEcosystems, ecosystemRelations }) {
	return detectedEcosystems.filter(({ key }) => key !== "jfd").map(({ key, label, files }) => {
		const relations = ecosystemRelations.filter((rel) => rel.key === key && !/^blocks$/i.test(rel.section));
		if (relations.length) {
			return {
				severity: "low",
				title: `${packageName}: ${label} relation detected`,
				copy: relations.map((rel) => `${rel.path}: <${rel.section}> (${rel.title || rel.id})`).join("; "),
			};
		}
		return {
			severity: "low",
			title: `${packageName}: ${label} API or table detected`,
			copy: `Source: ${files.join(", ")}. This indicates a compatibility path, not necessarily a required DLL.`,
		};
	});
}

function buildModpackCollisions(packageAnalyses) {
	const typeMap = new Map();
	for (const pkg of packageAnalyses) {
		for (const [key, entries] of pkg.typeDefinitions) {
			const bucket = typeMap.get(key) || { type: entries[0].type, table: entries[0].table, entries: [], packageNames: [] };
			// One contribution per package root, even when two manifests share a title.
			bucket.packageNames.push(pkg.name);
			for (const entry of entries) bucket.entries.push({ ...entry, packageName: pkg.name, packageRoot: pkg.rootPath });
			typeMap.set(key, bucket);
		}
	}

	return [...typeMap.values()]
		.filter((entry) => entry.packageNames.length > 1)
		.sort((left, right) => right.packageNames.length - left.packageNames.length || left.type.localeCompare(right.type));
}

function buildLikelyRootCauses({ logIssues, riskyOverrides, missingProjectFiles, actionOrderIssues, artAudioIssues, modinfoReasoning }) {
	const causes = [];
	const dllLoadStage = (logIssues || []).find((issue) => issue.kind === "DLL load stage");
	const invalidReferences = collapseCauseEntries(
		(logIssues || []).filter((issue) => issue.kind === "Invalid reference"),
		(issue) => issue.groupKey || issue.title,
	);
	const strategicViewConflicts = collapseCauseEntries(
		(artAudioIssues || []).filter((issue) => /strategic view/i.test(issue.summary || "")),
		(issue) => issue.summary || issue.detail || issue.path,
	);
	const landmarkTypeIssues = collapseCauseEntries(
		(artAudioIssues || []).filter((issue) => /ArtDefine_Landmarks points at a missing landmark type/i.test(issue.summary || "")),
		(issue) => issue.summary || issue.path,
	);
	const missingUnitAudio = collapseCauseEntries(
		(artAudioIssues || []).filter((issue) => /UnitGameplay2DScripts/i.test(issue.summary || "")),
		(issue) => issue.summary || issue.path,
	);
	const brokenAtlasIssues = collapseCauseEntries(
		(artAudioIssues || []).filter((issue) => /Icon atlas/i.test(issue.summary || "")),
		(issue) => issue.summary || issue.path,
	);
	const highOverrides = collapseCauseEntries(
		(riskyOverrides || []).filter((issue) => issue.severity === "high"),
		(issue) => issue.summary || issue.path,
	);
	const missingFiles = collapseCauseEntries(
		(missingProjectFiles || []).filter((issue) => issue.severity !== "low"),
		(issue) => issue.path,
	);
	const orderIssues = collapseCauseEntries(
		(actionOrderIssues || []).filter((issue) => issue.severity !== "low"),
		(issue) => issue.summary || issue.path,
	);
	const wrongModinfoWiring = collapseCauseEntries(
		(modinfoReasoning || []).filter((issue) => issue.severity !== "low"),
		(issue) => issue.summary || issue.path,
	);

	if (invalidReferences.length) {
		const top = invalidReferences[0];
		causes.push({
			signature: `root|invalid-reference|${top.summary}`,
			severity: "high",
			score: 160 + top.count * 4,
			title: "Check the unresolved database reference",
			copy: "The log names a reference the game could not resolve. Check the exact key and whether the file or dependency that defines it loaded.",
			evidence: [top.summary, top.path ? `Related file: ${top.path}` : "", top.packageNames.length ? `Related packages: ${top.packageNames.join(", ")}` : ""].filter(Boolean),
		});
	}

	if (landmarkTypeIssues.length) {
		const top = landmarkTypeIssues[0];
		causes.push({
			signature: `root|landmark-type|${top.summary}`,
			severity: "high",
			score: 150 + top.count * 3,
			title: "Landmark art rows point at a missing landmark type",
			copy: `At least ${top.count} landmark rows use a LayoutHandler value that does not exist in ArtDefine_LandmarkTypes. Add the missing landmark type, fix the spelling, or load the parent art file earlier.`,
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (strategicViewConflicts.length) {
		const top = strategicViewConflicts[0];
		causes.push({
			signature: `root|strategic-view|${top.summary}`,
			severity: "high",
			score: 145 + top.count * 3,
			title: "Check repeated Strategic View keys",
			copy: "Compare the rows for the same StrategicViewType and TileType. Check whether both run and whether the second insert intentionally ignores or replaces the first.",
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (missingUnitAudio.length) {
		const top = missingUnitAudio[0];
		causes.push({
			signature: `root|unit-audio|${top.summary}`,
			severity: "medium",
			score: 128 + top.count * 2,
			title: "A unit is missing gameplay audio support data",
			copy: `The XML validation pass found unit entries missing from UnitGameplay2DScripts. Add the missing support row or stop referencing the missing unit key.`,
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (brokenAtlasIssues.length) {
		const top = brokenAtlasIssues[0];
		causes.push({
			signature: `root|icon-atlas|${top.summary}`,
			severity: "medium",
			score: 120 + top.count * 2,
			title: "One or more icon atlases look undefined",
			copy: "Check whether a dependency provides the atlas before adding a row. The scanner can only confirm names in this package and its stock atlas index.",
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (highOverrides.length) {
		const top = highOverrides[0];
		causes.push({
			signature: `root|override|${top.summary}`,
			severity: "medium",
			score: 105 + top.count * 2,
			title: "Review the unfiltered SQL edit",
			copy: top.summary + " Check whether the edit should apply to every row.",
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (missingFiles.length) {
		const top = missingFiles[0];
		causes.push({
			signature: `root|missing-file|${top.path}`,
			severity: "medium",
			score: 96 + top.count,
			title: "A file named in .modinfo is missing from the upload",
			copy: `A file that .modinfo expects to load was not found in the uploaded folder. That often means the file was renamed, moved, or left out of the build.`,
			evidence: [top.path ? `First missing file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (orderIssues.length) {
		const top = orderIssues[0];
		causes.push({
			signature: `root|load-order|${top.summary}`,
			severity: "medium",
			score: 88 + top.count,
			title: "The .modinfo load order looks wrong",
			copy: `${dllLoadStage ? "The stopwatch log also shows a slow DLL or activation stage. " : ""}Text, compatibility, or parent files may be loading in the wrong order.`,
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	if (wrongModinfoWiring.length) {
		const top = wrongModinfoWiring[0];
		causes.push({
			signature: `root|modinfo-wiring|${top.summary}`,
			severity: "medium",
			score: 82 + top.count,
			title: "One or more files are wired through the wrong .modinfo action",
			copy: `The scan found files that look like text, data, Lua, or VFS assets, but the .modinfo actions do not match how those files usually need to load.`,
			evidence: [top.summary, top.path ? `First file: ${top.path}` : ""].filter(Boolean),
		});
	}

	return causes.sort((left, right) => right.score - left.score || severityRank(right.severity) - severityRank(left.severity) || left.title.localeCompare(right.title)).slice(0, 8);
}

function collapseCauseEntries(entries, keySelector) {
	const groups = new Map();
	for (const entry of entries || []) {
		const key = String(keySelector(entry) || "").trim();
		if (!key) {
			continue;
		}
		const existing = groups.get(key);
		if (existing) {
			existing.count += entry.count || 1;
			existing.packageNames = unique([...(existing.packageNames || []), entry.packageName || "", ...(entry.relatedPackages || [])].filter(Boolean));
			continue;
		}
		groups.set(key, {
			summary: entry.summary || entry.title || key,
			path: entry.path || (entry.relatedPaths || [])[0] || "",
			packageNames: unique([entry.packageName || "", ...(entry.relatedPackages || [])].filter(Boolean)),
			count: entry.count || 1,
		});
	}
	return [...groups.values()].sort((left, right) => right.count - left.count || left.summary.localeCompare(right.summary));
}

function buildPriorityChecks({
	issues, riskyOverrides, unwiredFiles, listedOnlyFiles, missingProjectFiles, weakLuaBindings,
	actionOrderIssues, missingTextKeys, artAudioIssues, modinfoReasoning, modpackCollisions,
}) {
	const checks = [];
	const add = (title, advice, sources) => checks.push({ title, advice, sources });
	const file = (entry) => ({ path: entry.path });

	for (const entry of modinfoReasoning.filter((item) => item.advice).slice(0, 2)) add(entry.summary, entry.advice, entry.locations);

	const log = [...issues].sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.count - a.count)[0];
	if (log) checks.push({ title: log.title, advice: log.nextSteps[0], sources: [{ path: log.logPath, line: log.partialLog ? "tail " + log.lineNumber : log.lineNumber }], logEvidence: true });

	const overrides = riskyOverrides.filter((entry) => entry.kind === "SQL override");
	if (overrides.length) {
		const first = overrides[0];
		const deleting = first.action === "DELETE FROM";
		add(`${deleting ? "DELETE" : "UPDATE"} targets every row in ${first.table}`,
			"If this edit is intentional, keep it. To affect only specific rows, add a WHERE clause that selects them.",
			overrides.map(({ path, line, excerpt }) => ({ path, line, excerpt })));
	}
	const missing = missingProjectFiles[0];
	if (missing) add("Manifest file not found", "Check the path in .modinfo against the packaged folder. Restore the file or correct the manifest entry.", [file(missing)]);

	const art = [...artAudioIssues].sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || (b.count || 1) - (a.count || 1))[0];
	if (art) add(art.summary, art.locations?.length ? "Compare these rows and check whether both are meant to load." : "", art.locations || (art.path ? [file(art)] : []));

	const unwired = unwiredFiles.find((entry) => entry.severity === "high");
	if (unwired) add("File is not referenced by the manifest", "If this file belongs in the release, list it in .modinfo and register the action that loads it.", [file(unwired)]);

	const wiring = modinfoReasoning.find((entry) => !entry.advice && entry.severity !== "low");
	if (wiring) add(wiring.summary, "Check the action for this file in .modinfo.", [file(wiring)]);
	const order = actionOrderIssues[0];
	if (order) add(order.summary, "Load any file that supplies required rows before the file that uses them.", [file(order)]);

	const listed = listedOnlyFiles[0];
	if (listed) add("File is listed without a load action", listed.kind === "SQL"
		? "If the game should run this SQL, add it to UpdateDatabase in .modinfo. A reference file can stay listed without an action."
		: "If this file is only a reference, no change is needed. Otherwise, check how it should load in .modinfo.", [file(listed)]);
	const lua = weakLuaBindings.find((entry) => entry.path !== listed?.path);
	if (lua) add("Check how this Lua file starts", "Check whether another script includes it or a UI entry point loads it.", [file(lua)]);

	const collision = modpackCollisions[0];
	if (collision) add(`${collision.type} is defined in multiple packages`, "Compare the definitions in " + collision.table + " before enabling these packages together.", unique(collision.entries.map((entry) => entry.path)).map((path) => ({ path })));
	const key = missingTextKeys[0];
	if (!checks.length && key) add("Check " + key.key, "Look for this translation in the mod's dependencies before adding a new text row.", key.paths.map((path) => ({ path })));
	return checks.slice(0, 6);
}

function buildSchemaLink(table) {
	const normalized = String(table || "").trim();
	if (!normalized) {
		return [{ label: "Schema Browser", href: "/schema-browser" }];
	}
	return [{ label: "Schema Browser", href: `/schema-browser?table=${encodeURIComponent(normalized)}&tab=rows` }];
}

function pushToMapArray(map, key, value) {
	const normalizedKey = String(key || "")
		.trim()
		.toLowerCase();
	if (!normalizedKey || !value) {
		return;
	}
	const list = map.get(normalizedKey) || [];
	list.push(value);
	map.set(normalizedKey, unique(list));
}

function directoryName(path) {
	const normalized = normalizeDoctorPath(path);
	const slash = normalized.lastIndexOf("/");
	return slash >= 0 ? normalized.slice(0, slash) : "";
}

function baseName(path) {
	return (
		String(path || "")
			.split("/")
			.pop() || ""
	);
}

function unique(values) {
	return [...new Set((values || []).filter(Boolean))];
}

function uniqueByKey(values, getKey) {
	const seen = new Set();
	const output = [];
	for (const value of values || []) {
		const key = getKey(value);
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		output.push(value);
	}
	return output;
}

function severityRank(severity) {
	if (severity === "high") {
		return 3;
	}
	if (severity === "medium") {
		return 2;
	}
	return 1;
}
