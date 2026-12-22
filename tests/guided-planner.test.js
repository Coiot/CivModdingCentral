import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { plannerDeliverables, plannerTracks } from "../src/lib/data/guidedPlannerData.js";
import { secondUniques } from "../src/lib/data/plannerUniques.js";
import {
	plannerHref,
	plannerModel,
	progressKey,
	readPlannerRoute,
	readProgress,
	resourceFor,
	setStatus,
	percent,
} from "../src/lib/utils/guidedPlanner.js";

const storage = (data) => ({ getItem: (key) => data[key] ?? null });
const saved = (values) => readProgress(storage({ [progressKey]: JSON.stringify(values) }));

test("planner combines older checklists, keeps recent unfinished work and validates saved choices", () => {
	const load = (data) => readProgress(storage(data));
	assert.deepEqual(load({ "cmc-guided-planner-progress-v1": JSON.stringify(["design", "ua-test", "uc2-test", "obsolete"]) }).completed, [
		"design",
		"gameplay-test",
	]);
	const migrated = load({
		"cmc-guided-planner-projects-v2": JSON.stringify([
			{ id: "a" },
			{ id: "b", completedDeliverableIds: ["misc-text"], activeDeliverableId: "city-list" },
		]),
		"cmc-guided-planner-active-project-v2": "b",
		"cmc-guided-planner-preview-v1": JSON.stringify({ completed: ["design"], lastTask: "design" }),
	});
	assert.deepEqual(migrated.completed, ["full-test", "design"]);
	assert.equal(plannerModel(migrated).recent.id, "city-list");
	assert.equal(load({ "cmc-guided-planner-progress-v3": JSON.stringify({ activeDeliverableId: "uu-test" }) }).lastTask, "gameplay-test");
	const progress = saved({
		completed: ["ua", "ua", "no-such-task", "tsl"],
		skipped: ["ua", "music", "models", "unit-flags", "mod-support-code", "tsl", "design", "mod-support-text"],
		lastTask: "ua",
		recent: ["mod-support-text", "uu"],
		secondType: "unknown",
	});
	assert.deepEqual(progress.completed, ["ua", "tsl"]);
	assert.deepEqual(progress.skipped, ["mod-support-text"]);
	assert.equal(progress.secondType, "");
	assert.equal(plannerModel(progress).recent.id, "uu");
	assert.deepEqual(
		readProgress({
			getItem() {
				throw Error("unavailable");
			},
		}),
		saved({}),
	);
});

test("effort uses task weights at project and lane level, independently of task counts", () => {
	const progress = saved({ completed: ["leaderscene"] });
	const model = plannerModel(progress);
	const art = model.lanes.find((item) => item.id === "presentation");
	assert.equal(model.stats.count, 30);
	assert.equal(art.stats.done, 1);
	assert.equal(art.stats.count, 3);
	assert.equal(percent(art.stats.share), "25.3%");
	assert.equal(percent(art.stats.progress), "56.1%");
	assert.equal(percent(model.stats.progress), "14.2%");
	assert.equal(art.suggested.id, "map");
	assert.equal(art.start.id, "core-code");
	for (const task of model.tasks) {
		if (["mod-support-text", "tsl"].includes(task.id)) continue;
		assert.equal(setStatus(progress, task.id, "skipped"), progress, task.id);
	}
	const skipped = setStatus(progress, "tsl", "skipped");
	const updated = plannerModel(skipped);
	assert.equal(updated.stats.done, 1);
	assert.equal(updated.stats.count, 29);
	assert.equal(updated.share(updated.byId.get("tsl")), 0);
	assert.equal(percent(updated.stats.progress), "14.4%");
	assert.deepEqual(setStatus(skipped, "tsl", "open"), progress);
	assert.deepEqual(setStatus(skipped, "tsl", "completed").skipped, []);
});

test("each design can finish the entire checklist without suggesting unavailable work or releasing too early", () => {
	for (const secondType of ["", ...Object.keys(secondUniques)]) {
		let progress = saved({ secondType });
		let model = plannerModel(progress);
		let task = model.next;
		const visited = [];
		while (task) {
			assert.ok(!visited.includes(task.id), task.id);
			assert.deepEqual(model.pending(task), [], task.id);
			assert.ok(task.readyWhen && task.primary.label);
			assert.ok(task.resourceIds.includes(task.primary.resource));
			assert.equal(task.instructions.length, 4);
			visited.push(task.id);
			const next = model.nextAfter(task, true);
			progress = setStatus(progress, task.id, "completed");
			model = plannerModel(progress);
			task = model.byId.get(next?.id);
		}
		assert.deepEqual(visited.slice(-2), ["full-test", "publish-text"]);
		assert.equal(model.stats.progress, 100);
		assert.equal(model.stats.done, plannerDeliverables.length);
		assert.ok(model.lanes.every((track) => track.stats.complete && !track.suggested));
	}
});

