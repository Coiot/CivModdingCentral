export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 32 * 1024 * 1024;
export const MAX_BUNDLE_PIXELS = 64 * 1024 * 1024;

export async function readPngDimensions(file) {
	if (file.size > MAX_UPLOAD_BYTES) throw new Error("Choose a PNG no larger than 20 MiB.");
	const header = new DataView(await file.slice(0, 33).arrayBuffer());
	if (header.byteLength < 33 || header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452) {
		throw new Error("Choose a PNG file with a valid image header.");
	}
	const width = header.getUint32(16);
	const height = header.getUint32(20);
	if (!width || !height) throw new Error("PNG dimensions are invalid.");
	if (width * height > MAX_IMAGE_PIXELS) throw new Error("PNG exceeds the 32 megapixel conversion limit.");
	return { width, height };
}
