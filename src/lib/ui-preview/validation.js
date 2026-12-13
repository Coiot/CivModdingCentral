import { findEntry, layoutBitmapText, parseColor } from "../ui-preview-renderer/text.js";
import { SCREEN_PRESETS } from "../utils/ddsPresets.js";
import { STOCK_TEXT_MANIFEST } from "./text-metrics.js";

// Sizes for the editor's hints. Validate against the actual slot when it varies
// with panel size, screen state or resolution.
const leaderScene = SCREEN_PRESETS.find(preset => preset.id === "diplo-wide");
const sizes = {
  iconUrl: [256, 256], alphaIconUrl: [48, 48], leaderPortraitUrl: [256, 256],
  leaderArtUrl: [leaderScene.width, leaderScene.height], dawnArtUrl: [1024, 768], mapArtUrl: [360, 412],
  unitArtUrl: [256, 256], buildingArtUrl: [128, 128], unitFlagUrl: [32, 32],
  technologyArtUrl: [64, 64], policyArtUrl: [64, 64], adoptedPolicyArtUrl: [64, 64],
  religionArtUrl: [80, 80], notificationArtUrl: [80, 80], wonderArtUrl: [972, 568], wonderIconUrl: [128, 128],
  strategicUnitUrl: [128, 128], strategicImprovementUrl: [256, 256],
};

export const recommendedSize = key => sizes[key] ?? null;

