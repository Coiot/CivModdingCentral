// Stock Brave New World behavior in Civ 5 Rebuilt (CvDiplomacyAI, CvDealAI and CvGrandStrategyAI).
// Approach scores add to a separate set of weights for each opponent.
export const LEADER_PERSONALITY_FIELDS = [
	{ key: "VictoryCompetitiveness", label: "Victory competitiveness", defaultValue: 7, note: "Intensifies rivalry with leaders pursuing the same victory." },
	{ key: "WonderCompetitiveness", label: "Wonder competitiveness", defaultValue: 4, note: "Raises resentment when a rival finishes a contested wonder first." },
	{ key: "MinorCivCompetitiveness", label: "City-state competitiveness", defaultValue: 6, note: "Intensifies rivalry over influence with the same city-states." },
	{ key: "Boldness", label: "Boldness", defaultValue: 9, note: "Encourages a larger army and greater resistance to demands." },
	{ key: "DiploBalance", label: "Diplo balance", defaultValue: 6, note: "No known effect on AI decisions in unmodded Brave New World." },
	{ key: "WarmongerHate", label: "Warmonger hate", defaultValue: 3, note: "Increases the diplomatic penalty for another leader’s conquests." },
	{ key: "DenounceWillingness", label: "Denounce willingness", defaultValue: 8, note: "Makes the leader more likely to denounce a rival publicly." },
	{ key: "DoFWillingness", label: "DoF willingness", defaultValue: 4, note: "Makes the leader more willing to sign a Declaration of Friendship." },
	{ key: "Loyalty", label: "Loyalty", defaultValue: 3, note: "Makes the leader less likely to denounce a longtime friend." },
	{ key: "Neediness", label: "Neediness", defaultValue: 4, note: "Makes the leader more likely to ask friends to denounce a rival." },
	{ key: "Forgiveness", label: "Forgiveness", defaultValue: 3, note: "Softens the reaction when a friend refuses to denounce a rival." },
	{ key: "Chattiness", label: "Chattiness", defaultValue: 6, note: "Prompts more comments on policies and World Congress proposals." },
	{ key: "Meanness", label: "Meanness", defaultValue: 7, note: "Prompts sharper remarks when a rival befriends the leader’s enemy." },
];

export const LEADER_MAJOR_APPROACH_FIELDS = [
	{ key: "MAJOR_CIV_APPROACH_WAR", label: "War", defaultValue: 7, note: "Encourages war plans against vulnerable neighbors." },
	{ key: "MAJOR_CIV_APPROACH_HOSTILE", label: "Hostile", defaultValue: 6, note: "Shows hostility openly and refuses the rival’s demands." },
	{ key: "MAJOR_CIV_APPROACH_DECEPTIVE", label: "Deceptive", defaultValue: 7, note: "Conceals hostility behind a friendly greeting." },
	{ key: "MAJOR_CIV_APPROACH_GUARDED", label: "Guarded", defaultValue: 4, note: "Keeps a wary distance from rivals the leader distrusts." },
	{ key: "MAJOR_CIV_APPROACH_AFRAID", label: "Afraid", defaultValue: 2, note: "Makes it easier for a threatening rival to extract concessions." },
	{ key: "MAJOR_CIV_APPROACH_FRIENDLY", label: "Friendly", defaultValue: 5, note: "Favors genuine cooperation and closer diplomatic ties." },
	{ key: "MAJOR_CIV_APPROACH_NEUTRAL", label: "Neutral", defaultValue: 6, note: "Keeps relations civil without pursuing a close friendship." },
];

export const LEADER_MINOR_APPROACH_FIELDS = [
	{ key: "MINOR_CIV_APPROACH_IGNORE", label: "Ignore", defaultValue: 4, note: "Leaves the city-state alone to focus on other priorities." },
	{ key: "MINOR_CIV_APPROACH_FRIENDLY", label: "Friendly", defaultValue: 3, note: "Encourages gaining influence to become a friend or ally." },
	{ key: "MINOR_CIV_APPROACH_PROTECTIVE", label: "Protective", defaultValue: 4, note: "Makes the leader more likely to pledge protection." },
	{ key: "MINOR_CIV_APPROACH_CONQUEST", label: "Conquest", defaultValue: 7, note: "Makes a vulnerable city-state a more appealing conquest." },
	{ key: "MINOR_CIV_APPROACH_BULLY", label: "Bully", defaultValue: 8, note: "Encourages demands for gold or Workers as tribute." },
];

