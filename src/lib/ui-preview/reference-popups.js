// Native-pixel editor previews. The selected frames use the BNW popup XML,
// their Lua display branches, and Rebuilt's Control::processAnchoring rules.
// Panels keep their declared pixel dimensions at every preview resolution.
import { RELIGION_PORTRAITS, religionLabel } from "./metadata.js";
import { scrollbar } from "./reference-panels.js";

const center = (container, size) => Math.round((container - size) / 2);
const centered = { align: "center", verticalAlign: "center" };
const caption = { colors: ["#ffffc8", "#050a0a", "#050a0a"], align: "center", fontStyle: "SoftShadow" };
const gallery = hash => "/gallery-assets/images/" + hash + ".png";

// ImageControl without a stretch mode samples only the requested texels,
// including on DDS pages padded out to multiples of four.
function bitmap(l, id, texture, x, y, width, height, sx = 0, sy = 0, extra = {}) {
  // Rebuilt's sampler wraps trim pages. The 32px stripes repeat along
  // their solid axis, so one source strip can fill the whole divider.
  const sw = texture === "HorizontalTrim.dds" ? 32 : width;
  const sh = texture === "VerticalTrim.dds" ? 32 : height;
  l.image(id, texture, x, y, width, height, { sourceRect: { x: sx, y: sy, width: sw, height: sh }, ...extra });
}

function backdrop(l) {
  l.rect("BGBlock_ClearTopBar", "#000000c8", 0, 30, l.width, Math.max(0, l.height - 30));
}

function sideTreatment(l, x, y, w, h) {
  const middle = y + center(h, 64);
  bitmap(l, "MenuLeftSideTreatment", "Dec32x64Left.dds", x - 15, middle, 32, 64);
  bitmap(l, "MenuRightSideTreatment", "Dec32x64Right.dds", x + w - 16, middle, 32, 64);
}

// Grid9FrameButtons and Grid9FrameButtons2 both increment by 45 px per
// visual state. Rebuilt GridButtonControl draws the label independently.
function button(l, id, x, y, width, height, state = 0, style = "baseButton", opacity = 1) {
  const start = l.commands.length;
  l.grid(id, style, x, y, width, height, { opacity });
  if (state) for (let i = start; i < l.commands.length; i++) l.commands[i].sourceRect.y += 45 * state;
}

function smallButton(l, id, title, x, y, width, font = 18) {
  l.grid(id, "button", x, y, width, 32);
  l.label(id + ".Text", title, x, y, width, font, { ...centered, height: 32, decorative: true });
}

function wonder(l, d, s) {
  backdrop(l);
  // WonderPopup.lua uses a five-second quadratic zoom from 150% to 100%.
  // Each preview is a fixed point in that motion, with the stock R,T anchor.
  const remaining = s.splash === "opening" ? 1 : s.splash === "midway" ? .5 : 0;
  const scale = 1 + .5 * remaining * remaining;
  const clip = { x: center(l.width, 971), y: center(l.height, 565) + 20, width: 971, height: 565 };
  const w = 972 * scale, h = 568 * scale;
  l.image("WonderSplash", "", clip.x + clip.width - w, clip.y, w, h, {
    url: d.wonderArtUrl || gallery("d1d21e0ddb11bd4dd970"), clip, imageField: "wonderArtUrl",
    accessibleLabel: d.wonderName, nativeSize: [972, 568],
  });

  const x = center(l.width, 990), y = center(l.height, 650) + 26;
  l.grid("WonderFrame", "detailThree", x, y, 990, 650);
  l.label("Title", d.wonderName, x + 15, y + 18, 960, 22, { align: "center" });
  bitmap(l, "WonderPopupTop", "WonderPopupTop300.dds", x + 345, y - 104, 300, 120);
  const infoY = y + 488;
  l.rect("WonderDetails", "#000000c8", x + 15, infoY, 960, 120);
  l.label("Quote", d.wonderQuote, x + 25, infoY - 4, 420, 16, { wrap: true, leadingOffset: -4, height: 124 });
  bitmap(l, "WonderIconFrame", "CitizenFrame128.dds", x + 431, infoY - 4, 128, 128);
  l.image("WonderIcon", "", x + 431, infoY - 5, 128, 128, {
    url: d.wonderIconUrl || gallery("550b73858d8c05ad6cd1"), imageField: "wonderIconUrl", accessibleLabel: d.wonderName,
  });
  l.rect("WonderDivider", "#ffffc8c8", x + 545, infoY + 24, 420, 1);
  l.label("LowerTitle", d.wonderName, x + 545, infoY, 420, 18, { wrap: true, height: 20, verticalAlign: "bottom", leadingOffset: -4 });
  l.label("Stats", d.wonderText, x + 551, infoY + 29, 420, 16, { wrap: true, leadingOffset: -4, height: 91 });
  bitmap(l, "HorizontalTrim", "HorizontalTrim.dds", x + 15, infoY, 960, 5);
  sideTreatment(l, x, y, 990, 650);
  l.grid("CloseButton", "diploButton", x + 395, y + 644, 200, 32);
  l.label("CloseButton.Text", "Close", x + 395, y + 642, 200, 22, { ...centered, height: 32, decorative: true });
  l.grid("CloseButton.Frame", "frame", x + 393, y + 642, 204, 36);
}

