// References are to the stock BNW core in Civ 5 Rebuilt, revision 3ca75ce56,
// src/gameplay/bnw/sdk/CvGameCoreDLL_Expansion2. The cutoffs below select
// details worth mentioning in prose. They are not thresholds used by the AI.
const list = new Intl.ListFormat("en", { style: "long", type: "conjunction" });
const high = value => value >= 7;
const low = value => value <= 3;

function section(title, sentences) {
	return { title, text: sentences.filter(Boolean).join(" ") };
}

// CvDiplomacyAI adds each bias to its own approach weight for each opponent.
// Only call out near-leaders together when they are elevated and close.
// If most values tie, describe an exceptional low bias instead of listing winners.
function describeApproaches(values, prefix) {
	const entries = Object.entries(values).map(([key, value]) => ({
		key: key.slice(prefix.length),
		label: key.slice(prefix.length, prefix.length + 1) + key.slice(prefix.length + 1).toLowerCase(),
		value,
	}));
	const max = Math.max(...entries.map(entry => entry.value));
	const min = Math.min(...entries.map(entry => entry.value));
	if (max - min < 2) return { keys: [], text: "" };

	const leaders = entries.filter(({ value }) => value === max || (high(value) && value === max - 1))
		.sort((a, b) => b.value - a.value);
	const names = group => list.format(group.map(entry => `${entry.label} (${entry.value})`));
	if (leaders.length <= 3 && leaders.length < entries.length) {
		const tied = leaders.every(({ value }) => value === max);
		const verb = leaders.length === 1 ? "has the highest starting bias" : tied ? "share the highest starting bias" : "have the strongest starting biases";
		return { keys: leaders.map(entry => entry.key), text: `${names(leaders)} ${verb}.` };
	}
	const trailing = entries.filter(entry => entry.value === min);
	return { keys: [], text: trailing.length <= 2 ? `${names(trailing)} ${trailing.length === 1 ? "gets" : "get"} the least support from the starting biases.` : "Several approaches start close together." };
}

// CvBuildingProductionAI::AddFlavorWeights, CvUnitProductionAI::AddFlavorWeights,
// and CvTechAI::AddFlavorWeights accumulate contributions from multiple flavors.
// Examples are positive Building_Flavors, Unit_Flavors or Technology_Flavors rows
// in stock Expansion2 Gameplay/XML (including the inherited expansion data).
const militaryChoices = {
	OFFENSE: ["Offense", "fielding Warriors"], DEFENSE: ["Defense", "training Spearmen"],
	CITY_DEFENSE: ["City Defense", "building Walls"], MILITARY_TRAINING: ["Military Training", "building Barracks"],
	RECON: ["Recon", "training Scouts"], RANGED: ["Ranged", "training Archers"],
	MOBILE: ["Mobile", "fielding Horsemen"], NAVAL: ["Naval", "building Frigates"],
	NAVAL_RECON: ["Naval Recon", "building Caravels"], AIR: ["Air", "building Bombers"],
	ANTIAIR: ["Air Defense", "fielding Anti-Aircraft Guns"], AIR_CARRIER: ["Air Carrier", "building Carriers"],
	NUKE: ["Nuke", "producing Atomic Bombs"],
};
const cityChoices = {
	RELIGION: ["Religion", "building Shrines", "makes a Shrine an attractive early build"],
	CULTURE: ["Culture", "building the Writers’ Guild", "helps the Writers’ Guild compete for production once Drama and Poetry is available"],
	GREAT_PEOPLE: ["Great People", "building Gardens", "makes a Garden a stronger choice in a city on a river or lake"], SCIENCE: ["Science", "building Libraries"],
	PRODUCTION: ["Production", "building Workshops"], GOLD: ["Gold", "building Markets"],
	WONDER: ["Wonder", "building the Great Library while it is available"], ESPIONAGE: ["Espionage", "building Constabularies"],
	ARCHAEOLOGY: ["Archaeology", "training Archaeologists"], SPACESHIP: ["Spaceship", "producing spaceship parts"],
	AIRLIFT: ["Airlift", "building Airports"], DIPLOMACY: ["Diplomacy", "researching Globalization"],
	INFRASTRUCTURE: ["Infrastructure", "researching Engineering"], WATER_CONNECTION: ["Water Connection", "building Harbors"],
};
const tradeChoices = {
	I_LAND_TRADE_ROUTE: ["Land Trade Route", "training Caravans"], I_SEA_TRADE_ROUTE: ["Sea Trade Route", "building Cargo Ships"],
	I_TRADE_ORIGIN: ["Trade Origin", "building Caravansaries"], I_TRADE_DESTINATION: ["Trade Destination", "building Markets"],
};