export function contrastRatio(a, b) {
  function luminance(color) {
    const [r, g, b] = parseColor(color).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function markupError(text, manifest) {
  let depth = 0;
  for (const [token, tag] of text.matchAll(/\[\[|\[([^\]]*)\]|\[/g)) {
    if (token === "[[") continue;
    if (token === "[") return "Close the unfinished tag with ] or use [[ for a literal bracket.";
    if (tag === "NEWLINE" || tag.startsWith("ICON_")) continue; // The bitmap layout checks icons.
    if (tag === "ENDCOLOR" || tag === "/COLOR") {
      if (!depth) return `${token} has no matching color tag.`;
      depth = tag === "ENDCOLOR" ? 0 : depth - 1;
    } else if (tag.startsWith("COLOR_") && (!manifest.colors || findEntry(manifest.colors, tag))) {
      depth++;
    } else if (/^COLOR[0-3]?(?::\d{1,3}){4}$/.test(tag) && tag.split(":").slice(1).every(n => Number(n) <= 255)) {
      if (tag.startsWith("COLOR:")) depth++;
    } else {
      return `Unknown or invalid tag ${token.slice(0, 60)}.`;
    }
  }
  return depth ? "Close the color tag with [ENDCOLOR]." : "";
}

function textLabel(command, fields, data) {
  const field = fields.find(f => (f.type === "text" || f.type === "textarea") &&
    (command.text === data[f.key] || command.text === String(data[f.key] ?? "").toUpperCase()));
  if (field) return field.label;
  const names = {
    "Civilization.Title": "Leader, civilization and ability",
    "Civilization.BonusDescription": "Ability description",
    TitleText: "Leader and civilization", Quote: "Dawn of Man narration",
    BonusDescription: "Ability description", BonusTitle: "Unique ability",
    BonusName0: "Unit name", BonusName1: "Building name",
    LeaderSpeech: "Leader speech", UnitStatMovement: "Movement",
  };
  return names[command.id] ?? command.id.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll(".", " ");
}

function outside(r, bounds) {
  return r.x < bounds.x || r.y < bounds.y || r.x + r.width > bounds.x + bounds.width || r.y + r.height > bounds.y + bounds.height;
}

/** Use the same bitmap metrics, tags and wrapping as the rendered scene. */
export function validateScene(scene, data = {}, fields = [], assets = null) {
  const issues = [];
  const manifest = assets?.manifest ?? STOCK_TEXT_MANIFEST;
  const screen = { x: 0, y: 0, width: scene.width, height: scene.height };
  const clipped = [];
  for (const command of scene.commands) {
    if (command.type !== "text" || !command.text || command.decorative) continue;
    const add = (code, message) => issues.push({ code, label: textLabel(command, fields, data), message, id: command.id });
    const text = command.text.replace(/\r\n?|\n/g, "[NEWLINE]");
    const markup = markupError(text, manifest);
    if (markup) add("markup", markup);
    const layout = layoutBitmapText(text, command.font, {
      ...command, manifest, wrapWidth: command.wrapWidth ?? (command.wrap ? command.width : undefined),
    });
    const missing = new Set();
    for (const line of layout.lines) {
      for (const item of line.items) {
        if (item.codepoint != null && item.glyph?.codepoint !== item.codepoint) missing.add(String.fromCodePoint(item.codepoint));
      }
    }
    if (missing.size) add("glyph", `The game font cannot display ${[...missing].slice(0, 6).join(" ")}.`);
    for (const error of new Set(layout.errors.filter(e => e.code === "missing-icon").map(e => e.key))) {
      add("icon", `Unknown icon [${error.slice(0, 48)}]. Check its name.`);
    }
    if (layout.truncated) add("truncation", `Text is shortened with an ellipsis at ${command.truncateWidth} px.`);
    const overflow = layout.width > command.width || layout.height > command.height;
    if (overflow) {
      add("overflow", `Text needs ${layout.width} × ${layout.height} px in a ${command.width} × ${command.height} px box. Shorten it or remove a line break.`);
    }
    const x = command.x + (command.width - layout.width) * (command.align === "center" ? 0.5 : command.align === "right" ? 1 : 0);
    const y = command.y + (command.height - layout.height) * (command.verticalAlign === "center" ? 0.5 : command.verticalAlign === "bottom" ? 1 : 0);
    const drawn = { x, y, width: layout.width, height: layout.height };
    if (!overflow && !command.scrollable && (outside(drawn, screen) || (command.clip && outside(drawn, command.clip)))) {
      clipped.push(textLabel(command, fields, data));
    }
  }
  if (clipped.length) {
    const message = clipped.length === 1 ? "Text extends beyond the visible area." :
      `${clipped.length} text areas extend beyond the visible area, including ${clipped.slice(0, 2).join(" and ")}.`;
    issues.push({
      code: "bounds", label: clipped.length === 1 ? clipped[0] : "Screen bounds",
      message: message + " Shorten the text or try a larger resolution.",
    });
  }
  // The load screen stacks auto-height paragraphs, so each can fit its own
  // rectangle while pushing the remaining content past the fixed panel.
  const panel = scene.commands.find(c => c.id === "BlackGrid.8");
  if (panel && scene.commands.some(c => /^Bonus(Name|Art)\d$/.test(c.id) && c.y + c.height > panel.y + panel.height)) {
    issues.push({ code: "panel", label: "Dawn of Man", message: "The bonuses extend below the panel. Shorten the narration or ability description." });
  }
  if (fields.some(f => f.key === "iconColor") && data.primaryColor && data.iconColor &&
      scene.commands.some(c => c.tint || c.playerColors || c.imageField === "iconUrl")) {
    const ratio = contrastRatio(data.primaryColor, data.iconColor);
    const minimum = 3;
    if (ratio < minimum) issues.push({
      code: "contrast", label: "Player colors",
      message: `Low contrast (${ratio.toFixed(2)}:1). Aim for at least ${minimum}:1 between the alpha and background colors.`,
    });
  }
  return issues;
}

const needsAlpha = new Set(["alphaIconUrl", "unitFlagUrl", "religionArtUrl", "strategicUnitUrl", "strategicImprovementUrl"]);

export function validateImage(field, { width, height, opaque, invisible }, slot) {
  const issues = [];
  const add = (code, message) => issues.push({ code, label: field.label, message });
  const [w, h] = slot?.nativeSize || (field.key === "alphaIconUrl" && slot?.width > 128
    ? [128, 128] : slot ? [slot.width, slot.height] : recommendedSize(field.key) || [width, height]);
  if (invisible) {
    add("invisible", "The artwork is fully transparent. Choose a visible image.");
    return issues;
  }
  // Rebuilt scales the scene to the viewport. Its DDS input has a fixed
  // size, independent of display scaling, zoom and monitor aspect ratio.
  if (field.key === "leaderArtUrl") {
    if (width !== leaderScene.width || height !== leaderScene.height) {
      add("dimensions", `The leader scene is ${width} × ${height} px. Use ${leaderScene.width} × ${leaderScene.height} px for the game at every display resolution.`);
    }
    return issues;
  }
  if (opaque && needsAlpha.has(field.key)) add("alpha", "The background is opaque. Use a transparent image to keep the symbol’s silhouette.");
  const enlarged = slot?.fit === "contain" ? width < w && height < h : width < w || height < h;
  if (enlarged) add("size", `${width} × ${height} px will be enlarged. Use at least ${w} × ${h} px for a sharp preview.`);
  const aspect = (width / height) / (w / h);
  if (Math.abs(aspect - 1) > 0.02 && slot?.fit !== "contain") {
    if (slot?.fit === "cover") {
      add("crop", `Filling this screen crops about ${Math.round((1 - Math.min(aspect, 1 / aspect)) * 100)}% from the ${aspect > 1 ? "sides" : "top and bottom"} combined.`);
    } else {
      add("aspect", `The image will stretch. Crop it to the proportions of ${w} × ${h} px.`);
    }
  }
  return issues;
}

// Reuse the renderer's decoded image. Sample a small thumbnail once per image
// so editing text and switching resolutions do not repeatedly read full images.
const imageStats = new WeakMap();
function inspectImage(image) {
  if (imageStats.has(image)) return imageStats.get(image);
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(width, 128);
  canvas.height = Math.min(height, 128);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let opaque = true, invisible = true;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) opaque = false;
    if (data[i] > 0) invisible = false;
    if (!opaque && !invisible) break;
  }
  const stats = { width, height, opaque, invisible };
  imageStats.set(image, stats);
  return stats;
}

export async function validateArtwork(scene, data, fields, assets) {
  const images = fields.filter(f => f.type === "image" && data[f.key]);
  const checks = await Promise.all(images.map(async field => {
    const url = data[field.key];
    const slot = scene.commands.find(c => c.imageField === field.key && c.url === url);
    if (!slot) return [];
    try {
      const image = await assets.loadDynamic(url);
      return validateImage(field, inspectImage(image), slot);
    } catch {
      return [{ code: "load", label: field.label, message: "Could not inspect this image. Try a local PNG, JPEG or WebP file." }];
    }
  }));
  return checks.flat();
}
