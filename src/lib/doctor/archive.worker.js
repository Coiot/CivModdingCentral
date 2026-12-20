// A new worker and in-memory filesystem for each scan. Inventory binary assets,
// then decompress only the bounded set of files that the analyzer reads.
import moduleUrl from "../vendor/7zip/7zr.mjs?url";
import wasmUrl from "../vendor/7zip/7zr.wasm?url";
import { isTextLikeDoctorFile, normalizeDoctorPath } from "../utils/modDoctorInput.js";

const MiB = 1024 * 1024;
const status = message => self.postMessage({type:"status",message});

async function read(file) {
	if (!file?.size || file.size > 256*MiB) throw new Error("Choose a nonempty package up to 256 MB, or scan its source folder.");
	status("Reading package inventory…");
	const lines=[];
	let bytes=0;
	const { default: SevenZip } = await import(/* @vite-ignore */ moduleUrl);
	const zip = await SevenZip({
		locateFile:()=>wasmUrl, noInitialRun:true,
		print(line) {
			bytes+=line.length+1;
			if (bytes>5*MiB) throw new Error("The package inventory is too large. Scan the source folder instead.");
			lines.push(line);
		},
		printErr() {},
	});
	const { FS }=zip;
	FS.writeFile("/mod.7z",new Uint8Array(await file.arrayBuffer()));
	const result=zip.callMain(["l","-t7z","-slt","-ba","-bsp0","-sccUTF-8","/mod.7z"]);
	if (result) throw new Error("This package could not be opened as a Civ V archive. Try the source folder.");
	const records=[], selected=[], notices=[], paths=new Set();
	let total=0;
	for (const block of lines.join("\n").trim().split(/\r?\n\r?\n/)) {
		const fields=new Map(block.split(/\r?\n/).map(line=>{
			const i=line.indexOf(" = ");
			return [line.slice(0,i),line.slice(i+3)];
		}));
		const raw=fields.get("Path");
		if (!raw || fields.get("Folder")==="+" || fields.get("Attributes")?.startsWith("D")) continue;
		const path=normalizeDoctorPath(raw);
		const size=Number(fields.get("Size"));
		if (raw!==path || /(^|\/)\.\.(\/|$)|^@|[:\r\n\0]/.test(raw) || paths.has(path) ||
			fields.get("Encrypted")==="+" || /(?:^|\s)l[rwx-]{9}/.test(fields.get("Attributes")||"") ||
			fields.get("Symbolic Link") || fields.get("Hard Link") || !Number.isSafeInteger(size) || size<0) {
			throw new Error("The archive contains encrypted, ambiguous or unsupported entries. Choose the mod folder.");
		}
		paths.add(path);
		const entry={path,size};
		records.push(entry);
		if (!isTextLikeDoctorFile(path)) continue;
		if (size>2*MiB || total+size>24*MiB) {
			notices.push(path+" · Contents skipped due to the package scan limits.");
			continue;
		}
		total+=size;
		selected.push(entry);
	}
	if (!records.length) throw new Error("This package is empty. Choose a folder or a different package.");
	if (!selected.length) return {records,notices};
	status("Reading "+selected.length+" text files from the package…");
	FS.writeFile("/selection",selected.map(entry=>entry.path).join("\n"));
	if (zip.callMain(["x","-t7z","-bsp0","-y","-o/read","-spd","-scsUTF-8","/mod.7z","@/selection"])) throw new Error("Could not read the files inside this package.");
	const decoder=new TextDecoder();
	for (const entry of selected) {
		const data=FS.readFile("/read/"+entry.path);
		if (entry.size!==data.byteLength) throw new Error("The package contents did not match its inventory.");
		entry.text=decoder.decode(data);
	}
	return {records,notices};
}

self.onmessage=async ({data})=>{
	try { self.postMessage({type:"result",archive:await read(data.file)}); }
	catch(error){ self.postMessage({type:"error",message:error?.message || "Could not open this package."}); }
};

