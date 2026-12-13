import { layoutBitmapText } from "../ui-preview-renderer/text.js";
import { STOCK_TEXT_MANIFEST } from "./text-metrics.js";

export const BEIGE = "#ffffc8";
export const clamp = (value, low, high) => Math.max(low, Math.min(high, Number(value) || 0));
export const plainText = value => String(value ?? "").replaceAll("[NEWLINE]", "\n").replace(/\[(?:ENDCOLOR|COLOR_[^\]]+)\]/g, "");

export function measureStockText(text, font = "TwCenMT18", fontSize) {
  const size = Number(font.replace("TwCenMT", "")) || 18;
  return layoutBitmapText(String(text ?? ""), font, { manifest: STOCK_TEXT_MANIFEST }).width * (fontSize || size) / size;
}

// Resolved Styles.xml -> Styles_Expansion1.xml -> Styles_Expansion2.xml.
// Each part is [source x, source y, source width, source height].
export const GRID_STYLES = {
  detail: { texture: "Grid9DetailFive140.dds", parts: [[0,0,74,60],[70,0,1,60],[70,0,74,60],[0,70,74,1],[70,70,1,1],[70,70,74,1],[0,90,74,50],[70,70,1,70],[70,90,74,50]] },
  detailSix: { texture: "Grid9DetailSix140.dds", parts: [[0,0,74,70],[70,0,1,70],[70,0,74,70],[0,70,74,1],[70,70,1,1],[70,70,74,1],[0,70,74,70],[70,70,1,70],[70,70,74,70]] },
  secondary: { texture: "Grid9Detail48Black.dds", parts: [[0,0,15,15],[24,0,1,15],[33,0,15,15],[0,15,15,1],[24,24,1,1],[33,15,15,1],[0,33,15,15],[24,33,1,15],[33,33,15,15]] },
  frame: { texture: "Grid9Frame8.dds", parts: [[0,0,16,16],[16,0,13,16],[29,0,16,16],[0,16,16,1],[16,16,13,1],[29,16,16,1],[0,29,16,16],[16,29,13,16],[29,29,16,16]] },
};
const regular = (texture, edge, center) => ({ texture, parts: [0,1,2].flatMap(row => [0,1,2].map(col => [col === 0 ? 0 : col === 1 ? edge : edge + center, row === 0 ? 0 : row === 1 ? edge : edge + center, col === 1 ? center : edge, row === 1 ? center : edge])) });
Object.assign(GRID_STYLES, {
  black: regular("Grid9BlackIndent8.dds", 8, 28),
  button: regular("Grid9Frame27.dds", 10, 7),
  baseButton: regular("Grid9FrameButtons.dds", 8, 28),
  diploButton: regular("Grid9DarkBlue8Button.dds", 8, 28),
  turns: regular("Grid9FrameTurns.dds", 4, 19),
  hover: regular("Grid9FrameTurnsHL.dds", 4, 19),
});

GRID_STYLES.detailThree = { ...GRID_STYLES.detailSix, texture: "Grid9DetailThree140.dds" };
GRID_STYLES.baseButton2 = { ...GRID_STYLES.baseButton, texture: "Grid9FrameButtons2.dds" };

export function createLayout(width, height, assets = {}) {
  const commands = [];
  const measure = (text, font) => {
    const size = Number(font.replace("TwCenMT", "")) || 18;
    const value = assets.measureText?.(text, font, size);
    return Number.isFinite(value) ? value : measureStockText(text, font, size);
  };
  const push = (type, id, x, y, w, h, extra = {}) => {
    const command = { type, id, x, y, width: w, height: h, ...extra };
    commands.push(command);
    return command;
  };
  const image = (id, texture, x, y, w, h, extra) => push("image", id, x, y, w, h, { texture, ...extra });
  const rect = (id, color, x, y, w, h, extra) => push("rect", id, x, y, w, h, { color, ...extra });
  const label = (id, text, x, y, w, fontSize = 18, extra = {}) => {
    const font = `TwCenMT${fontSize}`;
    const options = { wrapWidth: extra.wrap ? w : undefined, leadingOffset: extra.leadingOffset, lineHeight: extra.lineHeight, fontStyle: extra.fontStyle || "Shadow", truncateWidth: extra.truncateWidth };
    const measured = assets.layoutText?.(String(text ?? ""), font, options);
    const fallback = measured?.height > 0 ? measured : layoutBitmapText(String(text ?? ""), font, { ...options, manifest: STOCK_TEXT_MANIFEST });
    return push("text", id, x, y, w, extra.height ?? fallback.height, {
      text: String(text ?? ""), font, fontSize, color: BEIGE, align: "left", verticalAlign: "top",
      fontStyle: "Shadow", wrap: false, accessibleLabel: plainText(text), ...extra,
    });
  };
  const grid = (id, style, x, y, w, h, extra = {}) => {
    const { texture, parts } = GRID_STYLES[style];
    // Stock grids allow distinct corner/edge sizes (not a contiguous 3x3 atlas).
    const left = Math.min(parts[0][2], w / 2), right = Math.min(parts[2][2], w / 2);
    const xs = [x, x + left, x + w - right], widths = [left, Math.max(0, w-left-right), right];
    for (let i = 0; i < 9; i++) {
      const [sx, sy, sw, sh] = parts[i], col = i % 3, row = Math.floor(i / 3);
      const top = Math.min(parts[col][3], h / 2), bottom = Math.min(parts[6+col][3], h / 2);
      const dy = row === 0 ? y : row === 1 ? y+top : y+h-bottom;
      const dh = row === 0 ? top : row === 1 ? Math.max(0,h-top-bottom) : bottom;
      image(`${id}.${i}`, texture, xs[col], dy, widths[col], dh, { sourceRect: { x: sx, y: sy, width: sw, height: sh }, ...extra });
    }
  };
  const button = (id, text, x, y, w, h = 32, style = "button", extra = {}) => {
    grid(id, style, x, y, w, h, extra);
    label(`${id}.label`, text, x+6, y+(h-18)/2-1, w-12, 18, { align: "center", ...extra });
  };
  const atlas = (id, texture, index, columns, size, x, y, url = "", extra = {}) => image(id, texture, x, y, size, size, {
    ...(url ? { url } : { sourceRect: { x: index % columns * size, y: Math.floor(index / columns) * size, width: size, height: size } }), ...extra,
  });
  return { commands, width, height, assets, measure, image, rect, label, grid, button, atlas };
}
