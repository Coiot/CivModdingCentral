import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { access, copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cache = join(root, ".cache");
const filename = "game-art-gallery-v1.tar.gz";
const digest = "51763c4ff9579fa1e3ad26dbfec0fcc0caad8aaca51527ee0e686da2e856bf45";
const publicDir = join(root, "static/gallery-assets");
const marker = join(publicDir, "asset-version.txt");
const archive = join(cache, filename);

async function verify(path) {
	const hash = createHash("sha256");
	for await (const chunk of createReadStream(path)) hash.update(chunk);
	if (hash.digest("hex") !== digest) throw new Error("Game Art Gallery archive checksum mismatch");
}

async function prepare() {
	await mkdir(cache, { recursive: true });
	if ((await readFile(marker, "utf8").catch(() => "")) !== digest) {
		const scratch = await mkdtemp(join(cache, "gallery-build-"));
		try {
			if (!(await access(archive).then(() => true, () => false))) {
				const url = process.env.CMC_GALLERY_ARCHIVE_URL;
				if (!url) throw new Error("Provide CMC_GALLERY_ARCHIVE_URL or place the verified gallery archive in .cache/" + filename);
				const response = await fetch(url);
				if (!response.ok) throw new Error("Unable to fetch gallery archive: HTTP " + response.status);
				const download = join(scratch, filename);
				await pipeline(response.body, createWriteStream(download));
				await verify(download);
				await rename(download, archive);
			} else {
				await verify(archive);
			}
			const extracted = join(scratch, "extracted");
			await mkdir(extracted);
			const result = spawnSync("tar", ["-xzf", archive, "-C", extracted], { stdio: "inherit" });
			if (result.error || result.status !== 0) throw result.error || new Error("Gallery extraction failed");
			await writeFile(join(extracted, "asset-version.txt"), digest);
			await rm(publicDir, { recursive: true, force: true });
			await rename(extracted, publicDir);
		} finally {
			await rm(scratch, { recursive: true, force: true });
		}
	}
	for (const file of ["index.html", "viewer.js", "lighting.js", "atmosphere.js"]) {
		await copyFile(join(root, "prototypes/leader-scene", file), join(publicDir, "viewer", file));
	}
}
await prepare();
