import { civIconMode, compositeIcon, emblem } from "./civ-icons.js";
import { screenState, DEFAULT_DATA, RELIGION_PORTRAITS, SCREEN_DEFINITIONS, religionLabel } from "./metadata.js";
import { BEIGE, clamp, createLayout, plainText } from "./layout.js";
import { ADDITIONAL_SCREENS, drawHud, worldScale } from "./additional-screens.js";

const art = (l, id, kind, size, x, y, data) => {
  if (kind === "emblem") return emblem(l, id, x, y, size, data);
  if (kind === "civilization" && data.civIconMode === "composite") return compositeIcon(l, id, x, y, size, data);
  const entries = {
    leader: [`LeaderPortraits${size}_Expansion.dds`, 3, 3, "leaderPortraitUrl", data.leaderName],
    civilization: [`CivSymbolsColor${size}_Expansion.dds`, 4, 5, "iconUrl", data.civName],
    unit: [`UnitPortraits${size}_Expansion.dds`, 9, 7, "unitArtUrl", data.unitName],
    building: [`BuildingPortraits${size}_Expansion.dds`, 10, 5, "buildingArtUrl", data.buildingName],
    worker: [size === 256 ? "UnitPortraitsAncientMedieval.dds" : "UnitPortraitsAncientMedieval1024.dds", 1, 8, "unitArtUrl", data.civilianName],
  };
  const [texture, index, columns, imageField, accessibleLabel] = entries[kind];
  const url = data[imageField];
  const key = { leader: "leaderPortrait", civilization: "civIcon", unit: "unitPortrait", building: "buildingPortrait", worker: "workerPortrait" }[kind];
  const resolved = l.assets.manifest?.defaults?.ethiopia?.[key]?.sizes?.[size];
  if (resolved && !url) {
    const [sx, sy, sw, sh] = resolved.sourceRect;
    return l.image(id, resolved.texture, x, y, size, size, { sourceRect: { x: sx, y: sy, width: sw, height: sh }, accessibleLabel, imageField });
  }
  return l.atlas(id, texture, index, columns, size, x, y, url, { accessibleLabel, imageField });
};

function menuFrame(l, title) {
  const x = (l.width - 960) / 2, y = (l.height - 658) / 2 + 36;
  l.grid("MenuFrame", "detail", x, y, 960, 658);
  l.image("MenuTopTreatment", "topframe.dds", x + 224, y - 95, 512, 128);
  l.image("MenuBottomTreatment", "bottomframe_Thinner.dds", x + 224, y + 549, 512, 128);
  l.image("MenuLeftSideTreatment", "Dec32x64Left.dds", x - 15, y + 297, 32, 64);
  l.image("MenuRightSideTreatment", "Dec32x64Right.dds", x + 944, y + 297, 32, 64);
  l.label("ScreenTitle", title.toUpperCase(), x + 40, y + 20, 880, 20, { align: "center", fontStyle: "SoftShadow" });
  l.button("BackButton", "Back", x + 39, y + 572, 150);
  return { x, y };
}

function civilizationRow(l, d, s, x, y, width = 902, prefix = "Civilization", clip) {
  const start = l.commands.length;
  if (s.interaction === "hover") l.grid(`${prefix}.Hover`, "hover", x, y - 2, width, 104);
  l.image(`${prefix}.PortraitFrame`, "LeaderPortraits1024Frame.dds", x - 12, y - 14, 128, 128);
  art(l, `${prefix}.Portrait`, "leader", 128, x - 12, y - 14, d);
  l.label(`${prefix}.Title`, `${d.leaderName} - ${d.civName} (${d.abilityName})`, x + 116, y + 8, 565, 22, { truncateWidth: 565 });
  l.label(`${prefix}.BonusDescription`, d.abilityText, x + 116, y + 38, 565, 18, { wrap: true, leadingOffset: -5, height: 62, fontStyle: "Base" });
  for (const [i, kind] of ["unit", "building", "civilization"].entries()) {
    const bx = x + width - 180 + i * 56;
    l.image(`${prefix}.BonusFrame${i}`, "IconFrame64.dds", bx, y + 30, 64, 64);
    art(l, `${prefix}.Bonus${i}`, kind, 64, bx, y + 30, d);
  }
  l.image(`${prefix}.Divider`, "bar900x2.dds", x + 1, y + 99, width - 2, 1);
  if (clip) for (const command of l.commands.slice(start)) command.clip = clip;
}

