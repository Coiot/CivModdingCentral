import { hashEntries, isDevelopment } from "./files.js";

const artwork = /\.(dds|tga|png|jpe?g|gr2|fxsxml|ftsxml|fsmxml|ggxml|dge|fxo)$/i;
const audio = /\.(mp3|wav|ogg|bnk)$/i;
const pathKey = path => path.trim().replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase();
const filename = path => path.split("/").at(-1);

export function fileKind(path) {
	if (artwork.test(path)) return "Artwork";
	if (audio.test(path)) return "Audio";
	if (/\.lua$/i.test(path)) return "Lua";
	return /\.(sql|xml)$/i.test(path) ? path.split(".").at(-1).toUpperCase() : "Other";
}

// A UI layout and the Lua file with its basename represent one UI context.
// An explicit override is imported instead of opening a second copy of it.
const replacement = /(?:^|\/)(?:overrides?|replace|replacements?|ui\/(?:ingame|frontend)\/(?:cityview|civilopedia|diplomacy|leaderhead|menus|popups|strategicview|techpopup|victoryprogress|worldview))\//;
function contextType(path) {
	if (path.includes("frontend")) return "FrontEndUIAddin";
	if (path.includes("cityview")) return "CityViewUIAddin";
	if (path.includes("diplo")) return "DiplomacyUIAddin";
	return "InGameUIAddin";
}

