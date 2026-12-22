import { MAX_IMAGE_PIXELS, MAX_BUNDLE_PIXELS } from "./ddsInput.js";
import { SCREEN_PRESETS, SV_PRESETS } from "./ddsPresets.js";

const iconSizes = [256, 128, 80, 64, 45];
const common = [...iconSizes, 32];
const classes = [
  {id: "buildings", label: "Buildings", sizes: iconSizes},
  {id: "units", label: "Units", sizes: iconSizes},
  {id: "civs", label: "Civilizations", sizes: common},
  {id: "leaders", label: "Leaders", sizes: [256, 128, 64]},
  {id: "techs", label: "Technologies", sizes: [256, 214, 128, 80, 64, 45]},
  {id: "resources", label: "Resources", sizes: [256, 80, 64, 45]},
];
const atlas = { cell: 256, suffix: "IconAtlas", token: "ICON_ATLAS" };
const alpha = { group: "Alpha masks", suffix: "AlphaAtlas", token: "ALPHA_ATLAS" };
export const workflows = {
  screen: { label: "Screen / Splash", group: "Screens", presets: SCREEN_PRESETS, field: "Screen type", native: true,
    description: "Use the exact PNG dimensions for this screen, regardless of display resolution." },
  icon_bundle: { ...atlas, label: "Icon Atlas Bundle", group: "Icons & atlases", field: "Atlas preset",
    presets: [{id: "mixed-core", label: "All", sizes: common}, ...classes], options: [16,22,24,32,45,48,64,80,128,214,256],
    description: "One sheet of 256 px icons. Choose the sizes to generate for the entire grid." },
  icon_sheet: { ...atlas, label: "Single icon → size set", group: "Icons & atlases", field: "Icon class", presets: classes, native: true, single: true,
    description: "Turn one 256 × 256 icon into all the sizes used by this class." },
  unit_alpha_bundle: { ...alpha, label: "Unit Flags", cell: 32, options: [32],
    description: "Use a transparent 32 × 32 PNG for one flag or a 64 × 32 sheet for two." },
  civ_alpha_bundle: { ...alpha, label: "Civ Icon Alpha Atlas", cell: 256, options: [24,32,48,64,128,256], minimum: 2,
    description: "Civilization alphas with transparent backgrounds. Use 256 px cells and at least two sizes." },
  religion_alpha_bundle: { ...alpha, label: "Religion Alpha Atlas", cell: 128, options: [16,24,32,48,64,80,128], minimum: 2,
    description: "Religion symbols with transparent backgrounds. Use 128 px cells and at least two sizes." },
  sv: { label: "Strategic View (SV)", group: "Strategic view", field: "SV type", presets: SV_PRESETS, native: true,
    description: "Map symbols for units, improvements or resources. Includes mipmaps." },
  unit: { label: "Unit Texture", group: "Textures", description: "DXT3 for unit model textures." },
  terrain: { label: "Terrain Texture", group: "Textures", description: "Use DXT1 for hard edges or DXT5 for gradual transparency." },
  ui: { label: "UI Texture", group: "Textures", description: "DXT3 for interface elements such as buttons, frames and panels." },
};
export const workflowGroups = [...new Set(Object.values(workflows).map(w => w.group))];

const validCount = n => Number.isInteger(n) && n >= 1 && n <= 64;
export function settingsFor(workflow, saved = {}) {
  if (!Object.hasOwn(workflows, workflow)) workflow = "icon_bundle";
  const spec = workflows[workflow];
  const preset = spec.presets?.find(p => p.id === saved?.preset) ?? spec.presets?.[0];
  const initial = workflow === "icon_bundle" ? 2 : 1;
  const count = n => spec.single ? 1 : validCount(n) ? n : initial;
  const chosen = !spec.single && Array.isArray(saved?.sizes) ? saved.sizes : preset?.sizes ?? spec.options;
  const sizes = spec.options?.length === 1 ? spec.options : (spec.options || preset?.sizes || []).filter(n => chosen.includes(n));
  return { workflow, preset: preset?.id, cols: count(saved?.cols), rows: count(saved?.rows), sizes,
    ...(workflow === "unit_alpha_bundle" ? { atlasNaming: saved?.atlasNaming === true } : {}),
    compression: workflow === "terrain" ? (saved?.compression === "DXT5" ? "DXT5" : "DXT1") : "DXT3" };
}

