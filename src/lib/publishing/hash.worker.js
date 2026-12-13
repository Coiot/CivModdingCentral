import { md5HexBytes } from "../civ5mod/modinfo.js";

self.onmessage = async ({data: entries}) => {
	const hashes = [];
	for (const {path, file} of entries) {
		try {
			hashes.push([path, md5HexBytes(new Uint8Array(await file.arrayBuffer()))]);
		} catch {
			self.postMessage({error: "Cannot read " + path + ". Choose the folder again to refresh the file."});
			return;
		}
		if (hashes.length === 1 || !(hashes.length % 10) || hashes.length === entries.length) {
			self.postMessage({done: hashes.length, path});
		}
	}
	self.postMessage({hashes});
};