function selection(l, d, s) {
  const { x, y } = menuFrame(l, "Select Civilization");
  const clip = { x: x + 20, y: y + 45, width: 902, height: 512 };
  civilizationRow(l, d, s, clip.x, clip.y, 902, "Civilization", clip);
  l.rect("FooterSeparator", "#ffffc8c8", x + 20, y + 557, 920, 1);
  l.image("ScrollUp", "ScrollBarUp.dds", x + 922, y + 45, 18, 18);
  l.image("ScrollDown", "ScrollBarDown.dds", x + 922, y + 538, 18, 18);
}

function setup(l, d, s) {
  const { x, y } = menuFrame(l, "Set Up Game");
  // MainSelection is 1024x700, centered; its first row is Offset=52,102.
  const rowX = (l.width - 1024) / 2 + 52, rowY = (l.height - 700) / 2 + 102;
  civilizationRow(l, d, s, rowX, rowY, 922);
  l.label("EditButton", "Edit", rowX + 865, rowY + 5, 48, 16, { align: "right" });
  const rows = [
    ["MapType", "Continents", "Several large landmasses.", "MapTypeIcons.dds", 0],
    ["MapSize", "Standard", "8 players. 16 city-states.", "MapSizeIcons.dds", 3],
    ["Difficulty", "Prince", "Normal difficulty.", "DifficultyLevelIcons.dds", 3],
    ["GameSpeed", "Standard", "Standard game speed.", "GameSpeedIcons.dds", 1],
  ];
  for (const [i, [id, name, help, texture, index]] of rows.entries()) {
    const ry = rowY + 100 + i * 100;
    l.image(`${id}.Frame`, "LeaderPortraits1024Frame.dds", rowX - 12, ry - 14, 128, 128);
    l.atlas(`${id}.Icon`, texture, index, 4, 128, rowX - 12, ry - 14);
    l.label(`${id}.Name`, name, rowX + 116, ry + 14, 410, 22);
    l.label(`${id}.Help`, help, rowX + 116, ry + 42, 410, 18, { wrap: true, leadingOffset: -6 });
    l.image(`${id}.Divider`, "bar340x2.dds", rowX + 100, ry + 99, 340, 1);
  }
  const mapX = (l.width - 1024) / 2 + 595, mapY = (l.height - 700) / 2 + 203;
  l.image("LargeMapImage", l.assets.manifest?.defaults?.ethiopia?.mapImage?.texture || "MapEthiopia512.dds", mapX, mapY, 360, 410, { ...(d.mapArtUrl ? { url: d.mapArtUrl, imageField: "mapArtUrl" } : {}), accessibleLabel: `Map of ${d.civName}` });
  l.grid("LargeMapFrame", "frame", mapX + 3, mapY + 1, 354, 408);
  l.button("RandomizeButton", "Randomize", x + 326, y + 572, 150);
  l.button("AdvancedButton", "Advanced Setup", x + 484, y + 572, 150);
  l.button("StartButton", "Start Game", x + 662, y + 559, 260, 45, "baseButton");
}

