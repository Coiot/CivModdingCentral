import { ARTICLES } from "./reference-data.js";

// FrontEnd/GameSetup/AdvancedSetup.xml + AdvancedSetup.lua. Rebuilt uses
// the base layout (122px offsets and 280px human dropdown) for this screen.
const centered = { align: "center", verticalAlign: "center" };
const source = (x, y, width, height) => ({ sourceRect: { x, y, width, height } });
const options = [
  ["Map Type", "Continents"], ["Map Size", "Small"], ["Difficulty Level", "Chieftain"],
  ["Game Pace", "Standard"], ["Game Era", "Ancient Era"], ["World Age", "4 Billion Years"],
  ["Temperature", "Temperate"], ["Rainfall", "Normal"], ["Sea Level", "Medium"], ["Resources", "Standard"],
];

function square(l, id, x, y, width, height, open = false, popup = false) {
  l.commands.push({
    type: "nineSlice", id, x, y, width, height,
    texture: popup ? "Grid9Frame27SquareBlack.dds" : "Grid9Frame27Square.dds",
    insets: { left: 10, right: 10, top: 10, bottom: 10 }, ...source(0, open ? 27 : 0, 27, 27),
  });
}

function dropdown(l, id, x, y, width, text, open = false, truncateWidth = width - 28) {
  square(l, id, x, y, width, 27, open);
  l.image(id + ".Corner", "Corner16.dds", x + width - 19, y + 8, 16, 16, source(0, open ? 16 : 0, 16, 16));
  l.label(id + ".Label", text, x, y, width, 16, { ...centered, height: 27, truncateWidth });
}

function scroll(l, id, x, y, height, fraction, position = 0) {
  if (height <= 54) return;
  const track = height - 36;
  const thumb = Math.max(18, Math.round(track * fraction));
  const top = y + 18 + Math.round((track - thumb) * position);
  l.image(id + ".Up", "ScrollBarUp.dds", x, y, 18, 18, source(0, 0, 18, 18));
  l.image(id + ".Track", "ScrollBarBack.dds", x, y + 18, 18, track, source(0, 6, 18, 6));
  l.image(id + ".Start", "ScrollBar.dds", x, top, 18, 3, source(0, 0, 18, 3));
  l.image(id + ".Thumb", "ScrollBar.dds", x, top + 3, 18, thumb - 6, source(0, 3, 18, 1));
  l.image(id + ".End", "ScrollBar.dds", x, top + thumb - 3, 18, 3, source(0, 15, 18, 3));
  l.image(id + ".Down", "ScrollBarDown.dds", x, y + height - 18, 18, 18, source(0, 0, 18, 18));
}

function playerSlot(l, id, number, x, y, d, open, art) {
  const human = number === 1;
  const title = d ? d.leaderName + " - " + d.civName : "Random Civilization";
  if (human) l.rect("HumanGrid", "#00000080", x, y, 412, 74);
  for (const [kind, dx, sheet, index] of [["leader", 0, "LeaderPortraits512.dds", 22], ["civilization", 58, "CivSymbolsColor512.dds", 23]]) {
    const key = id + "." + kind;
    l.image(key + ".Frame", "IconFrame64.dds", x + dx, y, 64, 64);
    if (d) art(l, key, kind, 64, x + dx, y, d);
    else l.atlas(key, sheet, index, 8, 64, x + dx, y);
  }
  dropdown(l, id + ".CivPulldown", x + 122, y + 6, human ? 280 : 260, title, open, 200);
  l.label(id + ".CivNumberIndex", number + ".", x + 128, y + 6, 20, 18, { verticalAlign: "center", height: 27 });
  dropdown(l, id + ".TeamPullDown", x + 122, y + 34, 160, "Team " + number);
  if (human || number > 2) {
    l.label(id + ".Edit", human ? "Edit" : "Delete", x + (human ? 320 : 294), y + (human ? 52 : 51), 80, 14, { align: "right" });
  }
  if (human) l.image(id + ".Divider", "HorizontalTrim.dds", x, y + 69, 412, 5);
  else l.image(id + ".Divider", "bar340x2.dds", x + 20, y + 67, 340, 1);
}