function flavorChoices(flavors, choices, limit) {
	const notable = Object.entries(choices).map(([key, [label, choice, highEffect]]) => ({
		value: flavors[`FLAVOR_${key}`], label, choice, highEffect,
	})).filter(({ value }) => Math.abs(value - 5) >= 3)
		.sort((a, b) => Math.abs(b.value - 5) - Math.abs(a.value - 5))
		.slice(0, limit);
	return notable.map(({ value, label, choice, highEffect }) => {
		const effect = high(value) ? (highEffect ?? `favors ${choice}`) : `gives ${choice} less weight`;
		return `${label} (${value}) ${effect}.`;
	}).join(" ");
}

function militarySummary(name, p, major, f) {
	// CvMilitaryAI::UpdateBaseData, CvGrandStrategyAI::{GetConquestPriority,GetCulturePriority}.
	const sentences = [];
	if (high(p.Boldness) || low(p.Boldness)) {
		sentences.push(`With Boldness at ${p.Boldness}, ${name} aims for a ${high(p.Boldness) ? "larger" : "smaller"} field army. That setting also ${high(p.Boldness) ? "raises" : "lowers"} the appeal of conquest, especially early in the game.`);
	}
	const warBias = Math.max(major.MAJOR_CIV_APPROACH_WAR, major.MAJOR_CIV_APPROACH_HOSTILE, major.MAJOR_CIV_APPROACH_DECEPTIVE);
	if (Math.abs(warBias - major.MAJOR_CIV_APPROACH_FRIENDLY) >= 3) {
		sentences.push(warBias > major.MAJOR_CIV_APPROACH_FRIENDLY
			? "The strongest of its War, Hostile, and Deceptive biases also outweighs Friendly in the conquest calculation."
			: "Its Friendly bias reduces the appeal of a conquest strategy.");
	}
	if (high(f.FLAVOR_CULTURE)) {
		sentences.push(`Culture (${f.FLAVOR_CULTURE}) gives a cultural victory an early pull, before tourism reveals how well the empire can compete.`);
	}
	if (high(f.FLAVOR_OFFENSE) && high(f.FLAVOR_DEFENSE)) {
		sentences.push("Offense and Defense both raise the military’s target size, so a leader with high values in both has reason to maintain more troops.");
	}
	sentences.push(flavorChoices(f, militaryChoices, 2));
	// CvMilitaryAI considers Use Nuke in its wartime launch rolls, separately from producing the unit.
	if (f.FLAVOR_USE_NUKE >= 8 || f.FLAVOR_USE_NUKE <= 2) {
		sentences.push(`Use Nuke (${f.FLAVOR_USE_NUKE}) makes the leader ${high(f.FLAVOR_USE_NUKE) ? "more" : "less"} willing to use an available nuclear weapon when a war is going badly.`);
	}
	return section("Military and victory plans", sentences);
}

const majorBehavior = {
	DECEPTIVE: "A deceptive stance shows up as friendly to the other civilization, so a cordial reception can conceal the leader’s intentions.",
	WAR: "A close rival that looks easy to defeat is a more attractive target for war.",
	HOSTILE: "This leader is more inclined to show hostility openly when relations sour.",
	GUARDED: "The leader is inclined to keep a wary diplomatic stance toward rivals.",
	AFRAID: "A threatening neighbor is more likely to draw a fearful response.",
	FRIENDLY: "The leader starts with a preference for cordial relations.",
	NEUTRAL: "The leader has a starting preference for keeping relations neutral.",
};

