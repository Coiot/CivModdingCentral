import { mergeDdsHistory, ddsSqlConflicts } from "./ddsSql.js";

// One-shot local handoffs. The URL fragment contains only a random key.
// The receiver consumes the record in one read/write transaction. On the next
// send, clear abandoned records (for example, when a tab closed during load).
const STORE = "transfers";
const TTL = 10 * 60 * 1000;

async function transfer(operation) {
	const db = await new Promise((resolve, reject) => {
		const request = indexedDB.open("cmc-dds-handoffs", 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onerror = () => reject(request.error);
		request.onsuccess = () => resolve(request.result);
	});
	try {
		return await new Promise((resolve, reject) => {
			const tx = db.transaction(STORE, "readwrite");
			const request = operation(tx.objectStore(STORE));
			tx.oncomplete = () => resolve(request.result);
			tx.onabort = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

async function send(kind, destination, prepare, newTab = false) {
	// Open during the click, before even starting an asynchronous icon render.
	const target = newTab ? window.open("", "_blank") : window;
	if (!target) throw new Error("Allow this site to open a new tab, then try again.");
	if (newTab) target.opener = null;
	let data;
	try {
		data = await prepare();
	} catch (error) {
		if (newTab) target.close();
		throw error;
	}
	try {
		const now = Date.now();
		const key = now + "-" + crypto.getRandomValues(new Uint32Array(4)).join("-");
		await transfer(store => {
			store.delete(IDBKeyRange.upperBound(String(now - TTL)));
			return store.put(data, key + kind);
		});
		const url = destination + "#dds-" + kind + "=" + key;
		if (newTab) target.location.replace(url);
		else target.location.assign(url);
	} catch {
		if (newTab) target.close();
		throw new Error("Couldn’t transfer the artwork. Check available browser storage and try again.");
	}
}

async function take(kind) {
	const prefix = "#dds-" + kind + "=";
	if (!window.location.hash.startsWith(prefix)) return null;
	const key = window.location.hash.slice(prefix.length);
	window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
	if (/^\d{13}(-\d+){4}$/.test(key) && Date.now() - Number(key.slice(0, 13)) < TTL) {
		const result = await transfer(store => {
			const request = store.get(key + kind);
			store.delete(key + kind);
			return request;
		});
		if (result) return result;
	}
	throw new Error("This local transfer has expired or already opened. Send it again from the original tool.");
}

// WebKit can reject File/Blob writes in private browsing. Store the PNG
// bytes directly and reconstruct a File only in the destination tab.
function pngFile(bytes, filename) {
	return new File([bytes], filename, { type: "image/png" });
}

async function encodeIcons(renderFiles, name) {
	const { icon, alpha } = await renderFiles();
	return { icon: await icon.arrayBuffer(), alpha: await alpha.arrayBuffer(), name };
}

export function openDdsConverter(renderFiles, name, newTab = false) {
	return send("icons", "/dds-converter", () => encodeIcons(renderFiles, name), newTab);
}

export function openIconPreview(renderFiles, name, primaryColor, iconColor, composite) {
	const screenId = "select-civilization";
	return send("preview", "/ui-screen-viewer?screen=" + screenId, async () => ({
		...await encodeIcons(renderFiles, name), screenId, primaryColor, iconColor, composite,
	}), true);
}

export async function readDdsImport() {
	const item = await take("icons");
	if (!item) return null;
	const { name, icon, alpha } = item;
	return [
		{ file: pngFile(icon, name + "_Icon.png"), workflow: "icon_bundle", preset: "civs", cols: 1, rows: 1, name },
		{ file: pngFile(alpha, name + "_Alpha.png"), workflow: "civ_alpha_bundle", cols: 1, rows: 1, name },
	];
}

const screens = {
	"diplo-wide": ["diplomacy", "leaderArtUrl"],
	"map-load": ["game-setup", "mapArtUrl"],
	"dom-standard": ["dawn-of-man", "dawnArtUrl"],
	"wonder-splash": ["wonder-completion", "wonderArtUrl"],
};
const icons = {
	units: ["combat-unit", "unitArtUrl"],
	techs: ["technology-tree", "technologyArtUrl"],
	buildings: ["select-civilization", "buildingArtUrl"],
	civs: ["select-civilization", "iconUrl"],
	leaders: ["select-civilization", "leaderPortraitUrl"],
};
const strategic = {
	"unit-sv": ["strategic-map", "strategicUnitUrl"],
	"improvement-sv": ["strategic-map", "strategicImprovementUrl"],
};
const alpha = {
	unit_alpha_bundle: ["combat-unit", "unitFlagUrl"],
	civ_alpha_bundle: ["select-civilization", "alphaIconUrl"],
	religion_alpha_bundle: ["religion-selection", "religionArtUrl"],
};

// A whole multi-cell sheet is never an individual icon.
export function ddsPreviewTarget(workflow, presetId, cols = 1, rows = 1) {
	let target;
	if (workflow === "screen") target = screens[presetId];
	else if (workflow === "sv") target = strategic[presetId];
	else if (workflow === "icon_sheet") target = icons[presetId];
	else if (Number(cols) === 1 && Number(rows) === 1) {
		target = workflow === "icon_bundle" ? icons[presetId] : alpha[workflow];
	}
	if (!Array.isArray(target)) return null;
	return { screenId: target[0], fieldKey: target[1] };
}

export function openScreenPreview(file, screenId, fieldKey) {
	return send("preview", "/ui-screen-viewer?screen=" + encodeURIComponent(screenId), async () => ({
		bytes: await file.arrayBuffer(), name: file.name, screenId, fieldKey,
	}), true);
}

export function openReligionPreview({ alphaSheet }, { name, alphaIndex }) {
	const screenId = "religion-selection";
	return send("preview", "/ui-screen-viewer?screen=" + screenId, async () => {
		// The catalog sheet uses its own cell order, independent of the game atlas.
		const sheet = new Image();
		sheet.src = alphaSheet.url;
		await sheet.decode();
		const cell = document.createElement("canvas");
		const width = cell.width = sheet.naturalWidth / alphaSheet.columns;
		const height = cell.height = sheet.naturalHeight / alphaSheet.rows;
		const x = alphaIndex % alphaSheet.columns, y = Math.floor(alphaIndex / alphaSheet.columns);
		cell.getContext("2d").drawImage(sheet, x * width, y * height, width, height, 0, 0, width, height);
		return { screenId, name, fieldKey: "religionArtUrl", religionName: name, dataUrl: cell.toDataURL() };
	}, true);
}

function pngUrl(bytes, name) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(pngFile(bytes, name));
	});
}

export async function readScreenImport() {
	const item = await take("preview");
	if (!item) return null;
	if (item.religionName && item.fieldKey === "religionArtUrl") return item;
	const { name, screenId, fieldKey } = item;
	if (item.icon && item.alpha) {
		const [dataUrl, alphaDataUrl] = await Promise.all([pngUrl(item.icon, name), pngUrl(item.alpha, name)]);
		return { name, screenId, fieldKey: "iconUrl", dataUrl, alphaDataUrl,
			primaryColor: item.primaryColor, iconColor: item.iconColor, composite: item.composite };
	}
	return { name, screenId, fieldKey, dataUrl: await pngUrl(item.bytes, name) };
}

// A painted tile takes priority over an emblem in the helper. Clear that
// slot only when the caller explicitly requests the player-color composite.
export function screenImportPatch(item) {
	if (item.religionName) return { religionArtUrl: item.dataUrl, religionName: item.religionName };
	if (item.alphaDataUrl) {
		return {
			iconUrl: item.composite ? "" : item.dataUrl, alphaIconUrl: item.alphaDataUrl,
			primaryColor: item.primaryColor, iconColor: item.iconColor,
		};
	}
	if (item.fieldKey === "alphaIconUrl") return { iconUrl: "", alphaIconUrl: item.dataUrl };
	return { [item.fieldKey]: item.dataUrl };
}

export async function openArtGenerator(rows) {
	if (!rows.length) throw new Error("Choose an atlas export to send to Art + Audio.");
	const [conflict] = ddsSqlConflicts(rows, []);
	if (conflict) throw new Error(`Resolve the ${conflict.atlas} ${conflict.iconSize} px conflict before sending to Art + Audio.`);
	const entries = mergeDdsHistory([], rows);
	if (entries.length !== rows.length) throw new Error("One or more atlas rows are incomplete.");
	return send("art", "/template-generators?generator=art-audio-setup", () => entries, true);
}

export const readArtImport = () => take("art");
