import { referenceSlug } from "./siteLinks.js";
import { LOOKUP_EXAMPLES, CURATED_LUA_EXAMPLES, CURATED_METHOD_NAMES, CURATED_EVENT_NAMES, LUA_PATTERN_SEE_ALSO } from "../data/luaQuickStarts.js";

// Checked against the BNW game event calls and the Lua script system dispatcher.
// These describe how callback results combine, not what the caller does with them.
export const eventRules = {
	Hook: { returns: "No return required", listeners: "Each callback runs. The game ignores its return value." },
	All: { returns: "Boolean", listeners: "Every callback must return true for the test to pass.", fallback: "true" },
	Any: { returns: "Boolean", listeners: "The test passes if at least one callback returns true.", fallback: "false" },
	Acc: { returns: "Number", listeners: "The game adds the numeric results of all callbacks.", fallback: "0" },
};

const triggers = {
	BuildFinished: "A build finishes on a plot.",
	CanDeclareWar: "The game checks whether one team may declare war on another.",
	CanDisplaceCivilian: "The game checks whether a civilian can be displaced.",
	CanHaveAnyUpgrade: "The game checks for any available unit upgrade.",
	CanHavePromotion: "The game checks whether a unit can receive a promotion.",
	CanHaveUpgrade: "The game checks a specific unit upgrade.",
	CanLoadAt: "A unit checks for a place to load.",
	CannotParadropFrom: "The game checks restrictions on the starting plot of a paradrop.",
	CanParadropFrom: "A unit checks whether it can paradrop from this plot.",
	CanRaze: "A player checks whether a city can be razed.",
	CanRazeOverride: "The game checks an exception to city razing rules.",
	CanRebaseInCity: "An aircraft checks a city as a destination.",
	CanRebaseTo: "An aircraft checks a plot as a destination.",
	CanSaveUnit: "The game checks whether a unit can be saved from removal.",
	CanStartMission: "A unit checks whether a mission can start.",
	CircumnavigatedGlobe: "A team completes circumnavigation.",
	CityBoughtPlot: "A city acquires a plot through a purchase or border growth.",
	CityBuildingsIsBuildingSellable: "The game checks whether a building may be sold.",
	CityCanAcquirePlot: "A city checks whether it can acquire a plot.",
	CityCanBuyAnyPlot: "A city checks whether it can buy any plot.",
	CityCanBuyPlot: "A city checks a specific plot purchase.",
	CityCanConstruct: "A city checks whether it can construct a building.",
	CityCanCreate: "A city checks whether it can complete a project.",
	CityCanMaintain: "A city checks whether it can run a process.",
	CityCanPrepare: "A city checks whether it can prepare a specialist.",
	CityCanTrain: "A city checks whether it can train a unit type.",
	CityCaptureComplete: "A captured city has changed hands.",
	CityConstructed: "A city finishes or purchases a building.",
	CityConvertsReligion: "A city changes its majority religion.",
	CityCreated: "A city completes a project. Use PlayerCityFounded for a new city.",
	CitySoldBuilding: "A player sells a building in a city.",
	CityStrategyCanActivate: "The AI evaluates a city strategy.",
	CityTrained: "A city finishes or purchases a unit.",
	DeclareWar: "Two teams enter a state of war.",
	EconomicStrategyCanActivate: "The AI evaluates an economic strategy.",
	GameCoreTestVictory: "The game evaluates victory conditions.",
	GameCoreUpdateBegin: "A game core update begins.",
	GameCoreUpdateEnd: "A game core update finishes.",
	GatherPerTurnReplayStats: "The game collects replay statistics for a player.",
	GetFounderBenefitsReligion: "The game resolves the religion used for founder benefits.",
	GetReligionToFound: "The game chooses a religion for a player to found.",
	GetReligionToSpread: "The game chooses a religion for a player to spread.",
	GoodyHutCanResearch: "An ancient ruin checks a potential technology reward.",
	GoodyHutTechResearched: "An ancient ruin grants a technology.",
	GreatPersonExpended: "A player expends a Great Person.",
	IsAbleToMakePeace: "The game checks whether a player may make peace.",
	MakePeace: "Two teams make peace.",
	MilitaryStrategyCanActivate: "The AI evaluates a military strategy.",
	MinorAlliesChanged: "A player gains or loses ally status with a city state.",
	MinorFriendsChanged: "A player gains or loses friend status with a city state.",
	NaturalWonderDiscovered: "A team discovers a natural wonder.",
	NuclearDetonation: "The game processes a nuclear detonation.",
	PantheonFounded: "A player establishes a pantheon.",
	ParadropAt: "A unit completes a paradrop.",
	PlayerAdoptPolicy: "A player adopts a social policy.",
	PlayerAdoptPolicyBranch: "A player opens a policy branch.",
	PlayerCanAdoptPolicy: "A player checks whether a policy is available.",
	PlayerCanAdoptPolicyBranch: "A player checks whether a policy branch is available.",
	PlayerCanConstruct: "A player checks building eligibility across the empire.",
	PlayerCanCreate: "A player checks project eligibility.",
	PlayerCanEverResearch: "The game checks whether a player can ever research a technology.",
	PlayerCanFoundPantheon: "The game checks whether a player can found a pantheon.",
	PlayerCanFoundReligion: "The game checks whether a player can found a religion.",
	PlayerCanMaintain: "A player checks whether a process is available.",
	PlayerCanPrepare: "A player checks whether a specialist is available.",
	PlayerCanResearch: "The game checks whether a player can currently research a technology.",
	PlayerCanTrain: "A player checks unit eligibility across the empire.",
	PlayerCityFounded: "A player founds a city on the specified plot.",
	PlayerDoTurn: "At the start of each player’s turn.",
	PlayerPreAIUnitUpdate: "Before the AI updates a player’s units.",
	RebaseTo: "An aircraft rebases to a new plot.",
	ReligionEnhanced: "A player enhances a religion with additional beliefs.",
	ReligionFounded: "A player establishes a religion in a holy city.",
	SetAlly: "A city state changes allies.",
	SetPopulation: "A city updates its population.",
	TeamMeet: "Two teams meet.",
	TeamSetEra: "A team enters an era.",
	TeamSetHasTech: "A team gains or loses a technology.",
	TeamTechResearched: "A team updates its research count for a technology.",
	UiDiploEvent: "The game handles a diplomacy event from the interface.",
	UnitGetSpecialExploreTarget: "The AI looks for a special exploration target for a unit.",
	UnitKilledInCombat: "A unit dies in combat.",
	UnitPrekill: "Just before a unit is removed.",
	UnitPromoted: "A unit receives a promotion.",
	UnitSetXY: "A unit updates its map coordinates.",
	UnitUpgraded: "A unit is replaced by its upgrade.",
};
const summaries = {
	"City:GetID": "Returns the city ID used with the owner’s GetCityByID method.",
	"City:GetPopulation": "Returns the number of citizens in the city.",
	"Player:GetCivilizationType": "Returns the civilization type ID for this player.",
	"Player:GetTeam": "Returns the player’s team ID. Use it to access the team in Teams.",
	"Player:IsAlive": "Checks whether this player is still in the game.",
	"Unit:GetID": "Returns the unit’s ID within its owner’s units.",
	"Unit:GetPlot": "Returns the plot where the unit is located.",
	"Unit:IsHasPromotion": "Checks whether the unit has a particular promotion.",
	"Map.GetPlot": "Finds a map plot by its column and row.",
	"Plot:GetPlotCity": "Returns the city on this tile, or nil if the plot has no city.",
	"Plot:GetImprovementType": "Returns the improvement type ID, or −1 if the plot has no improvement.",
	"Plot:GetResourceType": "Returns the resource type visible to the specified team, or −1 if none is visible.",
	"Player:CanTrain": "Checks whether the player can train a unit under the current game rules.",
	"City:CanTrain": "Checks whether this particular city can train a unit.",
	"Player:GetCityByID": "Finds a city by its ID within this player’s cities.",
	"Player:GetUnitByID": "Finds a unit by its ID within this player’s units.",
	"City:SetNumRealBuilding": "Sets the number of real copies of a building in a city. Free copies are counted separately.",
	"City:GetNumBuilding": "Counts the copies of a building in the city.",
	"Player:InitUnit": "Creates a unit for this player at the given map coordinates and returns the unit.",
	"Unit:SetHasPromotion": "Grants or removes a promotion on a unit.",
	"Map.PlotDistance": "Returns the distance in hexes between two map coordinates.",
	"Unit:GetOwner": "Returns the ID of the player who owns the unit.",
	"GameEvents.PlayerDoTurn": "Use the player ID passed to the callback to run logic for the player taking a turn.",
};
const descriptions = {
	bContinue: "Check an order already in progress.",
	bTestVisible: "Test whether the option should be visible.",
	bIgnoreCost: "Skip the production cost check.",
	bIgnoreUniqueUnitStatus: "Ignore civilization restrictions on unique units.",
	bWillPurchase: "Check a purchase instead of production.",
	ePlayer: "Player ID. Use Players[ePlayer] to get the player.",
	eUnit: "Unit type ID.",
	iUnit: "Unit ID within the player’s units.",
	iNewUnit: "ID of the upgraded unit.",
	eTeam: "Team ID.",
	eFromTeam: "Acting team ID.",
	eToTeam: "Target team ID.",
	eFromPlayer: "Acting player ID.",
	eToPlayer: "Target player ID.",
	eBuilding: "Building type ID.",
	iBuilding: "Building type ID.",
	iCity: "City ID within the player’s cities.",
	eTech: "Technology type ID.",
	eUnitAI: "Initial AI role for the unit.",
	eFacingDirection: "Initial facing direction.",
	eImprovement: "Improvement type ID.",
	ePromotion: "Promotion type ID.",
	eUnitClass: "Unit class ID.",
	eProject: "Project type ID.",
	ePolicy: "Policy type ID.",
	ePolicyBranch: "Policy branch ID.",
	eReligion: "Religion ID.",
	eCS: "City state player ID.",
	eByPlayer: "Player responsible for the unit’s removal.",
	eOldPlayer: "Previous owner ID.",
	eNewPlayer: "New owner ID.",
	bCapital: "Whether the city was a capital.",
	iOldPop: "Population before capture.",
	bConquest: "Whether the city changed hands by conquest.",
	iGreatWorkCount: "Great Works recorded before transfer.",
	iCapturedGreatWorks: "Great Works captured.",
	bGold: "Whether gold was spent.",
	bFaithOrCulture: "Whether faith or culture was used.",
	bGoodyHut: "Whether an ancient ruin granted the upgrade.",
	bDelay: "Whether removal is delayed.",
	bGainedLost: "True for a gain, false for a loss.",
	iOldValue: "Previous value.",
	iNewValue: "New value.",
	eStrategy: "Strategy type ID.",
	bAlreadyFounded: "Whether the preferred religion has already been founded.",
	bFirst: "Whether this team discovered the wonder first.",
	bWar: "Whether war began with the team that owns this plot.",
	bBystander: "Whether war began with another affected team.",
	eOldAlly: "Previous ally’s player ID.",
	eNewAlly: "New ally’s player ID.",
	eEvent: "Diplomacy event ID.",
	eKilledPlayer: "Player ID of the previous owner.",
	eKilledUnit: "Type ID of the defeated unit.",
	eProcess: "Process type ID.",
	eSpecialist: "Specialist type ID.",
	eFeature: "Feature type ID.",
	eEra: "Era ID.",
	iNotification: "Notification type ID.",
	sMessage: "Full notification text.",
	sSummary: "Short notification title.",
	eMission: "Mission type ID.",
	bAppend: "Append to the mission queue.",
	bManual: "Mark as a manual order.",
	eMissionAI: "AI purpose of the mission.",
	pkMissionAIPlot: "Target plot for the mission AI.",
	pkMissionAIUnit: "Target unit for the mission AI.",
	iFlags: "Mission flags.",
	pkPlot: "Plot to check.",
	eBuilder: "Player responsible for the improvement.",
	iResourceNum: "Quantity of the resource.",
	bForMinorCivPlot: "Whether this resource is for a city state.",
};
const parameterOverrides = {
	"City:CanTrain": { iUnit: "Unit type ID to check." },
	"Player:GetCityByID": { id: "City ID belonging to this player." },
	"Player:GetUnitByID": { id: "Unit ID belonging to this player." },
	"City:SetNumRealBuilding": { iNewValue: "Number of real copies to keep. Use 0 to remove them." },
	"Unit:SetHasPromotion": { eIndex: "Promotion type ID.", bNewValue: "True to grant, false to remove." },
	"Plot:SetImprovementType": { eNewValue: "Improvement type ID." },
	"Plot:SetResourceType": { eNewValue: "Resource type ID." },
	"GameEvents.TeamSetHasTech": { bValue: "True when acquired, false when lost." },
	"GameEvents.TeamTechResearched": { iChange: "Change in the research count." },
	"GameEvents.SetPopulation": { iOldValue: "Previous population.", iNewValue: "New population." },
};
const extraTables = {
	"City:CanTrain": ["Units"],
	"City:SetNumRealBuilding": ["Buildings"],
	"Unit:GetUnitType": ["Units"],
	"GameEvents.UnitKilledInCombat": ["Units"],
	"Player:GetCivilizationType": ["Civilizations"],
	"Plot:GetImprovementType": ["Improvements"],
	"Plot:GetResourceType": ["Resources"],
};