// ChooseReligionPopup.lua sorts the 13 non-pantheon religions by their
// localization keys. The selected custom name replaces its original slot.
const religions = Object.keys(RELIGION_PORTRAITS).sort();
const beliefChoices = [
  ["Ancestor Worship", "+1 [ICON_CULTURE] Culture from Shrines"],
  ["Dance of the Aurora", "+1 [ICON_PEACE] Faith from Tundra tiles without Forest"],
  ["Desert Folklore", "+1 [ICON_PEACE] Faith from Desert tiles"],
  ["Earth Mother", "+1 [ICON_PEACE] Faith for each Copper, Iron, and Salt resource"],
  ["Faith Healers", "+30 HP healed per turn if adjacent to a friendly city"],
  ["Fertility Rites", "10% faster [ICON_FOOD] Growth Rate"],
  ["God of Craftsmen", "+1 [ICON_PRODUCTION] Production in cities with population of 3+"],
  ["God of the Open Sky", "+1 [ICON_CULTURE] Culture from Pastures"],
];

function beliefList(l, x, y) {
  const clip = { x, y, width: 450, height: 412 };
  let top = y;
  for (const [index, [name, text]] of beliefChoices.entries()) {
    if (top >= y + clip.height) break;
    const id = "BeliefItem." + index;
    l.label(id + ".Name", name, x + 45, top + 10, 380, 20, { clip, decorative: true });
    const description = l.label(id + ".Description", text, x + 45, top + 33, 380, 16, { clip, wrap: true, decorative: true });
    top += description.height + 45;
    bitmap(l, id + ".Divider", "bar400x2.dds", x + 25, top - 1, 400, 1, 0, 0, { clip });
  }
  // The full BNW English pantheon stack has 23 one-line descriptions
  // and three two-line descriptions at the stock 380px wrap width.
  scrollbar(l, "BeliefScrollPanel", x + clip.width, y, clip.height, 23 * (45 + 12) + 3 * (45 + 33));
}

