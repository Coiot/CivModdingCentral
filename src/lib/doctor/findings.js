import { indexFindings, compareDoctorFindings } from "../utils/modDoctorCompare.js";
import { isDoctorLog } from "../utils/modDoctorInput.js";
import schema from "./schema.json" with { type:"json" };

const tables = Object.keys(schema);
const name = path => path?.split("/").pop() || "";
export const severityNames = ["Error","Warning","Note"];
export const changes = ["New","Still present","Resolved"];
const unique = values => [...new Set(values.filter(Boolean))];

// Only offer a spelling change for one clear, nearby stock identifier. A
// dependency can introduce perfectly valid identifiers outside the index.
function nearest(word, candidates) {
	if (!word || word.length < 4 || word.length > 80 || !candidates) return "";
	const a = word.toLowerCase();
	const limit = a.length < 8 ? 1 : 2;
	let match = "", best = limit + 1;
	for (const candidate of candidates) {
		const b = candidate.toLowerCase();
		if (a === b) return "";
		if (Math.abs(a.length - b.length) > limit) continue;
		let row = Array.from({length:b.length + 1}, (_,i) => i);
		for (let i=1; i<=a.length; i++) {
			const next = [i];
			for (let j=1; j<=b.length; j++) next[j] = Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]!==b[j-1]));
			row = next;
		}
		const score = row[b.length];
		if (score < best) { match = candidate; best = score; }
		else if (score === best) match = "";
	}
	return match;
}

export const stockTableSuggestion = table => nearest(table,tables);

const help = {
	"Missing file":["The manifest names a file outside the scanned inventory.","Restore it or update the path in Files. Check spelling, capitalization and the folder you selected."],
	"Unwired file":["Civ V may never load this file.","If it belongs in the release, list it in Files and register its loading action."],
	"Listed only":["Listing a file does not guarantee the game runs it.","Check its action in .modinfo. A reference file can stay listed without an action."],
	"Lua binding":["The script may have no way to start.","Check for an entry point or an include from a script that runs."],
	"Load order":["A file may read data before another file creates it.","In Actions, move files that supply required rows above the files that use them."],
	"Package manifest":["The game needs a single valid manifest in the package root."],
	"Manifest wiring":["A file may load in the wrong context or run twice.","Review the action, import flag and entry point for this file."],
	"Art or audio":["The game may display missing artwork or fail to play a sound.","Verify the referenced identifier, asset path and dependencies before adding a definition."],
	"Data override":["The change can affect every row, including rows added by other mods.","If this is intentional, keep it. Otherwise narrow the selection with a WHERE condition."],
	"Unconfirmed text":["Players might see a text key in place of a translated name.","Look for a definition in required mods before adding a localization row."],
	"Duplicate type":["The database may reject the second definition.","Compare the rows. Keep a single definition or update the existing row."],
	"Package collision":["Enabling these packages together may create duplicate rows.","Compare their definitions and check whether both packages should be active."],
	"Compatibility":["Compatibility code may depend on another mod.","Check whether this is an optional integration or a required dependency."],
	DLL:["This mod references a DLL feature.","Verify which DLL supplies it and whether the mod works without it."],
	"Missing table":["This SQL statement could not run because the table was unavailable."],
	"Missing column":["The statement uses a column that the active database does not have."],
	"Constraint failure":["The database rejected a row that violates a constraint."],
	"Invalid reference":["A row refers to a key that could not be found."],
	"Lua runtime error":["The Lua function may stop before completing its work."],
	Log:["The game reported this during the run. Check a run without the mod before attributing it to the project."],
};

