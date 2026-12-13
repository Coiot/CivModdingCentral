import { luaHref, schemaHref } from "../utils/siteLinks.js";
import { stockTableSuggestion } from "../doctor/findings.js";

function card(label, href, description) {
	return { label, href, description };
}

export const religionLinks = [
	card("Religions Table", schemaHref("Religions"), "Look up religion types, icon atlases and text keys."),
	card("Beliefs Table", schemaHref("Beliefs"), "Check which beliefs apply to founders, followers and holy cities."),
	card("ReligionFounded Hook", luaHref("game-event-religionfounded-76", "game-events"), "Run a Lua effect when a player founds a religion."),
	card("CityConvertsReligion Hook", luaHref("game-event-cityconvertsreligion-29", "game-events"), "React when the majority religion in a city changes."),
	card("Religion / Belief Pattern", "/pattern-library?pattern=religion-belief-condition-check", "Check a religion or belief before granting a reward."),
	card("UI Screen Helper", "/ui-screen-viewer?screen=religion-selection", "Preview religion names and symbols on the Religion Selection screen."),
];

export function mapLinks(tile) {
	return [
		card("Terrains Table", schemaHref("Terrains", "rows", tile?.terrain), "Inspect movement costs and defense bonuses for each terrain."),
		card("Resources Table", schemaHref("Resources", "rows", tile?.resource), "Check which technology reveals a resource."),
		card("Improvements Table", schemaHref("Improvements", "rows", tile?.improvement), "Review the rules for placing an improvement."),
		card("Plot:SetResourceType", luaHref("plot-setresourcetype-179"), "Place or remove a resource on a plot with Lua."),
		card("Plot:SetImprovementType", luaHref("plot-setimprovementtype-172"), "Change the improvement on a plot with Lua."),
		card("Plot Search Pattern", "/pattern-library?pattern=plot-search-pattern", "Find a valid tile near a city or unit."),
		card("Build Finished Trigger", "/pattern-library?pattern=build-finished-trigger", "Run an effect when a worker finishes a build."),
	];
}

export function technologyLinks(tech) {
	return [
		card("Technologies Table", schemaHref("Technologies", "rows", tech), "Check research costs and era placement in the base game."),
		card("Technology Prereqs", schemaHref("Technology_PrereqTechs", "rows", tech), "Trace which technologies depend on each other."),
		card("TeamSetHasTech Hook", luaHref("game-event-teamsethastech-81", "game-events"), "React when a team gains or loses a technology."),
		card("Team:IsHasTech", luaHref("team-ishastech-110"), "Check whether a team already has a technology."),
		card("Requirements Gate Pattern", "/pattern-library?pattern=requirements-gate-pattern", "Require a technology before enabling a unit or building."),
		card("Tech Unlock Listener", "/pattern-library?pattern=tech-unlock-listener", "Grant a reward when a team finishes research."),
	];
}

export function unitUpgradeLinks(type, unit) {
	return [
		card("Units Table", schemaHref("Units", "rows", unit?.schemaRow != null ? type : "", unit?.schemaRow), "Compare unit costs, combat strength and technology requirements."),
		card("Unit Class Upgrades", schemaHref("Unit_ClassUpgrades"), "Trace each unit to the class it upgrades into."),
		card("Unit Classes", schemaHref("UnitClasses"), "Find the default unit for each class."),
		card("Unit Combat Types", schemaHref("UnitCombatInfos", "rows", unit?.combatClass?.type, unit?.combatClass?.schemaRow), "Check which combat class a unit belongs to."),
		card("UnitUpgraded Hook", luaHref("game-event-unitupgraded-89", "game-events"), "Look up the old and new unit IDs after an upgrade."),
		card("Unit Upgrade Carryover", "/pattern-library?pattern=unit-upgrade-carryover", "Keep custom unit data when a unit upgrades."),
	];
}

export function modDoctorLinks(analysis) {
	const issues = analysis?.logTriage.issues ?? [];
	const checks = analysis?.compatibility;
	const override = checks?.riskyOverrides[0];
	const firstTable = issues.find(issue => issue.table);
	const suggestion = firstTable?.kind === "Missing table" && stockTableSuggestion(firstTable.table);
	const tableName = suggestion || firstTable?.table || override?.table || checks?.duplicateTypes[0]?.table;
	const table = tableName && /^[a-z_]\w*$/i.test(tableName) ? tableName : "";
	// Only pass an identifier to the Explorer, never a file path or a line from the log.
	const event = issues.map(issue => issue.excerpt?.match(/\bGameEvents\.(\w+)/)?.[1]).find(Boolean);
	const method = !event && issues.map(issue => issue.excerpt?.match(/\bcall method ['"](\w+)['"]/i)?.[1]).find(Boolean);
	const luaQuery = new URLSearchParams({ dataset: method ? "methods" : "game-events", mode: "names" });
	if (event || method) luaQuery.set("q", event || method);

	const files = checks?.missingProjectFiles.length || checks?.listedOnlyFiles.length || checks?.artAudioIssues.length;
	const actions = checks?.actionOrderIssues.length || checks?.unwiredFiles.length;
	const section = files ? "files" : actions ? "actions" : "dependencies";
	return [
		card("Schema Browser", table ? schemaHref(table, "columns") : "/schema-browser?mode=tables&tab=columns",
			table ? `Check the spelling and columns of ${table}.` : "Find a table by name and check its columns."),
		card("Lua API Explorer", "/lua-api-explorer?" + luaQuery,
			event || method ? `Check the parameters for ${event || method}.` : "Look up GameEvents by name to check your Lua hooks."),
		card("Pattern Library", override ? "/pattern-library?pattern=sql-merge-delete-pattern" : "/pattern-library?pattern=log-debug-triage",
			override ? "Review SQL updates and deletes that affect multiple rows." : "Trace errors in the database, XML and Lua logs."),
		card(".modinfo Builder", "/modinfo-builder?section=" + section,
			files ? "Check file paths and import settings." : actions ? "Review file actions and their load order." : "Check required dependencies and optional references."),
	];
}