function describe(title, parameter, event) {
	const { name, type } = parameter;
	if (parameterOverrides[title]?.[name]) return parameterOverrides[title][name];
	if (/^i(From|To)Plot[XY]$/.test(name)) return (name.startsWith("iFrom") ? "Origin" : "Destination") + (name.endsWith("X") ? " column." : " row.");
	if (/^i?(Plot)?[xXyY][12]?$/.test(name)) return name.toUpperCase().includes("X") ? "Map column." : "Map row.";
	if (/^eBelief\d*$/.test(name)) return "Belief ID.";
	if (/^iData(Extra|\d)?$/.test(name)) return "Context value specific to this operation.";
	if (event || title in summaries || CURATED_METHOD_NAMES.includes(title.split(/[.:]/).pop())) return descriptions[name];
	if (parameter.schemaTables?.length && type?.endsWith("Types")) return type.slice(0, -5) + " ID.";
}

// Some source links have only a label. Existing table references already
// appear in the database section, so resolve just the pattern and tool links.
const patterns = new Set([
	"Build Finished Trigger",
	"Plot Search Pattern",
	"Religion / Belief Condition Check",
	"Requirements Gate Pattern",
	"Religion Founded / Conversion Hooks",
	"Great Person Expended Reaction",
]);
function relatedLinks(source, key) {
	const links = new Map();
	for (const item of [...source.seeAlso, ...(LUA_PATTERN_SEE_ALSO[key] || [])]) {
		if (item.entryId) links.set(item.entryId, item);
		else {
			const href =
				item.href ||
				(patterns.has(item.label)
					? "/pattern-library?pattern=" + referenceSlug(item.label)
					: item.label === "Religion Support"
						? "/religion-support"
						: item.label === "Map Viewer"
							? "/map-viewer"
							: null);
			if (href) links.set(href, { ...item, href });
		}
	}
	return [...links.values()];
}