function city(l, d, s, cx = l.width / 2, cy = l.height / 2) {
  const own = s.ownership !== "foreign", capital = s.capital === "yes";
  const name = `${capital ? "[ICON_CAPITAL]" : ""}${String(d.cityName).toUpperCase()}`;
  const portrait = RELIGION_PORTRAITS[s.religion];
  const religion = portrait === undefined ? 0 : 34;
  const nameWidth = l.measure(name, "TwCenMT18"), width = nameWidth + religion + (own ? 60 : 10);
  const left = cx - width / 2;
  if (own) {
    l.image("CityBannerButtonBase", "CityBannerButtonBase.dds", left, cy - 32, width, 64);
    l.image("CityBannerButtonBaseLeft", "CityBannerButtonBaseLeft.dds", left - 48, cy - 32, 48, 64);
    l.image("CityBannerButtonBaseRight", "CityBannerButtonBaseRight.dds", left + width, cy - 32, 48, 64);
  }
  if (own && s.interaction === "hover") {
    l.image("CityBannerButtonGlow", "CityBannerButtonGlow.dds", left, cy - 32, width, 64);
    l.image("GlowLeft", "CityBannerButtonGlowLeft.dds", left - 48, cy - 32, 48, 64);
    l.image("GlowRight", "CityBannerButtonGlowRight.dds", left + width, cy - 32, 48, 64);
  }
  l.image("CityBannerBackground", "CityBannerBackground.dds", left, cy - 16, width, 32, { tint: d.primaryColor });
  for (const [side, bx] of [["Left", left - 32], ["Right", left + width]]) {
    l.image(`${side}Background`, `CityBanner${side}Background.dds`, bx, cy - 16, 32, 32, { tint: d.primaryColor });
    l.image(`${side}BackgroundHL`, `CityBanner${side}BackgroundHL.dds`, bx, cy - 16, 32, 32);
    if (!own) l.image(`${side}Frame`, `CityBannerFrame${side}.dds`, bx, cy - 16, 32, 32);
  }
  l.image("CityBannerBackgroundHL", "CityBannerBackgroundHL.dds", left, cy - 16, width, 32);
  if (!own) l.image("CityBannerBaseFrame", "CityBannerFrame.dds", left, cy - 16, width, 32);
  const nameX = cx - (nameWidth + religion) / 2, stackY = cy - 16 + (own ? 0 : 1);
  const centered = { height: 32, verticalAlign: "center" };
  l.label("CityName", name, nameX, stackY - 1, nameWidth, 18, { ...centered, color: d.iconColor });
  l.label("CityPopulation", d.population, left - 32, cy - 16 - (own ? 1 : 2), 32, 20, { ...centered, align: "center", fontStyle: "Stroke", accessibleLabel: `Population ${d.population}` });
  if (religion) {
    const x = nameX + nameWidth + 2, sheet = "ReligiousSymbolsWhite32_Expansion.dds";
    l.atlas("ReligiousIconShadow", sheet, portrait, 5, 32, x + 1, stackY + 1, "", { tint: "#000000" });
    l.atlas("ReligiousIcon", sheet, portrait, 5, 32, x, stackY, "", { accessibleLabel: religionLabel(s.religion) });
  }
  if (own) {
    l.image("CityBannerProductionButton", "CityBannerProductionBackground.dds", left + width, cy - 32, 48, 64);
    if (!s.emptyQueue) art(l, "CityBannerProductionImage", "building", 45, left + width - 6.5, cy - 22.5, d);
    for (const [id, bx, progress, color, turns] of [["Growth", left, d.growthProgress, "#00ff00", d.growthTurns], ["Production", left + width - 6, d.productionProgress, "#db6e26", d.productionTurns]]) {
      if (s.emptyQueue && id === "Production") continue;
      l.rect(`${id}Box`, "#000000", bx, cy - 15, 6, 30);
      l.rect(`${id}Bar`, color, bx + 1, cy + 15 - progress * 30, 4, progress * 30);
      l.label(`${id}Turns`, turns, id === "Growth" ? bx + 7 : bx - 24, cy - 2, 23, 14, { color, align: id === "Growth" ? "left" : "right", fontStyle: "Stroke" });
    }
  } else art(l, "ForeignCivIcon", "emblem", 32, left + width, cy - 16, d);
  if (own && s.garrison === "yes") {
    l.image("GarrisonFrame", "GarrisonFrame.dds", cx - 74, cy - 72, 64, 64);
    worldFlag(l, d, false, { x: cx - 74, y: cy - 70 });
  }
  l.image("CityBannerStrengthFrame", own ? "CityBannerStrengthFrame.dds" : "CityBannerStrengthFrameOther.dds", cx - 64, cy - (own ? 56 : 53), 128, 48);
  l.label("CityStrength", d.cityStrength, cx - 26, cy - (own ? 36 : 32), 64, 16, { align: "center", fontStyle: "Stroke", accessibleLabel: `City strength ${d.cityStrength}` });
  if (d.hp < 100) {
    l.rect("CityBannerHealthBarBase", BEIGE, cx - 51, cy - 16, 102, 7);
    l.rect("CityBannerHealthBarBlack", "#000000", cx - 50, cy - 15, 100, 5);
    l.rect("CityBannerHealthBar", d.hp > 66 ? "#00ff00" : d.hp > 33 ? "#ffff00" : "#ff0000", cx - 49, cy - 14, d.hp * .98, 3, { accessibleLabel: `${d.hp}% health` });
  }
  if (own && s.rangedStrike === "yes") {
    l.image("CityRangeStrikeButton", "CityBombard.dds", cx - 32, cy, 64, 64, { sourceRect: { x: 0, y: 0, width: 64, height: 64 }, accessibleLabel: "Ranged attack available" });
    l.image("CityRangeStrikeAnim", "CityBannerStrengthAlpha.dds", cx - 32, cy, 64, 64, { opacity: .5 });
  }
}

