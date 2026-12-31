# RF Coverage Planner

A free, browser-only tool for planning military radio communications: coverage, net coverage, station siting, rebro placement, intercept and DF exposure, jamming, reducing transmit power (EMCON), network resilience, frequency conflicts and path profiles.

**Live site:** https://rfplanner.uk/

Everything runs in the browser. There is no server and no build step. Terrain, land cover and base maps come from free public tile services.

## How the code is laid out

| Path | What it holds |
|---|---|
| `index.html` | Page layout and controls. Loads the CSS and scripts below. |
| `css/app.css` | All styles. |
| `js/core.js` | Shared constants, bands, station types, propagation-model list, settings. |
| `js/engine.js` | Propagation maths: terrain lookup, clutter, diffraction and the path-loss models. Also run inside the Web Workers. |
| `js/itm.js` | Longley-Rice (ITM) point-to-point model, ported from NTIA's reference code (US Government work, see the notice in the file). Also run inside the Web Workers. |
| `js/workers.js` | Web Worker pool that computes coverage in parallel. |
| `js/mydata.js` | "Use only my data": blocks every request outside the site. Also marks ground with no height data. |
| `js/heights.js` | Object heights (buildings and trees) from your surface (DSM) or object-height files. Used by EM IPB where they cover the area. |
| `js/hflink.js` | The HF link tool: ground wave against skywave for one link, why it fails, and which frequencies work by hour. |
| `js/pbcomms.js` | Comms through the moves: works out every net's routes through the whole plan after each change, draws the links at the time shown and lists the gaps. |
| `js/netgrid.js` | The stations and nets grid (Nets section): each station's chance of reaching control on every net, and editing radios and nets from it, with undo. |
| `js/timeline.js` | The timeline along the bottom (phases, comms gaps by net, moves by station) and the Problems list. |
| `js/scenarios.js` | The training scenarios: the plan each starts from, its brief, assets, marks and an example solution. |
| `js/maker.js` | The scenario maker, and reading and saving scenario files. |
| `js/results.js` | Training result files: saving an answer, and comparing the ones sent in. |
| `js/training.js` | The Training section: marking a scenario, and keeping the exercise apart from your own plan. |
| `js/problems.js` | Weak points (stations others depend on) and frequency clashes for the Problems list, and the frequency checks the Frequencies tool uses. |
| `js/fixes.js` | The buttons in Problems that fix one: each change is tried on a copy of the plan first, and offered only if it works. |
| `js/settings.js` | The Settings screen: a summary line for each section, marking what differs from its default, and the Reset buttons. |
| `js/hfant.js` | HF antenna gains computed with NEC-2 by `tools/hfant/build.py` (generic antenna geometries over the four land grounds). Do not edit by hand. |
| `js/satcom.js` | Satcom bearers (Scytale) with an SVB: which nets each station puts on its SVB, satcom links between stations, and how they join groups of a net. |
| `js/playback.js` | Phase start times, station move times, speeds and halts, antennas on the move, and the playback timeline. |
| `js/lfmf.js` | HF ground wave (ITU-R P.368): a port of NTIA's LFMF smooth-earth reference code. |
| `js/hf.js` | HF: ground-wave paths over land and water (Millington), HF antennas and their estimated gain. |
| `js/wasi.js` | A small in-memory WebAssembly system interface, enough to run VOACAP in the browser. |
| `js/nvis.js` | HF skywave (NVIS): VOACAP runs, skywave curves, antenna patterns at the take-off angle, HF noise and the usable-frequency chart. |
| `vendor/voacap/` | VOACAP compiled to WebAssembly and its CCIR coefficient files. Rebuilt by `tools/voacap/build.sh`. |
| `js/featread.js` | Reads GeoPackage (with a small SQLite reader), GeoJSON and Shapefile. No libraries. |
| `js/features.js` | Imported feature data and folder import: what each layer is used as, and its links to EM IPB and place search. |
| `js/geo.js` | Area projection, OS National Grid, UTM/MGRS, grid references, base maps. |
| `js/terrain.js` | Terrain (AWS Terrain Tiles), land cover (ESA WorldCover / OpenStreetMap) and area size. |
| `js/draw.js` | Drawing the map, overlays and symbols. |
| `js/state.js` | The plan: stations, radios, phases, saving, link maths and probability. |
| `js/example.js` | The example plan, laid out in the part of the map in view and sized to it. |
| `js/helpers.js` | Status line, legend and shared UI helpers. |
| `js/tools.js` | Each analysis tool on the Analyse tab. |
| `js/report.js` | Path analysis, terrain profile and the printable path report. |
| `js/ui.js` | Tabs, phases, station editor, map interaction, plan copy/load. |
| `js/area.js` | Place search and loading the area. |
| `js/boot.js` | Start-up. |
| `help.html` | The in-app Help tab, built from the user guide. |
| `docs/user-guide.md` | The user guide (source for `help.html`). |
| `examples/divisional-plan.json` | Example Divisional plan for a 100 × 100 km area. Paste it into Settings → Load plan. |
| `scripts/build-help.py` | Rebuilds `help.html` from `docs/user-guide.md`. |
| `wrangler.jsonc`, `.assetsignore` | Cloudflare settings: what gets published to rfplanner.uk. |
| `tests/` | Automated tests (see below). |
| `.github/workflows/tests.yml` | Runs the tests on GitHub for every pull request. |

The scripts are plain (non-module) scripts loaded in order, so they share top-level names. Keep that order in `index.html`.

## Running it locally

Opening `index.html` straight from disk will not load Help or the Web Workers in some browsers. Serve the folder instead:

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Updating the user guide

Edit `docs/user-guide.md`, then run `python3 scripts/build-help.py` (needs `pip install markdown`) and commit both files.

## Tests

The tests need only Node.js 20 or later, with nothing to install:

```
node --test tests/*.test.mjs
```

(or `npm test`). They load the planner's scripts without a browser and check:

- **Propagation**: free-space loss, knife-edge diffraction against a hand calculation, clutter losses, the Hata textbook value, that Hata and Egli never fall below free space, the Auto model switch at 1 GHz, the ITU-R P.1406 variability and the good/possible thresholds, and that the engine still runs on its own inside a Web Worker.
- **Longley-Rice (ITM)**: NTIA's published test cases (`tests/fixtures/itm-*.csv`, from https://github.com/NTIA/itm) to 0.01 dB, the engine wiring and fallback, ITM's own spread per path, and that the worker copy gives the same answer.
- **Grids**: the Ordnance Survey worked example for WGS84 to OS grid, UTM/MGRS against an independent calculation, round trips, and parsing.
- **Plans**: every file in `examples/` is valid and survives a save and reload unchanged.
- **Page**: `index.html` lists every script, they all load together in order, and `help.html` matches the guide.

GitHub runs the same tests on every pull request and shows a tick or a cross on it.

## Making changes

All changes go through pull requests. Cloudflare publishes whatever is on `main` to https://rfplanner.uk/, so nothing goes live until a pull request is merged. Each pull request also gets a Cloudflare preview copy to try first.

The site is a Cloudflare Worker with static assets. `wrangler.jsonc` tells every build (live and preview) to upload the repo root, and `.assetsignore` leaves out everything that is not part of the app (tests, docs, scripts, settings), so the result does not depend on the build settings in the Cloudflare dashboard.
