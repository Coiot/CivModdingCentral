<script>
	import { onMount, tick } from "svelte";
	import { get } from "svelte/store";
	import { wizardCards } from "../data/generatorPageData.js";
	import { referenceSlug } from "../utils/siteLinks.js";
	import { referenceNavigation, standardClick } from "../utils/referenceNavigation.svelte.js";
	import { civIconPreferences, ddsPreferences } from "../stores/toolPreferences.js";
	import { newProject, projectKey, restoreProject, sections } from "../generators/generatorProject.js";
	import { readArtImport } from "../utils/ddsHandoff.js";
	import WizardExamplePreview from "./WizardExamplePreview.svelte";
	import AuthorReferences from "./AuthorReferences.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import "./reference.css";
	import "./generatorWorkspace.css";

	const aliases = {
		"art-audio-bundle": "art-audio-setup",
		"civilization-scaffold": "civilization-starter",
		"city-spy-name-generator": "city-spy-naming",
	};
	const summaries = [
		"Six files in a starter ZIP",
		"City and spy names in SQL and XML",
		"Personality, diplomacy and flavors in SQL",
		"Colors, atlases, music and models in SQL",
	];
	const cards = wizardCards.map((card, i) => ({ ...card, id: referenceSlug(card.title), part: sections[i], summary: summaries[i] }));
	let root,
		lastOpened = $state(history.state?.generatorSelection),
		resetDialog = $state(),
		action = $state(""),
		saved = $state(false),
		importError = $state("");
	const nav = referenceNavigation("/template-generators", () => root, restore);
	const active = $derived(nav.params.get("generator"));
	const current = $derived(cards.find((c) => c.id === (aliases[active] ?? active)) ?? cards[0]);
	const starter = $derived(current.part === "starter");

	function restore(p) {
		lastOpened = p.get("generator") ?? history.state?.generatorSelection;
		if (p.get("file")) return "#example-code";
		const section = p.get("section");
		if (section === "related") return "#related";
		if (section && /^[a-z-]+$/.test(section)) return "#gen-" + section;
		return nav.compact && p.get("generator") ? ".ref-content" : null;
	}
	function selectGenerator(e, id) {
		if (!standardClick(e)) return;
		if (nav.compact) history.replaceState({ ...history.state, generatorSelection: id }, "");
		nav.visit(e, { target: ".ref-content", previousPage: nav.compact ? location.href : undefined });
	}
	function switchTo(id) {
		nav.go(nav.href({ generator: id }, "", true), {
			target: ".ref-content",
			previousPage: nav.previous || (!active && nav.compact ? location.href : undefined),
		});
	}
	function back() {
		if (nav.previous) return history.go(-nav.previous.depth);
		lastOpened = current.id;
		nav.go(nav.href({}, "", true), { target: ".ref-tool" });
	}
	function keydown(e) {
		if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.target.closest("input,select,textarea,[contenteditable],dialog")) return;
		if (e.key === "Escape" && active && nav.compact) return back();
		if (e.key === "[" || e.key === "]") {
			const next = cards[cards.indexOf(current) + (e.key === "[" ? -1 : 1)];
			if (next) {
				e.preventDefault();
				switchTo(next.id);
			}
		}
	}
	function readProject() {
		try {
			return restoreProject(
				localStorage.getItem(projectKey),
				sessionStorage.getItem("cmc.civilizationStarter.session.v1"),
				get(civIconPreferences),
				get(ddsPreferences),
			);
		} catch {
			return newProject();
		}
	}
	let project = $state(readProject());
	// DDS transfers open another tab. Mirror that draft without writing an older copy back.
	let lastSaved;
	function syncDraft(event) {
		if (event.key !== projectKey || !event.newValue || event.newValue === lastSaved) return;
		try {
			if (event.newValue !== localStorage.getItem(projectKey)) return;
			const next = restoreProject(event.newValue);
			lastSaved = JSON.stringify(next);
			project = next;
			saved = true;
		} catch {
			/* Keep the open draft if the incoming record is invalid. */
		}
	}
	$effect(() => {
		const draft = JSON.stringify(project);
		if (draft === lastSaved) return;
		try {
			localStorage.setItem(projectKey, draft);
			lastSaved = draft;
			saved = true;
		} catch {
			saved = false;
		}
	});
	onMount(() => {
		readArtImport()
			.then(async (rows) => {
				if (!rows?.length) return;
				project.art.imported = rows;
				project.art.useImported = true;
				await tick();
				nav.go(nav.href({ generator: "art-audio-setup", section: "atlases", file: null }), { replace: true, target: "#gen-atlases" });
			})
			.catch((error) => (importError = error.message));
	});
	function requestReset(name) {
		action = name;
		resetDialog.showModal();
	}
	function reset() {
		if (action === "Reset project") project = newProject(false);
		else if (action === "Restore example values") project = newProject();
		else project[current.part] = newProject(false)[current.part];
		importError = "";
		resetDialog.close();
	}
