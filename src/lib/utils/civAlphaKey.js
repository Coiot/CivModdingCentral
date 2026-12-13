// Identify a catalog alpha by its mask, even after the browser has re-encoded
// the PNG for a saved project. The filename and RGB channels are irrelevant.
export function civAlphaKey({width, height, data}) {
	let hash = 0x811c9dc5;
	for (let i = 3; i < data.length; i += 4) {
		hash = Math.imul(hash ^ data[i], 0x01000193);
	}
	return width + "x" + height + "-" + (hash >>> 0).toString(16);
}
