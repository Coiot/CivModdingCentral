import { buildZipBlob } from "../map/zip.js";

// A re-imported download may already have a role and size, including the
// repeated suffix used by older versions of Icon Maker.
export function iconExportBase(name) {
	const value = String(name || "")
		.split(/[\\/]/).pop()
		.replace(/\.(png|dds|zip)$/i, "")
		.replace(/(?:[_ -]+(?:civ5[_ -]+)?(?:icons?|alpha)(?:[_ -]+256)?)+$/i, "")
		.replace(/[<>:"|?*\u0000-\u001f]/g, "_")
		.replace(/^[.\s]+|[.\s]+$/g, "");
	return value || "Civilization";
}

export function iconFilenames(name) {
	const base = iconExportBase(name);
	return {
		base,
		icon: base + "_icon_256.png",
		alpha: base + "_alpha_256.png",
		zip: base + "_icons_256.zip",
	};
}

export async function iconArchive(files, names) {
	const entries = await Promise.all(["icon", "alpha"].map(async role => ({
		name: names[role],
		content: new Uint8Array(await files[role].arrayBuffer()),
	})));
	return buildZipBlob(entries);
}
