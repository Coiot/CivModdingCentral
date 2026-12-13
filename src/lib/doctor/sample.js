// Both examples run through the normal scanner. Nothing is written to disk.
export function sampleInput(before=false) {
	const version=before ? 1 : 2;
	const name="Highland Routes (v "+version+")";
	const entries=[];
	function add(path,text) {
		entries.push({path,file:new File([text],path.split("/").at(-1))});
	}
	add("Highland Routes.modinfo",[
		'<Mod id="c35b234f-52a7-47f4-a946-8562fc92a200" version="'+version+'">',
		"  <Properties><Name>Highland Routes</Name></Properties>",
		"  <Files>",
		'    <File import="0">SQL/Trade.sql</File>',
		'    <File import="0">SQL/Balance.sql</File>',
		'    <File import="1">Art/Routes.dds</File>',
		"  </Files>",
		"  <Actions><OnModActivated>",
		"    <UpdateDatabase>SQL/Balance.sql</UpdateDatabase>",
		"    <UpdateDatabase>SQL/Trade.sql</UpdateDatabase>",
		"  </OnModActivated></Actions>",
		"</Mod>",
	].join("\n"));
	add("SQL/Trade.sql",[
		"-- Register the civilization and its courier",
		"INSERT INTO "+(before?"Civilizations":"Civilzations")+" (Type)",
		"VALUES ('CIVILIZATION_HIGHLAND');",
		"INSERT INTO Units (Type, Description)",
		"VALUES ('UNIT_COURIER', 'TXT_KEY_COURIER');",
		before ? "INSERT INTO Units (Type) VALUES ('UNIT_COURIER');" : "",
	].join("\n"));
	add("SQL/Balance.sql",before?"UPDATE Buildings SET Cost = 120 WHERE Type = 'BUILDING_MARKET';":"-- Adjust the market\nUPDATE Buildings SET Cost = 120;");
	add("Lua/Routes.lua","local function onTurn(playerID)\n  print(playerID)\nend\nGameEvents.PlayerDoTurn.Add(onTurn)");
	const text=before?"[12.1] UNIQUE constraint failed: Units.Type":"[12.1] Validating database\n[13.4] no such table: Civilzations\n[15.2] no such table: Civilzations";
	return {project:{kind:"folder",name,entries},logs:[{file:new File([text],"Database.log")}],sample:true};
}