export function initialSettings(prefs, search = "") {
  const params = new URLSearchParams(search);
  const requested = params.get("workflow");
  if (Object.hasOwn(workflows, requested)) {
    const saved = prefs?.byWorkflow?.[requested];
    const preset = params.get("preset");
    if (workflows[requested].presets?.some(option => option.id === preset) && preset !== saved?.preset) {
      return settingsFor(requested, {...saved, preset, sizes: undefined});
    }
    return settingsFor(requested, saved);
  }
  const workflow = prefs?.workflow;
  const stored = prefs?.byWorkflow?.[workflow];
  return settingsFor(workflow, stored ?? { preset: prefs?.selectedAtlasPresetId, rows: prefs?.atlasRows, cols: prefs?.atlasCols,
    sizes: prefs?.atlasSelectedSizes });
}

const generatedSuffix = /[ _-]+(?:icon[ _-]?atlas|alpha[ _-]?atlas|(?:unit|resource|improvement)sv)(?:[_-]\d+)?$/i;

export function sourceName(filename, workflow) {
  const stem = filename.replace(/\.png$/i, "");
  return (workflow === "unit_alpha_bundle" ? stem : stem.replace(generatedSuffix, "")) || "Texture";
}

export function suggestedSettings(info, settings) {
  if (!info) return [];
  const {width, height} = info;
  const choices = [];
  function add(workflow, label, patch) {
    if (workflow === settings.workflow && Object.entries(patch).every(([k, v]) => settings[k] === v)) return;
    choices.push({ workflow, label, ...patch });
  }
  for (const p of SCREEN_PRESETS) {
    if (width === p.width && height === p.height) add("screen", p.label, {preset: p.id});
  }
  const grid = id => {
    const { cell, label } = workflows[id];
    const cols = width / cell, rows = height / cell;
    if (validCount(cols) && validCount(rows)) add(id, cols + " × " + rows + " " + label, {cols, rows});
  };
  if (workflows[settings.workflow].group === alpha.group) grid(settings.workflow);
  grid("icon_bundle");
  if (settings.workflow !== "unit_alpha_bundle" && Math.min(width, height) === 32 && Math.max(width, height) <= 64) grid("unit_alpha_bundle");
  if (width === height) {
    if (width === 256) {
      add("icon_sheet", "Single icon", {});
      if (settings.workflow !== "civ_alpha_bundle") grid("civ_alpha_bundle");
    }
    if (width === 128 && settings.workflow !== "religion_alpha_bundle") grid("religion_alpha_bundle");
    for (const p of SV_PRESETS) if (width === p.size) add("sv", p.label, {preset: p.id});
  }
  return choices.sort((a,b) => Number(b.workflow === settings.workflow) - Number(a.workflow === settings.workflow));
}

export function gallerySettings(entry) {
  const list = suggestedSettings(entry, settingsFor("ui"));
  if (entry.category === "Leader scenes") return {workflow:"screen", preset:"diplo-wide", label:"Leaderscene"};
  // Some stock civilization maps are 360 × 410. Keep the converter's fixed input size.
  if (entry.group === "Civilization maps") return {workflow:"screen", preset:"map-load", label:"Map"};
  if (entry.category === "Alpha masks") {
    const workflow = entry.group === "Civilization emblems" ? "civ_alpha_bundle" : "unit_alpha_bundle";
    return {workflow, label:workflows[workflow].label, cols:1, rows:1};
  }
  if (entry.group?.startsWith("Strategic map")) {
    const id = {"Strategic map · Units":"unit-sv","Strategic map · Resources":"resource-sv","Strategic map · Improvements":"improvement-sv"}[entry.group];
    return list.find(c => c.workflow === "sv" && c.preset === id);
  }
  if (entry.category === "Icons") {
    const preset = {Civilizations:"civs", Leaders:"leaders", Technologies:"techs", Resources:"resources", Buildings:"buildings"}[entry.group]
      || (entry.section === "Units" ? "units" : "mixed-core");
    return {workflow:"icon_bundle", preset, cols:1, rows:1, label: "Icon Atlas Bundle"};
  }
  return list.find(c => c.workflow === "screen") ?? (entry.category === "Interface" ? {workflow:"ui",label:"UI Texture"} : null);
}

