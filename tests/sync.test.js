import test from "node:test";
import assert from "node:assert/strict";
import { canPushCloudPins, createMapSaveQueue, hasCloudPinSyncConfig, resolveCloudSyncAction } from "../src/lib/map/sync.js";

test("an in-flight save drains newer edits without blocking another map", async () => {
	const queue = createMapSaveQueue();
	const writes = [];
	let release;
	const gate = new Promise(resolve => { release = resolve; });
	queue.stage("a", ["first"]);
	const saving = queue.flush("a", async value => {
		writes.push(value);
		await gate;
	});
	queue.stage("a", ["second"]);
	queue.stage("a", ["latest"]);
	assert.equal(await queue.flush("a", () => assert.fail("overlapping write")), false);
	queue.stage("b", ["other"]);
	await queue.flush("b", value => writes.push(value));
	assert.equal(queue.hasPending("a"), true);
	release();
	await saving;
	assert.deepEqual(writes, [["first"], ["other"], ["latest"]]);
	assert.equal(queue.hasPending("a"), false);
	assert.equal(queue.revision("a"), 3);
});

test("failed writes leave the most recent map state available for retry", async () => {
	const queue = createMapSaveQueue();
	queue.stage("a", 1);
	await assert.rejects(queue.flush("a", () => {
		queue.stage("a", 2);
		throw Error("offline");
	}), /offline/);
	assert.equal(queue.hasPending("a"), true);
	await queue.flush("a", value => assert.equal(value, 2));
	assert.equal(queue.hasPending("a"), false);
});

test("hasCloudPinSyncConfig requires all required fields", () => {
	assert.equal(
		hasCloudPinSyncConfig({
			supabaseUrl: "https://example.supabase.co",
			supabaseAnonKey: "anon-key",
			supabasePinsTable: "cmc_map_pins",
			mapId: "cbrx",
		}),
		true
	);

	assert.equal(
		hasCloudPinSyncConfig({
			supabaseUrl: "",
			supabaseAnonKey: "anon-key",
			supabasePinsTable: "cmc_map_pins",
			mapId: "cbrx",
		}),
		false
	);
});

test("canPushCloudPins enforces auth and edit state", () => {
	assert.equal(
		canPushCloudPins({
			hasConfig: true,
			authAccessToken: "jwt",
			authUserEmail: "user@example.com",
			canEdit: true,
		}),
		true
	);

	assert.equal(
		canPushCloudPins({
			hasConfig: true,
			authAccessToken: "",
			authUserEmail: "user@example.com",
			canEdit: true,
		}),
		false
	);
});

test("resolveCloudSyncAction chooses push, pull, or none", () => {
	assert.equal(
		resolveCloudSyncAction({
			hasConfig: false,
			visibilityState: "visible",
			isDirty: true,
		}),
		"none"
	);

	assert.equal(
		resolveCloudSyncAction({
			hasConfig: true,
			visibilityState: "hidden",
			isDirty: true,
		}),
		"none"
	);

	assert.equal(
		resolveCloudSyncAction({
			hasConfig: true,
			visibilityState: "visible",
			isDirty: true,
		}),
		"push"
	);

	assert.equal(
		resolveCloudSyncAction({
			hasConfig: true,
			visibilityState: "visible",
			isDirty: false,
		}),
		"pull"
	);
});
