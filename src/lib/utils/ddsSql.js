export const DDS_SQL_HISTORY_KEY = "cmc_dds_sql_history_v1";

// A mod looks up an atlas by name and size. Never emit two registrations
// for that pair, even if the export filename or grid changed.
function slot(row) {
	return row.atlas.toUpperCase() + "|" + row.iconSize;
}

function compare(a, b) {
	return a.atlas.localeCompare(b.atlas) || b.iconSize - a.iconSize;
}

const clean = value => typeof value === "string" ? value.trim() : "";
const positive = n => Number.isSafeInteger(n) && n > 0;

function normalize(row) {
	const atlas = clean(row?.atlas);
	const filename = clean(row?.filename);
	if (!atlas || !filename) return null;
	const iconSize = Number(row.iconSize);
	const iconsPerRow = Number(row.iconsPerRow);
	const iconsPerColumn = Number(row.iconsPerColumn);
	if (![iconSize, iconsPerRow, iconsPerColumn].every(positive)) return null;
	return {
		atlas, iconSize, filename, iconsPerRow, iconsPerColumn,
		strategicViewType: clean(row.strategicViewType),
		strategicTileType: clean(row.strategicTileType),
		strategicAsset: clean(row.strategicAsset),
	};
}

export function mergeDdsHistory(saved, incoming) {
	const latest = new Map();
	for (const entry of [...saved, ...incoming]) {
		const row = normalize(entry);
		if (row) latest.set(slot(row), row);
	}
	return [...latest.values()].sort(compare);
}

export function readDdsHistory(raw) {
	if (!raw) return [];
	const entries = JSON.parse(raw);
	if (!Array.isArray(entries)) throw new TypeError("Invalid DDS history");
	return mergeDdsHistory([], entries);
}

export function groupDdsHistory(rows, query = "") {
	const term = query.trim().toLowerCase();
	const groups = new Map();
	for (const row of rows) {
		if (term && ![row.atlas, row.filename, String(row.iconSize)].some(value => value.toLowerCase().includes(term))) continue;
		if (!groups.has(row.atlas)) groups.set(row.atlas, []);
		groups.get(row.atlas).push(row);
	}
	return [...groups.entries()];
}

export function ddsSqlConflicts(queue, saved) {
	const history = new Map(saved.map(row => [slot(row), row]));
	const seen = new Set();
	const conflicts = new Map();
	for (const entry of queue) {
		const row = normalize(entry);
		if (!row) continue;
		const key = slot(row);
		const prior = history.get(key);
		const duplicate = seen.has(key);
		const changed = prior && ["filename", "iconsPerRow", "iconsPerColumn", "strategicViewType", "strategicTileType", "strategicAsset"]
			.some(k => (prior[k] ?? "") !== row[k]);
		if (duplicate || changed) {
			conflicts.set(key, { atlas: row.atlas, iconSize: row.iconSize, duplicate, replaces: !!changed || !!conflicts.get(key)?.replaces });
		}
		seen.add(key);
	}
	return [...conflicts.values()];
}

const quote = value => "'" + value.replaceAll("'", "''") + "'";

export function buildDdsSql(entries) {
	const rows = mergeDdsHistory([], entries);
	if (!rows.length) return "";
	const iconRows = rows.map(row => `(${quote(row.atlas)}, ${row.iconSize}, ${quote(row.filename)}, ${row.iconsPerRow}, ${row.iconsPerColumn})`);
	const strategicRows = new Set();
	for (const { strategicViewType, strategicTileType, strategicAsset } of rows) {
		if (strategicViewType && strategicTileType && strategicAsset) {
			strategicRows.add(`(${quote(strategicViewType)}, ${quote(strategicTileType)}, ${quote(strategicAsset)})`);
		}
	}
	let sql = `-- IconTextureAtlases
INSERT INTO IconTextureAtlases (Atlas, IconSize, Filename, IconsPerRow, IconsPerColumn)
VALUES
	${iconRows.join(",\n\t")};`;
	if (strategicRows.size) {
		sql += `\n\n-- ArtDefine_StrategicView
INSERT INTO ArtDefine_StrategicView (StrategicViewType, TileType, Asset)
VALUES
	${[...strategicRows].join(",\n\t")};`;
	}
	return sql;
}
