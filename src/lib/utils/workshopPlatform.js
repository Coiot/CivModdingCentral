// Browser identifiers can describe a compatibility mode. Only highlight a
// download when the browser also indicates a supported CPU architecture.
export async function workshopPlatform(browser) {
	const { userAgentData: hints, userAgent = "", maxTouchPoints = 0 } = browser;
	if (hints?.mobile || /Android|CrOS|Mobile|iPhone|iPad|iPod/i.test(userAgent)) return null;
	if (maxTouchPoints > 1 && /Mac/i.test(browser.platform)) return null;

	const os = hints?.platform || userAgent;
	const platform = /macOS|Macintosh/i.test(os) ? "macos" : /Windows/i.test(os) ? "windows" : /Linux/i.test(os) ? "linux" : null;
	if (!platform) return null;

	try {
		const cpu = await hints?.getHighEntropyValues?.(["architecture", "bitness"]);
		if (cpu?.architecture) {
			if (cpu.bitness !== "64") return null;
			return cpu.architecture === (platform === "macos" ? "arm" : "x86") ? platform : null;
		}
	} catch {
		// Browsers can restrict client hints. Use explicit CPU tokens if present.
	}

	if (platform === "macos") return /arm64|aarch64/i.test(userAgent) ? platform : null;
	return /\b(x86_64|amd64|x64)\b/i.test(userAgent) && !/arm|aarch64/i.test(userAgent) ? platform : null;
}
