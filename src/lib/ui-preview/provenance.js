const base = "Assets/UI/";
const bnw = "Assets/DLC/Expansion2/UI/";

export const SOURCE_REFERENCES = Object.freeze({
  "select-civilization": [base + "FrontEnd/GameSetup/SelectCivilization.xml", base + "FrontEnd/GameSetup/SelectCivilization.lua"],
  "game-setup": [base + "FrontEnd/GameSetup/GameSetupScreen.xml", base + "FrontEnd/GameSetup/GameSetupScreen.lua"],
  "city-banner": [bnw + "InGame/CityBannerManager.xml", bnw + "InGame/CityBannerManager.lua"],
  "combat-unit": [bnw + "InGame/WorldView/UnitPanel.xml", bnw + "InGame/WorldView/UnitPanel_small.xml", bnw + "InGame/WorldView/UnitPanel.lua", bnw + "InGame/UnitFlagManager.xml", bnw + "InGame/UnitFlagManager.lua"],
  "civilian-unit": [bnw + "InGame/WorldView/UnitPanel.xml", bnw + "InGame/WorldView/UnitPanel_small.xml", bnw + "InGame/WorldView/UnitPanel.lua", bnw + "InGame/UnitFlagManager.xml", bnw + "InGame/UnitFlagManager.lua"],
  "dawn-of-man": [bnw + "FrontEnd/LoadScreen.xml", base + "FrontEnd/LoadScreen.lua"],
  diplomacy: [bnw + "InGame/LeaderHead/LeaderHeadRoot.xml", bnw + "InGame/LeaderHead/LeaderHeadRoot.lua"],
});

export const RECONSTRUCTION_NOTES = Object.freeze({
  styles: "Base Styles.xml, then Styles_Expansion1.xml, then Styles_Expansion2.xml; expansion one grid patches remain active in BNW.",
  textures: "Source basenames resolve through the asset manifest. Its Expansion2 FPK entries take precedence over inherited expansion/base art. UnitPanel.dds is 256x256 in the BNW pack.",
  text: "Stock ggxml advances and ascent/descent use the renderer's shared bitmap layout algorithm. Loaded metrics replace the bundled geometry-only subset.",
  reference: "Civ5Decomp (read-only; repository-relative paths): src/content/files/file_manager/queries.cpp, src/content/files/file_manager/archive_parser.cpp; src/ui/system/manager.cpp, src/ui/system/text.cpp.",
  limitations: [
    "Source-derived reconstruction, not a claim of pixel identity to native screenshots.",
    "Selector displays the edited civilization entry, not the complete runtime civilization database.",
    "Unit actions are fixed representative samples from BNW Missions/Builds tables, not simulated availability. Out-of-moves dims these samples; native Lua normally hides them. Runtime promotion stacks are not simulated.",
    "World anchors are sample positions over a captured game-world backdrop, not camera projections.",
    "Static diplomacy uses the stock Haile Selassie bitmap fallback or uploaded art, not the game's runtime 3D leader scene.",
    "Loading/ready are settled snapshots of the native animation endpoints.",
  ],
});
