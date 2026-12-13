import { siteResourcesById } from "./guidedPlannerData.js";
import { CURATED_EVENT_NAMES, CURATED_LUA_EXAMPLES, CURATED_METHOD_NAMES } from "./luaQuickStarts.js";
import { luaHref, schemaHref } from "../utils/siteLinks.js";

const tables = [
	["Civilizations", "Define a civilization", "Check which keys connect a civ to its artwork, text, and settings."],
	["Leaders", "Set up a leader", "Look up leader records before linking a leader to a civ and a trait."],
	["Units", "Compare unit stats", "Find the base unit’s cost, combat strength, and art settings."],
	["Buildings", "Design a unique building", "Check a building’s cost, prerequisites, and bonuses."],
	["BuildingClasses", "Find a building’s base class", "Identify which building your unique will replace."],
	["UnitPromotions", "Explore unit promotions", "Look up combat bonuses and promotion requirements."],
	["Traits", "Define a unique ability", "See which bonuses you can set directly on a leader’s trait."],
	["Policies", "Look up policy effects", "Find a policy’s branch and the bonuses it grants."],
	["Civilization_BuildingClassOverrides", "Replace a building", "Connect a civilization to its unique building and the class it replaces."],
	["Civilization_UnitClassOverrides", "Replace a unit", "Check how a civilization gets its unique unit in place of the standard one."],
	["Building_YieldChanges", "Add building yields", "See how buildings grant food, gold, production, and other yields."],
	["Improvements", "Design a tile improvement", "Look up placement rules and the artwork used on the map."],
].map(([identifier, title, copy]) => ({ title, identifier, copy, href: schemaHref(identifier), kicker: "Schema table", action: "Explore table" }));

const patterns = [
	["unique-replacement-setup", "Set up a unique replacement", "Connect a unit or building to its base class without affecting other civs."],
	["dummy-building-scaffold", "Give a city a hidden bonus", "Use a dummy building to apply an effect in one city."],
	["unit-spawn-workflow", "Spawn a unit", "Choose a plot and create a unit there with the right starting bonuses."],
	["requirements-gate-pattern", "Set unlock conditions", "Check several requirements before allowing construction or training."],
	["city-capture-found-construct-hooks", "React to city events", "Run code when a city changes hands, a city is founded, or a building is completed."],
	["savedata-cooldown-once-per-city-once-per-player", "Limit repeat rewards", "Remember which cities or players have already received a bonus."],
	["promotion-chain-setup", "Link unit promotions", "Make one promotion a prerequisite for the next."],
	["per-turn-city-scanner", "Refresh city bonuses", "Check each city once per turn and update its effects."],
	["city-bought-plot-trigger", "Reward land purchases", "Grant a bonus when a city buys a tile."],
	["holy-city-largest-city-reward-resolver", "Choose a city for a reward", "Find the holy city or select another city if it’s unavailable."],
].map(([slug, title, copy]) => ({ title, copy, href: "/pattern-library?pattern=" + slug, kicker: "Pattern", action: "See example" }));

const tools = [
	...[
		["city-spy-naming", "Name cities and spies", "Turn lists of names into SQL and XML for your civilization."],
		["leader-behavior-tuning", "Tune leader behavior", "Set the priorities and diplomatic preferences of an AI leader."],
		["art-audio-setup", "Register art and audio", "Generate SQL for atlases, music, colors, and models."],
	].map(([slug, title, copy]) => ({ title, copy, href: "/template-generators?generator=" + slug, kicker: "Generator", action: "Open generator" })),
	...["mod-doctor", "modinfo-builder", "dds-converter", "map-viewer", "tech-tree-viewer", "civ-icon-maker"].map(id => {
		const { label, description, href } = siteResourcesById[id];
		return { title: label, copy: description, href, kicker: "Tool", action: "Open tool" };
	}),
];