function diplomacySummary(p, major) {
	const approach = describeApproaches(major, "MAJOR_CIV_APPROACH_");
	const behavior = Object.keys(majorBehavior).find(key => approach.keys.includes(key));
	// CvDiplomacyAI: DoF and denouncement evaluations, IsDenounceFriendAcceptable,
	// dispute updates and diplomatic statement selection. DiploBalance has no decision consumer.
	const traits = [
		["DenounceWillingness", "Denounce Willingness", "adds weight to publicly denouncing a rival", "gives public denunciations less weight"],
		["Loyalty", "Loyalty", "helps a longstanding friendship survive when the partners become competitors", "makes a longstanding friend more vulnerable to denunciation once the two become competitors"],
		["WarmongerHate", "Warmonger Hate", "makes another ruler’s conquests a heavier diplomatic liability", "softens the diplomatic penalty the leader assigns to another ruler’s conquests"],
		["DoFWillingness", "Friendship willingness", "makes a declaration of friendship easier to secure", "gives the leader less reason to offer a declaration of friendship"],
		["VictoryCompetitiveness", "Victory Competitiveness", "heightens the sense of rivalry when another empire appears to be pursuing the same victory", "softens rivalry over a shared victory goal"],
		["WonderCompetitiveness", "Wonder Competitiveness", "makes losing a wonder race to another empire count more heavily in their dispute", "softens the dispute when another empire finishes a contested wonder first"],
		["Meanness", "Meanness", "makes a pointed complaint more likely if a rival befriends this leader’s enemy", "makes a pointed complaint less likely if a rival befriends this leader’s enemy"],
		["Chattiness", "Chattiness", "makes the leader more likely to comment on a World Congress proposal", "makes the leader less likely to comment on a World Congress proposal"],
	];
	const observations = traits.filter(([key]) => high(p[key]) || low(p[key]))
		.sort(([a], [b]) => Math.abs(p[b] - 5) - Math.abs(p[a] - 5))
		.slice(0, 3).map(([key, label, higher, lower]) => `${label} (${p[key]}) ${high(p[key]) ? higher : lower}.`);
	if (Math.abs(p.Neediness - p.Forgiveness) >= 3) {
		observations.push(`With Neediness at ${p.Neediness} and Forgiveness at ${p.Forgiveness}, refusing a request to denounce someone is ${p.Neediness > p.Forgiveness ? "more" : "less"} likely to draw a denunciation in return.`);
	}
	return section("Diplomacy with rivals", [approach.text, majorBehavior[behavior], ...observations]);
}

function cityStateSummary(p, minor, f) {
	// CvDiplomacyAI: minor approach weights, DoContactMinorCivs, DoUpdateMinorCivDisputeLevels.
	const approach = describeApproaches(minor, "MINOR_CIV_APPROACH_");
	const favors = key => approach.keys.includes(key);
	const effects = { BULLY: "demanding tribute", CONQUEST: "attacking a vulnerable city-state", PROTECTIVE: "pledging protection", FRIENDLY: "cultivating friendship", IGNORE: "leaving city-states to their own affairs" };
	const sentences = [approach.text];
	if (approach.keys.length) {
		sentences.push(`When weighing how to deal with a city-state, the leader leans toward ${list.format(approach.keys.map(key => effects[key]))}.`);
	}
	if (favors("BULLY") && high(f.FLAVOR_TILE_IMPROVEMENT)) {
		sentences.push(`Tile Improvement (${f.FLAVOR_TILE_IMPROVEMENT}) makes a Worker an especially appealing tribute demand when the leader has the military strength to collect one.`);
	}
	if (favors("BULLY") || favors("CONQUEST")) {
		sentences.push("An existing friendship with the city-state weighs against intimidation and invasion.");
	}
	if (high(p.MinorCivCompetitiveness) || low(p.MinorCivCompetitiveness)) {
		sentences.push(`City-state Competitiveness (${p.MinorCivCompetitiveness}) makes rivalry with other major powers over city-state influence ${high(p.MinorCivCompetitiveness) ? "sharper" : "milder"}.`);
	}
	return section("City-states", sentences);
}

