<script>
	import { tick, onDestroy } from "svelte";
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";
	import { isDoctorLog, readDoctorFile, normalizeDoctorPath } from "../utils/modDoctorInput.js";
	import { compareDoctorFindings } from "../utils/modDoctorCompare.js";
	const MOD_DOCTOR_LINKS = [
		{
			label: "Schema Browser",
			description: "Open tables mentioned by the scanner and confirm row names, columns, and patch targets.",
			href: "/schema-browser",
		},
		{
			label: "Lua API Explorer",
			description: "Cross-check methods and GameEvents when Lua log lines point at hook or API mistakes.",
			href: "/lua-api-explorer",
		},
		{
			label: "Pattern Library",
			description: "Jump to implementation recipes when the scanner flags missing safety checks or risky overrides.",
			href: "/pattern-library",
		},
		{
			label: ".modinfo Builder",
			description: "Use the builder if the scan shows missing References, Dependencies, or conflict blocks.",
			href: "/modinfo-builder",
		},
	];

	let folderInputEl;
	let beforeFolderInputEl;
	let beforeLogInputEl;
	let logInputEl;
	let statusMessage = "";
	let busy = false;
	let analysis = null;
	$: visiblePriorityChecks = (analysis?.overview.priorityChecks || []).filter((check) => !check.logEvidence).slice(0, 3);
	let beforeSnapshot = null;
	let compareMode = false;
	let scannedProjectName = "";
	let skippedFiles = [];
	let scannedTextFileCount = 0;
	let resultsSectionEl;
	let doctorWorker = null;
	let summaryCopyMessage = "";
	let currentFolderFiles = [];
	let currentLogFiles = [];
	let beforeFolderFiles = [];
	let beforeLogFiles = [];
	$: comparison = compareDoctorFindings(beforeSnapshot?.analysis, analysis, beforeSnapshot?.folderName, scannedProjectName);
	$: reportText = llmSummaryText(analysis, comparison, beforeSnapshot, scannedProjectName, skippedFiles, scannedTextFileCount);
	onDestroy(() => doctorWorker?.terminate());

	function triggerFolderUpload() {
		folderInputEl?.click();
	}

	function triggerBeforeFolderUpload() {
		beforeFolderInputEl?.click();
	}

	function triggerLogUpload() {
		logInputEl?.click();
	}

	function setCompareMode(enabled) {
		compareMode = Boolean(enabled);
		if (compareMode) {
			return;
		}
		beforeSnapshot = null;
		beforeFolderFiles = [];
		beforeLogFiles = [];
	}

	function ensureDoctorWorker() {
		if (doctorWorker) {
			return doctorWorker;
		}
		doctorWorker = new Worker(new URL("../workers/mod-doctor.worker.js", import.meta.url), {
			type: "module",
		});
		return doctorWorker;
	}

	function analyzeRecordsInWorker(records) {
		return new Promise((resolve, reject) => {
			const worker = ensureDoctorWorker();

			const cleanup = () => {
				worker.removeEventListener("message", onMessage);
				worker.removeEventListener("error", onError);
			};

			const onMessage = (event) => {
				const payload = event?.data;
				if (!payload || typeof payload !== "object") {
					return;
				}
				if (payload.type === "status") {
					statusMessage = payload.message || statusMessage;
					return;
				}
				if (payload.type === "result") {
					cleanup();
					resolve(payload.analysis);
					return;
				}
				if (payload.type === "error") {
					cleanup();
					reject(new Error(payload.message || "Unable to analyze the uploaded files in this browser worker."));
				}
			};

			const onError = () => {
				cleanup();
				reject(new Error("The browser worker failed while analyzing the uploaded files."));
			};

			worker.addEventListener("message", onMessage);
			worker.addEventListener("error", onError);
			worker.postMessage({
				type: "analyze",
				records,
			});
		});
	}

	async function handleFolderChange(event) {
		const files = Array.from(event.currentTarget.files || []);
		event.currentTarget.value = "";
		if (!files.length) return;
		if (currentFolderFiles.length) currentLogFiles = [];
		currentFolderFiles = files;
		await runCurrentScan();
	}

	async function handleBeforeFolderChange(event) {
		const files = Array.from(event.currentTarget.files || []);
		event.currentTarget.value = "";
		if (!files.length) return;
		if (beforeFolderFiles.length) beforeLogFiles = [];
		beforeFolderFiles = files;
		await runBeforeScan();
	}

	async function handleLogChange(event, baseline = false) {
		const logs = Array.from(event.currentTarget.files || []).filter((file) => isDoctorLog(file.name));
		event.currentTarget.value = "";
		if (!logs.length) {
			statusMessage = "Choose Database.log, xml.log, Lua.log, Modding.log, or stopwatch.log.";
			return;
		}
		const names = new Set(logs.map((file) => file.name.toLowerCase()));
		const previous = baseline ? beforeLogFiles : currentLogFiles;
		const next = [...previous.filter((file) => !names.has(file.name.toLowerCase())), ...logs];
		if (baseline) {
			beforeLogFiles = next;
			await runBeforeScan();
		} else {
			currentLogFiles = next;
			await runCurrentScan();
		}
	}

	function dedupeFiles(files) {
		const seen = new Set();
		const output = [];
		for (const file of files || []) {
			const key = [normalizeDoctorPath(file.webkitRelativePath || file.name || ""), String(file.size || 0), String(file.lastModified || 0)].join("|");
			if (seen.has(key)) {
				continue;
			}
			seen.add(key);
			output.push(file);
		}
		return output;
	}

	async function scanUploadedFiles(folderFilesLike, looseLogFilesLike, label) {
		const folderFiles = Array.from(folderFilesLike || []);
		const looseLogFiles = Array.from(looseLogFilesLike || []);
		if (!folderFiles.length && !looseLogFiles.length) {
			throw new Error(`No files were added for the ${label} scan.`);
		}

		const records = [];
		let textCount = 0;
		const skipped = [];
		const folderName = inferFolderName(folderFiles);
		const allFiles = dedupeFiles([...folderFiles, ...looseLogFiles]);

		for (let index = 0; index < allFiles.length; index += 1) {
			const file = allFiles[index];
			if (index === 0 || index % 25 === 0 || index === allFiles.length - 1) {
				statusMessage = `Reading ${label} files (${Math.min(index + 1, allFiles.length)}/${allFiles.length})...`;
				await tick();
				await yieldToBrowser();
			}
			const input = await readDoctorFile(file);
			if (!input) continue;
			records.push(input.record);
			if (typeof input.record.text === "string") textCount++;
			if (input.notice) skipped.push(input.notice);
		}

		if (!records.some((record) => typeof record.text === "string" && (isDoctorLog(record.path) || /\.(modinfo|sql|xml|lua)$/i.test(record.path)))) {
			throw new Error("No readable .modinfo, .sql, .xml, .lua, or supported log files were found in the upload.");
		}

		statusMessage = `Analyzing ${label} files (${records.length})...`;
		await tick();
		const nextAnalysis = await analyzeRecordsInWorker(records);
		return {
			analysis: nextAnalysis,
			folderName,
			skipped,
			recordsCount: textCount,
		};
	}

	async function runBeforeScan() {
		if (!beforeFolderFiles.length && !beforeLogFiles.length) {
			return;
		}
		busy = true;
		beforeSnapshot = null;
		statusMessage = "";
		summaryCopyMessage = "";
		try {
			const result = await scanUploadedFiles(beforeFolderFiles, beforeLogFiles, "before");
			beforeSnapshot = {
				analysis: result.analysis,
				folderName: result.folderName,
				projectName: result.folderName || "Baseline logs",
				scannedTextFileCount: result.recordsCount,
				skippedFiles: result.skipped,
			};
			statusMessage = analysis ? "Comparison updated." : "Baseline ready. Add the current folder or logs to compare.";
		} catch (error) {
			statusMessage = error?.message || "Unable to analyze the baseline files.";
		} finally {
			busy = false;
		}
	}

	async function runCurrentScan() {
		if (!currentFolderFiles.length && !currentLogFiles.length) {
			return;
		}

		busy = true;
		statusMessage = "";
		analysis = null;
		summaryCopyMessage = "";
		skippedFiles = [];
		scannedTextFileCount = 0;

		try {
			const result = await scanUploadedFiles(currentFolderFiles, currentLogFiles, "current");
			analysis = result.analysis;
			scannedProjectName = result.folderName;
			scannedTextFileCount = result.recordsCount;
			skippedFiles = result.skipped;
			const findingCount = totalFindingCount(analysis);
			statusMessage =
				findingCount > 0
					? `Scanned ${result.recordsCount} text file${result.recordsCount === 1 ? "" : "s"}${result.folderName ? ` from ${result.folderName}` : ""} and found ${findingCount} thing${findingCount === 1 ? "" : "s"} to review.${beforeSnapshot ? ` Compared against ${beforeSnapshot.projectName}.` : ""}`
					: `Scanned ${result.recordsCount} text file${result.recordsCount === 1 ? "" : "s"}${result.folderName ? ` from ${result.folderName}` : ""} and did not find any obvious problems in this pass.${beforeSnapshot ? ` Compared against ${beforeSnapshot.projectName}.` : ""}`;
			await tick();
			resultsSectionEl?.scrollIntoView({ behavior: "smooth", block: "start" });
		} catch (error) {
			statusMessage = error?.message || "Unable to analyze the uploaded files.";
		} finally {
			busy = false;
		}
	}

	function clearScan() {
		analysis = null;
		beforeSnapshot = null;
		statusMessage = "";
		scannedProjectName = "";
		summaryCopyMessage = "";
		skippedFiles = [];
		scannedTextFileCount = 0;
		currentFolderFiles = [];
		currentLogFiles = [];
		beforeFolderFiles = [];
		beforeLogFiles = [];
	}

	function inferFolderName(files) {
		for (const file of files || []) {
			const relative = normalizeDoctorPath(file.webkitRelativePath || "");
			if (relative.includes("/")) {
				return relative.split("/")[0];
			}
		}
		return "";
	}

	function yieldToBrowser() {
		return new Promise((resolve) => setTimeout(resolve, 0));
	}

	function totalFindingCount(currentAnalysis) {
		if (!currentAnalysis) {
			return 0;
		}
		return (
			currentAnalysis.logTriage.issues.length +
			currentAnalysis.compatibility.duplicateTypes.length +
			currentAnalysis.compatibility.modpackCollisions.length +
			currentAnalysis.compatibility.unwiredFiles.length +
			currentAnalysis.compatibility.listedOnlyFiles.length +
			currentAnalysis.compatibility.missingProjectFiles.length +
			currentAnalysis.compatibility.weakLuaBindings.length +
			currentAnalysis.compatibility.actionOrderIssues.length +
			currentAnalysis.compatibility.missingTextKeys.length +
			currentAnalysis.compatibility.riskyOverrides.length +
			currentAnalysis.compatibility.artAudioIssues.length +
			currentAnalysis.compatibility.modinfoReasoning.length +
			currentAnalysis.compatibility.ecosystemNotes.length +
			currentAnalysis.dll.findings.length
		);
	}

	function isCleanScan(currentAnalysis) {
		return Boolean(currentAnalysis) && totalFindingCount(currentAnalysis) === 0;
	}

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

	function llmSummaryText(currentAnalysis, findings, beforeSnapshot, scannedProjectName, skippedFiles, scannedTextFileCount) {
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
						...comparison.countLines.map((line) => `- ${line}`),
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

	async function copyFullReport() {
		if (!analysis || !navigator?.clipboard?.writeText) {
			summaryCopyMessage = "Copy is not available in this browser.";
			return;
		}
		try {
			await navigator.clipboard.writeText(reportText);
			summaryCopyMessage = "Full report copied.";
		} catch {
			summaryCopyMessage = "Unable to copy the report.";
		}
	}
</script>

<section class="mod-doctor-page themed-controls stack">
	<header class="hero mod-doctor-hero">
		<div class="stack half">
			<h1>Mod Doctor</h1>
			<p>Check a Civ V mod’s files and trace errors from the game logs. Files are scanned in your browser.</p>
		</div>
	</header>

	<section class="surface-panel surface-panel--compact mod-doctor-upload">
		<div class="stack half">
			<h2 class="section-title">Scan a mod or its logs</h2>
			<p class="card-copy">Choose the folder containing the .modinfo file. You can also start with Database.log, xml.log, Lua.log, Modding.log, or stopwatch.log from the run you want to investigate.</p>
		</div>

		<div class="inline half flex-wrap">
			{#if compareMode}
				<button type="button" class="mod-doctor-button" onclick={triggerBeforeFolderUpload} disabled={busy}>Upload Before Folder</button>
				<button type="button" class="mod-doctor-button" onclick={() => beforeLogInputEl?.click()} disabled={busy}>Add Baseline Logs</button>
			{/if}
			<button type="button" class="mod-doctor-button mod-doctor-button-primary" onclick={triggerFolderUpload} disabled={busy}>Upload Current Folder</button>
			<button type="button" class="mod-doctor-button" onclick={triggerLogUpload} disabled={busy}>Add Current Logs</button>
			<button type="button" class="mod-doctor-button" onclick={clearScan} disabled={busy || (!analysis && !beforeSnapshot && !statusMessage)}>Clear</button>

			<button type="button" aria-pressed={compareMode} class:selected={compareMode} class="mod-doctor-button margin-inline-start-auto" onclick={() => setCompareMode(!compareMode)} disabled={busy}>
				{compareMode ? "Turn Off Compare" : "Turn On Compare"}
			</button>
		</div>

		<input bind:this={beforeFolderInputEl} class="mod-doctor-hidden-input" type="file" webkitdirectory multiple onchange={handleBeforeFolderChange} />
		<input bind:this={folderInputEl} class="mod-doctor-hidden-input" type="file" webkitdirectory multiple onchange={handleFolderChange} />
		<input bind:this={beforeLogInputEl} aria-label="Baseline logs" class="mod-doctor-hidden-input" type="file" multiple accept=".log,text/plain" onchange={(event) => handleLogChange(event, true)} />
		<input bind:this={logInputEl} aria-label="Current logs" class="mod-doctor-hidden-input" type="file" multiple accept=".log,text/plain" onchange={handleLogChange} />

		{#if !busy && !analysis && !beforeSnapshot && !statusMessage}
			<details class="doctor-example">
				<summary>Example diagnosis</summary>
				<div class="doctor-example-body">
					<div class="stack half">
						<strong>Database.log</strong>
						<code class="priority-sql">[12.5] no such table: Civilzations</code>
					</div>
					<div class="stack half">
						<h3>Check the table name</h3>
						<p class="card-copy">Civ V uses <code>Civilizations</code>. Search your SQL files for <code>Civilzations</code>, correct the spelling, then reload the mod and check the log again.</p>
					</div>
				</div>
			</details>
		{/if}

		{#if compareMode && beforeSnapshot}
			<p class="card-copy">Baseline loaded: <strong>{beforeSnapshot.projectName}</strong> with {beforeSnapshot.scannedTextFileCount} text files.</p>
		{/if}

		{#if busy}
			<p class="status status-loading" role="status" aria-live="polite">
				<span class="status-spinner" aria-hidden="true"></span>
				<span>{statusMessage || "Scanning uploaded files..."}</span>
			</p>
		{:else if statusMessage}
			<p class="status" role="status" aria-live="polite">{statusMessage}</p>
		{/if}

		{#if skippedFiles.length}
			<div class="mod-doctor-chip-row">
				{#each skippedFiles as item (item)}
					<span class="mod-doctor-chip">{item}</span>
				{/each}
			</div>
		{/if}

		{#if analysis}
			<section class="mod-doctor-results stack">
				<section bind:this={resultsSectionEl} class="surface-panel surface-panel--compact mod-doctor-summary-panel">
					<div class="inline between flex-wrap half align-start">
						<div class="stack quarter">
							<h2 class="section-title">Mod Doctor Report</h2>
							<p class="card-copy">{scannedProjectName || "Game logs"} · {analysis.overview.packageCount} package{analysis.overview.packageCount === 1 ? "" : "s"} · {analysis.overview.logFiles} log{analysis.overview.logFiles === 1 ? "" : "s"}</p>
						</div>
						<div class="stack quarter align-start">
							<button type="button" class="mod-doctor-button copy-report" onclick={copyFullReport}>Copy Full Report</button>
							{#if summaryCopyMessage}
								<p class="card-copy" role="status">{summaryCopyMessage}</p>
							{/if}
						</div>
					</div>
					{#if comparison}
						<section class="doctor-comparison" aria-label="Changes since baseline">
							<h3>Changes since baseline</h3>
							{#each comparison.notes as note}<p class="card-copy">{note}</p>{/each}
							{#if skippedFiles.length || beforeSnapshot?.skippedFiles.length}
								<p class="card-copy">Only scanned content is compared. See coverage notes in the full report.</p>
							{/if}
							{#each [["New", comparison.added], ["Resolved", comparison.resolved]] as [label, items]}
								{#if items.length}
									<details open={items.length <= 5}><summary>{label} ({items.length})</summary>
										<ul>{#each items as item}<li>{item}</li>{/each}</ul>
									</details>
								{/if}
							{/each}
							<p class="card-copy">{comparison.added.length || comparison.resolved.length ? "" : "No changes in comparable findings. "}{comparison.unchanged} still present.</p>
						</section>
					{/if}
					{#if analysis.logTriage.issues.length}
						<h3>Log evidence</h3>
						<p class="card-copy">Compare with a run without your mod before attributing a message to it.</p>
						{#each analysis.logTriage.issues.slice(0, 5) as issue}
							<div class="doctor-log-issue">
								<strong>{issue.title}</strong>
								<small>{issue.logPath} · {issue.partialLog ? "tail line" : "line"} {issue.lineNumber}{issue.count > 1 ? ` · ${issue.count} occurrences` : ""}</small>
								<code>{issue.excerpt}</code>
								<p>{issue.nextSteps?.[0]}</p>
							</div>
						{/each}
					{/if}
					{#if visiblePriorityChecks.length}
						<section class="priority-section" aria-label="What to check first">
							<h3>What to check first</h3>
							<ol class="priority-list" role="list">
								{#each visiblePriorityChecks as check, index}
									<li>
										<span class="priority-number" aria-hidden="true">0{index + 1}</span>
										<div class="priority-body">
											<strong>{check.title}</strong>
											{#if check.sources[0]}
												<code class="priority-path">{sourceLocation(check.sources[0])}</code>
												{#if check.sources[0].excerpt}<code class="priority-sql">{check.sources[0].excerpt}</code>{/if}
											{/if}
											{#if check.advice}<p>{check.advice}</p>{/if}
											{#if check.sources.length > 1}
												<details>
													<summary>{check.sources.length - 1} more {check.sources[0]?.excerpt ? (check.sources.length === 2 ? "statement" : "statements") : (check.sources.length === 2 ? "location" : "locations")}</summary>
													{#each check.sources.slice(1) as source}
														<div class="priority-source">
															<code class="priority-path">{sourceLocation(source)}</code>
															{#if source.excerpt}<code class="priority-sql">{source.excerpt}</code>{/if}
														</div>
													{/each}
												</details>
											{/if}
										</div>
									</li>
								{/each}
							</ol>
						</section>
					{/if}
					<details class="doctor-full-report">
						<summary>Full diagnostic report</summary>
						<pre class="mod-doctor-code mod-doctor-summary-code"><code>{reportText}</code></pre>
					</details>
				</section>
			</section>
		{/if}
	</section>

	<HelpfulLinksPanel ariaLabel="Related mod doctor tools" links={MOD_DOCTOR_LINKS} tone="support" />
</section>

<style>
	.mod-doctor-page {
		--control-accent: var(--surface-support-highlight);
		gap: 1rem;
	}

	.mod-doctor-hero {
		--page-hero-border: var(--mod-doctor-border);
	}

	.mod-doctor-upload,
	.mod-doctor-summary-panel {
		border-color: color-mix(in oklch, var(--surface-support-border) 64%, var(--panel-border));
		background: color-mix(in oklch, var(--surface-support-panel) 42%, var(--panel-bg));
	}

	.mod-doctor-hidden-input {
		display: none;
	}

	.mod-doctor-results {
		gap: 0.8rem;
	}

	.doctor-example {
		border-block-start: 1px solid var(--panel-border);
	}

	.doctor-example summary {
		padding-block: 0.65rem;
		color: var(--surface-support-highlight-strong);
		font-weight: 700;
		cursor: pointer;
	}

	.doctor-example[open] > summary::before {
		content: "−";
	}

	.doctor-example-body {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		align-items: start;
		gap: 1rem;
		padding-block: 0.4rem;
	}

	.doctor-example-body h3,
	.doctor-example-body p {
		margin: 0;
	}

	.doctor-log-issue { display: grid; gap: 0.3rem; padding-block: 0.7rem; border-block-start: 1px solid var(--panel-border); overflow-wrap: anywhere; }
	.doctor-log-issue small { color: var(--muted-ink); }
	.doctor-log-issue p { margin: 0; }
	.doctor-full-report summary { cursor: pointer; font-weight: 700; padding-block: 0.6rem; }
	.doctor-comparison { display: grid; gap: 0.5rem; overflow-wrap: anywhere; }
	.doctor-comparison summary { cursor: pointer; font-weight: 700; }
	.doctor-comparison ul { margin-block: 0.5rem; padding-inline-start: 1.5rem; }

	.priority-section, .priority-body, .priority-source { display: grid; gap: 0.35rem; min-inline-size: 0; }
	.priority-section { margin-block: 1rem 0.5rem; }
	.priority-list { list-style: none; margin: 0; padding: 0; }
	.priority-list > li { display: grid; grid-template-columns: 2ch minmax(0, 1fr); align-items: baseline; gap: 0.75rem; padding-block: 0.7rem; border-block-start: 1px solid var(--panel-border); }
	.priority-number { font: 700 0.8rem ui-monospace, monospace; color: var(--surface-support-highlight); }
	.priority-body { overflow-wrap: anywhere; }
	.priority-body p { margin: 0; color: var(--muted-ink); }
	.priority-path, .priority-sql { font-size: 0.85rem; }
	.priority-path { color: var(--ink); }
	.priority-sql { white-space: pre-wrap; background: var(--input-bg); border-inline-start: 2px solid var(--surface-support-border); padding: 0.4rem 0.65rem; }
	.priority-body summary { cursor: pointer; font-weight: 700; }
	.priority-source { margin-block-start: 0.55rem; }

	.mod-doctor-button {
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 70%, var(--panel-border));
		background: color-mix(in oklch, var(--control-bg) 90%, var(--surface-support-panel));
		color: var(--ink);
		border-radius: 0.8rem;
		padding: 0.8rem 1rem;
		font: inherit;
		font-weight: 700;
	}

	.mod-doctor-button-primary {
		background: color-mix(in oklch, var(--surface-support-highlight) 24%, var(--control-bg));
	}

	.mod-doctor-button.copy-report { padding: 0.35rem 0.8rem; min-block-size: 2rem; }

	.mod-doctor-chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 60%, var(--panel-border));
		background: color-mix(in oklch, var(--control-bg) 92%, var(--surface-support-panel));
		color: var(--muted-ink);
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		padding: 0.25rem 0.55rem;
	}

	.mod-doctor-chip-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.mod-doctor-code {
		margin: 0;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.84rem;
		line-height: 1.55;
		overflow-wrap: anywhere;
	}

	.mod-doctor-code {
		padding: 0.9rem 1rem;
		border-radius: 0.85rem;
		background: color-mix(in oklch, black 18%, var(--input-bg));
		border: 1px solid color-mix(in oklch, var(--surface-support-border) 40%, var(--panel-border));
		white-space: pre-wrap;
	}

	.mod-doctor-summary-panel {
		gap: 0.75rem;
	}

	.mod-doctor-summary-code {
		max-block-size: 42rem;
		overflow: auto;
		font-size: 0.8rem;
		line-height: 1.45;
	}

	:global(.mod-doctor-upload.surface-panel) {
		--surface-panel-padding: 1rem;
	}
</style>
