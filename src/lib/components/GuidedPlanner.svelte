<script>
	import { onMount, tick } from "svelte";
	import { plannerDeliverables, plannerTracks, siteResourceGroups, siteResourcesById, tutorialById } from "../data/guidedPlannerData.js";
	import SiteResourceDirectory from "./SiteResourceDirectory.svelte";

	const PLANNER_PROGRESS_STORAGE_KEY = "cmc-guided-planner-progress-v3";
	const PREVIEW_PROGRESS_STORAGE_KEY = "cmc-guided-planner-preview-v1";
	const LANE_PROGRESS_STORAGE_KEY = "cmc-guided-planner-progress-v4";
	let { laneFirst = true, onNavigate } = $props();
	let view = $state("intro");
	let introHeading = $state();
	let lastTask = $state("");
	let workbench = $state();
	const recent = $derived(plannerDeliverables.find((item) => item.id === lastTask));
	const defaultTrackId = plannerTracks[0]?.id || "";
	const defaultDeliverableId = plannerTracks[0]?.deliverableIds[0] || "";
	const legacyDeliverableIdMap = {
		"misc-text": "full-test",
		"ua-test": "gameplay-test",
		"uu-test": "gameplay-test",
		"uc2-test": "gameplay-test",
	};
	const validDeliverableIds = new Set(plannerDeliverables.map((item) => item.id));
	const allResources = siteResourceGroups.flatMap((group) => group.items);
	const totalWeight = plannerDeliverables.reduce((sum, item) => sum + item.weight, 0);
	const liveSurfaceCount = allResources.filter((item) => !item.disabled).length;
	const comingSoonSurfaceCount = allResources.filter((item) => item.disabled).length;
	const hiddenSurfaceCount = allResources.filter((item) =>
		String(item.status || "")
			.toLowerCase()
			.includes("hidden"),
	).length;
	const criticalPath = [...plannerDeliverables].sort((left, right) => right.weight - left.weight).slice(0, 6);
	const trackWeightLookup = Object.fromEntries(
		plannerTracks.map((track) => [
			track.id,
			track.deliverableIds.reduce((sum, deliverableId) => {
				const deliverable = plannerDeliverables.find((item) => item.id === deliverableId);
				return sum + (deliverable?.weight || 0);
			}, 0),
		]),
	);
	const highestPressureTrack = plannerTracks.reduce((bestTrack, currentTrack) => {
		if (!bestTrack) {
			return currentTrack;
		}
		return (trackWeightLookup[currentTrack.id] || 0) > (trackWeightLookup[bestTrack.id] || 0) ? currentTrack : bestTrack;
	}, plannerTracks[0]);

	let activeTrackId = $state(defaultTrackId);
	let activeDeliverableId = $state(defaultDeliverableId);
	let completedDeliverableIds = $state([]);
	let progressHydrated = $state(false);

	const activeTrack = $derived(plannerTracks.find((track) => track.id === activeTrackId) ?? plannerTracks[0] ?? null);
	const activeTrackDeliverables = $derived((activeTrack?.deliverableIds || []).map((deliverableId) => plannerDeliverables.find((item) => item.id === deliverableId)).filter(Boolean));
	const activeDeliverable = $derived(activeTrackDeliverables.find((item) => item.id === activeDeliverableId) ?? activeTrackDeliverables[0] ?? null);
	const activeDeliverableIndex = $derived(activeTrackDeliverables.findIndex((item) => item.id === activeDeliverable?.id));
	const activeResources = $derived((activeDeliverable?.resourceIds || []).map((resourceId) => siteResourcesById[resourceId]).filter(Boolean));
	const activeTutorials = $derived((activeDeliverable?.tutorialIds || []).map((tutorialId) => tutorialById[tutorialId]).filter(Boolean));
	const activeDependencyDeliverables = $derived((activeDeliverable?.dependencies || []).map((dependencyId) => plannerDeliverables.find((item) => item.id === dependencyId)).filter(Boolean));
	const completedDeliverableSet = $derived(new Set(completedDeliverableIds));
	const activeTrackNextDeliverable = $derived(activeTrackDeliverables.find((item) => !completedDeliverableSet.has(item.id)) ?? activeTrackDeliverables[0] ?? null);
	const activeInstructionBlocks = $derived(buildDeliverableInstructionBlocks(activeDeliverable));
	const completedDeliverableCount = $derived(completedDeliverableIds.length);
	const overallCompletionPercent = $derived(plannerDeliverables.length ? (completedDeliverableIds.length / plannerDeliverables.length) * 100 : 0);

	onMount(() => {
		if (laneFirst) {
			const saved = readStorageJson(LANE_PROGRESS_STORAGE_KEY) ?? migrateLaneProgress();
			if (Array.isArray(saved?.completed)) completedDeliverableIds = [...new Set(saved.completed.filter((id) => validDeliverableIds.has(id)))];
			if (validDeliverableIds.has(saved?.lastTask)) lastTask = saved.lastTask;
			progressHydrated = true;
			const plannerPath = window.location.pathname;
			let previousHref;
			function readRoute(moveFocus) {
				const url = new URL(window.location.href);
				if (url.pathname !== plannerPath || url.href === previousHref) return;
				const [oldLane, oldTask] = url.hash.slice(1).split("/");
				const legacy = !["view", "lane", "task"].some((key) => url.searchParams.has(key))
					&& (["intro", "lanes"].includes(oldLane) || plannerTracks.some((item) => item.id === oldLane));
				const lane = legacy ? oldLane : url.searchParams.get("lane");
				const task = legacy ? oldTask : url.searchParams.get("task");
				const track = plannerTracks.find((item) => item.id === lane);
				view = track ? (track.deliverableIds.includes(task) ? "task" : "lane") : (lane && lane !== "intro") || url.searchParams.get("view") === "lanes" ? "lanes" : "intro";
				if (legacy) {
					window.history.replaceState(window.history.state, "", plannerHref(track?.id ?? view, view === "task" ? task : ""));
				}
				previousHref = window.location.href;
				if (track) {
					activeTrackId = track.id;
					activeDeliverableId = view === "task" ? task : track.deliverableIds.includes(lastTask) ? lastTask : track.deliverableIds[0];
					if (view === "task") lastTask = task;
				}
				if (moveFocus) void tick().then(() => {
					(view === "intro" ? introHeading : workbench?.querySelector("h2"))?.focus({ preventScroll: true });
					window.scrollTo(0, 0);
				});
			}
			const onNavigate = () => readRoute(true);
			readRoute(false);
			window.addEventListener("hashchange", onNavigate);
			window.addEventListener("popstate", onNavigate);
			return () => {
				window.removeEventListener("hashchange", onNavigate);
				window.removeEventListener("popstate", onNavigate);
			};
		}
		const savedProgress = readStorageJson(PLANNER_PROGRESS_STORAGE_KEY) ?? readPreviousPlannerProgress();
		const savedTrack = plannerTracks.find((track) => track.id === savedProgress?.activeTrackId);
		const savedDeliverable = legacyDeliverableIdMap[savedProgress?.activeDeliverableId] || savedProgress?.activeDeliverableId;
		if (savedTrack) {
			activeTrackId = savedTrack.id;
			activeDeliverableId = savedTrack.deliverableIds.includes(savedDeliverable) ? savedDeliverable : savedTrack.deliverableIds[0] || defaultDeliverableId;
		}

		const savedIds = Array.isArray(savedProgress?.completedDeliverableIds) ? savedProgress.completedDeliverableIds : [];
		completedDeliverableIds = [...new Set(savedIds.map((id) => legacyDeliverableIdMap[id] || id).filter((id) => validDeliverableIds.has(id)))];
		progressHydrated = true;
	});

	$effect(() => {
		if (!progressHydrated) {
			return;
		}

		const progress = laneFirst ? { completed: completedDeliverableIds, lastTask } : { activeTrackId, activeDeliverableId, completedDeliverableIds };
		try {
			window.localStorage.setItem(laneFirst ? LANE_PROGRESS_STORAGE_KEY : PLANNER_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
		} catch {
			// The checklist can still be used when browser storage is unavailable.
		}
	});

	function readStorageJson(key) {
		try {
			return JSON.parse(window.localStorage.getItem(key));
		} catch {
			return null;
		}
	}

	function migrateLaneProgress() {
		const preview = readStorageJson(PREVIEW_PROGRESS_STORAGE_KEY);
		const original = readStorageJson(PLANNER_PROGRESS_STORAGE_KEY) ?? readPreviousPlannerProgress();
		const completed = Array.isArray(original?.completedDeliverableIds) ? original.completedDeliverableIds : [];
		return {
			completed: [...completed.map((id) => legacyDeliverableIdMap[id] || id), ...(Array.isArray(preview?.completed) ? preview.completed : [])],
			lastTask: validDeliverableIds.has(preview?.lastTask) ? preview.lastTask : legacyDeliverableIdMap[original?.activeDeliverableId] || original?.activeDeliverableId,
		};
	}

	function readPreviousPlannerProgress() {
		try {
			const projects = readStorageJson("cmc-guided-planner-projects-v2");
			if (Array.isArray(projects) && projects.length) {
				const selectedId = window.localStorage.getItem("cmc-guided-planner-active-project-v2");
				return projects.find((project) => project?.id === selectedId) ?? projects[0];
			}
		} catch {
			return null;
		}

		return { completedDeliverableIds: readStorageJson("cmc-guided-planner-progress-v1") };
	}

	function plannerHref(destination, task) {
		const url = new URL(window.location.href);
		for (const key of ["view", "lane", "task"]) url.searchParams.delete(key);
		if (destination === "lanes") url.searchParams.set("view", "lanes");
		else if (destination !== "intro") url.searchParams.set("lane", destination);
		if (task) url.searchParams.set("task", task);
		return url.pathname + url.search;
	}

	function selectTrack(trackId) {
		const nextTrack = plannerTracks.find((track) => track.id === trackId);
		if (!nextTrack) {
			return;
		}
		if (laneFirst) {
			onNavigate(plannerHref(nextTrack.id));
			return;
		}

		activeTrackId = nextTrack.id;
		activeDeliverableId = nextTrack.deliverableIds[0] || defaultDeliverableId;
	}

	function selectDeliverable(deliverableId) {
		const nextDeliverable = plannerDeliverables.find((item) => item.id === deliverableId);
		if (!nextDeliverable) {
			return;
		}
		if (laneFirst) {
			onNavigate(plannerHref(nextDeliverable.track, nextDeliverable.id));
			return;
		}

		activeTrackId = nextDeliverable.track;
		activeDeliverableId = nextDeliverable.id;
	}

	function selectAdjacentDeliverable(offset) {
		const nextDeliverable = activeTrackDeliverables[activeDeliverableIndex + offset];
		if (!nextDeliverable) {
			return;
		}

		selectDeliverable(nextDeliverable.id);
	}

	function isTypingTarget(target) {
		return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
	}

	function handleWindowKeyDown(event) {
		if (isTypingTarget(event.target) || (laneFirst && view !== "task")) {
			return;
		}

		if (event.key === "[") {
			event.preventDefault();
			selectAdjacentDeliverable(-1);
			return;
		}

		if (event.key === "]") {
			event.preventDefault();
			selectAdjacentDeliverable(1);
		}
	}

	function isDeliverableDone(deliverableId) {
		return completedDeliverableSet.has(deliverableId);
	}

	function toggleDeliverableDone(deliverableId) {
		if (!validDeliverableIds.has(deliverableId)) {
			return;
		}

		completedDeliverableIds = completedDeliverableSet.has(deliverableId)
			? completedDeliverableIds.filter((item) => item !== deliverableId)
			: [...completedDeliverableIds, deliverableId];
	}

	function completedTrackCount(trackId) {
		const track = plannerTracks.find((item) => item.id === trackId);
		if (!track) {
			return 0;
		}

		return track.deliverableIds.filter((deliverableId) => completedDeliverableSet.has(deliverableId)).length;
	}

	function trackCompletionPercent(trackId) {
		const track = plannerTracks.find((item) => item.id === trackId);
		if (!track?.deliverableIds.length) {
			return 0;
		}

		return (completedTrackCount(trackId) / track.deliverableIds.length) * 100;
	}

	function isTrackComplete(trackId) {
		const track = plannerTracks.find((item) => item.id === trackId);
		return Boolean(track?.deliverableIds.length) && completedTrackCount(trackId) === track.deliverableIds.length;
	}

	function trackWeight(trackId) {
		return trackWeightLookup[trackId] || 0;
	}

	function weightPercent(weight) {
		return (weight / totalWeight) * 100;
	}

	function trackShare(trackId) {
		return weightPercent(trackWeight(trackId));
	}

	function formatPercent(value) {
		return `${value.toFixed(1)}%`;
	}

	function deliverableStepNumber(deliverableId) {
		const index = activeTrackDeliverables.findIndex((item) => item.id === deliverableId);
		return index >= 0 ? index + 1 : 0;
	}

	function deliverablePathState(deliverableId) {
		if (isDeliverableDone(deliverableId)) {
			return "Complete";
		}
		if (activeDeliverable?.id === deliverableId && activeTrackNextDeliverable?.id === deliverableId) {
			return "Current Step";
		}
		if (activeTrackNextDeliverable?.id === deliverableId) {
			return "Up Next";
		}
		if (activeDeliverable?.id === deliverableId) {
			return "Viewing";
		}
		return "Queued";
	}

	function deliverablePathClass(deliverableId) {
		if (isDeliverableDone(deliverableId)) {
			return "is-done";
		}
		if (activeDeliverable?.id === deliverableId && activeTrackNextDeliverable?.id === deliverableId) {
			return "is-current";
		}
		if (activeTrackNextDeliverable?.id === deliverableId) {
			return "is-next";
		}
		if (activeDeliverable?.id === deliverableId) {
			return "is-viewing";
		}
		return "is-queued";
	}

	function handleDeliverableCardKeydown(event, deliverableId) {
		if (event.key !== "Enter" && event.key !== " ") {
			return;
		}
		event.preventDefault();
		selectDeliverable(deliverableId);
	}

	function priorityLabel(weight) {
		const percent = weightPercent(weight);
		if (percent >= 9) {
			return "Critical";
		}
		if (percent >= 4) {
			return "High";
		}
		if (percent >= 2) {
			return "Medium";
		}
		return "Low";
	}

	function priorityTone(weight) {
		const percent = weightPercent(weight);
		if (percent >= 9) {
			return "is-critical";
		}
		if (percent >= 4) {
			return "is-high";
		}
		if (percent >= 2) {
			return "is-medium";
		}
		return "is-support";
	}

	function resourceTone(resource) {
		if (resource?.disabled) {
			return "is-disabled";
		}
		return "is-live";
	}

	function resourceSurfaceLabel(resource) {
		const href = String(resource?.href || "");
		const kind = String(resource?.kind || "").toLowerCase();

		if (href.includes("/modded-civs-pedia")) return "Pedia";
		if (href.includes("/schema-browser")) return "Schema";
		if (href.includes("/lua-api-explorer")) return "Lua API";
		if (href.includes("/pattern-library")) return "Pattern";
		if (href.includes("/template-generators")) return "Generator";
		if (href.includes("/map-viewer") || href.includes("/religion-support")) return "Support";
		if (href.includes("/modinfo-builder") || href.includes("/civ5mod-ziper") || href.includes("/workshop-uploader")) return "Publish";
		if (href.includes("/dds-converter") || href.includes("/civ-icon-maker") || href.includes("/text-screen-viewer")) return "UI";
		if (kind === "directory") return "Directory";
		if (kind === "tutorial") return "Tutorial";
		if (kind === "viewer") return "Viewer";
		if (kind === "reference") return "Reference";
		return resource?.kind || "Tool";
	}

	function resourceAccentClass(resource) {
		const href = String(resource?.href || "");

		if (href.includes("/modded-civs-pedia")) return "is-pedia";
		if (href.includes("/schema-browser")) return "is-schema";
		if (href.includes("/lua-api-explorer")) return "is-lua";
		if (href.includes("/pattern-library")) return "is-pattern";
		if (href.includes("/template-generators")) return "is-generator";
		if (href.includes("/workshop-uploader") || href.includes("/modinfo-builder") || href.includes("/civ5mod-ziper")) return "is-publish";
		if (href.includes("/dds-converter") || href.includes("/civ-icon-maker") || href.includes("/text-screen-viewer")) return "is-ui";
		if (href.includes("/tech-tree-viewer")) return "is-tool";
		if (href.includes("/map-viewer") || href.includes("/religion-support")) return "is-support";
		return "is-tool";
	}

	function trackAccentClass(trackId) {
		switch (trackId) {
			case "foundation":
				return "is-foundation";
			case "text":
				return "is-text";
			case "gameplay":
				return "is-gameplay";
			case "art":
				return "is-art";
			case "presentation":
				return "is-presentation";
			case "text-polish":
				return "is-text-polish";
			case "ship":
				return "is-ship";
			default:
				return "is-foundation";
		}
	}

	function joinLabelList(items) {
		if (!items.length) {
			return "";
		}
		if (items.length === 1) {
			return items[0];
		}
		if (items.length === 2) {
			return `${items[0]} and ${items[1]}`;
		}
		return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
	}

	function buildDeliverableInstructionBlocks(deliverable) {
		if (!deliverable) {
			return [];
		}

		const dependencyLabels = deliverable.dependencies.map((dependencyId) => plannerDeliverables.find((item) => item.id === dependencyId)?.label).filter(Boolean);
		const resourceLabels = (deliverable.resourceIds || []).map((resourceId) => siteResourcesById[resourceId]?.label).filter(Boolean);
		const tutorialLabels = (deliverable.tutorialIds || []).map((tutorialId) => tutorialById[tutorialId]?.label).filter(Boolean);

		return [
			{
				title: "Start With",
				copy: dependencyLabels.length ? `Ideally start with ${joinLabelList(dependencyLabels)} first, then proceed with: ${deliverable.focus}` : `${deliverable.focus}`,
			},
			{
				title: "While Building",
				copy: resourceLabels.length
					? `Keep ${joinLabelList(resourceLabels.slice(0, 4))} open while you work so you can check game context, references, and supporting files as you go.${tutorialLabels.length ? `Tutorials for this step includes ${joinLabelList(tutorialLabels.slice(0, 3))}.` : ""}`
					: tutorialLabels.length
						? `Use the linked planner tools as your support, and treat ${joinLabelList(tutorialLabels.slice(0, 3))} as the future tutorial routes for this step.`
						: "Use the linked planner toolsx as your working support while you build, test, and verify the step.",
			},
			{
				title: "Do Not Move On Until",
				copy: `${deliverable.doneLabel} Watch for this failure mode while closing the step: ${deliverable.hint}`,
			},
			...(deliverable.advice
				? [
						{
							title: "Advice",
							copy: deliverable.advice,
						},
					]
				: []),
		];
	}
</script>

<svelte:window onkeydown={handleWindowKeyDown} />

{#snippet laneCards()}
	<div class="planner-hero-route">
		{#each plannerTracks as track, index (track.id)}
			<svelte:element this={laneFirst ? "a" : "article"} href={laneFirst ? plannerHref(track.id) : undefined} class={["planner-hero-route-card", trackAccentClass(track.id), activeTrack?.id === track.id && "is-active", isTrackComplete(track.id) && "is-complete"]}>
				<div class="planner-hero-route-top">
					<span class="planner-hero-route-index">{index + 1}</span>
					<strong class="planner-hero-route-label">{track.label}</strong>
					{#if laneFirst}<span class="lane-arrow" aria-hidden="true">&rarr;</span>{/if}
				</div>
				<div class="planner-hero-route-meter" aria-hidden="true">
					<span style={`width: ${trackCompletionPercent(track.id)}%`}></span>
				</div>
			</svelte:element>
		{/each}
	</div>
{/snippet}

{#snippet plannerGuide()}
	<header class="hero planner-hero">
		<div class="planner-hero-layout">
			<div class="planner-hero-copy" class:stack={!laneFirst}>
				{#if laneFirst}
					<div class="intro-title">
						<h1 tabindex="-1" bind:this={introHeading}>Guided Planner</h1>
						<p>For your first civ, start with Design Blueprint. You can work on art, code, or writing in any order. Check off tasks as you go.</p>
					</div>
					{#if recent}<a class="intro-resume" href={plannerHref(recent.track, recent.id)}>Resume: {recent.label}</a>{/if}
				{:else}
					<p class="eyebrow">Guided Planner</p>
					<h1 tabindex="-1" bind:this={introHeading}>Build a civ mod like a campaign,<br /> not a flat checklist.</h1>
					<p>Work in grouped lanes, follow logical step progression, and keep progress saved while you move from design through workshop release.</p>
					<div class="planner-hero-map" aria-label="Planner campaign map preview">
						<p class="planner-hero-map-caption">Campaign route preview</p>
						{@render laneCards()}
					</div>
				{/if}
			</div>

			{#if !laneFirst}
			<aside class="planner-hero-guide" aria-label="How to use the planner">
				<p class="eyebrow">How To Use</p>
				<h2 class="section-title">If you're new to the planner, here's how to get started</h2>
				<ol class="planner-hero-steps">
					<li>
						<strong>Choose your starting lane</strong>
						<span>If this will be your first civ mod, start with the first lane and work in the suggested order.</span>
					</li>
					<li>
						<strong>Go step-by-step or jump around</strong>
						<span>You can either follow the checklist sequentially or jump around to prioritize tasks you are comfortable with.</span>
					</li>
					<li>
						<strong>Track completion</strong>
						<span>Progress is saved locally so finished work fades back and blockers to release stay visible.</span>
					</li>
				</ol>
			</aside>
			{/if}
		</div>
	</header>

	<section class="compass-panel stack" aria-label="Planning compass">
		<div class="section-heading compass-heading">
			<p class="eyebrow">New Modder Advice</p>
			<h2 class="section-title">Start smaller than you think, finish one clean idea, then build outward.</h2>
			<p class="section-copy">Most abandoned mods do not fail because the concept was weak. They fail because the first version tried to go beyond what the modder was prepared for.</p>
		</div>

		<div class="compass-grid">
			<article class="compass-card is-blueprint">
				<p class="eyebrow">First Win</p>
				<h3 class="card-title">Plan mechanics you can explain in a short sentence each.</h3>
				<p class="card-copy">
					A civilization with one solid unique ability, two working uniques, and clean / simple art is a better first release than an ambitious package full of half-finished systems.
				</p>
			</article>

			<article class="compass-card is-pressure">
				<p class="eyebrow">Scope Control</p>
				<h3 class="card-title">Work in small increments with clear wins along the way.</h3>
				<p class="card-copy">Get the database setup working first. Have uniques with maximum two abilities each or the number of things you need to code will compound.</p>
			</article>

			<article class="compass-card is-release">
				<p class="eyebrow">Learning Loop</p>
				<h3 class="card-title">Treat every bug as a clue to how Civ V actually works.</h3>
				<p class="card-copy">
					Check the tables you touched, read the logs, and test one change at a time. You improve fastest when each failure is treated as building your modding mental model.
				</p>
			</article>
		</div>
	</section>

	{#if laneFirst}
		<section class="intro-lanes" aria-labelledby="intro-lane-title">
			<h2 id="intro-lane-title" class="section-title">Choose your starting lane</h2>
			{@render laneCards()}
		</section>
	{/if}
{/snippet}

<section class="planner-page" class:lane-first={laneFirst}>
	{#if laneFirst && view === "intro"}
		{@render plannerGuide()}
	{:else}
	{#if laneFirst}
		<header class="preview-heading">
			<h1>Guided Planner</h1>
			{#if view === "lanes"}
				<p class="section-copy">Choose the lane you want to work on. You can switch lanes at any time.</p>
				{#if recent}
					<a class="deliverable-open-button" href={plannerHref(recent.track, recent.id)}>Resume: {recent.label}</a>
				{/if}
			{/if}
				<nav class={["preview-nav", view !== "lanes" && trackAccentClass(activeTrackId)]} aria-label="Planner navigation">
					<ol>
						<li><a href={plannerHref("intro")}>Introduction</a></li>
						<li>{#if view === "lanes"}<strong aria-current="page">All lanes</strong>{:else}<a href={plannerHref("lanes")}>All lanes</a>{/if}</li>
						{#if view !== "lanes"}
							<li>
								<select aria-label="Choose lane" value={activeTrackId} onchange={(event) => selectTrack(event.currentTarget.value)}>
									{#each plannerTracks as track (track.id)}
										<option value={track.id}>{track.label}</option>
									{/each}
								</select>
							</li>
							<li>
								<select aria-label="Choose task" value={view === "task" ? activeDeliverableId : ""} onchange={(event) => event.currentTarget.value ? selectDeliverable(event.currentTarget.value) : selectTrack(activeTrackId)}>
									<option value="">All tasks</option>
									{#each activeTrackDeliverables as item (item.id)}
										<option value={item.id}>{item.label}</option>
									{/each}
								</select>
							</li>
						{/if}
					</ol>
				</nav>
		</header>
	{:else}
		{@render plannerGuide()}
	{/if}

	<section class="workbench-grid" bind:this={workbench}>
		{#if !laneFirst || view === "lanes"}
		<aside class="track-rail" aria-label="Planner tracks">
			<div class="section-heading">
				<p class="eyebrow">Focus Lanes</p>
				<h2 class="section-title" tabindex="-1">Tasks by Group</h2>
			</div>

			<div class="track-list">
				{#each plannerTracks as track (track.id)}
					<button
						type="button"
						class={["track-card", trackAccentClass(track.id), activeTrackId === track.id && "is-active", isTrackComplete(track.id) && "is-complete"]}
						onclick={() => selectTrack(track.id)}
					>
						<div class="track-card-head">
							<div>
								<span class="track-kicker">{track.kicker}</span>
								<h3 class="card-title">{track.label}</h3>
							</div>
							<strong>{formatPercent(trackShare(track.id))}</strong>
						</div>
						<p class="card-copy">{track.description}</p>
						<div class="track-meter" aria-hidden="true">
							<span style={`width: ${trackCompletionPercent(track.id)}%`}></span>
						</div>
						<div class="track-meta">
							<span>{completedTrackCount(track.id)} / {track.deliverableIds.length} done</span>
							<span>{formatPercent(trackShare(track.id))} Total</span>
						</div>
					</button>
				{/each}
			</div>
		</aside>
		{/if}

		<div class="focus-column">
			{#if !laneFirst || view === "lane"}
			<section class="deliverable-strip-panel">
				<div class="section-heading">
					<p class="eyebrow">{activeTrack?.kicker}</p>
					<h2 class="section-title text-box-trim" tabindex="-1">{activeTrack?.label}</h2>
					<p class="section-copy margin-block-start-half">{activeTrack?.risk}</p>
				</div>

				<!-- <div class="deliverable-path-overview">
					<article class="path-overview-card">
						<span class="path-overview-kicker">Lane Progress</span>
						<strong class="card-title">{completedTrackCount(activeTrack?.id)} of {activeTrackDeliverables.length} steps finished</strong>
						<p class="card-copy">Suggested to follow the numbered routes from top to bottom.</p>
					</article>

					{#if activeTrackNextDeliverable}
						<article class="path-overview-card is-next">
							<span class="path-overview-kicker">Next Stop</span>
							<strong class="card-title">Step {deliverableStepNumber(activeTrackNextDeliverable.id)}: {activeTrackNextDeliverable.label}</strong>
							<p class="card-copy">{activeTrackNextDeliverable.summary}</p>
							<button type="button" class="path-overview-action" onclick={() => selectDeliverable(activeTrackNextDeliverable.id)}> Jump to recommended step </button>
						</article>
					{/if}
				</div> -->

				<ol class="deliverable-path" aria-label={`${activeTrack?.label} deliverable path`}>
					{#each activeTrackDeliverables as item (item.id)}
						<li class={["deliverable-path-node", deliverablePathClass(item.id)]}>
							<!-- <div class="deliverable-step-marker" aria-hidden="true">
								<span>{deliverableStepNumber(item.id)}</span>
							</div> -->

							<div
								class={["deliverable-pill", priorityTone(item.weight), activeDeliverable?.id === item.id && "is-active", isDeliverableDone(item.id) && "is-complete"]}
								role="button"
								tabindex="0"
								aria-pressed={activeDeliverable?.id === item.id}
								onclick={() => selectDeliverable(item.id)}
								onkeydown={(event) => handleDeliverableCardKeydown(event, item.id)}
							>
								<div class="deliverable-step-head">
									<div>
										<span class="deliverable-step-number">Step {deliverableStepNumber(item.id)}</span>
										<h3 class="card-title">{item.label}</h3>
									</div>
									<div class="deliverable-step-meta">
										<span class="deliverable-step-state">{deliverablePathState(item.id)}</span>
										<span class="deliverable-step-share">{formatPercent(weightPercent(item.weight))}</span>
									</div>
								</div>

								<p class="deliverable-pill-kicker">{item.pillar}</p>
								<p class="deliverable-path-copy card-copy">{item.summary}</p>

								<div class="deliverable-node-actions">
									<button
										type="button"
										class={["deliverable-toggle", isDeliverableDone(item.id) && "is-complete"]}
										aria-pressed={isDeliverableDone(item.id)}
										onclick={(event) => {
											event.stopPropagation();
											toggleDeliverableDone(item.id);
										}}
										onkeydown={(event) => event.stopPropagation()}
									>
										{isDeliverableDone(item.id) ? "Mark incomplete" : "Mark complete"}
									</button>
								</div>
							</div>
						</li>
					{/each}
				</ol>
			</section>

			{/if}
			{#if activeDeliverable && (!laneFirst || view === "task")}
				<article class="deliverable-detail">
					<div class="deliverable-detail-head">
						<div class="deliverable-detail-title">
							<div class="pill-row inline start margin-block-end-half">
								<span class={["priority-pill", priorityTone(activeDeliverable.weight)]}>{priorityLabel(activeDeliverable.weight)} Priority</span>
								<span class="priority-pill is-neutral">{activeDeliverable.pillar}</span>
								<!-- <span class="priority-pill is-neutral">{formatPercent(weightPercent(activeDeliverable.weight))} share</span> -->
							</div>
							<h2 class="section-title" tabindex="-1">{activeDeliverable.label}</h2>
							<p class="section-copy">{activeDeliverable.summary}</p>
						</div>
						<div class="deliverable-detail-actions width-full">
							<div class="deliverable-detail-nav width-full" aria-label="Move between steps in this workstream">
								<button
									type="button"
									class={["detail-progress-toggle", isDeliverableDone(activeDeliverable.id) && "is-complete", "margin-inline-end-auto"]}
									aria-pressed={isDeliverableDone(activeDeliverable.id)}
									onclick={() => toggleDeliverableDone(activeDeliverable.id)}
								>
									{isDeliverableDone(activeDeliverable.id) ? "Completed" : "Mark complete"}
								</button>
								<button type="button" class="deliverable-open-button" onclick={() => selectAdjacentDeliverable(-1)} disabled={activeDeliverableIndex <= 0}> Previous step </button>
								<button
									type="button"
									class="deliverable-open-button"
									onclick={() => selectAdjacentDeliverable(1)}
									disabled={activeDeliverableIndex < 0 || activeDeliverableIndex >= activeTrackDeliverables.length - 1}
								>
									Next step
								</button>
							</div>
						</div>
					</div>

					{#if activeInstructionBlocks.length}
						<section class="detail-playbook" aria-label="Execution notes">
							<div class="section-heading">
								<p class="eyebrow">Execution</p>
								<h3 class="section-title">How to complete this step</h3>
								<p class="section-copy">Use this as an outline to build, verify, and complete this step.</p>
							</div>

							<div class="instruction-grid">
								{#each activeInstructionBlocks as block, index (`${activeDeliverable.id}-${block.title}`)}
									<article class="instruction-card">
										<div class="instruction-card-head">
											<!-- <span class="instruction-step-index">0{index + 1}</span> -->
											<h3 class="card-title text-xl">{block.title}</h3>
										</div>
										<p class="card-copy">{block.copy}</p>
									</article>
								{/each}
							</div>
						</section>
					{/if}

					{#if activeDependencyDeliverables.length}
						<section class="dependency-panel" aria-label="Dependencies">
							<div class="section-heading">
								<p class="eyebrow">Depends On</p>
								<h3 class="section-title">Finish these prerequisites first</h3>
								<p class="section-copy">These are upstream steps that should be stable before this step is considered truly complete.</p>
							</div>
							<div class="dependency-grid">
								{#each activeDependencyDeliverables as dependency (dependency.id)}
									<button type="button" class={["dependency-card", isDeliverableDone(dependency.id) ? "is-complete" : "is-pending"]} onclick={() => selectDeliverable(dependency.id)}>
										<div class="dependency-card-head">
											<span class="dependency-kicker">Prerequisite</span>
											<span class="dependency-status">{isDeliverableDone(dependency.id) ? "Completed" : "Still Needed"}</span>
										</div>
										<strong class="card-title">{dependency.label}</strong>
										<p class="card-copy">{dependency.summary}</p>
									</button>
								{/each}
							</div>
						</section>
					{/if}

					{#if activeTutorials.length}
						<section class="support-panel">
							<div class="section-heading">
								<p class="eyebrow">Tutorials</p>
								<h3 class="section-title">Walkthroughs for this stage</h3>
								<p class="section-copy">
									Use these walkthroughs when you need a more guided and detailed explanation of the current stage with helpful visuals and step-by-step instructions.
								</p>
							</div>

							<div class="resource-grid">
								{#each activeTutorials as tutorial (tutorial.id)}
									<div class="resource-card is-disabled is-tutorial" aria-disabled="true">
										<div class="resource-card-head">
											<span class="surface-badge">Tutorial</span>
											<strong>{tutorial.status}</strong>
										</div>
										<h4 class="card-title">{tutorial.label}</h4>
										<p class="card-copy">{tutorial.description}</p>
									</div>
								{/each}
							</div>
						</section>
					{/if}

					{#if activeResources.length}
						<section class="support-panel">
							<div class="section-heading">
								<p class="eyebrow">References</p>
								<h3 class="section-title">Suggested site resources for this step</h3>
								<p class="section-copy">Use these tools, guides, and references to move forward.</p>
							</div>

							<div class="resource-grid">
								{#each activeResources as resource (resource.id)}
									{#if resource.disabled}
										<div class={["resource-card", resourceTone(resource), resourceAccentClass(resource)]} aria-disabled="true">
											<div class="resource-card-head resource-card-head--reference">
												<h4 class="card-title">{resource.label}</h4>
												<span class="resource-card-kind">Coming Soon</span>
											</div>
											<p class="card-copy">{resource.description}</p>
										</div>
									{:else}
										<a class={["resource-card", resourceTone(resource), resourceAccentClass(resource)]} href={resource.href} target="_blank" rel="noopener noreferrer">
											<div class="resource-card-head resource-card-head--reference">
												<h4 class="card-title">{resource.label}</h4>
												<span class="resource-card-kind">{resourceSurfaceLabel(resource)}</span>
											</div>
											<p class="card-copy">{resource.description}</p>
										</a>
									{/if}
								{/each}
							</div>
						</section>
					{/if}
				</article>
			{/if}
		</div>
	</section>

	{#if !laneFirst || view === "lanes"}
	<section class="planner-progress-footer" aria-label="Planner progress">
		<div class="planner-progress-summary">
			<h2 class="section-title">Checklist Progress</h2>
			<p class="section-copy">{completedDeliverableCount} of {plannerDeliverables.length} deliverables complete.</p>
			<div class="planner-progress-meter" aria-hidden="true">
				<span style={`width: ${overallCompletionPercent}%`}></span>
			</div>
		</div>

		{#if !laneFirst}{@render shipReminder()}{/if}
	</section>
	{:else if view === "lane" && activeTrackId === "ship"}
		{@render shipReminder()}
	{/if}

	{#snippet shipReminder()}
		<article class="ship-reminder">
			<p class="eyebrow">After Release</p>
			<h3 class="section-title">Add it to the wiki</h3>
			<p class="section-copy">Once the civ is shipped and in the workshop, add it to the wiki or mod index so players can find it and other modders can reference the finished release.</p>
		</article>
	{/snippet}

	{/if}
	{#if laneFirst}
		<details class="preview-disclosure">
			<summary class="planner-directory-summary">Site resource directory</summary>
			<SiteResourceDirectory groups={siteResourceGroups} />
		</details>
	{:else}
		<SiteResourceDirectory groups={siteResourceGroups} />
	{/if}
</section>

<style>
	.lane-first {
		inline-size: min(100%, 72rem);
		margin-inline: auto;
	}
	.preview-heading {
		display: grid;
		gap: 0.7rem;
	}
	.preview-heading h1, .preview-heading p { margin: 0; }
	.preview-heading a { justify-self: start; }
	.preview-nav {
		--edge: var(--hero-track-accent, var(--planner-brass));
		background: linear-gradient(115deg, color-mix(in oklch, var(--edge) 12%, var(--planner-panel)), var(--planner-panel-muted) 65%);
		border: 1px solid color-mix(in oklch, var(--edge) 36%, var(--planner-panel));
		border-radius: 0.65rem;
		box-shadow: inset 0 1px 0 color-mix(in oklch, white 9%, transparent), var(--planner-shadow);
	}
	.preview-nav, .preview-nav ol, .preview-nav li {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.55rem;
	}
	.preview-nav { border: 2px solid color-mix(in oklch, var(--edge) 74%, var(--planner-panel)); padding: 0.5rem 0.8rem; }
	.preview-nav ol { list-style: none; padding: 0; margin: 0; }
	.preview-nav li + li::before { content: ""; inline-size: 0.34rem; block-size: 0.34rem; border: solid var(--edge); border-width: 1px 1px 0 0; transform: rotate(45deg); }
	.preview-nav li a { border: 1px solid transparent; background: transparent; box-shadow: none; padding: 0.4rem; color: var(--hero-track-accent-soft, var(--planner-brass)); text-decoration: none; border-radius: 0.4rem; }
	.preview-nav li a:hover, .preview-nav li a:focus-visible { color: var(--ink); background: var(--planner-panel); border-color: var(--edge); }
	.preview-nav select {
		inline-size: auto; max-inline-size: 100%; color: var(--ink); background-color: var(--control-bg);
		border: 1px solid color-mix(in oklch, var(--edge) 50%, var(--planner-panel)); border-radius: 0.45rem;
		padding: 0.5rem 2rem 0.5rem 0.7rem; font: inherit; cursor: pointer;
	}
	.intro-resume {
		padding: 0.6rem 0.95rem; border-radius: 0.5rem; font-weight: 700; text-decoration: none;
		color: var(--ink); background: var(--planner-panel); border: 1px solid var(--planner-border-soft); text-shadow: none;
	}
	.intro-lanes { display: grid; gap: 0.85rem; }
	.intro-lanes .planner-hero-route { grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
	.lane-arrow { margin-inline-start: auto; color: var(--hero-track-accent-soft); }
	.lane-first a.planner-hero-route-card { text-decoration: none; }
	.intro-resume:hover, .lane-first a.planner-hero-route-card:hover { border-color: var(--ink); }
	.lane-first .planner-progress-footer { padding: 1rem 1.25rem; }
	.lane-first .planner-progress-summary .section-title { font-size: 1.15rem; }
	.preview-nav li { min-inline-size: 0; max-inline-size: 100%; flex-wrap: nowrap; }
	.lane-first .workbench-grid { display: block; }
	.lane-first .focus-column { display: contents; }
	.lane-first .track-list, .lane-first .deliverable-path {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
	}
	.lane-first .deliverable-pill { height: 100%; align-content: start; }
	.lane-first .instruction-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); }
	.preview-disclosure { min-inline-size: 0; border-block-start: 1px solid var(--planner-border); }
	.planner-directory-summary {
		list-style: none; display: flex; align-items: center; gap: 0.55rem; inline-size: fit-content; min-block-size: 2.75rem;
		color: var(--muted-ink); font-size: 0.88rem; font-weight: 500; cursor: pointer;
	}
	.planner-directory-summary::after {
		content: ""; flex: none; inline-size: 0.55rem; block-size: 0.55rem; margin-inline-end: 0.3rem;
		border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg);
	}
	.preview-disclosure[open] .planner-directory-summary::after { transform: rotate(225deg); }
	.planner-directory-summary:hover { color: var(--planner-brass); }
	.lane-first :is(a, select, summary):focus-visible { outline: 2px solid var(--hero-track-accent-soft, var(--planner-brass)); outline-offset: 2px; }
	.planner-page {
		display: grid;
		gap: 1.75rem;
		--planner-border: var(--surface-planner-border);
		--planner-border-soft: color-mix(in oklch, var(--surface-planner-border) 60%, white 40%);
		--planner-brass: color-mix(in oklch, var(--surface-planner-highlight) 82%, #d9c8a5 18%);
		--planner-clay: color-mix(in oklch, var(--surface-planner-highlight) 40%, #8d7350 60%);
		--planner-highlight: var(--surface-planner-highlight);
		--planner-highlight-soft: color-mix(in oklch, var(--surface-planner-highlight) 30%, transparent);
		--planner-panel: var(--surface-planner-panel);
		--planner-panel-muted: color-mix(in oklch, var(--surface-planner-panel) 95%, var(--control-bg) 5%);
		--planner-panel-soft: color-mix(in oklch, var(--surface-planner-panel) 90%, var(--control-bg) 10%);
		--planner-panel-strong: color-mix(in oklch, var(--surface-planner-panel) 82%, #18130e 18%);
		--planner-red: oklch(0.66 0.19 30);
		--planner-shadow: 0 6px 8px color-mix(in oklch, black 50%, transparent);
		--planner-shadow-strong: 0 6px 12px color-mix(in oklch, black 70%, transparent);
		--planner-sky: oklch(0.85 0.05 98);
	}

	.planner-hero {
		display: grid;
		gap: 1.25rem;
		background:
			radial-gradient(circle at top left, color-mix(in oklch, var(--planner-brass) 25%, transparent) 0%, transparent 38%),
			radial-gradient(circle at 82% 18%, color-mix(in oklch, var(--planner-sky) 30%, transparent) 0%, transparent 28%),
			linear-gradient(140deg, color-mix(in oklch, var(--planner-panel) 80%, black) 0%, color-mix(in oklch, var(--planner-panel-strong) 80%, #15110c 18%) 100%);
		box-shadow: var(--planner-shadow-strong);
		border-color: var(--planner-border);
	}

	.deliverable-step-head > div:first-child {
		display: grid;
		gap: 0.22rem;
	}

	.planner-hero-layout {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(16rem, 0.85fr);
		align-items: start;
		gap: 2rem;
	}

	.planner-hero-copy {
		display: grid;
		gap: 1rem;
		text-shadow: 1px 1px 3px #000;
	}

	.lane-first .planner-hero-layout { grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
	.lane-first .planner-hero-copy { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; }
	.intro-title { flex: 1 1 24rem; display: grid; gap: 0.6rem; min-inline-size: 0; }
	.intro-title h1 { font-size: 2rem; }
	.intro-title p { max-inline-size: 60ch; }

	.planner-hero-map {
		display: grid;
		gap: 0.75rem;
		background:
			radial-gradient(circle at 0% 0%, color-mix(in oklch, var(--planner-highlight-soft) 18%, transparent) 0%, transparent 34%),
			linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 92%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #14100d 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 20%, transparent),
			0 2px 4px color-mix(in oklch, black 60%, transparent);
		border-radius: 1rem;
		padding: 1rem;
		margin-block-start: 0.5rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 18%, var(--planner-border-soft));*/
	}

	.planner-hero-map-caption {
		color: color-mix(in oklch, var(--muted-ink) 80%, white 20%);
		text-transform: uppercase;
		font-size: 0.8rem;
		letter-spacing: 0.12em;
		margin: 0;
	}

	.planner-hero-route {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.75rem;
	}

	.planner-hero-route-top {
		min-inline-size: 0;
		display: flex;
		align-items: center;
		align-items: center;
		gap: 0.5rem;
	}

	.deliverable-path-node.is-done .deliverable-step-marker span {
		background: color-mix(in oklch, var(--planner-sky) 16%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-sky) 54%, white 10%);
	}

	.deliverable-path-node.is-next .deliverable-step-marker span,
	.deliverable-path-node.is-current .deliverable-step-marker span {
		background: color-mix(in oklch, var(--planner-brass) 16%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-brass) 64%, white 14%);
	}

	.deliverable-step-marker span {
		inline-size: 2rem;
		block-size: 2rem;
		display: grid;
		place-items: center;
		color: var(--ink);
		font-size: 0.86rem;
		font-weight: 800;
		background: color-mix(in oklch, var(--input-bg) 90%, #25170f 10%);
		border: 1px solid color-mix(in oklch, var(--planner-border-soft) 88%, white 12%);
		border-radius: 999px;
	}

	.planner-hero-route-meter span {
		block-size: 100%;
		display: block;
		background: linear-gradient(90deg, color-mix(in oklch, var(--hero-track-accent) 82%, white 18%) 0%, color-mix(in oklch, var(--hero-track-accent-soft) 78%, white 22%) 100%);
		border-radius: inherit;
	}

	.planner-hero-steps span {
		font-size: 0.94rem;
		line-height: 1.45;
	}

	.resource-card-head span,
	.resource-card-head strong,
	.surface-card-top span,
	.surface-card-top strong,
	.track-kicker,
	.track-meta span,
	.priority-pill {
		text-transform: uppercase;
		font-size: 0.72rem;
		letter-spacing: 0.08em;
	}

	.track-card .track-meter span {
		background: linear-gradient(90deg, color-mix(in oklch, var(--track-accent) 82%, white 18%) 0%, color-mix(in oklch, var(--track-accent-soft) 76%, white 24%) 100%);
	}

	.track-meter span,
	.planner-progress-meter span {
		block-size: 100%;
		display: block;
		background: linear-gradient(90deg, color-mix(in oklch, var(--planner-brass) 88%, white 12%) 0%, color-mix(in oklch, var(--planner-sky) 62%, white 38%) 100%);
		border-radius: inherit;
	}

	.planner-hero-route-index {
		inline-size: 1.4rem;
		block-size: 1.4rem;
		display: inline-flex;
		flex: 0 0 auto;
		justify-content: center;
		align-items: center;
		color: var(--ink);
		font-size: 0.7rem;
		font-weight: 800;
		background: color-mix(in oklch, var(--hero-track-accent) 16%, var(--input-bg));
		border: 1px solid color-mix(in oklch, var(--hero-track-accent) 42%, white 12%);
		border-radius: 999px;
	}

	.planner-hero-chip strong {
		color: var(--ink);
		font-family: "Rockwell", "Palatino Linotype", serif;
		font-size: 1rem;
	}

	.planner-hero-steps strong {
		color: var(--ink);
		font-size: 0.92rem;
	}

	.planner-hero-route-label {
		min-inline-size: 0;
		color: var(--ink);
		font-size: 0.9rem;
		line-height: 1.15;
	}

	.planner-hero-route-meter {
		block-size: 0.32rem;
		background: color-mix(in oklch, var(--control-bg) 84%, #130f0b 16%);
		border-radius: 999px;
		overflow: hidden;
	}

	.planner-hero-summary {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
	}

	.planner-hero-chip {
		min-inline-size: 12rem;
		display: grid;
		gap: 0.2rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 94%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #140e09 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 9%, transparent),
			0 2px 2px color-mix(in oklch, black 60%, transparent);
		border: 1px solid color-mix(in oklch, var(--planner-highlight) 28%, var(--planner-border-soft));
		border-radius: 0.95rem;
		padding-block: 0.75rem;
		padding-inline: 0.9rem;
	}

	.planner-hero-chip-label {
		color: var(--muted-ink);
		text-transform: uppercase;
		font-size: 0.72rem;
		letter-spacing: 0.14em;
	}

	.planner-hero-guide {
		display: grid;
		gap: 0.9rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, var(--planner-sky) 14%, transparent) 0%, transparent 34%),
			linear-gradient(160deg, color-mix(in oklch, var(--planner-panel-soft) 92%, #21160f 8%) 0%, color-mix(in oklch, var(--planner-panel-muted) 86%, #14100d 14%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 40%, transparent),
			0 4px 6px color-mix(in oklch, black 40%, transparent);
		border-radius: 1rem;
		padding-block: 1rem;
		padding-inline: 1.05rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 22%, var(--planner-border-soft));*/
	}

	.planner-hero-guide .section-title {
		font-size: clamp(1.2rem, 1rem + 1vw, 1.6rem);
	}

	.planner-progress-summary .section-title {
		font-size: 2rem;
	}

	.planner-hero-steps {
		display: grid;
		gap: 0.8rem;
		padding: 0;
		margin: 0;
		counter-reset: hero-step;
		list-style: none;
	}

	.planner-hero-steps li {
		position: relative;
		display: grid;
		gap: 0.25rem;
		color: var(--muted-ink);
		padding-inline-start: 2.2rem;
	}

	.planner-hero-steps li::before {
		position: absolute;
		inset-block-start: 0.05rem;
		inset-inline-start: 0;
		inline-size: 1.5rem;
		block-size: 1.5rem;
		display: grid;
		place-items: center;
		color: var(--ink);
		font-size: 0.74rem;
		font-weight: 800;
		background: color-mix(in oklch, var(--control-bg) 82%, #3d2a17 18%);
		border: 1px solid color-mix(in oklch, var(--planner-border-soft) 84%, var(--planner-brass) 16%);
		border-radius: 999px;
		content: counter(hero-step);
		counter-increment: hero-step;
	}

	.ship-reminder .section-copy,
	.surface-directory .card-copy,
	.surface-directory .section-copy {
		font-size: 0.92rem;
		line-height: 1.42;
	}

	.deliverable-pill.is-complete h3,
	.deliverable-pill.is-complete .deliverable-path-copy,
	.deliverable-pill.is-complete .deliverable-open-button {
		opacity: 0.75;
	}

	.compass-card .card-title {
		font-size: 1.125rem;
		line-height: 1.2;
	}

	.dependency-card .card-title {
		font-size: 1.5rem;
	}

	.path-overview-card .card-title {
		font-size: 1.125rem;
	}

	.compass-card .card-copy {
		font-size: 0.95rem;
		line-height: 1.45;
	}

	a.resource-card:hover,
	a.resource-card:focus-visible,
	a.surface-card:hover,
	a.surface-card:focus-visible {
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 10%, transparent),
			0 8px 12px color-mix(in srgb, black 78%, transparent);
		transform: translateY(-2px);
	}

	a.resource-card.is-generator:hover,
	a.resource-card.is-generator:focus-visible,
	a.surface-card.is-generator:hover,
	a.surface-card.is-generator:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 80%, #382056 20%) 0%, color-mix(in srgb, var(--control-bg) 74%, #1f1230 26%) 100%);
		border-color: color-mix(in srgb, var(--planner-border-soft) 44%, #9b67ff 56%);
	}

	a.resource-card.is-lua:hover,
	a.resource-card.is-lua:focus-visible,
	a.surface-card.is-lua:hover,
	a.surface-card.is-lua:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 82%, #28421f 18%) 0%, color-mix(in srgb, var(--control-bg) 76%, #151f11 24%) 100%);
		border-color: color-mix(in srgb, var(--planner-border-soft) 48%, #8dcf63 52%);
	}

	a.resource-card.is-pattern:hover,
	a.resource-card.is-pattern:focus-visible,
	a.surface-card.is-pattern:hover,
	a.surface-card.is-pattern:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 82%, #47320b 18%) 0%, color-mix(in srgb, var(--control-bg) 76%, #221808 24%) 100%);
		border-color: color-mix(in srgb, var(--planner-border-soft) 42%, #d7ab2c 58%);
	}

	a.resource-card.is-publish:hover,
	a.resource-card.is-publish:focus-visible,
	a.surface-card.is-publish:hover,
	a.surface-card.is-publish:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 82%, #4b2208 18%) 0%, color-mix(in srgb, var(--control-bg) 76%, #281408 24%) 100%);
		border-color: color-mix(in srgb, var(--surface-publish-highlight) 76%, var(--planner-border-soft));
	}

	a.resource-card.is-schema:hover,
	a.resource-card.is-schema:focus-visible,
	a.surface-card.is-schema:hover,
	a.surface-card.is-schema:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 82%, #173654 18%) 0%, color-mix(in srgb, var(--control-bg) 76%, #0d1f31 24%) 100%);
		border-color: color-mix(in srgb, var(--planner-border-soft) 48%, #63aaf0 52%);
	}

	a.resource-card.is-tool:hover,
	a.resource-card.is-tool:focus-visible,
	a.surface-card.is-tool:hover,
	a.surface-card.is-tool:focus-visible {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 82%, #44220b 18%) 0%, color-mix(in oklch, var(--control-bg) 76%, #26150a 24%) 100%);
		border-color: color-mix(in oklch, var(--accent) 78%, var(--planner-border-soft));
	}

	a.resource-card.is-ui:hover,
	a.resource-card.is-ui:focus-visible,
	a.surface-card.is-ui:hover,
	a.surface-card.is-ui:focus-visible {
		background: linear-gradient(180deg, color-mix(in srgb, var(--control-bg) 82%, #4a1734 18%) 0%, color-mix(in srgb, var(--control-bg) 76%, #26101e 24%) 100%);
		border-color: color-mix(in srgb, var(--surface-ui-highlight) 76%, var(--planner-border-soft));
	}

	a.resource-card.is-viewer:hover,
	a.resource-card.is-viewer:focus-visible,
	a.surface-card.is-viewer:hover,
	a.surface-card.is-viewer:focus-visible,
	a.resource-card.is-support:hover,
	a.resource-card.is-support:focus-visible,
	a.surface-card.is-support:hover,
	a.surface-card.is-support:focus-visible {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-support-highlight) 34%, transparent) 0%, transparent 40%),
			linear-gradient(180deg, color-mix(in srgb, var(--surface-support-panel) 94%, var(--control-bg) 6%) 0%, color-mix(in srgb, var(--surface-support-panel) 88%, #17110d 12%) 100%);
		border-color: color-mix(in srgb, var(--surface-support-highlight) 76%, var(--surface-support-border));
	}

	.surface-group-head,
	.surface-directory .section-heading {
		display: grid;
		gap: 0.5rem;
	}

	.compass-panel {
		display: grid;
		gap: 1rem;
		background: linear-gradient(135deg, color-mix(in oklch, var(--control-bg) 92%, #2f1b0f 8%) 0%, color-mix(in oklch, var(--control-bg) 96%, #0f131a 4%) 100%);
		box-shadow: var(--planner-shadow);
		border-radius: 1rem;
		padding-block: 1.15rem;
		padding-inline: 1.2rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 18%, var(--planner-border-soft));*/
	}

	.compass-heading {
		gap: 0.5rem;
	}

	.compass-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.85rem;
	}

	.compass-grid {
		display: grid;
		gap: 1rem;
	}

	.compass-card {
		display: grid;
		align-content: start;
		gap: 0.55rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, var(--compass-accent) 15%, transparent) 0%, transparent 25%),
			linear-gradient(180deg, color-mix(in oklch, var(--compass-panel) 55%, white 4%) 0%, color-mix(in oklch, var(--compass-panel) 50%, #130f0c 10%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 8%, transparent),
			var(--planner-shadow);
		border: 1px solid color-mix(in oklch, var(--compass-accent) 42%, var(--planner-border-soft));
		border-radius: 0.95rem;
		padding-block: 0.95rem;
		padding-inline: 1rem;
		--compass-accent: var(--planner-brass);
		--compass-panel: color-mix(in oklch, var(--control-bg) 92%, #2e2015 8%);
	}

	.compass-card.is-blueprint {
		--compass-accent: var(--surface-generator-highlight);
		--compass-panel: var(--surface-generator-panel);
	}

	.compass-card.is-pressure {
		--compass-accent: var(--surface-support-highlight);
		--compass-panel: var(--surface-support-panel);
	}

	.compass-card.is-release {
		--compass-accent: var(--surface-schema-highlight);
		--compass-panel: var(--surface-schema-panel);
	}

	.workbench-grid {
		display: grid;
		grid-template-columns: minmax(16rem, 22rem) minmax(16rem, 24rem) minmax(26rem, 1fr);
		align-items: start;
		gap: 1.25rem;
	}

	.deliverable-strip-panel,
	.deliverable-detail,
	.surface-directory,
	.track-rail,
	.surface-group {
		display: grid;
		gap: 1.15rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel) 98%, transparent) 0%, color-mix(in oklch, var(--planner-panel-strong) 90%, #110e0b 2%) 100%);
		box-shadow: var(--planner-shadow);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 10%, transparent),
			0 4px 8px color-mix(in oklch, black 50%, transparent);
		border-radius: 1rem;
		padding: 1.3rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));*/
	}

	.track-list {
		grid-template-columns: 1fr;
	}

	.track-list,
	.resource-grid,
	.surface-card-grid,
	.detail-grid {
		display: grid;
		gap: 1rem;
	}

	.resource-card-head,
	.surface-card-top,
	.track-card-head,
	.track-meta,
	.pill-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.55rem;
	}

	.resource-card-head--reference {
		align-items: start;
		flex-wrap: nowrap;
		gap: 0.7rem;
	}

	.resource-card-head--reference .card-title {
		margin: 0;
		font-size: 1.05rem;
		text-wrap: balance;
		word-break: word;
		line-height: 1.15;
	}

	.resource-card-kind {
		flex: 0 0 auto;
		color: color-mix(in srgb, var(--surface-highlight-strong, var(--surface-highlight, var(--accent))) 76%, var(--muted-ink) 24%);
		font-size: 0.78rem;
		white-space: nowrap;
		text-box: trim-both cap alphabetic;
	}

	.track-kicker {
		color: color-mix(in oklch, var(--track-accent-soft) 72%, white 28%);
	}

	.track-meter,
	.planner-progress-meter {
		inline-size: 100%;
		block-size: 0.45rem;
		background: color-mix(in oklch, var(--input-bg) 88%, #000 12%);
		border-radius: 999px;
		overflow: hidden;
	}

	.focus-column {
		display: contents;
	}

	.deliverable-path-overview {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.deliverable-step-head,
	.deliverable-step-meta,
	.deliverable-node-actions,
	.deliverable-path-overview {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.path-overview-card {
		display: grid;
		gap: 0.5rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 92%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #17110d 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 30%, transparent),
			0 4px 6px color-mix(in oklch, black 70%, transparent);
		border-radius: 1rem;
		padding: 1rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 18%, var(--planner-border-soft));*/
	}

	.path-overview-card.is-next {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, var(--planner-brass) 16%, transparent) 0%, transparent 34%),
			linear-gradient(180deg, color-mix(in oklch, var(--surface-tool-panel) 78%, var(--planner-panel-soft)) 0%, color-mix(in oklch, var(--planner-panel-muted) 82%, #20150d 18%) 100%);
		border-color: color-mix(in oklch, var(--planner-brass) 54%, white 12%);
	}

	.deliverable-step-number,
	.deliverable-step-state,
	.deliverable-step-share,
	.path-overview-kicker,
	.deliverable-pill-kicker {
		text-transform: uppercase;
		font-size: 0.72rem;
		letter-spacing: 0.08em;
	}

	/*.deliverable-path-node.is-next::after,
	.deliverable-path-node.is-current::after {
		background: linear-gradient(180deg, color-mix(in oklch, var(--planner-brass) 52%, transparent) 0%, color-mix(in oklch, var(--planner-border-soft) 62%, transparent) 100%);
	}*/

	.path-overview-action {
		inline-size: fit-content;
		display: inline-flex;
		justify-content: center;
		align-items: center;
		color: var(--ink);
		text-transform: uppercase;
		font-size: 0.76rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		background: color-mix(in oklch, var(--planner-brass) 16%, var(--input-bg));
		border: 1px solid color-mix(in oklch, var(--planner-brass) 52%, white 10%);
		border-radius: 999px;
		padding-block: 0.58rem;
		padding-inline: 0.85rem;
	}

	.deliverable-path {
		display: grid;
		gap: 0.9rem;
		padding: 0;
		margin: 0;
		list-style: none;
	}

	.deliverable-step-marker {
		position: relative;
		z-index: 1;
		padding-block-start: 0.25rem;
	}

	.deliverable-step-head {
		justify-content: space-between;
		align-items: start;
	}

	.deliverable-step-number {
		color: color-mix(in oklch, var(--muted-ink) 64%, white 36%);
	}

	.deliverable-step-meta {
		justify-content: end;
	}

	.deliverable-step-meta,
	.deliverable-node-actions {
		align-items: center;
	}

	.deliverable-step-state {
		background: color-mix(in oklch, var(--input-bg) 86%, transparent);
		border: 1px solid color-mix(in oklch, var(--planner-border-soft) 88%, white 12%);
		border-radius: 999px;
		padding-block: 0.18rem;
		padding-inline: 0.5rem;
	}

	.deliverable-step-share {
		color: color-mix(in oklch, var(--muted-ink) 54%, white 46%);
		font-weight: 700;
	}

	.deliverable-pill-kicker {
		color: color-mix(in oklch, var(--muted-ink) 76%, white 24%);
		margin: 0;
	}

	.deliverable-path-copy {
		color: var(--muted-ink);
		line-height: 1.45;
		margin: 0;
	}

	.deliverable-node-actions {
		justify-content: flex-start;
	}

	.deliverable-node-actions {
		justify-content: flex-start;
	}

	.deliverable-detail {
		gap: 2rem;
	}

	.deliverable-detail-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: start;
		gap: 1rem;
	}

	.deliverable-detail-title {
		display: grid;
		flex: 1 1 22rem;
		gap: 0.7rem;
	}

	.priority-pill {
		display: inline-flex;
		align-items: center;
		color: var(--ink);
		background: color-mix(in oklch, var(--input-bg) 82%, transparent);
		border: 1px solid var(--planner-border-soft);
		border-radius: 999px;
		padding-block: 0.32rem;
		padding-inline: 0.55rem;
	}

	.priority-pill.is-critical {
		background: color-mix(in oklch, var(--planner-red) 40%, var(--input-bg));
	}

	.priority-pill.is-high {
		background: color-mix(in oklch, var(--planner-brass) 40%, var(--input-bg));
	}

	.priority-pill.is-medium {
		background: color-mix(in oklch, var(--planner-sky) 40%, var(--input-bg));
	}

	.priority-pill.is-neutral {
		background: color-mix(in oklch, var(--input-bg) 70%, transparent);
	}

	.deliverable-detail-actions {
		display: grid;
		flex: 0 1 auto;
		justify-items: end;
		gap: 0.75rem;
	}

	.deliverable-detail-nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: end;
		gap: 0.6rem;
	}

	.deliverable-open-button {
		background: color-mix(in oklch, var(--planner-brass) 14%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-brass) 40%, white 10%);
	}

	.deliverable-open-button,
	.deliverable-toggle,
	.detail-progress-toggle {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		color: var(--ink);
		text-transform: uppercase;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		background: color-mix(in oklch, var(--input-bg) 88%, #241812 12%);
		border: 1px solid color-mix(in oklch, var(--planner-border-soft) 88%, white 12%);
		border-radius: 999px;
		padding-block: 0.58rem;
		padding-inline: 0.85rem;
	}

	.detail-grid {
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
	}

	.detail-card {
		display: grid;
		gap: 0.55rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 94%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #18120d 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 45%, transparent),
			0 2px 8px color-mix(in oklch, #000 60%, var(--planner-panel));
		border-radius: 0.95rem;
		padding: 1.1rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));*/
	}

	.detail-playbook {
		display: grid;
		gap: 0.9rem;
	}

	.instruction-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 1rem;
	}

	.instruction-card {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 92%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #17110d 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 20%, transparent),
			0 4px 6px color-mix(in oklch, black 30%, transparent);
		border-radius: 0.95rem;
		padding: 1.5rem 1rem;
		/*border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));*/
	}

	.instruction-card-head {
		display: flex;
		align-items: center;
		gap: 0.7rem;
	}

	.instruction-step-index {
		inline-size: 2rem;
		block-size: 2rem;
		display: inline-grid;
		place-items: center;
		color: var(--ink);
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		background: color-mix(in oklch, var(--planner-brass) 12%, var(--input-bg));
		border: 1px solid color-mix(in oklch, var(--planner-brass) 46%, white 10%);
		border-radius: 999px;
	}

	.dependency-panel,
	.support-panel {
		display: grid;
		gap: 0.8rem;
	}

	.dependency-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 1rem;
	}

	.resource-grid,
	.surface-card-grid,
	.dependency-grid {
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.dependency-card-head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.6rem;
	}

	.dependency-kicker,
	.dependency-status {
		text-transform: uppercase;
		font-size: 0.72rem;
		letter-spacing: 0.08em;
	}

	.dependency-card.is-complete .dependency-status {
		background: color-mix(in oklch, var(--planner-sky) 10%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-sky) 50%, white 10%);
	}

	.dependency-card.is-pending .dependency-status {
		background: color-mix(in oklch, var(--planner-brass) 14%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-brass) 48%, white 10%);
	}

	.dependency-status {
		display: inline-flex;
		align-items: center;
		background: color-mix(in oklch, var(--input-bg) 86%, transparent);
		border: 1px solid color-mix(in oklch, var(--planner-border-soft) 88%, white 12%);
		border-radius: 999px;
		padding-block: 0.24rem;
		padding-inline: 0.55rem;
	}

	.resource-card.is-generator .surface-badge,
	.surface-card.is-generator .surface-badge {
		color: var(--surface-generator-highlight-strong);
	}

	.resource-card.is-lua .surface-badge,
	.surface-card.is-lua .surface-badge {
		color: var(--surface-lua-highlight-strong);
	}

	.resource-card.is-pattern .surface-badge,
	.surface-card.is-pattern .surface-badge {
		color: var(--surface-pattern-highlight-strong);
	}

	.resource-card.is-publish .surface-badge,
	.surface-card.is-publish .surface-badge {
		color: var(--surface-publish-highlight-strong);
	}

	.resource-card.is-schema .surface-badge,
	.surface-card.is-schema .surface-badge {
		color: var(--surface-schema-highlight-strong);
	}

	.resource-card.is-tool .surface-badge,
	.surface-card.is-tool .surface-badge {
		color: color-mix(in oklch, white 84%, var(--accent) 16%);
	}

	.resource-card.is-ui .surface-badge,
	.surface-card.is-ui .surface-badge {
		color: var(--surface-ui-highlight-strong);
	}

	.resource-card.is-viewer .surface-badge,
	.surface-card.is-viewer .surface-badge,
	.resource-card.is-support .surface-badge,
	.surface-card.is-support .surface-badge {
		color: var(--surface-support-highlight-strong);
	}

	.surface-badge {
		display: inline-flex;
		align-items: center;
		text-transform: uppercase;
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		border: 1px solid currentColor;
		border-radius: 999px;
		padding-block: 0.28rem;
		padding-inline: 0.55rem;
	}

	.resource-card,
	.surface-card {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		color: var(--ink);
		text-decoration: none;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-highlight, var(--accent)) 20%, transparent) 0%, transparent 35%),
			linear-gradient(165deg, color-mix(in srgb, var(--surface-panel, var(--planner-panel-soft)) 99%, var(--control-bg)) 0%, color-mix(in srgb, var(--planner-panel-soft) 90%, #17110d 5%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 10%, transparent),
			0 4px 6px color-mix(in srgb, black 75%, transparent);
		border: 1px solid color-mix(in srgb, var(--surface-border, var(--planner-border-soft)) 80%, var(--planner-border-soft));
		border-radius: 1rem;
		padding: 1.1rem;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
		text-shadow: 1px 1px 3px #222;
	}

	.resource-card.is-disabled,
	.surface-card.is-disabled {
		opacity: 0.78;
		border-style: dashed;
	}

	.resource-card.is-generator,
	.surface-card.is-generator {
		--surface-border: var(--surface-generator-border);
		--surface-highlight: var(--surface-generator-highlight);
		--surface-highlight-strong: var(--surface-generator-highlight-strong);
		--surface-panel: var(--surface-generator-panel);
	}

	/*.resource-card.is-live,
	.surface-card.is-live {
		border-color: color-mix(in oklch, var(--planner-sky) 30%, var(--planner-border-soft));
	}*/

	.resource-card.is-lua,
	.surface-card.is-lua {
		--surface-border: var(--surface-lua-border);
		--surface-highlight: var(--surface-lua-highlight);
		--surface-highlight-strong: var(--surface-lua-highlight-strong);
		--surface-panel: var(--surface-lua-panel);
	}

	.resource-card.is-pattern,
	.surface-card.is-pattern {
		--surface-border: var(--surface-pattern-border);
		--surface-highlight: var(--surface-pattern-highlight);
		--surface-highlight-strong: var(--surface-pattern-highlight-strong);
		--surface-panel: var(--surface-pattern-panel);
	}

	.resource-card.is-publish,
	.surface-card.is-publish {
		--surface-border: var(--surface-publish-border);
		--surface-highlight: var(--surface-publish-highlight);
		--surface-highlight-strong: var(--surface-publish-highlight-strong);
		--surface-panel: var(--surface-publish-panel);
	}

	.resource-card.is-schema,
	.surface-card.is-schema {
		--surface-border: var(--surface-schema-border);
		--surface-highlight: var(--surface-schema-highlight);
		--surface-highlight-strong: var(--surface-schema-highlight-strong);
		--surface-panel: var(--surface-schema-panel);
	}

	.resource-card.is-pedia,
	.surface-card.is-pedia {
		--surface-border: var(--surface-pedia-border);
		--surface-highlight: var(--surface-pedia-highlight);
		--surface-highlight-strong: var(--surface-pedia-highlight-strong);
		--surface-panel: var(--surface-pedia-panel);
	}

	.resource-card.is-tool,
	.surface-card.is-tool {
		--surface-border: var(--surface-tool-border);
		--surface-highlight: var(--surface-tool-highlight);
		--surface-highlight-strong: var(--surface-tool-highlight-strong);
		--surface-panel: var(--surface-tool-panel);
	}

	.resource-card.is-ui,
	.surface-card.is-ui {
		--surface-border: var(--surface-ui-border);
		--surface-highlight: var(--surface-ui-highlight);
		--surface-highlight-strong: var(--surface-ui-highlight-strong);
		--surface-panel: var(--surface-ui-panel);
	}

	.resource-card.is-viewer,
	.surface-card.is-viewer,
	.resource-card.is-support,
	.surface-card.is-support {
		--surface-border: var(--surface-support-border);
		--surface-highlight: var(--surface-support-highlight);
		--surface-highlight-strong: var(--surface-support-highlight-strong);
		--surface-panel: var(--surface-support-panel);
	}

	.planner-progress-footer {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		align-items: start;
		gap: 1rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel) 96%, transparent) 0%, color-mix(in oklch, var(--planner-panel-strong) 88%, #110e0b 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 30%, transparent),
			0 4px 6px color-mix(in srgb, black 75%, transparent); /*border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));*/
		border-radius: 1rem;
		padding-block: 1.75rem;
		padding-inline: 1.25rem;
	}

	.planner-progress-summary {
		display: grid;
		gap: 0.5rem;
	}

	.ship-reminder {
		display: grid;
		gap: 0.5rem;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 94%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 88%, #18120d 12%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 15%, transparent),
			0 4px 6px color-mix(in srgb, black 75%, transparent); /*border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));*/
		border-radius: 1rem;
		padding: 1.5rem;

		.section-title {
			font-size: 1.75rem;
		}
	}

	/*.deliverable-path-node {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.9rem;
	}*/

	/*.deliverable-path-node::after {
		position: absolute;
		inset-block-start: 2.6rem;
		inset-inline-start: 1.02rem;
		inline-size: 0.16rem;
		block-size: calc(100% + 0.5rem);
		background: color-mix(in oklch, var(--planner-border-soft) 72%, transparent);
		border-radius: 999px;
		content: "";
	}*/

	/*.deliverable-path-node:last-child::after {
		display: none;
	}*/

	/*.deliverable-path-node.is-done::after {
		background: color-mix(in oklch, var(--planner-sky) 42%, transparent);
	}*/

	.deliverable-pill {
		display: grid;
		gap: 0.8rem;
		color: var(--ink);
		text-align: left;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 95%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 85%, #18120d 5%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 7%, transparent),
			0 6px 8px color-mix(in oklch, black 16%, transparent);
		border: 1px solid color-mix(in oklch, var(--planner-highlight) 18%, var(--planner-border-soft));
		border-radius: 1rem;
		padding: 1.1rem;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease,
			opacity 150ms ease,
			filter 150ms ease;
		cursor: pointer;
		text-shadow: 1px 1px 3px #222;
	}

	.deliverable-pill {
		gap: 0.5rem;
	}

	.deliverable-pill:hover,
	.deliverable-pill:focus-visible {
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 7%, transparent),
			0 6px 8px color-mix(in oklch, black 22%, transparent);
		border-color: color-mix(in oklch, var(--planner-brass) 40%, white 18%);
		transform: translateY(-1px);
	}

	.deliverable-pill.is-complete {
		opacity: 0.5;
		filter: saturate(0.25);
	}

	.deliverable-toggle.is-complete,
	.detail-progress-toggle.is-complete {
		background: color-mix(in oklch, var(--planner-brass) 15%, var(--input-bg));
		border-color: color-mix(in oklch, var(--planner-brass) 55%, white 12%);
	}

	.dependency-card {
		display: grid;
		gap: 0.75rem;
		color: var(--ink);
		text-align: left;
		background: linear-gradient(165deg, color-mix(in oklch, var(--planner-panel-soft) 90%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 86%, #18120d 14%) 100%);
		box-shadow: inset 0 1px 0 color-mix(in oklch, white 7%, transparent);
		border: 1px solid color-mix(in oklch, var(--planner-highlight) 16%, var(--planner-border-soft));
		border-radius: 1rem;
		padding-block: 1rem;
		padding-inline: 1.05rem;
	}

	.dependency-card.is-complete {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 86%, #163245 14%) 0%, color-mix(in oklch, var(--control-bg) 82%, #121c25 18%) 100%);
		border-color: color-mix(in oklch, var(--planner-sky) 46%, white 10%);
	}

	.dependency-card.is-pending {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 86%, #3a2815 14%) 0%, color-mix(in oklch, var(--control-bg) 82%, #21170f 18%) 100%);
		border-color: color-mix(in oklch, var(--planner-brass) 42%, white 10%);
	}

	.is-critical {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 80%, #51241f 20%) 0%, color-mix(in oklch, var(--control-bg) 75%, #2d1613 25%) 100%);
		border-color: color-mix(in oklch, var(--planner-red) 62%, var(--planner-border-soft));
	}

	.is-high {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 80%, #5b4320 20%) 0%, color-mix(in oklch, var(--control-bg) 75%, #2f2414 25%) 100%);
		border-color: color-mix(in oklch, var(--planner-brass) 56%, var(--planner-border-soft));
	}

	.is-medium {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 80%, #213b4f 20%) 0%, color-mix(in oklch, var(--control-bg) 75%, #16242e 25%) 100%);
		border-color: color-mix(in oklch, var(--planner-sky) 52%, var(--planner-border-soft));
	}

	/*.is-support {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 80%, #2d2622 20%) 0%, color-mix(in oklch, var(--control-bg) 75%, #1c1714 25%) 100%);
		border-color: var(--planner-border-soft);
	}*/

	.planner-hero-route-card {
		position: relative;
		min-inline-size: 0;
		display: grid;
		gap: 0.45rem;
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 90%, transparent) 0%, color-mix(in oklch, var(--planner-panel-muted) 84%, #18120d 16%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 20%, transparent),
			0 2px 4px color-mix(in oklch, black 35%, transparent);
		border: 1px solid color-mix(in oklch, var(--hero-track-accent) 30%, #000 10%);
		border-radius: 0.85rem;
		padding-block: 0.7rem;
		padding-inline: 0.75rem;
		--hero-track-accent: var(--planner-brass);
		--hero-track-accent-soft: var(--planner-sky);
		/*border: 1px solid color-mix(in oklch, var(--planner-border-soft) 88%, white 12%);*/
	}

	.planner-hero-route-card.is-active {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 80%, var(--hero-track-accent)) 0%, color-mix(in oklch, var(--planner-panel-muted) 40%, #18120d 30%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, var(--hero-track-accent) 80%, transparent),
			0 2px 4px color-mix(in oklch, black 40%, transparent);
	}

	:is(.planner-hero-route-card, .preview-nav).is-art {
		--hero-track-accent: #8fb96a;
		--hero-track-accent-soft: #d9edbb;
	}

	.planner-hero-route-card.is-complete {
		opacity: 0.62;
		filter: saturate(0.4);
	}

	:is(.planner-hero-route-card, .preview-nav).is-foundation {
		--hero-track-accent: #d5a45f;
		--hero-track-accent-soft: #f2d39f;
	}

	:is(.planner-hero-route-card, .preview-nav).is-gameplay {
		--hero-track-accent: #c97d64;
		--hero-track-accent-soft: #f0c5b3;
	}

	:is(.planner-hero-route-card, .preview-nav).is-presentation {
		--hero-track-accent: #d59652;
		--hero-track-accent-soft: #f0d1a0;
	}

	:is(.planner-hero-route-card, .preview-nav).is-ship {
		--hero-track-accent: #78a9d5;
		--hero-track-accent-soft: #c9e3f8;
	}

	:is(.planner-hero-route-card, .preview-nav).is-text {
		--hero-track-accent: #b48cd4;
		--hero-track-accent-soft: #e6d2f6;
	}

	:is(.planner-hero-route-card, .preview-nav).is-text-polish {
		--hero-track-accent: #9b86c9;
		--hero-track-accent-soft: #ddd2f3;
	}

	.surface-directory {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-schema-highlight) 10%, transparent) 0%, transparent 32%),
			linear-gradient(165deg, color-mix(in srgb, var(--planner-panel) 94%, var(--control-bg)) 0%, color-mix(in srgb, var(--planner-panel-strong) 88%, #100d0b 12%) 100%);
	}

	.surface-directory .surface-card {
		display: grid;
		gap: 0.7rem;
		color: var(--ink);
		text-decoration: none;
		padding: 1rem;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.surface-directory .surface-card {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--surface-highlight, var(--accent)) 10%, transparent) 0%, transparent 34%),
			linear-gradient(165deg, color-mix(in srgb, var(--surface-panel, var(--control-bg)) 88%, var(--control-bg)) 0%, color-mix(in srgb, var(--control-bg) 88%, #16110f 12%) 100%);
		border-color: color-mix(in srgb, var(--surface-highlight, var(--surface-border, var(--accent))) 44%, var(--surface-border, var(--planner-border-soft)));
	}

	.surface-directory .surface-card-grid {
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 0.9rem;
	}

	.surface-directory .surface-card.is-featured {
		grid-column: span 2;
	}

	.surface-directory .surface-card.is-generator {
		--surface-border: #7b4bd1;
		--surface-highlight: #9b67ff;
		--surface-highlight-strong: #d4b2ff;
		--surface-panel: #2b1740;
	}

	.surface-directory .surface-card.is-lua {
		--surface-border: #638f4f;
		--surface-highlight: #8dcf63;
		--surface-highlight-strong: #b7ef84;
		--surface-panel: #20301b;
	}

	.surface-directory .surface-card.is-pattern {
		--surface-border: #b48922;
		--surface-highlight: #d7ab2c;
		--surface-highlight-strong: #f5d36a;
		--surface-panel: #352608;
	}

	.surface-directory .surface-card.is-publish {
		--surface-border: var(--surface-publish-border);
		--surface-highlight: var(--surface-publish-highlight);
		--surface-highlight-strong: var(--surface-publish-highlight-strong);
		--surface-panel: var(--surface-publish-panel);
	}

	.surface-directory .surface-card.is-schema {
		--surface-border: #35658c;
		--surface-highlight: #5fa8f0;
		--surface-highlight-strong: #8dc7ff;
		--surface-panel: #11263a;
	}

	.surface-directory .surface-card.is-tool {
		--surface-border: color-mix(in oklch, var(--accent) 58%, var(--planner-border-soft));
		--surface-highlight: color-mix(in oklch, var(--accent) 82%, white 18%);
		--surface-highlight-strong: color-mix(in oklch, white 84%, var(--accent) 16%);
		--surface-panel: #2f1808;
	}

	.surface-directory .surface-card.is-ui {
		--surface-border: var(--surface-ui-border);
		--surface-highlight: var(--surface-ui-highlight);
		--surface-highlight-strong: var(--surface-ui-highlight-strong);
		--surface-panel: var(--surface-ui-panel);
	}

	.surface-directory .surface-card.is-viewer,
	.surface-directory .surface-card.is-support {
		--surface-border: #c55c4a;
		--surface-highlight: #da765f;
		--surface-highlight-strong: #f1afa4;
		--surface-panel: #3a1814;
	}

	.surface-directory .surface-group {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--accent) 12%, transparent) 0%, transparent 30%),
			radial-gradient(circle at 0% 100%, color-mix(in srgb, #8dc7ff 8%, transparent) 0%, transparent 34%),
			linear-gradient(165deg, color-mix(in srgb, var(--planner-panel) 72%, var(--control-bg)) 0%, color-mix(in srgb, var(--planner-panel-strong) 86%, #191310 14%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in srgb, white 8%, transparent),
			0 8px 12px color-mix(in srgb, black 78%, transparent);
		border-color: color-mix(in srgb, var(--planner-highlight) 18%, var(--planner-border-soft));
		padding: 1rem;
	}

	.surface-directory .surface-group-head {
		display: grid;
	}

	.surface-group-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}

	.track-card {
		display: grid;
		gap: 0.8rem;
		color: var(--ink);
		text-align: left;
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, var(--track-accent) 50%, transparent) 0%, transparent 40%),
			linear-gradient(180deg, color-mix(in oklch, var(--planner-panel-soft) 95%, var(--track-accent) 70%) 0%, color-mix(in oklch, var(--planner-panel-muted) 95%, #17110d 5%) 100%);
		box-shadow:
			inset 0 1px 0 color-mix(in oklch, white 8%, transparent),
			0 6px 8px color-mix(in oklch, var(--shadow-soft) 85%, var(--track-accent) 5%);
		border: 1px solid color-mix(in oklch, var(--track-accent) 28%, var(--planner-border-soft));
		border-radius: 1rem;
		padding: 1.1rem;
		--track-accent: #d8b06f;
		--track-accent-soft: #f0d5a6;
		text-shadow: 1px 1px 3px #222;

		&:hover {
			border: 1px solid color-mix(in oklch, var(--track-accent) 90%, var(--planner-border-soft)) !important;
		}
	}

	.track-card.is-active {
		background: linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 84%, var(--track-accent) 16%) 0%, color-mix(in oklch, var(--control-bg) 74%, #16110d 26%) 100%);
		box-shadow: 0 6px 8px color-mix(in oklch, var(--shadow-soft) 68%, var(--track-accent) 32%);
		border-color: color-mix(in oklch, var(--track-accent) 74%, white 26%);
	}

	.track-card.is-active,
	.deliverable-pill.is-active {
		box-shadow: 0 6px 8px color-mix(in oklch, var(--shadow-soft) 60%, #ba8a35 40%);
		border-color: color-mix(in oklch, var(--planner-brass) 20%, white 60%);
	}

	.track-card.is-active.is-critical,
	.deliverable-pill.is-active.is-critical {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, #ff9b8f 26%, transparent) 0%, transparent 34%),
			linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 18%, #9b3d32 82%) 0%, color-mix(in oklch, var(--control-bg) 26%, #5b1e19 74%) 100%);
	}

	.track-card.is-active.is-high,
	.deliverable-pill.is-active.is-high {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, #ffd07a 24%, transparent) 0%, transparent 34%),
			linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 18%, #9b7024 82%) 0%, color-mix(in oklch, var(--control-bg) 26%, #634415 74%) 100%);
	}

	.track-card.is-active.is-medium,
	.deliverable-pill.is-active.is-medium {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, #8fc7ff 24%, transparent) 0%, transparent 34%),
			linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 18%, #356d98 82%) 0%, color-mix(in oklch, var(--control-bg) 26%, #1c4360 74%) 100%);
	}

	.track-card.is-active.is-support,
	.deliverable-pill.is-active.is-support {
		background:
			radial-gradient(circle at 100% 0%, color-mix(in oklch, #f0d3a8 18%, transparent) 0%, transparent 34%),
			linear-gradient(180deg, color-mix(in oklch, var(--control-bg) 16%, #5a4734 84%) 0%, color-mix(in oklch, var(--control-bg) 24%, #34271d 76%) 100%);
	}

	.track-card.is-art {
		--track-accent: #8fb96a;
		--track-accent-soft: #d9edbb;
	}

	.track-card.is-complete {
		opacity: 0.5;
		filter: saturate(0.25);
	}

	.track-card.is-foundation {
		--track-accent: #d5a45f;
		--track-accent-soft: #f2d39f;
	}

	.track-card.is-gameplay {
		--track-accent: #c97d64;
		--track-accent-soft: #f0c5b3;
	}

	.track-card.is-presentation {
		--track-accent: #d59652;
		--track-accent-soft: #f0d1a0;
	}

	.track-card.is-ship {
		--track-accent: #78a9d5;
		--track-accent-soft: #c9e3f8;
	}

	.track-card.is-text {
		--track-accent: #b48cd4;
		--track-accent-soft: #e6d2f6;
	}

	.track-card.is-text-polish {
		--track-accent: #9b86c9;
		--track-accent-soft: #ddd2f3;
	}

	@media (max-width: 1050px) {
		.planner-hero-layout {
			grid-template-columns: 1fr;
		}

		.compass-grid {
			grid-template-columns: 1fr;
		}

		.workbench-grid {
			grid-template-columns: 1fr;
		}

		.focus-column {
			display: grid;
			gap: 1.25rem;
			min-inline-size: 0;
		}

		.surface-group-grid {
			grid-template-columns: 1fr;
		}

		.track-list {
			grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		}
	}

	@media (max-width: 720px) {
		.resource-grid,
		.surface-card-grid,
		.detail-grid,
		.instruction-grid,
		.compass-grid,
		.planner-hero-route {
			grid-template-columns: 1fr;
		}

		.planner-hero-guide {
			padding: 0.95rem;
		}

		.planner-hero-map {
			padding: 0.95rem;
		}

		.planner-hero-route::before {
			display: none;
		}

		.surface-directory .surface-card.is-featured {
			grid-column: auto;
		}

		.compass-panel {
			padding: 1rem;
		}

		.deliverable-path-node {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.7rem;
		}

		.deliverable-path-node::after {
			display: none;
		}

		.deliverable-step-marker {
			padding-block-start: 0;
		}

		.deliverable-step-head,
		.deliverable-node-actions {
			flex-direction: column;
			align-items: start;
		}

		.deliverable-detail-actions,
		.deliverable-detail-nav {
			justify-items: start;
			justify-content: start;
		}
	}
</style>
