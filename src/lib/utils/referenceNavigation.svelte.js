import { onMount, tick } from "svelte";
import { afterRouteLayout } from "./sectionNavigation.js";

export function localList(key) {
	try {
		const value = JSON.parse(localStorage.getItem(key));
		if (Array.isArray(value)) return value.filter((item) => typeof item === "string");
	} catch {
		/* Storage can be disabled. */
	}
	return [];
}

export function storeList(key, items) {
	try {
		localStorage.setItem(key, JSON.stringify(items));
	} catch {
		/* Keep this session usable. */
	}
}

export function standardClick(event) {
	return !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
}

// Keep an entry's URL, window position and nested scroll areas together. The site
// router emits popstate for internal links, including jumps from the search palette.
export function referenceNavigation(path, getRoot, restorePage) {
	const key = "cmc:" + path.slice(1);
	let params = $state.raw(new URLSearchParams(location.search));
	let favorites = $state.raw(localList(key + ":favorites"));
	let recent = $state.raw(localList(key + ":recent"));
	let from = $state.raw(history.state?.referenceFrom);
	let compact = $state(false);
	let previous = $state.raw(history.state?.referencePrevious);
	let cancelLayout;
	let revision = 0;

	function href(changes = {}, hash = "", fresh = false) {
		const query = new URLSearchParams(fresh ? "" : params);
		for (const [k, v] of Object.entries(changes)) {
			if (v === "" || v == null) query.delete(k);
			else query.set(k, v);
		}
		return path + (query.size ? "?" + query : "") + hash;
	}

	function remember(id) {
		if (!id) return;
		recent = [id, ...recent.filter((item) => item !== id)].slice(0, 10);
		storeList(key + ":recent", recent);
	}

	function savePosition() {
		const root = getRoot();
		if (!root || location.pathname !== path) return;
		const scroll = {};
		for (const node of root.querySelectorAll("[data-scroll]")) {
			scroll[node.dataset.scroll] = [node.scrollLeft, node.scrollTop];
		}
		history.replaceState({ ...history.state, referencePosition: { y: scrollY, scroll } }, "");
	}

	function reveal(target, position) {
		const id = ++revision;
		cancelLayout?.();
		tick().then(() => {
			const root = getRoot();
			if (!root || id !== revision) return;
			cancelLayout = afterRouteLayout(root, () => {
				if (position) {
					for (const node of root.querySelectorAll("[data-scroll]")) {
						const coords = position.scroll[node.dataset.scroll];
						if (coords) node.scrollTo({ left: coords[0], top: coords[1], behavior: "instant" });
					}
					window.scrollTo({ top: position.y, behavior: "instant" });
					return;
				}
				const node = target && root.querySelector(target);
				if (!node) return;
				if (node.hasAttribute("tabindex")) node.focus({ preventScroll: true });
				// Keep desktop search controls in view when the detail header already fits.
				const top = node.getBoundingClientRect().top;
				if (target === ".ref-content" && !compact && top >= 0 && top < innerHeight / 2) return;
				node.scrollIntoView({ block: "start", behavior: "instant" });
			});
		});
	}

	function go(url, { replace = false, target, record, source, previousPage, search = false } = {}) {
		const current = location.pathname + location.search + location.hash;
		if (location.pathname !== path) return;
		if (url !== current) {
			if (!replace) savePosition();
			const state = replace ? { ...history.state } : {};
			delete state.referencePosition;
			state.referenceSearch = search;
			if (search) delete state.referenceLimit;
			state.referenceFrom = source && { ...source, depth: source.depth + (source === from && !replace ? 1 : 0) };
			state.referencePrevious =
				typeof previousPage === "string"
					? { href: previousPage, depth: 1 }
					: previousPage && { ...previousPage, depth: previousPage.depth + (replace ? 0 : 1) };
			history[replace ? "replaceState" : "pushState"](state, "", url);
			params = new URLSearchParams(location.search);
			from = state.referenceFrom;
			previous = state.referencePrevious;
		}
		remember(record);
		if (target) reveal(target);
	}

	function visit(event, options) {
		if (!standardClick(event)) return;
		event.preventDefault();
		go(event.currentTarget.getAttribute("href"), options);
	}

	function read() {
		if (location.pathname !== path) return;
		params = new URLSearchParams(location.search);
		from = history.state?.referenceFrom;
		previous = history.state?.referencePrevious;
		const target = restorePage(params, location.hash);
		reveal(target, history.state?.referencePosition);
	}

	onMount(() => {
		const media = matchMedia("(max-width: 760px)");
		const resize = () => (compact = media.matches);
		resize();
		read();
		function beforeLink(event) {
			if (standardClick(event) && event.target.closest("a[href]")) savePosition();
		}
		window.addEventListener("popstate", read);
		document.addEventListener("click", beforeLink, true);
		media.addEventListener("change", resize);
		return () => {
			revision++;
			cancelLayout?.();
			window.removeEventListener("popstate", read);
			document.removeEventListener("click", beforeLink, true);
			media.removeEventListener("change", resize);
		};
	});

	return {
		get params() {
			return params;
		},
		get compact() {
			return compact;
		},
		get from() {
			return from;
		},
		get previous() {
			return previous;
		},
		get recent() {
			return recent;
		},
		get favorites() {
			return favorites;
		},
		href,
		go,
		visit,
		reveal,
		remember,
		toggle(id) {
			favorites = favorites.includes(id) ? favorites.filter((item) => item !== id) : [id, ...favorites];
			storeList(key + ":favorites", favorites);
		},
	};
}

// Scroll within the list only. scrollIntoView would also move the search input off screen.
export function revealSelection(list) {
	const element = list?.querySelector('[aria-current="true"]');
	if (!element || !list.clientHeight) return;
	const box = element.getBoundingClientRect(),
		bounds = list.getBoundingClientRect();
	if (box.top < bounds.top) list.scrollTop += box.top - bounds.top;
	else if (box.bottom > bounds.bottom) list.scrollTop += box.bottom - bounds.bottom;
}
