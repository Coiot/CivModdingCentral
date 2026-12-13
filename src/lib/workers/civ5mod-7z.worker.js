import { md5HexBytes, inspectPackagePaths, normalizeArchivePath, synchronizeModinfoMd5Entries, validateModinfoMd5Entries } from "../civ5mod/modinfo.js";

const SEVEN_ZIP_MODULE_URL = "https://cdn.jsdelivr.net/npm/7z-wasm@1.2.0/7zz.es6.js";
const SEVEN_ZIP_WASM_URL = "https://cdn.jsdelivr.net/npm/7z-wasm@1.2.0/7zz.wasm";

let sevenZipPromise = null;

function emitStatus(message) {
	self.postMessage({ type: "status", message });
}

function applyCiv5CompatibilityHeader(archiveBytes) {
	if (!(archiveBytes instanceof Uint8Array) || archiveBytes.length < 8) {
		return archiveBytes;
	}

	const isSevenZipSignature =
		archiveBytes[0] === 0x37 &&
		archiveBytes[1] === 0x7a &&
		archiveBytes[2] === 0xbc &&
		archiveBytes[3] === 0xaf &&
		archiveBytes[4] === 0x27 &&
		archiveBytes[5] === 0x1c &&
		archiveBytes[6] === 0x00;

	if (isSevenZipSignature && archiveBytes[7] === 0x04) {
		archiveBytes[7] = 0x03;
	}

	return archiveBytes;
}

async function loadSevenZip() {
	if (!sevenZipPromise) {
		sevenZipPromise = (async () => {
			const moduleFactoryNamespace = await import(/* @vite-ignore */ SEVEN_ZIP_MODULE_URL);
			const moduleFactory = moduleFactoryNamespace?.default ?? moduleFactoryNamespace;
			return await moduleFactory({
				locateFile(path) {
					if (String(path).endsWith(".wasm")) {
						return SEVEN_ZIP_WASM_URL;
					}
					return path;
				},
				noInitialRun: true,
				print() {},
				printErr() {},
			});
		})();
	}
	return await sevenZipPromise;
}

function ensureDirectory(fs, absolutePath) {
	const segments = String(absolutePath || "")
		.split("/")
		.filter(Boolean);

	let currentPath = "";
	for (const segment of segments) {
		currentPath += `/${segment}`;
		if (!fs.analyzePath(currentPath).exists) {
			fs.mkdir(currentPath);
		}
	}
}

function removeTree(fs, absolutePath) {
	if (!fs.analyzePath(absolutePath).exists) {
		return;
	}

	const stats = fs.stat(absolutePath);
	const isDirectory = typeof fs.isDir === "function" ? fs.isDir(stats.mode) : Boolean(stats.isFolder);
	if (!isDirectory) {
		fs.unlink(absolutePath);
		return;
	}

	for (const entry of fs.readdir(absolutePath)) {
		if (entry === "." || entry === "..") {
			continue;
		}
		removeTree(fs, `${absolutePath}/${entry}`);
	}
	fs.rmdir(absolutePath);
}

async function readArchiveEntries(entries) {
	const entriesByPath = new Map();

	for (let index = 0; index < entries.length; index += 1) {
		const entry = entries[index];
		const relativePath = normalizeArchivePath(entry?.path);
		if (!relativePath) {
			throw new Error(`Invalid archive path: ${entry?.path}`);
		}
		if (entriesByPath.has(relativePath)) throw new Error(`Duplicate archive path: ${relativePath}`);

		if (index === 0 || index % 10 === 0 || index === entries.length - 1) {
			emitStatus(`Reading files (${index + 1}/${entries.length})...`);
		}

		entriesByPath.set(relativePath, {
			path: relativePath,
			bytes: new Uint8Array(await entry.file.arrayBuffer().catch(() => {
				throw new Error("Could not read " + relativePath + ". Choose the folder again if this file changed.");
			})),
		});
	}

	return entriesByPath;
}

async function buildArchive({ entries }) {
	emitStatus("Loading the local compression engine…");
	const sevenZip = await loadSevenZip().catch(() => {
		throw new Error("Could not load the compression engine. Check your connection or use Workshop Uploader for offline packaging.");
	});
	const { FS } = sevenZip;
	const jobId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const workspacePath = `/jobs/${jobId}`;
	const archivePath = `${workspacePath}.7z`;
	const previousCwd = FS.cwd();

	ensureDirectory(FS, workspacePath);

	try {
		const entriesByPath = await readArchiveEntries(entries);
		if (entriesByPath.size === 0) {
			throw new Error("No valid files found to pack.");
		}

		emitStatus("Verifying files and refreshing MD5 hashes…");
		const { error } = inspectPackagePaths([...entriesByPath.keys()]);
		if (error) throw new Error(error);
		const digests = new WeakMap();
		const digest = bytes => {
			if (!digests.has(bytes)) digests.set(bytes, md5HexBytes(bytes));
			return digests.get(bytes);
		};
		synchronizeModinfoMd5Entries(entriesByPath, digest);

		emitStatus("Validating .modinfo file hashes...");
		const validationIssues = validateModinfoMd5Entries(entriesByPath, digest);
		if (validationIssues.length > 0) {
			throw new Error(validationIssues.slice(0, 6).join(" "));
		}

		for (const entry of entriesByPath.values()) {
			const relativePath = entry.path;
			const targetPath = `${workspacePath}/${relativePath}`;
			const targetDir = targetPath.slice(0, Math.max(0, targetPath.lastIndexOf("/")));
			if (targetDir) {
				ensureDirectory(FS, targetDir);
			}

			FS.writeFile(targetPath, entry.bytes);
		}

		emitStatus("Compressing .civ5mod locally in your browser...");
		FS.chdir(workspacePath);
		// Keep user filenames out of command arguments and the output outside the selected tree.
		const status = sevenZip.callMain(["a", "-t7z", "-m0=lzma", "-md=8m", "-mx=9", "-ms=on", "-bb0", "-bd", "-y", archivePath, "."]);
		if (status) throw new Error("Compression stopped (" + status + "). Check the selected files and try again.");

		if (!FS.analyzePath(archivePath).exists) {
			throw new Error("7z build completed without producing an archive.");
		}

		emitStatus("Preparing your download…");
		const archiveBytes = FS.readFile(archivePath, { encoding: "binary" });
		return applyCiv5CompatibilityHeader(archiveBytes);
	} finally {
		FS.chdir(previousCwd);
		removeTree(FS, workspacePath);
		removeTree(FS, archivePath);
	}
}

self.onmessage = async (event) => {
	const payload = event?.data;
	if (!payload || payload.type !== "build") {
		return;
	}

	try {
		const archiveBytes = await buildArchive(payload);
		self.postMessage(
			{
				type: "result",
				archiveName: payload.archiveName,
				archiveBytes,
			},
			[archiveBytes.buffer],
		);
	} catch (error) {
		const message = error instanceof Error ? error.message : "Unable to build the archive in this browser.";
		self.postMessage({ type: "error", message });
	}
};
