CMC stock BNW UI asset extraction
================================

Regenerate from the installed game (read-only inputs):
  python3 scripts/extract-ui-preview-assets.py

Validate sources, outputs and references without writing:
  python3 scripts/extract-ui-preview-assets.py --check

Run dependency-free decoder tests:
  python3 scripts/extract-ui-preview-assets.test.py

--assets and --rebuilt override input roots. --texture NAME.dds adds an
explicit dynamic resource. scripts/ui-preview-textures.txt lists the additional
stock DDS pages used by the Rebuilt-based screens. Their XML/Lua and native
sources are listed in src/lib/ui-preview/provenance.js. For world and HUD
captures see scripts/ui-preview-backdrops/README.txt.
The script only writes under static/ui-preview.
It does not install packages, build Rebuilt, or write to the game install.
Only assets you are authorized to use should be distributed. These are
extracted game resources, not original CMC artwork or redistribution grants.

Browser API: /ui-preview/manifest.json, schemaVersion 1.

textures: keyed by lowercase DDS basename (strip folders and normalize case).
  url, outputPath, sha256 (PNG), width, height, source, dependencies.
  Firaxis palettes are reconstructed at logical dimensions, using their
  -index sibling. dependencies records the index file's complete provenance.
  PNGs are top-left-origin, level-zero, straight-alpha RGBA. A8 pages have
  white RGB for tinting. Standard GPU DXT1/3/5 decoding is used, not the
  original engine's buggy CPU DXT conversion. FIC placeholders are rejected.

fonts: keyed by lowercase font name without .ggxml; url points to metrics.
  Metrics include raw ascent/descent, ascentAdjustment, effectiveAscent,
  lineHeight, leading, spacing, pages, styles and glyphs keyed by codepoint.
  sourceRect and quad are [x,y,width,height] pixels. Quad is relative to the
  pen and line top. Advance is a+b+c; space has zero-size geometry. Styles
  list page names base-first; draw effects last-to-first, then base.

screens: canonical names, effective xml/lua resources and dependencies.
  LoadScreen.xml is explicitly BNW. UnitFlagManager.xml remains base, with
  BNW Lua. sources preserves XML/Lua/style files and records candidate layers.
  styles exports complete selected style trees, including nine-slice and
  state offsets; only the selected screens' dependency closure is decoded.

defaults.ethiopia: stock database-input rows, not user/mod database caches.
  dawnOfMan and mapImage: texture/url/dimensions/provenance.
  leaderPortrait, civIcon, civAlphaIcon, unitPortrait, buildingPortrait,
  workerPortrait, unitFlagIcon, workerFlagIcon: atlas, portraitIndex and
  sizes["64"] etc. Each size includes texture, url, size, textureOffset [x,y]
  and sourceRect [x,y,width,height]. All declared sizes are extracted.
  workerFlag/militaryFlag: base/mask filenames, selected icon and offset.
  dawnText: installed English text, preserving native [NEWLINE] markup.
  colors.primary/secondary: exact normalized player-color values.
  leaderScene includes the stock 1600x900 Haile_Selassie.dds fallback explicitly
  named by the effective BNW LeaderScene XML, plus texture and XML provenance.
  It is a static scene image, not an enlarged leader-atlas portrait.

icons (also iconFontMapping): ICON_* -> {font, ch, codepoint, source}.
colors: UI and gameplay color names -> normalized RGBA arrays.
colorSets: raw named UI layer-color declarations.
iconAtlases: selected database atlases with cell sizes, rows and columns.

Provenance paths are relative: source.path and archives keys are relative to
the configured installed Assets root; references paths to the Rebuilt root;
outputPath and generator.path to CMC. No personal absolute paths are bundled.
Each source payload and used full FPK archive has SHA-256 provenance. There
are no timestamps, so identical inputs and script produce identical output.

Resolution profile: Rebuilt's base archive mount order, official package
root/Common/Gameplay FPK lists in package order, then stock loose UI skin
layers (base, shared/DLC, Gods & Kings, Brave New World). Custom DLC, scenarios,
tablet skins, Resource/Overrides, mods and DX9_LOW are excluded deliberately.
Lua comments are excluded from dependency scanning. Missing resources are
reported in manifest.missing and make extraction fail; nothing is substituted.
This is a selected-screen preview profile, not a full game database/runtime.

Rebuilt's installed build/tools executables were inspected read-only. The
texconv source rejects Firaxis palettes and cannot write PNG, so extraction
uses its documented format rules and a local standard-library decoder.
