<script>
	import { onMount, tick } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import { siteResourceGroups, tutorialById } from "../data/guidedPlannerData.js";
	import { secondUniques, uniqueTaskIds } from "../data/plannerUniques.js";
	import { resourceSurfaceClass } from "../utils/siteLinks.js";
	import { percent, plannerHref, plannerModel, progressKey, readPlannerRoute, readProgress, resourceFor, setStatus } from "../utils/guidedPlanner.js";
	import "./reference.css";
	import Icon from "./ReferenceIcon.svelte";
	import SiteResourceDirectory from "./SiteResourceDirectory.svelte";
	import SurfaceLinkCard from "./SurfaceLinkCard.svelte";

	let { onNavigate } = $props();
	const small = new MediaQuery("(max-width: 520px)");
	let root = $state();
	let progress = $state.raw(readProgress(null));
	let hydrated = $state(false);
	let sessionOnly = $state(false);
	let route = $state.raw(readPlannerRoute(new URL(window.location.href)));
	let previousId = $state();
	const model = $derived(plannerModel(progress));
	const lane = $derived(model.lanes.find((item) => item.id === route.lane));
	const task = $derived(model.byId.get(route.task));
	const previous = $derived(model.byId.get(previousId) ?? model.tasks[model.tasks.indexOf(task) - 1]);
	const suggestion = $derived(model.recent ?? model.next);

	onMount(() => {
		try {
			progress = readProgress(window.localStorage);
		} catch {
			sessionOnly = true;
		}
		hydrated = true;
		const path = location.pathname;
		let current;
		function readRoute() {
			if (location.pathname !== path || location.href === current) return;
			const moveFocus = Boolean(current);
			route = readPlannerRoute(new URL(location.href));
			if (route.legacy) history.replaceState(history.state, "", plannerHref(route.lane ?? route.view, route.task));
			current = location.href;
			const from = new URL(history.state?.previousHref || "/", location.origin);
			previousId = from.pathname === path ? readPlannerRoute(from).task : undefined;
			if (route.task) {
				const id = route.task;
				progress = { ...progress, lastTask: id, recent: [id, ...progress.recent.filter((other) => other !== id)] };
			}
			if (moveFocus)
				void tick().then(() => {
					if (!root) return;
					root.querySelector("[data-focus]")?.focus({ preventScroll: true });
					window.scrollTo({ top: 0, behavior: "instant" });
				});
		}
		readRoute();
		window.addEventListener("popstate", readRoute);
		window.addEventListener("hashchange", readRoute);
		return () => {
			window.removeEventListener("popstate", readRoute);
			window.removeEventListener("hashchange", readRoute);
		};
	});
	$effect(() => {
		if (!hydrated) return;
		try {
			localStorage.setItem(progressKey, JSON.stringify(progress));
			sessionOnly = false;
		} catch {
			sessionOnly = true;
		}
	});

	function taskHref(item) {
		return plannerHref(item.track, item.id);
	}
	function toggle(item, status) {
		progress = setStatus(progress, item.id, progress[status].includes(item.id) ? "open" : status);
	}
	function goBack() {
		if (previousId) history.back();
		else if (previous) onNavigate(taskHref(previous), { state: {} });
		else onNavigate(plannerHref(lane.id));
	}
	function advance(finish) {
		const next = model.nextAfter(task, finish);
		if (finish && model.unfinished(task)) progress = setStatus(progress, task.id, "completed");
		onNavigate(next ? taskHref(next) : plannerHref("lanes"));
	}
	function handleKey(event) {
		if (
			!task ||
			event.defaultPrevented ||
			event.altKey ||
			event.metaKey ||
			event.ctrlKey ||
			event.target.closest?.("input, textarea, select, dialog, [contenteditable='true']")
		)
			return;
		if (event.key !== "[" && event.key !== "]") return;
		event.preventDefault();
		if (event.key === "[") goBack();
		else advance(false);
	}
</script>

<svelte:window onkeydown={handleKey} />