// Only the city name and palette (and Production's growth controls) are
// live in these context views. The remaining stats come from the capture.
function previewCapital(l, d, y, production) {
  const start = l.commands.length;
  const stats = production ? { population: d.population, growthProgress: d.growthProgress, growthTurns: d.growthTurns }
    : { population: 1, growthProgress: 0, growthTurns: 8 };
  city(l, { ...d, ...stats, cityStrength: 10, hp: 100 }, { capital: "yes", emptyQueue: true }, l.width / 2, y);
  for (let i = start; i < l.commands.length; i++) l.commands[i].id = "Capital." + l.commands[i].id;
}

function worldFlag(l, d, civilian, garrison) {
  // The screen-space anchor is a sample over the captured unit, not a projection.
  const x = garrison?.x ?? l.width / 2 - 32, y = garrison?.y ?? l.height / 2 - 124;
  const texture = civilian ? "UnitFlagCiv.dds" : "UnitFlagBase.dds";
  const part = (id, sx, sy, tint) => l.image(`WorldFlag.${id}`, texture, x, y, 64, 64, { sourceRect: { x: sx, y: sy, width: 64, height: 64 }, ...(tint ? { tint } : {}) });
  part("Shadow", 192, 64);
  if (!garrison && d.hp < 100) {
    part("HealthBackground", 64, 0);
    l.rect("WorldFlag.HealthBase", "#000000", x + 52, y + 16, 2, 32);
    l.rect("WorldFlag.Health", d.hp > 66 ? "#00ff00" : d.hp > 33 ? "#ffff00" : "#ff0000", x + 52, y + 48 - d.hp * .32, 2, d.hp * .32);
  }
  if (!garrison) part("Selected", d.hp < 100 ? 64 : 0, 128, "#ffffc8b4");
  part("Outline", 0, 0, d.iconColor);
  part("Base", 192, 0, d.primaryColor);
  part("Light", 128, 0);
  const iconY = y + 16 - (civilian ? 3 : 0);
  const stock = l.assets.manifest?.defaults?.ethiopia;
  const resolved = stock?.[civilian ? "workerFlagIcon" : "unitFlagIcon"]?.sizes?.[32];
  const iconTexture = resolved?.texture || (civilian ? "UnitFlagAtlasWhite.dds" : "UnitFlagAtlasWhite32_Expansion.dds");
  const crop = resolved?.sourceRect || (civilian ? [32,0,32,32] : [64,32,32,32]);
  const source = d.unitFlagUrl ? { url: d.unitFlagUrl, imageField: "unitFlagUrl", alphaMask: true } : { sourceRect: { x: crop[0], y: crop[1], width: crop[2], height: crop[3] } };
  l.image("WorldFlag.IconShadow", iconTexture, x + 15, iconY, 32, 32, { ...source, tint: "#00000080" });
  l.image("WorldFlag.Icon", iconTexture, x + 16, iconY - 1, 32, 32, { ...source, tint: d.iconColor, accessibleLabel: garrison ? `Garrison: ${d.unitName}` : `${civilian ? d.civilianName : d.unitName}, selected ${civilian ? "civilian" : "military"} flag` });
}

