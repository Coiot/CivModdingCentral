const MAX_READ_BYTES = 2 * 1024 * 1024;
export const LOG_FILE_NAMES = new Set(["database.log", "xml.log", "lua.log", "modding.log", "stopwatch.log"]);

export function normalizeDoctorPath(value) {
	return String(value || "").trim().replace(/\\/g, "/").split("/").filter((part) => part && part !== ".").join("/");
}

export function isDoctorLog(path) {
	return LOG_FILE_NAMES.has(normalizeDoctorPath(path).split("/").pop().toLowerCase());
}

export function isTextLikeDoctorFile(path) {
	return /\.(sql|xml|lua|modinfo|log|txt|md)$/i.test(path);
}

export async function readDoctorFile(file) {
	const path = normalizeDoctorPath(file.webkitRelativePath || file.name);
	if (path.split("/").some((part) => [".git", ".svn", "__MACOSX", ".DS_Store"].includes(part))) return null;
	const record = { path, size: file.size };
	if (!isTextLikeDoctorFile(path)) return { record };
	if (file.size <= MAX_READ_BYTES) return { record: { ...record, text: await file.text() } };
	if (!isDoctorLog(path)) return { record, notice: path + ": inventoried; contents exceed 2 MB." };

	// A tail can start mid-line. Keep complete messages and identify line numbers as tail-relative.
	const tail = await file.slice(-MAX_READ_BYTES).text();
	const newline = tail.indexOf("\n");
	return {
		record: { ...record, text: newline < 0 ? "" : tail.slice(newline + 1), partialLog: true },
		notice: path + ": scanned complete lines from the last 2 MB only.",
	};
}
