# Civ Modding Central

Svelte + Vite static site for Civilization map visualization, designed for Netlify.

## Run locally

```bash
npm install
npm run dev
```

### Game Art Gallery

The Art & UI directory links to `/game-art-gallery`. The repository stores the gallery index, images, thumbnails and 43 leader scenes as individual files in `static/gallery-assets/`. Netlify publishes them at `/gallery-assets/` during the normal site build. The gallery serves flat artwork and thumbnails as PNGs. The browser loads thumbnails as they scroll into view, full-size images when opened, and 3D assets when a visitor opens a leader.

To refresh the gallery from a Civilization V installation, use Python 3.9+ with Pillow, the sibling Civ5Decomp checkout, and the [leader export prerequisites](prototypes/leader-scene/README.md).

```bash
python3 prototypes/leader-scene/build.py
python3 scripts/build-art-gallery.py
python3 scripts/export-art-gallery.py
```

The first two commands accept `--assets` and `--rebuilt`. The last command copies referenced assets from the local exports and updates the public manifest. Review and commit the changed website files. Edit the browser viewer directly in `static/gallery-assets/viewer/`.

## Build static site

```bash
npm run build
```

## Reference data

To refresh the optional CBRX-S5 Tech Tree Viewer dataset, run `node scripts/build-cbrx-tech-tree.mjs /path/to/CBRX-S5`. The importer checks the modset chart against the rebuilt tree fixture before writing the bundled snapshot. The site does not need access to that checkout at runtime.

`npm run build:reference-data` prefers `Civ5DebugDatabase.db` when it exists under the local Civ V cache because that database includes merged DLC and expansion gameplay rows. It falls back to `Civ5CoreDatabase.db` if the debug database is unavailable.

### Schema Browser SQL

Open `/schema-browser?table=Units&tab=sql` and choose **Change Archer cost** from **Examples**. **Run SQL** applies the script and runs its test query. Switch between **Before** and **After** to see the Archer’s cost change from 40 to 45. **Copy SQL** copies the script. Each example keeps its own draft until you leave or reload the Schema Browser.

Choose **Build a civilization** for an eight-step walkthrough using the Civilization Starter project saved in this browser. Each step starts with the original earlier steps already loaded, so you can jump straight to a unique unit or building. **All steps** assembles your edited scripts and checks them together. Editing the combined script creates a separate draft. Reset that draft to rebuild it from the individual steps.

The walkthrough in `src/lib/data/schemaCivilizationExamples.js` uses the project’s generated IDs, text keys, asset names and second unique type. Shambhala is the sample for browsers without a complete project. Use the combined script in place of your starter’s generated `GameDefines.sql`. Complete the names, game text and artwork in the starter project before testing in Civ V.

The CodeMirror editor suggests SQL keywords, tables, columns and quoted Civ V Type keys. Try typing `Units.` or `'UNIT_AR`. Press Ctrl+Space for suggestions and Ctrl+Enter (⌘+Enter on Mac) to run. Add examples in `src/lib/data/schemaSqlExamples.js` with expected results in `tests/schema-sql.test.js`. Run `node --test tests/schema-sql.test.js` to check them against the bundled snapshot.

The browser loads sql.js on the first run. Each run creates a disposable worker and a fresh SQLite database using the rows in `src/lib/data/civ-schema.json` and the table definitions, indexes and triggers in `src/lib/data/civ-schema.sql`. Refresh both files together with `npm run build:reference-data`. The editor sends no SQL to the server.

The snapshot omits localization and other mods and represents blank fields as NULL. Foreign key checks start disabled because the gameplay data references missing tables and non-unique columns. Check the final mod in Civ V for engine compatibility and load order. The preview limits result size and stops execution after ten seconds.

## DDS Converter: Dedicated Server

Use a separate server when you want higher quality native DDS encoding (for example via `CompressonatorCLI`) instead of browser/Netlify-only conversion.

Run locally:

```bash
CMC_DDS_NATIVE_BIN=/absolute/path/to/CompressonatorCLI npm run dds:server
```

Server defaults:
- endpoint: `POST /convert-dds`
- health check: `GET /healthz`
- port: `8787` (override with `PORT`)
- host: `0.0.0.0` (override with `HOST`)
- CORS: all origins by default (lock down with `CMC_DDS_ALLOWED_ORIGINS=https://your-site.netlify.app`)

Point the web app to this server:

```bash
VITE_DDS_CONVERTER_ENDPOINT=https://your-converter-host/convert-dds
```

For Netlify production, set `VITE_DDS_CONVERTER_ENDPOINT` in Site Settings -> Environment Variables.

### Deploy On Render (Docker)

Files added for this:
- `Dockerfile.dds-converter`
- `scripts/dds-entrypoint.sh`
- `.dockerignore`

Steps:

1. Push this repo to GitHub/GitLab.
2. In Render, click `New +` -> `Web Service`.
3. Select your repo.
4. Runtime: `Docker`.
5. Dockerfile Path: `Dockerfile.dds-converter`.
6. Set Region and plan.
7. Set environment variables:
   - `CMC_DDS_ALLOWED_ORIGINS=https://<your-netlify-site>.netlify.app`
   - Optional: `CMC_DDS_NATIVE_BIN=/opt/compressonator/CompressonatorCLI` (usually auto-set by entrypoint if binary exists there)
8. Optional build arg:
   - `COMPRESSONATOR_TARBALL_URL=<direct-linux-asset-url>`
   - Default pinned URL (used automatically if you do not set the arg):
     `https://github.com/GPUOpen-Tools/compressonator/releases/download/V4.5.52/compressonatorcli-4.5.52-Linux.tar.gz`
9. Deploy.
10. Verify health:
   - `https://<render-service>.onrender.com/healthz`
11. In Netlify (frontend), set:
   - `VITE_DDS_CONVERTER_ENDPOINT=https://<render-service>.onrender.com/convert-dds`
12. Trigger a new Netlify deploy.

Notes:
- Docker build now fails if `CompressonatorCLI` is not present after setup (prevents silent low-quality fallback in prod).
- To bundle your own binary from repo, place executable at `vendor/CompressonatorCLI` before deploy.

Netlify uses `netlify.toml`:
- build command: `npm run build`
- publish dir: `dist`

## CBRX map cache build

This project includes a cache-builder adapted from `cbr-main/scripts/build-community-map-cache.js`.

```bash
npm run build:cache -- --map /path/to/map.civ5map --save /path/to/save.Civ5Save --name CBRXMapOct62025_V2
```

Outputs are written to `static/community`.

## Civilization pins

Pinned civilizations are loaded from JSON files under `static/maps`.
`/static/maps/cbrx.pins.json` is the first editor dataset.

### Link preview images

`npm run build:social-cards` generates 1200 × 630 JPEGs in `static/social/cards/` from the route metadata and Modded Civs Pedia catalog. The production build includes them and emits an HTML entry point for each shareable path, so Open Graph and Twitter cards work without JavaScript. Query parameters and fragments share the preview of their page.

The renderer uses the bundled Arvo and Mulish fonts, CMC artwork, and tool interface crops in `scripts/assets/social/`. Pedia map and icon thumbnails are cached in `.cache/social-art/`. When artwork is unavailable the card uses the site's terrain illustration. To rebuild only the home and tool cards without fetching Pedia artwork, run `npm run build:social-cards -- --tools-only`. For an offline preview of all cards, run `npm run build:social-cards -- --offline`.
