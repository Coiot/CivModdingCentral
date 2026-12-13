import { validDefine } from "./catalog.js";

function present(value) {
	return value != null && String(value).trim() !== "" && Number.isFinite(Number(value));
}

export function rowError(id, x, y, width, height) {
	if (!validDefine(id)) return "Enter a full identifier such as CIVILIZATION_TIBET.";
	if (!x.trim() && !y.trim()) return "";
	if (!/^\d+$/.test(x.trim()) || !/^\d+$/.test(y.trim())) return "Enter both alternate coordinates as whole numbers or leave both blank.";
	if (+x >= width || +y >= height) return "Alternate coordinates must be within this map.";
	return "";
}

export function normalizeYnaempRows(value) {
	if (!Array.isArray(value)) {
		return [];
	}
	return value
		.map((row) => {
			const civilizationType = String(row?.civilizationType || "").trim();
			const mapPrefix = String(row?.mapPrefix || "").trim();
			const x = Number(row?.x);
			const y = Number(row?.y);
			if (!civilizationType || !mapPrefix || !Number.isFinite(x) || !Number.isFinite(y)) {
				return null;
			}
			return {
				civilizationType,
				mapPrefix,
				x: Math.round(x),
				y: Math.round(y),
				altX: present(row?.altX) ? Math.round(Number(row.altX)) : null,
				altY: present(row?.altY) ? Math.round(Number(row.altY)) : null,
				altCapitalName: String(row?.altCapitalName || "").trim() || null,
			};
		})
		.filter(Boolean);
}

function sqlStringLiteral(value) {
	return `'${String(value || "").replace(/'/g, "''")}'`;
}

function sqlNumberOrNull(value) {
	return present(value) ? String(Math.round(Number(value))) : "NULL";
}

function sqlStringOrNull(value) {
	return String(value || "").trim() ? sqlStringLiteral(value) : "NULL";
}

export function buildYnaempInsertSql(rows) {
	if (!Array.isArray(rows) || !rows.length) {
		return "";
	}

	const values = rows
		.map(
			(row) =>
				`\t(${sqlStringLiteral(row.civilizationType)}, ${sqlStringLiteral(row.mapPrefix)}, ${sqlNumberOrNull(row.x)}, ${sqlNumberOrNull(row.y)}, ${sqlNumberOrNull(row.altX)}, ${sqlNumberOrNull(row.altY)}, ${sqlStringOrNull(row.altCapitalName)})`,
		)
		.join(",\n");

	return `INSERT INTO\n\tCivilizations_YnAEMP (CivilizationType, MapPrefix, X, Y, AltX, AltY, AltCapitalName)\nVALUES\n${values};`;
}


