import { TECHS, ARTICLES } from "./reference-data.js";

// Fixed control coordinates follow BNW XML and Lua. As in Rebuilt's
// ui/system/control_base.cpp and layout.cpp, offsets are in UI pixels,
// hidden stack children consume no space, and scroll panels clip content.
const centered = { align: "center" };
const trim = (x, y, width, height) => ({ sourceRect: { x, y, width, height } });
function frame(l, id, texture, x, y, width, height, border = 8, extra = {}) {
  const size = border === 3 ? 27 : border === 16 ? (texture.includes("Glass") ? 89 : 45) : 44;
  l.commands.push({
    type: "nineSlice", id, x, y, width, height, texture: texture + ".dds",
    ...trim(0, 0, size, size),
    insets: { left: border, top: border, right: border, bottom: border }, ...extra,
  });
}

// Use the same 8×8 WebP sheets as the Tech Tree viewer. Only visible rows
// reference images, so an entire era needs just a few texture requests.
function sheetIcon(l, id, slot, x, y, size, extra = {}) {
  if (typeof slot === "string") {
    l.image(id, "", x, y, size, size, { url: "/gallery-assets/images/" + slot + ".png", ...extra });
    return;
  }
  const sheet = Math.floor(slot / 64);
  const url = new URL(`../assets/tech-tree/icons-${sheet}.webp`, import.meta.url).href;
  l.image(id, "", x, y, size, size, {
    url, ...trim(slot % 8 * 128, Math.floor(slot / 8) % 8 * 128, 128, 128), ...extra,
  });
}

export function scrollbar(l, id, x, y, height, contentHeight, offset = 0) {
  if (height <= 36 || contentHeight <= height) return;
  const track = height - 36;
  const length = Math.max(18, Math.round(track * height / contentHeight));
  const start = y + 18 + Math.round((track - length) * offset / (contentHeight - height));
  l.image(id + ".Up", "ScrollBarUp.dds", x, y, 18, 18, trim(0, 0, 18, 18));
  l.image(id + ".Down", "ScrollBarDown.dds", x, y + height - 18, 18, 18, trim(0, 0, 18, 18));
  l.image(id + ".Track", "ScrollBarBack.dds", x, y + 18, 18, track, trim(0, 6, 18, 6));
  l.image(id + ".Start", "ScrollBar.dds", x, start, 18, 3, trim(0, 0, 18, 3));
  l.image(id + ".Middle", "ScrollBar.dds", x, start + 3, 18, length - 6, trim(0, 3, 18, 1));
  l.image(id + ".End", "ScrollBar.dds", x, start + length - 3, 18, 3, trim(0, 15, 18, 3));
}

// DLC/Expansion2/UI/Civilopedia/CivilopediaScreen.{xml,lua}
// CategoryCivilizations has separate articles for civilizations and leaders.
const categories = [
  "Home", "Gameplay", "Technology", "Unit", "Promotions", "Buildings", "Wonders", "SocialPolicy",
  "GreatPersons", "CivsCityStates", "Cities", "Terrian", "ResourcesImprovements", "Improvements",
  "Religion", "WorldCongress",
];

