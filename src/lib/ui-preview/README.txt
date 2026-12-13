UI Screen Helper
================

metadata.js defines the available screens, editable fields and state options.
screens.js builds a scene of native-pixel draw commands without browser APIs.
layout.js resolves stock positions, atlas crops and nine-part grid styles.
provenance.js lists source XML/Lua and the reconstruction's known limits.
../ui-preview-renderer loads textures and bitmap font metrics, then draws the
scene using Canvas2D. Browser fonts are not substituted for game text.

The 17 screens use the stock BNW files and Civ 5 Rebuilt sources listed in
provenance.js. Paths under src/ refer to Rebuilt. additional-screens.js draws
the HUD, notifications, strategic view and MPList. reference-panels.js draws
the Civilopedia, tech tree and production drawer. reference-popups.js draws
the policy, religion and wonder popups. advanced-setup.js draws the leader
dropdown. Scenes show editable snapshots with representative game data.

civ-icons.js selects the stock painted atlas for default player colors.
Changing player colors or the alpha uses IconSupport.lua's background and
tinted alpha layers. A painted replacement keeps its original RGB. Static
diplomacy uses the alpha slot for custom icons. Its 1600x900 DDS dimensions
come from the converter's diplo-wide preset, independent of viewport size.
UnitFlagPreviewer.svelte owns the workspace. project.js manages shared fields,
screen overrides, undo and redo. drafts.js uses IndexedDB for the last draft
and named presets, including uploaded data URLs. Remote images retain their URLs.
UiGamePreview.svelte owns rendering, pan, zoom and cancellation. shared-assets.js
shares decoded textures across cards. validation.js checks layouts and images.
The public page is /ui-screen-viewer. The legacy /unit-flag-previewer URL still works.

Assets
  python3 scripts/build-ui-preview-presets.py --assets <game-assets-directory>
  python3 scripts/build-ui-preview-reference-data.py --assets <game-assets-directory>
  npm run build:ui-preview-assets
  python3 scripts/extract-ui-preview-assets.py --check
  python3 scripts/extract-ui-preview-assets.test.py
  See static/ui-preview/README.txt for extraction inputs and provenance.
  Fixed backdrop capture fixtures are in scripts/ui-preview-backdrops.

Checks
  npm test
  npm run dev -- --host 127.0.0.1 --port 5177
  npm run test:ui-preview

The optional browser check requires Playwright and its Chromium, Firefox and
WebKit binaries. UI_PREVIEW_PLAYWRIGHT_PATH may point to an existing installed
package; UI_PREVIEW_BASE_URL overrides the default http://127.0.0.1:5177.
UI_PREVIEW_BROWSERS is a comma-separated subset; UI_PREVIEW_SHOTS overrides
the default /tmp/cmc-ui-preview-checks screenshot output directory.
UI_PREVIEW_HEADED=1 runs a visible browser for startup diagnostics.

Browser checks cover every offered state, native pixels at DPR 2, resolution
changes, phone/tablet layouts, artwork, local storage, keyboard navigation
and image failure recovery. These are editable previews. Retail-engine pixel
identity, gameplay logic and live 3D scenes are outside their scope.
