# RF Coverage Planner

A free, browser-only tool for planning military radio communications: coverage, net coverage, HQ siting, rebro placement, intercept and DF exposure, jamming, power (EMCON) advice, network resilience, frequency conflicts and path profiles.

**Live site:** https://martin-dix.github.io/rf-planner/

Everything runs in the browser. There is no server and no build step. Terrain, land cover and base maps come from free public tile services.

## How the code is laid out

| Path | What it holds |
|---|---|
| `index.html` | Page layout and controls. Loads the CSS and scripts below. |
| `css/app.css` | All styles. |
| `js/core.js` | Shared constants, bands, station types, propagation-model list, settings. |
| `js/engine.js` | Propagation maths: terrain lookup, clutter, diffraction and the path-loss models. Also run inside the Web Workers. |
| `js/workers.js` | Web Worker pool that computes coverage in parallel. |
| `js/geo.js` | Area projection, OS National Grid, UTM/MGRS, grid references, base maps. |
| `js/terrain.js` | Terrain (AWS Terrain Tiles), land cover (ESA WorldCover / OpenStreetMap) and area size. |
| `js/draw.js` | Drawing the map, overlays and symbols. |
| `js/state.js` | The plan: stations, radios, phases, saving, link maths and probability. |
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

The scripts are plain (non-module) scripts loaded in order, so they share top-level names. Keep that order in `index.html`.

## Running it locally

Opening `index.html` straight from disk will not load Help or the Web Workers in some browsers. Serve the folder instead:

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Updating the user guide

Edit `docs/user-guide.md`, then run `python3 scripts/build-help.py` (needs `pip install markdown`) and commit both files.

## Making changes

All changes go through pull requests. GitHub Pages publishes whatever is on `main`, so nothing goes live until a pull request is merged.
