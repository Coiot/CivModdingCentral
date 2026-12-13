const QUERY_LOGIC_DEFS = [
	{ id: "and", label: "All conditions (AND)" },
	{ id: "or", label: "Any condition (OR)" },
];
const QUERY_OPERATOR_DEFS = [
	{ id: "contains", label: "contains" },
	{ id: "equals", label: "equals" },
	{ id: "notEquals", label: "does not equal" },
	{ id: "startsWith", label: "starts with" },
	{ id: "endsWith", label: "ends with" },
	{ id: "gt", label: ">" },
	{ id: "gte", label: ">=" },
	{ id: "lt", label: "<" },
	{ id: "lte", label: "<=" },
	{ id: "isEmpty", label: "is empty" },
	{ id: "isNotEmpty", label: "is not empty" },
];
const QUERY_LIMIT_DEFS = [
	{ id: "all", label: "All rows" },
	{ id: "50", label: "50 rows" },
	{ id: "100", label: "100 rows" },
	{ id: "250", label: "250 rows" },
	{ id: "500", label: "500 rows" },
	{ id: "1000", label: "1000 rows" },
];
const QUERY_SORT_DIRECTION_DEFS = [
	{ id: "asc", label: "Ascending" },
	{ id: "desc", label: "Descending" },
];
const QUERY_OPERATORS_WITHOUT_VALUE = new Set(["isEmpty", "isNotEmpty"]);
const QUERY_OPERATOR_BY_ID = new Map(QUERY_OPERATOR_DEFS.map((operator) => [operator.id, operator]));
export function isEmptyCell(value) {
	return value === null || value === undefined || value === "";
}
function normalizeComparableValue(value) {
	if (value === null || value === undefined || value === "") {
		return {
			empty: true,
			text: "",
			normalized: "",
			number: Number.NaN,
			isNumber: false,
		};
	}
	const text = String(value);
	const trimmed = text.trim();
	const number = Number(trimmed);
	return {
		empty: false,
		text,
		normalized: text.toLowerCase(),
		number,
		isNumber: trimmed !== "" && Number.isFinite(number),
	};
}

function rowMatchesStructuredCondition(row, condition) {
	const value = row[condition.column];
	if (condition.operator === "isEmpty") {
		return isEmptyCell(value);
	}
	if (condition.operator === "isNotEmpty") {
		return !isEmptyCell(value);
	}
	if (isEmptyCell(value)) {
		return false;
	}

	const left = normalizeComparableValue(value);
	const right = normalizeComparableValue(condition.value);

	switch (condition.operator) {
		case "contains":
			return left.normalized.includes(right.normalized);
		case "equals":
			if (left.isNumber && right.isNumber) {
				return left.number === right.number;
			}
			return left.normalized === right.normalized;
		case "notEquals":
			if (left.isNumber && right.isNumber) {
				return left.number !== right.number;
			}
			return left.normalized !== right.normalized;
		case "startsWith":
			return left.normalized.startsWith(right.normalized);
		case "endsWith":
			return left.normalized.endsWith(right.normalized);
		case "gt":
			return left.isNumber && right.isNumber ? left.number > right.number : false;
		case "gte":
			return left.isNumber && right.isNumber ? left.number >= right.number : false;
		case "lt":
			return left.isNumber && right.isNumber ? left.number < right.number : false;
		case "lte":
			return left.isNumber && right.isNumber ? left.number <= right.number : false;
		default:
			return true;
	}
}

function rowMatchesStructuredQuery(row, conditions, logic) {
	if (!conditions.length) {
		return true;
	}
	if (logic === "or") {
		return conditions.some((condition) => rowMatchesStructuredCondition(row, condition));
	}
	return conditions.every((condition) => rowMatchesStructuredCondition(row, condition));
}

