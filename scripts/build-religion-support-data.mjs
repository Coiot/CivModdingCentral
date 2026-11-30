import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DEFAULT_SOURCE_ROOT = fileURLToPath(new URL("../../CBRX-S5/Gameplay", import.meta.url));
const OUTPUT_PATH = path.resolve("src/lib/data/religion-support.json");
const GLOBAL_TEXT_PATH = path.resolve("src/lib/data/civ-text-en-us.json");
const PACK_ORDER = [
	"historical-religions-complete-bnw-or-gk-v-45",
	"grant-s-heathen-religions-v-1",
	"lungora-s-religions-v-1",
	"australian-religions-v-1",
	"orangechrisy-s-california-religions-v-1",
	"homusubi-s-japanese-religions-v-1",
	"religion-expansion-coiot-edit",
	"tibetan-choluk-pack",
];
const PACK_TITLES = {
	"historical-religions-complete-bnw-or-gk-v-45": "Tomatekh's Historical Religions",
	"australian-religions-v-1": "SeroSedSerio's Australian Religions",
	"tibetan-choluk-pack": "Coiot's Tibetan Chöluk Pack",
	"religion-expansion-coiot-edit": "CBRX Religion Expansion",
};
const GLOBAL_TEXT_BY_TAG = loadGlobalTextMap();

function loadGlobalTextMap() {
	if (!fs.existsSync(GLOBAL_TEXT_PATH)) {
		return new Map();
	}

	const raw = JSON.parse(fs.readFileSync(GLOBAL_TEXT_PATH, "utf8"));
	return new Map(Object.entries(raw || {}));
}

function walkFiles(rootDir) {
	const entries = fs.readdirSync(rootDir, { withFileTypes: true });
	const files = [];
	for (const entry of entries) {
		if (entry.name.startsWith(".DS_Store")) {
			continue;
		}
		const fullPath = path.join(rootDir, entry.name);
		if (entry.isDirectory()) {
			files.push(...walkFiles(fullPath));
			continue;
		}
		files.push(fullPath);
	}
	return files;
}