// Installed BNW CIV5Missions.xml / CIV5Builds.xml IconIndex values.
// UNIT_ACTION_ATLAS is an 8x8 grid in CIV5IconTextureAtlases.xml.
const SAMPLE_ACTIONS = {
  move: { index: 9, label: "Move To", type: "MISSION_MOVE_TO" },
  sleep: { index: 4, label: "Sleep", type: "MISSION_SLEEP" },
  fortify: { index: 1, label: "Fortify", type: "MISSION_FORTIFY" },
};

function sampleAction(l, key, x, y, small, disabled) {
  const action = SAMPLE_ACTIONS[key], buttonSize = small ? 36 : 50, iconSize = small ? 45 : 64;
  const extra = { opacity: disabled ? .4 : 1 };
  l.grid(`Action.${key}.Button`, small ? "button" : "baseButton", x, y, buttonSize, buttonSize, extra);
  const smallAtlas = small && Object.keys(l.assets.manifest?.textures || {}).some(name => name.toLowerCase() === "unitactions360.dds");
  const sourceSize = smallAtlas ? 45 : 64;
  l.image(`Action.${key}.Icon`, smallAtlas ? "UnitActions360.dds" : "UnitActions.dds", x + (buttonSize - iconSize) / 2, y + (buttonSize - iconSize) / 2, iconSize, iconSize, {
    ...extra, sourceRect: { x: action.index % 8 * sourceSize, y: Math.floor(action.index / 8) * sourceSize, width: sourceSize, height: sourceSize },
    accessibleLabel: `${action.label} (sample${disabled ? ", disabled" : ""})`, actionType: action.type, disabled,
  });
}

