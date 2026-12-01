export const CURRENT_VERSION = "1.1.7";
const downloadBase = `https://github.com/Coiot/cmc-workshop-uploader/releases/download/v${CURRENT_VERSION}/`;

// Filenames match the assets published on the versioned GitHub release.
const platforms = [
	{
		id: "macos",
		title: "macOS",
		architecture: "Apple Silicon",
		format: "DMG",
		asset: "CMC-Workshop-Uploader-1.1.7-macOS-arm64.dmg",
	},
	{
		id: "linux",
		title: "Linux",
		architecture: "x64",
		format: "AppImage",
		asset: "CMC-Workshop-Uploader-1.1.7-Linux-x64.AppImage",
		testBuild: true,
		instructions: "Allow the AppImage to run as a program, then open it.",
	},
	{
		id: "windows",
		title: "Windows",
		architecture: "x64",
		format: "ZIP",
		asset: "CMC-Workshop-Uploader-1.1.7-Windows-x64.zip",
		testBuild: true,
		instructions: "Extract the ZIP, then open CMC Workshop Uploader.exe from the extracted folder.",
	},
];

export const workshopUploaderDownloadCards = platforms.map(({ id, title, architecture, format, asset, testBuild = false, instructions, alternatives = [] }) => ({
	id,
	title,
	formats: `${architecture} · ${format}${testBuild ? " · Test build" : ""}`,
	copy: instructions ?? (asset ? `Version ${CURRENT_VERSION} for ${title} (${architecture}).` : `The ${title} ${architecture} build is in development.`),
	actionLabel: asset ? `Download ${format}` : "Coming soon",
	available: Boolean(asset),
	href: asset ? downloadBase + encodeURIComponent(asset) : null,
	alternatives: alternatives.map(({ label, asset }) => ({ label, href: downloadBase + encodeURIComponent(asset) })),
}));
