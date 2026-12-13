<svelte:options runes={true} />

<script>
	import { onDestroy } from "svelte";
	import { followSection } from "../utils/sectionNavigation.js";
	import ToolCompanionPanel from "./ToolCompanionPanel.svelte";
	import { pickEntries, dropEntries, hashEntries, isDevelopment, formatBytes } from "../publishing/files.js";
	import { receiveProject, sendProject, goToTool, workspace, desktop } from "../publishing/session.js";
	import { archiveName, category, packageTree, readManifest, reviewPaths, validOutput } from "../publishing/packReview.js";
	import { buildPackage, downloadPackage } from "../publishing/packBuild.js";
	import "../publishing/publish.css";

	const companionTools = [
		{
			title: ".modinfo Builder",
			href: "/modinfo-builder?section=source",
			copy: "Scan your mod folder to generate the file list and MD5 hashes.",
		},
		{
			title: "Workshop Uploader",
			href: "/workshop-uploader?section=downloads",
			copy: "Download the desktop app to publish or update your mod.",
		},
		{
			title: "Mod Doctor",
			href: "/mod-doctor?section=folder",
			copy: "Scan your folder for missing files and manifest errors.",
		},
		{
			title: "Community Links",
			href: "/community-links?section=cmc",
			copy: "Share your release and ask for feedback on Discord or Reddit.",
		},
	];

	const incoming = receiveProject("packager");
	const prior = incoming ? null : workspace.packager;
	let project = $state.raw(incoming ?? prior?.project ?? null);
	let prefix = $state(prior?.prefix ?? "");
	let excluded = $state.raw(incoming?.excluded ?? prior?.excluded ?? new Set());
	let customName = $state(prior?.customName ?? null);
	let result = $state.raw(prior?.result ?? null);
	let folderInput, fileInput;
	let dragOver = $state(false);
	let reading = $state(false);
	let building = $state(false);
	let message = $state("");
	let error = $state("");
	let copied = $state(false);
	let buildController;

	const busy = $derived(reading || building);
	const folderName = $derived(prefix ? prefix.split("/").at(-2) : project?.name);
	const candidates = $derived((project?.entries ?? []).flatMap(({path, file}, index) =>
		path.startsWith(prefix) ? [{path: path.slice(prefix.length), file, index}] : []));
	const included = $derived(candidates.filter(row => !excluded.has(row.index)));
	const tree = $derived(packageTree(candidates, excluded));
	const manifests = $derived(included.filter(row => /\.modinfo$/i.test(row.path)));
	const root = $derived(manifests.length === 1 && !manifests[0].path.includes("/") ? manifests[0] : null);
	const groups = $derived.by(() => {
		const types = new Map();
		for (const {path, file} of included) {
			const type = category(path);
			const group = types.get(type) ?? {type, count: 0, bytes: 0};
			group.count++;
			group.bytes += file.size;
			types.set(type, group);
		}
		return [...types.values()];
	});

	let report = $state.raw(null);
	let hashProgress = $state("");
	const manifest = $derived(report?.manifest);
	const suggested = $derived(archiveName(manifest?.name || folderName, manifest?.version));
	const output = $derived((customName ?? suggested).trim());
	const devFiles = $derived(included.filter(row => isDevelopment(row.path)));
	const suggestedExclusions = $derived(devFiles.filter(row =>
		!report?.references.has(row.path) && !/\.modinfo$/i.test(row.path)));
	const ready = $derived(report?.verified && !busy && validOutput(output));

	// A new selection invalidates the last review, including any pending reads.
	$effect(() => {
		const controller = new AbortController();
		report = null;
		hashProgress = "";
		if (project) void validate(included, root, controller.signal);
		return () => controller.abort();
	});

	async function validate(rows, entry, signal) {
		let manifest;
		let issue;
		if (entry) {
			try {
				manifest = readManifest(await entry.file.text());
			} catch (err) {
				issue = entry.path + " · " + err.message;
			}
		}
		if (signal.aborted) return;
		const review = { ...reviewPaths(rows, manifest), manifest, changes: [] };
		if (issue) review.issues.push(issue);
		report = review;
		if (!manifest || review.duplicates.length || review.missing.length || review.issues.length) return;
		hashProgress = "Verifying file hashes…";
		try {
			const hashes = await hashEntries(review.toHash, signal, (done, total, path) => {
				if (!signal.aborted) hashProgress = "Verifying " + done + " of " + total + " · " + path;
			});
			if (signal.aborted) return;
			const changes = review.toHash.filter(row => review.references.get(row.path) !== hashes.get(row.path));
			report = { ...review, verified: true, changes };
		} catch (err) {
			if (!signal.aborted) report = { ...review, issues: [err.message] };
		} finally {
			if (!signal.aborted) hashProgress = "";
		}
	}

	function clearOutput() {
		result = null;
		copied = false;
		message = error = "";
	}

	function setRoot(value) {
		prefix = value;
		excluded = new Set();
		customName = null;
		clearOutput();
	}

	function select(next) {
		if (next && !next.entries.length) {
			error = "No files found. Choose the folder containing your .modinfo and mod files.";
			return;
		}
		project = next;
		setRoot("");
	}

	function pick(input) {
		if (input.files.length) select(pickEntries(input.files));
		input.value = "";
	}

	async function drop(event) {
		event.preventDefault();
		dragOver = false;
		if (busy) return;
		reading = true;
		try {
			select(await dropEntries(event.dataTransfer));
		} catch (err) {
			error = "Could not read the drop. Choose the folder instead. " + err.message;
		} finally {
			reading = false;
		}
	}

	function include(keys, checked) {
		const next = new Set(excluded);
		for (const key of keys) checked ? next.delete(key) : next.add(key);
		excluded = next;
		clearOutput();
	}

	function transfer(tool) {
		sendProject(tool, { from: "packager", name: folderName, entries: included.map(({path, file}) => ({path, file})) });
	}

	async function build() {
		if (!ready) return;
		const name = /\.civ5mod$/i.test(output) ? output : output + ".civ5mod";
		buildController = new AbortController();
		const { signal } = buildController;
		building = true;
		copied = false;
		error = "";
		message = "Preparing archive…";
		try {
			const archive = await buildPackage(desktop, included, name, signal, value => message = value);
			if (archive && !signal.aborted) {
				result = { ...archive, name: archive.outputFilePath?.split(/[\\/]/).pop() || name, original: tree.bytes };
				if (result.blob) downloadPackage(result);
			}
		} catch (err) {
			if (!signal.aborted) error = err.message;
		} finally {
			message = signal.aborted ? "Packaging cancelled." : "";
			building = false;
			buildController = null;
		}
	}

	async function copyPath() {
		try {
			await navigator.clipboard.writeText(result.outputFilePath);
			copied = true;
		} catch {
			error = "Copy the archive path from the result below.";
		}
	}

	function shortcut(event) {
		if (event.target !== document.body && !event.target?.closest?.(".civ5mod-page")) return;
		if (event.defaultPrevented || event.repeat || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
		if (event.key === "Enter" && ready) {
			event.preventDefault();
			void build();
		} else if (event.key.toLowerCase() === "o" && !busy) {
			event.preventDefault();
			folderInput.click();
		}
	}

	onDestroy(() => {
		buildController?.abort();
		workspace.packager = { project, prefix, excluded, customName, result };
	});
</script>

<svelte:window onkeydown={shortcut} />

{#snippet folderCheck(folder)}
	<input type="checkbox" aria-label={"Include " + (folder.path || "all files")}
		checked={folder.count === folder.keys.length} indeterminate={folder.count > 0 && folder.count < folder.keys.length}
		disabled={busy} onchange={event => include(folder.keys, event.currentTarget.checked)} />
{/snippet}

{#snippet folderRows(node)}
	{#each [...node.folders.values()] as folder (folder.path)}
		<div class="branch">
			{@render folderCheck(folder)}
			<details>
				<summary>{folder.name} <span class="muted">{folder.count}/{folder.keys.length} · {formatBytes(folder.bytes)}</span></summary>
				{@render folderRows(folder)}
			</details>
		</div>
	{/each}
	{#each node.files as file (file.index)}
		<label class="file-row">
			<input type="checkbox" disabled={busy} checked={!excluded.has(file.index)}
				onchange={event => include([file.index], event.currentTarget.checked)} />
			<span>{file.name} {#if isDevelopment(file.path)}<small class="warning">Review</small>{/if}</span>
			<span class="muted">{formatBytes(file.file.size)}</span>
		</label>
	{/each}
{/snippet}

<section class="publish civ5mod-page" use:followSection>
	<header class="pub-hero">
		<h1>.civ5mod Packager</h1>
		<span class="muted">Processed locally on your device</span>
	</header>

	<section class="pub-card pub-stack" data-section="package" tabindex="-1" aria-label="Package your mod">
		<input hidden type="file" multiple webkitdirectory bind:this={folderInput} onchange={event => pick(event.currentTarget)} />
		<input hidden type="file" multiple bind:this={fileInput} onchange={event => pick(event.currentTarget)} />
		<div class="pub-row selection">
			<button class="drop" class:filled={project} class:dragOver disabled={busy} onclick={() => folderInput.click()}
				ondragover={event => { event.preventDefault(); dragOver = true; }}
				ondragleave={() => dragOver = false} ondrop={drop}
				aria-label={project ? "Select a new folder. Current folder " + folderName + ", " + included.length + " of " + candidates.length + " files, " + formatBytes(tree.bytes) : undefined}
				aria-keyshortcuts="Control+O Meta+O">
				{#if reading}
					<strong>Reading folder…</strong>
				{:else if project}
					<strong>{project.name}{prefix ? "/" + prefix.slice(0, -1) : ""}</strong>
					<span class="muted">{included.length} of {candidates.length} files · {formatBytes(tree.bytes)}</span>
				{:else}
					<strong>Choose a mod folder</strong>
					<span class="muted">Or drop it here with its .modinfo and all subfolders</span>
				{/if}
			</button>
			{#if project}
				<button disabled={busy} onclick={() => folderInput.click()}>Replace folder</button>
				<button disabled={busy} onclick={() => select(null)}>Clear</button>
				{#if prefix}<button disabled={busy} onclick={() => setRoot("")}>Use original folder</button>{/if}
			{:else}
				<button disabled={busy} onclick={() => fileInput.click()}>Choose individual files</button>
			{/if}
		</div>

		{#if project}
			<div class="pub-row output">
				<label class="pub-field">Archive filename
					<input value={customName ?? suggested} aria-invalid={!validOutput(output)} disabled={busy}
						oninput={event => { customName = event.currentTarget.value; clearOutput(); }} />
				</label>
				{#if customName !== null}<button disabled={busy} onclick={() => { customName = null; clearOutput(); }}>Use suggested name</button>{/if}
				{#if building}
					<button class="danger" onclick={() => buildController.abort()}>Cancel</button>
				{:else}
					<button class="primary" disabled={!ready} aria-keyshortcuts="Control+Enter Meta+Enter" onclick={build}>
						{result ? "Build again" : "Build .civ5mod"}
					</button>
				{/if}
			</div>
			{#if !validOutput(output)}
				<p class="error">Enter a valid filename without folder paths or reserved characters.</p>
			{:else if !/\.civ5mod$/i.test(output)}
				<p class="muted">Saves as {output}.civ5mod</p>
			{/if}
			{#if message || hashProgress}
				<div class="pub-row" role="status">
					{#if building || hashProgress}<progress aria-label="Packaging progress"></progress>{/if}
					<span>{message || hashProgress}</span>
				</div>
			{/if}
		{/if}
		{#if error}<p class="error" role="alert">{error}</p>{/if}

		{#if result && !building}
			{@const saved = result.original ? 100 * (1 - result.sizeBytes / result.original) : 0}
			<div class="success pub-stack" role="status">
				<div class="pub-head">
					<h2>Archive ready · {result.name}</h2>
					<span>{formatBytes(result.original)} → {formatBytes(result.sizeBytes)} · {Math.abs(saved).toFixed(1)}% {saved >= 0 ? "saved" : "larger"}</span>
				</div>
				{#if result.outputFilePath}<p class="muted">{result.outputFilePath}</p>{/if}
				<div class="pub-row">
					{#if desktop}
						<button onclick={copyPath}>{copied ? "Path copied" : "Copy path"}</button>
						<button class="primary" onclick={() => goToTool("new", "", result.outputFilePath)}>Publish to Workshop</button>
						<button onclick={() => goToTool("update", "", result.outputFilePath)}>Update Workshop item</button>
					{:else}
						<button onclick={() => downloadPackage(result)}>Download again</button>
						<button class="primary" onclick={() => goToTool("uploader")}>Workshop Uploader →</button>
					{/if}
					<button onclick={() => folderInput.click()}>Package another mod</button>
				</div>
			</div>
		{/if}
		<details class="help">
			<summary>How packaging works</summary>
			<ol>
				<li>Choose a folder with one .modinfo at its root. For individual files, all files go at the root.</li>
				<li>Review the paths and exclude unwanted files. Every file listed in the manifest must be present.</li>
				<li>Build the archive. Packager updates missing or outdated MD5 hashes in the packaged manifest. Your source folder stays unchanged.</li>
				<li>Use Workshop Uploader to publish the resulting .civ5mod or update an existing item.</li>
			</ol>
		</details>
	</section>

	{#if project}
		<section class="pub-card pub-stack" aria-label="Package review">
			<div class="pub-head">
				<h2>Package review</h2>
				{#if report?.verified && validOutput(output)}
					<strong class="ok" role="status">Ready to build</strong>
				{:else if !report || hashProgress}
					<strong role="status">Checking files…</strong>
				{:else}
					<strong class="error" role="status">Needs attention</strong>
				{/if}
			</div>
			{#if manifest}
				<p><strong>{manifest.name || root?.path || folderName}</strong>
					{#if manifest.version} · Version {manifest.version}{/if}
					{#if manifest.authors} · {manifest.authors}{/if}
				</p>
			{/if}
			{#if !root}
				<div class="pub-stack">
					<p class="error">
						{#if !manifests.length}
							Include one .modinfo at the root or create it in Builder.
						{:else if manifests.length > 1}
							Multiple manifests found. Choose one below to use its folder and omit the other manifests.
						{:else}
							Your .modinfo is inside a subfolder. Use its containing folder as the archive root.
						{/if}
					</p>
					<div class="pub-row">
						{#each manifests as row (row.index)}
							<button disabled={busy} onclick={() => {
								const nextRoot = prefix + row.path.slice(0, row.path.lastIndexOf("/") + 1);
								setRoot(nextRoot);
								include(manifests.filter(other => other.index !== row.index).map(other => other.index), false);
							}}>Use {row.path}</button>
						{/each}
					</div>
				</div>
			{/if}
			{#if report}
				<dl class="checks">
					<div><dt>Root .modinfo</dt><dd class:ok={root} class:error={!root}>{root?.path || "Choose one"}</dd></div>
					<div><dt>Manifest XML</dt><dd class:ok={manifest} class:error={root && !manifest}>{manifest ? "Valid" : root ? "Invalid" : "Pending"}</dd></div>
					<div><dt>Referenced files</dt><dd class:error={report.missing.length}>{manifest ? report.toHash.length + " / " + report.references.size : "Pending"}</dd></div>
					<div><dt>File hashes</dt><dd class:ok={report.verified}>{report.verified ? report.changes.length ? report.changes.length + " to update" : "Verified" : hashProgress ? "Checking" : "Pending"}</dd></div>
					<div><dt>Duplicate paths</dt><dd class:error={report.duplicates.length}>{report.duplicates.length || "None"}</dd></div>
					<div><dt>Development files</dt><dd class:warning={devFiles.length}>{devFiles.length || "None"}</dd></div>
					<div><dt>Missing assets</dt><dd class:error={report.missing.length}>{manifest ? report.missing.length || "None" : "Pending"}</dd></div>
				</dl>
				{#if report.issues.length || report.duplicates.length || report.missing.length}
					<ul class="error issues">
						{#each report.issues as issue}<li>{issue}</li>{/each}
						{#each report.duplicates as duplicate}<li>Choose a single copy of {duplicate}.</li>{/each}
						{#each report.missing as item}
							{@const excludedRow = candidates.find(row => row.path === item.path)}
							<li>
								{#if excludedRow}
									Excluded file · {item.path}
									<button disabled={busy} onclick={() => include([excludedRow.index], true)}>Include file</button>
								{:else if item.other}
									Match the capitalization of {item.path} to {item.other}.
								{:else}
									Add {item.path} to the folder and select it again, or correct the manifest.
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
				{#if report.changes.length}
					<details>
						<summary>MD5 updates in the archive only ({report.changes.length})</summary>
						<ul class="issues">
							{#each report.changes as row}
								<li>{row.path} · {report.references.get(row.path) ? "Replace outdated hash" : "Add missing hash"}</li>
							{/each}
						</ul>
					</details>
				{/if}
				{#if devFiles.length}
					<div class="pub-head">
						<details>
							<summary class="warning">Review development files, backups and archives ({devFiles.length})</summary>
							<ul class="issues">{#each devFiles as row}<li>{row.path}{report.references.has(row.path) ? " · Required by manifest" : ""}</li>{/each}</ul>
						</details>
						{#if suggestedExclusions.length}
							<button disabled={busy} onclick={() => include(suggestedExclusions.map(row => row.index), false)}>
								Exclude suggested files ({suggestedExclusions.length})
							</button>
						{/if}
					</div>
				{/if}
			{/if}
			<div class="pub-row">
				<button disabled={busy || !included.length} onclick={() => transfer("builder")}>
					{manifests.length ? "Edit in .modinfo Builder" : "Create in .modinfo Builder"} →
				</button>
				<button disabled={busy || !included.length} onclick={() => transfer("doctor")}>Check with Mod Doctor →</button>
			</div>
		</section>

		<section class="pub-card pub-stack" aria-label="Archive contents">
			<div class="pub-head">
				<h2>Archive contents</h2>
				<span class="muted">{tree.count} included · {candidates.length - tree.count} excluded · {formatBytes(tree.bytes)}</span>
			</div>
			<div class="pub-row">
				{#each groups as group (group.type)}
					<span class="type">{group.type} <strong>{group.count}</strong> · {formatBytes(group.bytes)}</span>
				{/each}
			</div>
			<details>
				<summary>Review files and folders</summary>
				<div class="tree">
					<label class="pub-row">{@render folderCheck(tree)} Include all</label>
					{@render folderRows(tree)}
				</div>
			</details>
		</section>
	{/if}
	<ToolCompanionPanel title="Helpful Links" copy="" tools={companionTools} />
</section>

<style>
	.civ5mod-page { overflow-wrap: anywhere; }
	.drop {
		flex: 1 1 20rem;
		display: grid;
		gap: .35rem;
		padding: 1.7rem .8rem;
		border: 1px dashed var(--pub-accent);
		background: color-mix(in srgb, var(--pub-accent) 5%, var(--pub-input));
	}
	.drop.filled { text-align: left; padding: .82rem 1rem; }
	.drop strong { font-size: 1.1rem; color: var(--pub-accent); }
	.drop span { font-weight: 450; }
	.drop.dragOver { outline: 2px solid var(--pub-accent); }
	.drop > * { pointer-events: none; }
	.output { align-items: end; }
	.output label { flex: 1 1 20rem; }
	.help { color: var(--pub-muted); }
	.help summary { color: var(--pub-text); }
	.help ol { padding-left: 1.3rem; }
	.success { border: 1px solid var(--pub-ok); padding: 1rem; border-radius: .65rem; }
	.success h2, .ok { color: var(--pub-ok); }
	.warning { color: var(--pub-warn); }
	.error { color: var(--pub-error); }
	.checks { margin: 0; display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); }
	.checks div, .type, .tree { border-radius: .55rem; background: var(--pub-input); padding: .65rem .85rem; }
	.checks dt, .type { font-size: .85rem; color: var(--pub-muted); }
	.checks dd { margin: .3rem 0 0; font-weight: 720; }
	.type { padding: .38rem .65rem; }
	.type strong { margin-left: .3rem; color: var(--pub-text); }
	.issues, .tree { max-height: 24rem; overflow: auto; }
	.issues { padding-left: 1.35rem; margin: 0; }
	.issues li + li { margin-top: .32rem; }
	.tree { font-size: .9rem; }
	.branch, .file-row { display: grid; gap: .55rem; padding-top: .52rem; grid-template-columns: auto minmax(0, 1fr); }
	.branch > input { margin-top: .12rem; }
	.branch summary { margin-bottom: 0; }
	.branch summary span { margin-left: .5rem; font-weight: 500; }
	.file-row { grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; cursor: pointer; }
	.file-row small { margin-left: .4rem; }
	.file-row:hover, .tree summary:hover { color: var(--pub-accent); }
	@media (max-width: 600px) {
		.selection > button:not(.drop), .output > button { flex: 1 1 auto; }
		.checks { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.checks div:last-child { grid-column: 1 / -1; }
		.tree label, .tree summary { min-height: 2.25rem; }
	}
</style>
