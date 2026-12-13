export const CURATED_METHOD_NAMES = [
	"AddNotification",
	"GetActivePlayer",
	"GetGameTurn",
	"GetCapitalCity",
	"Cities",
	"GetCityByID",
	"GetOwner",
	// "GetNumBuilding",
	"SetNumRealBuilding",
	"GetReligiousMajority",
	"IsHasTech",
	"CanTrain",
	"CanAirliftAt",
	"InitUnit",
	"Units",
	"GetUnitType",
	"PushMission",
	"SetHasPromotion",
	"SetImprovementType",
	"SetResourceType",
	"PlotDistance",
];

export const CURATED_EVENT_NAMES = [
	"BuildFinished",
	"CityCanConstruct",
	"PlayerCanConstruct",
	"PlayerCanTrain",
	"CityConstructed",
	"CityTrained",
	"CityCreated",
	"PlayerCityFounded",
	"CityCaptureComplete",
	"CityBoughtPlot",
	"SetPopulation",
	"CityConvertsReligion",
	"ReligionFounded",
	"CanHavePromotion",
	"CanHaveUpgrade",
	"UnitPromoted",
	"UnitUpgraded",
	"UnitSetXY",
	"UnitPrekill",
	"PlayerDoTurn",
	"PlayerAdoptPolicy",
	"PlayerAdoptPolicyBranch",
	"TeamSetHasTech",
	"TeamTechResearched",
	"CanDeclareWar",
	"DeclareWar",
	"MakePeace",
	"GreatPersonExpended",
	"MinorAlliesChanged",
	"MinorFriendsChanged",
];