test("next task skips completed and excluded work, including across lanes and prerequisite detours", () => {
	const model = plannerModel(saved({ completed: ["design", "core-code", "city-list"], skipped: ["mod-support-code"] }));
	assert.equal(model.nextAfter(model.byId.get("art-defines"), true).id, "mod-support-code");
	const ship = plannerModel(saved({ completed: ["core-code", "mod-support-code", "gameplay-test"], skipped: ["mod-support-text", "tsl"] }));
	assert.equal(ship.nextAfter(ship.byId.get("music"), true).id, "full-test");
	const earlier = plannerModel(saved({ lastTask: "core-code", recent: ["art-defines", "civ-icon"] }));
	assert.equal(earlier.nextAfter(earlier.byId.get("core-code"), true).id, "art-defines");
	assert.equal(earlier.nextAfter(earlier.byId.get("core-code"), false).id, "design");
	const later = plannerModel(saved({ completed: ["core-code"], recent: ["art-defines", "civ-icon"] }));
	assert.equal(later.nextAfter(later.byId.get("art-defines"), true).id, "civ-icon");
	assert.equal(
		plannerModel(saved({ completed: ["core-code", "art-defines"], recent: ["unit-icon"] })).lanes.find((track) => track.id === "art").suggested.id,
		"unit-icon",
	);
});

test("second unique changes the relevant component, text and artwork without changing navigation or resetting progress", () => {
	for (const [type, spec] of Object.entries(secondUniques)) {
		const model = plannerModel(saved({ secondType: type, completed: ["uc2-icon"] }));
		const task = model.byId.get("uc2");
		assert.equal(task.label, spec.label);
		assert.equal(resourceFor(task, task.primary.resource).href, "/schema-browser?table=" + spec.table + "&tab=rows");
		assert.equal(model.byId.get("uc2-pedia").label, spec.label + " Entry");
		assert.equal(model.byId.get("uc2-icon").label, spec.label + " Icon");
		assert.ok(model.completed.has("uc2-icon"));
		assert.ok(model.byId.get("models").instructions.some((block) => block.copy === spec.model));
		assert.equal(task.dependencies.includes("art-defines"), type === "unit");
		assert.deepEqual(
			model.tasks.map((t) => t.id),
			plannerTracks.flatMap((t) => t.deliverableIds),
		);
	}
	assert.equal(plannerModel(saved({})).byId.get("uc2").label, "Second Unique");
});

test("bookmarks keep task IDs, normalize old hashes and preserve unrelated parameters", () => {
	const url = new URL("https://test.invalid/guided-planner?source=search#gameplay/uc2");
	const route = readPlannerRoute(url);
	assert.equal(route.legacy, true);
	assert.equal(plannerHref(route.lane, route.task, url), "/guided-planner?source=search&lane=gameplay&task=uc2");
	assert.equal(readPlannerRoute(new URL("/guided-planner?lane=text&task=uc2", url)).view, "lane");
	assert.equal(readPlannerRoute(new URL("/guided-planner?view=lanes", url)).view, "lanes");
	assert.equal(readPlannerRoute(new URL("/guided-planner", url)).view, "intro");
});