</script>

<svelte:window onstorage={syncDraft} onkeydown={keydown} />
<section bind:this={root} class="wizard-page themed-controls reference-page" class:show-detail={!!active}>
	<header class="page-header">
		<h1>Template Generators</h1>
		<p>Start a civilization or generate the files you need. All four tools share one project in this browser.</p>
	</header>
	<nav class="ref-tool generator-tabs" aria-label="Generators">
		{#each cards as card}
			<a
				data-section={card.id}
				aria-current={(nav.compact && !active ? lastOpened === card.id : current === card) ? "page" : undefined}
				href={nav.href({ generator: card.id }, "", true)}
				onclick={(e) => selectGenerator(e, card.id)}
			>
				<span>{card.title}</span><small>{card.summary}</small><Icon name="right" />
			</a>
		{/each}
	</nav>
	<div class="ref-board">
		<section class="ref-content" aria-label={current.title} tabindex="-1">
			<button class="ref-back ref-mobile" onclick={back}><Icon name="back" />Back to generators</button>
			<section class="ref-pane generator-guide" aria-labelledby="generator-title">
				<div class="ref-row">
					<h2 id="generator-title">{current.title}</h2>
					<span class="ref-label">{current.stage}</span>
				</div>
				<p>{current.copy}</p>
				<div class="guide-lists">
					{#each [["Needs", current.asks], ["Produces", current.outputs]] as [heading, items]}
						<div>
							<h3>{heading}</h3>
							<ul>
								{#each items as item}<li>{item}</li>{/each}
							</ul>
							{#if starter && heading === "Produces"}
								<a
									class="ref-link"
									href={nav.href({ generator: current.id, section: "download", file: null })}
									onclick={(event) => nav.visit(event, { target: "#gen-download", previousPage: nav.previous })}
								>Jump to ZIP download <Icon name="down" /></a>
								<a class="ref-link" href="/schema-browser?table=Civilizations&tab=sql&example=civ-create">Try this civilization in the SQL editor <Icon name="arrow" /></a>
							{/if}
						</div>
					{/each}
				</div>
			</section>
			<article class="ref-pane workbench">
				<div class="ref-row project-bar">
					<div class="ref-line">
						<h2>
							{project.starter.civ.trim() || "New civilization"}{#if project.starter.leader.trim()}
								<span>· {project.starter.leader.trim()}</span>{/if}
						</h2>
						<small role="status">{saved ? "Saved locally" : "Local storage unavailable"}</small>
					</div>
					<div class="ref-line">
						<button class="ref-btn" onclick={() => requestReset("Reset generator")}>Reset generator</button>
						<details class="project-options">
							<summary>Project <Icon name="down" /></summary>
							<div>
								{#each ["Restore example values", "Reset project"] as label}<button
										onclick={(e) => {
											e.currentTarget.closest("details").open = false;
											requestReset(label);
										}}>{label}</button
									>{/each}
							</div>
						</details>
					</div>
				</div>
				<div class="workspace-body">
					<WizardExamplePreview {nav} bind:project {cards} {current} {importError} {switchTo} />
				</div>
			</article>
			<AuthorReferences points={current.touchpoints} {nav} />
		</section>
	</div>
	<dialog class="ref-dialog" bind:this={resetDialog} aria-label={action}>
		<h2>{action}?</h2>
		<p>
			{action === "Reset project"
				? "Clear the names, overrides, tuning and imported artwork settings for all four generators."
				: action === "Restore example values"
					? "Replace all four drafts with the Shambhala example."
					: "Clear changes in " +
						current.title +
						". " +
						(current.part === "starter"
							? "Names linked to the starter will update in the other tools."
							: "Other generators will keep their settings.")}
		</p>
		<div class="ref-line">
			<button class="ref-btn" onclick={() => resetDialog.close()}>Cancel</button><button class="ref-btn primary" onclick={reset}>{action}</button>
		</div>
	</dialog>
</section>