function leaderList(l, d, x, y) {
  // PopulateCivPulldown places the random option above the alphabetized
  // leaders. Keep the user's entry visible even for a late-alphabet name.
  const entries = Object.entries(ARTICLES)
    .filter(([civ, info]) => civ !== d.civName && info.leader !== d.leaderName)
    .map(([civ, info]) => info.leader + " - " + civ);
  const selected = d.leaderName + " - " + d.civName;
  entries.push(selected);
  entries.sort((a, b) => a.localeCompare(b, "en"));
  entries.unshift("Random Leader");
  const rows = Math.min(20, Math.max(1, Math.floor((l.height - y - 10) / 24)));
  const first = Math.max(0, entries.indexOf(selected) - rows + 1);
  square(l, "CivPulldown.Grid", x, y, 300, rows * 24 + 10, false, true);
  for (let i = 0; i < rows; i++) {
    l.label("CivPulldown.Entry." + (first + i), entries[first + i], x, y + 5 + i * 24, 300, 18,
      { ...centered, height: 24, truncateWidth: 300 });
  }
  scroll(l, "CivPulldown.Scroll", x + 300, y + 5, rows * 24, rows / entries.length, first / (entries.length - rows));
}

function gameOptions(l, x, y, height) {
  const start = l.commands.length;
  const option = (id, text, dx, dy, size = 20) => l.label(id, text, x + dx, y + dy, 490 - dx, size);
  const edit = (id, text, dx, dy) => {
    l.rect(id + ".Box", "#ffffc8", x + dx, y + dy, 64, 26);
    l.rect(id + ".Input", "#000000", x + dx + 1, y + dy + 1, 62, 24);
    option(id, text, dx + 5, dy + 5, 18);
  };
  const check = (id, text, dx, dy, checked, size = 20) => {
    l.image(id + ".Box", "CheckBox2TheBox.dds", x + dx, y + dy, 32, 32, source(0, 0, 32, 32));
    if (checked) l.image(id + ".Check", "CheckMark.dds", x + dx, y + dy, 32, 32, source(0, 0, 32, 32));
    option(id, text, dx + (size === 20 ? 40 : 36), dy + (size === 20 ? 10 : 8), size);
  };
  const heading = (id, text, dy) => {
    l.image(id + ".Top", "bar500x2.dds", x, y + dy, 500, 1);
    l.label(id, text, x + 4, y + dy + 4, 500, 20, { ...centered, height: 28 });
    l.image(id + ".Bottom", "bar500x2.dds", x, y + dy + 29, 500, 1);
  };

  option("MinorCivsLabel", "City-States: 12", 20, 8);
  l.commands.push({ type: "nineSlice", id: "MinorCivsSlider", texture: "SliderBackH.dds",
    x: x + 170, y, width: 300, height: 32, insets: { left: 22, right: 22 }, ...source(0, 0, 66, 32) });
  l.image("Shuttle", "Slider32.dds", x + 178, y, 32, 32, source(0, 0, 32, 32));

  // Rebuilt inserts SetupCapacityControls after the city-state slider.
  option("MinorCountLabel", "City-states", 20, 41, 18);
  edit("MinorCountEdit", "12", 132, 36);
  option("MajorCountLabel", "AI players", 226, 41, 18);
  edit("MajorCountEdit", "5", 350, 36);
  check("AIAlwaysWar", "AI vs AI: Permanent War", 20, 76, false, 18);
  check("CustomMapDimensions", "Custom grid", 20, 114, false, 18);
  option("Width", "Width", 200, 119, 18);
  edit("MapWidthEdit", "66", 248, 114);
  option("Height", "Height", 328, 119, 18);
  edit("MapHeightEdit", "42", 384, 114);
  l.label("MapDimensionsHelp", "Maximum 262144 tiles, each dimension 1-32767. Larger maps need more memory and longer turns.",
    x + 20, y + 154, 438, 16, { wrap: true });

  options.forEach(([name, value], i) => {
    const top = 193 + i * 32;
    option("GameOption." + i + ".Name", name, 20, top + 10);
    dropdown(l, "GameOption." + i, x + 170, y + top, 300, value);
  });
  heading("VictoryTypes", "Victory Types:", 513);
  ["Time", "Science", "Domination", "Cultural", "Diplomatic"].forEach((name, i) =>
    check("Victory." + i, name, 30, 543 + i * 25, true));
  heading("AdvancedOptions", "Advanced Game Options:", 675);
  ["Max Turns", "Allow Policy Saving", "Allow Promotion Saving", "Complete Kills", "Disable Start Bias",
    "New Random Seed", "No Ancient Ruins", "No Barbarians", "No City Razing", "No Espionage",
    "No Happiness", "No Policies", "No Science", "One-City Challenge", "Quick Combat", "Quick Movement",
    "Raging Barbarians", "Random Personalities", "Transparent Diplomacy"].forEach((name, i) =>
      check("Option." + i, name, 30, 705 + i * 25, false));

  // Options are scrollable context. Their clipped rows aren't editable errors.
  const clip = { x, y, width: 490, height };
  for (const c of l.commands.splice(start)) {
    if (c.y < y + height) l.commands.push({ ...c, clip, decorative: true });
  }
  if (height < 1187) scroll(l, "Options.Scroll", x + 490, y, height, height / 1187);
}

