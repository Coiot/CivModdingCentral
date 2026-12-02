import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { isGalleryHost } from "../../src/lib/data/gameArtGallery.js";

const types = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json",
	".png": "image/png",
	".webp": "image/webp",
};

export function localArtGalleryPlugin(root) {
	function install(server) {
		server.middlewares.use("/_local-art", async (req, res) => {
			function missing() {
				res.statusCode = 404;
				res.end();
			}
			try {
				const url = new URL(req.url, "http://localhost");
				const host = new URL("http://" + req.headers.host).hostname;
				const remote = req.socket.remoteAddress;
				if (!isGalleryHost(host) || !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(remote)) return missing();
				if (req.method !== "GET" && req.method !== "HEAD") return missing();
				const path = decodeURIComponent(url.pathname);
				let file;
				if (/^\/(manifest\.json|images\/[a-f0-9]{20}(-sm)?\.webp)$/.test(path)) {
					file = resolve(root, ".cache/art-gallery", "." + path);
				} else if (/^\/viewer\/(index\.html|leaders\.json|[\w.-]+\.js|scenes\/[a-z0-9-]+\/[\w .-]+\.(bin|json|png|webp|rgba))$/.test(path)) {
					file = resolve(root, ".cache/leader-scene/site", path.slice("/viewer/".length));
				} else return missing();
				const info = await stat(file);
				if (!info.isFile()) return missing();
				res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
				res.setHeader("Content-Length", info.size);
				res.setHeader("Cache-Control", "private, no-cache");
				if (req.method === "HEAD") return res.end();
				const stream = createReadStream(file);
				res.on("close", () => stream.destroy());
				stream.on("error", () => res.destroy());
				stream.pipe(res);
			} catch {
				missing();
			}
		});
	}

	return {
		name: "local-game-art-gallery",
		configResolved(config) {
			// Serve the extracted files only through the loopback middleware.
			config.server.fs.deny.push("**/.cache/art-gallery/**", "**/.cache/leader-scene/**");
		},
		configureServer: install,
		configurePreviewServer: install,
	};
}
