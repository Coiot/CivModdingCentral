import { isDoctorLog } from "../utils/modDoctorInput.js";
import { location, suggestionFor } from "./findings.js";

function language(path) {
	if (/\.sql$/i.test(path)) return "SQL";
	if (/\.lua$/i.test(path)) return "Lua";
	if (/\.(xml|modinfo)$/i.test(path)) return "XML";
	return "Log";
}
const syntax = {
	SQL:/--.*|\/\*.*?\*\/|'(?:''|[^'])*'|"[^"]*"|\b(?:ALTER|ADD|COLUMN|AND|AS|BEGIN|CREATE|DELETE|DROP|END|EXISTS|FROM|IN|INSERT|INTO|JOIN|NOT|NULL|ON|OR|REPLACE|SELECT|SET|TABLE|UPDATE|VALUES|WHERE)\b|\b\d+(?:\.\d+)?\b/gi,
	Lua:/--.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:and|do|elseif|else|end|false|for|function|if|in|local|nil|not|or|return|then|true|while)\b|\b\d+(?:\.\d+)?\b/g,
	XML:/<!--.*?-->|<\/?[\w:.-]+|\/?>|"[^"]*"|'[^']*'|[\w:.-]+(?=\s*=)/g,
	Log:/\[[\d.:]+\]|\b(?:warning|failed|error)\b/gi,
};

// Return plain text tokens for Svelte. Nothing supplied by a mod becomes HTML.
export function tokens(text, lang, highlight) {
	const parts = [];
	const needle = highlight?.toLowerCase();
	const lower = text.toLowerCase();
	const hits = [];
	if (needle) for (let pos=lower.indexOf(needle); pos>=0; pos=lower.indexOf(needle,pos+needle.length)) hits.push(pos);
	let at=0, hit=0;
	function add(end,kind) {
		while (hit<hits.length && hits[hit]<end) {
			const start=hits[hit++];
			if (start>at) parts.push({kind,text:text.slice(at,start)});
			at=start+needle.length;
			parts.push({kind:"match",text:text.slice(start,at)});
		}
		if (at<end) parts.push({kind,text:text.slice(at,end)});
		at=Math.max(at,end);
	}
	for (const match of text.matchAll(syntax[lang])) {
		add(match.index,"");
		const word=match[0];
		add(match.index+word.length,/^(--|<!--|\/\*)/.test(word)?"comment":/^['"]/.test(word)?"string":/^\d/.test(word)?"number":"keyword");
	}
	add(text.length,"");
	return parts;
}

function sourceLines(record) {
	return record.text?.split(/\r?\n/) || [];
}

export function sourceRefs(row, records) {
	const byName = new Map(records.map(record=>[record.path,record]));
	const refs=[],seen=new Set();
	function push(path,line,excerpt) {
		if (!path) return;
		const key=path+"|"+(line||0);
		if (seen.has(key)) return;
		seen.add(key);
		refs.push({path,line,excerpt,record:byName.get(path),lang:language(path)});
	}
	const first=row.items[0];
	if (row.log) {
		for (const item of row.items) for (const line of item.lines || [item.lineNumber]) push(item.logPath,line,item.excerpt);
	} else {
		for (const item of row.items) {
			for (const source of item.locations || []) push(source.path,source.line,source.excerpt);
			if (item.line) push(item.path,item.line,item.excerpt);
		}
	}
	const lookup = (path, term, all=false) => {
		const record = byName.get(path);
		if (!record?.text || !term) return false;
		const lines=sourceLines(record);
		let found=false;
		for (const [i,line] of lines.entries()) {
			if (!line.toLowerCase().includes(term.toLowerCase())) continue;
			push(path,i+1);
			found=true;
			if (!all) break;
		}
		return found;
	};
	if (["Missing file","Listed only","Load order","Lua binding","Manifest wiring"].includes(row.category)) {
		const filename = (first.path||"").split("/").at(-1);
		for (const file of records.filter(r=>/\.modinfo$/i.test(r.path))) {
			if (refs.some(r=>r.path===file.path)) continue;
			lookup(file.path,filename,true);
		}
	}
	for (const path of row.paths) {
		if (!byName.has(path) || isDoctorLog(path) || refs.some(r=>r.path===path)) continue;
		const luaLine = row.log && /\.lua$/i.test(path) && first.excerpt.match(/\.lua:(\d+)/i)?.[1];
		if (luaLine && first.fileHint && path.toLowerCase().endsWith(first.fileHint.split("/").at(-1).toLowerCase())) push(path,Number(luaLine));
		else if (!lookup(path,row.token,!!first.entries) && !lookup(path,row.table)) push(path);
	}
	// A matching string is evidence for investigation, never proof of causation.
	if (row.log && !refs.some(r=>!isDoctorLog(r.path)) && row.token?.length>=4) {
		for (const record of records) {
			if (!/\.(sql|xml|lua)$/i.test(record.path)) continue;
			if (row.column && row.table && !record.text?.toLowerCase().includes(row.table.toLowerCase())) continue;
			if (lookup(record.path,row.token)) break;
		}
	}
	return refs;
}

export function contextLines(ref, token, surrounding) {
	const lines = ref.record ? sourceLines(ref.record) : [];
	if (!ref.line || ref.line>lines.length) return ref.excerpt ? [{text:ref.excerpt,number:ref.line,main:true}] : [];
	const start=Math.max(0,ref.line-1-surrounding);
	return lines.slice(start,ref.line+surrounding).map((line,i)=>{
		const position=token ? line.toLowerCase().indexOf(token.toLowerCase()) : -1;
		const left=line.length>440 ? Math.max(0,position-160) : 0;
		const text=(left?"…":"")+line.slice(left,left+440)+(line.length>left+440?"…":"");
		return {number:start+i+1,main:start+i+1===ref.line,text};
	});
}

export function findingText(row, refs = []) {
	const suggestion=suggestionFor(row);
	const first=row.items[0];
	return [
		[row.change,row.level,row.title].filter(Boolean).join(" · "),
		location(row.path,row.line,row.partial), row.count>1 && row.count+" occurrences",
		row.evidence, first.excerpt, row.why,
		...refs.filter(r=>r.path!==row.path || r.line!==row.line).map(r=>location(r.path,r.line,r.record?.partialLog)),
		suggestion && "Possible stock spelling · "+suggestion.from+" → "+suggestion.value,
		...row.advice,
	].filter(Boolean).join("\n");
}