function compareStructuredQueryValues(left, right) {
	const normalizedLeft = normalizeComparableValue(left);
	const normalizedRight = normalizeComparableValue(right);
	if (normalizedLeft.empty && normalizedRight.empty) {
		return 0;
	}
	if (normalizedLeft.empty) {
		return 1;
	}
	if (normalizedRight.empty) {
		return -1;
	}
	if (normalizedLeft.isNumber && normalizedRight.isNumber) {
		return normalizedLeft.number - normalizedRight.number;
	}
	return normalizedLeft.normalized.localeCompare(normalizedRight.normalized);
}

export function sortStructuredQueryRows(rows, columnName, direction) {
	const next = [...rows];
	const factor = direction === "desc" ? -1 : 1;
	return next.sort((left, right) => {
		const compared = compareStructuredQueryValues(left.row[columnName], right.row[columnName]);
		if (compared !== 0) {
			return compared * factor;
		}
		return left.index - right.index;
	});
}
function parseStructuredQuerySnapshot(rawValue) {
	if (!rawValue) {
		return null;
	}
	try {
		const parsed = JSON.parse(rawValue);
		if (!parsed || typeof parsed !== "object") {
			return null;
		}
		const validLogicIds = new Set(QUERY_LOGIC_DEFS.map((item) => item.id));
		const validSortDirections = new Set(QUERY_SORT_DIRECTION_DEFS.map((item) => item.id));
		const validLimitIds = new Set(QUERY_LIMIT_DEFS.map((item) => item.id));
		return {
			logic: validLogicIds.has(parsed.logic) ? parsed.logic : "and",
			sortColumn: typeof parsed.sortColumn === "string" ? parsed.sortColumn : "",
			sortDirection: validSortDirections.has(parsed.sortDirection) ? parsed.sortDirection : "asc",
			limit: validLimitIds.has(parsed.limit) ? parsed.limit : "all",
			conditions: Array.isArray(parsed.conditions)
				? parsed.conditions
						.filter((condition) => condition && typeof condition === "object")
						.map((condition) => ({
							column: typeof condition.column === "string" ? condition.column : "",
							operator: QUERY_OPERATOR_BY_ID.has(condition.operator) ? condition.operator : "contains",
							value: typeof condition.value === "string" || typeof condition.value === "number" ? String(condition.value) : "",
						}))
				: [],
		};
	} catch {
		return null;
	}
}

// Legacy links can include a read only structured query. Keep original row
// indexes even when filtering or sorting so links always address the same row.
export function filteredRows(table, rowFilter, spec, order, direction) {
	let rows = table.rows.map((row, index) => ({ row, index }));
	const query = parseStructuredQuerySnapshot(spec);
	if (query) {
		const conditions = query.conditions.filter(
			(c) => table.columns.some((col) => col.name === c.column) && (QUERY_OPERATORS_WITHOUT_VALUE.has(c.operator) || c.value.trim()),
		);
		rows = rows.filter(({ row }) => rowMatchesStructuredQuery(row, conditions, query.logic));
		if (query.sortColumn) rows = sortStructuredQueryRows(rows, query.sortColumn, query.sortDirection);
		if (query.limit !== "all") rows = rows.slice(0, Number(query.limit));
	}
	if (rowFilter) rows = rows.filter(({ index }) => table.index[index].includes(rowFilter));
	return order ? sortStructuredQueryRows(rows, order, direction) : rows;
}