function classify(path, root, roots, includes) {
	const key = pathKey(path);
	if (key.endsWith(".sql")) return { action: "UpdateDatabase", reason: "SQL script for the game database." };
	if (key.endsWith(".civ5map")) return { type: "Map", reason: "Civ V map file." };
	if (key.endsWith(".xml")) {
		if (root === "gamedata" || root === "gameinfo") return { action: "UpdateDatabase", reason: "Contains game database XML." };
		if (root?.startsWith("language_")) return { action: "UpdateText", reason: "Contains localized text." };
		if (root === "leaderscene") return { import: true, reason: "Leaderscene artwork definition." };
		if (root === "scenario" || root === "loadscreen" || root === "custom") return { type: "Custom", reason: "Scenario or custom screen XML." };
		if (replacement.test(key)) return { import: true, reason: "Appears to replace a game UI layout." };
		if (root === "context" || root === "contexts") return { type: contextType(key), reason: "Defines a UI context." };
		if (/(^|\/)(art|models|audio|ui)\//.test(key)) return { import: true, reason: "Asset XML outside the game database." };
		return { reason: "Unrecognized XML. Check how it should load." };
	}
	if (key.endsWith(".lua")) {
		const stem = key.slice(0, -4);
		const caller = includes.get(stem) || includes.get(filename(stem));
		if (caller) return { import: true, reason: "Included by " + caller + "." };
		if (/(^|\/)(includes?|libraries|libs?|helpers?)\//.test(key)) return { import: true, reason: "Located in a Lua library folder." };
		if (replacement.test(key)) return { import: true, reason: "Appears to replace a game UI script." };
		if (/^contexts?$/.test(roots.get(stem + ".xml"))) return { reason: "Loaded with the matching XML context." };
		if (key.includes("mapscript")) return { type: "MapScript", reason: "Path suggests a map script." };
		return { type: contextType(key), reason: "Appears to run independently. Check that it is not an include." };
	}
	if (artwork.test(path) || audio.test(path)) return { import: true, reason: fileKind(path) + " asset." };
	return { reason: "Review how this file should load." };
}

function collectLuaIncludes(path, source, includes) {
	// Skip comments and string constants. Only literal includes can be resolved here.
	const tokens = /--\[(=*)\[[\s\S]*?\]\1\]|--[^\r\n]*|\[(=*)\[[\s\S]*?\]\2\]|["'](?:\\.|[^"'\\\n])*?["']|\binclude\s*\(?\s*["']([^"'\n]+)["']/gi;
	for (const token of source.matchAll(tokens)) {
		if (token[3]) includes.set(pathKey(token[3]).replace(/\.lua$/, ""), path);
	}
}

export async function scanFiles(sources, { signal, onProgress, includePaths = [] } = {}) {
	const include = new Set(includePaths.map(pathKey));
	const entries = sources.filter(({ path }) => !/\.modinfo$/i.test(path) && (!isDevelopment(path) || include.has(pathKey(path))));
	const hashes = await hashEntries(entries, signal, onProgress);
	const roots = new Map();
	const includes = new Map();
	for (const { path, file } of entries) {
		signal?.throwIfAborted();
		if (/\.xml$/i.test(path)) {
			const header = (await file.slice(0, 65536).text()).replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, "").trimStart();
			roots.set(pathKey(path), header.match(/^<([\w:.-]+)/)?.[1].toLowerCase());
		} else if (/\.lua$/i.test(path)) {
			collectLuaIncludes(path, await file.text(), includes);
		}
	}
	signal?.throwIfAborted();

	const files = [], actions = [], entryPoints = [];
	for (const { path } of entries) {
		const hint = classify(path, roots.get(pathKey(path)), roots, includes);
		files.push({ relativePath: path, md5: hashes.get(path), import: !!hint.import, reason: hint.reason });
		if (hint.action) actions.push({ event: "OnModActivated", action: hint.action, file: path, reason: hint.reason });
		if (hint.type) entryPoints.push({ type: hint.type, file: path, name: filename(path), description: "", reason: hint.reason });
	}
	return { files, actions, entryPoints };
}

function indexFiles(files = []) {
	return new Map(files.map(row => [pathKey(row.relativePath), row]));
}

export function summarizeScan(manifest, scan) {
	const before = indexFiles(manifest.files);
	const after = indexFiles(scan.files);
	const added = [], changed = [], removed = [];
	for (const [key, row] of after) {
		const old = before.get(key);
		if (!old) added.push(row.relativePath);
		else if ((old.md5 || "").toUpperCase() !== row.md5.toUpperCase() || old.relativePath !== row.relativePath) changed.push(row.relativePath);
	}
	for (const [key, row] of before) if (!after.has(key)) removed.push(row.relativePath);
	return { added, changed, removed };
}

// Retain the user's order, settings and deleted suggestions. Only replace a
// previous suggestion while it still matches what the scanner last proposed.
export function mergeScan(manifest, scan, priorScan) {
	const current = indexFiles(manifest.files);
	const previous = indexFiles(priorScan?.files ?? []);
	const next = indexFiles(scan.files);
	const files = [];
	for (const row of manifest.files ?? []) {
		const key = pathKey(row.relativePath);
		const fresh = next.get(key);
		const old = previous.get(key);
		const automatic = old && row.reason && row.import === old.import;
		if (!fresh) {
			// Imported and manually edited rows stay visible to the missing file check.
			if (!automatic) files.push({ ...row });
		} else if (automatic) files.push({ ...fresh });
		else files.push({ ...row, md5: fresh.md5, relativePath: fresh.relativePath });
	}
	for (const row of scan.files) {
		const key = pathKey(row.relativePath);
		if (!current.has(key) && !previous.has(key)) files.push({ ...row });
	}

	function mergeWiring(section) {
		const prior = new Map(priorScan?.[section]?.map(row => [pathKey(row.file), row]));
		const updates = new Map(scan[section].map(row => [pathKey(row.file), row]));
		const rows = [];
		const used = new Set();
		for (const row of manifest[section] ?? []) {
			const key = pathKey(row.file);
			used.add(key);
			const old = prior.get(key);
			if (old && row.reason && Object.keys(old).every(k => old[k] === row[k])) {
				if (updates.has(key)) rows.push({ ...updates.get(key) });
			} else rows.push({ ...row, file: next.get(key)?.relativePath ?? row.file });
		}
		for (const [key, suggestion] of updates) {
			if (used.has(key) || prior.has(key)) continue;
			if (!current.has(key) && !previous.has(key)) rows.push({ ...suggestion });
			else if (current.get(key)?.reason && previous.has(key)) rows.push({ ...suggestion });
		}
		return rows;
	}
	return { files, actions: mergeWiring("actions"), entryPoints: mergeWiring("entryPoints") };
}
