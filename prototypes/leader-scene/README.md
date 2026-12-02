# Civilization V leader scenes

The viewer covers all 43 playable leaders from the base game, expansions, and official civilization DLC. Select a leader to open their diplomacy scene at its authored camera position. Each selection has its own URL and loads only that scene’s assets. Drag to orbit, scroll to zoom, or right drag to pan. Select **Free camera** to look around by dragging and move with WASD and Q/E. On touchscreens, drag to orbit, pinch to zoom, or slide two fingers to pan. In free camera, drag to look, slide two fingers to move across the scene, and pinch to move forward or back. **Reset view** restores the opening shot. The idle animation and scenery can be toggled independently.

## Run on macOS

The exporter uses the installed Civ V game assets, a sibling Civ5 Rebuilt checkout with the native libraries built under `build/macos-o2`, Clang, Python with Pillow, and npm. The first build fetches Three.js. To override the default game or Rebuilt directories, pass `--assets` or `--rebuilt` to the build script.

From the CMC repository root, run

```sh
python3 prototypes/leader-scene/build.py
python3 -m http.server 5212 --bind 127.0.0.1 --directory .cache/leader-scene/site
```

Open [the local preview](http://127.0.0.1:5212/). The build writes the extracted assets and browser bundle to the ignored `.cache/leader-scene` directory. To rebuild only selected scenes in that directory, pass their URL IDs, for example `--leaders gandhi enrico-dandolo`.

Scenes use the game's neutral animations, light rigs, environment maps and color grading. Supported scenery includes layered skies, fog, light shafts and waves. The viewer approximates skin, fur, and water materials. Fire particles, heat distortion, dynamic shadows, planar reflections and depth of field still differ from Civ5 Rebuilt.