function religion(l, d, s) {
  backdrop(l);
  const x = center(l.width, 990), y = center(l.height, 653) + 6;
  const founded = s.religionStatus === "founded";
  const chooseSymbol = s.religionStatus === "choose-symbol";
  const chooseBelief = s.religionStatus === "choose-belief";
  l.grid("ReligionFrame", "detail", x, y, 990, 653);
  bitmap(l, "TopIconTrim", "Top1024IconTrim.dds", x + 285, y - 104, 420, 128);
  bitmap(l, "ReligionHeader", "Religion128.dds", x + 431, y - 104, 128, 128);
  sideTreatment(l, x, y, 990, 653);
  bitmap(l, "ReligionBackground", "Found_Religion_background.dds", x + 20, y + 44, 951, 567);
  l.label("FoundReligionHeading", founded ? "Enhance a Religion" : "Found a Religion", x + 15, y + 20, 960, 20, caption);
  bitmap(l, "ReligionHeaderLine", "bar900x2.dds", x + 45, y + 130, 900, 1);

  const selected = religions.find(key => religionLabel(key) === d.religionName) ?? "orthodoxy";
  const left = x + 20 + center(950, 13 * 64 + 12 * 8);
  function symbol(id, key, size, sx, sy) {
    const match = key === selected;
    l.atlas(id, "ReligiousSymbolsWhite" + size + "_Expansion.dds", RELIGION_PORTRAITS[key], 5, size, sx, sy,
      match ? d.religionArtUrl : "", {
        accessibleLabel: match ? d.religionName : religionLabel(key), imageField: match ? "religionArtUrl" : undefined,
      });
  }
  for (const [index, key] of religions.entries()) {
    const bx = left + index * 72;
    button(l, "ReligionButton." + key, bx, y + 55, 64, 64, !chooseSymbol && key === selected ? 3 : 0, "baseButton2");
    symbol("ReligionIcon." + key, key, 64, bx, y + 55);
  }
  const close = () => smallButton(l, "CloseButton", chooseBelief ? "Back" : "Close", x + 57, y + 569, 150, 16);
  if (chooseSymbol) {
    l.label("LabelPleaseSelectAReligion", "Select a Religion icon.", x + 20, y + 309, 950, 22, { ...centered, height: 35 });
    close();
    return;
  }

  l.rect("ReligionPanel", "#00000064", x + 19, y + 132, 953, 479);
  const px = x + 19, py = y + 138;
  symbol("ReligionIcon", selected, 80, px, py - 10);
  const name = d.religionName + (founded ? "" : " [COLOR_GREEN](Click to customize name)[ENDCOLOR]");
  l.label("LabelReligionName", name, px + 80, py + 10, 852, 22, { color: "#ffffff" });
  l.label("LabelReligionFoundedIn", "Founded in " + d.religionDate, px + 80, py + 30, 852, 18);
  bitmap(l, "ReligionDivider", "bar900x2.dds", px + 7, py + 60, 900, 1);

  const later = "Available later when Religion enhanced.";
  const bonus = d.civName === "Byzantium";
  const beliefs = [
    founded ? beliefChoices[2] : ["Pantheon Belief", "Please select a Pantheon Belief."],
    founded ? ["Tithe", "+1 [ICON_GOLD] Gold for every 4 followers of this religion"] : ["Founder Belief", "Select a Founder Belief (bonus for the founder's civilization)."],
    founded ? ["Pagodas", "Use [ICON_PEACE] Faith to purchase Pagodas (+2 [ICON_PEACE] Faith, +2 [ICON_CULTURE] Culture, +2 [ICON_HAPPINESS_1] Happiness)"] : ["Follower Belief", "Select a Follower Belief (bonus for each city following religion)."],
    ["2nd Follower Belief", founded ? "Select a Follower Belief." : later, !founded],
    ["Enhancer Belief", founded ? "Select an Enhancer Belief." : later, !founded],
    ["Bonus Belief", bonus ? "Select a Bonus Belief." : "Available to Byzantines only.", !bonus],
  ];
  for (const [i, [title, description, locked]] of beliefs.entries()) {
    const id = "Belief." + i, top = py + 65 + i * 55;
    if (locked) bitmap(l, id + ".Lock", "48Lock.dds", px, top + 1, 48, 48);
    l.label(id + ".Name", title, px + 24, top + 7, 460, 20, { truncateWidth: 460 });
    // RefreshExistingBeliefs shifts descriptions clear of the lock icon.
    const dy = i < 3 ? 28 : locked ? 30 : 25;
    l.label(id + ".Description", description, px + (locked ? 52 : 24), top + dy, 460, 16, { truncateWidth: 460, decorative: true });
    if (i < 5) bitmap(l, id + ".Divider", "bar500x2.dds", px, top + 52, 500, 1);
  }
  if (chooseBelief) {
    beliefList(l, px + 483, py + 61);
  } else {
    button(l, "FoundReligion", px + 735, py + 418, 180, 45, 3);
    l.label("FoundReligion.Text", founded ? "Enhance Religion" : "Found Religion", px + 735, py + 418, 180, 22, { ...centered, height: 45 });
  }
  close();
}

