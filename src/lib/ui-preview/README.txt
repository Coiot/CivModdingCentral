UI Screen Helper
================

metadata.js defines the available screens, editable fields and state options.
screens.js builds a scene of native-pixel draw commands without browser APIs.
layout.js resolves stock positions, atlas crops and nine-part grid styles.
provenance.js lists source XML/Lua and the reconstruction's known limits.
../ui-preview-renderer loads textures and bitmap font metrics, then draws the
scene using Canvas2D. Browser fonts are not substituted for game text.

UnitFlagPreviewer.svelte owns editor state and uploaded object URLs.
UiGamePreview.svelte owns asset lifetimes, cancellation and failure recovery.
The public page is /ui-screen-viewer. The legacy /unit-flag-previewer URL still works.

Assets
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

Browser checks cover every offered state, native pixels at DPR 2, three game
resolutions, phone/tablet layout, uploads, reset, URL failure recovery and
keyboard tab navigation. Native references use Rebuilt with stock BNW assets;
they are not proof of retail-engine pixel identity. These are editable screen
snapshots, not a gameplay or 3D leader simulator.

Implementation verification
  Chromium and WebKit passed every offered state and the browser checks above.
  At native 1920x1080, fewer than 0.06% of pixels in each default screen differed
  by more than 10 channel levels between those browsers.
  Firefox 1538 could not launch in this macOS execution environment, in either
  headless or windowed mode (sandbox extension / graphics initialization errors).
  Firefox rendering remains unverified; this is not a recorded website failure.
