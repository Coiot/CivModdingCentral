import { normalizeArchivePath } from "../civ5mod/modinfo.js";

export function category(path) {
	if (/\.modinfo$/i.test(path)) return "Manifest";
	if (/\.(sql|xml|lua|civ5map)$/i.test(path)) return "Data & scripts";
	if (/\.(dds|tga|png|jpe?g|gr2|fxsxml|ftsxml|fbx|nif|blend)$/i.test(path)) return "Artwork";
	if (/\.(ogg|wav|mp3|bnk|wem)$/i.test(path)) return "Audio";
	return "Other";
}

export function archiveName(name, version) {
	const stem = (name || "my-mod").replace(/\[COLOR_\w+\]|\[ENDCOLOR\]/gi, "")
		.replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").replace(/[. ]+$/, "").trim();
	const suffix = /^\d+$/.test(version) && !/\(v\s*\d+\)$/i.test(stem) ? " (v " + version + ")" : "";
	return (stem || "my-mod") + suffix + ".civ5mod";
}

export function validOutput(name) {
	if (/[<>:"/\\|?*\u0000-\u001f]/.test(name)) return false;
	const stem = name.trim().replace(/\.civ5mod$/i, "");
	return !!stem && !/[. ]$/.test(stem) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(stem);
}

function manifestPath(rawPath) {
	const path = rawPath.trim();
	return /^(?:[\\/]|[A-Za-z]:)/.test(path) ? "" : normalizeArchivePath(path);
}

export function readManifest(xml) {
	const doc = new DOMParser().parseFromString(xml, "application/xml");
	if (doc.querySelector("parsererror") || doc.documentElement.tagName !== "Mod") {
		throw new Error("Open the manifest in a text editor and check that it is valid XML with one <Mod> element.");
	}
	const read = selector => doc.querySelector("Mod > Properties > " + selector)?.textContent.trim() || "";
	return {
		name: read("Name"),
		authors: read("Authors"),
		version: doc.documentElement.getAttribute("version")?.trim() || "",
		files: Array.from(doc.querySelectorAll("Mod > Files > File"), node => ({
			path: node.textContent.trim(),
			md5: node.getAttribute("md5")?.trim().toUpperCase() || "",
		})),
		actions: Array.from(doc.querySelectorAll("Mod > Actions > * > *"), node => node.textContent.trim()),
		entryPoints: Array.from(doc.querySelectorAll("Mod > EntryPoints > EntryPoint"), node => node.getAttribute("file")?.trim() || ""),
	};
}

// Validate against the actual selection, including exclusions and the chosen package root.
// Only the referenced files need a digest, so collecting all errors comes before hashing.
export function reviewPaths(entries, manifest) {
	const byPath = new Map();
	const folded = new Map();
	const duplicates = [];
	const issues = [];
	for (const entry of entries) {
		const { path } = entry;
		const lower = path.toLowerCase();
		if (manifestPath(path) !== path) issues.push("Invalid archive path · " + path);
		if (folded.has(lower)) duplicates.push([folded.get(lower), path].join(" and "));
		folded.set(lower, path);
		byPath.set(path, entry);
	}
	const references = new Map();
	const missing = [];
	const toHash = [];
	if (manifest) {
		if (!manifest.files.length) issues.push("The manifest has no file entries. Add the mod files in Builder.");
		for (const row of manifest.files) {
			const path = manifestPath(row.path);
			if (!path || /\.modinfo$/i.test(path)) {
				issues.push("Invalid file reference · " + (row.path || "empty path"));
				continue;
			}
			if (references.has(path)) {
				issues.push("Listed twice in the manifest · " + path);
				continue;
			}
			references.set(path, row.md5);
			if (byPath.has(path)) toHash.push(byPath.get(path));
			else {
				const other = folded.get(path.toLowerCase());
				missing.push({ path, other });
			}
		}
		for (const raw of [...manifest.actions, ...manifest.entryPoints]) {
			const path = manifestPath(raw);
			if (!path || !references.has(path)) issues.push("Action or entry point needs a listed file · " + (raw || "empty path"));
		}
	}
	return { duplicates, issues, references, missing, toHash };
}

function makeFolder(name, path) {
	return { name, path, folders: new Map(), files: [], keys: [], bytes: 0, count: 0 };
}

// Use original indices for exclusions: even two identical paths must be selectable separately.
export function packageTree(entries, excluded) {
	const root = makeFolder("", "");
	for (const entry of entries) {
		const parts = entry.path.split("/");
		const name = parts.pop();
		let folder = root;
		function add() {
			folder.keys.push(entry.index);
			if (!excluded.has(entry.index)) {
				folder.count++;
				folder.bytes += entry.file.size;
			}
		}
		add();
		for (const part of parts) {
			if (!folder.folders.has(part)) folder.folders.set(part, makeFolder(part, folder.path + part + "/"));
			folder = folder.folders.get(part);
			add();
		}
		folder.files.push({ ...entry, name });
	}
	return root;
}