export function leaderSelection(l, d, s, art) {
  const top = 52 + (l.height - 768) * .3;
  const x = Math.round((l.width - 960) / 2), y = Math.round(top) + 39, height = l.height - Math.round(top);
  const bottom = y + height;
  const open = s.interaction === "open";
  l.grid("MainGrid", "detail", x, y, 960, height);
  l.image("MenuLeftSideTreatment", "Dec32x64Left.dds", x - 15, y + height / 2 - 32, 32, 64);
  l.image("MenuRightSideTreatment", "Dec32x64Right.dds", x + 944, y + height / 2 - 32, 32, 64);
  l.image("MenuTopTreatment", "topframe.dds", x + 224, y - 95, 512, 128);
  l.image("MenuBottomTreatment", "bottomframe_Thinner.dds", x + 224, bottom - 109, 512, 128);
  l.label("TitleLabel", "ADVANCED SETUP", x, y + 20, 960, 20, { align: "center", fontStyle: "SoftShadow" });
  l.rect("TopPanel", "#00000080", x + 17, y + 44, 926, 27);
  l.rect("CivCount.Box", "#00000080", x + 17, y + 44, 407, 24);
  l.label("CivCount", "Civilizations: 6", x + 17, y + 43, 407, 20, { ...centered, height: 24 });
  l.label("GameOptions", "Game Options", x + 424, y + 43, 463, 20, { ...centered, height: 24 });
  l.image("TopTrim", "HorizontalTrim.dds", x + 18, y + 66, 924, 5);
  gameOptions(l, x + 432, y + 72, Math.max(1, height - 190));
  playerSlot(l, "Human", 1, x + 17, y + 71, s.interaction === "random" ? null : d, open, art);
  const listing = { x: x + 17, y: y + 146, width: 388, height: Math.max(1, height - 264) };
  for (let i = 0; i < 5 && i * 68 < listing.height; i++) {
    const start = l.commands.length;
    playerSlot(l, "AI." + i, i + 2, listing.x, listing.y + i * 68, null, false, art);
    for (const c of l.commands.slice(start)) Object.assign(c, { clip: listing, decorative: true });
  }
  if (listing.height < 340) scroll(l, "Players.Scroll", listing.x + 388, listing.y, listing.height, listing.height / 340);
  l.image("VerticalTrim", "VerticalTrim.dds", x + 425, y + 71, 5, 72);
  l.image("BottomTrim", "HorizontalTrim.dds", x + 18, bottom - 115, 924, 5);
  for (const [id, text, dx] of [["BackButton", "Back", 39], ["AddAIButton", "Add AI Player", 326], ["DefaultButton", "Reset", 484]]) {
    l.grid(id, "button", x + dx, bottom - 86, 150, 32);
    l.label(id + ".Label", text, x + dx, bottom - 86, 150, 18, { ...centered, height: 32 });
  }
  l.grid("StartButton", "baseButton", x + 662, bottom - 99, 260, 45);
  l.label("StartButton.Label", "Start Game", x + 662, bottom - 99, 260, 22, { ...centered, height: 45 });
  if (open) leaderList(l, d, x + 129, y + 102);
}
