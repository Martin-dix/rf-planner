/* RF coverage planner: Web Worker pool that computes coverage rasters in parallel, with a cache keyed by station, height, frequency and model. */
/* ---------- worker pool ---------- */
let workers=[],queue=[],nextId=1;const cbs=new Map(),cache=new Map();
function runLocal(j){setTimeout(()=>{const sv=MSET,si=ITMO;MSET=j.m.ms;ITMO=j.m.io||ITMO;const o=raster(j.m.ax,j.m.ay,j.m.ah,j.m.rh,j.m.f,j.m.k);MSET=sv;ITMO=si;j.res(o)},0)}
function runLocalOld(j){setTimeout(()=>j.res(raster(j.m.ax,j.m.ay,j.m.ah,j.m.rh,j.m.f,j.m.k)),0)}
function killWorkers(){for(const w of workers)try{w.terminate()}catch(e){}workers=[];for(const j of cbs.values())runLocal(j);cbs.clear();for(const j of queue.splice(0))runLocal(j)}
function startWorkers(){try{
const src=`let T=${T},CS=${CS},STEP=${STEP},R=${R},RCS=${RCS},elev,clut,OBJ=null,MSET='std',ITMO=null,PSG=0;const buf=new Float64Array(8192),pfb=new Float64Array(8194);\n`+[el,ct,endL,J,objAdd,ploss,deyg,hata,egli,raster,...ITM_FNS].map(f=>f.toString()).join('\n')+'\n'+GW_SRC()+`\nonmessage=e=>{const m=e.data;if(m.t==='ter'){elev=m.elev;clut=m.clut;OBJ=m.OBJ||null;return}MSET=m.ms;ITMO=m.io;const o=raster(m.ax,m.ay,m.ah,m.rh,m.f,m.k),s=o.sg||null;postMessage({id:m.id,o,s},s?[o.buffer,s.buffer]:[o.buffer])}`;
const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
const n=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1));
for(let i=0;i<n;i++){const w=new Worker(url);w.busy=false;w.onmessage=e=>{const j=cbs.get(e.data.id);if(e.data.s)e.data.o.sg=e.data.s;cbs.delete(e.data.id);w.busy=false;if(j)j.res(e.data.o);pump()};w.onerror=()=>killWorkers();workers.push(w)}
}catch(e){workers=[]}}
function restartWorkers(){for(const w of workers)try{w.terminate()}catch(e){}workers=[];queue=[];cbs.clear();startWorkers()}
function sendTerrain(){for(const w of workers)w.postMessage({t:'ter',elev,clut,OBJ})}
function pump(){for(const w of workers){if(w.busy||!queue.length)continue;const j=queue.shift();w.busy=true;cbs.set(j.m.id,j);w.postMessage(j.m)}showStatus()}
function job(m){return new Promise(res=>{const j={m,res};m.id=nextId++;if(!workers.length){runLocal(j);return}queue.push(j);pump()})}
function getR(s,rh,f){f=f||s.f;const key=[Math.round(s.x),Math.round(s.y),s.h,rh,f,set.k,tver,set.model,set.model==='itm'?itmKey():'',f<30?[ITMO.gwL,ITMO.gwW,hfPolOf(s),ITMO.skyOn&&typeof nvCurve==='function'?(nvCurve(+f)||{}).k:'',typeof nvAntOf==='function'?JSON.stringify(nvAntOf(s)):''].join('/'):''].join();let p=cache.get(key);if(!p){p=job({ax:s.x,ay:s.y,ah:+s.h,rh:+rh,f:+f,k:+set.k,ms:set.model,io:{...ITMO,hp:hfPolOf(s),sky:f<30&&ITMO.skyOn&&typeof nvSkyFor==='function'?nvSkyFor(s,+f):null,at:typeof nvAntOf==='function'?nvAntOf(s):null}});cache.set(key,p);if(cache.size>90)cache.delete(cache.keys().next().value)}return p}
