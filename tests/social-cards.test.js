import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { CARD_HEIGHT, CARD_WIDTH, fitText } from "../scripts/lib/socialCardLayout.mjs";
import { ROUTE_SEO, socialCardPath, socialPreview, topLevelSeo } from "../src/lib/seo/pageMetadata.js";

test("card headings preserve long names within the illustrated layout", () => {
	const ctx = createCanvas(CARD_WIDTH, CARD_HEIGHT).getContext("2d");
	for (const title of ["The Afsharids", "Civ V Modding Tools & References", "W".repeat(95), "Purépecha (Tangáxuan II)"]) {
		const fit = fitText(ctx, title, "CMC Heading", 76, 554, 208);
		ctx.font = `${fit.size}px "CMC Heading"`;
		assert.equal(fit.lines.join("").replaceAll(" ", ""), title.replaceAll(" ", ""));
		assert.ok(fit.leading * fit.lines.length <= 208);
		for (const line of fit.lines) assert.ok(ctx.measureText(line).width <= 554);
		if (title === "The Afsharids") assert.equal(fit.lines.length, 1);
	}
});

test("curated HTML entrypoints advertise the same wide JPEGs as client navigation", () => {
	for (const path of ["/", "/workshop-uploader", "/civ5mod-packager", "/community-links", "/dds-converter", "/modinfo-builder"]) {
		const html = readFileSync(new URL(`..${path.replace(/\/$/, "")}/index.html`, import.meta.url), "utf8");
		const { image } = topLevelSeo(path);
		for (const tag of ['property="og:image"', 'name="twitter:image"']) assert.ok(html.includes(`${tag} content="${image}"`), path);
		assert.ok(html.includes('property="og:image:type" content="image/jpeg"'));
		assert.ok(html.includes(`property="og:image:width" content="${CARD_WIDTH}"`));
		assert.ok(html.includes(`property="og:image:height" content="${CARD_HEIGHT}"`));
		assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
	}
});

test("tool preview revisions change public URLs without changing file paths or individual Pedia images", () => {
	for (const path of Object.keys(ROUTE_SEO)) {
		const image = new URL(topLevelSeo(path).image);
		assert.equal(image.pathname, socialCardPath(path));
		assert.ok(image.searchParams.get("v"), path);
	}
	const entry = socialPreview("/modded-civs-pedia/civilizations/rome", "Rome");
	assert.equal(new URL(entry.image).search, "");
});

test("Pedia pages of different kinds keep distinct preview URLs for the same slug", () => {
	const urls = ["author", "civilizations", "collection", "category"].map(kind => socialPreview(`/modded-civs-pedia/${kind}/rome`, "Rome").image);
	assert.equal(new Set(urls).size, urls.length);
	assert.equal(topLevelSeo("/unknown").image, topLevelSeo("/").image);
});

test("each Pedia build path owns one preview, including legacy entries with the same slug", async () => {
	const { buildPediaRouteManifest } = await import("../scripts/lib/pediaRouteManifest.mjs");
	const { pediaRoutes } = await buildPediaRouteManifest();
	const paths = pediaRoutes.map(route => route.path);
	assert.equal(paths.length, new Set(paths).size);
	for (const slug of ["emeraldrange", "explosive-watermelon", "30th-anniversary-civs"]) {
		assert.ok(paths.includes("/modded-civs-pedia/category/" + slug));
	}
});
