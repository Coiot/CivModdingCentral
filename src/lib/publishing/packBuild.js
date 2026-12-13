// Give each build its own worker so cancellation also stops compression and releases the WASM heap.
function browserArchive(entries, archiveName, signal, report) {
	return new Promise((resolve, reject) => {
		const worker = new Worker(new URL("../workers/civ5mod-7z.worker.js", import.meta.url), { type: "module" });
		function stop() {
			signal.removeEventListener("abort", cancel);
			worker.terminate();
		}
		function cancel() {
			stop();
			reject(signal.reason);
		}
		signal.addEventListener("abort", cancel, { once: true });
		worker.onmessage = ({ data }) => {
			if (data.type === "status") return report(data.message);
			stop();
			if (data.type === "error") return reject(new Error(data.message));
			const blob = new Blob([data.archiveBytes], { type: "application/x-7z-compressed" });
			resolve({ blob, sizeBytes: blob.size });
		};
		worker.onerror = () => {
			stop();
			reject(new Error("Compression could not start. Check your connection and try again."));
		};
		try {
			worker.postMessage({ type: "build", archiveName, entries });
		} catch (error) {
			stop();
			reject(error);
		}
	});
}

export async function buildPackage(desktop, entries, name, signal, report) {
	if (!desktop) return browserArchive(entries, name, signal, report);
	report("Choose a location for the archive…");
	const outputFilePath = await desktop.pickCiv5modSavePath(name);
	if (!outputFilePath || signal.aborted) return;
	const sources = await Promise.all(entries.map(async ({ path, file }) => {
		const sourcePath = desktop.filePath(file);
		if (/\.modinfo$/i.test(path)) return { path, sourcePath, text: await file.text() };
		if (!sourcePath) throw new Error("Choose the original folder to include " + path);
		return { path, sourcePath };
	}));
	if (signal.aborted) return;
	const stop = () => void desktop.cancelPackage();
	const unsubscribe = desktop.onPackageProgress(report);
	signal.addEventListener("abort", stop, { once: true });
	try {
		const result = await desktop.packageFiles({ entries: sources, outputFilePath });
		if (!result.ok) throw new Error(result.message);
		return result.data;
	} finally {
		unsubscribe();
		signal.removeEventListener("abort", stop);
	}
}

export function downloadPackage(archive) {
	const url = URL.createObjectURL(archive.blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = archive.name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
