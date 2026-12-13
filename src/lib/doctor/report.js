function uniqueValues(values) {
	return Array.from(new Set((values || []).filter(Boolean)));
}

function groupedRiskyOverrides(currentAnalysis) {
	if (!currentAnalysis?.compatibility?.riskyOverrides?.length) {
		return [];
	}
	const groups = new Map();
	for (const entry of currentAnalysis.compatibility.riskyOverrides) {
		const key = [entry.packageName || "", entry.path || "", entry.summary || "", entry.severity || "", entry.needsGuard ? "1" : "0"].join("::");
		const existing = groups.get(key);
		if (existing) {
			existing.count += 1;
			if (entry.line) existing.lines.push(entry.line);
			continue;
		}
		groups.set(key, {
			...entry,
			count: 1,
			lines: entry.line ? [entry.line] : [],
		});
	}
	return Array.from(groups.values());
}

function sourceLocation(source) {
	return source.line ? `${source.path}:${source.line}` : source.path;
}

function groupedGenericEntries(entries, signatureBuilder) {
	const groups = new Map();
	for (const entry of entries || []) {
		const key = signatureBuilder(entry);
		const existing = groups.get(key);
		if (existing) {
			existing.count += entry.count || 1;
			continue;
		}
		groups.set(key, {
			...entry,
			count: entry.count || 1,
		});
	}
	return Array.from(groups.values());
}

function scanCounts(currentAnalysis) {
	if (!currentAnalysis) {
		return [];
	}
	return [
		["Root causes", currentAnalysis.overview.rootCauses.length],
		["Log issues", currentAnalysis.logTriage.issues.length],
		["Art and audio issues", currentAnalysis.compatibility.artAudioIssues.length],
		["Modinfo wiring notes", currentAnalysis.compatibility.modinfoReasoning.length],
		["Duplicate types", currentAnalysis.compatibility.duplicateTypes.length],
		["Cross package collisions", currentAnalysis.compatibility.modpackCollisions.length],
		["Missing project files", currentAnalysis.compatibility.missingProjectFiles.length],
		["Files not wired into modinfo", currentAnalysis.compatibility.unwiredFiles.length],
		["Listed but not set to load", currentAnalysis.compatibility.listedOnlyFiles.length],
		["Weak Lua bindings", currentAnalysis.compatibility.weakLuaBindings.length],
		["Load order issues", currentAnalysis.compatibility.actionOrderIssues.length],
		["Unconfirmed text keys", currentAnalysis.compatibility.missingTextKeys.length],
		["Risky overrides", groupedRiskyOverrides(currentAnalysis).length],
		["Ecosystem notes", currentAnalysis.compatibility.ecosystemNotes.length],
		["DLL findings", currentAnalysis.dll.findings.length],
	];
}

function compareScanSummaries(beforeAnalysis, afterAnalysis, beforeFolder, afterFolder) {
	if (!beforeAnalysis || !afterAnalysis) {
		return null;
	}
	const beforeCounts = new Map(scanCounts(beforeAnalysis));
	const countLines = scanCounts(afterAnalysis).map(([label, afterCount]) => {
		const beforeCount = beforeCounts.get(label) || 0;
		const delta = afterCount - beforeCount;
		const direction = delta > 0 ? `up ${delta}` : delta < 0 ? `down ${Math.abs(delta)}` : "same count";
		return `${label}: before ${beforeCount}, after ${afterCount}, ${direction}`;
	});

	const rootCauseMap = (scan, folder) => new Map(scan.overview.rootCauses.map((entry) => {
		const id = entry.signature || entry.title;
		return [folder ? id.replace("root|missing-file|" + folder + "/", "root|missing-file|") : id, entry];
	}));
	const beforeRootCauseMap = rootCauseMap(beforeAnalysis, beforeFolder);
	const afterRootCauseMap = rootCauseMap(afterAnalysis, afterFolder);
	const newRootCauses = [];
	const resolvedRootCauses = [];
	const persistentRootCauses = [];

	for (const [key, entry] of afterRootCauseMap.entries()) {
		if (!beforeRootCauseMap.has(key)) {
			newRootCauses.push(entry);
			continue;
		}
		persistentRootCauses.push(entry);
	}
	for (const [key, entry] of beforeRootCauseMap.entries()) {
		if (!afterRootCauseMap.has(key)) {
			resolvedRootCauses.push(entry);
		}
	}

	return {
		countLines,
		newRootCauses,
		resolvedRootCauses,
		persistentRootCauses,
	};
}

