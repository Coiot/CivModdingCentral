# Civ icon rendering

The Icon Maker exports a single colored civilization icon as a 256 x 256 PNG with transparent margins. Resize the master when assembling an atlas; the separate DDS Converter handles DDS output.

The icon uses Civ Art Studio's crisp finish, even when restoring a session or comparison saved with alpha output, a legacy profile or a smaller tile size. Painted output keeps the sharp symbol fill, 86 px disk radius with subpixel antialiasing, original lighting alignment and 0.4625 bevel highlight opacity. Final resampling uses premultiplied Lanczos3 after a bounded Canvas prefilter. Browser and native rasterizers are not byte-identical.

Recent edits keeps up to five previous checkpoints for the current image. Each row describes only the changed properties. Color edits include the new swatch and hex value. Select a row, undo or redo to revisit a checkpoint; editing it discards the later branch.

Local research: `/Users/coiot/Sites/LandofSnows/Planning/CivIconRenderingStudy/Findings.txt`. Decomp references: `src/rendering/shaders/native/ui.slang` (`uiTexture`, `kindTexture`), `src/rendering/shaders/ui_common.slang`, `src/ui/render/scene_ui_renderer.cpp`, and `src/rendering/backends/vulkan/ui_layer.cpp`. Original layouts/scripts: installed `Assets/UI/IconSupport.lua` and `Assets/DLC/Expansion2/UI/InGame/Popups/ChooseArchaeologyPopup.xml`.

Run `node --test tests/civ-icon-rendering.test.js` and `node scripts/test-civ-icon-rendering.mjs`. The browser integration test uses a private profile/local server and synthetic source; it does not change an existing browser session. `CIV_ICON_BROWSER` can select a compatible Chromium executable.