function civilopedia(l, d, s, art) {
  const x = Math.round((l.width - 1024) / 2);
  const leader = s.article === "leader";
  const article = ARTICLES[d.civName] ?? Object.values(ARTICLES).find(a => a.leader === d.leaderName);
  l.rect("BackDrop", "#000000a0", 0, 0, l.width, l.height);
  l.image("TopTrim", "FancyTrim1024.dds", x, 0, 1024, 64);
  l.label("PediaTitle", "CIVILOPEDIA", x, 4, 1024, 24, centered);
  l.grid("PediaFrame", "detail", x, 82, 1024, l.height);
  l.image("CategoryBar", "CivilopediaTopTitleDark.dds", x + 332, 87, 360, 39);
  for (const left of [332, 689]) l.image("Divider." + left, "CivilopediaTopTitleDivider.dds", x + left, 91, 3, 32);
  l.label("CategoryLabel", "Civilizations and Leaders", x + 332, 100, 360, 20, centered);
  l.image("BackButton", "UnitPanelArrows.dds", x + 27, 94, 32, 32, trim(32, 0, 32, 32));
  l.image("ForwardButton", "UnitPanelArrows.dds", x + 296, 94, 32, 32, trim(0, 0, 32, 32));
  l.image("CloseButton", "CloseMinButtons.dds", x + 956, 91, 32, 29, trim(28, 0, 32, 29));
  l.grid("SearchButton", "baseButton", x + 950, 50, 38, 38);
  l.image("SearchIcon", "Civilopedia_SearchIcon.dds", x + 954, 54, 30, 30, trim(0, 0, 30, 30));
  l.grid("Search", "black", x + 792, 53, 150, 32);
  l.grid("SearchFrame", "frame", x + 790, 51, 154, 36);
  categories.forEach((name, i) => {
    l.image("Category." + i, "CivilopediaTopButtons" + name + ".dds", x + 38 + i * 47, 37, 46, 50,
      trim(0, i === 9 ? 50 : 0, 46, 50));
  });

  const viewport = Math.max(0, l.height - 126);
  l.image("Side", "SideRight.dds", x + 273, 125, 13, 1500, trim(0, 0, 13, 32));
  frame(l, "ArticleList.Glass", "GridGlass16", x + 12, 126, 270, l.height, 16, { opacity: .65 });
  const names = Object.keys(ARTICLES);
  const leaders = Object.values(ARTICLES).map(a => a.leader).sort();
  const contentHeight = 76 + (names.length + leaders.length) * 22;
  const offset = leader ? Math.max(0, Math.min(contentHeight - viewport, 49 + names.length * 22)) : 0;
  const listClip = { x: x + 12, y: 126, width: 294, height: viewport };
  let listY = 126 - Math.max(0, offset);
  function listRow(id, text, heading = false) {
    const height = heading ? 27 : 22;
    if (listY + height > 126 && listY < l.height) {
      const texture = heading ? "CivilopediaButtons272x27.dds" : "CivilopediaSideButtons22.dds";
      const left = x + (heading ? 20 : 19);
      l.image(id, texture, left, listY, heading ? 254 : 256, height, { ...trim(0, 0, heading ? 254 : 256, height), clip: listClip });
      l.label(id + ".Label", text, left + (heading ? 0 : 12), listY + (heading ? 6 : 3), 244, heading ? 18 : 16,
        { clip: listClip, truncateWidth: 244, decorative: true });
    }
    listY += height;
  }
  listRow("Home", "Civ and Leaders Home Page");
  listRow("Civilizations", "[ICON_MINUS] Civilizations", true);
  names.forEach((name, i) => listRow("Civ." + i, name));
  listRow("Leaders", "[ICON_MINUS] Leaders", true);
  leaders.forEach((name, i) => listRow("Leader." + i, name));
  scrollbar(l, "LeftScroll", x + 288, 126, viewport, contentHeight, offset);

  // UpdateButtonFrame sizes each 64 px row with 8 px inner padding, with
  // the outer panel four pixels shorter than the overlapping frame.
  const narrow = x + 315, wide = x + 539;
  const side = leader ? "leader" : "civilization";
  l.image("PortraitFrame", "256x256Frame.dds", narrow - 24, 126, 256, 256);
  art(l, "Article.Portrait", side, 256, narrow - 24, 126, d);
  let cursor = 418;
  function field(id, title, left, top, width, height) {
    l.grid(id + ".Box", "black", left, top, width, height);
    l.grid(id + ".Frame", "frame", left - 2, top - 2, width + 4, height + 4);
    if (title) l.label(id + ".Heading", title, left + (left === narrow ? 2 : 4), top - 18, width, 20, { decorative: true });
  }
  function icons(id, title, kinds) {
    field(id, title + ":", narrow, cursor, 204, 76);
    kinds.forEach((kind, i) => {
      const left = narrow + 6 + 64 * i;
      l.image(id + ".Button." + i, "64x64FrameButtons.dds", left, cursor + 6, 64, 64, trim(0, 0, 64, 64));
      art(l, id + ".Image." + i, kind, 64, left, cursor + 6, d);
    });
    cursor += 112;
  }
  if (leader) {
    for (const [title, content] of [["Lived", article?.lived], ["Titles", article?.titles]]) {
      if (!content) continue;
      const label = l.label(title + ".Text", content, narrow + 6, cursor + 7, 190, 20, { wrap: true, leadingOffset: -5, decorative: true });
      l.commands.pop();
      const height = title === "Lived" ? 36 : label.height + 30;
      field(title, title, narrow, cursor, 204, height);
      l.commands.push(label);
      cursor += height + 36;
    }
    icons("CivilizationsFrame", "Civilization", ["civilization"]);
  } else {
    icons("LeadersFrame", "Leaders", ["leader"]);
    icons("UniqueUnits", "Unique Units", d.secondUniqueType === "unit" ? ["unit", "building"] : ["unit"]);
    if (d.secondUniqueType !== "unit") {
      icons("OtherUnique", d.secondUniqueType === "improvement" ? "Unique Improvements" : "Unique Buildings", ["building"]);
    }
  }

  // UpdateTextBlock measures wrapped lines before sizing its two frames.
  function textBlock(id, heading, value, y, decorative = false) {
    const label = l.label(id + ".Text", value, wide + 13, y + 13, 415, 18, { wrap: true, leadingOffset: -5, decorative, scrollable: true });
    l.commands.pop();
    field(id, heading, wide, y, 436, label.height + 30);
    l.commands.push(label);
    return y + label.height + 66;
  }
  function title(id, value, y) {
    l.image(id + ".Bar", "CivilopediaTitle.dds", wide - 46, y, 500, 64);
    l.label(id, value, wide - 46, y + 24, 500, 20, { ...centered, fontStyle: "SoftShadow", colors: ["#ffffc8", "#ffffc880"] });
  }
  title("ArticleID", leader ? d.leaderName : d.civName, 126);
  let y = 226;
  if (leader) {
    title("SubtitleID", article?.subtitle || "Leader of " + d.civName, 172);
    y = textBlock("GameInfo", "Game Info", d.abilityName + "[NEWLINE][NEWLINE]" + d.abilityText, 248);
  }
  const heading = leader ? article?.leaderHeading : article?.heading;
  const text = leader ? d.leaderEntryText : d.entryText;
  y = textBlock("History", heading || "History", text, y);
  if (!leader && article?.sections && article.overview === d.entryText) {
    for (const [i, [title, value]] of article.sections.entries()) {
      y = textBlock("Section." + i, title, value, y, true);
    }
  }
  scrollbar(l, "ArticleScroll", x + 995, 126, viewport, Math.max(cursor, y) - 126);
}

