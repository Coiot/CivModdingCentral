const fileChecks = {
	missingProjectFiles: "Missing file",
	unwiredFiles: "Unwired file",
	listedOnlyFiles: "Listed only",
	weakLuaBindings: "Lua binding",
	actionOrderIssues: "Load order",
	modinfoReasoning: "Manifest wiring",
	artAudioIssues: "Art or audio",
	riskyOverrides: "Data override",
};

function indexFindings(scan, folder, logNames, compareProjects) {
	const findings = new Map();
	const add = (category, identity, label) => findings.set(JSON.stringify([category, ...identity]), category + ": " + label);
	const relative = (path) => folder && path?.startsWith(folder + "/") ? path.slice(folder.length + 1) : path || "";
	for (const issue of scan.logTriage.issues) {
		const log = issue.logName.toLowerCase();
		if (!logNames.has(log)) continue;
		add("Log", [log, issue.groupKey], issue.logName + ": " + issue.excerpt);
	}
	if (!compareProjects) return findings;

	const c = scan.compatibility;
	for (const [key, category] of Object.entries(fileChecks)) {
		for (const item of c[key]) {
			if (item.sourceLog) continue; // Its underlying log finding is compared above.
			const path = relative(item.path);
			const label = key === "missingProjectFiles" ? path : [path, item.summary].filter(Boolean).join(": ");
			add(category, [path, item.summary], label);
		}
	}
	for (const { key, paths } of c.missingTextKeys) {
		for (const path of paths.map(relative)) add("Unconfirmed text", [key, path], key + " in " + path);
	}
	for (const [category, entries] of [["Duplicate type", c.duplicateTypes], ["Package collision", c.modpackCollisions]]) {
		for (const entry of entries) {
			const paths = [...new Set(entry.entries.map((item) => relative(item.path)))].sort();
			const name = [entry.table || entry.entries[0]?.table, entry.type].filter(Boolean).join(".");
			add(category, [name, ...paths], name + " in " + paths.join(", "));
		}
	}
	for (const [category, entries] of [["Compatibility", c.ecosystemNotes], ["DLL", scan.dll.findings]]) {
		for (const entry of entries) add(category, [entry.title], entry.title);
	}
	return findings;
}

export function compareDoctorFindings(before, after, beforeFolder = "", afterFolder = "") {
	if (!before || !after) return null;
	const baselineLogs = new Set(before.logTriage.logNames);
	const currentLogs = new Set(after.logTriage.logNames);
	const commonLogs = new Set([...baselineLogs].filter((name) => currentLogs.has(name)));
	const unmatchedLogs = [...new Set([...baselineLogs, ...currentLogs])].filter((name) => !commonLogs.has(name));
	const compareProjects = before.overview.packageCount > 0 && after.overview.packageCount > 0;
	const baseline = indexFindings(before, beforeFolder, commonLogs, compareProjects);
	const current = indexFindings(after, afterFolder, commonLogs, compareProjects);
	const difference = (a, b) => [...a].filter(([key]) => !b.has(key)).map(([, label]) => label);
	const added = difference(current, baseline);
	const resolved = difference(baseline, current);
	const notes = [];
	if (unmatchedLogs.length) notes.push("Log types present in only one scan were not compared: " + unmatchedLogs.join(", ") + ".");
	if (!compareProjects && (before.overview.packageCount || after.overview.packageCount)) notes.push("Project files were supplied for only one scan and were not compared.");
	return { added, resolved, unchanged: current.size - added.length, notes };
}