function unit(l, d, s, civilian) {
  worldFlag(l, d, civilian);
  const small = s.panelSize === "small", h = l.height, right = small ? 346 : 492;
  l.image("BottomLeft", "BottomLeft128x224.dds", small ? 350 : 500, h - 224, 128, 224);
  const buttonSize = small ? 36 : 50, padding = small ? 2 : 4, primaryHeight = buttonSize * 2 + padding;
  const primaryTop = h - (small ? 206 : 260) - primaryHeight;
  const disabled = s.activity === "out-of-moves";
  l.grid("PrimaryStretchy", small ? "detailSix" : "detail", small ? -70 : -154, h + (small ? 90 : 39) - primaryHeight - 348, small ? 140 : 240, primaryHeight + 348);
  sampleAction(l, "move", 9, primaryTop, small, disabled);
  sampleAction(l, "sleep", 9, primaryTop + buttonSize + padding, small, disabled);
  if (!civilian && s.secondary === "open") {
    l.grid("SecondaryStretchy", "secondary", small ? 50 : 70, h + (small ? 106 : 39) - buttonSize - 290, small ? 74 : 94, buttonSize + 290);
    sampleAction(l, "fortify", small ? 70 : 92, h - (small ? 172 : 238) - buttonSize, small, disabled);
  }
  l.grid("UnitBackground", "detail", -37, h - 169, small ? 400 : 546, 208);
  const name = String(civilian ? d.civilianName : d.unitName).toUpperCase();
  const fontSize = l.measure(name, "TwCenMT24") <= 230 ? 24 : l.measure(name, "TwCenMT20") <= 230 ? 20 : 14;
  l.label("UnitName", name, right - (small ? 346 : 280), h - 156, small ? 346 : 280, fontSize, { align: "center", fontStyle: "SoftShadow", truncateWidth: small ? 346 : 280 });
  l.image("CycleLeft", "UnitPanelArrows.dds", right - 32, h - 157, 32, 32, { sourceRect: { x: 7, y: 0, width: 32, height: 32 } });
  l.image("CycleRight", "UnitPanelArrows.dds", right - (small ? 346 : 280), h - 157, 32, 32, { sourceRect: { x: 30, y: 0, width: 32, height: 32 } });
  let sy = h - 98;
  if (!civilian) {
    l.grid("XPFrame", "turns", right - 275, sy, 275, 12);
    l.image("XPMeter", "XPmeter.dds", right - 272, sy + 2, 269, 7, { clip: { x: right - 272, y: sy + 2, width: 269 * clamp(d.experience / d.nextLevelExperience, 0, 1), height: 7 }, accessibleLabel: `${d.experience}/${d.nextLevelExperience} experience` });
    sy += 12;
  }
  const stats = [["Movement", "Movement", d.movement]];
  if (!civilian) stats.push(["Strength", "Strength", d.strength]);
  if (!civilian && d.rangedStrength > 0) stats.push(["RangedAttack", "Ranged Strength", d.rangedStrength]);
  for (const [id, caption, value] of stats) {
    l.grid(`Unit${id}Box`, "turns", right - 260, sy, 260, 27);
    l.label(`UnitStatName${id}`, caption, right - 255, sy + 2, 165, 20, { align: "right" });
    l.label(`UnitStat${id}`, value, right - 80, sy + 2, 70, 20, { align: "right" });
    if (id === "Movement" && s.activity === "out-of-moves") {
      l.rect("UnitStatusBackground", "#000000", right - 260, sy, 260, 27);
      l.label("UnitStatusInfo", "UNIT IS OUT OF MOVES", right - 255, sy + 4, 250, 18, { align: "center", color: "#ff5050" });
    }
    sy += 27;
  }
  if (small) l.image("CitizenFrame", "CitizenFrame128.dds", -6, h - 134, 128, 128);
  // BNW replaces the original 550px art with a 256px packed texture. The
  // engine preserves pixel UVs here; stretching the whole bitmap makes an oval.
  else l.image("UnitPanel", "UnitPanel.dds", 0, h - 256, 256, 256, { sourceRect: { x: 0, y: 0, width: 256, height: 256 } });
  art(l, "UnitPortrait", civilian ? "worker" : "unit", small ? 128 : 256, small ? -6 : -28, h - (small ? 135 : 233), d);
  l.image("UnitTypeFrame", "UnitTypeFrame.dds", 0, h - 54, 54, 54);
  l.image("UnitIconBackground", "unitbackteamcolor.dds", 8, h - 46, 38, 38, { tint: d.primaryColor, sourceRect: { x: 0, y: 0, width: 38, height: 38 } });
  l.image("UnitIconHighlight", "unitbackteamcolor.dds", 8, h - 46, 38, 38, { sourceRect: { x: 0, y: 39, width: 38, height: 38 } });
  l.atlas("UnitIcon", civilian ? "UnitFlagAtlasWhite.dds" : "UnitFlagAtlasWhite32_Expansion.dds", civilian ? 1 : 9, civilian ? 8 : 7, 32, 11, h - 43, d.unitFlagUrl, { tint: d.iconColor, imageField: "unitFlagUrl", alphaMask: !!d.unitFlagUrl, accessibleLabel: `${name} flag` });
  if (!civilian) {
    l.button("SecondaryButton", "", small ? 10 : 11, h - (small ? 202 : 256), small ? 36 : 48);
    l.image("SecondaryImage", s.secondary === "open" ? "CloseSecondary.dds" : "OpenSecondary.dds", small ? -4 : 3, h - (small ? 201 : 255), 64, 32, { accessibleLabel: "Secondary actions" });
  }
  if (d.hp < 100) {
    const hx = small ? 344 : 490, fill = d.hp * 1.22;
    l.image("HealthBar", "HealthBarBlack.dds", hx, h - 128, 17, 127);
    l.image("HealthFill", `HealthBar${d.hp > 66 ? "Green" : d.hp > 33 ? "Yellow" : "Red"}.dds`, hx + 3, h - 125, 9, 122, { clip: { x: hx + 3, y: h - 3 - fill, width: 9, height: fill }, accessibleLabel: `${d.hp}% health` });
  }
}