// UI/InGame/TechTree/TechTree.lua supplies the positions for the Expansion2
// TechTree.xml nodes. The viewport scrolls horizontally in native pixels.
const stepX = 366;
const stepY = 68;
const technologyList = Object.entries(TECHS);
const eraBands = new Map();
for (const [, tech] of technologyList) {
  const era = eraBands.get(tech.era);
  if (era) era.end = Math.max(era.end, tech.x + 1);
  else eraBands.set(tech.era, { start: tech.x, end: tech.x + 1 });
}
const researchStyle = {
  locked: ["Grid9Red8", "Locked"], completed: ["Grid9Gold8", "Researched"], available: ["Grid9Green8", "Available"],
  unavailable: ["Grid9Black8", "Not Yet Available"], researching: ["Grid9DarkBlue8Button", "Currently Researching"],
};
const gold = { color: "#6f3300de", colors: ["#6f3300de", "#ffde16", "#e57616"], fontStyle: "SoftShadow" };

function researchFrame(l, id, state, x, y, width, height) {
  const completed = state === "completed";
  frame(l, id, researchStyle[state][0], x, y, width, height, 8, { opacity: completed ? 1 : .9 });
  frame(l, id + ".Frame", completed ? "Grid9FrameGold8" : "Grid9Frame8", x - 2, y - 2, width + 4, height + 4, 16);
  if (state === "researching") {
    frame(l, id + ".Glow", "Grid9Science8", x, y, width, height, 8, { opacity: .5 });
    l.image(id + ".Bubbles", "Bubbles256.dds", x, y, width, height, {
      maskTexture: "BubblesMask375x90.dds", opacity: .75,
    });
  }
}

