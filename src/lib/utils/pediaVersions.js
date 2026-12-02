// The first version is the catalog entry. Store only differing sections for
// alternatives so identity, catalog membership and shared content stay shared.
const pageFields = ["title", "leader", "summary", "authors", "source", "identity", "presentation", "overview", "dawnOfMan", "uniques", "nameLists", "templateRefs", "music", "modSupport", "credits"];
export function versionFields(scope) {
	return scope === "uniques" ? ["uniques", "templateRefs"] : pageFields;
}

export function versionOverrides(base, alternate, scope) {
	return Object.fromEntries(versionFields(scope)
		.filter(key => JSON.stringify(base[key]) !== JSON.stringify(alternate[key]))
		.map(key => [key, alternate[key]]));
}

export function viewPediaVersion(entry, label) {
	const choice = entry?.versionSet?.alternatives.find(option => option.label === label);
	return choice ? { ...entry, ...choice.overrides } : entry;
}

export function catalogVersionAuthors(entry, baseAuthors) {
	const alternatives = entry.versionSet?.alternatives || [];
	return [...new Set([...baseAuthors, ...alternatives.flatMap(choice => choice.overrides.authors || [])])];
}

export function readerVersionLabels(group) {
	if (!group) return [];
	const labels = [group.baseLabel, ...group.alternatives.map(option => option.label)];
	const vanillaIndex = labels.findIndex(label => label.trim().toLowerCase() === "vanilla");
	if (vanillaIndex !== -1) labels.push(...labels.splice(vanillaIndex, 1));
	return labels;
}

export function selectReaderVersion(group, requestedLabel) {
	const labels = readerVersionLabels(group);
	return labels.find(label => label.toLowerCase() === requestedLabel.toLowerCase()) ?? labels[0];
}

export function splitFandomVersions(source) {
	const unsupported = { warning: "This page has an unsupported tab layout. Review the wiki source before importing." };
	if (/\{\{\s*#tag:\s*tabber\b/i.test(source)) return unsupported;
	const blocks = [...source.matchAll(/<tabber\s*>([\s\S]*?)<\/tabber\s*>/gi)];
	if (!blocks.length) return /<tabber\b/i.test(source) ? unsupported : null;
	if (blocks.length !== 1 || /<tabber\b/i.test(blocks[0][1])) return unsupported;
	const block = blocks[0];
	const headings = [...block[1].matchAll(/^(?:\|-\|\s*)?([^=|{}<>\n][^=|{}<>\n]{0,120}?)\s*=[ \t]*/gm)]
		.filter(match => match[0].startsWith("|-|") || !block[1].slice(0, match.index).trim());
	const choices = headings.map((match, i) => ({
		label: match[1].trim(),
		markup: block[1].slice(match.index + match[0].length, headings[i + 1]?.index).trim(),
	}));
	if (choices.length < 2 || new Set(choices.map(choice => choice.label)).size !== choices.length) return unsupported;
	const prefix = source.slice(0, block.index);
	const suffix = source.slice(block.index + block[0].length);
	const section = [...prefix.matchAll(/^==(?!=)\s*(.+?)\s*==[ \t]*$/gm)].at(-1)?.[1];
	if (choices.every(choice => /\{\{\s*(?:Template:)?(?:Infobox[ _]civs|Civs)\s*[|\n]/i.test(choice.markup))) {
		return { scope: "page", choices, prefix, suffix };
	}
	if (/^Unique (?:Attributes|Trait and Components|Components, and Trait)/i.test(section || "")) return { scope: "uniques", choices, prefix, suffix };
	return unsupported;
}

export function applyVersionFormEdits(base, label, edited) {
	const group = base.versionSet;
	if (!group?.alternatives.some(choice => choice.label === label)) return edited;
	const next = { ...edited };
	for (const key of versionFields(group.scope)) next[key] = base[key];
	next.versionSet = {
		...group,
		alternatives: group.alternatives.map(choice => choice.label === label
			? { label, overrides: versionOverrides(next, edited, group.scope) } : choice),
	};
	return next;
}
