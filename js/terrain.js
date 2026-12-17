/* RF coverage planner: Terrain (AWS Terrain Tiles) and land cover (ESA WorldCover / OpenStreetMap) loading, and area size. */
/* ---------- terrain (AWS Terrain Tiles, Terrarium encoding) ---------- */
async function loadTerrain(){terrainReady=false;const z=Math.max(8,Math.min(12,12-Math.round(Math.log2(AREA/50000)))),c=[[0,0],[AREA,0],[0,AREA],[AREA,AREA]].map(p=>xy2ll(...p)),la=c.map(p=>p[0]),lo=c.map(p=>p[1]);
const x0=Math.floor(lon2t(Math.min(...lo),z)),x1=Math.floor(lon2t(Math.max(...lo),z)),y0=Math.floor(lat2t(Math.max(...la),z)),y1=Math.floor(lat2t(Math.min(...la),z)),list=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)list.push({x,y});
const data=new Map(),cvs=document.createElement('canvas');cvs.width=cvs.height=256;const g=cvs.getContext('2d',{willReadFrequently:true});let done=0,fail=0;
showStatus(`Loading terrain for ${AO.name||'the area'}: 0 / ${list.length} tiles`);
const one=async t=>{for(let tr=0;tr<3;tr++){try{const img=await new Promise((res,rej)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=rej;i.src=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${t.x}/${t.y}.png`});g.drawImage(img,0,0);const d=g.getImageData(0,0,256,256).data,e=new Float32Array(65536);for(let i=0;i<65536;i++)e[i]=d[i*4]*256+d[i*4+1]+d[i*4+2]/256-32768;data.set(t.x+'/'+t.y,e);done++;showStatus(`Loading terrain: ${done} / ${list.length} tiles`);return}catch(err){}}fail++};
const q=[...list];await Promise.all(Array.from({length:6},async()=>{while(q.length)await one(q.shift())}));
if(fail)throw new Error(`${fail} terrain tile${fail>1?'s':''} failed to load. Check your connection and reload the area.`);
for(let j=0;j<T;j++)for(let i=0;i<T;i++){const[lat,lon]=xy2ll((i+.5)*CS,(j+.5)*CS),fx=lon2t(lon,z),fy=lat2t(lat,z),tx=Math.floor(fx),ty=Math.floor(fy),e=data.get(tx+'/'+ty);let v=0;
if(e){const px=Math.min(254.999,Math.max(0,(fx-tx)*256-.5)),py=Math.min(254.999,Math.max(0,(fy-ty)*256-.5)),a=px|0,b=py|0,u=px-a,w=py-b;v=(e[b*256+a]*(1-u)+e[b*256+a+1]*u)*(1-w)+(e[(b+1)*256+a]*(1-u)+e[(b+1)*256+a+1]*u)*w}
const k=j*T+i;elev[k]=Math.max(0,v);clut[k]=v<=0?3:0}
terrainReady=true;terrainChanged()}
function terrainChanged(){
emin=1e9;emax=-1e9;for(let i=0;i<T*T;i++){if(elev[i]<emin)emin=elev[i];if(elev[i]>emax)emax=elev[i]}
for(let j=0;j<R;j++)for(let i=0;i<R;i++){const x=(i+.5)*RCS,y=(j+.5)*RCS;cellSl[j*R+i]=Math.hypot(el(x+100,y)-el(x-100,y),el(x,y+100)-el(x,y-100))/200;cellCl[j*R+i]=clut[Math.min(T-1,y/CS|0)*T+Math.min(T-1,x/CS|0)]}
tver++;cache.clear();sendTerrain();renderBase();
$('terrnote').textContent=`${AO.name?AO.name+': ':''}${areaTxt()} centred on ${gr(AREA/2,AREA/2)} (${AO.lat.toFixed(4)}, ${AO.lon.toFixed(4)}). Elevation ${Math.round(emin)}–${Math.round(emax)} m. Tap the map for a readout; tap a station to move it; drag empty ground to pan.`}
function reframe(old,keep){if(keep)return;const nw=AO;for(const s of st){const f=p=>{AO=old;const ll=xy2ll(p[0],p[1]);AO=nw;return ll2xy(...ll)};[s.x,s.y]=f([s.x,s.y]);for(const k in s.pos)s.pos[k]=f(s.pos[k]);for(const k in s.route)s.route[k]=s.route[k].map(f)}AO=nw}

/* ---------- land cover: ESA WorldCover 2021 (10 m) ---------- */
let lcArr=null,lcState='none';
const WCMAP=new Uint8Array(256);WCMAP[10]=1;WCMAP[20]=4;WCMAP[50]=2;WCMAP[80]=3;WCMAP[95]=1;
const WCATT='Land cover © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium';
const wcName=(la,lo)=>`${la<0?'S':'N'}${String(Math.abs(la)).padStart(2,'0')}${lo<0?'W':'E'}${String(Math.abs(lo)).padStart(3,'0')}`;
let lcSrc='';
// ESA WorldCover 2021 map tiles from Terrascope. Their old address (services.terrascope.be/wmts) was shut down. These are the
// new addresses to try, in order; the first that gives a readable tile is used and remembered on this device.
const LC_CANDS=[['Terrascope MapProxy',(z,x,y)=>`https://mapproxy.terrascope.be/mapproxy/wmts/esa-worldcover-map-10m-2021-v2_map/webmercator/${String(z).padStart(2,'0')}/${x}/${y}.png`],
['Terrascope WMTS',(z,x,y)=>`https://wmts.terrascope.be/?service=WMTS&request=GetTile&version=1.0.0&layer=esa-worldcover-map-10m-2021-v2_map&style=default&tilematrixset=EPSG:3857&tilematrix=EPSG:3857:${z}&tilerow=${y}&tilecol=${x}&format=image/png`],
['Terrascope WMTS (Google tiling)',(z,x,y)=>`https://wmts.terrascope.be/?service=WMTS&request=GetTile&version=1.0.0&layer=esa-worldcover-map-10m-2021-v2_map&style=default&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}&format=image/png`]];
let lcPick=(()=>{try{const v=+localStorage.getItem('rfplanner.lcsrc');return v>=0&&v<LC_CANDS.length?v:0}catch(e){return 0}})();
const LC_URL=(z,x,y)=>LC_CANDS[lcPick][1](z,x,y);
// Why a request failed, in words: blocked (the server doesn't let web pages read it), unreachable, or the HTTP status.
const netWhy=e=>e&&e.http?`refused (HTTP ${e.http})`:e instanceof TypeError?'blocked or unreachable (the server may not allow web pages to read it)':String(e&&e.message||e);
// Fetch an image tile and read its pixels.
async function lcTilePixels(url,g2){const r=await fetch(url,{mode:'cors'});if(!r.ok)throw Object.assign(new Error('HTTP '+r.status),{http:r.status});const bl=await r.blob();let bm;
try{bm=await createImageBitmap(bl)}catch(e){throw new Error(`not an image (${bl.type||'unknown type'})`)}g2.clearRect(0,0,256,256);g2.drawImage(bm,0,0,256,256);bm.close&&bm.close();return g2.getImageData(0,0,256,256).data}
const WCPAL=[[10,0,100,0],[20,255,187,34],[30,255,255,76],[40,240,150,255],[50,250,0,0],[60,180,180,180],[70,240,240,240],[80,0,100,200],[90,0,150,160],[95,0,207,117],[100,250,230,160]];
function aoBox(){const c=[[0,0],[AREA,0],[0,AREA],[AREA,AREA]].map(p=>xy2ll(...p));return[Math.min(...c.map(p=>p[0])),Math.min(...c.map(p=>p[1])),Math.max(...c.map(p=>p[0])),Math.max(...c.map(p=>p[1]))]}
async function lcFromWMTS(){const[la0,lo0,la1,lo1]=aoBox(),z=Math.max(9,Math.min(14,Math.round(Math.log2(156543.03*Math.cos(AO.lat*DEG)/(CS/2))))),x0=Math.floor(lon2t(lo0,z)),x1=Math.floor(lon2t(lo1,z)),y0=Math.floor(lat2t(la1,z)),y1=Math.floor(lat2t(la0,z)),list=[];
for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)list.push({x,y});const data=new Map(),cv2=document.createElement('canvas');cv2.width=cv2.height=256;const g2=cv2.getContext('2d',{willReadFrequently:true});let fail=0,done=0;
// Find an address that works, starting with the one that worked last time.
const cx=Math.floor(lon2t(AO.lon,z)),cy=Math.floor(lat2t(AO.lat,z)),why=[];let ok=-1;for(const k of[lcPick,...LC_CANDS.keys()].filter((v,i,a)=>a.indexOf(v)===i)){try{await lcTilePixels(LC_CANDS[k][1](z,cx,cy),g2);ok=k;break}catch(e){why.push(`${LC_CANDS[k][0]}: ${netWhy(e)}`)}}
if(ok<0)throw new Error('the WorldCover map service did not work ('+why.join('; ')+')');if(ok!==lcPick){lcPick=ok;try{localStorage.setItem('rfplanner.lcsrc',String(ok))}catch(e){}}
const one=async t=>{try{const d=await lcTilePixels(LC_URL(z,t.x,t.y),g2),a=new Uint8Array(65536);for(let i=0;i<65536;i++){if(d[i*4+3]<128)continue;const r=d[i*4],gg=d[i*4+1],b=d[i*4+2];let best=0,bd=7000;for(const p of WCPAL){const dd=(r-p[1])**2+(gg-p[2])**2+(b-p[3])**2;if(dd<bd){bd=dd;best=p[0]}}a[i]=best}data.set(t.x+'/'+t.y,a);done++;showStatus(`Loading land cover: ${done} / ${list.length} tiles`)}catch(e){fail++;if(fail>3&&!done)throw new Error('the WorldCover map tiles did not load')}};
const q=[...list];await Promise.all(Array.from({length:6},async()=>{while(q.length)await one(q.shift())}));if(!done||fail>list.length*.2)throw new Error('WorldCover map tiles failed');
const arr=new Uint8Array(T*T);for(let j=0;j<T;j++)for(let i=0;i<T;i++){const[lat,lon]=xy2ll((i+.5)*CS,(j+.5)*CS),fx=lon2t(lon,z),fy=lat2t(lat,z),tx=Math.floor(fx),ty=Math.floor(fy),a=data.get(tx+'/'+ty);if(a)arr[j*T+i]=a[Math.min(255,(fy-ty)*256|0)*256+Math.min(255,(fx-tx)*256|0)]}return arr}
// A file on a web server that gtOpen can read in parts (HTTP range requests). The first 64 kB, where a COG keeps its
// directories, is fetched once and shared.
function httpBlob(url){let head=null;const get=async(a,b)=>{const r=await fetch(url,{headers:{Range:`bytes=${a}-${b-1}`}});if(r.status===200)throw new Error('the server does not send parts of files');if(r.status!==206)throw Object.assign(new Error('HTTP '+r.status),{http:r.status});return r.arrayBuffer()};
return{slice:(a,b)=>({arrayBuffer:async()=>{if(b<=65536){if(!head)head=get(0,65536);const h=await head;return h.slice(a,Math.min(b,h.byteLength))}return get(a,b)}})}}
// ESA WorldCover 2021 Cloud Optimized GeoTIFFs (3 × 3 degree files on AWS), read with the planner's own reader at the overview
// that matches the terrain grid.
async function lcFromCOG(){const[la0,lo0,la1,lo1]=aoBox(),arr=new Uint8Array(T*T),why=[];let got=0;
const LA=new Float64Array(T*T),LO=new Float64Array(T*T);for(let j=0;j<T;j++)for(let i=0;i<T;i++){const[la,lo]=xy2ll((i+.5)*CS,(j+.5)*CS);LA[j*T+i]=la;LO[j*T+i]=lo}
for(let a=Math.floor(la0/3)*3;a<la1;a+=3)for(let o=Math.floor(lo0/3)*3;o<lo1;o+=3){const url=`https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_${wcName(a,o)}_Map.tif`;
try{showStatus('Loading land cover from the WorldCover files…');const g=await gtOpen(httpBlob(url)),L=gtLevel(g,CS),px=new Float64Array(T*T),py=new Float64Array(T*T);
for(let k=0;k<T*T;k++){if(LA[k]<a||LA[k]>=a+3||LO[k]<o||LO[k]>=o+3){px[k]=NaN;continue}const[x,y]=gtPix(g,LA[k],LO[k]);px[k]=x;py[k]=y}
const v=await gtSample(g,L,px,py);for(let k=0;k<T*T;k++)if(v[k]>0)arr[k]=v[k];got++}catch(e){why.push(netWhy(e))}}
if(!got)throw new Error('the WorldCover files could not be read ('+[...new Set(why)].join('; ')+')');return arr}
async function lcFromOSM(){if(AREA>100000)throw new Error('OpenStreetMap land cover is only used for areas up to 100 × 100 km');const[s,w,n,e]=aoBox(),bb=`(${s},${w},${n},${e})`,lu='["landuse"~"^(forest|residential|industrial|commercial|retail)$"]',na='["natural"~"^(wood|water|scrub)$"]';
const q=`[out:json][timeout:120];(way${lu}${bb};way${na}${bb};relation${lu}${bb};relation${na}${bb};);out geom qt;`;showStatus('Loading land cover from OpenStreetMap…');
const ask=()=>fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(q)});let r=await ask();
if(r.status===429||r.status===504){showStatus('OpenStreetMap is busy; trying again in a few seconds…');await new Promise(z=>setTimeout(z,6000));r=await ask()}
if(!r.ok)throw new Error('OpenStreetMap land-cover service returned '+r.status+(r.status===429?' (too many requests: try again in a minute)':''));const js=await r.json();
const c=document.createElement('canvas');c.width=c.height=T;const g=c.getContext('2d',{willReadFrequently:true});const P=pt=>{const[x,y]=ll2xy(pt.lat,pt.lon);return[x/CS,y/CS]};
const kind=t=>{t=t||{};if(t.natural==='water')return 3;if(/^(residential|industrial|commercial|retail)$/.test(t.landuse||''))return 2;if(t.natural==='scrub')return 4;if(t.landuse==='forest'||t.natural==='wood')return 1;return 0};
const COL={1:'#00ff00',4:'#ffff00',2:'#ff0000',3:'#0000ff'};
for(const k of[1,4,2,3]){g.beginPath();for(const el of js.elements||[]){if(kind(el.tags)!==k)continue;const rings=el.type==='way'?[el.geometry||[]]:(el.members||[]).filter(m=>m.geometry&&(m.role==='outer'||m.role==='inner'||m.role==='')).map(m=>m.geometry);
let last=null;for(let gm of rings){if(!gm.length)continue;const f=gm[0],l=gm[gm.length-1],near=(a,b)=>a&&b&&Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7;if(last&&near(last,l)&&!near(last,f))gm=[...gm].reverse();const cont=last&&near(last,gm[0]);gm.forEach((pt,i)=>{const[x,y]=P(pt);(i===0&&!cont)?g.moveTo(x,y):g.lineTo(x,y)});last=gm[gm.length-1]}}
g.fillStyle=COL[k];g.fill('evenodd')}
const d=g.getImageData(0,0,T,T).data,arr=new Uint8Array(T*T),code={1:10,4:20,2:50,3:80};for(let i=0;i<T*T;i++){const r2=d[i*4],g3=d[i*4+1],b=d[i*4+2];if(d[i*4+3]<128)continue;arr[i]=b>128&&r2<128?80:r2>128&&g3>128?20:r2>128?50:g3>128?10:0}return arr}
async function loadLandCover(){lcArr=null;lcState='loading';lcSrc='';$('lcmsg').textContent='Loading land cover…';const errs=[];
for(const[src,fn]of[['ESA WorldCover 2021 (Terrascope map service)',lcFromWMTS],['ESA WorldCover 2021 (AWS files)',lcFromCOG],['OpenStreetMap',lcFromOSM]]){try{const a=await fn();lcArr=a;lcSrc=src;break}catch(e){errs.push(e.message)}}
if(!lcArr){lcState='failed';$('lcmsg').textContent='Land cover could not be loaded ('+errs.join('; ')+'), so clutter falls back to open ground. Pick a fixed clutter type in Settings if you know the area.';return}
lcState='ok';const cnt=[0,0,0,0,0];for(let k=0;k<T*T;k++)cnt[WCMAP[lcArr[k]]]++;$('lcmsg').textContent=`Land cover loaded from ${lcSrc}: ${(100*cnt[1]/(T*T)).toFixed(0)}% woods, ${(100*cnt[2]/(T*T)).toFixed(0)}% built-up, ${(100*cnt[4]/(T*T)).toFixed(0)}% shrubland, ${(100*cnt[3]/(T*T)).toFixed(0)}% water. Choose "Land cover" as the base map to see it.${errs.length?` Not used: ${errs.join('; ')}.`:''}`}
async function loadAll(){await loadTerrain();if(+set.clut<0)await loadLandCover();else{lcArr=null;lcState='none';$('lcmsg').textContent='Land cover is off: clutter is fixed in Settings.'}fillClutter();showStatus('Ready')}
function fillClutter(){const auto=+set.clut<0;for(let k=0;k<T*T;k++)clut[k]=elev[k]<=0?3:auto?(lcArr?WCMAP[lcArr[k]]:0):(+set.clut|0);terrainChanged()}
/* ---------- area size ---------- */
function setConsts(km){AREA=km*1000;CS=AREA/T;RCS=AREA/R;STEP=Math.max(100,CS)}
function mapPoints(f){for(const s of st){[s.x,s.y]=f([s.x,s.y]);for(const k in s.pos)s.pos[k]=f(s.pos[k]);for(const k in s.route)s.route[k]=s.route[k].map(f)}if(probe)probe=f(probe)}
// Change the area size without loading terrain (stations keep their real positions).
function resize(km){syncPos();mapPoints(p=>xy2ll(p[0],p[1]));setConsts(km);set.areaKm=km;mapPoints(p=>ll2xy(p[0],p[1]));home();restartWorkers();cache.clear()}
async function setSize(km){if(km*1000===AREA)return;resize(km);
try{await loadAll();save();renderList();analyse()}catch(e){showStatus('Could not load terrain: '+e.message)}}
const cellKm2=()=>RCS*RCS/1e6,areaTxt=()=>`${AREA/1000} × ${AREA/1000} km`;
