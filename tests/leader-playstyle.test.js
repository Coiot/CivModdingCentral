import assert from "node:assert/strict";
import test from "node:test";
import { wizardCards } from "../src/lib/data/generatorPageData.js";
import { leaderPlaystyle } from "../src/lib/generators/leaderPlaystyle.js";

const defaults = wizardCards.find(card => card.example.preview.interactiveKind === "leader-personality").example.preview.formDefaults;
const stock = { personality: defaults.personality, major: defaults.majorBiases, minor: defaults.minorBiases, flavors: defaults.flavorValues };

function neutralProfile() {
	return Object.fromEntries(Object.entries(stock).map(([group, values]) => [
		group, Object.fromEntries(Object.keys(values).map(key => [key, 5])),
	]));
}

function topic(profile, title) {
	return leaderPlaystyle("Maitreya", profile).find(section => section.title === title)?.text ?? "";
}

test("the wizard profile explains its distinct military, diplomatic, and domestic priorities", () => {
	assert.match(topic(stock, "Military and victory plans"), /Boldness at 9.*larger field army.*Culture \(9\)/);
	assert.match(topic(stock, "Diplomacy with rivals"), /War \(7\) and Deceptive \(7\) share.*friendly/);
	assert.match(topic(stock, "City-states"), /Bully \(8\).*Conquest \(7\).*Worker/);
	assert.match(topic(stock, "Settlement and growth"), /Growth \(7\).*Settlers sooner.*new luxury/);
	assert.match(topic(stock, "City priorities"), /Shrine.*Writers’ Guild.*Garden.*Lighthouse/);
	assert.match(topic(stock, "Trade"), /Caravans.*trade unit.*route itself/);
});

test("a flat profile has a short neutral reading and one low bias does not create a winner", () => {
	const profile = neutralProfile();
	assert.deepEqual(leaderPlaystyle("Example", profile).map(s => s.title), ["Starting outlook"]);
	profile.major.MAJOR_CIV_APPROACH_WAR = 1;
	assert.match(topic(profile, "Diplomacy with rivals"), /War \(1\) gets the least support/);
	profile.major.MAJOR_CIV_APPROACH_FRIENDLY = 10;
	assert.match(topic(profile, "Diplomacy with rivals"), /Friendly \(10\) has the highest/);
});

test("tribute and worker demand respond to different settings", () => {
	const profile = neutralProfile();
	profile.minor.MINOR_CIV_APPROACH_BULLY = 9;
	assert.match(topic(profile, "City-states"), /demanding tribute/);
	assert.doesNotMatch(topic(profile, "City-states"), /Worker|attacking a vulnerable city-state/);
	profile.flavors.FLAVOR_TILE_IMPROVEMENT = 9;
	assert.match(topic(profile, "City-states"), /Worker.*military strength/);
	profile.flavors.FLAVOR_TILE_IMPROVEMENT = 1;
	assert.doesNotMatch(topic(profile, "City-states"), /Worker/);
	assert.match(topic(profile, "City-states"), /demanding tribute/);
});

test("reversing expansion or trade preferences reverses the relevant decision", () => {
	const profile = structuredClone(stock);
	profile.flavors.FLAVOR_EXPANSION = 10;
	profile.flavors.FLAVOR_I_SEA_TRADE_ROUTE = 10;
	assert.match(topic(profile, "Settlement and growth"), /keep producing Settlers/);
	assert.match(topic(profile, "Trade"), /give Cargo Ships the larger boost/);
});

test("flavors contribute independently, even when both are high or one starts at zero", () => {
	const profile = neutralProfile();
	profile.flavors.FLAVOR_SCIENCE = 9;
	profile.flavors.FLAVOR_CULTURE = 9;
	assert.match(topic(profile, "City priorities"), /Writers’ Guild/);
	assert.match(topic(profile, "City priorities"), /favors building Libraries/);
	profile.flavors.FLAVOR_CULTURE = 0;
	assert.match(topic(profile, "City priorities"), /Writers’ Guild less weight/);
	assert.match(topic(profile, "City priorities"), /favors building Libraries/);
});
