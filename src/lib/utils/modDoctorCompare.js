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

// The report and comparison use the same identities. Timestamps, line numbers
// and the outer folder can change without changing the underlying finding.
export function indexFindings(scan, folder = "") {
	const findings = new Map();
	function add(category, identity, label, item) {
		const id = JSON.stringify([category, ...identity]);
		if (!findings.has(id)) findings.set(id, { id, category, label:category + ": " + label, items:[] });
		findings.get(id).items.push(item);
	}
	const relative = path => folder && path?.startsWith(folder + "/") ? path.slice(folder.length + 1) : path || "";
	for (const issue of scan.logTriage.issues) {
		add("Log", [issue.logName.toLowerCase(), issue.groupKey], issue.logName + ": " + issue.excerpt, issue);
	}
	const c = scan.compatibility;
	for (const [key, category] of Object.entries(fileChecks)) {
		for (const item of c[key]) {
			if (item.sourceLog) continue; // Detailed advice is attached to the underlying log finding.
			const path = relative(item.path);
			const label = key === "missingProjectFiles" ? path : [path, item.summary].filter(Boolean).join(": ");
			add(category, [path, item.summary], label, item);
		}
	}
	for (const item of c.missingTextKeys) {
		for (const path of item.paths) add("Unconfirmed text", [item.key, relative(path)], item.key + " in " + relative(path), {...item,path});
	}
	for (const [category, entries] of [["Duplicate type", c.duplicateTypes], ["Package collision", c.modpackCollisions]]) {
		for (const entry of entries) {
			const paths = [...new Set(entry.entries.map(item => relative(item.path)))].sort();
			const name = [entry.table || entry.entries[0]?.table, entry.type].filter(Boolean).join(".");
			add(category, [name, ...paths], name + " in " + paths.join(", "), entry);
		}
	}
	for (const [category, entries] of [["Compatibility", c.ecosystemNotes], ["DLL", scan.dll.findings]]) {
		for (const entry of entries) add(category, [entry.title], entry.title, entry);
	}
	return findings;
}

export function compareDoctorFindings(before, after, beforeFolder = "", afterFolder = "", incomplete = new Set(), incompleteProject = false) {
	if (!before || !after) return null;
	const baselineLogs = new Set(before.logTriage.logNames);
	const currentLogs = new Set(after.logTriage.logNames);
	const logs = new Set([...baselineLogs, ...currentLogs]);
	const common = new Set([...logs].filter(name => baselineLogs.has(name) && currentLogs.has(name) && !incomplete.has(name)));
	const unmatched = [...logs].filter(name => !common.has(name));
	const compareProjects = !incompleteProject && before.overview.packageCount > 0 && after.overview.packageCount > 0;
	const eligible = finding => finding.category === "Log" ? common.has(finding.items[0].logName.toLowerCase()) : compareProjects;
	const baseline = indexFindings(before, beforeFolder);
	const current = indexFindings(after, afterFolder);
	const states = new Map();
	const added = [], resolved = [], notes = [];
	let unchanged = 0;
	for (const [id, finding] of current) {
		if (!eligible(finding)) continue;
		if (baseline.has(id)) {
			states.set(id,"Still present");
			unchanged++;
		} else {
			states.set(id,"New");
			added.push(finding.label);
		}
	}
	for (const [id, finding] of baseline) {
		if (!eligible(finding) || current.has(id)) continue;
		states.set(id,"Resolved");
		resolved.push(finding.label);
	}
	if (unmatched.length) notes.push("Logs missing or incomplete in one or both scans were not compared. " + unmatched.join(", ") + ".");
	if (incompleteProject) notes.push("Some project files were skipped. Only complete logs were compared.");
	else if (!compareProjects && (before.overview.packageCount || after.overview.packageCount)) notes.push("Project files were supplied for only one scan and were not compared.");
	return { added, resolved, unchanged, notes, states, comparable:compareProjects || common.size > 0 };
}