// BNW CIV5Policies.xml's GridX/Y, portrait index and prerequisites within
// each branch. The rows follow the horizontal stacks of SocialPolicyPopup.xml.
// Atlas suffixes distinguish the Expansion2 and patch additions.
const branches = [
  ["Tradition", "", [
    [1,1,55], [3,1,56], [3,2,57,[1]], [2,3,58,[2]], [4,3,59,[2]],
  ]],
  ["Liberty", "", [
    [1,1,27], [4,1,26], [1,2,1,[0],"exp"], [3,2,28,[1]], [5,2,29,[1]],
  ]],
  ["Honor", "", [
    [2,1,19], [4,1,20], [2,2,21,[0]], [4,2,22,[1]], [4,3,23,[3]],
  ]],
  ["Piety", "", [
    [2,1,43], [5,1,44], [1,2,45,[0]], [3,2,47,[0]], [3,3,46,[3]],
  ]],
  ["Patronage", "Classical", [
    [2,1,37], [4,1,38], [2,2,39,[0]], [2,3,40,[2]], [4,3,41,[1,2]],
  ]],
  ["Ideology"],
  ["Rationalism", "Renaissance", [
    [2,1,49], [4,1,52], [2,2,50,[0]], [4,2,51,[1]], [2,3,53,[2]],
  ]],
  ["Exploration", "Medieval", [
    [2,1,6,[],"exp"], [4,1,8], [2,2,10,[0,1]], [4,2,7,[1],"exp"], [2,3,8,[2],"exp"],
  ]],
  ["Commerce", "Medieval", [
    [2,1,9,[],"exp"], [4,1,0,[],"patch"], [2,2,3,[0],"exp"], [4,2,9,[1]], [4,3,11,[2,3]],
  ]],
  ["Aesthetics", "Classical", [
    [2,1,2,[],"exp"], [4,1,4,[],"exp"], [2,2,5,[0,1],"exp"], [4,2,0,[1],"exp"], [2,3,1,[2],"patch"],
  ]],
];

// The popup inserts the pipe images first, behind the 48px grid buttons.
// Vertical adapters are 19px squares, branching at y=58 of a 68px step.
function connectors(l, branch, nodes, x, y) {
  const pieces = new Set();
  function pipe(texture, px, py, width = 19, height = 19) {
    const key = branch + "." + texture + "." + px + "." + py;
    if (pieces.has(key)) return;
    pieces.add(key);
    l.image(key, "Connect_" + texture + ".dds", x + px, y + py, width, height, {
      sourceRect: { x: 0, y: 0, width: texture === "H" ? 8 : texture === "V" ? 16 : 19, height: texture === "H" ? 16 : texture === "V" ? 8 : 19 },
    });
  }
  for (const [col, row, , parents = []] of nodes) {
    for (const parent of parents) {
      const [from, start] = nodes[parent];
      const x1 = 30 + (from - 1) * 28, x2 = 30 + (col - 1) * 28;
      const y1 = (start - 1) * 68, y2 = (row - 1) * 68;
      pipe("V", x1, y1 + 48);
      pipe("V", x2, y2);
      if (row - start > 1) pipe("V", x1, y1 + 58, 19, (row - start - 1) * 68);
      if (from === col) {
        pipe("V", x2, y2 - 10);
      } else {
        pipe("JonCurve_Bottom" + (from < col ? "Left" : "Right"), x1, y2 - 10);
        pipe("JonCurve_Top" + (from < col ? "Right" : "Left"), x2, y2 - 10);
        const span = Math.abs(from - col) === 2 ? 40 : from < col ? 19 : 20;
        pipe("H", Math.min(x1, x2) + 16, y2 - 10, span);
      }
    }
  }
}