{#snippet uniqueChoice()}
	<label class="unique-choice"
		>Second unique
		<select
			aria-label="Second unique type"
			value={progress.secondType}
			onchange={(event) => (progress = { ...progress, secondType: event.currentTarget.value })}
		>
			<option value="">Choose a Type</option>
			{#each Object.entries(secondUniques) as [value, option]}
				<option {value}>{option.label}</option>
			{/each}
		</select>
	</label>
{/snippet}

{#snippet meter(stats, label)}
	<span class="meter" role="progressbar" aria-label={label + " effort completed"} aria-valuenow={Number(stats.progress.toFixed(1))}>
		<span style:width={stats.progress + "%"}></span>
	</span>
{/snippet}

{#snippet projectProgress()}
	<details class="project-progress">
		<summary class="progress-toggle">
			<strong>{small.current ? "Progress" : "Project Progress"}</strong>
			<span class="task-count">{model.stats.done} of {model.stats.count} tasks</span>
			{@render meter(model.stats, "Project")}
			<strong>{percent(model.stats.progress)}{small.current ? "" : " of effort complete"}</strong>
			<Icon name="down" size={16} />
		</summary>
		<div class="breakdown">
			<div class="lane-line headings">
				<span>Lane</span><span>Tasks</span><span>{small.current ? "Share" : "Project share"}</span><span
					>{small.current ? "Done" : "Effort complete"}</span
				>
			</div>
			{#each model.lanes as track (track.id)}
				<details class={["lane-breakdown", track.id]}>
					<summary class="lane-line">
						<span class="lane-label"><Icon name="right" size={15} />{track.label}</span>
						<span>{track.stats.done} / {track.stats.count}</span>
						<span>{percent(track.stats.share)}</span>
						<span class="lane-effort">
							{@render meter(track.stats, track.label)}
							<strong>{percent(track.stats.progress)}</strong>
						</span>
					</summary>
					<div class="task-breakdown">
						{#each track.items as item (item.id)}
							{@const skipped = model.skipped.has(item.id)}
							<a class="lane-line" href={taskHref(item)} aria-current={item === task ? "page" : undefined}>
								<span>{item.label}</span>
								<span>{skipped ? "—" : percent(model.share(item))}</span>
								<span class:finished={model.completed.has(item.id)}
									>{skipped ? "Skipped" : model.completed.has(item.id) ? "Complete" : "Open"}</span
								>
							</a>
						{/each}
					</div>
				</details>
			{/each}
			<p>
				Each task’s share reflects its estimated effort. A leader scene can count for more than many other tasks on its own.
				{#if model.stats.excluded}
					Skipped tasks do not count toward progress.
				{/if}
			</p>
		</div>
	</details>
{/snippet}

{#snippet suggestedLink(item, prerequisite = false)}
	{#if item}
		<a class="action primary" href={taskHref(item)}
			>{item === model.recent ? "Resume" : prerequisite ? "Start With" : "Start"} {item.label}<Icon name="arrow" /></a
		>
	{:else}
		<strong class="success"><Icon name="check" /> All tasks complete</strong>
	{/if}
{/snippet}

{#snippet intro()}
	<div class="intro-actions">
		{@render suggestedLink(suggestion)}
		<a class="action" href={plannerHref("lanes")}>View All Lanes</a>
		{@render uniqueChoice()}
	</div>
	<section class="stacked" aria-labelledby="advice">
		<h2 class="section-title" id="advice">Advice for new modders</h2>
		<p>Start with a small idea you can finish and test. Save the extra mechanics for a later version.</p>
		<div class="advice">
			<article class="foundation">
				<h3>Explain each mechanic in one sentence</h3>
				<p>
					For a first release, aim for one solid ability, two working uniques and simple art. Decide what the player does and what changes as a
					result.
				</p>
			</article>
			<article class="text">
				<h3>Work in small increments</h3>
				<p>Get the civilization into a game first. Add one effect at a time so you can tell which change caused a problem.</p>
			</article>
			<article class="art">
				<h3>Treat every bug as a clue</h3>
				<p>Check the tables you touched, read the logs and test one change at a time. Keep a working version you can compare against.</p>
			</article>
		</div>
	</section>
	<section class="stacked" aria-labelledby="start">
		<h2 class="section-title" id="start">Choose your starting lane</h2>
		<div class="cards">
			{#each model.lanes as track, index (track.id)}
				<a class={["tinted", track.id]} href={plannerHref(track.id)}>
					<div class="split">
						<span class="index">{index + 1}</span>
						<strong>{track.label}</strong>
						<Icon name="right" />
					</div>
				</a>
			{/each}
		</div>
	</section>
{/snippet}

{#snippet overview()}
	<div class="summary">
		<h2 class="section-title" data-focus tabindex="-1">All Lanes</h2>
		<div class="actions">
			{@render uniqueChoice()}
			{@render suggestedLink(suggestion)}
		</div>
	</div>
	<div class="cards">
		{#each model.lanes as track (track.id)}
			<article class={["tinted", "lane-card", track.id]}>
				<a class="open-lane" href={plannerHref(track.id)}>
					<div class="split">
						<h3>{track.label}</h3>
						<Icon name="right" size={21} />
					</div>
					<p>{track.description}</p>
				</a>
				{#if track.suggested}
					<a class="recommend" href={taskHref(track.suggested)}>
						<span>{track.suggested !== track.start ? "Pending" : "Next"}</span>
						<strong>{track.suggested.label}</strong><Icon name="right" />
					</a>
				{:else}
					<span class="recommend success"><Icon name="check" /> Lane complete</span>
				{/if}
			</article>
		{/each}
	</div>
{/snippet}

{#snippet optionalAction(item)}
	{#if item.optional && !model.completed.has(item.id)}
		{@const action = model.skipped.has(item.id) ? "Restore Task" : "Skip Task"}
		<button
			class="action optional"
			aria-label={action + " for " + item.label}
			onclick={() => toggle(item, "skipped")}
		>
			{action}
		</button>
	{/if}
{/snippet}

{#snippet prerequisites(item, detail = false)}
	{@const remaining = model.pending(item)}
	{#if remaining.length}
		<div class="pending">
			<span>Needs</span>
			{#each remaining as dep (dep.id)}
				<a href={taskHref(dep)}>{dep.label} <Icon name="right" size={14} /></a>
			{/each}
		</div>
	{/if}
	{#if detail}
		{@const settled = model.dependencies(item).filter((dep) => !model.unfinished(dep))}
		{#if settled.length}
			<details class="settled">
				<summary>Prerequisites met ({settled.length})</summary>
				{#each settled as dep (dep.id)}
					<a href={taskHref(dep)}>{dep.label}, {model.skipped.has(dep.id) ? "Skipped" : "Complete"}</a>
				{/each}
			</details>
		{/if}
	{/if}
{/snippet}

{#snippet checklist()}
	<div class="summary">
		<div class="stacked lane-intro">
			<div>
				<span class="track-kicker">{lane.kicker}</span>
				<h2 class="section-title" data-focus tabindex="-1">{lane.label}</h2>
			</div>
			<p>{lane.risk}</p>
		</div>
		<div class="start">
			{#if lane.start}{@render suggestedLink(lane.start, lane.start !== lane.suggested)}
			{:else}<a class="action" href={plannerHref("lanes")}><Icon name="check" /> View All Lanes</a>{/if}
			{#if lane.items.some((item) => uniqueTaskIds.includes(item.id))}{@render uniqueChoice()}{/if}
		</div>
	</div>
	<ol class="checklist">
		{#each lane.items as item (item.id)}
			{@const done = model.completed.has(item.id)}
			{@const skipped = model.skipped.has(item.id)}
			<li class:done class:skipped>
				<label class="check">
					<input
						type="checkbox"
						aria-label={item.label + " complete"}
						checked={done}
						disabled={skipped}
						onchange={() => toggle(item, "completed")}
					/>
				</label>
				<div class="task-info">
					<a href={taskHref(item)} class="open-task">
						<div class="row-title">
							<strong>{item.label}</strong>
							{#if skipped}<span>Skipped</span>{:else if item === lane.start}<span>Up next</span>{/if}
						</div>
						<p>{item.summary}</p>
						<span class="arrow"><Icon name="right" size={23} /></span>
					</a>
					{#if !skipped && !done}{@render prerequisites(item)}{/if}
				</div>
				{@render optionalAction(item)}
			</li>
		{/each}
	</ol>
	{#if lane.id === "ship"}
		<article class="stacked release-note">
			<p class="eyebrow">After Release</p>
			<h3 class="section-title">Add it to the wiki</h3>
			<p>
				Once your civilization is on the Workshop, add it to the wiki or mod index so players can find it and other modders can reference your
				release.
			</p>
		</article>
	{/if}
{/snippet}

{#snippet taskDetail()}
	{@const done = model.completed.has(task.id)}
	{@const skipped = model.skipped.has(task.id)}
	{@const next = model.nextAfter(task, !skipped)}
	{@const primary = resourceFor(task, task.primary.resource)}
	{@const resources = task.resourceIds.filter((id) => id !== primary.id).map((id) => resourceFor(task, id))}
	<section class="task-heading stacked">
		<div class="split">
			<div class="stacked task-title">
				<h2 class="section-title" data-focus tabindex="-1">{task.label}</h2>
				<p>{task.summary}</p>
			</div>
			<div class="actions">
				{#if !skipped}
					<button class="action" aria-pressed={done} onclick={() => toggle(task, "completed")}>
						<Icon name="check" />{done ? "Completed" : "Mark Complete"}
					</button>
				{/if}
				{@render optionalAction(task)}
			</div>
		</div>
		{#if uniqueTaskIds.includes(task.id)}{@render uniqueChoice()}{/if}
		{#if !skipped}{@render prerequisites(task, true)}{/if}
	</section>

	<section aria-labelledby="instructions" class="stacked">
		<div class="split">
			<h3 class="section-title" id="instructions">How to do it</h3>
			<a
				class={["ref-link", "tool-link", resourceSurfaceClass(primary.href)]}
				href={primary.href}
				target="_blank"
				rel="noopener noreferrer"><Icon name={primary.icon} />{task.primary.label}</a
			>
		</div>
		<ol class="instructions">
			{#each task.instructions as block, i}
				<li>
					<span aria-hidden="true">{i + 1}.</span>
					<h4>{block.title}</h4>
					<p>{block.copy}</p>
				</li>
			{/each}
		</ol>
		<div class="ready">
			<Icon name="check" size={19} />
			<strong>Ready When</strong>
			<p>{task.readyWhen}</p>
		</div>
	</section>

	{#if resources.length}
		<section class="stacked" aria-labelledby="references">
			<h3 class="section-title" id="references">References</h3>
			<div class="resources">
				{#each resources as resource (resource.id)}
					<SurfaceLinkCard
						title={resource.label}
						description={resource.description}
						href={resource.href}
						target="_blank"
						rel="noopener noreferrer"
						heading="h4"
						disabled={resource.disabled}
					/>
				{/each}
			</div>
		</section>
	{/if}
	{#if task.tutorialIds.length}
		<section class="stacked" aria-labelledby="tutorials">
			<h3 class="section-title" id="tutorials">Tutorials</h3>
			<div class="resources">
				{#each task.tutorialIds as id (id)}
					{@const tutorial = tutorialById[id]}
					<article class="tutorial">
						<div class="split">
							<h4>{tutorial.label}</h4>
							<span>{tutorial.status}</span>
						</div>
						<p>{tutorial.description}</p>
					</article>
				{/each}
			</div>
		</section>
	{/if}
	<footer class="task-footer">
		<button class="action" onclick={goBack}><Icon name="back" />Previous</button>
		<div class="up-next">
			{#if next}
				<span>Up next</span>
				<strong>{next.label}</strong>
			{:else}
				<strong>All Lanes</strong>
			{/if}
		</div>
		<button class="action primary" onclick={() => advance(!skipped)}>
			{done || skipped ? (next ? "Continue" : "View All Lanes") : next ? "Mark Complete and Continue" : "Mark Complete and Finish"}
			<Icon name="arrow" />
		</button>
	</footer>
{/snippet}

<section class={["planner-page", "themed-controls", lane?.id]} bind:this={root}>
	<header class="page-header">
		<div class="split">
			<h1 data-focus={route.view === "intro" ? "" : undefined} tabindex="-1">Guided Planner</h1>
			{#if route.view === "lanes"}<a class="action" href={plannerHref("intro")}><Icon name="back" /> Introduction</a>{/if}
		</div>
		{#key route}{@render projectProgress()}{/key}
		{#if route.view === "intro"}
			<p>For your first civilization, start with Design Blueprint. You can work on art, code or writing in any order. Check off tasks as you go.</p>
		{:else if lane}
			<nav class="crumbs" aria-label="Planner navigation">
				<a href={plannerHref("lanes")}>All Lanes</a>
				<Icon name="right" />
				<select aria-label="Choose lane" value={lane.id} onchange={(event) => onNavigate(plannerHref(event.currentTarget.value))}>
					{#each model.lanes as track (track.id)}
						<option value={track.id}>{track.label}</option>
					{/each}
				</select>
				<Icon name="right" />
				<select aria-label="Choose task" value={task?.id ?? ""} onchange={(event) => onNavigate(plannerHref(lane.id, event.currentTarget.value))}>
					<option value="">All Tasks</option>
					{#each lane.items as item (item.id)}
						<option value={item.id}>{item.label}</option>
					{/each}
				</select>
			</nav>
		{/if}
	</header>
	{#if sessionOnly}<p class="warning" role="status">Browser storage is unavailable. Progress will only last for this visit.</p>{/if}
	{#if route.view === "intro"}
		{@render intro()}
	{:else if route.view === "lanes"}
		{@render overview()}
	{:else if route.view === "lane"}
		{@render checklist()}
	{:else}
		{#key task.id}{@render taskDetail()}{/key}
	{/if}
	<details class="preview-disclosure">
		<summary class="planner-directory-summary">Site Resource Directory <Icon name="down" /></summary>
		<SiteResourceDirectory groups={siteResourceGroups} />
	</details>
</section>

<style>
	.planner-page {
		--tone: #d9b786;
		--panel: var(--surface-planner-panel);
		--line: var(--surface-planner-border);
		--soft: color-mix(in srgb, var(--tone) 65%, white);
		--control-accent: var(--soft);
		--faint: color-mix(in srgb, var(--tone) 9%, var(--panel));
		--edge: color-mix(in srgb, var(--tone) 42%, var(--line));
		inline-size: min(100%, 72rem);
		margin-inline: auto;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.35rem;
		overflow-wrap: anywhere;
	}
	.foundation {
		--tone: #d5a45f;
	}
	.text {
		--tone: #b48cd4;
	}
	.gameplay {
		--tone: #d78065;
	}
	.art {
		--tone: #8fbd70;
	}
	.presentation {
		--tone: #e79566;
	}
	.ship {
		--tone: #78a9d5;
	}
	:is(h2, h3, h4, p, ol) {
		margin: 0;
	}
	h2 {
		font-size: clamp(1.25rem, 2.1vw, 1.65rem);
		line-height: 1.25;
	}
	h3 {
		font-size: 1.16rem;
		line-height: 1.24;
	}
	h4 {
		font-size: 1.02rem;
		line-height: 1.3;
	}
	p {
		color: var(--muted-ink);
		line-height: 1.5;
	}
	a {
		color: inherit;
		text-decoration: none;
	}
	ol {
		list-style: none;
		padding: 0;
	}
	.planner-page :global(svg) {
		flex: none;
	}
	.planner-page [data-focus]:focus {
		outline: none;
	}
	.stacked {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		min-inline-size: 0;
	}
	.split,
	.intro-actions,
	.actions,
	.summary,
	.task-footer,
	.unique-choice,
	.crumbs,
	.pending,
	.row-title {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.65rem;
	}
	.split > :where(:last-child:not(:first-child)),
	.split > :global(svg:last-child),
	.intro-actions .unique-choice {
		margin-inline-start: auto;
	}
	.action,
	select {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		max-inline-size: 100%;
		min-inline-size: 0;
		min-block-size: 2.45rem;
		padding: 0.52rem 0.8rem;
		border: 1px solid var(--line);
		border-radius: 0.62rem;
		background-color: var(--control-bg);
		color: var(--ink);
		font: 700 0.92rem/1.3 var(--font-body);
		cursor: pointer;
		text-align: center;
	}
	select {
		padding-inline-end: 1.95rem;
		text-align: start;
		text-overflow: ellipsis;
	}
	.action:hover,
	select:hover {
		border-color: var(--tone);
		background-color: var(--faint);
	}
	.planner-page .split .tool-link {
		margin-inline-start: auto;
	}
	.tool-link {
		--tone: var(--accent-soft);
		--ref: var(--tone);
		--control-accent: var(--tone);
	}
	.tool-link.is-generator {
		--tone: var(--surface-generator-accent);
	}
	.tool-link.is-pattern {
		--tone: var(--surface-pattern-accent);
	}
	.tool-link.is-schema {
		--tone: var(--surface-schema-accent);
	}
	.tool-link.is-pedia {
		--tone: var(--surface-pedia-highlight);
	}
	.tool-link.is-publish {
		--tone: var(--surface-publish-highlight);
	}
	.tool-link.is-support {
		--tone: var(--surface-support-highlight);
	}
	.tool-link.is-ui {
		--tone: var(--surface-ui-highlight);
	}
	.primary {
		color: var(--soft);
	}
	.unique-choice {
		color: var(--muted-ink);
		font-size: 0.88rem;
		gap: 0.5rem;
		flex-shrink: 0;
		max-inline-size: 100%;
	}
	.unique-choice select {
		font-size: 0.88rem;
	}
	.action[aria-pressed="true"],
	.success {
		color: #bde8b9;
	}
	.action[aria-pressed="true"] {
		border-color: #739977;
	}
	.success,
	.planner-directory-summary {
		display: inline-flex;
		align-items: center;
		gap: 0.42rem;
	}
	.crumbs {
		padding: 0.55rem 0.7rem;
		background: linear-gradient(105deg, var(--faint), var(--panel));
		border: 1px solid var(--edge);
		border-radius: 0.8rem;
		color: var(--soft);
		gap: 0.4rem;
	}
	.crumbs a {
		font-weight: 750;
		padding: 0.45rem;
	}
	.crumbs a:hover,
	.pending a:hover,
	.settled a:hover,
	.recommend:hover strong {
		text-decoration: underline;
		text-underline-offset: 0.17em;
	}
	.cards,
	.resources,
	.advice {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
	}
	.tinted {
		--soft: color-mix(in srgb, var(--tone) 58%, white);
		--control-accent: var(--soft);
		display: grid;
		gap: 0.75rem;
		border: 1px solid color-mix(in srgb, var(--tone) 60%, var(--line));
		border-radius: 0.95rem;
		background:
			radial-gradient(ellipse at 100% 0%, color-mix(in oklch, var(--tone) 50%, transparent), transparent 50%),
			linear-gradient(165deg, color-mix(in oklch, var(--panel) 66%, var(--tone)), var(--panel) 80%);
		box-shadow:
			inset 0 1px 0 #ffffff15,
			0 5px 9px #0006;
		padding: 1.05rem;
	}
	.tinted p,
	.advice p,
	.task-info p,
	.instructions p,
	.tutorial p {
		font-size: 0.93rem;
	}
	.tinted p {
		color: #eeeae7;
	}
	.tinted .split {
		flex-wrap: nowrap;
	}
	.advice {
		gap: 1.25rem 2rem;
		margin-block-start: 0.5rem;
	}
	.advice h3 {
		color: color-mix(in srgb, var(--tone) 58%, white);
		font-size: 1.04rem;
		margin-block-end: 0.4rem;
	}
	.release-note {
		gap: 0.4rem;
	}
	.index {
		color: var(--soft);
		background: #141313a1;
		display: inline-grid;
		place-items: center;
		inline-size: 1.9rem;
		block-size: 1.9rem;
		border: 1px solid color-mix(in srgb, var(--tone) 56%, transparent);
		border-radius: 50%;
		flex: none;
		font-size: 0.89rem;
		font-weight: 800;
	}
	a.tinted:hover,
	.lane-card:has(a:hover) {
		border-color: var(--soft);
	}
	.lane-card {
		padding: 0;
		gap: 0;
		grid-template-rows: 1fr auto;
	}
	.open-lane,
	.lane-intro {
		display: grid;
		gap: 0.52rem;
	}
	.open-lane {
		grid-template-rows: auto 1fr;
		padding: 1.05rem;
		border-radius: 0.95rem 0.95rem 0 0;
	}
	.open-lane:hover h3,
	.open-task:hover strong {
		color: var(--soft);
	}
	.recommend strong {
		color: var(--soft);
	}
	.project-progress {
		font-size: 0.88rem;
		color: var(--muted-ink);
		font-variant-numeric: tabular-nums;
	}
	.project-progress summary::before {
		content: none;
	}
	.progress-toggle,
	.lane-line {
		display: grid;
		align-items: center;
		width: 100%;
		gap: 1rem;
		min-block-size: 2.25rem;
		border-radius: 0.45rem;
	}
	.progress-toggle {
		grid-template-columns: auto auto minmax(1rem, 1fr) auto auto;
		color: var(--soft);
	}
	.progress-toggle strong:first-child {
		color: var(--ink);
	}
	.task-count {
		color: var(--muted-ink);
	}
	.project-progress[open] > summary > :global(svg) {
		transform: rotate(180deg);
	}
	.progress-toggle:hover strong,
	.progress-toggle:hover :global(svg) {
		color: var(--control-accent);
	}
	.meter {
		display: block;
		block-size: 0.33rem;
		border-radius: 1rem;
		background: color-mix(in srgb, var(--tone) 12%, #222);
		overflow: hidden;
	}
	.meter span {
		display: block;
		block-size: 100%;
		background: var(--tone);
		border-radius: inherit;
	}
	.breakdown {
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		background: var(--panel);
		padding: 0.5rem;
		margin-block: 0.35rem 0.15rem;
	}
	.lane-line {
		grid-template-columns: minmax(0, 1fr) 12% 17% 35%;
		padding: 0.42rem 0.7rem;
		text-align: end;
	}
	.lane-line > :first-child {
		text-align: start;
	}
	.headings {
		font-size: 0.81rem;
		font-weight: 650;
		min-block-size: 1.9rem;
	}
	.lane-breakdown {
		border-block-start: 1px solid #ffffff14;
	}
	.lane-line:hover:not(.headings),
	.lane-line[aria-current] {
		background: color-mix(in srgb, var(--tone) 10%, transparent);
	}
	.lane-label,
	.lane-effort {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}
	.lane-label {
		font-weight: 700;
		color: var(--ink);
	}
	.lane-label :global(svg),
	.lane-effort strong {
		color: color-mix(in srgb, var(--tone) 70%, white);
	}
	.lane-breakdown[open] .lane-label :global(svg) {
		transform: rotate(90deg);
	}
	.lane-effort .meter {
		flex: 1;
	}
	.lane-effort strong {
		min-width: 3.6rem;
	}
	.task-breakdown {
		font-size: 0.84rem;
		background: #0002;
		border-radius: 0.4rem;
		margin-block-end: 0.36rem;
	}
	.task-breakdown a > :first-child {
		grid-column: span 2;
		padding-inline-start: 1.5rem;
	}
	.task-breakdown a:hover > :first-child {
		text-decoration: underline;
	}
	.finished {
		color: #bde8b9;
	}
	.breakdown p {
		padding: 0.6rem 0.7rem 0.22rem;
		font-size: 0.82rem;
		border-block-start: 1px solid #ffffff14;
	}
	@media (max-width: 720px) {
		.progress-toggle,
		.lane-line {
			gap: 0.6rem;
			min-block-size: 2.55rem;
		}
		.lane-line {
			grid-template-columns: minmax(0, 1fr) 3.4rem 5.7rem 6.75rem;
			padding-inline: 0.4rem;
		}
		.lane-effort .meter {
			display: none;
		}
		.lane-effort {
			justify-content: flex-end;
		}
	}
	@media (max-width: 520px) {
		.project-progress {
			font-size: 0.82rem;
		}
		.progress-toggle {
			gap: 0.5rem;
		}
		.lane-line {
			grid-template-columns: minmax(0, 1fr) 2.45rem 2.9rem 3.85rem;
			gap: 0.35rem;
			padding-inline: 0.2rem;
		}
		.lane-label {
			gap: 0.2rem;
		}
		.breakdown {
			padding: 0.3rem;
		}
		.task-breakdown a {
			font-size: 0.78rem;
		}
		.task-breakdown a > :first-child {
			padding-inline-start: 1.1rem;
		}
		.breakdown p {
			padding: 0.6rem 0.3rem 0.35rem;
		}
	}
	.recommend {
		display: flex;
		gap: 0.55rem;
		align-items: center;
		border-block-start: 1px solid #ffffff22;
		border-radius: 0 0 0.95rem 0.95rem;
		padding: 0.76rem 1.05rem;
		font-size: 0.92rem;
	}
	.recommend span {
		font-size: 0.83rem;
		color: var(--muted-ink);
		flex: none;
	}
	.recommend :global(svg:last-child) {
		margin-inline-start: auto;
		color: var(--soft);
	}
	.summary {
		justify-content: space-between;
		gap: 1rem;
	}
	.lane-intro {
		flex: 1 1 26rem;
	}
	.start {
		display: grid;
		justify-items: end;
		gap: 0.75rem;
	}

	.track-kicker,
	.up-next span,
	.tutorial span {
		font-size: 0.87rem;
		color: var(--muted-ink);
	}
	.track-kicker {
		color: var(--soft);
		font-weight: 700;
		display: block;
		margin-block-end: 0.25rem;
	}

	.checklist,
	.tutorial {
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 0.9rem;
	}
	.checklist a,
	.checklist a:hover {
		margin: 0;
		padding: 0;
		background: none;
		border: 0;
		transform: none;
		text-shadow: none;
	}
	.checklist .open-task {
		font-weight: 400;
	}
	.checklist li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		padding: 0.86rem 2.8rem 0.86rem 0.52rem;
		position: relative;
	}
	.checklist li + li {
		border-block-start: 1px solid var(--line);
	}
	.checklist li:has(.open-task:hover) {
		background: var(--faint);
	}
	.checklist li:first-child {
		border-start-start-radius: 0.9rem;
		border-start-end-radius: 0.9rem;
	}
	.checklist li:last-child {
		border-end-start-radius: 0.9rem;
		border-end-end-radius: 0.9rem;
	}
	.check {
		display: grid;
		place-items: center;
		align-self: start;
		inline-size: 2.8rem;
		min-block-size: 2.8rem;
		margin-block-start: -0.54rem;
		cursor: pointer;
	}
	.check input {
		color-scheme: dark;
		inline-size: 1.25rem;
		block-size: 1.25rem;
		cursor: pointer;
		accent-color: var(--soft);
	}
	.check:has(:disabled),
	.check input:disabled {
		cursor: default;
	}
	.task-info {
		padding-inline: 0.2rem 0.65rem;
	}
	.open-task {
		display: grid;
		gap: 0.18rem;
	}
	.open-task:after {
		content: "";
		position: absolute;
		inset: 0 0 0 3.32rem;
	}
	.row-title {
		gap: 0.45rem 0.75rem;
	}
	.row-title strong {
		font-size: 1.06rem;
	}
	.row-title span {
		color: var(--soft);
		font-size: 0.83rem;
		font-weight: 650;
	}
	.arrow {
		position: absolute;
		inset-inline-end: 1rem;
		inset-block-start: 50%;
		translate: 0 -50%;
		color: var(--soft);
	}
	.checklist .optional,
	.pending {
		position: relative;
	}
	.optional {
		font-size: 0.83rem;
		min-block-size: 2.2rem;
		padding: 0.42rem 0.65rem;
	}
	.done p,
	.skipped p,
	.done .row-title strong,
	.skipped .row-title strong {
		color: var(--muted-ink);
	}
	.pending,
	.warning {
		color: #f2cc91;
	}
	.pending {
		gap: 0.25rem 0.58rem;
		font-size: 0.88rem;
		inline-size: fit-content;
		max-inline-size: 100%;
	}
	.pending a,
	.settled a {
		display: inline-flex;
		gap: 0.08rem;
		align-items: center;
		min-block-size: 1.75rem;
		font-weight: 700;
	}
	.task-heading {
		gap: 0.5rem;
		padding-block-end: 1rem;
		border-block-end: 1px solid color-mix(in srgb, var(--edge) 55%, transparent);
	}
	.task-heading .split {
		align-items: start;
	}
	.task-title {
		gap: 0.45rem;
		flex: 1 1 25rem;
	}
	.task-heading .pending > span {
		color: var(--muted-ink);
	}
	.settled {
		color: var(--muted-ink);
		font-size: 0.88rem;
	}
	.settled a {
		margin-inline-end: 1rem;
		color: var(--soft);
	}
	summary {
		cursor: pointer;
		width: fit-content;
	}
	.task-title p,
	.instructions p,
	.ready p,
	.advice p {
		text-wrap: pretty;
	}
	.instructions li,
	.ready {
		display: grid;
		grid-template-columns: 1.25rem minmax(12rem, 26%) minmax(0, 1fr);
		gap: 0.25rem 0.85rem;
		align-items: baseline;
	}
	.instructions li {
		padding-block: 0.8rem;
	}
	.instructions li:first-child {
		padding-block-start: 0.25rem;
	}
	.instructions li + li {
		border-block-start: 1px solid #ffffff14;
	}
	.instructions li > span {
		font-weight: 800;
		color: var(--soft);
		font-variant-numeric: tabular-nums;
	}
	.ready {
		padding-block-start: 1rem;
		border-block-start: 1px solid #aadb9f4a;
		color: #bde8b9;
	}
	.ready :global(svg) {
		align-self: start;
		margin-block-start: 0.12rem;
	}
	.ready p {
		color: var(--ink);
	}
	.tutorial p {
		margin-block-start: 0.36rem;
	}
	.resources {
		container: related / inline-size;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
	}
	.tutorial {
		padding: 0.94rem;
	}
	.tutorial span {
		font-size: 0.8rem;
	}
	.task-footer,
	.preview-disclosure {
		padding-block-start: 1rem;
		border-block-start: 1px solid var(--line);
	}
	.up-next {
		display: grid;
		gap: 0.12rem;
		margin-inline-start: auto;
		text-align: end;
		margin-inline-end: 0.4rem;
	}
	.planner-directory-summary {
		color: var(--muted-ink);
		padding-block: 0.55rem;
		font-weight: 600;
	}
	.planner-directory-summary:hover {
		color: var(--soft);
	}
	.preview-disclosure[open] summary :global(svg) {
		transform: rotate(180deg);
	}
	@media (max-width: 990px) {
		.cards {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.advice {
			grid-template-columns: 1fr;
		}
		.intro-actions .unique-choice,
		.task-heading .actions {
			margin-inline-start: 0;
		}
	}
	@media (max-width: 720px) {
		.planner-page {
			gap: 1rem;
		}
		.cards {
			grid-template-columns: 1fr;
		}
		.cards,
		.resources {
			gap: 0.72rem;
		}
		.summary {
			gap: 0.75rem;
		}
		.intro-actions,
		.summary {
			align-items: start;
			flex-direction: column;
		}
		.lane-intro {
			flex: auto;
			inline-size: 100%;
		}
		.start {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			max-width: 100%;
		}
		.track-kicker {
			display: none;
		}
		.crumbs {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			padding: 0.5rem;
		}
		.crumbs :global(svg) {
			display: none;
		}
		.crumbs a {
			padding: 0.4rem;
		}
		.crumbs select {
			width: 100%;
			field-sizing: fixed;
		}
		.crumbs select:last-of-type {
			grid-column: 1 / -1;
		}
		.crumbs :is(select, a) {
			font-size: 0.87rem;
		}
		.task-heading .actions .action {
			flex: auto;
		}
		.task-heading .actions {
			width: 100%;
		}
		.instructions li,
		.ready {
			grid-template-columns: 1.25rem minmax(0, 1fr);
			column-gap: 0.55rem;
		}
		.instructions p,
		.ready p {
			grid-column: 2;
		}
		.checklist li {
			padding: 0.8rem 2rem 0.8rem 0.12rem;
			grid-template-columns: auto minmax(0, 1fr);
		}
		.checklist .optional {
			grid-column: 2;
			justify-self: start;
			margin-block-start: 0.42rem;
		}
		.task-info {
			padding: 0;
		}
		.open-task:after {
			inset-inline-start: 2.92rem;
		}
		.arrow {
			inset-inline-end: 0.4rem;
		}
		.row-title {
			gap: 0.2rem 0.65rem;
		}
		.task-footer {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
		}
		.task-footer .primary {
			grid-column: 1/-1;
		}
		.split:has(#instructions) .tool-link {
			margin-inline-start: 0;
		}
		.up-next {
			margin-inline-end: 0;
		}
		.up-next strong {
			font-size: 0.9rem;
		}
	}
</style>