export const CURATED_LUA_EXAMPLES = {
	"methods:AddNotification": {
		summary: "Tell the active human player when a unique improvement grants a one-time reward.",
		code: `local player = Players[ePlayer]
local plot = Map.GetPlot(iPlotX, iPlotY)

if player:IsHuman() and plot then
\tplayer:AddNotification(
\t\tNotificationTypes.NOTIFICATION_GENERIC,
\t\t"Your Terrace Shrine granted [ICON_PEACE] Faith after finishing on a mountain tile.",
\t\t"Terrace Shrine Completed",
\t\tplot:GetX(),
\t\tplot:GetY(),
\t\t-1,
\t\t-1
\t)
end`,
	},
	"methods:GetActivePlayer": {
		summary: "Only show UI facing feedback when the local player is the one who triggered the unique effect.",
		code: `local activePlayerID = Game.GetActivePlayer()

if activePlayerID ~= ePlayer then
\treturn
end

local activePlayer = Players[activePlayerID]
activePlayer:AddNotification(
\tNotificationTypes.NOTIFICATION_GENERIC,
\t"Your unique scout promotion unlocked a border warning pulse.",
\t"Frontier Watch",
\t-1,
\t-1,
\t-1,
\t-1
)`,
	},
	"methods:GetGameTurn": {
		summary: "Gate a one-time unique effect so it only starts after the opening turns are over.",
		code: `local turn = Game.GetGameTurn()

if turn < 30 then
\treturn
end

if not player:IsAlive() then
\treturn
end

-- Safe place to start a turn based function after early-game setup settles.`,
	},
	"methods:GetCapitalCity": {
		summary: "Resolve the capital when a trait or policy branch should apply a dummy building to one city only.",
		code: `local capital = player:GetCapitalCity()

if not capital then
\treturn
end

capital:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_ROYAL_ARCHIVE, 1)`,
	},
	"methods:player-cities-84": {
		summary: "Loop through all cities a player owns to refresh a bonus across the empire.",
		code: `local player = Players[ePlayer]
if not player then
\treturn
end

for city in player:Cities() do
\tprint(city:GetName())
end`,
	},
	"methods:GetCityByID": {
		summary: "Turn event IDs into a city object before applying a unique reward or construction rule.",
		code: `local player = Players[ePlayer]
local city = player:GetCityByID(iCity)

if not city then
\treturn
end

if city:GetNumBuilding(GameInfoTypes.BUILDING_MONUMENT) > 0 then
\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_FOUNDERS_PRIDE, 1)
end`,
	},
	"methods:city-getowner-201": {
		summary: "Resolve the city's current owner before applying a city bonus or penalty.",
		code: `if not city then
\treturn
end

local ownerID = city:GetOwner()
if ownerID < 0 then
\treturn
end

local owner = Players[ownerID]
-- Apply your city based unique only to the actual owner.`,
	},
	"methods:plot-getowner-60": {
		summary: "Resolve plot ownership from coordinates before applying a plot effect.",
		code: `local plot = Map.GetPlot(iPlotX, iPlotY)
if not plot then
\treturn
end

local ownerID = plot:GetOwner()
if ownerID < 0 then
\treturn
end

local owner = Players[ownerID]
-- Apply your tile based unique only to the actual owner.`,
	},
	"methods:GetNumBuilding": {
		summary: "Use a simple yes or no check before adding a building effect to the city.",
		code: `local dummyBuildingID = GameInfoTypes.BUILDING_DUMMY_CARAVAN_HOUSE

if city:GetNumBuilding(dummyBuildingID) > 0 then
\treturn
end

city:SetNumRealBuilding(dummyBuildingID, 1)`,
	},
	"methods:SetNumRealBuilding": {
		summary: "Toggle a dummy building on a city to grant yields, slots, or specialist effects from Lua.",
		code: `local dummyBuildingID = GameInfoTypes.BUILDING_DUMMY_BORDER_GARRISON
local shouldEnable = city:IsHasBuilding(GameInfoTypes.BUILDING_WALLS)

city:SetNumRealBuilding(dummyBuildingID, shouldEnable and 1 or 0)`,
	},
	"methods:GetReligiousMajority": {
		summary: "Refresh a city only bonus when a religion has the most followers in the city.",
		code: `local religionID = city:GetReligiousMajority()
local dummyBuildingID = GameInfoTypes.BUILDING_DUMMY_PILGRIM_HOSTEL
local requiredReligionID = GameInfoTypes.RELIGION_BUDDHISM

city:SetNumRealBuilding(dummyBuildingID, religionID == requiredReligionID and 1 or 0)`,
	},
	"methods:IsHasTech": {
		summary: "Check the team tech state before enabling a unique unit, dummy building, or mission effect.",
		code: `local team = Teams[player:GetTeam()]
local requiredTechID = GameInfoTypes.TECH_GUILDS

if not team:IsHasTech(requiredTechID) then
\treturn
end

city:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_MERCHANT_QUARTER, 1)`,
	},
	"methods:player-cantrain-42": {
		summary: "Check whether the active player can train an Archer.",
		code: `local player = Players[Game.GetActivePlayer()]
local unitType = GameInfoTypes.UNIT_ARCHER

if player and player:CanTrain(unitType, false, false, false, false) then
    print("Player can train an Archer")
end`,
	},
	"methods:city-cantrain-24": {
		summary: "Check whether the active player’s capital can train an Archer.",
		code: `local player = Players[Game.GetActivePlayer()]
local city = player and player:GetCapitalCity()
local unitType = GameInfoTypes.UNIT_ARCHER

if city and city:CanTrain(unitType, false, false, false, false) then
    print(city:GetName(), "can train an Archer")
end`,
	},
	"methods:CanAirliftAt": {
		summary: "Check whether a city pair qualifies before scripting a free redeploy effect for an airport style unique.",
		code: `local fromCity = player:GetCityByID(iOriginCity)
local toCity = player:GetCityByID(iDestinationCity)

if not fromCity or not toCity then
\treturn
end

if fromCity:CanAirliftAt(toCity:GetX(), toCity:GetY()) then
\tfromCity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_AIRLIFT_BONUS, 1)
end`,
	},
	"methods:InitUnit": {
		summary: "Spawn a reward unit when a city finishes a unique building or a player hits a trigger condition.",
		code: `local spawnPlot = city:Plot()
local unit = player:InitUnit(GameInfoTypes.UNIT_SETTLER, spawnPlot:GetX(), spawnPlot:GetY())

if unit then
\tunit:SetHasPromotion(GameInfoTypes.PROMOTION_IGNORE_TERRAIN_COST, true)
end`,
	},
	"methods:player-units-782": {
		summary: "Iterate over every unit a player owns when you need to find a specific unit type.",
		code: `local player = Players[ePlayer]
local scoutID = GameInfoTypes.UNIT_SCOUT

if not player then
\treturn
end

for unit in player:Units() do
\tif unit:GetUnitType() == scoutID then
\t\tprint("Scout found:", unit:GetID())
\tend
end`,
	},
	"methods:PushMission": {
		summary: "Give a freshly spawned support unit an immediate move order so the reward feels intentional.",
		code: `local unit = player:InitUnit(GameInfoTypes.UNIT_WORKER, city:GetX(), city:GetY())
local plot = Map.GetPlot(iPlotX, iPlotY)

if unit and plot then
\tunit:PushMission(
\t\tMissionTypes.MISSION_MOVE_TO,
\t\tplot:GetX(),
\t\tplot:GetY(),
\t\t0,
\t\tfalse,
\t\ttrue,
\t\tMissionTypes.NO_MISSION,
\t\tplot,
\t\tunit
\t)
end`,
	},
	"methods:SetHasPromotion": {
		summary: "Grant a hidden or visible promotion when a unit is trained under your unique condition.",
		code: `local promotionID = GameInfoTypes.PROMOTION_HILL_FIGHTER

if unit:GetDomainType() == DomainTypes.DOMAIN_LAND then
\tunit:SetHasPromotion(promotionID, true)
end`,
	},
	"methods:unit-getunittype-232": {
		summary: "Check a unit's type before applying effects that should only hit one unit row.",
		code: `local player = Players[ePlayer]
local scoutID = GameInfoTypes.UNIT_SCOUT

if not player then
\treturn
end

for unit in player:Units() do
\tif unit:GetUnitType() == scoutID then
\t\tunit:ChangeDamage(-10)
\tend
end`,
	},
	"methods:SetImprovementType": {
		summary: "Swap or remove an improvement directly after you resolve the target plot.",
		code: `local plot = Map.GetPlot(iPlotX, iPlotY)
if not plot then
\treturn
end

if plot:GetImprovementType() == GameInfoTypes.IMPROVEMENT_TRADING_POST then
\tplot:SetImprovementType(-1)
end`,
	},
	"methods:SetResourceType": {
		summary: "Place or remove a resource on a plot, remembering that the resource amount still matters.",
		code: `local plot = Map.GetPlot(iPlotX, iPlotY)
if not plot or plot:GetResourceType() ~= -1 then
\treturn
end

plot:SetResourceType(GameInfoTypes.RESOURCE_GEMS, 1)`,
	},
	"methods:PlotDistance": {
		summary: "Keep a city or tile based effect within a controlled radius of the capital or holy city.",
		code: `local capital = player:GetCapitalCity()
if not capital then
\treturn
end

local distance = Map.PlotDistance(capital:GetX(), capital:GetY(), iPlotX, iPlotY)
if distance <= 3 then
\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_CAPITAL_RING_BONUS, 1)
end`,
	},
	"game-events:BuildFinished": {
		summary: "Guard against the duplicate callback before rewarding a finished improvement.",
		code: `local save = Modding.OpenSaveData()

GameEvents.BuildFinished.Add(function(ePlayer, iPlotX, iPlotY, eImprovement)
\tif eImprovement ~= GameInfoTypes.IMPROVEMENT_FARM then
\t\treturn
\tend

\tlocal turn = Game.GetGameTurn()
\tlocal key = string.format("CMC_FarmReward_%d_%d_%d", ePlayer, iPlotX, iPlotY)
\tif save.GetValue(key) == turn then return end
\tsave.SetValue(key, turn)

\tlocal player = Players[ePlayer]
\tif player then
\t\tplayer:ChangeGoldenAgeProgressMeter(25)
\tend
end)`,
	},
	"game-events:CityCanConstruct": {
		summary: "Block a building in a specific city unless the local terrain or religion requirement is satisfied.",
		code: `GameEvents.CityCanConstruct.Add(function(ePlayer, iCity, eBuilding)
\tif eBuilding ~= GameInfoTypes.BUILDING_FLOATING_GARDENS then
\t\treturn true
\tend

\tlocal city = Players[ePlayer]:GetCityByID(iCity)
\treturn city and city:Plot():IsRiver()
end)`,
	},
	"game-events:PlayerCanConstruct": {
		summary: "Check policy or technology requirements for unique buildings across the empire.",
		code: `GameEvents.PlayerCanConstruct.Add(function(ePlayer, eBuilding)
\tif eBuilding ~= GameInfoTypes.BUILDING_ROYAL_LIBRARY then
\t\treturn true
\tend

\tlocal player = Players[ePlayer]
\tlocal team = Teams[player:GetTeam()]
\treturn team:IsHasTech(GameInfoTypes.TECH_WRITING)
end)`,
	},
	"game-events:PlayerCanTrain": {
		summary: "Veto training unless the civ has unlocked the custom condition for that unique unit.",
		code: `GameEvents.PlayerCanTrain.Add(function(ePlayer, eUnit)
\tif eUnit ~= GameInfoTypes.UNIT_LONGBOAT_RAIDER then
\t\treturn true
\tend

\tlocal player = Players[ePlayer]
\treturn player:GetNumCities() >= 3
end)`,
	},
	"game-events:CityConstructed": {
		summary: "React to a completed building by applying a hidden follow-up effect in that city.",
		code: `GameEvents.CityConstructed.Add(function(ePlayer, iCity, eBuilding)
\tif eBuilding ~= GameInfoTypes.BUILDING_GRANARY then
\t\treturn
\tend

\tlocal city = Players[ePlayer]:GetCityByID(iCity)
\tif city then
\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_FOOD_STOREHOUSE, 1)
\tend
end)`,
	},
	"game-events:CityTrained": {
		summary: "Give trained units an automatic promotion if they match your unique filter.",
		code: `GameEvents.CityTrained.Add(function(ePlayer, iCity, iUnit, bGold, bFaith)
\tlocal player = Players[ePlayer]
\tlocal unit = player:GetUnitByID(iUnit)
\tif not unit or unit:GetUnitCombatType() ~= GameInfoTypes.UNITCOMBAT_ARCHER then
\t\treturn
\tend

\tunit:SetHasPromotion(GameInfoTypes.PROMOTION_RANGE, true)
end)`,
	},
	"game-events:CityCreated": {
		summary: "React when a city finishes a project.",
		code: `GameEvents.CityCreated.Add(function(ePlayer, iCity, eProject, bGold, bFaithOrCulture)
\tlocal player = Players[ePlayer]
\tlocal city = player and player:GetCityByID(iCity)
\tif city then
\t\tprint("Project completed in", city:GetName(), eProject, bGold, bFaithOrCulture)
\tend
end)`,
	},
	"game-events:PlayerCityFounded": {
		summary: "Handle city founding with direct access to the player and map coordinates.",
		code: `GameEvents.PlayerCityFounded.Add(function(ePlayer, iPlotX, iPlotY)
\tlocal player = Players[ePlayer]
\tlocal city = Map.GetPlot(iPlotX, iPlotY):GetPlotCity()

\tif city and player:GetNumCities() == 2 then
\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_SECOND_CITY_BONUS, 1)
\tend
end)`,
	},
	"game-events:CityCaptureComplete": {
		summary: "Clean up or reapply Lua driven city effects when control changes hands.",
		code: `GameEvents.CityCaptureComplete.Add(function(iOldOwner, bIsCapital, iX, iY, iNewOwner)
\tlocal plot = Map.GetPlot(iX, iY)
\tlocal city = plot and plot:GetPlotCity()
\tif not city then
\t\treturn
\tend

\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_OCCUPATION_POLICY, 0)
\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_CONQUEST_BONUS, 1)
end)`,
	},
	"game-events:CityBoughtPlot": {
		summary: "Handle city plot purchase rewards.",
		code: `GameEvents.CityBoughtPlot.Add(function(ePlayer, iCity, iPlotX, iPlotY, bGold, bFaithOrCulture)
\tlocal player = Players[ePlayer]
\tlocal city = player and player:GetCityByID(iCity)

\tif city then
\t\tprint("Plot purchase in", city:GetName(), bGold, bFaithOrCulture)
\tend
end)`,
	},
	"game-events:SetPopulation": {
		summary: "Refresh city bonuses that depend on a population threshold whenever population changes.",
		code: `GameEvents.SetPopulation.Add(function(iPlotX, iPlotY, iOldValue, iNewValue)
\tlocal plot = Map.GetPlot(iPlotX, iPlotY)
\tlocal city = plot and plot:GetPlotCity()
\tif not city then
\t\treturn
\tend

\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_BIG_CITY_BONUS, iNewValue >= 10 and 1 or 0)
end)`,
	},
	"game-events:CityConvertsReligion": {
		summary: "Update a religion sensitive unique effect immediately when a city changes majority religion.",
		code: `GameEvents.CityConvertsReligion.Add(function(ePlayer, eReligion, iPlotX, iPlotY)
\tlocal plot = Map.GetPlot(iPlotX, iPlotY)
\tlocal city = plot and plot:GetPlotCity()
\tif not city then
\t\treturn
\tend

\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_STATE_RELIGION, eReligion == GameInfoTypes.RELIGION_BUDDHISM and 1 or 0)
end)`,
	},
	"game-events:ReligionFounded": {
		summary: "Grant a one-time founder reward when the player establishes a religion.",
		code: `GameEvents.ReligionFounded.Add(function(ePlayer, iCity, eReligion, eBelief1, eBelief2, eBelief3, eBelief4, eBelief5)
\tlocal player = Players[ePlayer]
\tlocal holyCity = player and player:GetCityByID(iCity)

\tif holyCity then
\t\tholyCity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_FOUNDER_BONUS, 1)
\t\tplayer:ChangeGoldenAgeProgressMeter(100)
\tend
end)`,
	},
	"game-events:CanHavePromotion": {
		summary: "Stop a promotion from appearing unless your unique prerequisite is met.",
		code: `GameEvents.CanHavePromotion.Add(function(ePlayer, iUnit, ePromotion)
\tif ePromotion ~= GameInfoTypes.PROMOTION_COMMANDO then
\t\treturn true
\tend

\tlocal unit = Players[ePlayer]:GetUnitByID(iUnit)
\treturn unit and unit:GetExperience() >= 60
end)`,
	},
	"game-events:CanHaveUpgrade": {
		summary: "Control upgrade paths when a unique unit should preserve or block a branch.",
		code: `GameEvents.CanHaveUpgrade.Add(function(ePlayer, iUnit, eUnitClass, eUnit)
\tif eUnit ~= GameInfoTypes.UNIT_RIFLEMAN then
\t\treturn true
\tend

\tlocal unit = Players[ePlayer]:GetUnitByID(iUnit)
\treturn unit and not unit:IsHasPromotion(GameInfoTypes.PROMOTION_NO_STANDARD_UPGRADE)
end)`,
	},
	"game-events:UnitPromoted": {
		summary: "Grant a chained reward or side effect the moment a unit earns a promotion.",
		code: `GameEvents.UnitPromoted.Add(function(ePlayer, iUnit, ePromotion)
\tif ePromotion ~= GameInfoTypes.PROMOTION_DRILL_1 then
\t\treturn
\tend

\tlocal unit = Players[ePlayer]:GetUnitByID(iUnit)
\tif unit then
\t\tunit:SetHasPromotion(GameInfoTypes.PROMOTION_MORALE, true)
\tend
end)`,
	},
	"game-events:UnitUpgraded": {
		summary: "Reapply hidden promotions or identity markers after a unit upgrades.",
		code: `GameEvents.UnitUpgraded.Add(function(ePlayer, iOldUnit, iNewUnit, bGoodyHut)
\tlocal unit = Players[ePlayer]:GetUnitByID(iNewUnit)
\tif unit then
\t\tunit:SetHasPromotion(GameInfoTypes.PROMOTION_UNIQUE_LINEAGE, true)
\tend
end)`,
	},
	"game-events:UnitSetXY": {
		summary: "Check tile entry triggers for border, terrain, or region based unique effects.",
		code: `GameEvents.UnitSetXY.Add(function(ePlayer, iUnit, iX, iY)
\tlocal player = Players[ePlayer]
\tlocal unit = player:GetUnitByID(iUnit)
\tlocal plot = Map.GetPlot(iX, iY)

\tif unit and plot and plot:GetOwner() == ePlayer and plot:IsHills() then
\t\tunit:SetHasPromotion(GameInfoTypes.PROMOTION_HILL_RUNNER, true)
\tend
end)`,
	},
	"game-events:UnitPrekill": {
		summary: "Handle the first UnitPrekill callback immediately if you need the dying unit or its location.",
		code: `GameEvents.UnitPrekill.Add(function(ePlayer, iUnit, eUnitType, iX, iY, bDelay, eByPlayer)
\tif not bDelay then
\t\treturn
\tend

\tlocal player = Players[ePlayer]
\tlocal unit = player and player:GetUnitByID(iUnit)
\tif eUnitType ~= GameInfoTypes.UNIT_GREAT_GENERAL then
\t\treturn
\tend

\tif unit then
\t\tprint("Great General removed at", iX, iY, unit:GetName())
\tend
end)`,
	},
	"game-events:PlayerDoTurn": {
		summary: "Refresh city or unit markers each turn using your civilization’s rules.",
		code: `GameEvents.PlayerDoTurn.Add(function(ePlayer)
\tlocal player = Players[ePlayer]
\tif not player:IsAlive() then
\t\treturn
\tend

\tfor city in player:Cities() do
\t\tlocal enabled = city:IsCoastal() and city:GetPopulation() >= 5
\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_COASTAL_GUILD, enabled and 1 or 0)
\tend
end)`,
	},
	"game-events:PlayerAdoptPolicy": {
		summary: "Give an immediate reward when a specific policy is adopted.",
		code: `GameEvents.PlayerAdoptPolicy.Add(function(ePlayer, ePolicy)
\tif ePolicy ~= GameInfoTypes.POLICY_TRADITION then
\t\treturn
\tend

\tlocal capital = Players[ePlayer]:GetCapitalCity()
\tif capital then
\t\tcapital:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_TRADITION_REWARD, 1)
\tend
end)`,
	},
	"game-events:PlayerAdoptPolicyBranch": {
		summary: "Unlock unique effects across the empire when a player opens or completes a policy branch.",
		code: `GameEvents.PlayerAdoptPolicyBranch.Add(function(ePlayer, eBranch)
\tif eBranch ~= GameInfoTypes.POLICY_BRANCH_COMMERCE then
\t\treturn
\tend

\tlocal player = Players[ePlayer]
\tfor city in player:Cities() do
\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_BRANCH_UNLOCK, 1)
\tend
end)`,
	},
	"game-events:TeamSetHasTech": {
		summary: "Refresh tech driven effects even when the tech is granted outside normal research flow.",
		code: `GameEvents.TeamSetHasTech.Add(function(eTeam, eTech, bAdopted)
\tif not bAdopted or eTech ~= GameInfoTypes.TECH_NAVIGATION then
\t\treturn
\tend

\tfor ePlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
\t\tlocal player = Players[ePlayer]
\t\tif player:IsAlive() and player:GetTeam() == eTeam then
\t\t\tlocal capital = player:GetCapitalCity()
\t\t\tif capital then
\t\t\t\tcapital:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_NAVAL_UNLOCK, 1)
\t\t\tend
\t\tend
\tend
end)`,
	},
	"game-events:TeamTechResearched": {
		summary: "Award a one-time bonus when a team finishes a key technology.",
		code: `GameEvents.TeamTechResearched.Add(function(eTeam, eTech, eChange)
\tif eChange <= 0 or eTech ~= GameInfoTypes.TECH_WRITING then
\t\treturn
\tend

\tfor ePlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
\t\tlocal player = Players[ePlayer]
\t\tif player:IsAlive() and player:GetTeam() == eTeam then
\t\t\tlocal capital = player:GetCapitalCity()
\t\t\tif capital then
\t\t\t\tplayer:InitUnit(GameInfoTypes.UNIT_SCRIBE, capital:GetX(), capital:GetY())
\t\t\tend
\t\tend
\tend
end)`,
	},
	"game-events:CanDeclareWar": {
		summary: "Protect city-states from declarations of war for the first 30 turns.",
		code: `GameEvents.CanDeclareWar.Add(function(eFromTeam, eToTeam)
\treturn Game.GetGameTurn() >= 30 or not Teams[eToTeam]:IsMinorCiv()
end)`,
	},
	"game-events:DeclareWar": {
		summary: "Trigger wartime mobilization when your civ enters a conflict.",
		code: `GameEvents.DeclareWar.Add(function(eTeam, eOtherTeam)
\tfor ePlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
\t\tlocal player = Players[ePlayer]
\t\tif player:IsAlive() and player:GetTeam() == eTeam then
\t\t\tfor city in player:Cities() do
\t\t\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_WARTIME_MOBILIZATION, 1)
\t\t\tend
\t\tend
\tend
end)`,
	},
	"game-events:MakePeace": {
		summary: "Clear temporary war only effects when peace is signed.",
		code: `GameEvents.MakePeace.Add(function(eTeam, eOtherTeam)
\tfor ePlayer = 0, GameDefines.MAX_MAJOR_CIVS - 1 do
\t\tlocal player = Players[ePlayer]
\t\tif player:IsAlive() and player:GetTeam() == eTeam then
\t\t\tfor city in player:Cities() do
\t\t\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_WARTIME_MOBILIZATION, 0)
\t\t\tend
\t\tend
\tend
end)`,
	},
	"game-events:GreatPersonExpended": {
		summary: "Pay out a civ specific reward when a Great Person is consumed.",
		code: `GameEvents.GreatPersonExpended.Add(function(ePlayer, eUnit)
\tif eUnit ~= GameInfoTypes.UNIT_GREAT_ENGINEER then
\t\treturn
\tend

\tlocal player = Players[ePlayer]
\tplayer:ChangeGoldenAgeProgressMeter(200)
end)`,
	},
	"game-events:MinorAlliesChanged": {
		summary: "Refresh city-state ally benefits whenever the ally count changes.",
		code: `GameEvents.MinorAlliesChanged.Add(function(eMinor, ePlayer, bGainedLost, iOldValue, iNewValue)
\tlocal player = Players[ePlayer]
\tlocal capital = player:GetCapitalCity()
\tif capital then
\t\tcapital:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_ALLY_NETWORK, player:GetNumMinorCivsAllied() > 0 and 1 or 0)
\tend
end)`,
	},
	"game-events:MinorFriendsChanged": {
		summary: "Track changes in friendship with a city-state to trigger unique diplomatic effects.",
		code: `GameEvents.MinorFriendsChanged.Add(function(eMinor, ePlayer, bGainedLost, iOldValue, iNewValue)
\tlocal player = Players[ePlayer]
\tfor city in player:Cities() do
\t\tcity:SetNumRealBuilding(GameInfoTypes.BUILDING_DUMMY_PATRONAGE_TRADE, player:GetNumMinorCivsFriends() >= 3 and 1 or 0)
\tend
end)`,
	},
};

