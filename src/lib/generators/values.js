export function stripPrefix(value, prefix) {
	return String(value || "").startsWith(prefix) ? String(value).slice(prefix.length) : String(value || "");
}

export function normalizeIdentifier(value, fallback) {
	const normalized = String(value ?? "")
		.trim()
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "")
		.replace(/_+/g, "_");

	return normalized || fallback;
}

export function normalizeKey(value, prefix, fallbackSuffix) {
	const normalized = normalizeIdentifier(value, fallbackSuffix);
	return normalized.startsWith(prefix) ? normalized : `${prefix}${normalized}`;
}

export function buildFileStem(value) {
	const raw = String(value || "")
		.split("_")
		.filter(Boolean)
		.map((part) => part.charAt(0) + part.slice(1).toLowerCase())
		.join("");

	return raw || "CustomCiv";
}

export function normalizeDisplayName(value, fallback) {
	const normalized = String(value ?? "")
		.trim()
		.replace(/\s+/g, " ");

	return normalized || fallback;
}

export function sanitizeFileSegment(value, fallback) {
	const normalized = String(value ?? "")
		.replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
		.trim();

	return normalized || fallback;
}

export function escapeXml(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export function escapeSqlLiteral(value) {
	return String(value ?? "").replace(/'/g, "''");
}
