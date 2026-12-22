import { pickEntries, dropEntries } from "../publishing/files.js";
import { desktop } from "../publishing/session.js";
import { readDoctorFile, isDoctorLog, normalizeDoctorPath } from "../utils/modDoctorInput.js";
import { workerJob } from "./workerJob.js";
import { readArchive } from "./archive.js";
import { inspectManifest, addManifestIssue } from "./manifest.js";
import { buildFindings } from "./findings.js";

export const emptyInput = () => ({project:null, logs:[]});
export const hasInput = input => !!input.project || !!input.logs.length;
export const basename = path => path.split(/[\\/]/).at(-1);
export const logNames = ["Database.log","xml.log","Lua.log","Modding.log","stopwatch.log"];

function folderSource(folder) {
	return {kind:"folder",name:folder.name,entries:folder.entries,handle:folder.handle};
}
export function handoffInput(project) {
	const source=project.archivePath ?
		{kind:"package",path:project.archivePath,name:basename(project.archivePath)} :
		folderSource({name:project.name || "Mod", entries:project.entries.filter((_,i)=>!project.excluded?.has(i))});
	return {project:source,logs:[],from:project.from};
}
export function mergeFiles(input, files, kind, handles=[]) {
	const list=Array.from(files);
	if (!list.length) return input;
	if (kind==="folder") return {project:folderSource(pickEntries(list)),logs:input.logs};
	if (kind==="package") {
		if (list.length!==1 || !/\.civ5mod$/i.test(list[0].name)) throw new Error("Select one .civ5mod package.");
		return {project:{kind:"package",file:list[0],name:list[0].name,handle:handles[0]},logs:input.logs};
	}
	const logs=new Map(input.logs.map(log=>[log.file.name.toLowerCase(),log]));
	for (const [i,file] of list.entries()) {
		if (!isDoctorLog(file.name)) throw new Error(file.name+" is not a supported game log. Choose "+logNames.join(", ")+".");
		logs.set(file.name.toLowerCase(),{file,handle:handles[i]});
	}
	return {...input,logs:[...logs.values()]};
}

async function readDirectory(handle,signal,progress) {
	const entries=[];
	async function visit(node,prefix) {
		for await (const child of node.values()) {
			signal.throwIfAborted();
			if ([".git",".svn","__MACOSX"].includes(child.name)) continue;
			if (child.kind==="directory") await visit(child,prefix+child.name+"/");
			else {
				if (!(entries.length%50)) progress({message:"Files indexed so far — "+entries.length+" files"});
				entries.push({file:await child.getFile(),path:prefix+child.name});
			}
		}
	}
	await visit(handle,"");
	return folderSource({name:handle.name,entries,handle});
}

// Keep directory/file handles when available. This lets Rescan see changes on
// disk without asking again. Other browsers receive ordinary File snapshots.
export function canPick(kind) {
	return kind==="folder" ? typeof window.showDirectoryPicker==="function" : typeof window.showOpenFilePicker==="function";
}
export async function chooseSource(kind,input,signal,progress) {
	if (kind==="folder") {
		const handle=await window.showDirectoryPicker({mode:"read"});
		return {project:await readDirectory(handle,signal,progress),logs:input.logs};
	}
	const handles=await window.showOpenFilePicker({
		multiple:kind==="logs",
		types:[kind==="logs" ? {description:"Civ V logs",accept:{"text/plain":[".log"]}} :
			{description:"Civ V package",accept:{"application/octet-stream":[".civ5mod"]}}],
	});
	return mergeFiles(input,await Promise.all(handles.map(handle=>handle.getFile())),kind,handles);
}
export async function dropSource(transfer,input,signal,progress) {
	// Drag items must be accessed synchronously during drop.
	const nodes=Array.from(transfer.items || []).filter(i=>i.kind==="file");
	if (nodes.length && nodes.every(node=>node.getAsFileSystemHandle && node.webkitGetAsEntry?.())) {
		const handles=await Promise.all(nodes.map(node=>node.getAsFileSystemHandle()));
		let next=input;
		const dirs=handles.filter(h=>h?.kind==="directory");
		const packages=handles.filter(h=>h?.kind==="file" && /\.civ5mod$/i.test(h.name));
		if (dirs.length+packages.length>1) throw new Error("Drop one mod folder or one package at a time.");
		if (dirs.length) next={project:await readDirectory(dirs[0],signal,progress),logs:input.logs};
		if (packages.length) next=mergeFiles(input,[await packages[0].getFile()],"package",packages);
		const logs=handles.filter(h=>h?.kind==="file" && !packages.includes(h));
		if (logs.length) next=mergeFiles(next,await Promise.all(logs.map(h=>h.getFile())),"logs",logs);
		if (next!==input) return next;
		throw new Error("Choose the original files from disk.");
	}
	const isDir=nodes.length===1 && nodes[0].webkitGetAsEntry?.()?.isDirectory;
	const source=await dropEntries(transfer);
	if (!source.entries.length) throw new Error("No files found. Choose a mod folder, package or logs.");
	if (isDir || source.entries.some(e=>e.path.includes("/"))) return {project:folderSource(source),logs:input.logs};
	const files=source.entries.map(e=>e.file);
	const packages=files.filter(file=>/\.civ5mod$/i.test(file.name));
	const next=packages.length ? mergeFiles(input,packages,"package") : input;
	return mergeFiles(next,files.filter(file=>!packages.includes(file)),"logs");
}