export const LUA_PATTERN_SEE_ALSO = {
	"game-events:game-event-playerdoturn-72": [
		{
			type: "pattern",
			label: "Per-Turn City Scanner",
			note: "Loop over a player’s cities at the start of their turn.",
			href: "/pattern-library?pattern=per-turn-city-scanner",
		},
		{
			type: "pattern",
			label: "SaveData Cooldown / Once Per City / Once Per Player",
			note: "Save a cooldown or record whether a reward has already been granted.",
			href: "/pattern-library?pattern=savedata-cooldown-once-per-city-once-per-player",
		},
	],
	"game-events:game-event-canhavepromotion-5": [
		{
			type: "pattern",
			label: "Promotion Chain Setup",
			note: "Set up prerequisites for a promotion chain.",
			href: "/pattern-library?pattern=promotion-chain-setup",
		},
	],
	"game-events:game-event-cityboughtplot-17": [
		{
			type: "pattern",
			label: "City Bought Plot Trigger",
			note: "Grant a reward when a player buys a plot.",
			href: "/pattern-library?pattern=city-bought-plot-trigger",
		},
	],
	"methods:city-getnumbuilding-178": [
		{
			type: "pattern",
			label: "Dummy Building Scaffold",
			note: "Use a hidden building to track a city bonus.",
			href: "/pattern-library?pattern=dummy-building-scaffold",
		},
	],
	"methods:player-getcapitalcity-141": [
		{
			type: "pattern",
			label: "Holy City / Largest City Reward Resolver",
			note: "Choose a capital, holy city or large city to receive a reward.",
			href: "/pattern-library?pattern=holy-city-largest-city-reward-resolver",
		},
	],
	"game-events:game-event-citycanconstruct-22": [
		{
			type: "pattern",
			label: "Requirements Gate Pattern",
			note: "Check several rules before allowing a city to construct a building.",
			href: "/pattern-library?pattern=requirements-gate-pattern",
		},
	],
	"game-events:game-event-playercanconstruct-62": [
		{
			type: "pattern",
			label: "Requirements Gate Pattern",
			note: "Apply construction requirements across an empire.",
			href: "/pattern-library?pattern=requirements-gate-pattern",
		},
	],
};

