<script>
	import { resourceSurfaceClass } from "../utils/siteLinks.js";
	import SiteResourceDirectory from "./SiteResourceDirectory.svelte";
	import { siteResourceForHref, siteResourceGroups } from "../data/guidedPlannerData.js";
	import Icon from "./ReferenceIcon.svelte";
	let { path, error = false, missing = false, retry = () => location.reload(), loading = "", embedded = false } = $props();
	const resource = $derived(siteResourceForHref(path));
</script>

<div class={"page-state " + resourceSurfaceClass(path)}>
	{#if missing}
		<h1>Page Not Found</h1>
		<p>This address doesn’t match a page on Civ Modding Central.</p>
		<a href="/"><Icon name="back" /> Back to Home</a>
		<div class="directory"><SiteResourceDirectory groups={siteResourceGroups} compact /></div>
	{:else}
		{#if error && !embedded}<h1>{resource?.label}</h1>{/if}
		{#if error}
			<p role="alert">Couldn’t load {resource?.label || "this page"}. Check your connection and try again.</p>
			<button onclick={retry}><Icon name="recent" /> Try Again</button>
		{:else}
			<p role="status">{loading || "Loading " + resource?.label + "…"}</p>
			<div class="skeleton" aria-hidden="true"><span></span><span></span><span></span></div>
		{/if}
	{/if}
</div>

<style>
	.page-state { display:grid; justify-items:start; gap:.9rem; --tone:var(--surface-highlight,var(--accent-soft)); }
	.page-state.is-tool { --tone:var(--accent-soft); }
	.directory { width:100%; min-width:0; margin-top:.65rem; }
	p { color:var(--muted-ink); margin:0; }
	button, a {
		display:inline-flex; align-items:center; gap:.55rem; font:800 .94rem var(--font-body);
		color:var(--tone); border:1px solid color-mix(in srgb,var(--tone) 60%,var(--panel-border));
		background:color-mix(in srgb,var(--tone) 9%,#19191a); border-radius:.6rem;
		padding:.65rem .9rem; text-decoration:none; cursor:pointer;
	}
	button:hover, a:hover { border-color:var(--tone); }
	.skeleton { display:grid; gap:.7rem; width:100%; }
	.skeleton span { height:3rem; border-radius:.7rem; background:linear-gradient(105deg,#222, color-mix(in srgb,var(--tone) 9%,#222), #222); background-size:200% 100%; }
	.skeleton span:first-child { width:58%; height:2rem; }
	.skeleton span:last-child { width:86%; }
	@media (prefers-reduced-motion:no-preference) {
		.skeleton span { animation:loading 1.6s ease infinite alternate; }
		@keyframes loading { to { background-position:100% 0; } }
	}
</style>