function describe(group, extra) {
	const { id, category, items } = group;
	const item = items[0];
	const log = category === "Log";
	const path = item.logPath || item.locations?.[0]?.path || item.path || item.entries?.[0]?.path || "";
	const logDetails = log ? extra.get(item.logName+"|"+item.groupKey) : null;
	const table = item.table || item.entries?.[0]?.table || item.excerpt?.match(/constraint failed:\s*(\w+)\./i)?.[1] || "";
	const column = item.kind==="Missing column" ? item.title.split(/[:.]/).at(-1).trim() : "";
	const atlas = item.summary?.match(/^Icon atlas (\w+)/i)?.[1];
	const token = item.key || item.type || column || atlas || (item.kind==="XML override" && "<"+item.action) || (item.excerpt?.match(/(?:call method|method|field)\s+['"](\w+)['"]/i)?.[1]) || item.excerpt?.match(/Invalid Reference on [\w.]+\s+-\s+"([^"]+)"/i)?.[1] ||
		(category==="Missing file" ? name(item.path) : table || item.fileHint || "");
	const why = help[item.kind] || help[category];
	let title = item.title || item.summary || category;
	let level = ({high:"Error",medium:"Warning",low:"Note"})[item.severity] || "Warning";
	let evidence = item.copy || item.detail || "";
	let certainty = "Check required";
	const tags = [];
	const tools = [];
	const builder = (label, section) => tools.push({ label, section, href:"/modinfo-builder?section="+section });
	const schemaLink = t => {
		if (t && /^[A-Za-z_]\w*$/.test(t)) tools.push({label:t+" columns",href:"/schema-browser?"+new URLSearchParams({table:t,tab:"columns"})});
	};
	if (log) {
		certainty = "Game log";
		tags.push("Logs");
		if (logDetails) { tags.push("Art"); evidence = logDetails.detail; }
		if (/Lua/i.test(item.logName+item.kind)) {
			tags.push("Lua");
			const event = item.excerpt.match(/\bGameEvents\.(\w+)/)?.[1];
			const method = item.excerpt.match(/(?:call method|field|method)\s+['"](\w+)['"]/i)?.[1];
			const params = new URLSearchParams({dataset:event ? "game-events" : "methods",mode:"names"});
			if (event || method) params.set("q",event || method);
			tools.push({label:"Lua API Explorer",href:"/lua-api-explorer?"+params});
		}
		if (/xml/i.test(item.logName)) tags.push("XML");
		if (/database/i.test(item.logName) || table) tags.push("SQL");
		if (/modding/i.test(item.logName)) tags.push(".modinfo");
		if (item.kind==="Missing table") builder("Check load order","actions");
		if (item.kind==="Missing entry") tags.push("Art");
		if (item.kind==="Invalid reference") schemaLink(item.excerpt.match(/does not exist in\s+(\w+)/i)?.[1]);
	} else if (category==="Duplicate type" || category==="Package collision") {
		title = category + " · " + item.type;
		evidence = item.summary || [table, item.packageNames?.join(", ")].filter(Boolean).join(" · ");
		certainty = "Definitions found";
	} else if (category==="Unconfirmed text") {
		title = "Verify " + item.key;
		tags.push("Text");
	} else if (category==="Data override") {
		level = "Warning";
		title = item.action && table ? item.action+" affects every row in "+table : item.summary;
		certainty = "Unfiltered statement";
		tools.push({label:"Pattern Library", href:"/pattern-library?pattern=sql-merge-delete-pattern"});
	} else if (category==="Art or audio") {
		tags.push("Art");
		if (atlas) { title = "Verify icon atlas " + atlas; evidence = item.summary; }
		if (item.locations?.length) certainty = "Matching keys";
	} else if (category==="Compatibility" || category==="DLL") {
		tags.push("Compatibility");
		builder("Check dependencies","dependencies");
	} else {
		tags.push(".modinfo");
		if (item.kind==="Package manifest") {
			certainty = "Package structure";
			builder("Check manifest","source");
		} else if (category==="Missing file") {
			title = "Missing file · " + name(path);
			certainty = "Absent from scan";
			level = "Error";
			builder("Check files","files");
		} else if (category==="Lua binding" || /\.lua$/i.test(path) && ["Listed only","Unwired file"].includes(category)) {
			builder("Check entry points","entry-points");
		} else if (/imported into VFS|not imported/i.test(title)) builder("Check files","files");
		else builder("Check actions","actions");
		if (category==="Unwired file") {
			title="No manifest reference for "+name(path);
			builder("Check files","files");
		}
		if (category==="Listed only") title="No load action for "+name(path);
		if (category==="Lua binding") title="Check how "+name(path)+" starts";
		if (item.locations?.length) certainty = "Manifest evidence";
	}
	const extension = path.split(".").at(-1).toLowerCase();
	if (["lua","sql","xml"].includes(extension)) tags.push(extension==="lua" ? "Lua" : extension.toUpperCase());
	if (/\.dds$/i.test(path) || atlas || /Strategic view/i.test(title)) {
		tags.push("Art");
		const workflow = /strategic|_sv\b/i.test(title) ? "sv"
			: /alpha|unit.?flag/i.test(title) ? (/religion/i.test(title) ? "religion_alpha_bundle" : /unit/i.test(title) ? "unit_alpha_bundle" : "civ_alpha_bundle")
			: /leader.?scene|diplo/i.test(title) ? "screen&preset=diplo-wide"
			: /wonder|splash/i.test(title) ? "screen&preset=wonder-splash"
			: /dawn.?of.?man|load.?screen/i.test(title) ? "screen&preset=dom-standard"
			: /icon|atlas/i.test(title) ? "icon_bundle" : "ui";
		tools.push({label:"DDS Converter",href:"/dds-converter?workflow="+workflow});
	}
	if (table) schemaLink(item.kind==="Missing table" ? stockTableSuggestion(table) || table : table);
	if (log && !tools.length) tools.push({label:"Log troubleshooting",href:"/pattern-library?pattern=log-debug-triage"});
	const paths = unique([path,item.path,...items.flatMap(entry => [
		...(entry.relatedPaths||[]),...(entry.locations||[]).map(s=>s.path),...(entry.entries||[]).map(s=>s.path),
	])]);
	const count = items.reduce((n,entry)=>n+(entry.count || entry.locations?.length || entry.entries?.length || 1),0);
	const line = item.lineNumber || item.locations?.[0]?.line || item.line;
	const advice = unique([item.kind==="XML override" && "Check the affected rows. Use a <Where> filter inside the XML block to limit the change.",item.advice,...(item.nextSteps||[]), item.kind!=="XML override" && !item.advice && !item.nextSteps && why[1]]);
	const search = [title,category,item.kind,item.summary,item.packageName,item.excerpt,token,table,...paths,...tags].join(" ").toLowerCase();
	return { id, category, title, level, evidence, certainty, tags:unique(tags), path, line, paths, count, log, why:why[0], advice, tools,
		table, column, token, items, partial:item.partialLog, search };
}

export function buildFindings(analysis, folder = "") {
	const extra = new Map(analysis.compatibility.artAudioIssues.filter(entry=>entry.sourceLog).map(entry=>[entry.sourceLog+"|"+entry.sourceGroup,entry]));
	const rows = [...indexFindings(analysis,folder).values()].map(group=>describe(group,extra));
	return rows.sort((a,b)=>severityNames.indexOf(a.level)-severityNames.indexOf(b.level) || Number(b.log)-Number(a.log) || b.count-a.count);
}

export function comparisonFor(baseline,current) {
	if (!baseline || !current) return null;
	const partial = new Set([...baseline.records,...current.records]
		.filter(r=>isDoctorLog(r.path) && (r.partialLog || typeof r.text!=="string")).map(r=>name(r.path).toLowerCase()));
	const incompleteProject = [baseline,current].some(scan=>scan.records.some(r=>/\.(sql|lua|xml|modinfo)$/i.test(r.path) && typeof r.text!=="string"));
	const result = compareDoctorFindings(baseline.analysis,current.analysis,baseline.folderName,current.folderName,partial,incompleteProject);
	const rows = [];
	for (const item of [...current.findings,...baseline.findings.filter(row=>result.states.get(row.id)==="Resolved")]) {
		const change = result.states.get(item.id);
		if (change) rows.push({...item,change});
	}
	return {...result,rows};
}

export function suggestionFor(row) {
	const item = row.items[0];
	let value = "";
	if (item.kind==="Missing table") value = stockTableSuggestion(row.table);
	if (item.kind==="Missing column") value = nearest(row.column,schema[tables.find(t=>t.toLowerCase()===row.table.toLowerCase())]);
	if (value) return { label:"Possible stock spelling", value, from:row.token };
	return null;
}

export const location = (path,line,partial) => path+(line ? (partial ? " · tail line " : " · line ")+line : "");
export function matchingRows(rows, filters) {
	const query = filters.query.trim().toLowerCase();
	return rows.filter(row=>(!filters.group || row.change===filters.group || row.level===filters.group) &&
		(!filters.type || row.tags.includes(filters.type)) && (!query || row.search.includes(query)) &&
		(!filters.hideReviewed || !filters.reviewed.has(row.id)));
}