// These lookups commonly follow a shortcut, such as CityTrained or UnitSetXY.
// Keep the setup in the copied example so each snippet has the context it needs.
const playerSetup = `local player = Players[Game.GetActivePlayer()]
if not player then return end`;
const capitalSetup = `${playerSetup}
local city = player:GetCapitalCity()
if not city then return end`;
const unitSetup = `${playerSetup}
for unit in player:Units() do`;
const plotSetup = `${capitalSetup}
local plot = Map.GetPlot(city:GetX(), city:GetY())`;

export const LOOKUP_EXAMPLES = {
	"Player:IsAlive": {
		summary: "Skip players who are no longer in the game.",
		code: `GameEvents.PlayerDoTurn.Add(function(ePlayer)
    local player = Players[ePlayer]
    if not player or not player:IsAlive() then return end
    print("Taking a turn", ePlayer)
end)`,
	},
	"Player:GetUnitByID": {
		summary: "Resolve the new unit from the player and unit IDs passed to CityTrained.",
		code: `GameEvents.CityTrained.Add(function(ePlayer, iCity, iUnit)
    local unit = Players[ePlayer]:GetUnitByID(iUnit)
    if unit then print(unit:GetUnitType()) end
end)`,
	},
	"Player:GetTeam": {
		summary: "Look up research shared by everyone on the active player’s team.",
		code: `${playerSetup}
local team = Teams[player:GetTeam()]
print(team:IsHasTech(GameInfoTypes.TECH_ARCHERY))`,
	},
	"Player:GetCivilizationType": {
		summary: "Find the civilization identifier to use in a script or database query.",
		code: `${playerSetup}
local civ = GameInfo.Civilizations[player:GetCivilizationType()]
if civ then print(civ.Type) end`,
	},
	"City:GetPopulation": {
		summary: "Print the population of each city owned by the active player.",
		code: `${playerSetup}
for city in player:Cities() do
    print(city:GetName(), city:GetPopulation())
end`,
	},
	"City:GetID": {
		summary: "Retrieve the capital again using its owner and city ID.",
		code: `${capitalSetup}
local cityID = city:GetID()
local capital = player:GetCityByID(cityID)
if capital then print(capital:GetName()) end`,
	},
	"Unit:GetID": {
		summary: "Identify each unit within the active player’s units.",
		code: `${unitSetup}
    print(unit:GetOwner(), unit:GetID())
end`,
	},
	"Unit:GetOwner": {
		summary: "Look up the civilization of the player who controls each unit.",
		code: `${unitSetup}
    local owner = Players[unit:GetOwner()]
    print(unit:GetID(), owner:GetCivilizationType())
end`,
	},
	"Unit:GetPlot": {
		summary: "Read the map coordinates of each unit.",
		code: `${unitSetup}
    local plot = unit:GetPlot()
    if plot then print(unit:GetID(), plot:GetX(), plot:GetY()) end
end`,
	},
	"Unit:IsHasPromotion": {
		summary: "List units with the Medic promotion.",
		code: `${unitSetup}
    if unit:IsHasPromotion(GameInfoTypes.PROMOTION_MEDIC) then
        print(unit:GetID())
    end
end`,
	},
	"Map.GetPlot": {
		summary: "Resolve a plot from the coordinates supplied by UnitSetXY.",
		code: `GameEvents.UnitSetXY.Add(function(ePlayer, iUnit, iPlotX, iPlotY)
    if iPlotX < 0 or iPlotY < 0 then return end
    local plot = Map.GetPlot(iPlotX, iPlotY)
    if plot then print(iUnit, plot:GetOwner()) end
end)`,
	},
	"Plot:GetPlotCity": {
		summary: "Find the city at a newly founded city’s coordinates.",
		code: `GameEvents.PlayerCityFounded.Add(function(ePlayer, iPlotX, iPlotY)
    local plot = Map.GetPlot(iPlotX, iPlotY)
    local city = plot and plot:GetPlotCity()
    if city then print(city:GetName()) end
end)`,
	},
	"Plot:GetImprovementType": {
		summary: "Check the improvement on the plot under each unit.",
		code: `${unitSetup}
    local plot = unit:GetPlot()
    if plot and plot:GetImprovementType() == GameInfoTypes.IMPROVEMENT_FARM then
        print("On a farm", unit:GetID())
    end
end`,
	},
	"Plot:GetResourceType": {
		summary: "Look up the resource visible to the active team beneath its capital.",
		code: `${plotSetup}
local resourceID = plot:GetResourceType(player:GetTeam())
if resourceID >= 0 then print(GameInfo.Resources[resourceID].Type) end`,
	},
	"GameEvents.CityCanTrain": {
		summary: "Require a population of three to train a Settler. Leave other tests unchanged.",
		code: `GameEvents.CityCanTrain.Add(function(ePlayer, iCity, eUnit)
    if eUnit ~= GameInfoTypes.UNIT_SETTLER then return true end
    local city = Players[ePlayer]:GetCityByID(iCity)
    return city ~= nil and city:GetPopulation() >= 3
end)`,
	},
	"GameEvents.PlayerCanResearch": {
		summary: "Require two cities before a player can research Writing.",
		code: `GameEvents.PlayerCanResearch.Add(function(ePlayer, eTech)
    if eTech ~= GameInfoTypes.TECH_WRITING then return true end
    return Players[ePlayer]:GetNumCities() >= 2
end)`,
	},
	"GameEvents.UnitKilledInCombat": {
		summary: "Look up the defeated unit’s type directly from the Units table.",
		code: `GameEvents.UnitKilledInCombat.Add(function(ePlayer, eKilledPlayer, eKilledUnit)
    local unitType = GameInfo.Units[eKilledUnit]
    if unitType then print(ePlayer, eKilledPlayer, unitType.Type) end
end)`,
	},
};
