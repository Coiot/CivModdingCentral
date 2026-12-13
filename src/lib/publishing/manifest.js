export const DEFAULT_PROPERTIES = {
	name: "",
	stability: "Alpha",
	teaser: "",
	description: "",
	authors: "",
	hideSetupGame: "0",
	affectsSavedGames: "1",
	minCompatibleSaveVersion: "0",
	supportsSinglePlayer: true,
	supportsMultiplayer: true,
	supportsHotSeat: true,
	supportsMac: true,
	reloadAudioSystem: false,
	reloadLandmarkSystem: false,
	reloadStrategicViewSystem: false,
	reloadUnitSystem: false,
};

export const STABILITY_OPTIONS = ["Experimental", "Alpha", "Beta", "Stable"];
export const CIV5_COLOR_OPTIONS = [
	"COLOR_ADVISOR_HIGHLIGHT_TEXT",
	"COLOR_ALT_HIGHLIGHT_TEXT",
	"COLOR_BLACK",
	"COLOR_BLUE",
	"COLOR_BROWN_TEXT",
	"COLOR_BUILDING_TEXT",
	"COLOR_CITY_BLUE",
	"COLOR_CITY_BROWN",
	"COLOR_CITY_GREEN",
	"COLOR_CITY_GREY",
	"COLOR_CULTURE_STORED",
	"COLOR_CYAN",
	"COLOR_DARK_GREY",
	"COLOR_FONT_GREEN",
	"COLOR_FONT_RED",
	"COLOR_GREAT_PEOPLE_STORED",
	"COLOR_GREEN",
	"COLOR_GREY",
	"COLOR_HIGHLIGHT_TEXT",
	"COLOR_LIGHT_GREY",
	"COLOR_MAGENTA",
	"COLOR_MENU_BLUE",
	"COLOR_NEGATIVE_TEXT",
	"COLOR_POPUP_TEXT",
	"COLOR_POSITIVE_TEXT",
	"COLOR_PROJECT_TEXT",
	"COLOR_RESEARCH_STORED",
	"COLOR_SELECTED_TEXT",
	"COLOR_TECH_TEXT",
	"COLOR_UNIT_TEXT",
	"COLOR_WARNING_TEXT",
	"COLOR_WATER_TEXT",
	"COLOR_WHITE",
	"COLOR_XP_BLUE",
	"COLOR_YELLOW",
	"COLOR_YIELD_FOOD",
	"COLOR_YIELD_GOLD",
	"COLOR_YIELD_PRODUCTION",
];
export const CIV5_COLOR_HEX = {
	COLOR_ADVISOR_HIGHLIGHT_TEXT: "#ece93a",
	COLOR_ALT_HIGHLIGHT_TEXT: "#66f23e",
	COLOR_BLACK: "#000000",
	COLOR_BLUE: "#1717d9",
	COLOR_BROWN_TEXT: "#7a4a33",
	COLOR_BUILDING_TEXT: "#d6d6d6",
	COLOR_CITY_BLUE: "#1f77c8",
	COLOR_CITY_BROWN: "#bf7d1d",
	COLOR_CITY_GREEN: "#1f8a63",
	COLOR_CITY_GREY: "#6d5252",
	COLOR_CULTURE_STORED: "#9a20d8",
	COLOR_CYAN: "#20d9d9",
	COLOR_DARK_GREY: "#4e4e4e",
	COLOR_FONT_GREEN: "#18e63b",
	COLOR_FONT_RED: "#ff4a3a",
	COLOR_GREAT_PEOPLE_STORED: "#f2ea34",
	COLOR_GREEN: "#15f333",
	COLOR_GREY: "#8d8d8d",
	COLOR_HIGHLIGHT_TEXT: "#59d4df",
	COLOR_LIGHT_GREY: "#b8b8b8",
	COLOR_MAGENTA: "#e11adb",
	COLOR_MENU_BLUE: "#16bfd4",
	COLOR_NEGATIVE_TEXT: "#ff5252",
	COLOR_POPUP_TEXT: "#ffffff",
	COLOR_POSITIVE_TEXT: "#66ed36",
	COLOR_PROJECT_TEXT: "#c5c9d7",
	COLOR_RESEARCH_STORED: "#1fd5df",
	COLOR_SELECTED_TEXT: "#f2d08d",
	COLOR_TECH_TEXT: "#62e23a",
	COLOR_UNIT_TEXT: "#e9ef33",
	COLOR_WARNING_TEXT: "#ff5a4f",
	COLOR_WATER_TEXT: "#8b9de0",
	COLOR_WHITE: "#ffffff",
	COLOR_XP_BLUE: "#1f6ed9",
	COLOR_YELLOW: "#f0ea2f",
	COLOR_YIELD_FOOD: "#f39234",
	COLOR_YIELD_GOLD: "#efd93c",
	COLOR_YIELD_PRODUCTION: "#6b8dbd",
};
export const COMMON_REFERENCE_PRESETS = [
	{ id: "d1b6328c-ff44-4b0d-aad7-c657f83610cd", minversion: "72", maxversion: "999", title: "Various Mod Components" },
	{ id: "d1b6328c-ff44-4b0d-aad7-c657f83610cd", minversion: "0", maxversion: "999", title: "Community Patch" },
	{ id: "8411a7a8-dad3-4622-a18e-fcc18324c799", minversion: "0", maxversion: "999", title: "Community Balance Patch" },
	{ id: "36e88483-48fe-4545-b85f-bafc50dde315", minversion: "0", maxversion: "999", title: "Yet (not) Another Earth Map Pack" },
	{ id: "ce8aa614-7ef7-4a45-a179-5329869e8d6d", minversion: "0", maxversion: "999", title: "Enlightenment Era" },
	{ id: "d9ece224-6cd8-4519-a27a-c417b59cdf35", minversion: "0", maxversion: "999", title: "Future Worlds" },
	{ id: "31a31d1c-b9d7-45e1-842c-23232d66cd47", minversion: "0", maxversion: "999", title: "JFD's Cultural Diversity" },
	{ id: "01c131ef-2162-4a7b-b845-763a4e675940", minversion: "0", maxversion: "999", title: "Unique Cultural Influence" },
	{ id: "6010e6f6-918e-48b8-9332-d60783bd8fb5", minversion: "0", maxversion: "999", title: "Historical Religions Complete" },
	{ id: "670d093a-783f-4bfd-b3c5-6b57e331940c", minversion: "72", maxversion: "999", title: "Backup Religion Choices" },
	{ id: "1f941088-b185-4159-865c-472df81247b2", minversion: "0", maxversion: "999", title: "Sukritact's Events & Decisions" },
	{ id: "eea66053-7579-481a-bb8d-2f3959b59974", minversion: "0", maxversion: "999", title: "JFD’s Rise to Power" },
	{ id: "a19351c5-c0b3-4b07-8695-4affaa199949", minversion: "0", maxversion: "999", title: "JFD and Pouakai's Mercenaries" },
	{ id: "10e9728f-d61c-4317-be4f-7d52d6bae6f4", minversion: "0", maxversion: "999", title: "JFD’s Cities in Development" },
	{ id: "e576894a-ed2b-4033-be14-ed1c8ceb81d3", minversion: "0", maxversion: "999", title: "Map Labels" },
	{ id: "7fdd72a5-d4ae-441c-bc4e-2e3d2a26cff4", minversion: "0", maxversion: "999", title: "Ethnic Units" },
	{ id: "8670da15-d435-44ea-9758-7438cb321411", minversion: "0", maxversion: "999", title: "R.E.D. Modpack" },
	{ id: "432bc547-eb05-4189-9e46-232dbde8f09f", minversion: "0", maxversion: "999", title: "Additional Achievements" },
	{ id: "1153b26a-69fd-4cd5-899c-a8ba8e0e5e5d", minversion: "0", maxversion: "999", title: "Civ IV Leader Traits in Civ V" },
];
export const COMMON_DEPENDENCY_PRESETS = [
	{ type: "Mod", id: "d1b6328c-ff44-4b0d-aad7-c657f83610cd", minversion: "0", maxversion: "999", title: "Various Mod Components" },
	{ type: "Mod", id: "d1b6328c-ff44-4b0d-aad7-c657f83610cd", minversion: "0", maxversion: "999", title: "Community Patch" },
	{ type: "Mod", id: "aec5d10d-f00f-4fc7-b330-c3a1e86c91c3", minversion: "0", maxversion: "999", title: "InfoAddict" },
	{ type: "Dlc", id: "0E3751A1-F840-4e1b-9706-519BF484E59D", minversion: "0", maxversion: "999", title: "Gods and Kings" },
	{ type: "Dlc", id: "6DA07636-4123-4018-B643-6575B4EC336B", minversion: "0", maxversion: "999", title: "Brave New World" },
];
export const companionTools = [
	{
		title: ".civ5mod Packager",
		href: "/civ5mod-packager?section=package",
		copy: "Package your mod folder as a .civ5mod archive for Civ V.",
	},
	{
		title: "Workshop Uploader",
		href: "/workshop-uploader?section=downloads",
		copy: "Download the desktop app to publish or update your mod.",
	},
	{
		title: "Mod Doctor",
		href: "/mod-doctor?section=folder",
		copy: "Scan your folder for missing files and manifest errors.",
	},
	{
		title: "Community Links",
		href: "/community-links?section=help",
		copy: "Find help with dependencies and launch issues.",
	},
];