function summaryListLines(title, entries, formatter) {
	if (!entries?.length) {
		return [`${title}: none`];
	}
	const lines = [`${title}:`];
	for (const entry of entries) {
		lines.push(`- ${formatter(entry)}`);
	}
	return lines;
}

export function fullReport(currentAnalysis, findings, beforeSnapshot, scannedProjectName, skippedFiles, scannedTextFileCount) {
	if (!currentAnalysis) {
		return "";
	}
	const groupedArtAudioIssues = groupedGenericEntries(currentAnalysis.compatibility.artAudioIssues, (entry) => `${entry.summary || ""}|${entry.path || ""}`);
	const groupedModinfoReasoning = groupedGenericEntries(currentAnalysis.compatibility.modinfoReasoning, (entry) => `${entry.summary || ""}|${entry.path || ""}`);
	const comparison = compareScanSummaries(beforeSnapshot?.analysis, currentAnalysis, beforeSnapshot?.folderName, scannedProjectName);
	const lines = [
		"MOD DOCTOR FULL REPORT",
		`Project: ${scannedProjectName || "Uploaded files"}`,
		`Text files scanned: ${scannedTextFileCount}`,
		...skippedFiles.map((notice) => "Coverage: " + notice),
		...(beforeSnapshot ? [`Compared against: ${beforeSnapshot.projectName}`, `Baseline text files scanned: ${beforeSnapshot.scannedTextFileCount}`, ...beforeSnapshot.skippedFiles.map((notice) => "Baseline coverage: " + notice)] : []),
		`Packages: ${currentAnalysis.overview.packageCount}`,
		`Detected ecosystems: ${currentAnalysis.overview.detectedEcosystems.length ? currentAnalysis.overview.detectedEcosystems.map((entry) => entry.label).join(", ") : "none"}`,
		"",
		"Counts",
		...scanCounts(currentAnalysis).map(([label, count]) => `- ${label}: ${count}`),
		"",
		...summaryListLines(
			"Likely root causes",
			currentAnalysis.overview.rootCauses,
			(entry) => `${entry.title} | ${entry.copy}${entry.evidence?.length ? ` | ${entry.evidence.join(" | ")}` : ""}`,
		),
		"",
		...(comparison
			? [
					"Compare before to after",
					...findings.notes,
					...summaryListLines("New findings", findings.added, (item) => item),
					...summaryListLines("Resolved findings", findings.resolved, (item) => item),
					`Still present: ${findings.unchanged}`,
					"",
					...(findings.notes.length ? [] : comparison.countLines.map((line) => `- ${line}`)),
					"",
					...(findings.notes.length ? [] : [
						...summaryListLines("New likely causes", comparison.newRootCauses, (entry) => `${entry.title} | ${entry.copy}`),
						...summaryListLines("Resolved likely causes", comparison.resolvedRootCauses, (entry) => `${entry.title} | ${entry.copy}`),
						...summaryListLines("Still present likely causes", comparison.persistentRootCauses, (entry) => `${entry.title} | ${entry.copy}`),
					]),
					"",
				]
			: []),
		"",
		...summaryListLines("Packages", currentAnalysis.overview.packages, (entry) => {
			const ecosystems = entry.detectedEcosystems?.length ? ` | ecosystems: ${entry.detectedEcosystems.map((item) => item.label).join(", ")}` : "";
			const modTitles = entry.modTitles?.length ? ` | mod names: ${entry.modTitles.join(", ")}` : "";
			return `${entry.name} | ${entry.rootPath} | modinfo ${entry.modinfoFiles}, SQL ${entry.sqlFiles}, XML ${entry.xmlFiles}, Lua ${entry.luaFiles}${modTitles}${ecosystems}`;
		}),
		"",
		...summaryListLines("Fix first", currentAnalysis.overview.priorityChecks, (item) => [
			item.title, item.sources[0] && sourceLocation(item.sources[0]), item.sources[0]?.excerpt, item.advice,
		].filter(Boolean).join(" | ")),
		"",
		...summaryListLines("Detected ecosystems", currentAnalysis.overview.detectedEcosystems, (entry) => `${entry.label} | ${uniqueValues(entry.files).join(" | ")}`),
		"",
		...summaryListLines(
			"Log issues",
			currentAnalysis.logTriage.issues,
			(entry) =>
				[`${entry.logPath}:${entry.partialLog ? "tail " : ""}${entry.lineNumber}`, entry.title, entry.excerpt,
					entry.count > 1 && `${entry.count} occurrences`, ...(entry.relatedPaths || []), entry.nextSteps?.[0]].filter(Boolean).join(" | "),
		),
		"",
		...summaryListLines(
			"Art and audio issues",
			groupedArtAudioIssues,
			(entry) => [entry.summary, entry.locations?.length ? entry.locations.map((site) => site.path + ":" + site.line).join(", ") : entry.path,
				entry.count > 1 && `${entry.count} occurrences`].filter(Boolean).join(" | "),
		),
		"",
		...summaryListLines(
			"Modinfo wiring notes",
			groupedModinfoReasoning,
			(entry) => [entry.summary, entry.path, entry.locations?.map(sourceLocation).join(", "), entry.advice, entry.count > 1 && `${entry.count} occurrences`].filter(Boolean).join(" | "),
		),
		"",
		...summaryListLines("Files not wired into modinfo", currentAnalysis.compatibility.unwiredFiles, (entry) => `${entry.summary} | ${entry.path}`),
		"",
		...summaryListLines("Listed but not set to load", currentAnalysis.compatibility.listedOnlyFiles, (entry) => `${entry.summary} | ${entry.path}`),
		"",
		...summaryListLines("Weak Lua bindings", currentAnalysis.compatibility.weakLuaBindings, (entry) => `${entry.summary} | ${entry.path}`),
		"",
		...summaryListLines("Load order issues", currentAnalysis.compatibility.actionOrderIssues, (entry) => `${entry.summary} | ${entry.path}`),
		"",
		...summaryListLines("Missing project files", currentAnalysis.compatibility.missingProjectFiles, (entry) => `${entry.path} (${entry.packageName || "unknown package"})`),
		"",
		...summaryListLines("Risky overrides", groupedRiskyOverrides(currentAnalysis), (entry) => `${entry.summary} | ${entry.path}${entry.lines.length ? ":" + entry.lines.join(", ") : ""}${entry.count > 1 ? ` | ${entry.count} occurrences` : ""}`),
		"",
		...summaryListLines(
			"Duplicate types",
			currentAnalysis.compatibility.duplicateTypes,
			(entry) =>
				`${entry.table}.${entry.type} | defined ${entry.count} times | ${uniqueValues(entry.entries.map((item) => item.path)).join(" | ")}`,
		),
		...summaryListLines("Cross package collisions", currentAnalysis.compatibility.modpackCollisions, (entry) =>
			`${entry.table}.${entry.type} | ${entry.packageNames.join(", ")} | ${uniqueValues(entry.entries.map((item) => item.path)).join(" | ")}`),
		"",
		...summaryListLines("Text keys not confirmed in this package or the stock index", currentAnalysis.compatibility.missingTextKeys, (entry) => `${entry.key} | ${uniqueValues(entry.paths).join(" | ")}`),
		"",
		...summaryListLines("Ecosystem notes", currentAnalysis.compatibility.ecosystemNotes, (entry) => `${entry.title} | ${entry.copy}`),
		"",
		...summaryListLines("DLL findings", currentAnalysis.dll.findings, (entry) => entry.title),
	];
	return lines.join("\n");
}


export function summaryText(snapshot, rows, comparison) {
	const lines = ["MOD DOCTOR · "+snapshot.projectName,
		snapshot.scannedTextFileCount+" text files · "+snapshot.analysis.overview.logFiles+" logs",
		...snapshot.skippedFiles,
	];
	if (comparison) lines.push("Changes · "+comparison.added.length+" new · "+comparison.unchanged+" still present · "+comparison.resolved.length+" resolved", ...comparison.notes);
	if (!rows.length) lines.push(comparison ? "No comparable findings." : "No issues detected in scanned content.");
	for (const row of rows) lines.push([row.change,row.level,row.title,row.path+(row.line ? (row.partial ? " · tail ":" · ")+row.line:""),row.count>1 && row.count+" occurrences"].filter(Boolean).join(" · "));
	return lines.join("\n");
}