function technology(l, d, s, art) {
  const focus = technologyList.find(([, t]) => t.name === (d.baseTechnologyName ?? d.technologyName))?.[1] ?? TECHS.TECH_RIFLING;
  const treeWidth = 32 + stepX * 18;
  const offset = Math.max(0, Math.min(treeWidth - l.width, Math.round(64 + stepX * focus.x + 135 - l.width / 2)));
  const middle = Math.round(l.height / 2);
  const column = t => t.x * stepX - offset;
  const row = t => middle + 33 + (t.y - 5) * stepY;
  // The XML frame is 740 px tall. On a 720p preview keep the era strip
  // and scroll buttons inside the viewport without shrinking any node.
  const top = Math.max(0, middle - 370);
  const bottom = Math.max(top + 1, Math.min(l.height - 19, middle + 353));
  const bandHeight = bottom - top - 1;
  l.rect("Shade", "#000000dc", 0, 0, l.width, l.height);
  l.rect("UpperMask", "#000", 0, 0, l.width, Math.max(0, top));
  l.rect("LowerMask", "#000", 0, bottom - 1, l.width, Math.max(0, l.height - bottom + 1));
  for (const [era, { start, end }] of eraBands) {
    const x = stepX * start + (start ? 32 : 0) - offset;
    const width = stepX * (end - start) + (start ? 0 : 32);
    if (x + width < 0 || x > l.width) continue;
    const past = end <= focus.x, current = focus.era === era;
    l.image(era + ".Divider", "Divider4.dds", x + width - 3, top, 4, bandHeight, { opacity: .13 });
    if (past || current) {
      frame(l, era + ".Bar", past ? "GridGlassGold16" : "GridGlass16", x, top, width, bandHeight, 16, { opacity: past ? .13 : .5 });
    }
    const style = past ? "WindowGrid27Gold" : current ? "WindowGrid27" : "WindowGrid27Black";
    frame(l, era + ".Top", style, x, top, width, 20, 3);
    if (current) frame(l, era + ".Highlight", "WindowHLGrid27", x, top, width, 20, 3, { opacity: .6 });
    l.label(era + ".Name", era, x, top + 3, width, 18, { ...centered, ...(past && gold), decorative: true });
  }

  // TechBranches is a directional sprite sheet. The joins turn at the
  // destination column, including when a prerequisite skips a column.
  for (const [key, tech] of technologyList) {
    const x = column(tech), y = row(tech);
    for (const prereq of tech.requires) {
      const prev = TECHS[prereq];
      const left = column(prev) + 334, py = row(prev);
      if (left > l.width || x + 64 < 0) continue;
      const id = prereq + "." + key;
      const horizontal = (part, start, center, width) =>
        l.image(id + part, "TechBranchH.dds", start, center - 9, width, 21);
      if (py === y) {
        horizontal(".Straight", left, y, x + 64 - left);
      } else {
        const down = y > py;
        horizontal(".Start", left, py, x - left);
        horizontal(".End", x + 26, y, 38);
        l.image(id + ".Pipe", "TechBranchV.dds", x, Math.min(y, py) + 13, 21, Math.abs(y - py) - 26);
        l.image(id + ".Out", "TechBranches.dds", x - 12, py - (down ? 9 : 24), 32, 42,
          trim(72, down ? 0 : 72, 32, 42));
        l.image(id + ".In", "TechBranches.dds", x, y - (down ? 24 : 9), 32, 42,
          trim(0, down ? 72 : 0, 32, 42));
      }
    }
  }

  for (const [key, tech] of technologyList) {
    const x = column(tech) + 64, y = row(tech) - 30;
    if (x + 274 <= 0 || x >= l.width + 2) continue;
    const active = tech === focus, id = active ? "Technology" : key;
    const state = active ? s.research : tech.x < focus.x ? "completed"
      : s.research === "locked" ? "locked" : tech.x === focus.x ? "available" : "unavailable";
    const completed = state === "completed";
    researchFrame(l, id, state, x, y, 270, 60);
    const title = active ? d.technologyName : tech.name;
    const maxWidth = completed ? 198 : 139;
    l.label(id + ".Name", title, x + 64, y + 4, maxWidth, completed ? 18 : 16,
      { truncateWidth: maxWidth, ...(completed && gold), decorative: !active });
    if (state === "locked") {
      frame(l, id + ".Queue", "Grid9Black8", x - 45, y + 15, 42, 30);
      frame(l, id + ".QueueFrame", "Grid9Frame8", x - 47, y + 13, 45, 34, 16);
      l.label(id + ".Lock", "[ICON_LOCKED]", x - 45, y + 25, 42, 14, { align: "center", decorative: true });
    } else if (!completed) {
      const turns = Math.max(1, Math.ceil(tech.cost * (state === "researching" ? .6 : 1) / (focus.cost / 8)));
      l.label(id + ".Turns", turns + " Turns", x + 199, y + 4, 63, 16, { align: "right", decorative: true });
    }
    l.image(id + ".IconFrame", completed ? "IconFrameGold64.dds" : "IconFrame64.dds", x, y - 2, 64, 64);
    frame(l, id + ".Unlocks", "Grid9BlackIndent8", x + 64, y + 19, 200, 38);
    const replace = Math.max(0, tech.unlocks.indexOf(ARTICLES[d.civName]?.replaces));
    for (let i = 0; i < Math.max(active ? 1 : 0, tech.unlocks.length); i++) {
      const left = x + 64 + 38 * i;
      if (active && i === replace) art(l, "Unlock.Portrait", "unit", 45, left, y + 17, d);
      else sheetIcon(l, id + ".Unlock." + i, tech.unlocks[i], left, y + 17, 45);
    }
    const details = active ? { imageField: "technologyArtUrl", accessibleLabel: title } : {};
    if (active && d.technologyArtUrl) {
      l.image("Technology.Icon", "", x, y - 2, 64, 64, { url: d.technologyArtUrl, ...details });
    } else sheetIcon(l, id + ".Icon", tech.slot, x, y - 2, 64, details);
  }

  // The legend is attached to the left end of the scrolling content. At
  // later eras it is off the left edge. The scrollbar itself stays fixed.
  if (offset < 294) {
    frame(l, "Legend", "WindowGrid27Black", 64 - offset, bottom - 248, 230, 200, 3);
    ["unavailable", "available", "researching", "completed"].forEach((state, index) => {
      const x = 79 - offset, y = bottom - 230 + index * 44;
      researchFrame(l, "Key." + state, state, x, y, 200, 32);
      l.label("Key." + state + ".Label", researchStyle[state][1], x, y + 10, 200, 20,
        { ...centered, ...(state === "completed" && gold), decorative: true });
    });
  }
  l.grid("CloseButton", "baseButton", 7, bottom - 13, 100, 32);
  l.label("CloseButton.label", "Close", 7, bottom - 3, 100, 14, centered);
  const track = Math.max(18, l.width - 150);
  l.image("Tree.Left", "ScrollBarLeft.dds", 114, bottom, 18, 18, trim(0, 0, 18, 18));
  l.image("Tree.Right", "ScrollBarRight.dds", l.width - 20, bottom, 18, 18, trim(0, 0, 18, 18));
  l.image("Tree.Track", "ScrollBarBackH.dds", 131, bottom, track, 18, trim(0, 0, 17, 18));
  const length = Math.max(18, Math.round(track * Math.min(1, l.width / treeWidth)));
  const start = 131 + Math.round((track - length) * offset / Math.max(1, treeWidth - l.width));
  l.image("Tree.Start", "ScrollBarH.dds", start, bottom, 3, 18, trim(0, 0, 3, 18));
  l.image("Tree.Shuttle", "ScrollBarH.dds", start + 3, bottom, length - 6, 18, trim(3, 0, 1, 18));
  l.image("Tree.End", "ScrollBarH.dds", start + length - 3, bottom, 3, 18, trim(15, 0, 3, 18));
}

