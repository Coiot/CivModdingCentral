const mod = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform) ? "⌘" : "Ctrl";
const undo = [[mod + " Z", "Undo"], [mod + " Shift Z", "Redo"]];
const results = ["[  ]", "Previous or next result"];
const search = ["/", "Search this page"];

export const pageShortcuts = {
	"/civ-icon-maker": undo,
	"/ui-screen-viewer": undo,
	"/modinfo-builder": [...undo, [mod + " S", "Save manifest"]],
	"/civ5mod-packager": [[mod + " O", "Choose a folder"], [mod + " Enter", "Build package"]],
	"/dds-converter": [["O", "Add PNGs"], [mod + " V", "Paste"], [mod + " Enter", "Convert selected file"], ["Esc", "Cancel conversion"], ["?", "Toggle converter shortcuts"]],
	"/lua-api-explorer": [["F", "Search Lua entries"], results],
	"/schema-browser": [["F", "Search the schema"], results, [mod + " Enter", "Run SQL"], ["Ctrl Space", "Show SQL suggestions"], [mod + " /", "Toggle SQL comment"]],
	"/pattern-library": [search, ["[  ]", "Previous or next pattern"]],
	"/tech-tree-viewer": [search, results],
	"/religion-support": [search, ["←  →", "Browse religion details"]],
	"/guided-planner": [["[  ]", "Previous or next task"]],
	"/template-generators": [["[  ]", "Previous or next generator"]],
	"/game-art-gallery": [["←  →", "Browse artwork in the viewer"]],
	"/map-viewer": [["Scroll", "Zoom map"], ["Drag", "Pan map"], ["↑ ↓ ← →", "Move tile selection"]],
};

export function hasLocalSearch(path) {
	return pageShortcuts[path]?.some(([key]) => key === "/") ?? false;
}

export function generalShortcuts(path) {
	const keys = [[mod + (hasLocalSearch(path) ? " K" : " K or /"), "Search the website"], ["U", "Open account menu"], ["Esc", "Close menus"]];
	if (path !== "/dds-converter") keys.unshift(["?", "Toggle Quick Help"]);
	return keys;
}
