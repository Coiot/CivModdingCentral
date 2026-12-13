import { contrastRatio } from "../ui-preview/validation.js";
import { normalizeSearchText } from "./searchText.js";

export { contrastRatio };
export const minimumContrast = 3;
export const paletteGroups = ["Recommended", "Similar colors", "Complementary", "Randomized", "Civilizations", "Saved"];

const clamp = n => Math.min(100, Math.max(0, n));
const hue = n => ((n % 360) + 360) % 360;

export function colorValues(hex) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb.map(n => n / 255);
  const min = Math.min(r, g, b), max = Math.max(r, g, b);
  const delta = max - min;
  const h = !delta ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  const l = (max + min) / 2;
  const s = delta ? delta / (1 - Math.abs(2 * l - 1)) : 0;
  return { rgb, h: hue(h * 60), s: s * 100, l: l * 100 };
}

function hex(h, s, l) {
  l = clamp(l) / 100;
  const a = clamp(s) / 100 * Math.min(l, 1 - l);
  function channel(n) {
    const k = (n + hue(h) / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  }
  return "#" + channel(0) + channel(8) + channel(4);
}

// Keep the hue and saturation, moving just one unlocked color by the
// smallest whole lightness increment that brings the symbol into range.
export function improveContrast(primary, symbol, { lockPrimary, lockSymbol } = {}, target = minimumContrast) {
  if (contrastRatio(primary, symbol) >= target || (lockPrimary && lockSymbol)) return {primary, symbol};
  const p = colorValues(primary), s = colorValues(symbol);
  for (let step = 1; step <= 100; step++) {
    for (const sign of [1, -1]) {
      if (!lockSymbol) {
        const next = hex(s.h, s.s, s.l + step * sign);
        if (contrastRatio(primary, next) >= target) return {primary, symbol:next};
      }
      if (!lockPrimary) {
        const next = hex(p.h, p.s, p.l - step * sign);
        if (contrastRatio(next, symbol) >= target) return {primary:next, symbol};
      }
    }
  }
  return {primary, symbol};
}

export function filterCivilizations(presets, search) {
  const query = normalizeSearchText(search);
  return Object.values(presets)
    .filter(c => normalizeSearchText(c.civName + " " + c.leaderName).includes(query))
    .map(c => ({ label:c.civName, primary:c.primaryColor, symbol:c.iconColor }));
}

export function paletteKey({primary, symbol}) {
  return (primary + symbol).toLowerCase();
}

export function readPalettes(value) {
  if (!Array.isArray(value)) return [];
  const valid = hex => typeof hex === "string" && /^#[0-9a-f]{6}$/i.test(hex);
  const seen = new Set();
  return value.filter(item => {
    if (!valid(item?.primary) || !valid(item.symbol) || typeof item.label !== "string" || !item.label.trim()) return false;
    const key = paletteKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildPalettes(group, base, original, options = {}) {
  const {lockPrimary, lockSymbol, lockHue, lockSaturation, seed = 1, count = 8} = options;
  const {primary, symbol} = base;
  const p = colorValues(primary), s = colorValues(symbol);
  const suggestions = [];
  const shift = (c, h, sat, light) => hex(lockHue ? c.h : h, lockSaturation ? c.s : sat, light);
  function add(label, bg, fg, target = 0) {
    const pair = improveContrast(lockPrimary ? primary : bg, lockSymbol ? symbol : fg, options, target);
    suggestions.push({label, ...pair});
  }
  function variation(label, angle, contrast, saturation = 0) {
    const offset = (p.l <= s.l ? 1 : -1) * contrast;
    add(label, shift(p, p.h + angle, p.s + saturation, p.l - offset),
      shift(s, s.h - angle, s.s + saturation, s.l + offset), minimumContrast);
  }
  function complement(label, angle) {
    const dark = p.l <= s.l;
    const h = (p.s ? p.h : s.h) + angle;
    add(label, shift(p, h, Math.max(45, p.s), dark ? 28 : 82),
      shift(s, h + 180, Math.max(55, s.s), dark ? 82 : 28), minimumContrast);
  }

  if (group === "Recommended") {
    add("Original", original.primaryColor, original.iconColor);
    if (!lockPrimary && !lockSymbol) add("Reversed", symbol, primary);
    variation("Deep contrast", 8, 12, 6);
    variation("Soft tones", -10, -4, -16);
    complement("Complementary", 0);
    variation("Vivid", 22, 5, 12);
    variation("Muted", 3, 1, -24);
    // Derive a broader range of light and dark pairs from the selected
    // hues. Extra candidates fill gaps when color locks collapse variants.
    const root = p.s ? p.h : s.h;
    const accent = s.s ? s.h : root + 180;
    const dark = p.l <= s.l;
    const ground = (label, a, b, light, ink) => add(label,
      shift(p, a, Math.max(48, p.s), light),
      shift(s, b, Math.max(55, s.s), ink), 4.5);
    ground("Dark field", root, accent, 17, 85);
    ground("Light field", root, accent, 88, 18);
    ground("Single hue", root, root, dark ? 24 : 82, dark ? 88 : 24);
    ground("Split hues", root - 30, root + 120, dark ? 26 : 80, dark ? 83 : 20);
    ground("Triadic", root + 120, root - 120, dark ? 19 : 78, dark ? 80 : 22);
    ground("Adjacent hues", root + 32, root + 62, dark ? 30 : 87, dark ? 93 : 14);
    ground("Tinted", accent - 24, root, 90, 26);
    ground("Shaded", accent + 24, root, 12, 76);
    return readPalettes(suggestions).slice(0, 12);
  } else if (group === "Similar colors") {
    variation("Subtle", 0, -6);
    variation("Defined", 0, 6);
    variation("Soft", 0, -3, -14);
    variation("Bright", 0, 3, 14);
    variation("Adjacent I", 12, 4);
    variation("Adjacent II", -12, 4);
    variation("Adjacent III", -20, 2);
    variation("Adjacent IV", 20, 2);
  } else if (group === "Complementary") {
    for (const [i, angle] of [0, 15, -15, 30, -30, 45, -45, 90].entries()) {
      complement(i === 0 ? "Opposite hues" : "Variation " + i, angle);
    }
  } else if (group === "Randomized") {
    let value = seed;
    // Keep colors stable while the user edits positions or expands the grid.
    const random = () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < count; i++) {
      const dark = random() < .5;
      add("Variation " + (i + 1), shift(p, random() * 360, 36 + random() * 59, (dark ? 16 : 65) + random() * 24),
        shift(s, random() * 360, 36 + random() * 59, (dark ? 65 : 16) + random() * 24), minimumContrast);
    }
  }
  return readPalettes(suggestions);
}
