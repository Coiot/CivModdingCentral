Native UI preview backdrop references
====================================

Production files and URLs
  static/ui-preview/backdrops/frontend.png -> /ui-preview/backdrops/frontend.png
  static/ui-preview/backdrops/gameplay.png -> /ui-preview/backdrops/gameplay.png
  static/ui-preview/backdrops/gameplay-world.png and strategic.png are terrain
  captures. hud.png stores their common top bar and two minimaps. The helper
  draws these at native size while cropping the terrain for other displays.
  static/ui-preview/backdrops/provenance.json records hashes and capture results.

Scope
  These are native Rebuilt Metal captures using installed stock BNW resources,
  at 1920x1080, scale 1, native resolution, SDR. Retail pixel equivalence is
  unverified. UI controls were hidden for all terrain captures. Native world
  models and territorial borders remain.
  The gameplay image uses reveal-map (view only) and a fixed camera.
  Resources have not been verified against retail depot hashes. Runtime logs
  contained database and missing-world-asset warnings despite passing checks.
  Game artwork remains subject to its owner's rights; this is not a license.

Observed results
  backdrop_frontend.civ5test: exit 0, 5 checks, 0 failures, frame 465.
  backdrop_gameplay_final.civ5test: exit 0, 12 checks, 0 failures, frame 846.
  backdrop_layers.civ5test: exit 0, 6 checks, 0 failures, frame 1030.
  All completed before the deadline and were visually inspected.
  Earlier gameplay attempts are not accepted references: one retained the
  selection glow; another let corner-hover edge scrolling move the camera.
  The bundled gameplay hash identifies only the final accepted frame.

Layout selection
  CIV5_UI_ASSETS=resolution with AutoUIAssets=1 selects full-size layouts at
  1080p (SmallUIAssets=0). This differs from CIV5_UI_ASSETS=linux, the original
  Linux port's always-small automatic layouts. Rebuilt's 1050-pixel threshold
  is assumed, not a verified retail macOS rule. There is no "auto" value for
  CIV5_UI_ASSETS; AutoUIAssets is a separate native setting.

Reproduction prerequisites (manual, opt-in; never part of a site build)
  Use an already-built Apple Silicon Rebuilt executable and matching BNW
  dylib, plus legally installed game resources. Do not build or alter Rebuilt.
  Set CIV5_GAME and CIV5_CORE to absolute paths to those files. Set STOCK_GAME
  to the absolute path of a private
  resource-only tree with layout STOCK_GAME/Assets/Assets/DLC. The outer
  Assets directory corresponds to the installed bundle's Contents/Assets.
  On macOS link STOCK_GAME/Info.plist to the installed Contents/Info.plist.
  Link the other installed resource entries into this tree without editing
  the originals. Keep Assets/DLC a real private directory and link only:
    DLC_01 through DLC_07, DLC_Deluxe, DLC_SP_Maps, DLC_SP_Maps_2,
    DLC_SP_Maps_3, Expansion, Expansion2, Shared.
  Do not link custom DLC or UI skins. The source installation used here also
  contained Potala_Wonder_Test_Art, Tibetan_Wonder_Art and UI_CBRXModManager;
  all three were excluded. Disabling user mods alone does not exclude them.
  Confirm packages=14 and UI skin Expansion2 in the resulting log.
  Do not point at the owner's user profile. Use one sequential hidden run
  at a time; no performance claims are supported by these functional checks.

Bounded capture command (run from CMC root, once per fixture)
  Set FIXTURE to backdrop_frontend, backdrop_gameplay_final or backdrop_layers.
  For comparisons, use references/<screen-id> from the references subdirectory.
  Each starts an isolated session. For example, references/wonder-completion
  advances the first turn so Rebuilt displays the full wonder popup. The command
  below needs a shell, Python 3 and native GUI execution permission. All
  generated files stay in a new scratch directory. Cleanup targets only the
  process group created by this invocation. Keep run.log even on failure.

  (
    set -eu
    : "${CIV5_GAME:?Set the existing executable path}"
    : "${CIV5_CORE:?Set its matching BNW library path}"
    : "${STOCK_GAME:?Set the filtered private resource tree}"
    : "${FIXTURE:?Choose a fixture basename}"
    SCRIPT="$PWD/scripts/ui-preview-backdrops/$FIXTURE.civ5test"
    PYTHON=$(command -v python3)
    OUT=$(mktemp -d "${TMPDIR:-/tmp}/cmc-ui-backdrop.XXXXXX")
    mkdir -p "$OUT/home" "$OUT/cache" "$OUT/tmp" "$OUT/user" "$OUT/shots"
    printf 'Capture output: %s\n' "$OUT"
    cd "$OUT"
    env -i PATH=/usr/bin:/bin HOME="$OUT/home" TMPDIR="$OUT/tmp" \
      XDG_CACHE_HOME="$OUT/cache" CIV5_TEST=1 CIV5_RENDERER=metal \
      CIV5_UI_SCALE=1 CIV5_UI_ASSETS=resolution CIV5_UPSCALER=native \
      CIV5_HDR=0 CIV5_STOCK_MOD_FOLDERS=0 CIV5_BUNDLED_MODS=0 \
      CIV5_WORKSHOP_DOWNLOADS=0 CIV5_STEAM=0 CIV5_REBUILT_BRANDING=0 \
      CIV5_SETUP_FIT=0 CIV5_METAL_PIPELINE_CACHE="$OUT/cache/metal" \
      CIV5_UI_TEST="$SCRIPT" CIV5_UI_TEST_SHOTS="$OUT/shots" \
      "$PYTHON" -c '
import os, signal, subprocess, sys
p = subprocess.Popen(sys.argv[1:], stdin=subprocess.DEVNULL, start_new_session=True)
try:
    result = p.wait(timeout=300)
except subprocess.TimeoutExpired:
    result = 124
finally:
    try:
        os.killpg(p.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    p.wait()
sys.exit(result)
  ' "$CIV5_GAME" --game-root "$STOCK_GAME" --core-library "$CIV5_CORE" \
      --user-root "$OUT/user" --language en_US --resolution 1920x1080 \
      --windowed --hidden --no-intro --clean --frames 12000 \
      >"$OUT/run.log" 2>&1
  )

Acceptance and publication
  Require exit 0, ui-test: passed, zero failed checks, saved screenshots and
  matching settings. Inspect the full image: no HUD, labels, banners, flags,
  tooltips or selection glow may remain. Gameplay camera-still checks must
  pass. Keep the original TGA and full local log; do not bundle personal paths.
  Convert accepted output without cropping or rescaling:
    sips -s format png INPUT.tga --out OUTPUT.png
  Frontend input: backdrop_frontend-frontend-clean.tga
  Gameplay input: backdrop_gameplay_final-gameplay-clean-revealed.tga
  Update the production PNG and its SHA-256 in provenance.json together.
  For backdrop_layers, inspect gameplay-world and strategic-world for clean
  terrain, plus gameplay-hud and strategic for just the top bar and minimap.
  From CMC root, extract the two terrain files and the native HUD atlas with
    node scripts/ui-preview-backdrops/extract-layers.mjs /path/to/shots
  The extractor reads the four matching TGAs and copies the changed edge
  pixels between the visible and hidden HUD frames. Review hud.png on a
  contrasting background. The strategic-all and strategic-resources captures
  verify tile positions and icon sizes. The references/ captures are for
  visual comparisons only. Keep these out of the production asset bundle.
  Matching settings reproduce the procedure, not guaranteed identical pixels
  across binary revisions, GPU/driver versions or animation timing.
