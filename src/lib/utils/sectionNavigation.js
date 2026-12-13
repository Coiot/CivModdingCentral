// During a route transition the outgoing page still takes up space. Wait for
// its removal and for the new page's text to settle before measuring a target.
export function afterRouteLayout(root, reveal) {
	const path = location.pathname;
	const active = () => root.isConnected && location.pathname === path;
	let cancelled = false;
	let frame = requestAnimationFrame(function checkLayout() {
		if (!active()) return;
		if (root.closest(".route-shell")?.previousElementSibling?.matches(".route-shell")) {
			frame = requestAnimationFrame(checkLayout);
			return;
		}
		document.fonts.ready.then(() => {
			if (!cancelled && active()) reveal();
		});
	});
	return () => {
		cancelled = true;
		cancelAnimationFrame(frame);
	};
}

export function followSection(root, parameter = "section") {
	const path = location.pathname;
	// More specific targets can fall back to their section if a link goes stale.
	const keys = Array.isArray(parameter) ? parameter : [parameter];
	let cancel;
	function restore() {
		cancel?.();
		const params = new URLSearchParams(location.search);
		if (location.pathname !== path || !keys.some(key => params.get(key))) return;
		cancel = afterRouteLayout(root, () => {
			const targets = Array.from(root.querySelectorAll("[data-section]"));
			for (const key of keys) {
				const target = targets.find(node => node.dataset.section === params.get(key));
				if (!target) continue;
				target.focus({ preventScroll: true });
				target.scrollIntoView({ block: target.matches("button, a") ? "center" : "start", behavior: "instant" });
				break;
			}
		});
	}

	restore();
	window.addEventListener("popstate", restore);
	return {
		destroy() {
			cancel?.();
			window.removeEventListener("popstate", restore);
		},
	};
}
