/* RF coverage planner: Object heights from your own files. A surface model (DSM, which includes buildings and trees) gives the
   height of everything on the ground; the ground under it comes from the elevation in use, so object heights are the difference.
   Files that already hold object heights are used as they are. Where they cover the area, EM IPB uses these heights instead of
   its fixed guesses for woods and towns. The files stay in this browser, like the other imports, and are never uploaded. */
let ohH=null,ohVer=0,ohFrac=0,OBJ=null; // OBJ: the object-height grid the path models use (null when off or none)
// Use the object heights on paths only when the setting is on and there is a grid.
function ohApply(){OBJ=(set.objp|0)&&ohH?ohH:null}

// Object heights from a surface and the ground under it: the difference, from 0 to 300 m. NaN where either is missing.
function ohCombine(surf,ground){const out=new Float32Array(surf.length);for(let k=0;k<surf.length;k++){const s=surf[k],g=ground[k];if(isNaN(s)||isNaN(g)){out[k]=NaN;continue}out[k]=Math.min(300,Math.max(0,s-g))}return out}

// Object height (m) at a point in the area, or null where there is none of your data.
function ohAt(x,y){if(!ohH)return null;const i=Math.min(T-1,Math.max(0,y/CS|0)),j=Math.min(T-1,Math.max(0,x/CS|0)),v=ohH[i*T+j];return isNaN(v)?null:v}

// Read the surface and object-height files that cover the area into the object-height grid. Object files win over surfaces.
async function ohFill(){const F=impList().filter(f=>(f.kind==='surf'||f.kind==='oh')&&impOverlap(f.box,aoBox())).sort((a,b)=>b.res-a.res);
ohVer++;ohH=null;ohFrac=0;if(!F.length)return;
const surf=new Float64Array(T*T).fill(NaN),obj=new Float64Array(T*T).fill(NaN);
for(const f of F){let g;try{g=await impOpen(f)}catch(e){$('impmsg').textContent=`${f.name} could not be read: ${e.message||e}. Import it again.`;continue}
const{px,py}=impPix(g),L=gtLevel(g,CS),v=await gtSample(g,L,px,py,{progress:(d,n)=>showStatus(`Reading ${f.name}: ${Math.round(100*d/n)}%`)}),dst=f.kind==='surf'?surf:obj;
for(let k=0;k<T*T;k++){const x=v[k];if(!isNaN(x)&&x>-500&&x<9000)dst[k]=x}}
const fromSurf=ohCombine(surf,elev),h=new Float32Array(T*T);let n=0;
for(let k=0;k<T*T;k++){const v=!isNaN(obj[k])?Math.min(300,Math.max(0,obj[k])):fromSurf[k];h[k]=v;if(!isNaN(v))n++}
if(n){ohH=h;ohFrac=n/(T*T)}}

// Read the object heights again whenever the area is loaded (after the terrain), so EM IPB and the notes see them.
{const la0=loadAll;loadAll=async function(...a){const r=await la0.apply(this,a);await ohFill();ohApply();cache.clear();sendTerrain();return r}}

// Notes for the plan summary and EM IPB: where your heights were used.
function ohTxt(){return ohH?(ohFrac>=.999?'Object heights from your data':`Object heights from your data (${Math.round(100*ohFrac)}% of the area; the rest uses fixed heights)`):''}
