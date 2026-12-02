export const gameArtGalleryPath = "/game-art-gallery";

export function isGalleryHost(hostname) {
	return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

export const localArtGallery = typeof location !== "undefined" && isGalleryHost(location.hostname);

export const gameArtGalleryResource = {
	id: "game-art-gallery",
	label: "Game Art Gallery",
	href: gameArtGalleryPath,
	description: "Explore leader scenes, icons, alpha masks, and artwork.",
	kind: "Gallery",
	status: "Coming soon",
	disabled: !localArtGallery,
};
