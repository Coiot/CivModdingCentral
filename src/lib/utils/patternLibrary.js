import { referenceSlug } from "./siteLinks.js";

export const patternCategories = {
	"core-data": "Core Data",
	"state-safety": "State & Safety",
	"rewards-feedback": "Rewards & Feedback",
	"units-promotions": "Units & Promotions",
	"city-event-hooks": "Cities & Event Hooks",
	"map-targeting": "Map & Targeting",
	"shared-helpers": "Shared Helpers",
	"setup-debug": "Setup & Debug",
};
export const languageLabels = { lua: "Lua", xml: "XML", sql: "SQL", ini: "INI", text: "Guide" };
const roles = { sql: "Database", xml: "Game text", lua: "Gameplay", ini: "Settings", text: "Guide" };
export function describeFiles(files, variants = []) {
	const shared = variants.length ? files.length - variants.length : 0;
	return files.map((file, index) => {
		const lang = file.language;
		const same = files.filter((f) => f.language === lang);
		const choice = variants[index - shared];
		const num = same.indexOf(file) + 1;
		const manifest = file.path.endsWith(".modinfo");
		const id = file.id || (manifest ? "modinfo" : lang) + (same.length > 1 && !manifest ? "-" + num : "");
		let role = roles[lang];
		if (manifest) role = "Manifest";
		else if (/ArtDefines|Art\.xml/i.test(file.path)) role = "Art";
		else if (/^(UI|Lua\/Overrides)\//.test(file.path)) role = "Interface";
		else if (lang === "lua" && same.length > 1 && !choice)
			role = file.path.includes("WarHook") ? "War" : file.path.includes("PeaceHook") ? "Peace" : num === 1 ? "Helper" : "Usage";
		else if (lang === "text" && variants.length) role = "Decision guide";
		return { ...file, id, choice: referenceSlug(choice), tab: file.tab || file.label || role, filename: file.path.split("/").pop() };
	});
}
export function fileSelection(files, params, hit) {
	const requested = params.get("file");
	const selected = files.find((f) => f.id === requested && (!f.choice || !params.get("variant") || f.choice === params.get("variant")));
	const variant =
		files.find((f) => f.choice === params.get("variant"))?.choice ||
		selected?.choice ||
		(!requested && hit?.choice) ||
		files.find((f) => f.choice)?.choice;
	const visible = variant ? [...files.filter((f) => f.choice === variant), ...files.filter((f) => !f.choice)] : files;
	return { variant, visible, file: visible.find((f) => f === selected) || (!requested && visible.find((f) => f.id === hit?.id)) || visible[0] };
}

export function indexPattern(item) {
	const files = describeFiles(item.example.files, item.variants);
	const languages = [...new Set(files.map((f) => f.language))];
	const context = [
		item.focus,
		item.when,
		item.replace,
		item.copy,
		item.example.title,
		item.example.summary,
		item.mistake,
		item.test,
		...item.deliverables,
		...item.touchpoints.flatMap((t) => [t.label, t.note, t.href]),
		...(item.variants || []),
		patternCategories[item.category],
	];
	const lines = [
		...context.map((text) => ({ text })),
		...files.flatMap((file) => [file.path, file.sourcePath, file.note, ...file.code.split("\n")].map((text) => ({ text, file }))),
	]
		.filter((line) => line.text)
		.map(({ text, file }) => ({ text: text.trim(), lower: text.toLowerCase(), file }));
	return { ...item, id: referenceSlug(item.title), languages, lines };
}
export function searchPatterns(index, query, category, language, sort) {
	const term = query.trim().toLowerCase();
	const results = [];
	for (const p of index) {
		if (category && p.category !== category) continue;
		if (language !== "all" && !p.languages.includes(language)) continue;
		const name = p.title.toLowerCase();
		const hits = term ? p.lines.filter((line) => line.lower.includes(term)) : [];
		if (term && !name.includes(term) && !hits.length) continue;
		const hit = hits.find((line) => line.file?.language === language) || hits.find((line) => line.file) || hits[0];
		const start = hit ? Math.max(0, hit.lower.indexOf(term) - 16) : 0;
		const context = hit && !name.includes(term) ? (start ? "…" : "") + hit.text.slice(start, start + Math.max(65, term.length + 22)) : "";
		results.push({
			pattern: p,
			hit: hit?.file || p.lines.find((l) => l.file?.language === language)?.file,
			context,
			rank: !term ? 0 : name === term ? 0 : name.startsWith(term) ? 1 : name.includes(term) ? 2 : hits.some((h) => !h.file) ? 3 : 4,
		});
	}
	if (sort === "name") results.sort((a, b) => a.pattern.title.localeCompare(b.pattern.title));
	else results.sort((a, b) => a.rank - b.rank);
	return results;
}
