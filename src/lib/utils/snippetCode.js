import { luaHref } from "./siteLinks.js";

const identifier = /\b[A-Z][A-Z0-9_]*_[A-Z0-9_]+\b/g;
export function exampleIdentifiers(files) {
	const keys = new Set(files.flatMap((file) => file.code.match(identifier) ?? []));
	return [...keys].filter((key) => /(?:^|_)CMC_|^BUILDING_DUMMY_|_FLOATING_ARCHIVES(?:_|$)/.test(key));
}

export function codeReferences(api, points) {
	const urls = new Map();
	for (const event of api.gameEvents) urls.set("GameEvents." + event.name, luaHref(event.id, "game-events"));
	// Overloaded method names need a disambiguating family or a curated link.
	for (const method of api.methods) {
		const name = method.methodName;
		urls.set(name, urls.has(name) ? null : luaHref(method.id));
	}
	for (const point of points) {
		if (point.href.startsWith("/schema-browser")) urls.set(point.label, point.href);
		if (point.href.startsWith("/lua-api-explorer")) urls.set(point.label.split(":").pop(), point.href);
	}
	return urls;
}

const lua = /^(?:and|break|do|else|elseif|end|false|for|function|if|in|local|nil|not|or|repeat|return|then|true|until|while)$/;
const sql =
	/^(?:add|alter|as|begin|by|case|commit|create|delete|distinct|drop|else|end|exists|from|group|if|in|inner|insert|into|join|left|like|limit|not|null|on|or|and|order|replace|select|set|table|then|union|update|values|when|where)$/i;
const tokens = /(--.*|<!--.*?(?:-->|$)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\bGameEvents\.\w+|\b[A-Za-z_]\w*|\b\d+(?:\.\d+)?|<\/?\w+)/g;
export function codeLines(code, language, links, custom) {
	return code.split("\n").map((line) => {
		const parts = [];
		function add(text, kind = "", href) {
			if (!text) return;
			const last = parts.at(-1);
			if (!href && last && !last.href && last.kind === kind) last.text += text;
			else parts.push({ text, kind, href });
		}
		if (language === "text") add(line);
		else if (language === "ini" && /^\s*[;#]/.test(line)) add(line, "comment");
		else {
			const chunks = line.split(tokens);
			chunks.forEach((text, i) => {
				if (!text) return;
				if (i % 2 === 0) return add(text);
				if (text.startsWith("--") || text.startsWith("<!--")) return add(text, "comment");
				if (/^['"]/.test(text)) {
					for (const part of text.split(/(\b[A-Z][A-Z0-9_]+\b)/)) add(part, custom.has(part) ? "custom" : "string");
					return;
				}
				const word = text.replace(/^<\/?/, "");
				const method = language === "lua" && /^\s*\(/.test(chunks[i + 1]);
				const href = (language !== "lua" || method || word.startsWith("GameEvents.") || chunks[i - 1].endsWith(".")) && links.get(word);
				if (href) {
					add(text.slice(0, text.length - word.length));
					add(word, "reference", href);
				} else if (custom.has(text)) add(text, "custom");
				else if (/^\d/.test(text)) add(text, "number");
				else if (
					(language === "xml" && text.startsWith("<")) ||
					(language === "lua" && lua.test(text)) ||
					(language === "sql" && sql.test(text)) ||
					(language === "ini" && /^\s*=/.test(chunks[i + 1]))
				)
					add(text, "keyword");
				else if (method || (language === "lua" && /^(Players|GameInfoTypes|GameInfo|Game|Map|Teams)$/.test(text))) add(text, "method");
				else add(text);
			});
		}
		return parts;
	});
}
