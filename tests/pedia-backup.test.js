import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { planPediaBackup } from "../scripts/lib/pediaBackupPaths.mjs";
import { fetchAllPediaRows } from "../src/lib/utils/pediaPagination.js";

function fetchPages(page) {
	const query = {
		from() { return this; },
		select(columns, options) { assert.equal(options.count, "exact"); return this; },
		order(key, options) { assert.equal(key, "id"); assert.equal(options.ascending, true); return this; },
		range: page,
	};
	return fetchAllPediaRows(query, "entries", "id");
}

test("Pedia pagination continues after a server-capped short page", async () => {
	const ids = ["a", "b", "c"];
	const rows = await fetchPages(start => ({ data: [{ id: ids[start] }], count: ids.length }));
	assert.deepEqual(rows.map(row => row.id), ids);
	assert.deepEqual(await fetchPages(() => ({ data: [], count: 0 })), []);
});

test("inconsistent or incomplete Pedia reads fail instead of returning a partial backup", async () => {
	for (const next of [
		{ data: [], count: 2 }, { data: [{ id: "a" }], count: 2 },
		{ data: [{ id: "b" }], count: 3 }, { data: [], count: null },
		{ error: new Error("offline") },
	]) {
		await assert.rejects(fetchPages(start => start ? next : { data: [{ id: "a" }], count: 2 }));
	}
});

test("backup preflight rejects conflicting names and symlinks before writing", async t => {
	const dir = await mkdtemp(join(tmpdir(), "cmc-pedia-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const valid = { id: "1", slug: "valid-1" };
	const [entry] = await planPediaBackup(dir, [valid]);
	assert.equal(entry.jsonPath, join(dir, "valid-1.json"));
	assert.equal(entry.wikiPath, join(dir, "valid-1.wiki.txt"));
	for (const slug of ["../bad", "nested/name", "", "valid-1"]) {
		await assert.rejects(planPediaBackup(dir, [valid, { id: "2", slug }]), /slug/);
	}
	assert.deepEqual(await readdir(dir), []);
	await symlink("missing", entry.wikiPath);
	await assert.rejects(planPediaBackup(dir, [valid]), /regular file/);
	await assert.rejects(planPediaBackup(entry.wikiPath, []), /directory/);
});
