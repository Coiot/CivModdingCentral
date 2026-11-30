export function normalizeSearchText(value) {
	return String(value ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
		.normalize("NFC")
		.replace(/[^\p{L}\p{M}\p{N}.+#]+/gu, " ")
		.trim();
}