export function newModId() {
	if (crypto.randomUUID) return crypto.randomUUID();
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = 0x40 | (bytes[6] & 15);
	bytes[8] = 0x80 | (bytes[8] & 63);
	return Array.from(bytes, (b,i) => ([4,6,8,10].includes(i) ? "-" : "") + b.toString(16).padStart(2,"0")).join("");
}

export function blankManifest() {
	return {
		modId: newModId(), version: "1", properties: { ...DEFAULT_PROPERTIES },
		files: [], actions: [], entryPoints: [], dependencies: [], references: [],
		blocksXml: "<Blocks />", extraProperties: [], extraSections: [], attributes: {},
		filename: "", originalXml: "",
	};
}

const propertyTags = Object.keys(DEFAULT_PROPERTIES).map(key => [key, key[0].toUpperCase() + key.slice(1)]);
const xmlTag = /^[a-z_][\w.-]*$/i;
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const children = node => Array.from(node?.children || []);
const child = (node, tag) => children(node).find(el => el.tagName === tag);
const enabled = value => /^(1|yes|true)$/i.test(value?.trim());
const attributes = (node, skip) => Object.fromEntries(Array.from(node.attributes)
	.filter(a => !skip.includes(a.name)).map(a => [a.name,a.value]));

export function parseManifest(xml) {
	if (/<!DOCTYPE/i.test(xml)) throw new Error("Remove the document type declaration before importing this manifest.");
	const doc = new DOMParser().parseFromString(xml, "application/xml");
	const root = doc.documentElement;
	if (root.tagName !== "Mod" || doc.querySelector("parsererror")) {
		throw new Error("This .modinfo needs valid XML with a single <Mod> root. Check the file and try again.");
	}
	const serializer = new XMLSerializer();
	const serialize = node => serializer.serializeToString(node);
	const model = blankManifest();
	model.originalXml = xml;
	model.modId = root.getAttribute("id") || "";
	model.version = root.getAttribute("version") || "";
	model.attributes = attributes(root, ["id","version"]);
	const props = child(root, "Properties");
	for (const [key,tag] of propertyTags) {
		const value = child(props,tag)?.textContent;
		if (value != null) model.properties[key] = typeof DEFAULT_PROPERTIES[key] === "boolean" ? enabled(value) : value;
	}
	model.extraProperties = children(props).filter(el => !propertyTags.some(([,tag]) => tag === el.tagName)).map(serialize);
	const sections = ["Properties","Dependencies","References","Blocks","Files","Actions","EntryPoints"];
	model.extraSections = children(root).filter(el => !sections.includes(el.tagName)).map(serialize);
	if (child(root,"Blocks")) model.blocksXml = serialize(child(root,"Blocks"));
	for (const key of ["dependencies","references"]) {
		const section = child(root, key === "dependencies" ? "Dependencies" : "References");
		for (const row of children(section)) {
			const type = /^dlc$/i.test(row.tagName) ? "Dlc" : row.tagName;
			model[key].push({
				type, id: row.getAttribute("id") || "", title: row.getAttribute("title") || "",
				minversion: row.getAttribute("minversion") || "0", maxversion: row.getAttribute("maxversion") || "999",
				attributes: attributes(row, ["id","title","minversion","maxversion"]),
			});
		}
	}
	for (const el of children(child(root,"Files"))) {
		model.files.push({
			relativePath: el.textContent.trim(), import: enabled(el.getAttribute("import")),
			md5: el.getAttribute("md5") || "", attributes: attributes(el, ["md5","import"]),
		});
	}
	for (const event of children(child(root,"Actions"))) {
		for (const el of children(event)) {
			model.actions.push({event:event.tagName, action:el.tagName, file:el.textContent.trim(), attributes:attributes(el,[])});
		}
	}
	for (const el of children(child(root,"EntryPoints"))) {
		model.entryPoints.push({
			type: el.getAttribute("type") || "", file: el.getAttribute("file") || "",
			name: child(el,"Name")?.textContent || "", description: child(el,"Description")?.textContent || "",
			attributes: attributes(el, ["file","type"]),
		});
	}
	return model;
}

