import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadImage } from "@napi-rs/canvas";
import { buildPediaRouteManifest } from "./lib/pediaRouteManifest.mjs";
import { createCardRenderer } from "./lib/socialCardLayout.mjs";
import { siteResourceGroups } from "../src/lib/data/guidedPlannerData.js";
import { ROUTE_SEO, socialCardPath } from "../src/lib/seo/pageMetadata.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const publicDir = join(root, "static");
const cache = join(root, ".cache/social-art");
const captures = fileURLToPath(new URL("./assets/social/", import.meta.url));
const terrain = "brand/civ-terrain-hero.jpg";
const units = "ui-preview/textures/unitportraits256_expansion.png";
const map = "Ethiopia_Map.png";

// Use the site's own game art. Cropping an atlas to populated cells keeps its
// symbols legible even in a small unfurl.
const toolArt = {
	"/mod-doctor": [join(captures, "mod-doctor.jpg")],
	"/civ5mod-packager": [join(captures, "civ5mod-packager.jpg")],
	"/guided-planner": [join(captures, "guided-planner.jpg")],
	"/template-generators": [join(captures, "template-generators.jpg")],
	"/pattern-library": [join(captures, "pattern-library.jpg")],
	"/schema-browser": [join(captures, "schema-browser.jpg"), [337, 0, 704, 758]],
	"/lua-api-explorer": [join(captures, "lua-api-explorer.jpg"), [337, 0, 704, 758]],
	"/tech-tree-viewer": [join(captures, "tech-tree-viewer.jpg")],
	"/religion-support": ["religion-icons/historical-religions-complete-bnw-or-gk-v-45.png", [0, 0, 256, 256]],
	"/civ-icon-maker": [join(captures, "civ-icon-maker.jpg")],
	"/dds-converter": [units, [512, 0, 768, 768]],
	"/game-art-gallery": [join(publicDir, "Haile_Selassie_Leader.png")],
	"/ui-screen-viewer": [join(captures, "ui-screen-viewer.jpg")],
	"/map-viewer": [join(captures, "map-viewer.jpg")],
	"/modded-civs-pedia": [map],
	"/community-links": [map],
	"/workshop-uploader": [join(captures, "workshop-uploader.jpg")],
	"/modinfo-builder": [join(captures, "modinfo-builder.jpg")],
};
const resources = new Map(siteResourceGroups.flatMap(group => group.items.map(item => [item.href, { ...item, section: group.kicker }])));
function toolCard(path) {
	const source = path === "/unit-flag-previewer" ? "/ui-screen-viewer" : path;
	const resource = resources.get(source);
	const [art, crop] = toolArt[source] || [terrain];
	return {
		path, art, crop,
		title: path === "/" ? "Civilization V Modding" : resource?.label || ROUTE_SEO[path].title.split(" | ")[0],
		section: path === "/" ? "Creator toolkit" : resource?.section || "Modding tools",
		detail: path === "/" ? "Plan, build, and publish your own civilizations." :
			source === "/workshop-uploader" ? "Publish and update your mods on the Steam Workshop." :
			resource?.description || ROUTE_SEO[path].description,
	};
}

function pediaCard(route) {
	if (route.kind === "uniques") {
		const { group } = route;
		return { path: route.path, title: group.title, section: "Modded Civs Pedia",
			detail: group.rows.length ? `${group.rows.length} ${group.rows.length === 1 ? "unique" : "uniques"}` : "Units, buildings and improvements",
			art: terrain, artUrls: [group.rows[0]?.unique.artUrl].filter(Boolean), accent: "#edc582" };
	}
	const group = route.collection || route.category || route.author;
	const entry = route.entry || group.entries[0];
	const count = group?.entries.length;
	return {
		path: route.path,
		title: route.entry?.title || group.title || group.name,
		section: "Modded Civs Pedia",
		detail: route.entry ? (entry.leader ? `Led by ${entry.leader}` : "Custom civilization") :
			`${{ collection: "Collection", category: "Category", author: "Mod author" }[route.kind]} · ${count} civilization${count === 1 ? "" : "s"}`,
		art: terrain,
		artUrls: [route.collection?.imageURL, entry.presentation?.mapImageUrl, entry.presentation?.iconImageUrl].filter(Boolean),
		accent: "#edc582",
	};
}

const localImages = new Map();
function localImage(file) {
	if (!localImages.has(file)) localImages.set(file, loadImage(isAbsolute(file) ? file : join(publicDir, file)));
	return localImages.get(file);
}

async function cachedArtwork(url) {
	// These are the repository's resolved Pedia image references. Request a
	// bounded thumbnail instead of downloading full-resolution map originals.
	const source = new URL(url);
	if (source.origin !== "https://static.wikia.nocookie.net") return null;
	source.pathname = source.pathname.replace(/\/revision\/latest$/, "/revision/latest/scale-to-width-down/800");
	const file = join(cache, createHash("sha256").update(source.href).digest("hex"));
	try {
		return await loadImage(await readFile(file));
	} catch (error) {
		if (error.code !== "ENOENT") console.warn("Refreshing unreadable artwork cache", source.pathname);
	}
	if (process.argv.includes("--offline")) return null;
	const response = await fetch(source, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const bytes = Buffer.from(await response.arrayBuffer());
	const image = await loadImage(bytes);
	const temp = file + "." + process.pid;
	await writeFile(temp, bytes);
	await rename(temp, file);
	return image;
}

const manifest = await buildPediaRouteManifest();
const cards = [
	...Object.keys(ROUTE_SEO).map(toolCard),
	...manifest.pediaRoutes.filter(route => route.kind !== "hub").map(pediaCard),
];
await mkdir(cache, { recursive: true });
const render = createCardRenderer(await localImage("brand/cmc-navbar-logo.jpg"));
const remoteImages = new Map();
let fallbackCount = 0;
async function generate(card) {
	let art;
	for (const url of card.artUrls || []) {
		if (!remoteImages.has(url)) remoteImages.set(url, cachedArtwork(url).catch(() => null));
		art = await remoteImages.get(url);
		if (art) break;
	}
	if (!art && card.artUrls?.length) fallbackCount++;
	const target = join(publicDir, socialCardPath(card.path));
	await mkdir(dirname(target), { recursive: true });
	const temp = target + "." + process.pid;
	await writeFile(temp, render(card, art || await localImage(card.art)));
	await rename(temp, target);
}

for (let i = 0; i < cards.length; i += 6) await Promise.all(cards.slice(i, i + 6).map(generate));
console.log(`Generated ${cards.length} social previews.` + (fallbackCount ? ` Used local terrain on ${fallbackCount} cards with unavailable artwork.` : ""));
