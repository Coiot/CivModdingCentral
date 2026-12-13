// Stable section and resource IDs are shared by the directory and site search.
// Do not derive them from names, as communities can rename or move.
// Community logos are local copies of the icons on Discord invites and subreddit pages.
export const communityGroups = [
	{
		id: "cmc",
		title: "Civ Modding Central",
		aliases: ["CMC"],
		items: [
			{
				id: "cmc-discord",
				name: "CMC Discord",
				platform: "Discord",
				url: "https://discord.gg/yf8jUXf",
				logo: "/icons/cmc-discord.png",
				description: "Chat with modders and follow project updates.",
				aliases: ["Civ Modding Central Discord", "Discord"],
			},
			{
				id: "cmc-reddit",
				name: "CMC Reddit",
				platform: "Reddit",
				url: "https://www.reddit.com/r/civmoddingcentral/",
				description: "Share a release or get feedback on your mod.",
				aliases: ["Civ Modding Central Reddit", "r/civmoddingcentral", "Reddit"],
			},
		],
	},
	{
		id: "help",
		title: "Get modding help",
		aliases: ["Modding Help & Resources", "modding help"],
		items: [
			{
				id: "civ-v-helpline",
				name: "Civ V Helpline",
				platform: "Discord",
				url: "https://discord.gg/XEsBCvz",
				logo: "/icons/civ-v-helpline.png",
				description: "Get help tracking down errors in your mod.",
				aliases: ["Civ V Modding Helpline", "Civ 5 Helpline", "troubleshooting"],
			},
			{
				id: "modding-resource-library",
				name: "Modding Resource Library",
				platform: "Discord",
				url: "https://discord.gg/unVWuXy",
				logo: "/icons/modding-resource-library.png",
				description: "Find guides, art assets and tools shared by modders.",
				aliases: ["resource library", "modding guides"],
			},
		],
	},
	{
		id: "resources",
		title: "Explore mods and designs",
		aliases: ["design references", "modding resources"],
		items: [
			{
				id: "civ-mod-google-map",
				name: "Civ Mod Google Map",
				platform: "Google Maps",
				url: "https://www.google.com/maps/d/viewer?mid=1bfxc1WS-cwFqfKmfeNcNir6z5Hs&ll=-3.81666561775622e-14%2C108.23139769111206&z=1",
				description: "See where modded civilizations start on the world map.",
				aliases: ["Civ 5 Mod TSLs", "Google My Maps", "true start locations"],
			},
			{
				id: "civ-mod-fandom-wiki",
				name: "Civ Mod Fandom Wiki",
				platform: "Fandom",
				url: "https://civilization-v-customisation.fandom.com/wiki/Custom_Historical_Civilizations",
				description: "Look up custom historical civilizations and their abilities.",
				aliases: ["Civ V Customisation Wiki", "Fandom wiki", "custom historical civilizations"],
			},
			{
				id: "civ-mod-designs",
				name: "Civ Mod Designs",
				platform: "Google Sheets",
				url: "https://docs.google.com/spreadsheets/d/1kop88EnlIpj_zeNBathtna7n8VWyDutJYWvpkLe3lmM/edit?gid=1361367536#gid=1361367536",
				description: "Compare designs for custom civilizations.",
				aliases: ["Public List of Civ 5 Custom Civilizations", "civ design spreadsheet"],
			},
		],
	},
	{
		id: "communities",
		title: "Connected communities",
		aliases: ["related communities"],
		items: [
			{
				id: "civ-battle-royale",
				name: "Civ Battle Royale",
				platform: "Reddit",
				url: "https://www.reddit.com/r/civbattleroyale/",
				logo: "/icons/civ-battle-royale.png",
				description: "Watch AI civilizations compete for world domination.",
				aliases: ["r/civbattleroyale", "CBR", "CBRX Reddit"],
			},
			{
				id: "civ-ai-games",
				name: "Civ AI Games",
				platform: "Discord",
				url: "https://discord.gg/AcXd6UE",
				logo: "/icons/civ-ai-games.png",
				description: "Discuss AI games and get help running your own.",
				aliases: ["CivAIGames", "CAG"],
			},
			{
				id: "fire-emblem-modding",
				name: "Fire Emblem Modding",
				platform: "Discord",
				url: "https://discord.gg/bCvvftW",
				logo: "/icons/fire-emblem-civ-v-modders.png",
				description: "Find tools and collaborators for Fire Emblem mods in Civ V.",
				aliases: ["Fire Emblem Civ V Modders", "FE modding"],
			},
		],
	},
];

export function communityHref(group, item) {
	const params = new URLSearchParams({ section: group.id });
	if (item) params.set("resource", item.id);
	return "/community-links?" + params;
}
