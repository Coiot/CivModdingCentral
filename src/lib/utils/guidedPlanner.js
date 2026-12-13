import { plannerDeliverables, plannerTracks, siteResourcesById } from "../data/guidedPlannerData.js";
import { adaptUniqueTask, secondUniques } from "../data/plannerUniques.js";

export const progressKey = "cmc-guided-planner-progress-v4";
const baseTasks = new Map(plannerDeliverables.map((task) => [task.id, task]));
const order = plannerTracks.flatMap((lane) => lane.deliverableIds);
const oldIds = new Map([
	["misc-text", "full-test"],
	["ua-test", "gameplay-test"],
	["uu-test", "gameplay-test"],
	["uc2-test", "gameplay-test"],
]);
const list = (value) => (Array.isArray(value) ? value : []);
const validIds = (ids) => [...new Set(ids.map((id) => oldIds.get(id) ?? id).filter((id) => baseTasks.has(id)))];

export function readProgress(storage) {
	function read(key) {
		try {
			return JSON.parse(storage?.getItem(key) ?? "null");
		} catch {
			return null;
		}
	}
	let saved = read(progressKey);
	if (!saved) {
		const preview = read("cmc-guided-planner-preview-v1");
		let older = read("cmc-guided-planner-progress-v3");
		if (!older) {
			const projects = list(read("cmc-guided-planner-projects-v2"));
			let selected;
			try {
				selected = storage?.getItem("cmc-guided-planner-active-project-v2");
			} catch {
				/* Local storage can be blocked. */
			}
			older = projects.find((project) => project?.id === selected) ??
				projects[0] ?? { completedDeliverableIds: read("cmc-guided-planner-progress-v1") };
		}
		saved = {
			completed: [...list(older.completedDeliverableIds), ...list(preview?.completed)],
			recent: [preview?.lastTask, older.activeDeliverableId],
		};
	}
	const completed = validIds(list(saved.completed));
	const recent = validIds([saved.lastTask, ...list(saved.recent)]);
	return {
		completed,
		skipped: validIds(list(saved.skipped)).filter((id) => baseTasks.get(id).optional && !completed.includes(id)),
		secondType: Object.hasOwn(secondUniques, saved.secondType) ? saved.secondType : "",
		lastTask: recent[0] ?? "",
		recent,
	};
}

export function setStatus(progress, id, status) {
	const task = baseTasks.get(id);
	if (!task || (status === "skipped" && !task.optional)) return progress;
	const completed = progress.completed.filter((item) => item !== id);
	const skipped = progress.skipped.filter((item) => item !== id);
	if (status === "completed") completed.push(id);
	if (status === "skipped") skipped.push(id);
	return { ...progress, completed, skipped };
}

export function resourceFor(task, id) {
	const resource = siteResourcesById[id];
	return { ...resource, href: task.resourceHrefs?.[id] ?? resource.href };
}

export function percent(value) {
	return Number(value.toFixed(1)) + "%";
}

export function plannerModel(progress) {
	const tasks = order.map((id) => adaptUniqueTask(baseTasks.get(id), progress.secondType));
	const byId = new Map(tasks.map((task) => [task.id, task]));
	const completed = new Set(progress.completed);
	const skipped = new Set(progress.skipped);
	const unfinished = (task) => task && !completed.has(task.id) && !skipped.has(task.id);
	const dependencies = (task) => task.dependencies.map((id) => byId.get(id));
	const pending = (task) => dependencies(task).filter(unfinished);
	const ready = (task) => unfinished(task) && !pending(task).length;
	const visits = progress.recent.map((id) => byId.get(id));
	const recent = visits.find(unfinished);
	const weight = (items) => items.reduce((sum, task) => sum + task.weight, 0);
	const total = weight(tasks.filter((task) => !skipped.has(task.id)));
	const share = (task) => (skipped.has(task.id) ? 0 : (task.weight * 100) / total);

	function stats(items) {
		const included = items.filter((task) => !skipped.has(task.id));
		const done = included.filter((task) => completed.has(task.id));
		const effort = weight(included);
		return {
			count: included.length,
			done: done.length,
			excluded: items.length - included.length,
			complete: done.length === included.length,
			share: (effort * 100) / total,
			progress: effort ? (weight(done) * 100) / effort : 100,
		};
	}

	// A task can unlock work in an earlier lane. Return to a waiting task the
	// modder visited, then prefer this lane before revisiting deferred work.
	function nextAfter(current, finishing = false) {
		const eligible = (task) => task !== current && unfinished(task) && pending(task).every((dep) => finishing && dep === current);
		const waiting = visits.find((task) => eligible(task) && task.dependencies.includes(current.id));
		if (waiting) return waiting;
		const sameLane = tasks.filter((task) => task.track === current.track);
		return sameLane.slice(sameLane.indexOf(current) + 1).find(eligible) ?? sameLane.find(eligible) ?? tasks.find(eligible);
	}

	function firstPrerequisite(task) {
		const prerequisite = pending(task)[0];
		return prerequisite ? firstPrerequisite(prerequisite) : task;
	}

	const lanes = plannerTracks.map((track) => {
		const items = track.deliverableIds.map((id) => byId.get(id));
		const first = items.find(unfinished);
		const suggested = visits.find((task) => items.includes(task) && ready(task)) ?? items.find(ready) ?? first;
		return { ...track, items, stats: stats(items), suggested, start: suggested && firstPrerequisite(suggested) };
	});
	return {
		tasks,
		byId,
		lanes,
		completed,
		skipped,
		unfinished,
		dependencies,
		pending,
		share,
		recent,
		next: tasks.find(ready),
		nextAfter,
		stats: stats(tasks),
	};
}

export function plannerHref(destination, task, location = window.location) {
	const url = new URL(location.href);
	for (const key of ["view", "lane", "task"]) url.searchParams.delete(key);
	if (destination === "lanes") url.searchParams.set("view", "lanes");
	else if (destination !== "intro") url.searchParams.set("lane", destination);
	if (task) url.searchParams.set("task", task);
	return url.pathname + url.search;
}

export function readPlannerRoute(url) {
	const [oldLane, oldTask] = url.hash.slice(1).split("/");
	const legacy =
		!["view", "lane", "task"].some((key) => url.searchParams.has(key)) &&
		(["intro", "lanes"].includes(oldLane) || plannerTracks.some((item) => item.id === oldLane));
	const lane = legacy ? oldLane : url.searchParams.get("lane");
	const task = legacy ? oldTask : url.searchParams.get("task");
	const track = plannerTracks.find((item) => item.id === lane);
	const view = track
		? track.deliverableIds.includes(task)
			? "task"
			: "lane"
		: (lane && lane !== "intro") || url.searchParams.get("view") === "lanes"
			? "lanes"
			: "intro";
	return { view, lane: track?.id, task: view === "task" ? task : undefined, legacy };
}
