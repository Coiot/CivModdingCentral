const base = "Assets/UI/";
const bnw = "Assets/DLC/Expansion2/UI/";

const ui = path => [path + ".xml", path + ".lua"];

export const SOURCE_REFERENCES = Object.freeze({
  "select-civilization": [base + "FrontEnd/GameSetup/SelectCivilization.xml", base + "FrontEnd/GameSetup/SelectCivilization.lua"],
  "game-setup": [base + "FrontEnd/GameSetup/GameSetupScreen.xml", base + "FrontEnd/GameSetup/GameSetupScreen.lua"],
  "city-banner": [bnw + "InGame/CityBannerManager.xml", bnw + "InGame/CityBannerManager.lua"],
  "combat-unit": [bnw + "InGame/WorldView/UnitPanel.xml", bnw + "InGame/WorldView/UnitPanel_small.xml", bnw + "InGame/WorldView/UnitPanel.lua", bnw + "InGame/UnitFlagManager.xml", bnw + "InGame/UnitFlagManager.lua"],
  "civilian-unit": [bnw + "InGame/WorldView/UnitPanel.xml", bnw + "InGame/WorldView/UnitPanel_small.xml", bnw + "InGame/WorldView/UnitPanel.lua", bnw + "InGame/UnitFlagManager.xml", bnw + "InGame/UnitFlagManager.lua"],
  "dawn-of-man": [bnw + "FrontEnd/LoadScreen.xml", base + "FrontEnd/LoadScreen.lua"],
  diplomacy: [...ui(bnw + "InGame/LeaderHead/LeaderHeadRoot"), base + "IconSupport.lua"],
  civilopedia: ui(bnw + "Civilopedia/CivilopediaScreen"),
  "technology-tree": [bnw + "InGame/TechTree/TechTree.xml", base + "InGame/TechTree/TechTree.lua"],
  "production-menu": ui(bnw + "InGame/Popups/ProductionPopup"),
  "social-policies": ui(bnw + "InGame/Popups/SocialPolicyPopup"),
  "religion-selection": ui(bnw + "InGame/Popups/ChooseReligionPopup"),
  "leader-selection": [...ui(base + "FrontEnd/GameSetup/AdvancedSetup"), "src/applications/game/ui/SetupCapacityControls.xml"],
  notifications: ui(bnw + "InGame/WorldView/NotificationPanel"),
  "wonder-completion": [bnw + "InGame/Popups/WonderPopup.xml", base + "InGame/Popups/WonderPopup.lua"],
  "strategic-map": ["src/rendering/maps/strategic/render_world.cpp", "src/rendering/shaders/strategic.slang", "src/scripting/bindings/application/game_view.cpp"],
  scoreboard: ui(base + "InGame/WorldView/MPList"),
});

export const RECONSTRUCTION_NOTES = Object.freeze({
  styles: "Base Styles.xml, then Styles_Expansion1.xml, then Styles_Expansion2.xml; expansion one grid patches remain active in BNW.",
  textures: "Source basenames resolve through the asset manifest. Its Expansion2 FPK entries take precedence over inherited expansion/base art. UnitPanel.dds is 256x256 in the BNW pack.",
  text: "Stock ggxml advances and ascent/descent use the renderer's shared bitmap layout algorithm. Loaded metrics replace the bundled subset that contains only geometry.",
  reference: "Civ5Decomp (read-only, paths relative to the repository): src/content/files/file_manager/queries.cpp, src/content/files/file_manager/archive_parser.cpp; src/ui/system/manager.cpp, src/ui/system/text.cpp.",
  limitations: [
    "This preview uses the game source as a guide. Individual pixels may differ from game screenshots.",
    "Selector displays the edited civilization entry, not the complete runtime civilization database.",
    "Unit actions are fixed representative samples from BNW Missions/Builds tables, not simulated availability. When a unit runs out of moves, the preview dims these actions. The game normally hides them. Runtime promotion stacks are not simulated.",
    "World anchors use sample positions on a game screenshot. Their positions do not depend on the camera.",
    "Static diplomacy uses the stock Haile Selassie bitmap fallback or uploaded art, not the game's runtime 3D leader scene.",
    "Loading, ready and wonder splash states show individual frames of game transitions.",
    "The Civilopedia uses excerpts. Production yields, research costs per turn, competing leaders and scores represent sample game states.",
    "The HUD and strategic map use fixed Rebuilt camera captures. Map icons and editable panels are placed independently of the captured terrain.",
  ],
});
