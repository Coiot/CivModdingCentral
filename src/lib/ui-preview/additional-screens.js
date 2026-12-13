import { REFERENCE_PANELS } from "./reference-panels.js";
import { REFERENCE_POPUPS } from "./reference-popups.js";
import { leaderSelection } from "./advanced-setup.js";

const gallery = id => "/gallery-assets/images/" + id + ".png";

// WorldView/NotificationPanel: bottom-up stacks immediately above the
// minimap. NewFinger is a transient summary. Hover displays the tooltip.
function notifications(l, d, s) {
  const x = l.width - 80, y = l.height - 246 - 2 * 100 - (80 - 6);
  for (const [i, name] of ["Production", "Science"].entries()) {
    const top = l.height - 246 - 100 * (i + 1);
    l.image(name + "Button", "NotificationIconsFrame.dds", l.width - 100, top, 100, 100);
    l.image(name + "Image", "NotificationIcons" + name + ".dds", l.width - 114, top - 14, 128, 128);
    l.image(name + "Glow", "Notification" + name + "Glow2.dds", l.width - 114, top - 14, 128, 128, { opacity: .3 });
  }
  if (s.display === "pending") return;
  if (s.display === "expanded") {
    l.grid("FingerFrame", "turns", x - 300, y + 15, 350, 50);
    l.grid("FingerHighlight", "hover", x - 298, y + 15, 346, 50, { opacity: .4 });
    l.label("FingerTitle", d.notificationName, x - 270, y + 14, 250, 20, {
      align: "center", verticalAlign: "center", height: 50, leadingOffset: -8, wrap: true,
    });
  }
  l.image("CityGrowthButton", "NotificationFrameBase.dds", x, y, 80, 80);
  if (s.display === "hover") l.image("CityGrowthHover", "NotificationFrameGlow2.dds", x, y, 80, 80);
  l.image("CityGrowthImage", "", x, y, 80, 80, {
    url: d.notificationArtUrl || gallery("f06628f603278a7c5a0f"),
    imageField: "notificationArtUrl", accessibleLabel: d.notificationName, fit: "contain",
  });
  if (!d.notificationArtUrl) l.image("CityGrowthGlow", "NotificationCityGrowthGlow.dds", x, y, 80, 80, { opacity: .22 });
  if (s.display === "hover") {
    const text = d.notificationText;
    const width = Math.min(390, Math.max(60, l.measure(text, "TwCenMT16")));
    const label = l.label("NotificationHelp", text, x + 16 - width, y + 45, width, 16, { wrap: true });
    l.commands.pop();
    l.grid("NotificationTooltip", "black", label.x - 6, label.y - 5, width + 12, label.height + 10);
    l.commands.push(label);
  }
}

// The Rebuilt fixture's fixed camera projects a 256-unit tile onto 200px.
// Positions are tile centres in the 1920×1080 reference, before camera scaling.
const resources = [
  ["Deer", "bf283afc1dde64031777", [[525,120],[1045,420],[265,570],[1478,570]]],
  ["Stone", "c94a1e66788d5fe2dd7d", [[872,120],[1565,420],[1565,720]]],
  ["Silver", "eb49da5ea07d769ce79c", [[1392,120],[92,570],[1132,570],[872,720]]],
  ["Fish", "b739618db7b0a6a793e4", [[1912,120],[1825,870]]],
  ["Gold", "a1623cc0f16ae79c0f91", [[872,420]]],
  ["Bison", "5f59c650639a80856b51", [[5,720]]],
];

// Rebuilt draws its edge controls in UI pixels, independently of the map
// camera. Only the empty central section of the top bar can expand.
export function drawHud(l, strategic) {
  const piece = (id, sx, sy, sw, sh, x, y, width = sw) => l.image("HUD." + id, "", x, y, width, sh, {
    url: "/ui-preview/backdrops/hud.png", sourceRect: { x: sx, y: sy, width: sw, height: sh },
  });
  const left = Math.min(576, Math.max(0, l.width - 448));
  if (left) piece("Resources", 0, 0, left, 144, 0, 0);
  if (l.width > 1024) piece("Bar", 576, 0, 896, 144, 576, 0, l.width - 1024);
  piece("Menu", 1472, 0, 448, 144, l.width - 448, 0);
  piece("Minimap", strategic ? 416 : 0, 144, 416, 272, l.width - 416, l.height - 272);
}

export const worldScale = (width, height) => Math.max(1, width / 1920, height / 1080);

