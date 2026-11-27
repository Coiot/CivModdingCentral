import { lstat } from "node:fs/promises";
import { dirname, resolve } from "node:path";

async function statIfPresent(path) {
	try {
		return await lstat(path);
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		return null;
	}
}

export async function planPediaBackup(directory, rows) {
	const root = resolve(directory);
	const rootStat = await statIfPresent(root);
	if (rootStat && !rootStat.isDirectory()) throw new Error("Expected a regular backup directory.");
	const slugs = new Set();
	const entries = [];
	for (const row of rows) {
		const slug = row.slug ?? row.entry_state?.slug;
		if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slugs.has(slug)) {
			throw new Error(`Invalid or duplicate backup slug for entry ${row.id}.`);
		}
		slugs.add(slug);
		const jsonPath = resolve(root, slug + ".json");
		const wikiPath = resolve(root, slug + ".wiki.txt");
		for (const path of [jsonPath, wikiPath]) {
			if (dirname(path) !== root) throw new Error("Backup destination outside the entries directory.");
			const stat = await statIfPresent(path);
			if (stat && !stat.isFile()) throw new Error(`Expected a regular file at ${path}.`);
		}
		entries.push({ row, slug, jsonPath, wikiPath });
	}
	return entries;
}