export function sqlTerm(input) {
	return input
		.trim()
		.replace(/[,;]$/, "")
		.trim()
		.replace(/^["'`\[]|["'`\]]$/g, "")
		.toLowerCase();
}

export function indexTable(table) {
	const names = table.columns.map((c) => c.name);
	const identity =
		["Type", "Tag", "Name", "Description"].find((n) => names.includes(n)) ||
		names.find((n) => /Type$/.test(n)) ||
		names.find((n) => n !== "ID") ||
		names[0];
	const priority = ["ID", identity, "Cost", "Moves", "Combat", "RangedCombat", "Range", "PrereqTech", "Era"];
	const ordered = [...new Set([...priority.filter((n) => names.includes(n)), ...names])];
	// A separator prevents matches from straddling the boundary between fields.
	const index = table.rows.map((row) => Object.values(row).join("\u0000").toLowerCase());
	const foreign = new Map(table.foreignKeys.map((link) => [link.from, link]));
	return { ...table, identity, ordered, index, foreign };
}

export function searchTables(tables, input, mode, category, sort) {
	const [prefix, field] = input.split(/\s*\.\s*/, 2);
	const qualified = field && tables.some((t) => t.name.toLowerCase() === sqlTerm(prefix));
	const q = sqlTerm(qualified ? field : input);
	const found = [];
	for (const t of tables) {
		if (qualified && t.name.toLowerCase() !== sqlTerm(prefix)) continue;
		const name = t.name.toLowerCase();
		const exactName = name === q;
		const tableHit = (mode === "all" || mode === "tables") && name.includes(q);
		const columns =
			q && (mode === "all" || mode === "columns")
				? t.columns.filter((c) => c.name.toLowerCase().includes(q) || c.type?.toLowerCase().includes(q))
				: [];
		const column = columns.find((c) => c.name.toLowerCase() === q);
		const reference =
			q &&
			(mode === "all" || mode === "relationships") &&
			[...t.foreignKeys, ...t.incomingForeignKeys].some((f) => Object.values(f).some((v) => String(v).toLowerCase().includes(q)));
		const matches = [];
		let exact = -1;
		if (q && (mode === "rows" || mode === "all")) {
			for (let i = 0; i < t.index.length; i++) {
				if (!t.index[i].includes(q)) continue;
				matches.push(i);
				if (exact < 0 && String(t.rows[i][t.identity] ?? "").toLowerCase() === q) exact = i;
			}
		}
		if (q && !tableHit && !matches.length && !columns.length && !reference) continue;
		const rank = !q
			? 0
			: exactName && tableHit
				? 7
				: exact >= 0 && t.identity === "Type"
					? 6
					: exact >= 0
						? 5
						: column
							? 4
							: tableHit && name.startsWith(q)
								? 3
								: tableHit
									? 2
									: matches.length
										? 1
										: 0;
		const tab =
			(column && !exactName && exact < 0) || (!tableHit && !matches.length && columns.length)
				? "columns"
				: !tableHit && !matches.length && reference
					? "relationships"
					: "rows";
		found.push({ table: t, rank, tab, matches, first: exact >= 0 ? exact : matches[0], column: column || columns[0], q });
	}
	const counts = new Map();
	for (const { table } of found) counts.set(table.categoryId, 1 + (counts.get(table.categoryId) || 0));
	const results = category === "all" ? found : found.filter((item) => item.table.categoryId === category);
	results.sort((a, b) => {
		const x = a.table,
			y = b.table;
		const score =
			sort === "rows"
				? y.rowCount - x.rowCount
				: sort === "columns"
					? y.columnCount - x.columnCount
					: sort === "refs"
						? y.incomingForeignKeys.length + y.foreignKeys.length - x.incomingForeignKeys.length - x.foreignKeys.length
						: sort === "az"
							? 0
							: b.rank - a.rank || (q ? Number(!!y.priority) - Number(!!x.priority) : 0);
		return score || x.name.localeCompare(y.name);
	});
	return { results, counts, q };
}

export function isDefault(column, value) {
	if (column.defaultValue == null || isEmptyCell(value)) return false;
	const expected = String(column.defaultValue)
		.replace(/^\((.*)\)$/, "$1")
		.replace(/^'(.*)'$/, "$1");
	if (/bool/i.test(column.type)) {
		if (/^(true|false)$/i.test(expected)) return String(value) === (expected.toLowerCase() === "true" ? "1" : "0");
	}
	return String(value) === expected;
}

export function foreignDestination(byName, foreign, value) {
	if (!foreign || isEmptyCell(value)) return;
	const table = byName.get(foreign.toTable);
	if (!table) return;
	const index = table.rows.findIndex((r) => r[foreign.toColumn] != null && String(r[foreign.toColumn]) === String(value));
	if (index < 0) return;
	return { table: table.name, tab: "rows", rowIndex: index };
}