function slugify(value = "") {
	return String(value)
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

function formatPackTitle(folderName) {
	return String(folderName)
		.replace(/\s*\(v\s*\d+\)\s*$/i, "")
		.replace(/\s*\(BNW or GK\)\s*/gi, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function formatSummary(text = "", maxLength = 220) {
	const normalized = String(text).replace(/\s+/g, " ").trim();
	if (!normalized) {
		return "";
	}
	if (normalized.length <= maxLength) {
		return normalized;
	}
	return `${normalized.slice(0, maxLength).replace(/[ ,;:.-]+$/g, "")}...`;
}

function buildPackData(packDir) {
	const folderName = path.basename(packDir);
	const packTitle = PACK_TITLES[slugify(folderName)] || formatPackTitle(folderName);
	const reader = fileURLToPath(new URL("./read-religion-pack.py", import.meta.url));
	const alphaUrl = `/religion-icons/${slugify(folderName)}.png`;
	const data = JSON.parse(execFileSync("python3", ["-B", reader, packDir, path.join("static", alphaUrl)], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }));
	const iconAtlasMap = new Map(Object.entries(data.atlases));
	const textByTag = new Map(Object.entries(data.texts));
	const ddsFiles = walkFiles(packDir).filter((file) => /\.dds$/i.test(file)).map((file) => path.basename(file));

	const iconAtlases = [...iconAtlasMap.entries()]
		.map(([atlas, entries]) => ({
			atlas,
			files: entries.map((entry) => ({
				size: entry.size,
				filename: entry.filename,
				iconsPerRow: entry.iconsPerRow,
				iconsPerColumn: entry.iconsPerColumn,
			})),
		}))
		.sort((left, right) => left.atlas.localeCompare(right.atlas));

	const religions = data.religions
		.map((row) => {
			const atlasEntries = iconAtlasMap.get(row.iconAtlas) || [];
			const atlasGrid = atlasEntries[0] || null;
			const portraitColumn = atlasGrid ? row.portraitIndex % atlasGrid.iconsPerRow : null;
			const portraitRow = atlasGrid ? Math.floor(row.portraitIndex / atlasGrid.iconsPerRow) : null;
			const name = textByTag.get(row.descriptionKey) || GLOBAL_TEXT_BY_TAG.get(row.descriptionKey) || row.descriptionKey;
			const civilopedia = textByTag.get(row.civilopediaKey) || GLOBAL_TEXT_BY_TAG.get(row.civilopediaKey) || "";
			return {
				id: slugify(`${folderName}-${row.type}`),
				type: row.type,
				alphaIndex: row.alphaIndex,
				name,
				descriptionKey: row.descriptionKey,
				civilopediaKey: row.civilopediaKey,
				civilopedia,
				summary: formatSummary(civilopedia),
				iconAtlas: row.iconAtlas,
				portraitIndex: row.portraitIndex,
				iconString: row.iconString,
				iconFiles: atlasEntries.map((entry) => entry.filename),
				iconCell:
					portraitColumn !== null && portraitRow !== null
						? {
								row: portraitRow + 1,
								column: portraitColumn + 1,
							}
						: null,
				usesBaseGameAtlas: row.iconAtlas === "RELIGION_ATLAS_WHITE",
				sourceFile: row.sourceFile,
			};
		})
		.sort((left, right) => left.name.localeCompare(right.name) || left.type.localeCompare(right.type));

	return {
		id: slugify(folderName),
		title: packTitle,
		folderName,
		alphaSheet: { url: alphaUrl, ...data.alphaSheet },
		religionCount: religions.length,
		customAtlasCount: iconAtlases.filter((atlas) => atlas.atlas !== "RELIGION_ATLAS_WHITE").length,
		iconAtlases,
		artFiles: ddsFiles.sort((left, right) => left.localeCompare(right)),
		religions,
	};
}

function comparePackOrder(left, right) {
	const leftIndex = PACK_ORDER.indexOf(left.id);
	const rightIndex = PACK_ORDER.indexOf(right.id);
	const normalizedLeftIndex = leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex;
	const normalizedRightIndex = rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex;
	return normalizedLeftIndex - normalizedRightIndex || left.title.localeCompare(right.title);
}

function main() {
	const sourceRoot = path.resolve(process.argv[2] || DEFAULT_SOURCE_ROOT);
	if (!fs.existsSync(sourceRoot)) {
		throw new Error(`Religion source directory not found: ${sourceRoot}`);
	}

	const cleanupPath = path.join(sourceRoot, "CBRX Gameplay Changes/Scenario/ReligionIDs.sql");
	const isSeason = fs.existsSync(cleanupPath);
	const folders = fs.readdirSync(sourceRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
	const packDirs = folders.filter(({ name }) => !isSeason || PACK_ORDER.includes(slugify(name)))
		.map(({ name }) => path.join(sourceRoot, name))
		.filter((folder) => fs.readdirSync(folder).some((file) => file.endsWith(".modinfo")));
	const packs = packDirs.map(buildPackData).filter((pack) => pack.religions.length);
	let cbrxReligionCount;
	if (isSeason) {
		const byType = new Map(packs.flatMap((pack) => pack.religions.map((religion) => [religion.type, religion])));
		const cleanup = fs.readFileSync(cleanupPath, "utf8");
		const aliasInsert = cleanup.match(/INSERT INTO CBRX_ReligionAliases[^;]+;/i);
		if (!aliasInsert) throw new Error("Missing CBRX religion aliases in " + cleanupPath);
		for (const [, alias, canonical] of aliasInsert[0].matchAll(/\('([^']+)',\s*'([^']+)'\)/g)) {
			if (byType.has(alias)) byType.get(alias).cbrxType = canonical;
		}
		cbrxReligionCount = new Set([...byType.values()].map((religion) => religion.cbrxType || religion.type)).size;
		// The second CLI argument can point to a standalone copy of the Tibetan pack.
		const tibetanDir = process.argv[3] || path.resolve(sourceRoot, "../../LandofSnows/Tibetan Chöluk Pack");
		packs.push({ ...buildPackData(tibetanDir), supplemental: true });
	}
	packs.sort(comparePackOrder);
	const payload = {
		sourceRoot: isSeason ? "CBRX-S5/Gameplay" : sourceRoot,
		cbrxReligionCount,
		packCount: packs.length,
		religionCount: packs.reduce((sum, pack) => sum + pack.religionCount, 0),
		packs,
	};

	fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, "\t")}\n`);
	console.log(`Wrote ${payload.religionCount} religions across ${payload.packCount} packs to ${OUTPUT_PATH}`);
}

main();
