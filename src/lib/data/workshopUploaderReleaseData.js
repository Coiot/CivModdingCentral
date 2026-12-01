export const CURRENT_VERSION = "1.1.7";
const downloadBase = `https://github.com/Coiot/cmc-workshop-uploader/releases/download/v${CURRENT_VERSION}/`;

// Add the exact GitHub asset name after verifying the public download.
const platforms = [
	{
		id: "macos",
		title: "macOS",
		architecture: "Apple Silicon",
		format: "DMG",
		asset: "CMC-Workshop-Uploader-1.1.7-macOS-arm64.dmg",
	},
	{ id: "linux", title: "Linux", architecture: "x64", format: "AppImage", asset: "", alternatives: [] },
	{ id: "windows", title: "Windows", architecture: "x64", format: "EXE", asset: "" },
];

export const workshopUploaderDownloadCards = platforms.map(({ id, title, architecture, format, asset, alternatives = [] }) => ({
	id,
	title,
	formats: `${architecture} · ${format}`,
	copy: asset ? `Version ${CURRENT_VERSION} for ${title} (${architecture}).` : `The ${title} ${architecture} build is in development.`,
	actionLabel: asset ? `Download ${format}` : "Coming soon",
	available: Boolean(asset),
	href: asset ? downloadBase + encodeURIComponent(asset) : null,
	alternatives: alternatives.map(({ label, asset }) => ({ label, href: downloadBase + encodeURIComponent(asset) })),
}));
