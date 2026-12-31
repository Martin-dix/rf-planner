/* RF coverage planner: service worker. Keeps the app and what you have viewed on this device so the planner opens and works with no connection.
   - The app's own files: fetched fresh when online (so updates arrive straight away), from the saved copy when offline.
   - Terrain, land cover, map tiles and fonts you have already viewed: kept and reused, newest first, with a cap on how many.
   - Place search and OpenStreetMap infrastructure queries always go to the network and are never stored.
   Nothing about your plan passes through here: plans are kept in the page's own storage. */
const APP='rf-app-v1',DATA={terrain:'rf-terrain',map:'rf-map',lib:'rf-lib'},AREAS='rf-areas'; // rf-areas: offline areas you downloaded or imported, kept until you delete them
const CAP={'rf-terrain':8000,'rf-map':6000,'rf-lib':200};
// Everything the page needs to start. tests/offline.test.mjs checks this list against index.html.
const SHELL=['./','index.html','help.html','manifest.webmanifest','css/app.css',
'js/core.js','js/engine.js','js/itm.js','js/workers.js','js/mydata.js','js/heights.js','js/satcom.js','js/playback.js','js/lfmf.js','js/hfant.js','js/hf.js','js/wasi.js','js/nvis.js','js/hflink.js','js/pbcomms.js','js/netgrid.js','js/problems.js','js/fixes.js','js/timeline.js','js/settings.js','vendor/voacap/voacap.wasm','vendor/voacap/fof2CCIR.daw','vendor/voacap/isotrope','vendor/voacap/coeff01w.bin','vendor/voacap/coeff02w.bin','vendor/voacap/coeff03w.bin','vendor/voacap/coeff04w.bin','vendor/voacap/coeff05w.bin','vendor/voacap/coeff06w.bin','vendor/voacap/coeff07w.bin','vendor/voacap/coeff08w.bin','vendor/voacap/coeff09w.bin','vendor/voacap/coeff10w.bin','vendor/voacap/coeff11w.bin','vendor/voacap/coeff12w.bin','js/geo.js','js/terrain.js','js/draw.js','js/state.js','js/example.js','js/trunk.js','js/helpers.js','js/tools.js','js/report.js','js/summary.js','js/export.js','js/printmap.js','js/ui.js','js/nets.js','js/bulk.js','js/milsym.js','js/guidesearch.js','lib/milsymbol.js','js/files.js','js/maptools.js','js/ipb.js','js/browse.js','js/mobile.js','js/layout.js','js/offline.js','js/areas.js','js/gtiff.js','js/imports.js','js/overlays.js','js/featread.js','js/features.js','js/area.js','js/scenarios.js','js/maker.js','js/results.js','js/training.js','js/boot.js',
'icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png','icons/favicon-32.png',
'examples/divisional-plan.json'];

self.addEventListener('install',e=>{e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const keep=new Set([APP,AREAS,...Object.values(DATA)]);for(const k of await caches.keys())if(k.startsWith('rf-')&&!keep.has(k))await caches.delete(k);await self.clients.claim()})())});

// Which store a request belongs to, or null to leave it to the network.
function kind(u){const h=u.hostname;
if(u.origin===self.location.origin)return'app';
if(h==='s3.amazonaws.com'&&u.pathname.startsWith('/elevation-tiles-prod/'))return DATA.terrain;
if(h==='services.terrascope.be'||h==='mapproxy.terrascope.be'||h==='wmts.terrascope.be')return DATA.terrain;
if(/(^|\.)tile\.opentopomap\.org$|^tile\.openstreetmap\.org$|(^|\.)eox\.at$|^s2maps\.eu$|arcgisonline\.com$/.test(h))return DATA.map;
if(h==='fonts.googleapis.com'||h==='fonts.gstatic.com'||h==='cdn.jsdelivr.net')return DATA.lib;
return null}

self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||r.headers.has('range'))return;let u;try{u=new URL(r.url)}catch(err){return}
const k=kind(u);if(!k)return;
e.respondWith(k==='app'?appFirst(r,u):dataFirst(r,k))});

// App files: network first (3 s), then the saved copy. Page loads fall back to the saved index.html.
async function appFirst(r,u){const c=await caches.open(APP);
try{const res=await Promise.race([fetch(r),new Promise((_,rej)=>setTimeout(()=>rej(new Error('slow')),3000))]);if(res&&res.ok&&!u.search)c.put(r,res.clone());return res}
catch(err){const hit=await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await c.match('index.html'):null);if(hit)return hit;throw err}}

// Data: the saved copy if there is one, else the network, saved for next time.
const puts={};
async function dataFirst(r,k){const c=await caches.open(k),hit=await caches.match(r,{cacheName:AREAS})||await c.match(r);if(hit)return hit;
const res=await fetch(r);if(res&&(res.ok||res.type==='opaque')){c.put(r,res.clone()).then(()=>trim(k)).catch(()=>{})}return res}
// Keep each store under its cap by dropping the oldest entries (checked every 200 new entries).
async function trim(k){puts[k]=(puts[k]||0)+1;if(puts[k]%200)return;const c=await caches.open(k),keys=await c.keys(),over=keys.length-CAP[k];for(let i=0;i<over;i++)await c.delete(keys[i])}

// The page can ask how much is stored, or clear the stored terrain and maps.
self.addEventListener('message',e=>{const d=e.data||{},port=e.ports&&e.ports[0];if(!port)return;
(async()=>{if(d.t==='count'){const o={};for(const k of[...Object.values(DATA),AREAS])o[k]=(await (await caches.open(k)).keys()).length;port.postMessage(o)}
else if(d.t==='clear'){for(const k of[DATA.terrain,DATA.map])await caches.delete(k);port.postMessage({ok:true})}})()});