const baseURL = process.env.REFERENCE_BASE_URL;
test("planner navigation, optional tasks, deep links, saved settings and narrow layouts", { skip: !baseURL }, async (t) => {
	const { chromium } = createRequire(import.meta.url)(process.env.REFERENCE_PLAYWRIGHT_PATH || "playwright");
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const page = await browser.newPage({ baseURL });
	page.setDefaultTimeout(6500);
	await page.route("**/*", (r) => (new URL(r.request().url()).origin === new URL(baseURL).origin ? r.continue() : r.abort()));
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const button = (name) => page.getByRole("button", { name, exact: true });
	const heading = (name) => page.getByRole("heading", { name, level: 2, exact: true }).waitFor();
	const choice = page.getByLabel("Second unique type");
	const lane = page.getByLabel("Choose lane", { exact: true });
	const task = page.getByLabel("Choose task", { exact: true });
	await page.goto("/guided-planner#foundation/design");
	await heading("Design");
	const tracker = page.locator(".project-progress");
	const summary = tracker.locator(".progress-toggle");
	const project = summary.locator('[role="progressbar"]');
	assert.equal(await page.locator(".page-header .project-progress + .crumbs").count(), 1);
	assert.equal(await tracker.evaluate((el) => el.open), false);
	assert.doesNotMatch(await page.locator(".task-heading").innerText(), /%|Step \d/);
	await choice.selectOption("unit");
	await button("Mark Complete and Continue").click();
	await heading("Core Code");
	assert.equal(new URL(page.url()).search, "?lane=foundation&task=core-code");
	assert.equal(await button("Copy Link").count(), 0);
	await button("Previous").click();
	await heading("Design");
	await button("Completed").waitFor();
	await page.goForward();
	await heading("Core Code");
	await task.selectOption("");
	await heading("Design Blueprint");
	assert.equal(new URL(page.url()).search, "?lane=foundation");
	assert.equal(await button("Copy Link").count(), 0);
	await page.getByRole("checkbox", { name: "Core Code complete" }).check();
	assert.equal(await page.locator(".checklist .optional").count(), 0);
	await lane.selectOption("ship");
	await heading("Ship + Support");
	assert.equal(await page.locator(".checklist .optional").count(), 2);
	await button("Skip Task for Mod Support Text").click();
	await task.selectOption("tsl");
	await heading("True Start Locations");
	await button("Skip Task for True Start Locations").click();
	await task.selectOption("");
	await heading("Ship + Support");
	assert.doesNotMatch(await page.locator(".checklist").innerText(), /%/);
	assert.match(await summary.innerText(), /2 of 28 tasks/);
	assert.equal(await project.getAttribute("aria-valuenow"), "14.5");
	await summary.press("Enter");
	assert.equal(await tracker.locator(".lane-breakdown > summary:visible").count(), 6);
	const foundation = tracker.locator(".lane-breakdown.foundation");
	await foundation.locator("summary").click();
	assert.match(await foundation.innerText(), /2 \/ 4/);
	assert.match(await foundation.innerText(), /76.7%/);
	const ship = tracker.locator(".lane-breakdown.ship");
	await ship.locator("summary").click();
	assert.equal(await ship.getByText("Skipped", { exact: true }).count(), 2);
	await summary.press("Space");
	assert.equal(await tracker.evaluate((el) => el.open), false);
	await page.reload();
	await button("Restore Task for Mod Support Text").waitFor();
	const tsl = page.getByRole("checkbox", { name: "True Start Locations complete" });
	assert.ok(await tsl.isDisabled());
	await button("Restore Task for True Start Locations").click();
	assert.ok(await tsl.isEnabled());
	assert.match(await summary.innerText(), /2 of 29 tasks/);
	await lane.selectOption("gameplay");
	await task.selectOption("uc2");
	await heading("Second Unique Unit");
	await page.locator(".pending a").click();
	await heading("Art Defines");
	await button("Mark Complete and Continue").click();
	await heading("Second Unique Unit");
	assert.equal(await page.locator(".pending").count(), 0);
	for (const [type, spec] of Object.entries(secondUniques)) {
		await choice.selectOption(type);
		await heading(spec.label);
		assert.equal(await page.locator("a.tool-link").getAttribute("href"), "/schema-browser?table=" + spec.table + "&tab=rows");
	}
	await page.reload();
	await heading("Unique Improvement");
	await page.getByRole("link", { name: "All Lanes", exact: true }).click();
	await heading("All Lanes");
	assert.equal(await page.locator(".cards [role=progressbar]").count(), 0);
	await page.getByRole("link", { name: "Resume Unique Improvement", exact: true }).click();
	await heading("Unique Improvement");
	await page.keyboard.press("]");
	await heading("Unique Ability");
	await page.keyboard.press("[");
	await heading("Unique Improvement");
	for (const width of [320, 768, 1280]) {
		await page.setViewportSize({ width, height: 820 });
		await lane.selectOption("text");
		await heading("Civ + Uniques Text");
		await task.selectOption("uc2-pedia");
		await heading("Unique Improvement Entry");
		await page.evaluate(() => document.fonts.ready);
		await summary.click();
		await tracker.locator(".lane-breakdown.text > summary").click();
		assert.equal(await tracker.locator(".task-breakdown a[aria-current=page]:visible").count(), 1);
		assert.ok(await tracker.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "expanded progress at " + width);
		assert.ok(await page.locator(".planner-page").evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "page at " + width);
		await task.selectOption("");
		await heading("Civ + Uniques Text");
		assert.equal(await tracker.evaluate((el) => el.open), false);
		assert.ok(await page.locator(".checklist").evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "list at " + width);
	}
	await lane.selectOption("ship");
	await task.selectOption("music");
	await heading("Music");
	assert.equal(await page.locator(".task-heading .optional").count(), 0);
	const linkStyle = (locator) => locator.evaluate(el => {
		const style = getComputedStyle(el);
		return [style.color, style.backgroundColor, style.border, style.padding, style.font, style.gap, style.textDecorationLine];
	});
	const tool = page.locator(".tool-link");
	const musicStyle = await linkStyle(tool);
	await tool.hover();
	const hoverStyle = await linkStyle(tool);
	await task.selectOption("mod-support-text");
	assert.notEqual((await linkStyle(tool))[0], musicStyle[0]);
	await page.goto("/template-generators?generator=art-audio-setup&section=music");
	const generatorLink = page.locator('.wizard-page .ref-link[href*="leader-civ-music-setup"]');
	await page.mouse.move(0,0);
	assert.deepEqual(musicStyle, await linkStyle(generatorLink));
	await generatorLink.hover();
	assert.deepEqual(hoverStyle, await linkStyle(generatorLink));
	assert.deepEqual(errors, []);
});
