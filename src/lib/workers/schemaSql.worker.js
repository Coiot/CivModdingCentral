import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import ddl from "../data/civ-schema.sql?raw";
import { buildSchemaDatabase, runSchemaSql } from "../utils/schemaSql.js";

self.onmessage = async ({ data }) => {
	try {
		const SQL = await initSqlJs({ locateFile: () => wasmUrl });
		const snapshot = buildSchemaDatabase(SQL, ddl, data.tables, data.setup);
		self.postMessage({ running: true });
		self.postMessage({ result: runSchemaSql(SQL, snapshot, data.script, data.check, data.compare) });
	} catch (error) {
		self.postMessage({ error: error.message || String(error) });
	}
};
