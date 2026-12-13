const keyPrefix = "cmc.pedia.";

export function loadPediaList(key) {
	try {
		const ids = JSON.parse(localStorage.getItem(keyPrefix + key) || "[]");
		return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : [];
	} catch {
		return [];
	}
}

export function savePediaList(key, ids) {
	try {
		localStorage.setItem(keyPrefix + key, JSON.stringify(ids));
	} catch {
		// In private browsing the list still works for the current page.
	}
}

export function catalogParams(search) {
	const params = new URLSearchParams(search);
	const view = params.get("view");
	return { query: params.get("q") || "", view: ["favorites", "recent"].includes(view) ? view : "" };
}

export function catalogHref(path, query, view) {
	const params = new URLSearchParams();
	if (query.trim()) params.set("q", query.trim());
	if (view) params.set("view", view);
	return path + (params.size ? "?" + params : "");
}

// Keep transient layout state on the originating history entry, separate from shareable filters.
export function rememberPediaPage(page, trigger) {
	const expanded = [...page.querySelectorAll("details[open][id]")].map(node => node.id);
	const focus = trigger?.getAttribute("href");
	const author = trigger?.closest(".pedia-author-civs-accordion")?.id;
	const resume = { expanded, focus, author, top: window.scrollY };
	history.replaceState({ ...history.state, pediaResume: resume }, "");
}

export function restorePediaPage(page, resume) {
	for (const details of page.querySelectorAll("details[id]")) {
		if (resume.expanded.includes(details.id)) details.open = true;
	}
	const scope = resume.author && document.getElementById(resume.author) || page;
	const target = [...scope.querySelectorAll("a")].find(a => a.getAttribute("href") === resume.focus);
	target?.focus({preventScroll: true});
	window.scrollTo({ top: resume.top, behavior: "instant" });
	if (target && (target.getBoundingClientRect().bottom < 0 || target.getBoundingClientRect().top > innerHeight)) {
		target.scrollIntoView({ block: "center", behavior: "instant" });
	}
}

export function pediaResultPaths(trigger) {
	const list = trigger?.closest("[data-civ-list]");
	if (!list) return [];
	const results = new Map();
	for (const a of list.querySelectorAll("a[data-civ-link]")) {
		if (!results.has(a.pathname)) results.set(a.pathname, a.pathname + a.hash);
	}
	return [...results.values()];
}
