# Civ Modding Central

Svelte + Vite static site for Civilization map visualization, designed for Netlify.

## Run locally

```bash
npm install
npm run dev
```

### Local Game Art Gallery

Open **Game Art Gallery** in the Art & UI directory or menu on localhost. To refresh the artwork on a machine with Civilization V installed, use Python 3.9+ with Pillow and the sibling Civ5Decomp checkout. The leader exporter also needs its [native build prerequisites](prototypes/leader-scene/README.md).

```bash
python3 prototypes/leader-scene/build.py
python3 scripts/build-art-gallery.py
```

Both commands accept `--assets` and `--rebuilt` for custom installation paths. The gallery reads its assets from the ignored `.cache` directory. Run only the second command to browse flat artwork without building the 3D scenes. The local build records any unavailable source images in `.cache/art-gallery/unavailable.json`.

## Build static site

```bash
npm run build
```

## Reference data

To refresh the optional CBRX-S5 Tech Tree Viewer dataset, run `node scripts/build-cbrx-tech-tree.mjs /path/to/CBRX-S5`. The importer checks the modset chart against the rebuilt tree fixture before writing the bundled snapshot. The site does not need access to that checkout at runtime.

`npm run build:reference-data` prefers `Civ5DebugDatabase.db` when it exists under the local Civ V cache because that database includes merged DLC and expansion gameplay rows. It falls back to `Civ5CoreDatabase.db` if the debug database is unavailable.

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

The renderer uses the bundled Arvo and Mulish fonts, CMC artwork, and tool interface crops in `scripts/assets/social/`. Pedia map and icon thumbnails are cached in `.cache/social-art/`. When artwork is unavailable the card uses the site's terrain illustration. For an offline preview, run `npm run build:social-cards -- --offline`.