function dawn(l, d, s) {
  const ready = s.phase === "ready", rootY = (l.height - 768) / 2;
  if (!ready) {
    l.rect("BG0", "#000000", 0, 0, l.width, l.height);
    l.image("DawnImage", "DOM_Haile_Selassie.dds", (l.width - 1024) / 2, rootY, 1024, 768, { ...(d.dawnArtUrl ? { url: d.dawnArtUrl, imageField: "dawnArtUrl" } : {}), accessibleLabel: `${d.leaderName}, Dawn of Man` });
  }
  // SlideAnim Start=226,0 and End=0,0; this is independent of viewport size.
  const x = (l.width - 500) / 2 + (ready ? 0 : 226), y = rootY + 36;
  l.grid("BlackGrid", "black", x, y, 500, 668);
  l.grid("BlackGridFrame", "frame", x - 2, y, 502, 670);
  l.image("CivIconFrame", "NotificationFrameBase.dds", x + 24, y + 16, 80, 80);
  art(l, "IconShadow", "civilization", 80, x + 24, y + 15, d);
  let cursor = y + 36;
  const stackLabel = (id, text, size, extra = {}) => {
    const command = l.label(id, text, x + 20, cursor, 460, size, { align: "center", ...extra });
    cursor += command.height + 12;
  };
  const divider = id => { l.image(id, "bar340x2.dds", x + 80, cursor, 340, 1); cursor += 13; };
  stackLabel("Leader", d.leaderName, 24);
  stackLabel("Civilization", d.civName, 20);
  divider("QuoteDivider");
  stackLabel("Quote", d.dawnText, 14, { wrap: true, leadingOffset: -4, align: "left" });
  cursor += 18;
  divider("BonusDivider");
  stackLabel("BonusTitle", d.abilityName, 24);
  stackLabel("BonusDescription", d.abilityText, 16, { wrap: true, leadingOffset: -4, align: "left" });
  divider("UniqueDivider");
  for (const [i, kind] of ["unit", "building"].entries()) {
    const bx = x + 25 + 225 * i;
    l.image(`BonusFrame${i}`, "IconFrame64.dds", bx, cursor - 8, 64, 64);
    art(l, `BonusArt${i}`, kind, 64, bx, cursor - 8, d);
    l.label(`BonusName${i}`, i ? d.buildingName : d.unitName, bx + 64, cursor + 14, 150, 16, { wrap: true });
  }
  l.image("LoadingMeterTrim", "LoadingMeterTrim.dds", (l.width - 300) / 2, rootY + 704, 300, 64);
  l.image("ProgressBar", "LoadingMeterHL.dds", (l.width - 277) / 2, rootY + 718, 277, 36);
  l.label("LoadingLabel", "Loading...", (l.width - 300) / 2, rootY + 725, 300, 20, { align: "center", fontStyle: "SoftShadow" });
  if (ready) l.button("ActivateButton", "Begin Your Journey", (l.width - 300) / 2, rootY + 720, 300);
}

function diplomacy(l, d, s) {
  l.image("LeaderScene", l.assets.manifest?.defaults?.ethiopia?.leaderScene?.texture || "Haile_Selassie.dds", 0, 0, l.width, l.height, { ...(d.leaderArtUrl ? { url: d.leaderArtUrl, imageField: "leaderArtUrl" } : {}), fit: "cover", accessibleLabel: `${d.leaderName}, ${d.civName}. Stock static leader fallback, not the runtime 3D leader scene.` });
  const speech = l.label("MeasureSpeech", d.diplomacyText, 0, 0, 580, 20, { wrap: true, leadingOffset: -8 });
  l.commands.pop();
  const height = speech.height + 44, x = l.width / 2 - 425, y = l.height - 40 - height;
  l.grid("LeaderSpeechFrame", "black", x, y, 650, height);
  l.grid("LeaderSpeechBorderFrame", "frame", x - 2, y - 2, 654, height + 4);
  l.label("TitleText", `${d.leaderName} - ${d.civName}`, x + 32, y + 8, 435, 22, { fontStyle: "SoftShadow", truncateWidth: 435 });
  l.label("MoodText", s.relationship === "war" ? "WAR" : s.mood.charAt(0).toUpperCase() + s.mood.slice(1), x + 475, y + 8, 165, 22, { align: "right", fontStyle: "SoftShadow" });
  l.label("LeaderSpeech", d.diplomacyText, x + 32, y + 32, 580, 20, { wrap: true, leadingOffset: -8 });
  l.image("CivIconFrame", "IconFrame64.dds", x - 30, y - 16, 64, 64);
  // LeaderHeadRoot.lua requests CivIconHookup with a shadow. A custom painted
  // setup icon is independent of the dedicated diplomatic alpha upload.
  if (d.civIconMode === "stock") art(l, "CivIconBG", "civilization", 64, x - 31, y - 17, d);
  else compositeIcon(l, "ThemSymbolShadow", x - 31, y - 17, 64, d, true);
  for (const [i, [id, text]] of [["BackButton", "Goodbye"], ["DiscussButton", "Discuss"], ["DemandButton", "Demand"], ["TradeButton", "Trade"], ["WarButton", s.relationship === "war" ? "Negotiate Peace" : "Declare War"]].entries()) {
    const bx = l.width - 240, by = l.height - 72 - i * 42;
    const extra = s.relationship === "war" && (id === "TradeButton" || id === "DemandButton") ? { opacity: .5 } : {};
    l.button(id, text, bx, by, 200, 32, "diploButton", extra);
    l.grid(`${id}.Border`, "frame", bx - 2, by - 2, 204, 36, extra);
  }
}

