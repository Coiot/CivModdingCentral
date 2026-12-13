<script>
	import { onMount } from "svelte";
	import Icon from "./ReferenceIcon.svelte";
	import Copy from "./ReferenceCopy.svelte";
	import Match from "./ReferenceMatch.svelte";
	import { localList, storeList } from "../utils/referenceNavigation.svelte.js";
	import { referenceSlug } from "../utils/siteLinks.js";
	import { describeFiles, fileSelection, languageLabels } from "../utils/patternLibrary.js";
	import { codeLines, codeReferences, exampleIdentifiers } from "../utils/snippetCode.js";

	let { example, variant, nav, entry, points = [], variants = [], hit, query = "", replaceAdvice = "", rowsOnly = false } = $props();
	const isRecipeVariant = $derived(variant === "recipe"),
		isWizardVariant = $derived(variant === "wizard");
	const preference = "cmc:code-viewer";
	const settings = localList(preference);
	let numbers = $state(settings.includes("numbers")),
		wrap = $state(!settings.includes("nowrap"));
	let dialog = $state(),
		expanded = $state(false);
	let api = $state.raw({ methods: [], gameEvents: [] });
	onMount(() => {
		import("../data/civ-lua-api.json").then((data) => (api = data.default)).catch(() => {});
	});
	$effect(() => storeList(preference, [numbers ? "numbers" : "plain", wrap ? "wrap" : "nowrap"]));
	const files = $derived(describeFiles(example.files, variants));
	const keys = $derived(new Set(isRecipeVariant ? exampleIdentifiers(files) : []));
	const links = $derived(codeReferences(api, points));
	const selection = $derived(fileSelection(files, nav.params, hit));
	const file = $derived(selection.file);
	const rowText = $derived(
		rowsOnly && file?.language === "xml"
			? file.code
					.split("\n")
					.filter((line) => line.trimStart().startsWith("<Row "))
					.join("\n")
			: "",
	);
	const lines = $derived(file ? codeLines(file.code, file.language, links, keys) : []);
	const matched = $derived(query ? file?.code.split("\n").findIndex((line) => line.toLowerCase().includes(query.toLowerCase())) : -1);
	function url(item) {
		return nav.href({ ...entry, file: item.id, variant: item.choice || selection.variant, section: null });
	}
	function visit(e) {
		nav.visit(e, { previousPage: nav.previous, record: entry.pattern });
	}
	function expand() {
		if (expanded) dialog.close();
		else {
			expanded = true;
			dialog.showModal();
		}
	}
	function selectLine(node) {
		$effect(() => {
			const line = matched;
			if (line >= 0 && node.clientHeight) node.scrollTop = Math.max(0, node.children[line].offsetTop - 32);
		});
	}
</script>

