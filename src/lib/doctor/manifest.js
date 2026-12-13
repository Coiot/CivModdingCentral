import { parseManifest } from "../publishing/manifest.js";

// Workshop checks and a direct package scan must agree about an invalid
// manifest, even when the archive contains readable SQL or Lua.
export function inspectManifest(records) {
	const roots = records.filter(r=>/^[^/\\]+\.modinfo$/i.test(r.path));
	if (roots.length===1 && roots[0].text?.trim()) {
		try { return { manifest:parseManifest(roots[0].text) }; }
		catch (error) {
			return { issue:{path:roots[0].path,summary:"Invalid .modinfo XML",advice:error.message} };
		}
	}
	return {issue:{
		path:roots[0]?.path || "",
		summary:"Expected one readable .modinfo at the package root",
		advice:"Check for a nested folder, multiple manifests or a skipped file. Package the folder containing the .modinfo.",
	}};
}

export function addManifestIssue(analysis,issue) {
	if (!issue) return;
	analysis.compatibility.modinfoReasoning.unshift({...issue,kind:"Package manifest",severity:"high"});
	analysis.overview.priorityChecks.unshift({title:issue.summary,advice:issue.advice,sources:issue.path ? [{path:issue.path}] : []});
}
