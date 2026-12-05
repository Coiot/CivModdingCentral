import { DEFAULT_ROBOTS, SITE_NAME, SITE_URL, socialPreview } from "./pageMetadata.js";

export function uniquePageSeo(group) {
	const description = group.rows.length
		? `Browse ${group.rows.length} ${group.rows.length === 1 ? "unique" : "uniques"} and their civilizations in the ${group.title} list.`
		: "Browse Civilization V uniques by category or by the unit, building, or improvement they replace.";
	return {
		title: group.title + " | Modded Civs Pedia | Civ Modding Central", description,
		pageType: "CollectionPage", openGraphType: "website", pathname: group.path,
		canonical: SITE_URL + group.path, parentPath: "/modded-civs-pedia", parentName: "Modded Civs Pedia",
		authorName: SITE_NAME, robots: DEFAULT_ROBOTS, ...socialPreview(group.path, group.title),
	};
}