{#snippet toolbar()}
	<div class="code-tools">
		<div class="code-name">
			<span class="ref-label">{languageLabels[file.language]}</span><strong title={file.path}>{file.filename}</strong>
		</div>
		<div class="code-actions">
			<button class="ref-btn" aria-pressed={numbers} onclick={() => (numbers = !numbers)} title="Line numbers">Lines</button>
			<button class="ref-btn" aria-pressed={wrap} onclick={() => (wrap = !wrap)} title="Wrap long lines">Wrap</button>
			<button
				class="ref-icon"
				aria-label={expanded ? "Collapse code" : "Expand code"}
				title={expanded ? "Collapse code" : "Expand code"}
				onclick={expand}><Icon name={expanded ? "shrink" : "expand"} /></button
			>
			{#if rowText}
				<Copy label="Copy rows" showLabel value={rowText} />
				<Copy label="Copy XML" showLabel value={file.code} />
			{/if}
		</div>
	</div>
{/snippet}
{#snippet listing(full)}
	{#key file.id + file.path + (selection.variant ?? "")}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (The scrollable code needs keyboard focus.) -->
		<pre
			class:wrap
			class:numbers
			role="region"
			aria-label={file.filename}
			tabindex="0"
			data-scroll={full ? "expanded-code" : "code"}
			use:selectLine>{#each lines as parts, i}<code class:hit={i === matched} data-line={i + 1}
					>{#each parts as token}{#if token.href}<a href={token.href} title={"Open reference for " + token.text}
								><Match text={token.text} {query} /></a
							>{:else}<span class={token.kind}><Match text={token.text} {query} /></span>{/if}{/each}{"\n"}</code
				>{/each}</pre>
	{/key}
{/snippet}
<section class="snippet" id="example-code" tabindex="-1" aria-label={isRecipeVariant ? "Recipe example" : "Generated code"}>
	{#if variants.length}
		<div class="variant-picker">
			<strong>Choose one approach</strong>
			<div class="ref-line">
				{#each variants as label}
					{@const choice = referenceSlug(label)}
					<a
						class="ref-btn"
						aria-current={selection.variant === choice ? "true" : undefined}
						href={url(files.find((f) => f.choice === choice))}
						onclick={visit}>{label}</a
					>
				{/each}
			</div>
		</div>
	{/if}
	{#if isRecipeVariant && replaceAdvice}
		<p class="replacement-guide" id="replace">
			<strong>What to replace</strong>
			<Match text={replaceAdvice} {query} />
		</p>
	{/if}
	{#if file}
		{#if selection.visible.length > 1}
			<nav class="file-tabs" aria-label="Files">
				<span class="snippet-tabs-kicker uppercase">{isRecipeVariant ? "Recipe Files" : isWizardVariant ? "Generated Files" : "Included Files"}</span>
				{#each selection.visible as item}
					<a class="ref-btn" aria-current={file === item ? "page" : undefined} href={url(item)} title={item.path} onclick={visit}>
						{#if isRecipeVariant}
							<span class="ref-label" aria-hidden="true">{item.language === "text" ? "TXT" : languageLabels[item.language]}</span>
						{/if}
						{item.tab}
					</a>
				{/each}
			</nav>
		{/if}
		{#if file.note}<p class="file-note"><Match text={file.note} {query} /></p>{/if}
		<div class="code-frame">{@render toolbar()}{@render listing(false)}</div>
		<dialog class="ref-dialog expanded-code" bind:this={dialog} aria-label="Expanded code" onclose={() => (expanded = false)}>
			{#if expanded}{@render toolbar()}{@render listing(true)}{/if}
		</dialog>
	{/if}
</section>

<style>
	.snippet:focus {
		outline: none;
	}
	.snippet {
		min-width: 0;
		scroll-margin-top: 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
		outline: none;
	}
	.snippet p {
		margin: 0;
		line-height: 1.45;
		color: var(--ref-muted);
		font-size: 0.92rem;
	}
	.snippet .variant-picker,
	.snippet .file-tabs,
	.code-tools,
	.code-name,
	.code-actions {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		flex-wrap: wrap;
		min-width: 0;
	}
	.snippet .variant-picker {
		justify-content: space-between;
		gap: 0.7rem;
	}
	.snippet .snippet-tabs-kicker {
		font-size: 0.74rem;
		color: var(--ref-muted);
		letter-spacing: 0.09em;
		margin-right: 0.4rem;
	}
	.snippet .file-tabs .ref-btn,
	.snippet .variant-picker .ref-btn,
	.snippet .code-actions .ref-btn {
		min-height: 2rem;
		padding: 0.35rem 0.64rem;
	}
	.snippet .file-tabs a[aria-current],
	.snippet .variant-picker a[aria-current],
	.snippet .code-actions button[aria-pressed="true"] {
		background: var(--ref-wash);
		border-color: var(--ref);
		color: var(--ref);
	}
	.replacement-guide {
		margin: 0;
		font-size: 0.94rem;
		color: var(--ref-muted);
		overflow-wrap: anywhere;
	}
	.replacement-guide strong {
		color: var(--ink);
		margin-inline-end: 0.4rem;
	}
	.file-tabs .ref-label {
		font-size: 0.72rem;
		padding: 0.12rem 0.35rem;
		border-radius: 0.3rem;
	}
	.code-frame {
		min-width: 0;
		border: 1px solid var(--ref-edge);
		border-radius: 0.85rem;
		background: #111215;
	}
	.code-tools {
		justify-content: space-between;
		background: var(--ref-head);
		padding: 0.55rem 0.8rem;
		position: sticky;
		top: 0;
		z-index: 2;
		border-bottom: 1px solid var(--ref-edge);
		border-radius: 0.8rem 0.8rem 0 0;
	}
	.code-name {
		font-size: 0.93rem;
		overflow-wrap: anywhere;
		flex: 1 1 14rem;
		gap: 0.45rem;
		flex-wrap: nowrap;
	}
	.code-actions {
		gap: 0.35rem;
	}
	.snippet .code-actions button.ref-icon {
		min-height: 2rem;
		width: 2rem;
	}
	.snippet pre {
		position: relative;
		margin: 0;
		border: 0;
		background: #101114;
		min-width: 0;
		color: #e6e6ef;
		font: 0.94rem/1.64 var(--ref-mono);
		border-radius: 0 0 0.8rem 0.8rem;
		padding: 0.9rem 0;
		overflow: auto;
		max-height: min(64vh, 42rem);
		tab-size: 4;
		text-align: left;
	}
	.snippet pre code {
		display: block;
		font: inherit;
		min-height: 1.64em;
		padding: 0 1rem;
		min-width: 100%;
		width: max-content;
		white-space: pre;
	}
	.snippet pre.wrap code {
		width: auto;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.numbers code {
		position: relative;
		padding-left: 4rem !important;
	}
	.numbers code:before {
		position: absolute;
		left: 0;
		content: attr(data-line);
		text-align: right;
		width: 2.9rem;
		user-select: none;
		color: #9299a8;
	}
	.snippet pre .hit {
		background: #ffffff0b;
	}
	.snippet pre :global(mark) {
		color: #fff;
		background: #856427;
	}
	.snippet pre code a {
		display: inline;
		border: 0;
		border-radius: 0;
		padding: 0;
		margin: 0;
		color: #9ed7ff;
		text-decoration: underline dotted #7293ac88;
		text-underline-offset: 3px;
		font: inherit;
	}
	.comment {
		color: #a1af9b;
	}
	.keyword {
		color: #daacfc;
	}
	.number {
		color: #ffbf89;
	}
	.method {
		color: #8bdce1;
	}
	.string {
		color: #bce6aa;
	}
	.custom {
		color: #ffda82;
		background: #f3b54112;
	}
	.snippet dialog.expanded-code {
		width: min(96vw, 100rem);
		max-width: none;
		padding: 0;
		max-height: 94dvh;
	}
	.expanded-code[open] {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		height: 94dvh;
		grid-template-columns: minmax(0, 1fr);
	}
	.expanded-code pre {
		max-height: none;
	}
	@media (max-width: 560px) {
		.code-tools {
			position: static;
			padding: 0.55rem;
		}
		.code-name {
			flex-basis: 100%;
		}
		.snippet pre {
			font-size: 0.87rem;
			tab-size: 2;
		}
		.snippet .code-actions button.ref-btn {
			font-size: 0.8rem;
			padding: 0.35rem 0.4rem;
		}
	}
</style>