function policyTree(l, d, s, branch, nodes, x, y) {
  connectors(l, branch, nodes, x, y);
  for (const [index, [col, row, portrait, , atlas]] of nodes.entries()) {
    const px = x + (col - 1) * 28 + 16, py = y + (row - 1) * 68 + 12;
    const id = branch + ".Policy." + index;
    const custom = branch === "Tradition" && index === 0;
    const adopted = custom && s.policyStatus === "adopted";
    const active = branch === "Tradition" && row === 1 && s.policyStatus === "available";
    const hover = active && custom && s.interaction === "hover";
    button(l, id + ".Button", px, py, 48, 48, active ? (hover ? 1 : 0) : 3);
    if (hover) {
      bitmap(l, id + ".Left", "buttonsides.dds", px - 6, py + 16, 8, 16);
      bitmap(l, id + ".Right", "buttonsides.dds", px + 46, py + 16, 8, 16, 8, 0);
    }
    const imageField = adopted ? "adoptedPolicyArtUrl" : "policyArtUrl";
    const texture = adopted ? "SocialPoliciesAchieved512.dds"
      : atlas === "exp" ? "SocialPolicies64_Exp2.dds"
      : atlas === "patch" ? "SocialPolicies_Patch64_Exp2.dds" : "SocialPolicies512.dds";
    l.atlas(id + ".Icon", texture, portrait, atlas === "exp" ? 4 : atlas === "patch" ? 2 : 8, 64,
      px - 8, py - 8, custom ? d[imageField] : "", {
        opacity: adopted || active ? 1 : .2,
        ...(custom ? { accessibleLabel: d.policyName, imageField } : {}),
      });
  }
}

function policyBranch(l, d, s, x, y, [name, era, nodes]) {
  const texture = (["Aesthetics", "Exploration", "Ideology"].includes(name) ? "PolicyBranch_" : "SocialPolicies") + name + ".dds";
  const advanced = s.policyView === "advanced";
  const unlocked = name === "Tradition" && s.policyStatus !== "unopened";
  const reveal = unlocked || advanced || (name === "Tradition" && s.interaction === "hover");
  bitmap(l, name + ".Backdrop", texture, x, y, 190, 290);
  if (unlocked || !nodes) {
    bitmap(l, name + ".Mask", "SocialPoliciesBranchBlackMask.dds", x, y, 190, 290, 0, 0, { opacity: 200 / 255 });
  } else if (reveal || era) {
    l.rect(name + ".Disabled", "#000000c8", x, y, 190, 290);
  } else {
    l.rect(name + ".DisabledHeader", "#000000c8", x, y, 190, 30);
  }
  if (!nodes) {
    smallButton(l, "ToIdeologyTab", "To Ideology[ICON_ARROW_RIGHT]", x + 5, y + 253, 180);
  } else if (reveal || !era) {
    bitmap(l, name + ".Trim", "SocialPoliciesTrim.dds", x, y, 190, reveal ? 290 : 30);
    if (reveal) policyTree(l, d, s, name, nodes, x, y + 86);
  }
  // HideOnMouseOver covers the tree of a closed branch in normal view.
  // Until its era is reached it covers the adoption button too.
  if (nodes && !unlocked && (!era || advanced)) {
    const disabled = !!era || s.policyStatus !== "available";
    button(l, name + ".Adopt", x + 10, y + 46, 170, 36, disabled ? 3 : 0, "baseButton", 200 / 255);
    if (disabled) bitmap(l, name + ".Lock", "48Lock.dds", x + 132, y + 40, 48, 48);
    l.label(name + ".AdoptLabel", era ? era + " Era" : "Adopt", x + 10, y + 46, 170, 18, { ...centered, height: 36 });
  }
  l.label(name + ".Title", name.toUpperCase(), x, y + 8, 190, 20, { align: "center" });
}

function policyHelp(l, d, s, mouseX, mouseY, cost) {
  // FrontEnd/ToolTips.xml and Rebuilt Manager::checkToolTipEdges.
  const warning = s.policyStatus === "locked" ? "You need " + cost + "[ICON_CULTURE] Culture to spend."
    : s.policyStatus === "unopened" ? "This Policy may not be adopted yet because prerequisite Policies have not been acquired." : "";
  const text = "[COLOR_POSITIVE_TEXT]" + d.policyName + "[ENDCOLOR][NEWLINE]" + d.policyText
    + (warning ? "[NEWLINE][NEWLINE][COLOR_WARNING_TEXT]" + warning + "[ENDCOLOR]" : "");
  const label = l.label("ToolTipText", text, 0, 0, 300, 16, { wrap: true });
  l.commands.pop();
  const width = 316, height = label.height + 16;
  const x = mouseX + 30 + width <= l.width ? mouseX + 30 : Math.max(0, mouseX - width - 10);
  const y = mouseY + 5 + height <= l.height ? mouseY + 5 : Math.max(0, mouseY - height + 5);
  l.grid("ToolTipGrid", "black", x, y, width, height, { texture: "Grid9Black8.dds", opacity: 240 / 255 });
  l.commands.push({ ...label, x: x + 8, y: y + 8 });
}

