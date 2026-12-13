<script>
	import Icon from "./ReferenceIcon.svelte";

	let { notice } = $props();

	function show(element) {
		element.showPopover?.();
		const timeout = setTimeout(() => {
			if (element.hidePopover && element.matches(":popover-open")) element.hidePopover();
			element.hidden = true;
		}, notice.kind === "success" ? 3000 : 5000);
		return { destroy: () => clearTimeout(timeout) };
	}
</script>

{#if notice}
	{#key notice}
		<div class="toast" class:warning={notice.kind === "warning"} class:error={notice.kind === "error"}
			role={notice.kind === "error" ? "alert" : "status"} popover="manual" use:show>
			<span aria-hidden="true">
				{#if notice.kind === "success"}<Icon name="check" size={16} />{:else}!{/if}
			</span>
			{notice.text}
		</div>
	{/key}
{/if}

<style>
	.toast {
		--tone:#a1dfb5;
		position:fixed; inset:auto 0 calc(var(--toast-bottom, 1.25rem) + env(safe-area-inset-bottom)); margin:auto;
		pointer-events:none; z-index:50; width:max-content; max-width:min(32rem,92vw);
		border:1px solid color-mix(in srgb,var(--tone) 36%,#393939); border-radius:.8rem;
		background:#202122; color:var(--ink); box-shadow:0 6px 24px #0009;
		padding:.7rem .95rem; font:700 .9rem/1.45 var(--font-body); overflow-wrap:anywhere;
	}
	.toast:popover-open { display:flex; align-items:center; gap:.65rem; }
	@supports not selector(:popover-open) {
		.toast:not([hidden]) { display:flex; align-items:center; gap:.65rem; }
	}
	.toast.warning { --tone:#f3c684; }
	.toast.error { --tone:#ffafa4; }
	.toast span { flex:none; display:grid; place-items:center; border-radius:50%; color:var(--tone); width:1.4rem; height:1.4rem; background:color-mix(in srgb,var(--tone) 14%,#222); }
</style>
