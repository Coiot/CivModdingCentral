const quoteName = (name) => '"' + name.replaceAll('"', '""') + '"';

export function tableQuery(table, row) {
	const columns = table.ordered.slice(0, 6).map(quoteName).join(", ");
	const value = row?.[table.identity];
	const filter = value == null ? "" : `WHERE ${quoteName(table.identity)} = '${String(value).replaceAll("'", "''")}'\n`;
	return `SELECT ${columns}\nFROM ${quoteName(table.name)}\n${filter}LIMIT 25;`;
}

// Reopen a clean image so changes(), total_changes() and last_insert_rowid()
// describe the mod script, never the inserts that populated the reference data.
export function buildSchemaDatabase(SQL, ddl, tables, setup = "") {
	const db = new SQL.Database();
	try {
		db.run("PRAGMA foreign_keys = OFF; BEGIN;\n" + ddl);
		for (const { name, columns, rows } of tables) {
			if (!rows.length) continue;
			const fields = columns.map((col) => quoteName(col.name)).join(", ");
			const insert = db.prepare(`INSERT INTO ${quoteName(name)} (${fields}) VALUES (${columns.map(() => "?").join(", ")})`);
			try {
				for (const row of rows) insert.run(columns.map((col) => row[col.name] ?? null));
			} finally {
				insert.free();
			}
		}
		// Sample prerequisites belong to the starting data for both previews.
		if (setup) db.run(setup);
		db.run("COMMIT;");
		return db.export();
	} finally {
		db.close();
	}
}

// Keep wide tables and cross joins from producing an unbounded message or DOM.
function preview(statement, label) {
	const columns = statement.getColumnNames();
	const limit = Math.min(200, Math.floor(5000 / Math.max(1, columns.length)));
	const rows = [];
	let truncated = false;
	let remaining = 256_000;
	while (statement.step()) {
		if (rows.length >= limit || remaining <= 0) {
			truncated = true;
			break;
		}
		const row = statement.get().map((value) => {
			if (value instanceof Uint8Array) return `BLOB (${value.length} bytes)`;
			if (typeof value !== "string") return value;
			const size = Math.min(4096, remaining, value.length);
			remaining -= size;
			if (size === value.length) return value;
			truncated = true;
			return value.slice(0, size) + "…";
		});
		rows.push(row);
	}
	return { label, columns, rows, truncated };
}

function execute(db, sql, prefix, collect) {
	let count = 0;
	let offset = 0;
	try {
		// Let SQLite parse the boundaries, including triggers and quoted semicolons.
		for (const statement of db.iterateStatements(sql)) {
			const result = preview(statement, prefix + " " + (count + 1));
			if (result.columns.length) collect(result);
			offset += statement.getSQL().length;
			count++;
		}
	} catch (error) {
		const leading = sql.slice(offset).match(/^(?:\s|;|--[^\n]*|\/\*[\s\S]*?\*\/)+/)?.[0] ?? "";
		const line = sql.slice(0, offset + leading.length).split("\n").length;
		throw new Error(`${prefix} ${count + 1} starts on line ${line} · ${error.message || error}`);
	}
	return count;
}

export function runSchemaSql(SQL, snapshot, script, check = "", compare = false) {
	const db = new SQL.Database(snapshot);
	const results = [];
	let omitted = 0;
	let comparisonError;
	function collect(result) {
		if (results.length === 8) {
			results.shift();
			omitted++;
		}
		results.push(result);
	}
	try {
		// Cap SQLite allocations and the virtual database file separately.
		db.run("PRAGMA foreign_keys = OFF; PRAGMA hard_heap_limit = 67108864; PRAGMA max_page_count = 8192;");
		const statements = execute(db, script, "Statement", collect);
		if (!statements) throw new Error("Enter a SQL statement to run.");
		const changes = db.exec("SELECT total_changes()")[0].values[0][0];
		if (check?.trim()) {
			db.run("PRAGMA query_only = ON;");
			execute(db, check, "Test query", collect);
			if (compare) {
				const original = new SQL.Database(snapshot);
				try {
					original.run("PRAGMA query_only = ON;");
					execute(original, check, "Test query", (before) => {
						const after = results.find((item) => item.label === before.label);
						if (after) after.before = before;
					});
				} catch (error) {
					// A test can reference a table or column created by the script.
					comparisonError = error.message;
				} finally {
					original.close();
				}
			}
		}
		return { statements, changes, results, omitted, comparisonError };
	} finally {
		db.close();
	}
}