const escape = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const attrs = row => Object.entries(row.attributes || {}).map(([key,value]) => ' ' + key + '="' + escape(value) + '"').join("");
const tagName = value => xmlTag.test(value.trim()) ? value.trim() : "Invalid";

export function buildManifest(model) {
	const lines = ['<?xml version="1.0" encoding="utf-8"?>',
		'<Mod id="' + escape(model.modId.trim()) + '" version="' + escape(model.version.trim()) + '"' + attrs(model) + '>'];
	function group(tag, rows) {
		if (!rows.length) lines.push("\t<" + tag + " />");
		else {
			lines.push("\t<" + tag + ">");
			for (const row of rows) lines.push("\t\t" + row);
			lines.push("\t</" + tag + ">");
		}
	}
	group("Properties", [...propertyTags.map(([key,tag]) => {
		const value = model.properties[key];
		const text = typeof value === "boolean" ? Number(value) : key === "name" ? value.trim() : value;
		return "<" + tag + ">" + escape(text) + "</" + tag + ">";
	}), ...model.extraProperties]);
	function link(row) {
		const type = tagName(row.type || "Mod");
		const title = type === "Dlc" && !row.title ? "" : ' title="' + escape(row.title) + '"';
		return '<' + type + ' id="' + escape(row.id.trim()) + '" minversion="' + escape(row.minversion) +
			'" maxversion="' + escape(row.maxversion) + '"' + title + attrs(row) + ' />';
	}
	group("Dependencies",model.dependencies.map(link));
	group("References",model.references.map(link));
	lines.push("\t" + model.blocksXml);
	group("Files",model.files.map(row => '<File md5="' + escape(row.md5.trim()) + '" import="' + Number(row.import) + '"' +
		attrs(row) + '>' + escape(row.relativePath.trim()) + '</File>'));
	const events = new Map();
	for (const row of model.actions) {
		const event = tagName(row.event);
		if (!events.has(event)) events.set(event, []);
		const action = tagName(row.action);
		events.get(event).push("\t\t\t<" + action + attrs(row) + ">" + escape(row.file.trim()) + "</" + action + ">");
	}
	group("Actions", Array.from(events, ([event,rows]) => "<" + event + ">\n" + rows.join("\n") + "\n\t\t</" + event + ">"));
	group("EntryPoints",model.entryPoints.map(row =>
		'<EntryPoint type="' + escape(row.type.trim()) + '" file="' + escape(row.file.trim()) + '"' + attrs(row) + '>\n' +
		'\t\t\t<Name>' + escape(row.name.trim() || row.file.trim()) + '</Name>\n' +
		'\t\t\t<Description>' + escape(row.description) + '</Description>\n\t\t</EntryPoint>'));
	for (const xml of model.extraSections) lines.push("\t" + xml);
	return lines.join("\n") + "\n</Mod>\n";
}