const luaTitles = {
	AddNotification: "Notify a player",
	GetActivePlayer: "Find the active player",
	GetGameTurn: "Check the turn number",
	GetCapitalCity: "Find a player’s capital",
	Cities: "Visit each city",
	GetCityByID: "Find a city by ID",
	GetOwner: "Identify a city’s owner",
	SetNumRealBuilding: "Change a building count",
	GetReligiousMajority: "Find the majority religion",
	IsHasTech: "Check a team’s technology",
	CanTrain: "Check what a city can train",
	CanAirliftAt: "Check an airlift destination",
	InitUnit: "Create a unit",
	Units: "Visit each unit",
	GetUnitType: "Identify a unit type",
	PushMission: "Give a unit orders",
	SetHasPromotion: "Add or remove a promotion",
	SetImprovementType: "Change a tile improvement",
	SetResourceType: "Change a tile’s resource",
	PlotDistance: "Measure distance between tiles",
	BuildFinished: "When an improvement is built",
	CityCanConstruct: "Set building rules for a city",
	PlayerCanConstruct: "Set building rules for a player",
	PlayerCanTrain: "Set unit training rules",
	CityConstructed: "When a building is completed",
	CityTrained: "When a city trains a unit",
	CityCreated: "When a city finishes a project",
	PlayerCityFounded: "When a player founds a city",
	CityCaptureComplete: "When a city changes hands",
	CityBoughtPlot: "When a city gains a tile",
	SetPopulation: "When city population changes",
	CityConvertsReligion: "When a city changes religion",
	ReligionFounded: "When a religion is founded",
	CanHavePromotion: "Set promotion requirements",
	CanHaveUpgrade: "Set upgrade requirements",
	UnitPromoted: "When a unit earns a promotion",
	UnitUpgraded: "When a unit upgrades",
	UnitSetXY: "When a unit changes tiles",
	UnitPrekill: "Before a unit is removed",
	PlayerDoTurn: "On each player’s turn",
	PlayerAdoptPolicy: "When a player adopts a policy",
	PlayerAdoptPolicyBranch: "When a player adopts a policy branch",
	TeamSetHasTech: "When a team gains or loses a technology",
	TeamTechResearched: "When research is complete",
	CanDeclareWar: "Set rules for declaring war",
	DeclareWar: "When war begins",
	MakePeace: "When peace is signed",
	GreatPersonExpended: "When a Great Person is used",
	MinorAlliesChanged: "When a city-state alliance changes",
	MinorFriendsChanged: "When a city-state friendship changes",
};

export function libraryGroups(api) {
	function luaCard(name, event) {
		const entry = event ? api.gameEvents.find(item => item.name === name) : api.methods.find(item => item.methodName === name);
		if (!entry) return null;
		const dataset = event ? "game-events" : "methods";
		const example = CURATED_LUA_EXAMPLES[dataset + ":" + entry.id] || CURATED_LUA_EXAMPLES[dataset + ":" + name];
		return {
			kicker: event ? "Lua event" : "Lua method",
			title: luaTitles[name],
			identifier: event ? "GameEvents." + name : entry.family + entry.callSurface,
			copy: example?.summary || entry.summary,
			href: luaHref(entry.id, dataset),
			action: "View documentation",
		};
	}

	const lua = [...CURATED_METHOD_NAMES.map(name => luaCard(name, false)), ...CURATED_EVENT_NAMES.map(name => luaCard(name, true))].filter(Boolean);
	return [patterns, tables, lua, tools];
}

// Prefer fresh picks while still supporting small catalogs.
export function sampleEntries(pool, count, previous = []) {
	const available = pool.filter(item => !previous.includes(item));
	const picks = [];
	while (picks.length < count && picks.length < pool.length) {
		if (!available.length) available.push(...pool.filter(item => !picks.includes(item)));
		const index = Math.floor(Math.random() * available.length);
		picks.push(available.splice(index, 1)[0]);
	}
	return picks;
}
