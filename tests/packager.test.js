import test from "node:test";
import assert from "node:assert/strict";
import { archiveName, validOutput, packageTree, category, reviewPaths } from "../src/lib/publishing/packReview.js";
import { buildPackage } from "../src/lib/publishing/packBuild.js";

const entries = ["Core/a.sql", "Core/Extra/b.xml", "Art/c.dds", "Test.modinfo"].map((path,index) =>
	({ path, index, file: new File(["abc"], path.split("/").at(-1)) }));
const manifest = {
	files: [{path: "Core\\a.sql", md5: "BAD"}, {path: "Art/c.dds", md5: ""}],
	actions: ["Core/a.sql"], entryPoints: [],
};

test("package review resolves game paths and hashes only manifest files", () => {
	const review = reviewPaths(entries, manifest);
	assert.deepEqual(review.missing, []);
	assert.deepEqual(review.duplicates, []);
	assert.deepEqual(review.issues, []);
	assert.deepEqual(review.toHash, [entries[0], entries[2]]);
	assert.equal(review.references.get("Core/a.sql"), "BAD");
});

test("package review flags case conflicts, exclusions, invalid references and actions", () => {
	const review = reviewPaths([entries[0], {...entries[0], path: "CORE/a.sql"}, {...entries[2], path: "art/C.dds"}], {
		...manifest, files: [...manifest.files, {path: "../no.xml"}, {path: "absent.lua"}, {path: "Art/c.dds"}],
		entryPoints: ["not-listed.lua"],
	});
	assert.equal(review.duplicates.length, 1);
	assert.equal(review.issues.length, 3);
	assert.deepEqual(review.missing, [{path:"Art/c.dds", other:"art/C.dds"}, {path:"absent.lua", other:undefined}]);
	assert.equal(reviewPaths(entries.slice(1), manifest).missing[0].path, "Core/a.sql");
	assert.ok(reviewPaths(entries, {...manifest, files: []}).issues.length);
});

test("archive folder totals reflect exclusions while tracking every original row", () => {
	const tree = packageTree(entries, new Set([1]));
	assert.equal(tree.count, 3);
	assert.equal(tree.bytes, 9);
	assert.deepEqual(tree.folders.get("Core").keys, [0, 1]);
	assert.equal(tree.folders.get("Core").count, 1);
	assert.equal(tree.folders.get("Core").folders.get("Extra").bytes, 0);
	assert.deepEqual(entries.map(row => category(row.path)), ["Data & scripts", "Data & scripts", "Artwork", "Manifest"]);
});

test("archive suggestions strip game formatting and preserve existing version suffixes", () => {
	assert.equal(archiveName("[COLOR_GREEN]Mod[ENDCOLOR] 1", "7"), "Mod 1 (v 7).civ5mod");
	assert.equal(archiveName("Mod (v 7)", "7"), "Mod (v 7).civ5mod");
	assert.equal(archiveName("A:B/C", ""), "A_B_C.civ5mod");
	for (const invalid of ["", ".civ5mod", "NUL.civ5mod", "sub/mod", "a:b"]) assert.equal(validOutput(invalid), false);
	assert.equal(validOutput("Test Mod"), true);
});

test("desktop packaging sends original paths and generated manifest content, then detaches progress", async () => {
	let args, detached = false;
	const desktop = {
		pickCiv5modSavePath: async name => "/save/" + name,
		filePath: file => file.name.endsWith(".modinfo") ? "" : "/source/" + file.name,
		onPackageProgress: () => () => detached = true,
		packageFiles: async payload => {
			args = payload;
			return {ok:true, data:{outputFilePath: payload.outputFilePath, sizeBytes: 12}};
		},
	};
	const controller = new AbortController();
	const archive = await buildPackage(desktop, entries, "Test.civ5mod", controller.signal, () => {});
	assert.equal(detached, true);
	assert.deepEqual(args.entries[0], {path:"Core/a.sql", sourcePath:"/source/a.sql"});
	assert.equal(args.entries.at(-1).text, "abc");
	assert.equal(archive.outputFilePath, "/save/Test.civ5mod");
});

test("desktop save dialog cancellation does not start packaging", async () => {
	const desktop = {pickCiv5modSavePath: async () => null};
	const archive = await buildPackage(desktop, entries, "Test.civ5mod", new AbortController().signal, () => {});
	assert.equal(archive, undefined);
});
