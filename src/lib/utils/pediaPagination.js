// The API can return fewer rows than the requested range, even before the last page.
export async function fetchAllPediaRows(client, table, columns) {
	const rows = [];
	const ids = new Set();
	let expectedCount;
	do {
		const { data, count, error } = await client.from(table)
			.select(columns, { count: "exact" })
			.order("id", { ascending: true })
			.range(rows.length, rows.length + 249);
		if (error) throw error;
		if (!Number.isSafeInteger(count) || count < 0 || !Array.isArray(data) ||
			(expectedCount !== undefined && count !== expectedCount)) {
			throw new Error(`Could not verify the complete contents of ${table}. Retry the pull.`);
		}
		expectedCount = count;
		for (const row of data) {
			if (!row.id || ids.has(row.id)) throw new Error(`Missing or repeated ID while paging ${table}.`);
			ids.add(row.id);
			rows.push(row);
		}
		if (rows.length > count || (!data.length && rows.length !== count)) {
			throw new Error(`Incomplete or inconsistent results for ${table}.`);
		}
	} while (rows.length < expectedCount);
	return rows;
}