export function outputName(model) {
	const stem = model.filename.trim() || model.properties.name.replace(/\[(?:COLOR_\w+|ENDCOLOR)\]/gi,"")
		.replace(/[\u0000-\u001f<>:"/\\|?*]/g,"_").trim().replace(/[. ]+$/, "") || "Mod";
	return /\.modinfo$/i.test(stem) ? stem : stem + ".modinfo";
}


const pathOf = value => value.trim().replace(/\\/g,"/");
const integer = value => /^\d+$/.test(value) && Number.isSafeInteger(Number(value));

export function checkManifest(model, scan) {
	const issues = [];
	const add = (section, message, index, field, severity = "error") =>
		issues.push({section, message, index, field, severity});
	if (!model.properties.name.trim()) add("properties","Enter a mod name.", undefined,"name");
	if (!uuid.test(model.modId.trim())) add("properties","Enter a valid mod ID or generate one.",undefined,"modId");
	if (!integer(model.version) || Number(model.version) < 1) add("properties","Version must be a positive whole number.",undefined,"version");
	if (!integer(model.properties.minCompatibleSaveVersion)) add("properties","Enter a whole number for the minimum save version.",undefined,"minCompatibleSaveVersion");
	const stem = outputName(model).slice(0,-8);
	if (!stem || /[. ]$|[\\/:*?"<>|\u0000-\u001f]|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(stem)) {
		add("output","Choose a valid filename without folder names or reserved characters.", undefined, "filename");
	}
	if (!model.files.length) add("files","Scan a folder or add at least one mod file.");
	const known = scan ? new Map(scan.files.map(row => [row.relativePath, row.md5])) : null;
	const paths = new Set(), folded = new Set();
	model.files.forEach((row,i) => {
		const path = pathOf(row.relativePath);
		const lower = path.toLowerCase();
		if (!path || /(^|\/)(?:\.{0,2})(\/|$)|^[A-Za-z]:|\.modinfo$/i.test(path)) {
			add("files","File " + (i+1) + " needs a relative path to a mod asset.",i);
		} else if (folded.has(lower)) add("files","Duplicate file path · " + path,i);
		else if (known && !known.has(path)) add("files","Missing from the selected folder · " + path,i);
		else if (known && known.get(path).toUpperCase() !== row.md5.trim().toUpperCase()) add("files","Rescan to refresh the MD5 for " + path,i);
		else if (!/^[a-f\d]{32}$/i.test(row.md5.trim())) add("files","Scan or enter a valid MD5 for " + path,i);
		folded.add(lower);
		paths.add(path);
	});
	const wired = new Set();
	for (const [section,rows] of [["actions",model.actions],["entry-points",model.entryPoints]]) {
		const seen = new Set();
		rows.forEach((row,i) => {
			const path = pathOf(row.file);
			const action = section === "actions";
			const label = (action ? "Action " : "Entry point ") + (i+1);
			if (!path || !paths.has(path)) add(section,label + " needs a listed file" + (path ? " · " + path : "."),i);
			if (action && (!xmlTag.test(row.action.trim()) || !xmlTag.test(row.event.trim()))) add(section,label + " needs valid event and action names.",i);
			if (!action && !row.type.trim()) add(section,label + " needs a type.",i);
			const key = JSON.stringify([row.event?.trim(),row.action?.trim(),row.type?.trim(),path]);
			if (seen.has(key)) add(section,label + " repeats " + path + ".",i,undefined,"warning");
			seen.add(key);
			wired.add(path);
		});
	}
	model.files.forEach((row,i) => {
		const path = pathOf(row.relativePath);
		if (!row.import && !wired.has(path) && /\.(sql|dds|ogg|mp3|gr2)$/i.test(path)) {
			add("files",path + " has no action, entry point or VFS import. Check how it loads.",i,undefined,"warning");
		}
		if (row.import && /\.sql$/i.test(path)) add("files","SQL usually loads through UpdateDatabase. Check VFS for " + path,i,undefined,"warning");
	});
	const linked = new Map();
	for (const section of ["dependencies","references"]) {
		model[section].forEach((row,i) => {
			const id = row.id.trim().toLowerCase();
			const label = (section === "dependencies" ? "Dependency " : "Reference ") + (i+1);
			if (!uuid.test(id)) add(section,label + " needs a valid ID.",i,"id");
			else if (id === model.modId.trim().toLowerCase()) add(section,label + " points to this mod.",i,"id");
			else if (linked.has(id)) {
				add(section, label + (linked.get(id) === section ? " duplicates an ID." : " is already a dependency."),i,"id","warning");
			}
			if (id) linked.set(id, section);
			if (!integer(row.minversion) || !integer(row.maxversion) || Number(row.minversion) > Number(row.maxversion)) {
				add(section,label + " needs a valid minimum and maximum version.",i,"minversion");
			}
		});
	}
	return issues.sort((a,b) => (a.severity === "warning") - (b.severity === "warning"));
}