// Expansion2/UI/InGame/Popups/ProductionPopup.{xml,lua}. Production is a
// left-side drawer, with a fixed city summary, separate scrolling queue,
// and a lower panel anchored to the bottom edge of the game viewport.
const turnLabel = n => Math.round(n) + (Math.round(n) === 1 ? " Turn" : " Turns");
function production(l, d, s, art) {
  const second = s.production === "second-unique";
  const kind = second ? "building" : "unit";
  const cost = Math.round(second ? d.secondUniqueCost : d.productionCost);
  const turns = Math.round(d.productionTurns);
  const chosen = s.production !== "choose" && cost > 0;
  // A preview has no live city yields. Derive the rate from the selected
  // cost, turns, and production stored rather than assuming a second cost.
  const rate = chosen ? Math.max(1, Math.ceil(cost * (1 - d.productionProgress) / Math.max(1, turns))) : 5;
  const h = l.height;
  // In game the top HUD is drawn over the left edge.
  const hudHeight = 27;
  const drawer = { clip: { x: 0, y: hudHeight, width: l.width, height: h - hudHeight } };
  l.image("LeftEdge", "1920_LeftSide.dds", 0, 0, 100, h, drawer);
  l.grid("BackdropPanel", "detailSix", 16, 150, 377, Math.max(0, h - 300));

  const top = 196, height = Math.max(0, h - 396), x = 35;
  const unit = [d.unitName, d.productionCost, "unit"];
  const bonus = [d.buildingName, d.secondUniqueCost, "building"];
  const units = [
    ["Settler", 80, "38d2b8f2efb4b869d2d6"],
    ["Worker", 70, "b2582e246e8ef89db2ac"],
    ["Scout", 25, "890f08042807ad39500f"],
  ];
  if (s.production === "choose") units.push(["Warrior", 40, "297376e676cc3f1173a8"]);
  else units.push(unit);
  const buildings = [];
  if (d.secondUniqueCost > 0) (d.secondUniqueType === "unit" ? units : buildings).push(bonus);
  if (!buildings.length) buildings.push(["Granary", 60, 40]);
  if (s.production !== "choose") {
    buildings.push(["Library", 75, 64], ["Water Mill", 75, 128], ["Barracks", 75, 9],
      ["Walls", 75, 125], ["Market", 100, 69], ["Workshop", 120, 130], ["University", 160, 124]);
  }
  const groups = [["UNITS", units], ["BUILDINGS", buildings]];
  if (s.production !== "choose") groups.push(["WONDERS", [["Alhambra", 400, 1], ["Taj Mahal", 625, 117]]]);
  const content = groups.reduce((sum, [, rows]) => sum + 27 + 42 * rows.length, 0);
  const clip = { x, y: top, width: 343, height };
  let y = top;
  for (const [category, items] of groups) {
    if (y >= top + height) break;
    l.image(category, "CivilopediaButtons272x27.dds", x + 1, y, 342, 27, { ...trim(0, 0, 272, 27), clip });
    l.label(category + ".Label", "[ICON_MINUS] " + category, x + 1, y + 7, 320, 20, { clip, decorative: true });
    y += 27;
    for (const [index, [name, itemCost, icon]] of items.entries()) {
      if (y >= top + height) break;
      const id = category + "." + index;
      const selected = chosen && icon === kind;
      const start = l.commands.length;
      if (icon === "unit" || icon === "building") art(l, id + ".Icon", icon, 45, x - 4, y, d);
      else sheetIcon(l, id + ".Icon", icon, x - 4, y, 45);
      const count = selected ? turns : Math.ceil(itemCost / rate);
      l.label(id + ".Name", name, x + 38, y + 7, 267, 20, {
        truncateWidth: 267, decorative: icon !== "unit" && icon !== "building",
      });
      l.label(id + ".Turns", turnLabel(count), x + 38, y + 25, 210, 14, { decorative: true });
      if (icon === "building" || icon === "unit") {
        const adviser = icon === "building" ? "Economic" : "Military";
        l.image(id + ".Advisor", "AdvisorSymbol" + adviser + ".dds", x + 308, y + 5, 32, 32, trim(0, 0, 32, 32));
        l.image(id + ".Shine", "AdvisorShine.dds", x + 308, y + 5, 32, 32,
          { ...trim(0, 0, 32, 32), maskTexture: "AdvisorMask" + adviser + ".dds" });
      }
      if (name === "Settler" && d.population <= 1) l.rect(id + ".Disabled", "#00000099", x, y, 340, 40);
      l.image(id + ".Line", "bar340x2.dds", x, y + 41, 340, 1, trim(0, 0, 340, 1));
      for (const command of l.commands.slice(start)) command.clip = clip;
      y += 42;
    }
  }
  scrollbar(l, "ProductionScroll", x - 33, top, height, content);

  l.grid("CityPanel", "detailSix", -42, -10, 510, 230, drawer);
  frame(l, "CityHeader", "GridSquare8", 0, 34, 452, 36, 8, { opacity: .59 });
  const titleWidth = Math.min(398, l.measure(d.cityName, "TwCenMT22"));
  art(l, "City.Icon", "civilization", 32, Math.round(194 - titleWidth / 2), 33, d);
  l.label("CityPanel.CityName", d.cityName, 26, 42, 400, 22, { align: "center", truncateWidth: 398 });
  l.image("CityHeader.Trim", "HorizontalTrim.dds", 0, 65, 452, 5, trim(0, 0, 32, 5));
  l.image("Citizen.Frame", "NotificationFrameBase.dds", 2, 68, 80, 80);
  l.image("Citizen.Background", "CitizenMeter54.dds", 15, 80, 54, 54, { opacity: .125 });
  const growth = Math.round(54 * d.growthProgress);
  l.image("CityPanel.GrowthBar", "CitizenMeter54.dds", 15, 80, 54, 54,
    { clip: { x: 15, y: 134 - growth, width: 54, height: growth } });
  l.label("Population", d.population + (d.population === 1 ? " Citizen" : " Citizens"), 82, 90, 360, 24);
  l.label("CityGrowthLabel", turnLabel(d.growthTurns) + " until a New Citizen is Born", 82, 116, 360, 20,
    { color: "#a6e64b", leadingOffset: -4, wrap: true });
  const yields = [["FOOD", 2, "#a6e64b"], ["PRODUCTION", rate, "#c68832"], ["RESEARCH", 4, "#21bef7"],
    ["GOLD", 3, "#e7d500"], ["CULTURE", 1, "#e700e7"], ["PEACE", 0, "#ffffff"]];
  yields.forEach(([resource, value, color], i) => {
    if (i) l.image("YieldDivider." + i, "VerticalTrim.dds", 75 * i - 5, 150, 5, 26, trim(0, 0, 5, 26));
    l.label("Yield." + resource, "[ICON_" + resource + "]" + value, 75 * i, 153, 70, 22, { align: "center", color });
  });
  l.image("YieldTrim", "HorizontalTrim.dds", 0, 145, 452, 5, trim(0, 0, 32, 5));

  l.grid("ProductionPanel", "detailSix", -42, h - 222, 510, 260);
  if (chosen) {
    const py = h - 174;
    l.image("Production.Back", "TechTreeMeterBack.dds", 8, py, 128, 128);
    l.image("Production.Shadow", "ProductionPanelMeter128.dds", 8, py, 128, 128,
      { meter: Math.min(1, d.productionProgress + rate / cost), opacity: .5 });
    l.image("Production.Meter", "ProductionPanelMeter128.dds", 8, py, 128, 128,
      { meter: d.productionProgress, accessibleLabel: Math.round(cost * d.productionProgress) + " / " + cost + " production" });
    l.image("Production.Frame", "TechTreeMeterFrame.dds", 8, py, 128, 128);
    art(l, "Production.Portrait", kind, 128, 8, py, d);
    const text = l.label("Production.Name", d[kind + "Name"], 138, h - 136, 300, 22, { wrap: true });
    const ty = text.y + text.height + 8;
    l.label("Production.Turns", "(" + (turns > 99 ? "99+ Turns" : turnLabel(turns)) + ")", 138, ty, 230, 16);
    l.label("Production.Output", rate + " [ICON_PRODUCTION] Production / Turn", 138, ty + 27, 300, 20, { color: "#c68832" });
  }
  l.grid("CloseButton", "baseButton", 198, h - 42, 250, 36);
  l.label("CloseButton.label", "Back", 198, h - 31, 250, 20, centered);
  l.grid("PurchaseButton", "baseButton", 28, h - 36, 160, 26);
  l.label("PurchaseIcon", "[ICON_GOLD]/[ICON_PEACE]", 33, h - 30, 62, 18);
  l.label("PurchaseLabel", "PURCHASE", 99, h - 30, 88, 18);
}

export const REFERENCE_PANELS = {
  civilopedia,
  "technology-tree": technology,
  "production-menu": production,
};