function policies(l, d, s) {
  backdrop(l);
  // A 1024×768 container is centered with +24px Y offset. Its 1005×783
  // child is top-centered at -5px. Keep the native lower edge at 720p.
  const x = center(l.width, 1024) + center(1024, 1005), y = center(l.height, 768) + 19;
  l.grid("PolicyFrame", "detail", x, y, 1005, 783);
  l.label("SocialPoliciesTitle", "SOCIAL POLICIES", x, y + 20, 1005, 20, caption);
  const left = x + 18, top = y + 73;
  l.rect("TabPanel", "#00000080", left, y + 43, 970, 30);
  l.grid("TabButtonSocialPoliciesHL", "turns", left + 185, y + 43, 300, 26);
  for (const [i, title] of ["Social Policies", "Ideological Tenets"].entries()) {
    l.label("Tab." + i, title, left + 185 + i * 300, y + 43, 300, 16, { ...centered, height: 24 });
  }
  bitmap(l, "TabTrim", "HorizontalTrim.dds", left, y + 68, 971, 5);
  const honorific = ["Catherine", "Dido", "Elizabeth", "Isabella", "Maria I", "Theodora", "Wu Zetian", "Boudicca", "Maria Theresa"].includes(d.leaderName) ? "Lady" : "Lord";
  if (s.policyStatus !== "unopened") l.label("PlayerTitleLabel", honorific + " " + d.leaderName + " of " + d.civName, left + 150, top, 670, 20, { ...centered, height: 25 });
  l.label("PolicyInfo", "Advanced View", left + 785, top, 153, 18, { align: "right", verticalAlign: "center", height: 25 });
  bitmap(l, "CheckBox", "CheckBox.dds", left + 938, top - 4, 32, 32);
  if (s.policyView === "advanced") bitmap(l, "CheckMark", "CheckMark.dds", left + 938, top - 4, 32, 32);

  const rowTop = top + 30;
  for (let i = 0; i <= 2; i++) bitmap(l, "BranchDivider." + i, "HorizontalTrim.dds", left, rowTop - 5 + i * 295, 970, 5);
  for (const [i, branch] of branches.entries()) {
    const bx = left + i % 5 * 195, by = rowTop + Math.floor(i / 5) * 295;
    policyBranch(l, d, s, bx, by, branch);
    if (i % 5 < 4) bitmap(l, "VerticalTrim." + i, "VerticalTrim.dds", bx + 190, by, 5, 290);
  }

  const unopened = s.policyStatus === "unopened";
  const cost = unopened ? 15 : s.policyStatus === "adopted" ? 60 : 45;
  const culture = unopened ? 0 : s.policyStatus === "available" ? 45 : 5;
  const rate = unopened ? 1 : 5;
  const footer = y + 701;
  const staticLabel = { decorative: true };
  l.label("NextCost", "Next Policy Cost: " + cost + " [ICON_CULTURE]", left + 200, footer, 250, 18, staticLabel);
  l.label("CurrentCultureLabel", "Current Culture: " + culture + " [ICON_CULTURE]", left + 200, footer + 18, 250, 18, staticLabel);
  l.label("CulturePerTurnLabel", "Culture Per Turn: " + rate + " [ICON_CULTURE]", left + 450, footer, 290, 18, staticLabel);
  l.label("NextPolicyTurnLabel", "Next Policy: " + (culture >= cost ? 0 : Math.floor((cost - culture) / rate) + 1) + " Turn(s)", left + 450, footer + 18, 290, 18, staticLabel);
  smallButton(l, "CloseButton", "Close", x + 32, y + 707, 150);
  if (s.interaction === "hover") policyHelp(l, d, s, left + 40, rowTop + 122, cost);
}

export const REFERENCE_POPUPS = {
  "social-policies": policies,
  "religion-selection": religion,
  "wonder-completion": wonder,
};