function settlementSummary(f) {
	// CvEconomicAI::IsTestStrategy_EarlyExpansion scales its target by Expansion / max(Growth, 1).
	// CvCitySiteEvaluator::ComputeHappinessValue gives the first copy of a luxury extra weight.
	const growth = f.FLAVOR_GROWTH, expansion = f.FLAVOR_EXPANSION;
	const sentences = [];
	if (Math.abs(expansion - growth) >= 2) {
		sentences.push(expansion > growth
			? `Expansion (${expansion}) outweighs Growth (${growth}) in the early city target. The empire has reason to keep producing Settlers while good sites remain open.`
			: `Growth (${growth}) outweighs Expansion (${expansion}) in the early city target. The empire may ease off producing Settlers sooner and spend those turns developing its first cities.`);
	} else {
		sentences.push(flavorChoices(f, { EXPANSION: ["Expansion", "training Settlers"], GROWTH: ["Growth", "building Granaries"] }, 2));
	}
	if (high(f.FLAVOR_HAPPINESS) || low(f.FLAVOR_HAPPINESS)) {
		sentences.push(`Happiness (${f.FLAVOR_HAPPINESS}) gives a site with a new luxury ${high(f.FLAVOR_HAPPINESS) ? "an especially strong" : "a smaller"} bonus when the leader chooses where to settle.`);
	}
	if (high(f.FLAVOR_TILE_IMPROVEMENT) || low(f.FLAVOR_TILE_IMPROVEMENT)) {
		sentences.push(`Tile Improvement (${f.FLAVOR_TILE_IMPROVEMENT}) gives Workers ${high(f.FLAVOR_TILE_IMPROVEMENT) ? "more" : "less"} weight in city production.`);
	}
	return section("Settlement and growth", sentences);
}

function citySummary(f) {
	const coast = f.FLAVOR_NAVAL_GROWTH, boats = f.FLAVOR_NAVAL_TILE_IMPROVEMENT;
	const sentences = [flavorChoices(f, cityChoices, 3)];
	if ((high(coast) && high(boats)) || (low(coast) && low(boats))) {
		sentences.push(`On the coast, Naval Growth (${coast}) and Naval Tile Improvement (${boats}) both give a Lighthouse ${high(coast) ? "extra" : "less"} weight.${high(f.FLAVOR_GROWTH) ? " Its food benefits also appeal to a leader who prioritizes growth." : ""}`);
	} else {
		sentences.push(flavorChoices(f, { NAVAL_GROWTH: ["Naval Growth", "building Lighthouses"], NAVAL_TILE_IMPROVEMENT: ["Naval Tile Improvement", "building Work Boats"] }, 2));
	}
	return section("City priorities", sentences);
}

function tradeSummary(f) {
	// Unit_Flavors in CIV5Units_Expansion2. CvTradeAI scores actual connections separately.
	const land = f.FLAVOR_I_LAND_TRADE_ROUTE, sea = f.FLAVOR_I_SEA_TRADE_ROUTE;
	const sentences = [];
	if (Math.abs(land - sea) >= 2) {
		const units = land > sea ? "Caravans" : "Cargo Ships";
		sentences.push(`Land Trade Route (${land}) and Sea Trade Route (${sea}) give ${units} the larger boost when a city weighs which trade unit to build. The route itself still depends on available connections, their value, and danger along the way.`);
		sentences.push(flavorChoices(f, { I_TRADE_ORIGIN: tradeChoices.I_TRADE_ORIGIN, I_TRADE_DESTINATION: tradeChoices.I_TRADE_DESTINATION }, 2));
	} else {
		sentences.push(flavorChoices(f, tradeChoices, 3));
	}
	return section("Trade", sentences);
}

export function leaderPlaystyle(name, { personality, major, minor, flavors }) {
	const sections = [
		militarySummary(name, personality, major, flavors),
		diplomacySummary(personality, major),
		cityStateSummary(personality, minor, flavors),
		settlementSummary(flavors),
		citySummary(flavors),
		tradeSummary(flavors),
	].filter(item => item.text);
	return sections.length ? sections : [section("Starting outlook", [
		"The starting values give the leader few pronounced preferences. Its neighbors, available city sites, and immediate needs will do more to distinguish how this empire plays.",
	])];
}