export async function refreshInput(input,signal,progress) {
	let project=input.project;
	if (project?.kind==="folder" && project.handle) project=await readDirectory(project.handle,signal,progress);
	else if (project?.handle) project={...project,file:await project.handle.getFile()};
	const logs=await Promise.all(input.logs.map(async log=>log.handle ? {...log,file:await log.handle.getFile()} : log));
	return {...input,project,logs};
}

export async function scan(input,signal,progress) {
	const {project,logs}=input;
	const records=[],notices=[],sources=new Map();
	const selectedLogs=new Set(logs.map(({file})=>file.name.toLowerCase()));
	const folderName=project?.kind==="folder" ? project.name : "";
	const ignored=path=>isDoctorLog(path) && selectedLogs.has(basename(path).toLowerCase());
	if (project?.kind==="package") {
		const archive=await readArchive(project,signal,progress);
		records.push(...archive.records.filter(record=>!ignored(record.path)));
		notices.push(...archive.notices);
	}
	const entries=folderName ? project.entries.filter(e=>!ignored(e.path)).map(e=>({path:folderName+"/"+e.path,file:e.file})) : [];
	entries.push(...logs.map(({file})=>({path:file.name,file})));
	for (const [i,{path,file}] of entries.entries()) {
		signal.throwIfAborted();
		if (!(i%25) || i===entries.length-1) {
			progress({message:"Reading files",value:i+1,total:entries.length});
			await new Promise(resolve=>setTimeout(resolve,0));
		}
		const recordPath=normalizeDoctorPath(path);
		const result=await readDoctorFile(file,recordPath);
		if (!result) continue;
		records.push(result.record);
		if (result.notice) notices.push(result.notice);
		if (desktop && desktop.filePath(file)) sources.set(recordPath,file);
	}
	if (folderName && records.some(r=>/\.(sql|xml|lua)$/i.test(r.path)) && !records.some(r=>/\.modinfo$/i.test(r.path))) notices.push("No .modinfo found. File registration and load order could not be checked.");
	if (project?.kind!=="package" && !records.some(r=>typeof r.text==="string" && (isDoctorLog(r.path) || /\.(modinfo|sql|xml|lua)$/i.test(r.path)))) {
		throw new Error("No readable mod files or supported game logs found. Choose the folder containing your .modinfo file.");
	}
	signal.throwIfAborted();
	progress({message:"Analyzing "+records.length+" files…"});
	const worker=new Worker(new URL("../workers/mod-doctor.worker.js",import.meta.url),{type:"module"});
	const {analysis}=await workerJob(worker,{type:"analyze",records},signal,progress);
	if (project?.kind==="package") addManifestIssue(analysis,inspectManifest(records).issue);
	const findings=buildFindings(analysis,folderName);
	return {
		input, folderName, projectName:project?.name || "Game logs", records, sources, analysis, findings,
		scannedTextFileCount:records.filter(r=>typeof r.text==="string").length,skippedFiles:notices,
	};
}