function strategic(l, d, s) {
  const factor = worldScale(l.width, l.height);
  const small = s.icons === "all";
  function sprite(id, texture, cx, cy, size, extra) {
    const w = size * factor;
    return l.image(id, texture, l.width / 2 + (cx - 960) * factor - w / 2, l.height / 2 + (cy - 540) * factor - w / 2, w, w, extra);
  }
  // render_world.cpp: resources share a hex with improvements when showing
  // all icons. Units occupy the upper slot of a stack on the same tile.
  if (small || s.icons === "resources") {
    for (const [label, hash, tiles] of resources) {
      tiles.forEach(([x, y], i) => sprite("Resource." + label + i, "", x + (small ? 50 : 0), y, small ? 100 : 200, { url: gallery(hash) }));
    }
  }
  if (small || s.icons === "improvements") {
    sprite("Strategic.Improvement", "", 1132 - (small ? 50 : 0), 570, small ? 100 : 200, {
      url: d.strategicImprovementUrl || gallery("8ccef877eaade33e9a1e"), imageField: "strategicImprovementUrl",
      nativeSize: [256, 256], accessibleLabel: d.improvementName, fit: "contain",
    });
  }
  if (small || s.icons === "units") {
    const size = small ? 80 : 180, y = small ? 510 : 570;
    sprite("Strategic.UnitBase", "SV_UnitMilitary.dds", 1132, y, size, {
      playerColors: [d.iconColor, d.primaryColor], opacity: s.activity === "out-of-moves" ? .7 : 1,
    });
    sprite("Strategic.Unit", "", 1132, y, size / 2, {
      url: d.strategicUnitUrl || gallery("599198c62ae3da69576b"), imageField: "strategicUnitUrl",
      playerColors: [d.iconColor, "#000000"], accessibleLabel: d.unitName, fit: "contain",
      nativeSize: [128, 128], opacity: s.activity === "out-of-moves" ? .7 : 1,
    });
  }
}

const opponents = [
  ["Rome", "Augustus Caesar", "aee18308a968cfcf2fec", 624],
  ["France", "Napoleon", "30cd29084e9b6de5e2a2", 478],
  ["Greece", "Alexander", "10d5893115d4c1f9e916", 423],
  ["Morocco", "Ahmad al-Mansur", "05e4968739ae4b9c3802", 394],
  ["America", "Washington", "f388b456f58e1ff19306", 318],
  ["Egypt", "Ramesses II", "bf4832d16718d55cf925", 288],
];

// WorldView/MPList.xml and .lua. The single-player row hides multiplayer
// status boxes. PlayerDataStack measures 10 + 32 + 100 + 40 + 10 pixels.
function scoreboard(l, d, s, art) {
  const x = l.width - 192;
  const current = { name: s.player === "local" ? "You" : d.leaderName, score: d.score, current: true, hidden: s.player === "unmet" };
  const rows = opponents.filter(([civ]) => civ !== d.civName).slice(0, 5).map(([, name, hash, score]) =>
    ({ name, hash, score, hidden: s.opponents === "unmet" }));
  rows.push(current);
  rows.sort((a, b) => b.score - a.score);
  rows.forEach((row, i) => {
    const y = 120 + i * 28;
    const id = "Rank." + i;
    l.rect(id + ".Root", "#00000080", x, y, 192, 28);
    if (row.hidden) l.atlas(id + ".Icon", "CivSymbolsColor256.dds", 23, 8, 32, x + 10, y);
    else if (row.current) art(l, id + ".Icon", "civilization", 32, x + 10, y, d);
    else l.image(id + ".Icon", "", x + 10, y, 32, 32, { url: gallery(row.hash) });
    l.label(id + ".Name", row.hidden ? "Unmet Player" : row.name, x + 42, y, 100, 14, {
      height: 32, verticalAlign: "center", truncateWidth: 100, decorative: !row.current,
      color: row.current && s.player === "at-war" ? "#ff6464" : "#ffffff",
    });
    l.label(id + ".Score", row.score, x + 130, y, 42, 14, { height: 32, verticalAlign: "center", align: "right", fontStyle: "Stroke" });
    l.rect(id + ".Separator", "#ffffc880", x + 5, y + 26, 182, 1);
  });
}

export const ADDITIONAL_SCREENS = {
  ...REFERENCE_PANELS, ...REFERENCE_POPUPS, "leader-selection": leaderSelection,
  notifications, "strategic-map": strategic, scoreboard,
};
