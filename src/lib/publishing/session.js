// Only the editor draft persists on disk. User selected files stay in this window.
export const workspace = {};
export const desktop = typeof window !== "undefined" && window.workshopUploader;
const pending = new Map();
const routes = { builder: "/modinfo-builder", packager: "/civ5mod-packager", doctor: "/mod-doctor", uploader: "/workshop-uploader" };

export function goToTool(tool, section = "", archivePath = "") {
	if (!desktop && tool === "uploader" && !section) section = "downloads";
	const href = routes[tool] + (section ? "?" + new URLSearchParams({section}) : "");
	window.dispatchEvent(new CustomEvent("cmc-publish", {detail: {tool, section, archivePath, href}}));
}

export function sendProject(tool, project) {
	pending.set(tool, project);
	goToTool(tool, {builder: "source", packager: "package", doctor: "folder"}[tool]);
}

export function receiveProject(tool) {
	const project = pending.get(tool);
	pending.delete(tool);
	return project || null;
}

export function doctorFiles(project) {
	return project.entries.filter((_,index) => !project.excluded?.has(index)).map(({file, path}) => {
		const copy = new File([file], file.name, {type: file.type, lastModified: file.lastModified});
		Object.defineProperty(copy, "webkitRelativePath", {value: (project.name || "Mod") + "/" + path});
		return copy;
	});
}
