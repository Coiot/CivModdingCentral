<script>
	import { tick, onDestroy } from "svelte";

	let dialog = $state(), resolve;
	let request = $state(null);

	export async function ask(title, message, action, cancel = "Cancel") {
		if (resolve) return false;
		request = { title, message, action, cancel };
		const answer = new Promise(done => resolve = done);
		await tick();
		if (dialog?.isConnected) {
			dialog.returnValue = "";
			dialog.showModal();
		} else finish(false);
		return answer;
	}

	function finish(accepted) {
		resolve?.(accepted);
		resolve = undefined;
		request = null;
	}

	onDestroy(() => finish(false));
</script>

{#if request}
	<dialog bind:this={dialog} aria-labelledby="confirm-title" aria-describedby="confirm-message"
		onclose={() => finish(dialog?.returnValue === "accept")}>
		<h2 id="confirm-title">{request.title}</h2>
		<p id="confirm-message">{request.message}</p>
		<form method="dialog">
			<button value="cancel">{request.cancel}</button>
			<button value="accept">{request.action}</button>
		</form>
	</dialog>
{/if}

<style>
	dialog {
		margin:auto; width:min(26rem, 94vw); max-height:90dvh; overflow:auto; overflow-wrap:anywhere;
		padding:1.25rem; border:1px solid #574844; border-radius:1rem; background:#201e1e;
		color:var(--ink); box-shadow:0 1rem 4rem #0009; text-align:left;
	}
	dialog::backdrop { background:#080709b8; }
	h2 { font:700 1.2rem/1.4 var(--font-heading); margin:0; }
	p { margin:.65rem 0 1.3rem; color:var(--muted-ink); font-size:.95rem; line-height:1.5; }
	form { display:flex; gap:.6rem; justify-content:flex-end; flex-wrap:wrap; }
	button { color:var(--ink); border:1px solid #595554; background:#302d2d; padding:.6rem .8rem; border-radius:.55rem; font:800 .9rem var(--font-body); cursor:pointer; }
	button[value=accept] { border-color:#ad7066; color:#ffc1ae; background:#402926; }
	button:hover { border-color:currentColor; }
	button:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
</style>
