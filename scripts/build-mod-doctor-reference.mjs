// Refresh after rebuilding the stock schema or English text index.
import { readFile, writeFile } from "node:fs/promises";

const data = new URL("../src/lib/data/", import.meta.url);
const read = async (name) => JSON.parse(await readFile(new URL(name, data), "utf8"));
const texts = await read("civ-text-en-us.json");
const schema = await read("civ-schema.json");
const columns = Object.fromEntries(schema.tables.map(({ name, columns }) => [name, columns.map(col => col.name)]));
await writeFile(new URL("../doctor/schema.json", data), JSON.stringify(columns) + "\n");
const atlasTable = schema.tables.find((table) => table.name === "IconTextureAtlases");
const reference = {
	textKeys: Object.keys(texts).sort(),
	atlases: [...new Set(atlasTable.rows.map((row) => row.Atlas))].sort(),
};
await writeFile(new URL("mod-doctor-stock.json", data), JSON.stringify(reference, null, 2) + "\n");
