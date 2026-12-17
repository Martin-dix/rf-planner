/* RF coverage planner: Offline areas. Downloads an area's terrain, land cover and infrastructure to this device so it
   works with no connection, and moves areas between devices as pack files (.rfarea), for example on a USB stick.
   Tiles go into the browser's "rf-areas" store, which sw.js serves first and never trims; the list of areas is kept in
   this browser's storage. A pack is: "RFAREA1\n", a 4-byte header length, a JSON header (the area and its file list),
   then each file's bytes in order. Nothing about your plan is in a pack. */
const AREAS_KEY='rfplanner.areas',AREA_CACHE='rf-areas',PACK_MAGIC='RFAREA1\n';
function areasList(){try{const a=JSON.parse(localStorage.getItem(AREAS_KEY));return Array.isArray(a)?a:[]}catch(e){return[]}}
function areasStore(a){try{localStorage.setItem(AREAS_KEY,JSON.stringify(a))}catch(e){}}
const areaOsmUrl=id=>`${location.origin}/_area/${id}/osm.json`;
const areaTerr=(z,x,y)=>`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const areaLC=(z,x,y)=>`https://services.terrascope.be/wmts/v2?layer=WORLDCOVER_2021_MAP&style=&tilematrixset=EPSG%3A3857&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image%2Fpng&TileMatrix=EPSG%3A3857%3A${z}&TileCol=${x}&TileRow=${y}`;
// The same tiles loadTerrain and lcFromWMTS ask for, for an area of any centre and size.
function areaTiles(lat,lon,km){const c=areaCorners(lat,lon,km),la=c.map(p=>p[0]),lo=c.map(p=>p[1]),S=km*1000,urls=[];
const add=(z,f)=>{const x0=Math.floor(lon2t(Math.min(...lo),z)),x1=Math.floor(lon2t(Math.max(...lo),z)),y0=Math.floor(lat2t(Math.max(...la),z)),y1=Math.floor(lat2t(Math.min(...la),z));for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)urls.push(f(z,x,y))};
add(Math.max(8,Math.min(12,12-Math.round(Math.log2(S/50000)))),areaTerr);
add(Math.max(9,Math.min(14,Math.round(Math.log2(156543.03*Math.cos(lat*DEG)/(S/T/2))))),areaLC);
return{urls,box:[Math.min(...la),Math.min(...lo),Math.max(...la),Math.max(...lo)]}}
// Rough size before downloading: terrain tiles average about 90 kB, land-cover tiles about 15 kB.
const areaEst=urls=>urls.reduce((s,u)=>s+(u.includes('terrarium')?9e4:1.5e4),0);
const areaMB=b=>b>=1e9?(b/1e9).toFixed(1)+' GB':b>=1e6?Math.round(b/1e6)+' MB':Math.max(1,Math.round(b/1e3))+' kB';
const areaInUse=a=>Math.abs(a.lat-AO.lat)<1e-4&&Math.abs(a.lon-AO.lon)<1e-4&&a.km*1000===AREA;
let areaJob=null;
// Download an area: every tile not already stored, then (if ticked) the OpenStreetMap infrastructure for its box.
async function areaDownload(o){if(areaJob)return;const msg=$('areadlmsg');
if(!('caches' in window)){msg.textContent='Offline areas need Chrome, Edge or Safari, with the site opened over https.';return}
if(navigator.onLine===false){msg.textContent='Downloading needs a connection.';return}
const{urls,box}=areaTiles(o.lat,o.lon,o.km),old=o.id&&areasList().find(a=>a.id===o.id),id=o.id||Date.now().toString(36),c=await caches.open(AREA_CACHE);
const job=areaJob={id,name:o.name,done:0,n:urls.length,fail:0,stop:false};areasRender();const q=[...urls];
await Promise.all(Array.from({length:6},async()=>{while(q.length&&!job.stop){const u=q.shift();try{if(!(await c.match(u))){const r=await fetch(u,{mode:'cors'});if(!r.ok)throw new Error(r.status);await c.put(u,r)}}catch(e){job.fail++}job.done++;areasRender()}}));
if(job.stop){areaJob=null;msg.textContent='Download stopped. Tiles already saved are kept for other areas; nothing was added to the list.';areasRender();return}
let osm=!!(old&&old.osm);if(o.osm){job.osm=true;areasRender();try{const bb=box.map(v=>v.toFixed(4)).join(','),r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(ipbOsmQuery(bb)),headers:{'Content-Type':'application/x-www-form-urlencoded'}});
if(!r.ok)throw new Error(r.status);const t=await r.text();JSON.parse(t);await c.put(areaOsmUrl(id),new Response(t,{headers:{'Content-Type':'application/json'}}));osm=true}catch(e){job.osmFail=true}}
let bytes=0;for(const u of urls){const r=await c.match(u);if(r)bytes+=(await r.blob()).size}if(osm){const r=await c.match(areaOsmUrl(id));if(r)bytes+=(await r.blob()).size}
const a={id,name:o.name||`Area at ${o.lat.toFixed(3)}, ${o.lon.toFixed(3)}`,lat:o.lat,lon:o.lon,km:o.km,box,at:Date.now(),urls,osm,fail:job.fail,bytes};
areasStore([a,...areasList().filter(q=>q.id!==id)]);areaJob=null;delete $('areaname').dataset.typed;
msg.textContent=job.fail?`${a.name}: ${job.fail} of ${urls.length} tiles failed. Tap Retry to fetch them again.`:`${a.name} is saved on this device (${areaMB(bytes)}).${o.osm&&!osm?' The OpenStreetMap infrastructure did not download; Retry to try again.':''}`;
areasRender();if(typeof offRender==='function')offRender()}
// Delete an area: its infrastructure, and any tile no other area uses.
async function areaDelete(id){const L=areasList(),a=L.find(q=>q.id===id);if(!a)return;const rest=L.filter(q=>q.id!==id),used=new Set(rest.flatMap(q=>q.urls||[])),c=await caches.open(AREA_CACHE);
for(const u of a.urls||[])if(!used.has(u))await c.delete(u);await c.delete(areaOsmUrl(id));areasStore(rest);$('areadlmsg').textContent=`Deleted ${a.name}.`;areasRender();if(typeof offRender==='function')offRender()}
// Use an area: make it the planner's area of operations.
function areaUse(id){const a=areasList().find(q=>q.id===id);if(!a)return;if(a.km*1000!==AREA)resize(a.km);$('areasize').value=String(a.km);$('areamsg').textContent='Loading '+a.name+'…';setArea(a.lat,a.lon,a.name)}
// Map tiles already viewed inside an area's box go into its pack too (they are kept only as viewed, never bulk-downloaded).
function areaMapTileIn(url,box){const m=url.match(/\/(\d+)\/(\d+)\/(\d+)\.(?:png|jpe?g)/);if(!m)return false;let z=+m[1],x=+m[2],y=+m[3];if(/eox\.at|s2maps/.test(url))[x,y]=[y,x];
const n=2**z,lo0=x/n*360-180,lo1=(x+1)/n*360-180,lat=t=>Math.atan(Math.sinh(Math.PI*(1-2*t/n)))*180/Math.PI,la1=lat(y),la0=lat(y+1);return lo1>box[1]&&lo0<box[3]&&la1>box[0]&&la0<box[2]}
async function areaExport(id){const a=areasList().find(q=>q.id===id);if(!a)return;const msg=$('areadlmsg');msg.textContent=`Packing ${a.name}…`;
const c=await caches.open(AREA_CACHE),files=[],parts=[];const addR=async(u,r,extra)=>{const b=await r.blob();files.push({u:u.startsWith(location.origin)?u.slice(location.origin.length):u,t:r.headers.get('Content-Type')||b.type||'',n:b.size,...extra});parts.push(b)};
for(const u of a.urls||[]){const r=await c.match(u);if(r)await addR(u,r)}if(a.osm){const r=await c.match(areaOsmUrl(a.id));if(r)await addR(areaOsmUrl(a.id),r)}
let maps=0;try{const mc=await caches.open('rf-map');for(const req of await mc.keys())if(areaMapTileIn(req.url,a.box)){const r=await mc.match(req);if(r){await addR(req.url,r,{map:1});maps++}}}catch(e){}
const{urls,...meta}=a,head=new TextEncoder().encode(JSON.stringify({v:1,area:meta,files})),len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,head.length,true);
const blob=new Blob([PACK_MAGIC,len,head,...parts],{type:'application/octet-stream'}),fn=`${(a.name||'Area').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,60)||'Area'} area.rfarea`;
const saved=await areaSaveBlob(blob,fn);msg.textContent=saved?`Saved ${saved} (${areaMB(blob.size)}: terrain, land cover${a.osm?', infrastructure':''}${maps?` and ${maps} map tiles you had viewed`:''}). Open it on the other device with Import area pack.`:'Not saved.'}
async function areaSaveBlob(blob,fn){if(window.showSaveFilePicker&&!document.body.classList.contains('mob')){try{const h=await window.showSaveFilePicker({suggestedName:fn,types:[{description:'RF planner area pack',accept:{'application/octet-stream':['.rfarea']}}]});const w=await h.createWritable();await w.write(blob);await w.close();return h.name}catch(e){if(e&&e.name==='AbortError')return null}}
const l=document.createElement('a'),u=URL.createObjectURL(blob);l.href=u;l.download=fn;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return fn}
// Read a pack: check it, store every file, and add the area to the list (replacing one with the same id).
async function areaImport(file){const msg=$('areadlmsg');if(!('caches' in window)){msg.textContent='Offline areas need Chrome, Edge or Safari, with the site opened over https.';return null}
msg.textContent=`Reading ${file.name}…`;try{const buf=await file.arrayBuffer(),u8=new Uint8Array(buf),td=new TextDecoder();
if(buf.byteLength<12||td.decode(u8.subarray(0,8))!==PACK_MAGIC)throw new Error('this is not an RF planner area pack');const hl=new DataView(buf,8,4).getUint32(0,true),head=JSON.parse(td.decode(u8.subarray(12,12+hl)));
if(!head||head.v!==1||!head.area||!Array.isArray(head.files))throw new Error('the pack is from a newer version or damaged');const A=head.area;
if(!(Math.abs(+A.lat)<85&&Math.abs(+A.lon)<=180&&[50,100,200,300].includes(+A.km)))throw new Error('the pack describes an area the planner cannot use');
const id=String(A.id||Date.now().toString(36)).replace(/[^a-z0-9]/gi,'').slice(0,20)||Date.now().toString(36);
const c=await caches.open(AREA_CACHE),mc=await caches.open('rf-map'),urls=[];let off=12+hl,osm=false;
for(const f of head.files){const n=f.n|0;if(n<0||off+n>buf.byteLength)throw new Error('the pack is cut short');const body=buf.slice(off,off+n);off+=n;const u=String(f.u||'');
if(u.startsWith('/_area/')){if(!/\/osm\.json$/.test(u))continue;await c.put(areaOsmUrl(id),new Response(body,{headers:{'Content-Type':'application/json'}}));osm=true;continue}
if(!/^https:\/\//.test(u))continue;const res=new Response(body,{headers:{'Content-Type':f.t||'image/png','Access-Control-Allow-Origin':'*'}});if(f.map)await mc.put(u,res);else{await c.put(u,res);urls.push(u)}}
const a={id,name:String(A.name||'Imported area').slice(0,60),lat:+A.lat,lon:+A.lon,km:+A.km,box:Array.isArray(A.box)?A.box.map(Number):areaTiles(+A.lat,+A.lon,+A.km).box,at:+A.at||Date.now(),urls,osm,fail:+A.fail||0,bytes:buf.byteLength,imported:Date.now()};
areasStore([a,...areasList().filter(q=>q.id!==id)]);msg.textContent=`Imported ${a.name} (${areaMB(buf.byteLength)}). Tap Use to make it the planner's area.`;areasRender();if(typeof offRender==='function')offRender();return a}
catch(e){msg.textContent=`Could not import ${file.name}: ${e.message||e}.`;return null}}
// Offline EM IPB: the stored infrastructure of an area whose box covers the given box ([south, west, north, east]).
async function areaOsmFor(b){if(!('caches' in window))return null;const c=await caches.open(AREA_CACHE);
for(const a of areasList()){if(!a.osm||!a.box||a.box[0]>b[0]+1e-3||a.box[1]>b[1]+1e-3||a.box[2]<b[2]-1e-3||a.box[3]<b[3]-1e-3)continue;const r=await c.match(areaOsmUrl(a.id));if(!r)continue;try{const j=await r.json();return{name:a.name,elements:j.elements||[]}}catch(e){}}return null}
// Area tab: the download button (with its size) and the list.
function areasRender(){const L=$('offlist');if(!L)return;const{urls}=areaTiles(AO.lat,AO.lon,AREA/1000),here=areasList().find(areaInUse),j=areaJob;
$('areadl').textContent=j?'Downloading…':here?'Download this area again':`Download this area (about ${areaMB(areaEst(urls))})`;$('areadl').disabled=!!j;
if(!$('areaname').value&&!$('areaname').dataset.typed)$('areaname').value=AO.name||'';
L.innerHTML=(j?`<li><span><b>${esc(j.name||'New area')}</b> · ${j.osm?'infrastructure…':`${j.done} of ${j.n} tiles`}</span><span><button class="btn" data-ar="stop">Stop</button></span></li>`:'')+
areasList().map(a=>`<li><span><b>${esc(a.name)}</b>${areaInUse(a)?' <span class="good">in use</span>':''}<br><small>${a.km} × ${a.km} km · ${areaMB(a.bytes||0)} · ${a.imported?'imported':'saved'} ${esc(when(a.imported||a.at))}${a.osm?' · with infrastructure':''}${a.fail?` · <span class="bad">${a.fail} tiles missing</span>`:''}</small></span><span>${areaInUse(a)&&terrainReady?'':`<button class="btn" data-ar="use" data-id="${a.id}">${areaInUse(a)?'Load':'Use'}</button>`}${a.fail&&!a.imported?`<button class="btn" data-ar="retry" data-id="${a.id}">Retry</button>`:''}<button class="btn" data-ar="exp" data-id="${a.id}">Export pack</button><button class="btn warn" data-ar="del" data-id="${a.id}">Delete</button></span></li>`).join('')||
'<li><span class="note">No offline areas yet.</span></li>'}
$('areaname').addEventListener('input',e=>{e.target.dataset.typed=1});
$('areadl').addEventListener('click',()=>{const here=areasList().find(areaInUse);areaDownload({id:here&&here.id,lat:AO.lat,lon:AO.lon,km:AREA/1000,name:$('areaname').value.trim()||AO.name||'',osm:$('areaosm').checked})});
$('areaimp').addEventListener('click',()=>$('areafile').click());
$('dlbrowse').addEventListener('click',()=>$('browsebtn').click());
$('areafile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(f)await areaImport(f)});
$('offlist').addEventListener('click',e=>{const b=e.target.closest('[data-ar]');if(!b)return;const k=b.dataset.ar,id=b.dataset.id,a=areasList().find(q=>q.id===id);
if(k==='stop'&&areaJob)areaJob.stop=true;else if(k==='use')areaUse(id);else if(k==='exp')areaExport(id);
else if(k==='retry'&&a)areaDownload({id,lat:a.lat,lon:a.lon,km:a.km,name:a.name,osm:a.osm||$('areaosm').checked});
else if(k==='del'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to delete';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Delete'}},4000);return}areaDelete(id)}});
// Choose on map › Download only: save the area under the square without changing the plan's area.
$('bdl').addEventListener('click',async()=>{const[lat,lon]=wll(bv.cx,bv.cy,bv.z),km=bv.km;closeBrowse();openTab('data');$('areadlmsg').textContent='Starting the download…';
areaDownload({lat,lon,km,name:await areaPlaceName(lat,lon),osm:$('areaosm').checked})});
// A name for an area chosen on the map: the nearest town from OpenStreetMap (only the centre is sent), else its position.
async function areaPlaceName(lat,lon){try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`),a=((await r.json()).address)||{};return String(a.city||a.town||a.village||a.county||a.state||'').slice(0,40)}catch(e){return''}}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='data')areasRender()});
{const t0=terrainChanged;terrainChanged=function(...a){const r=t0.apply(this,a);areasRender();return r}}
areasRender();
