<script module>
	import { autocompletion, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
	import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
	import { SQLite, SQLDialect, sql } from "@codemirror/lang-sql";
	import { bracketMatching, HighlightStyle, syntaxHighlighting, syntaxTree } from "@codemirror/language";
	import { Compartment, EditorState } from "@codemirror/state";
	import { EditorView, keymap, lineNumbers } from "@codemirror/view";
	import { tags } from "@lezer/highlight";

	// Use the same quoting as the generated queries for names like Index and Default.
	const dialect = SQLDialect.define({ ...SQLite.spec, identifierQuotes: '"`[' });
	const colors = syntaxHighlighting(HighlightStyle.define([
		{ tag: [tags.keyword, tags.typeName], color: "#d9aff9" },
		{ tag: tags.string, color: "#c5ec9e" },
		{ tag: [tags.special(tags.string), tags.standard(tags.name)], color: "#a7daf8" },
		{ tag: [tags.bool, tags.number, tags.null], color: "#ffc999" },
		{ tag: tags.comment, color: "#a0adbd", fontStyle: "italic" },
	]));
	const theme = EditorView.theme({
		"&": { border: "1px solid var(--ref-edge)", borderRadius: ".7rem", backgroundColor: "var(--ref-field)", color: "#e0edf9" },
		"&.cm-focused": { borderColor: "var(--ref)", outline: "1px solid var(--ref)" },
		".cm-scroller": { fontFamily: "var(--ref-mono)", lineHeight: "1.55", maxHeight: "var(--sql-max)", borderRadius: "inherit" },
		".cm-content": { padding: ".6rem 0", minHeight: "var(--sql-min)", caretColor: "var(--ref)" },
		".cm-line": { padding: "0 .75rem" },
		".cm-gutters": { backgroundColor: "var(--ref-panel)", borderRight: "1px solid var(--ref-line)", color: "#96a8ba" },
		".cm-lineNumbers .cm-gutterElement": { padding: "0 .5rem" },
		".cm-tooltip": { border: "1px solid var(--ref-edge)", backgroundColor: "var(--ref-panel)", color: "var(--ink)", maxWidth: "min(34rem, 80vw)" },
		".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--ref-wash)", color: "var(--ref)" },
	}, { dark: true });

	function typeCompletions(tables) {
		const keys = new Set();
		for (const table of tables) {
			for (const row of table.rows) if (typeof row.Type === "string" && row.Type) keys.add(row.Type);
		}
		const options = Array.from(keys, (label) => ({ label, type: "constant" }));
		return ({ state, pos }) => {
			const node = syntaxTree(state).resolveInner(pos, -1);
			if (node.name !== "String" || !/^'\w+$/.test(state.sliceDoc(node.from, pos))) return null;
			return { from: node.from + 1, options, validFor: /^\w+$/ };
		};
	}
</script>

<script>
	import { untrack } from "svelte";

	let { label, value, oninput, onrun, readonly = false, tables, tableName, compact = false } = $props();
	let host, editor;
	const lock = new Compartment();
	const run = () => {
		if (!readonly) onrun();
		return true;
	};
	const extensions = $derived([
		lineNumbers(), EditorView.lineWrapping, history(), closeBrackets(), bracketMatching(), colors, theme,
		sql({
			dialect,
			schema: Object.fromEntries(tables.map((table) => [table.name, table.columns.map((col) => col.name)])),
			defaultTable: tableName,
			upperCaseKeywords: true,
		}),
		dialect.language.data.of({ autocomplete: typeCompletions(tables) }),
		autocompletion({ selectOnOpen: false }),
		keymap.of([{ key: "Ctrl-Enter", run }, { key: "Meta-Enter", run }, ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
		EditorView.contentAttributes.of({ "aria-label": label, autocapitalize: "off", spellcheck: "false" }),
		EditorView.updateListener.of(({ docChanged, state }) => {
			if (docChanged) oninput(state.doc.toString());
		}),
	]);

	function createState(doc, locked) {
		return EditorState.create({ doc, extensions: [extensions, lock.of(EditorState.readOnly.of(locked))] });
	}
	$effect(() => {
		const state = createState(untrack(() => value), untrack(() => readonly));
		editor = new EditorView({ parent: host, state });
		return () => editor.destroy();
	});
	$effect(() => {
		// Only an external replacement (e.g. loading an example) starts a new undo history.
		if (editor.state.doc.toString() !== value) editor.setState(createState(value, readonly));
		else if (editor.state.readOnly !== readonly) editor.dispatch({ effects: lock.reconfigure(EditorState.readOnly.of(readonly)) });
	});

	export function focus() {
		editor?.focus();
	}
</script>

<div class={["sql-field", { compact }]} bind:this={host}></div>

<style>
	.sql-field {
		--sql-min: 7.5rem;
		--sql-max: 18rem;
		min-width: 0;
		font-size: 0.92rem;
	}
	.compact {
		--sql-min: 4rem;
		--sql-max: 10rem;
	}
	:global(.ref-board.wide) .sql-field:not(.compact) {
		--sql-max: 55dvh;
	}
	@media (max-width: 760px) {
		.sql-field { font-size: 1rem; }
	}
</style>
