<script>
	import HelpfulLinksPanel from "./HelpfulLinksPanel.svelte";

	let { title = "Helpful Links", copy = "", tools = [] } = $props();

	const links = $derived(tools.map(tool => ({
		label: tool.title,
		description: tool.copy,
		href: tool.href,
		target: tool.target ?? "_self",
		rel: tool.rel ?? "noreferrer",
	})));
</script>

<HelpfulLinksPanel {title} {copy} {links} tone="publish" />
