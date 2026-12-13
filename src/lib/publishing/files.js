import { md5HexBytes } from "../civ5mod/modinfo.js";

export const isDevelopment = path => /(^|\/)(\.git|\.svn|\.idea|\.vs(code)?|__macosx|node_modules|__pycache__|build|release|workshop|bin|obj)(\/|$)|(^|\/)(\.ds_store|thumbs\.db|desktop\.ini|\._[^/]*)$|\.(?:civ5mod|zip|7z|rar|bak|tmp|civ5proj|civ5sln)$/i.test(path);
export function formatBytes(bytes) {
	const units = ["B", "KB", "MB", "GB", "TB"];
	const i = Math.min(units.length - 1, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)));
	return Number((bytes / 1024 ** i).toFixed(i ? 2 : 0)) + " " + units[i];
}

export function pickEntries(fileList) {
	const files = Array.from(fileList || []);
	const root = files[0]?.webkitRelativePath?.split("/")[0];
	const strip = root && files.every(file => file.webkitRelativePath?.startsWith(root + "/"));
	return {
		name: strip ? root : "My Mod",
		entries: files.map(file => ({
			path: strip ? file.webkitRelativePath.slice(root.length + 1) : file.webkitRelativePath || file.name, file,
		})),
	};
}

// Read drag data synchronously, before the browser clears the protected data store.
// Directory readers return multiple batches on large folders.
export async function dropEntries(transfer) {
	const roots = Array.from(transfer.items || []).filter(i => i.kind === "file").map(i => i.webkitGetAsEntry?.());
	if (!roots.length || roots.some(node => !node)) return pickEntries(transfer.files);
	const folder = roots.length === 1 && roots[0].isDirectory;
	const entries = [];
	async function visit(node, path) {
		if (node.isFile) {
			const file = await new Promise((resolve, reject) => node.file(resolve, reject));
			entries.push({ path, file });
		} else if (node.isDirectory) {
			const reader = node.createReader();
			while (true) {
				const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
				if (!batch.length) break;
				for (const child of batch) await visit(child, path ? path + "/" + child.name : child.name);
			}
		}
	}
	for (const root of roots) await visit(root, folder ? "" : root.name);
	return { name: folder ? roots[0].name : "My Mod", entries };
}

export async function hashEntries(entries, signal, onProgress = () => {}) {
	signal?.throwIfAborted();
	if (!entries.length) return new Map();
	if (typeof Worker === "undefined") {
		const hashes = new Map();
		for (const {path, file} of entries) {
			signal?.throwIfAborted();
			hashes.set(path, md5HexBytes(new Uint8Array(await file.arrayBuffer())));
			onProgress(hashes.size, entries.length, path);
		}
		return hashes;
	}
	const worker = new Worker(new URL("./hash.worker.js", import.meta.url), { type: "module" });
	let abort;
	try {
		return await new Promise((resolve, reject) => {
			abort = () => reject(signal.reason);
			signal?.addEventListener("abort", abort, { once: true });
			worker.onerror = event => reject(new Error(event.message || "Could not start the file reader."));
			worker.onmessage = ({data}) => {
				if (data.error) reject(new Error(data.error));
				else if (data.hashes) resolve(new Map(data.hashes));
				else onProgress(data.done, entries.length, data.path);
			};
			worker.postMessage(entries.map(({path,file}) => ({path,file})));
		});
	} finally {
		signal?.removeEventListener("abort", abort);
		worker.terminate();
	}
}