function buildEntry(source, event) {
	const name = event ? source.name : source.methodName;
	const title = event ? "GameEvents." + name : source.family + source.callSurface;
	const dataset = event ? "game-events" : "methods";
	const key = dataset + ":" + source.id;
	const parameters = source.parameters.map((p, index) => {
		let param = p;
		// Match the IDs passed by the BNW callbacks, and disambiguate repeated names.
		if (title === "City:CanTrain" && index === 0) param = { ...p, schemaTables: ["Units"] };
		// CvLuaPlayer reads these flags with lua_toboolean, which returns false for absent arguments.
		if (title === "Player:CanTrain" && index > 0) param = { ...p, optional: true, defaultValue: "false" };
		if (name === "CityTrained" && index === 2) param = { ...p, name: "iUnit", type: "int", schemaTables: [] };
		if (name === "UnitKilledInCombat" && index === 2) param = { ...p, type: "UnitTypes", schemaTables: ["Units"] };
		if (name === "CityCaptureComplete" && index === 4) param = { ...p, name: "eNewPlayer", type: "PlayerTypes" };
		if (name === "CityCaptureComplete" && index === 8) param = { ...p, name: "iCapturedGreatWorks" };
		if (name.startsWith("Religion") && p.name === "eBelief")
			param = { ...p, name: "eBelief" + (index - source.parameters.findIndex((p) => p.name === "eBelief") + 1) };
		return { ...param, description: describe(title, param, event) };
	});
	const args = parameters.map((p) => p.name).join(", ");
	const rule = eventRules[source.scope];
	const callback = "on" + name;
	const signature = event
		? title + ".Add(" + callback + ")"
		: (source.callKind === "static" ? title : source.family.toLowerCase() + source.callSurface) + "(" + args + ")";
	const registration = event
		? `local function ${callback}(${args})
    -- Add your logic here.${rule.fallback ? "\n    return " + rule.fallback : ""}
end

${signature}`
		: "";
	const tables = [
		...new Set([
			...source.schemaTables,
			...parameters.flatMap((p) => p.schemaTables || []),
			...source.relatedSchemaNotes.map((n) => n.table),
			...(extraTables[title] || []),
		]),
	];
	const example = LOOKUP_EXAMPLES[title] || CURATED_LUA_EXAMPLES[key] || CURATED_LUA_EXAMPLES[dataset + ":" + name] || source.example;
	const trigger = event ? triggers[name] || "The game requests scenario diplomacy modifier " + name.slice(-1) + "." : "";
	const summary = summaries[title] || source.summary || trigger;
	const gotchas =
		title === "Player:CanTrain"
			? ["Set bTestVisible to false to check actual eligibility. A specific city can still have extra requirements."]
			: [...source.gotchas];
	if (name === "CityTrained")
		gotchas.push("Pass iUnit to Players[ePlayer]:GetUnitByID(iUnit). Call GetUnitType() on the result to look up its Units row.");
	if (name === "UnitSetXY") gotchas.push("This event can run many times per turn. Check the owner and unit before scanning nearby plots.");
	if (name === "CityCaptureComplete")
		gotchas.push("The fifth argument identifies the new owner. Look up the captured city from the plot at iPlotX, iPlotY.");
	if (title === "City:CanTrain") gotchas.push("Use Player:CanTrain to check the general rules for a player. Use this method to check a specific city.");
	const targets = {
		names: [name, title, source.family, source.scope],
		signatures: [signature, source.displaySignature, source.returnType, source.callKind],
		parameters: parameters.flatMap((p) => [p.name, p.type, p.defaultValue, p.raw]),
		schema: tables,
	};
	const search = Object.fromEntries(Object.entries(targets).map(([key, items]) => [key, items.filter(Boolean).join(" ").toLowerCase()]));
	search.all = [...Object.values(search), summary.toLowerCase()].join(" ");
	return {
		...source,
		name,
		title,
		event,
		dataset,
		parameters,
		rule,
		signature,
		registration,
		tables,
		summary,
		trigger,
		example,
		search,
		gotchas,
		links: relatedLinks(source, key),
	};
}