// Examples use positive Building_Flavors, Unit_Flavors, Technology_Flavors and Policy_Flavors
// from the stock database. These weights contribute to a choice alongside other flavors.
export const LEADER_FLAVOR_FIELDS = [
	{ key: "FLAVOR_OFFENSE", label: "Offense", defaultValue: 4, note: "Encourages a larger army for campaigns against rivals." },
	{ key: "FLAVOR_DEFENSE", label: "Defense", defaultValue: 5, note: "Raises the priority of troops that can hold territory." },
	{ key: "FLAVOR_CITY_DEFENSE", label: "City defense", defaultValue: 5, note: "Favors fortifications such as Walls and Military Bases." },
	{ key: "FLAVOR_MILITARY_TRAINING", label: "Military training", defaultValue: 4, note: "Prioritizes buildings that give new units experience, such as Barracks." },
	{ key: "FLAVOR_RECON", label: "Recon", defaultValue: 5, note: "Encourages training Scouts to explore nearby land." },
	{ key: "FLAVOR_RANGED", label: "Ranged", defaultValue: 4, note: "Favors Archers and other units that attack from a distance." },
	{ key: "FLAVOR_MOBILE", label: "Mobile", defaultValue: 5, note: "Gives fast units such as Horsemen more priority." },
	{ key: "FLAVOR_NAVAL", label: "Naval", defaultValue: 2, note: "Encourages coastal cities to build warships and Seaports." },
	{ key: "FLAVOR_NAVAL_RECON", label: "Naval recon", defaultValue: 2, note: "Favors ships that explore the oceans, such as Caravels." },
	{ key: "FLAVOR_NAVAL_GROWTH", label: "Naval growth", defaultValue: 2, note: "Raises the priority of Lighthouses for coastal food production." },
	{ key: "FLAVOR_NAVAL_TILE_IMPROVEMENT", label: "Naval tile improvement", defaultValue: 2, note: "Encourages building Work Boats to improve sea resources." },
	{ key: "FLAVOR_AIR", label: "Air", defaultValue: 3, note: "Gives Fighters and Bombers more weight in city production." },
	{ key: "FLAVOR_ANTIAIR", label: "Air defense", defaultValue: 5, note: "Favors units that defend against air attacks." },
	{ key: "FLAVOR_EXPANSION", label: "Expansion", defaultValue: 4, note: "Encourages training Settlers and founding more cities early." },
	{ key: "FLAVOR_GROWTH", label: "Growth", defaultValue: 7, note: "Favors Granaries and other ways to grow existing cities." },
	{ key: "FLAVOR_TILE_IMPROVEMENT", label: "Tile improvement", defaultValue: 9, note: "Raises the priority of Workers to improve land around cities." },
	{ key: "FLAVOR_INFRASTRUCTURE", label: "Infrastructure", defaultValue: 4, note: "Encourages research into The Wheel, Engineering and Railroad." },
	{ key: "FLAVOR_PRODUCTION", label: "Production", defaultValue: 4, note: "Favors Workshops and Factories to speed up construction." },
	{ key: "FLAVOR_GOLD", label: "Gold", defaultValue: 5, note: "Gives trade units and income sources such as Markets more priority." },
	{ key: "FLAVOR_SCIENCE", label: "Science", defaultValue: 5, note: "Encourages investment in Libraries and Public Schools." },
	{ key: "FLAVOR_CULTURE", label: "Culture", defaultValue: 9, note: "Favors cultural buildings and an early push for cultural victory." },
	{ key: "FLAVOR_HAPPINESS", label: "Happiness", defaultValue: 7, note: "Makes sites with new luxury resources more appealing to settle." },
	{ key: "FLAVOR_GREAT_PEOPLE", label: "Great people", defaultValue: 10, note: "Prioritizes Gardens and other ways to earn Great People faster." },
	{ key: "FLAVOR_WONDER", label: "Wonder", defaultValue: 8, note: "Makes cities more likely to start building a world wonder." },
	{ key: "FLAVOR_RELIGION", label: "Religion", defaultValue: 9, note: "Encourages early faith generation through buildings like Shrines." },
	{ key: "FLAVOR_DIPLOMACY", label: "Diplomacy", defaultValue: 5, note: "Favors Patronage policies and pursuit of a diplomatic victory." },
	{ key: "FLAVOR_SPACESHIP", label: "Spaceship", defaultValue: 3, note: "Encourages cities to specialize in building spaceship parts." },
	{ key: "FLAVOR_WATER_CONNECTION", label: "Water connection", defaultValue: 2, note: "Encourages building Harbors to connect cities to the capital by sea." },
	{ key: "FLAVOR_NUKE", label: "Nuke", defaultValue: 1, note: "Gives nuclear units more weight in city production." },
	{ key: "FLAVOR_USE_NUKE", label: "Use nuke", defaultValue: 1, note: "Raises the chance of using an available nuclear unit in a losing war." },
	{ key: "FLAVOR_ESPIONAGE", label: "Espionage", defaultValue: 4, note: "Prioritizes buildings such as Constabularies that slow enemy spies." },
	{ key: "FLAVOR_AIRLIFT", label: "Airlift", defaultValue: 3, note: "Encourages building Airports to move units between cities." },
	{ key: "FLAVOR_I_TRADE_DESTINATION", label: "Trade destination", defaultValue: 5, note: "Favors Markets and Banks that reward incoming trade routes." },
	{ key: "FLAVOR_I_TRADE_ORIGIN", label: "Trade origin", defaultValue: 5, note: "Favors Caravansaries and Harbors that improve outgoing routes." },
	{ key: "FLAVOR_I_SEA_TRADE_ROUTE", label: "Sea trade route", defaultValue: 3, note: "Raises the priority of Cargo Ships for overseas trade." },
	{ key: "FLAVOR_I_LAND_TRADE_ROUTE", label: "Land trade route", defaultValue: 6, note: "Raises the priority of Caravans for overland trade." },
	{ key: "FLAVOR_ARCHAEOLOGY", label: "Archaeology", defaultValue: 8, note: "Encourages training Archaeologists to excavate antiquity sites." },
	{ key: "FLAVOR_AIR_CARRIER", label: "Air carrier", defaultValue: 3, note: "Favors Carriers so aircraft can operate far from friendly cities." },
];