const svNames = {"unit-sv":"Unit", "resource-sv":"Resource", "improvement-sv":"Improvement"};
export function planExport({settings, name, info}, encoder) {
  const {workflow, cols, rows, sizes, compression} = settings;
  const unitFlag = workflow === "unit_alpha_bundle";
  const useExportName = unitFlag && !settings.atlasNaming;
  const spec = workflows[workflow];
  const preset = spec.presets?.find(p => p.id === settings.preset);
  const grid = spec.cell ? {cols, rows, cellSize: spec.cell} : null;
  const validGrid = !grid || (validCount(cols) && validCount(rows));
  const sv = workflow === "sv" ? svNames[preset.id] : "";
  const expected = grid ? (validGrid ? {width: cols * spec.cell, height: rows * spec.cell} : null)
    : sv ? {width: preset.size, height: preset.size} : workflow === "screen" ? preset : null;
  const mismatch = Boolean(info && expected && (info.width !== expected.width || info.height !== expected.height));
  const native = spec.native || encoder !== "fallback";
  const format = (native && grid) || spec.native ? "RGBA8" : compression;
  const outputs = sv ? [preset.size] : grid ? (validGrid ? sizes : []) : [null];
  const atlasStem = unitFlag ? name.replace(generatedSuffix, "") || name : name;
  const token = atlasStem.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const prefix = token.split("_").map(word => word.slice(0,1) + word.slice(1).toLowerCase()).join("_");
  const base = name.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
  const suffix = sv ? sv+"SV" : spec.suffix;
  const atlasName = suffix && token ? token + "_" + (sv ? sv.toUpperCase()+"_SV_ATLAS" : spec.token) : "";
  const pad = v => format === "RGBA8" ? v : Math.ceil(v / 4) * 4;
  const files = outputs.map(size => {
    const width = size ? size * (grid ? cols : 1) : info?.width || expected?.width;
    const height = size ? size * (grid ? rows : 1) : info?.height || expected?.height;
    const filename = !token ? "" : size && !useExportName ? [prefix,suffix,size].join("_")+".dds" : base+".dds";
    return { size, filename, width: width && pad(width), height: height && pad(height),
      padded: Boolean(width && (pad(width) !== width || pad(height) !== height)) };
  });
  const sqlRows = atlasName ? files.map(f => ({ atlas: atlasName, iconSize:f.size, filename:f.filename,
    iconsPerRow:grid ? cols : 1, iconsPerColumn:grid ? rows : 1 })) : [];
  const pixels = files.map(f => (f.width || 0) * (f.height || 0));
  const issues = [];
  if (!validGrid) issues.push("Enter whole grid dimensions from 1 to 64.");
  if (expected && expected.width * expected.height > MAX_IMAGE_PIXELS) issues.push("Reduce the grid to fit the 32 megapixel input limit.");
  if (mismatch) issues.push("This preset needs " + dimensions(expected) + " px. Your PNG is " + dimensions(info) + " px. Change settings or replace the PNG.");
  if (validGrid && files.length < (spec.minimum || 1)) issues.push(spec.minimum ? "Select at least two icon sizes." : "Select at least one icon size.");
  if (pixels.some(n => n > MAX_IMAGE_PIXELS) || pixels.reduce((a,b) => a+b,0) > MAX_BUNDLE_PIXELS) issues.push("Reduce the grid or number of sizes to fit the output pixel limit.");
  if (info && !token) issues.push("Use at least one letter A–Z or number in the export name.");
  const serviceIssue = encoder === "checking" ? "Checking the encoder…" : encoder === "failed" ? "Couldn’t reach the converter. Check the connection and retry."
    : spec.native && encoder !== "native" ? "This workflow needs the native encoder. Reconnect to convert." : "";
  const filename = !token ? "" : files.length > 1 ? prefix+"_"+suffix+"_bundle.zip" : files[0]?.filename;
  return {spec, preset, expected, grid, validGrid, mismatch, native, format, files, filename, useExportName, base, prefix, suffix, atlasName, sqlRows,
    issues, serviceIssue, padded: files.some(f => f.padded), mipmaps: Boolean(sv), mipLevels: sv ? Math.floor(Math.log2(preset.size)) + 1 : 1};
}

export const dimensions = ({width,height}) => width + " × " + height;
export const bytes = n => n < 1024 ? n+" B" : n < 1048576 ? (n/1024).toFixed(1)+" KB" : (n/1048576).toFixed(2)+" MB";
