// IconSupport.lua uses the painted atlas for the default player colors, and a
// background plus the civilization's alpha atlas for a different palette.
// A user-supplied full-color image is already painted. Keep it intact.
export function civIconMode(data, defaults) {
  if (data.iconUrl && data.iconUrl !== defaults.iconUrl) return "custom";
  if (data.primaryColor !== defaults.primaryColor || data.iconColor !== defaults.iconColor ||
      data.alphaIconUrl !== defaults.alphaIconUrl || data.iconUrl !== defaults.iconUrl) return "composite";
  return "stock";
}

// CivIconBGSizes.dds offsets and the matching AlphaIconAtlas sizes.
const cells = { 32: [0, 24], 45: [32, 32], 64: [77, 48], 80: [141, 64] };

export function emblem(l, id, x, y, size, d, shadow = false) {
  const sizes = l.assets.manifest?.defaults?.ethiopia?.civAlphaIcon?.sizes;
  const native = [16, 24, 32, 48, 64, 128].find(n => n >= size) ?? 128;
  const cell = sizes?.[native];
  const [sx, sy, width, height] = cell?.sourceRect ?? [4 * native, 0, native, native];
  const source = d.alphaIconUrl
    ? { url: d.alphaIconUrl, alphaMask: true }
    : { sourceRect: { x: sx, y: sy, width, height } };
  return l.image(id, cell?.texture || "CivSymbolsWhite" + native + "_Expansion.dds", x, y, size, size, {
    ...source, tint: shadow ? "#00000080" : d.iconColor,
    imageField: "alphaIconUrl", ...(!shadow && { accessibleLabel: d.civName }),
  });
}

export function compositeFrame(size) {
  // Larger Civilopedia slots scale the largest background cell.
  const cellSize = cells[size] ? size : 80;
  const [offset, nativeSize] = cells[cellSize];
  const symbolSize = Math.round(nativeSize * size / cellSize);
  const inset = Math.round((size - symbolSize) / 2);
  return {cellSize, offset, symbolSize, inset};
}

export function compositeIcon(l, id, x, y, size, d, diplomacy = false) {
  const {cellSize, offset, symbolSize, inset} = compositeFrame(size);
  l.image(diplomacy ? "CivIconBG" : id + ".Background", "CivIconBGSizes.dds", x, y, size, size, {
    sourceRect: { x: offset, y: 0, width: cellSize, height: cellSize },
    tint: d.primaryColor,
  });
  emblem(l, diplomacy ? "CivIconShadow" : id + ".Shadow", x + inset + 1, y + inset + 1, symbolSize, d, true);
  return emblem(l, id, x + inset, y + inset, symbolSize, d);
}
