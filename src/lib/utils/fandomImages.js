import { md5HexText } from "../civ5mod/modinfo.js";

// These English wikis use the same name for their Fandom host and image repository.
const fileRedirect = /^https?:\/\/(civilization(?:-v-customisation)?)\.fandom\.com\/wiki\/Special:Redirect\/file\/([^?#]+)$/i;

export function resolveFandomImageUrl(url) {
	const match = typeof url === "string" && fileRedirect.exec(url);
	if (!match) return url;
	try {
		const title = decodeURIComponent(match[2]).normalize("NFC").trim().replace(/[ _]+/g, "_");
		if (!title || title.includes("/")) return url;
		const filename = title[0].toUpperCase() + title.slice(1);
		// MediaWiki shards originals by the MD5 of the canonical UTF-8 filename.
		const hash = md5HexText(filename).toLowerCase();
		return `https://static.wikia.nocookie.net/${match[1].toLowerCase()}/images/${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(filename)}/revision/latest?format=original`;
	} catch {
		return url;
	}
}

export function resolvePediaArtwork(entry) {
	const presentation = { ...entry.presentation };
	for (const key of ["mapImageUrl", "iconImageUrl", "leaderSceneImageUrl"]) {
		if (presentation[key]) presentation[key] = resolveFandomImageUrl(presentation[key]);
	}
	return {
		...entry,
		presentation,
		uniques: (entry.uniques || []).map(unique => ({ ...unique, artUrl: resolveFandomImageUrl(unique.artUrl) })),
	};
}
