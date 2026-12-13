<script>
	import Icon from "./ReferenceIcon.svelte";

	let { title, description, children } = $props();
	let dialog;
	export function showModal() { dialog.showModal(); }
	export function close() { dialog.close(); }
</script>

<dialog class="saved-dialog" bind:this={dialog} aria-label={title}>
	<header>
		<h2>{title}</h2>
		<button type="button" aria-label={"Close " + title.replace(/^My /, "").toLowerCase()} onclick={close}><Icon name="close" size={19} /></button>
	</header>
	<p>{description}</p>
	{@render children()}
</dialog>

<style>
	.saved-dialog {
		color:var(--ink); background:linear-gradient(150deg,#282127,#1d1b1e 70%);
		border:1px solid color-mix(in srgb,var(--surface-ui-highlight) 36%,var(--panel-border));
		border-radius:1rem; box-shadow:0 16px 48px #0009; margin:auto;
		width:min(40rem, 94vw); max-height:88dvh; padding:clamp(.9rem,3vw,1.25rem);
		overflow:auto; overflow-wrap:anywhere; overscroll-behavior:contain;
		font-size:.9rem; line-height:1.5; text-align:left;
	}
	dialog::backdrop { background:#080709b8; }
	header, .saved-dialog :global(form), .saved-dialog :global(.saved-row) {
		display:flex; gap:.6rem; align-items:center; flex-wrap:wrap; justify-content:space-between;
	}
	h2 { margin:0; font:700 1.2rem var(--font-heading); }
	.saved-dialog header button[type=button] { display:grid; place-items:center; width:2.25rem; padding:0; }
	p, .saved-dialog :global(p) { color:var(--muted-ink); margin:.65rem 0 0; }
	.saved-dialog :global(form) { margin-top:1rem; }
	.saved-dialog :global(input) {
		color:var(--ink); background:#141315; font:inherit; min-width:0; flex:1 1 10rem;
		padding:.5rem .7rem; border:1px solid var(--surface-ui-border); border-radius:.5rem;
	}
	.saved-dialog :global(button) {
		font:800 .88rem var(--font-body); min-height:2.25rem;
		background:var(--control-bg); border:1px solid var(--surface-ui-border);
		color:var(--ink); border-radius:.55rem; cursor:pointer;
	}
	.saved-dialog :global(button:not(.open)) { padding:.5rem .72rem; }
	.saved-dialog :global(button[type=submit]) {
		background:var(--surface-ui-selected); color:var(--surface-ui-highlight);
		border-color:color-mix(in srgb,var(--surface-ui-highlight) 65%,var(--panel-border));
	}
	.saved-dialog :global(button.danger) { color:#ffb9aa; }
	.saved-dialog :global(button:enabled:hover) { border-color:var(--surface-ui-highlight); }
	.saved-dialog :global(button:disabled) { cursor:default; }
	.saved-dialog :global(button:disabled:not(.open)) { opacity:.58; }
	.saved-dialog :global(.saved-row) { border-top:1px solid var(--surface-ui-border); padding-top:.8rem; margin-top:.8rem; }
	.saved-dialog :global(.saved-row > :first-child) { flex:1; min-width:0; }
	.saved-dialog :global(.saved-row p) { margin:0; font-size:.8rem; }
	.saved-dialog :global(.empty) { padding:1.15rem 0 .25rem; margin-top:1rem; border-top:1px solid var(--surface-ui-border); text-align:center; }
	@media (max-width:560px) {
		.saved-dialog :global(input) { font-size:1rem; flex-basis:100%; }
		.saved-dialog :global(.saved-row > :first-child) { flex-basis:100%; }
		.saved-dialog :global(.saved-row), .saved-dialog :global(form) { justify-content:flex-start; }
	}
</style>