export function luaCatalog(api) {
	const methods = api.methods.map((e) => buildEntry(e, false));
	const events = api.gameEvents.map((e) => buildEntry(e, true));
	const all = [...methods, ...events];
	const byId = new Map(all.map((e) => [e.id, e]));
	const frequent = [
		{ label: "Methods", items: CURATED_METHOD_NAMES.map((name) => methods.find((e) => e.name === name)) },
		{ label: "GameEvents", items: CURATED_EVENT_NAMES.map((name) => events.find((e) => e.name === name)) },
	];
	// Start the default list with the same two groups as the launcher.
	const entries = [...new Set([...frequent.flatMap((group) => group.items), ...all])];
	return { entries, byId, frequent };
}

export function luaSearch(entries, query, mode, sort) {
	const q = query
		.toLowerCase()
		.trim()
		.replace(/^gameevents\.(\w+)\.add.*$/, "gameevents.$1");
	const hits = !q ? [...entries] : entries.filter((e) => (e.search[mode] ?? e.search.all).includes(q));
	const score = (e) => {
		const name = e.name.toLowerCase(),
			title = e.title.toLowerCase();
		if (title === q || name === q) return 6;
		if (e.event && ["player" + q, "city" + q].includes(name)) return 5;
		if (name.startsWith(q) || title.startsWith(q)) return 4;
		if (name.endsWith(q)) return 3;
		return e.search.names.includes(q) ? 2 : 1;
	};
	if (sort === "relevance" && !q) return hits;
	const general = (e) => e.family === "Player" || (e.event && e.name.startsWith("Player"));
	return hits.sort((a, b) => {
		const priority =
			sort === "params"
				? b.parameters.length - a.parameters.length
				: sort === "schema"
					? b.tables.length - a.tables.length
					: sort === "alpha"
						? 0
						: score(b) - score(a);
		// Put the general player check before a narrower city check on tied matches.
		if (!priority && sort === "relevance" && q) {
			const rank = Number(general(b)) - Number(general(a));
			if (rank) return rank;
		}
		return priority || a.name.localeCompare(b.name) || a.title.localeCompare(b.title);
	});
}

export function highlightLua(code) {
	const parts = code.split(
		/(--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:Players|Teams|GameEvents|GameInfoTypes|GameInfo|Game|Map)\b|\b(?:and|break|do|else|elseif|end|false|for|function|if|in|local|nil|not|or|repeat|return|then|true|until|while|\d+)\b|\b[A-Za-z_]\w*(?=\s*\())/g,
	);
	return parts.map((text, i) => ({
		text,
		kind:
			i % 2 === 0
				? ""
				: text.startsWith("--")
					? "comment"
					: /^["']/.test(text)
						? "string"
						: /^(?:true|false|nil|\d+)$/.test(text)
							? "value"
							: /^[A-Z]/.test(text) && !parts[i + 1]?.trimStart().startsWith("(")
								? "global"
								: /^\w+$/.test(text) && parts[i + 1]?.trimStart().startsWith("(")
									? "function"
									: "keyword",
	}));
}