export function buildScreen({ screen = "select-civilization", width = 1280, height = 720, data = {}, state = {} } = {}, assets = {}) {
  const definition = SCREEN_DEFINITIONS.find(item => item.id === screen);
  if (!definition) throw new RangeError(`Unknown UI preview screen: ${screen}`);
  const w = Number.isFinite(Number(width)) && Number(width) > 0 ? Number(width) : 1280;
  const h = Number.isFinite(Number(height)) && Number(height) > 0 ? Number(height) : 720;
  const d = { ...definition.defaults, ...data }, s = screenState(definition, state);
  const stock = assets.manifest?.defaults?.ethiopia;
  d.civIconMode ??= civIconMode(d, DEFAULT_DATA);
  // Editor hex inputs are byte-quantized; retain exact game floats while untouched.
  if (stock?.colors && d.primaryColor === DEFAULT_DATA.primaryColor) d.primaryColor = stock.colors.secondary;
  if (stock?.colors && d.iconColor === DEFAULT_DATA.iconColor) d.iconColor = stock.colors.primary;
  for (const field of definition.fields) {
    if (field.type === "number") d[field.key] = clamp(d[field.key], field.min, field.max);
    else if (d[field.key] == null) d[field.key] = DEFAULT_DATA[field.key];
  }
  const l = createLayout(w, h, assets);
  l.rect("Backdrop", "#151a19", 0, 0, w, h);
  const hud = ["notifications", "scoreboard", "production-menu", "social-policies", "wonder-completion", "religion-selection"].includes(screen);
  const strategic = screen === "strategic-map";
  const scale = hud || strategic ? worldScale(w, h) : Math.max(w / 1920, h / 1080);
  if (screen !== "diplomacy") {
    const frontEnd = ["select-civilization", "game-setup", "leader-selection"].includes(screen);
    const background = frontEnd ? "frontend" : strategic ? "strategic" : hud ? "gameplay-world" : "gameplay";
    const bw = 1920 * scale, bh = 1080 * scale;
    l.image("NativeBackdrop", "", (w - bw) / 2, (h - bh) / 2, bw, bh, {
      url: "/ui-preview/backdrops/" + background + ".png", clip: { x: 0, y: 0, width: w, height: h },
    });
  }
  if (hud) {
    // Anchors measured in the Rebuilt fixture. Draw the capital separately
    // so that the toolbar, player palette and city name stay independent.
    drawHud(l, false);
    previewCapital(l, d, h / 2 - 84 * scale, screen === "production-menu");
    if (["scoreboard", "production-menu"].includes(screen)) ADDITIONAL_SCREENS.notifications(l, d, { display: "pending" });
  }
  if (screen === "select-civilization") selection(l, d, s);
  else if (screen === "game-setup") setup(l, d, s);
  else if (screen === "city-banner") city(l, d, s);
  else if (screen === "combat-unit" || screen === "civilian-unit") unit(l, d, s, screen === "civilian-unit");
  else if (screen === "dawn-of-man") dawn(l, d, s);
  else if (screen === "diplomacy") diplomacy(l, d, s);
  else ADDITIONAL_SCREENS[screen](l, d, s, art);
  if (strategic) {
    previewCapital(l, d, h / 2 + 30 * scale, false);
    drawHud(l, true);
    ADDITIONAL_SCREENS.notifications(l, d, { display: "pending" });
  }
  return {
    commands: l.commands,
    label: definition.label,
    accessibleText: [...new Set(l.commands.map(command => command.accessibleLabel).filter(Boolean))].map(plainText).join(". "),
    width: w, height: h,
  };
}
