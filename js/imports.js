/* RF coverage planner: Your own map data. GeoTIFF files you import (elevation, clutter or map sheets, for example from a
   military geographic team) are kept in this browser's private file storage on this device and are never uploaded.
   Where they cover the area they replace the downloaded elevation and land cover, and maps show as the "Your map" base map.
   The list of files is kept in this browser's storage; the files themselves in its origin-private file system (OPFS). */
const IMP_KEY='rfplanner.imports',IMP_KINDS={dem:'Elevation',surf:'Surface (DSM, with buildings and trees)',oh:'Object heights (buildings and trees)',clut:'Clutter',map:'Map',off:'Not used'};
const IMP_CLS=['Open ground','Woods','Built-up','Water','Shrubland'],IMP_WC=[30,10,50,80,20]; // planner classes, and the WorldCover code each is stored as
const impMem=new Map(),impG=new Map(),impUsed={dem:0,clut:0};
function impList(){try{const a=JSON.parse(localStorage.getItem(IMP_KEY));return Array.isArray(a)?a:[]}catch(e){return[]}}
function impStore(a){try{localStorage.setItem(IMP_KEY,JSON.stringify(a))}catch(e){}}
const impOverlap=(a,b)=>a&&b&&a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
async function impDir(){const r=await navigator.storage.getDirectory();return r.getDirectoryHandle('imports',{create:true})}
// Keep a copy of the file in this browser's private storage, so it is there next time without choosing it again.
async function impKeep(id,file){try{if(!(navigator.storage&&navigator.storage.getDirectory))return false;const d=await impDir(),h=await d.getFileHandle(id+'.tif',{create:true});if(!h.createWritable)return false;const w=await h.createWritable();await file.stream().pipeTo(w);return true}catch(e){return false}}
async function impFile(id){if(impMem.has(id))return impMem.get(id);const d=await impDir(),f=await (await d.getFileHandle(id+'.tif')).getFile();impMem.set(id,f);return f}
async function impOpen(f){if(impG.has(f.id))return impG.get(f.id);const g=await gtOpen(await impFile(f.id));impG.set(f.id,g);return g}
// What a file probably is: colour or JPEG images are maps; a single band with few distinct values is clutter; otherwise heights.
async function impGuess(g){const L=g.L0;if(L.comp===7||L.spp>=3)return{kind:'map',vals:[]};const v=[...await gtSurvey(g,48)].filter(x=>!isNaN(x)),u=[...new Set(v)].sort((a,b)=>a-b);
const few=u.length<=40&&u.every(x=>Number.isInteger(x));return{kind:few?'clut':L.sf===3||L.bps>=16?'dem':'map',vals:few?u:[]}}
// Starting guess for clutter classes: ESA WorldCover and CORINE codes are recognised; anything else starts as open ground.
function impClsGuess(vals){const WC={10:1,20:4,30:0,40:0,50:2,60:0,70:0,80:3,90:0,95:1,100:0};if(vals.length&&vals.every(v=>v in WC))return{cls:Object.fromEntries(vals.map(v=>[v,WC[v]])),known:'ESA WorldCover'};
if(vals.length&&vals.every(v=>v>=111&&v<=523))return{cls:Object.fromEntries(vals.map(v=>[v,v<200?2:v<300?0:v<320?1:v<330?4:v<400?0:v<500?0:3])),known:'CORINE'};return{cls:Object.fromEntries(vals.map(v=>[v,0])),known:''}}
// A height file named as a surface model (DSM, surface) starts as Surface; any other height file starts as Elevation.
function impKindFor(kind,name){return kind==='dem'&&/dsm|surface/i.test(name)?'surf':kind}
// Import files: check each one, guess what it is, keep a copy, and use it straight away.
async function impImport(files,before){const msg=$('impmsg'),done=[],bad=[],had=impList();for(const file of files){msg.textContent=`Reading ${file.name}…`;try{const g=await gtOpen(file),box=gtBox(g),res=gtRes(g),gu=await impGuess(g),vals=gu.vals,kind=impKindFor(gu.kind,file.name),id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
impMem.set(id,file);impG.set(id,g);const kept=await impKeep(id,file),guess=kind==='clut'?impClsGuess(vals):{cls:{},known:''};
const f={id,name:file.name.slice(0,80),kind,crs:g.crs.name,w:g.L0.w,h:g.L0.h,res,box,bytes:file.size,levels:g.levels.length,vals,cls:guess.cls,known:guess.known,kept,at:Date.now()};// The same file again (same name and ground) replaces the copy you had, and keeps how you set it up.
const old=had.find(q=>q.name===f.name&&q.box.every((v,i)=>Math.abs(v-box[i])<1e-4));if(old){f.kind=old.kind;if(old.kind==='clut'&&String(old.vals)===String(f.vals)){f.cls=old.cls;f.known=old.known}f.re=1;impStore(impList().filter(q=>q.id!==old.id));impMem.delete(old.id);impG.delete(old.id);impTiles.clear();try{await(await impDir()).removeEntry(old.id+'.tif')}catch(e){}}
impStore([...impList(),f]);done.push(f)}
catch(e){bad.push(`${file.name}: ${e.message||e}`)}}
const tail=(before?' '+before:'')+(bad.length?` Could not use ${bad.join('; ')}.`:'');if(!done.length){msg.textContent=tail.trim();impRender();return}
const here=done.filter(f=>impOverlap(f.box,aoBox()));msg.textContent=`Imported ${done.map(f=>`${f.name} (${IMP_KINDS[f.kind].toLowerCase()}${f.re?', replacing the copy you had':''})`).join(', ')}.`+(done.some(f=>!f.kept)?' This browser could not keep a copy, so you will need to import again next time.':'')+(done.some(f=>f.kind==='clut'&&!f.known)?' Match the clutter classes below.':'')+(done.length&&!here.length?' None of it covers the current area.':'')+tail;
impLayers();if(done.some(f=>f.kind==='map'&&impOverlap(f.box,aoBox()))){set.layer='imp';$('layer').value='imp';save()}impRender();if(here.some(f=>f.kind!=='map'))impReload();else draw()}
async function impRemove(id){const f=impList().find(q=>q.id===id);impStore(impList().filter(q=>q.id!==id));impMem.delete(id);impG.delete(id);try{const d=await impDir();await d.removeEntry(id+'.tif')}catch(e){}
for(const k of[...impTiles.keys()])impTiles.delete(k);impLayers();impRender();$('impmsg').textContent=f?`Removed ${f.name}.`:'';if(f&&f.kind!=='map'&&impOverlap(f.box,aoBox()))impReload();else draw()}
async function impSet(id,ch){const L=impList(),f=L.find(q=>q.id===id);if(!f)return;
if(ch.kind==='clut'&&!(f.vals&&f.vals.length)){try{const g=await impOpen(f),u=[...new Set([...await gtSurvey(g,48)].filter(x=>!isNaN(x)))].sort((a,b)=>a-b).slice(0,60);const gs=impClsGuess(u);ch={...ch,vals:u,cls:gs.cls,known:gs.known};impOpenCls=id}catch(e){}}
Object.assign(f,ch);impStore(L);impTiles.clear();impLayers();impRender();if(impOverlap(f.box,aoBox()))impReload()}
// Reload the area so new elevation or clutter takes effect.
async function impReload(){if(!terrainReady&&!terrErr)return;$('impmsg').textContent=$('impmsg').textContent.replace(/ Reloading the area…| Area reloaded\./g,'')+' Reloading the area…';ipbRes=null;ipbTried=null;try{terrErr='';await loadAll();save();renderList();analyse();ipbChanged();$('areamsg').textContent='Area reloaded with your data.';$('impmsg').textContent=$('impmsg').textContent.replace(' Reloading the area…',' Area reloaded.')}catch(e){terrErr=e.message||String(e);$('areamsg').textContent='Could not load terrain: '+terrErr;renderList();draw();analyse()}}

/* ---------- using the data for the area ---------- */
// Full-resolution pixel position of every terrain grid point in a file. Exact at every 25th point, interpolated between.
function impPix(g){const s=25,m=Math.ceil((T-1)/s)+1,pos=Array.from({length:m},(_,k)=>Math.min(k*s,T-1)),NX=new Float64Array(m*m),NY=new Float64Array(m*m);
for(let b=0;b<m;b++)for(let a=0;a<m;a++){const[la,lo]=xy2ll((pos[a]+.5)*CS,(pos[b]+.5)*CS),[x,y]=gtPix(g,la,lo);NX[b*m+a]=x;NY[b*m+a]=y}
const px=new Float64Array(T*T),py=new Float64Array(T*T),cell=i=>{const k=Math.min(Math.floor(i/s),m-2);return[k,(i-pos[k])/(pos[k+1]-pos[k])]};
for(let j=0;j<T;j++){const[b,v]=cell(j);for(let i=0;i<T;i++){const[a,u]=cell(i),q=b*m+a,w00=(1-u)*(1-v),w10=u*(1-v),w01=(1-u)*v,w11=u*v;
px[j*T+i]=NX[q]*w00+NX[q+1]*w10+NX[q+m]*w01+NX[q+m+1]*w11;py[j*T+i]=NY[q]*w00+NY[q+1]*w10+NY[q+m]*w01+NY[q+m+1]*w11}}return{px,py}}
// Does your data of one kind cover the whole area (checked at 7 × 7 points)?
async function impCovers(kind){const F=impList().filter(f=>f.kind===kind&&impOverlap(f.box,aoBox()));if(!F.length)return false;const G=[];for(const f of F)try{G.push(await impOpen(f))}catch(e){}
for(let b=0;b<7;b++)for(let a=0;a<7;a++){const[la,lo]=xy2ll(AREA*(a+.5)/7,AREA*(b+.5)/7);if(!G.some(g=>{const[x,y]=gtPix(g,la,lo);return x>=0&&y>=0&&x<g.L0.w&&y<g.L0.h}))return false}return true}
// Write your data into the terrain grid (heights) or the land-cover grid (classes). Finer files are applied last, so they win.
// Returns a map of which grid points your data gave a value for.
async function impFill(kind){const F=impList().filter(f=>f.kind===kind&&impOverlap(f.box,aoBox())).sort((a,b)=>b.res-a.res),hit=new Uint8Array(T*T);
for(const f of F){let g;try{g=await impOpen(f)}catch(e){$('impmsg').textContent=`${f.name} could not be read: ${e.message||e}. Import it again.`;continue}
const{px,py}=impPix(g),L=gtLevel(g,CS),v=await gtSample(g,L,px,py,{bilinear:kind==='dem',progress:(d,n)=>showStatus(`Reading ${f.name}: ${Math.round(100*d/n)}%`)});
for(let k=0;k<T*T;k++){const x=v[k];if(isNaN(x))continue;if(kind==='dem'){if(x>-500&&x<9000){elev[k]=Math.max(0,x);hit[k]=1}}else{const c=f.cls[x];if(c!=null){lcArr[k]=IMP_WC[c];hit[k]=1}}}}return hit}
const impFrac=h=>{let n=0;for(let k=0;k<h.length;k++)n+=h[k]?1:0;return n/h.length};
// Close pinholes: points with no height next to points that have one take their average (two passes, so gaps up to 4 points wide).
function impClose(hit,arr){for(let r=0;r<2;r++){const add=[];for(let j=0;j<T;j++)for(let i=0;i<T;i++){const k=j*T+i;if(hit[k])continue;let s=0,n=0;if(i&&hit[k-1]){s+=arr[k-1];n++}if(i<T-1&&hit[k+1]){s+=arr[k+1];n++}if(j&&hit[k-T]){s+=arr[k-T];n++}if(j<T-1&&hit[k+T]){s+=arr[k+T];n++}if(n)add.push(k,s/n)}
for(let q=0;q<add.length;q+=2){arr[add[q]]=add[q+1];hit[add[q]]=1}}}
// Give every remaining gap the height of the nearest known ground, so the sums have a number, and return the gaps (null if none).
function impFar(hit,arr){const miss=new Uint8Array(T*T),seen=Uint8Array.from(hit),q=new Int32Array(T*T);let h=0,t=0,n=0;for(let k=0;k<T*T;k++)if(hit[k])q[t++]=k;else{miss[k]=1;n++}if(!n)return null;
while(h<t){const k=q[h++],i=k%T;for(const m of[i?k-1:-1,i<T-1?k+1:-1,k-T,k+T])if(m>=0&&m<T*T&&!seen[m]){seen[m]=1;arr[m]=arr[k];q[t++]=m}}return miss}
// Height gaps that your clutter says are water: level water at the lowest shore height around it (the sea if that is 3 m or less).
function impWater(){if(!elevMiss||!lcArr||!impUsed.clut)return;const seen=new Uint8Array(T*T),wet=k=>elevMiss[k]&&WCMAP[lcArr[k]]===3;let left=0;
for(let s=0;s<T*T;s++){if(seen[s]||!wet(s))continue;const q=[s];seen[s]=1;let lo=1e9;for(let h=0;h<q.length;h++){const k=q[h],i=k%T;if(elev[k]<lo)lo=elev[k];for(const m of[i?k-1:-1,i<T-1?k+1:-1,k-T,k+T])if(m>=0&&m<T*T&&!seen[m]&&wet(m)){seen[m]=1;q.push(m)}}
if(lo<=3)lo=0;for(const k of q){elev[k]=lo;elevMiss[k]=0}}
for(let k=0;k<T*T;k++)left+=elevMiss[k];if(!left)elevMiss=null}
// Elevation: skip downloading when your data covers the whole area (so it works with no connection), else fill in over the
// download. Gaps inside your files are filled from the download too; if that can't be had they are marked as no data, never sea level.
{const lt0=loadTerrain;loadTerrain=async function(){impUsed.dem=0;elevMiss=null;
if(!impList().some(f=>f.kind==='dem')){if(!MYDATA)return lt0();terrainReady=false;throw new Error('"Use only my data" is on, but no elevation file has been imported. Import one in Data › Your own map data, or turn the switch off.')}
const full=await impCovers('dem');let hit;
if(full||MYDATA){terrainReady=false;elev.fill(0);hit=await impFill('dem');if(!impFrac(hit)&&MYDATA)throw new Error('none of your elevation files covers this area, and "Use only my data" is on');impClose(hit,elev);
if(impFrac(hit)<1){let got=false;if(!MYDATA)try{await lt0();got=true}catch(e){}
if(got)hit=await impFill('dem');else{elev.fill(0);hit=await impFill('dem');impClose(hit,elev);if(!impFrac(hit))throw new Error('your elevation files hold no heights for this area');elevMiss=impFar(hit,elev)}}}
else{await lt0();hit=await impFill('dem')}
impUsed.dem=impFrac(hit);for(let k=0;k<T*T;k++)clut[k]=elev[k]<=0?3:0;terrainReady=true;terrainChanged()}}
// Clutter: the same, into the land-cover grid the planner already uses.
{const lc0=loadLandCover;loadLandCover=async function(){impUsed.clut=0;const any=impList().some(f=>f.kind==='clut'),none=()=>{lcArr=null;lcState='failed';lcSrc='';$('lcmsg').textContent=`"Use only my data" is on and ${any?'none of your clutter files covers this area':'no clutter file has been imported'}, so all ground is treated as open. Pick a fixed clutter type in Settings if you know the area.`};
if(!any)return MYDATA?none():lc0();const blank=()=>{lcArr=new Uint8Array(T*T).fill(30)};let was='',f=0;
if(MYDATA||await impCovers('clut')){blank();f=impFrac(await impFill('clut'))}
if(f<.999&&!MYDATA){await lc0();if(lcArr)was=lcSrc;else blank();f=impFrac(await impFill('clut'))}
if(!f)return MYDATA?none():was?undefined:lc0();impUsed.clut=f;lcState='ok';lcSrc=was?was+' and your data':'your data';
const cnt=[0,0,0,0,0];for(let k=0;k<T*T;k++)cnt[WCMAP[lcArr[k]]]++;const gap=f<.999?` (${Math.round(100*f)}% of the area, the rest ${was?'from '+was:'has no data and is treated as open ground'})`:'';$('lcmsg').textContent=`Land cover from your data${gap}: ${(100*cnt[1]/(T*T)).toFixed(0)}% woods, ${(100*cnt[2]/(T*T)).toFixed(0)}% built-up, ${(100*cnt[4]/(T*T)).toFixed(0)}% shrubland, ${(100*cnt[3]/(T*T)).toFixed(0)}% water.`}}
{const fc0=fillClutter;fillClutter=function(...a){impWater();return fc0.apply(this,a)}}
{const tc0=terrainChanged;terrainChanged=function(...a){missMake();impLayerFix();const r=tc0.apply(this,a);if(impUsed.dem)$('terrnote').textContent+=` Elevation from your data${impUsed.dem<.999?` (${Math.round(100*impUsed.dem)}% of the area)`:''}.`;if(elevMiss)$('terrnote').textContent+=` No height data for ${missPc()} of the area (hatched).`;return r}}
function impElevNote(){return impUsed.dem?(impUsed.dem<.999&&!elevMiss&&!MYDATA?'Elevation: your data and AWS Terrain Tiles':'Elevation: your data'):''}

/* ---------- your map as a base map ---------- */
LAYERS.imp={n:'Your map (imported)',url:(z,x,y)=>`imp:${z}/${x}/${y}`,max:17,att:'Map: your imported data'};
const impTiles=new Map(),impQ=[];let impBusy=false,impRAF=0;
// The base-map list shows "Your map" only when a map has been imported; its deepest zoom follows the finest sheet.
// With "Use only my data", an online base map (from a plan, say) gives way to your map, or to terrain shading.
function impLayerFix(){if(!layerOk(set.layer)){set.layer=impList().some(f=>f.kind==='map')?'imp':'shade';if($('layer'))$('layer').value=set.layer}}
function impLayers(){const maps=impList().filter(f=>f.kind==='map');if(maps.length){const r=Math.min(...maps.map(f=>f.res));LAYERS.imp.max=Math.max(8,Math.min(19,Math.round(Math.log2(156543.03*Math.cos(AO.lat*DEG)/r))+1))}
if(!maps.length&&set.layer==='imp'){set.layer=MYDATA?'shade':'topo';save()}impLayerFix();const s=$('layer');if(!s)return;s.innerHTML=Object.entries(LAYERS).filter(([k])=>layerOk(k)&&(k!=='imp'||maps.length)).map(([k,l])=>`<option value="${k}">${l.n}</option>`).join('');s.value=set.layer}
// A map tile for the canvas, drawn from your sheets (transparent where they don't cover). Kept in a small cache.
function impTile(url){let t=impTiles.get(url);if(t){impTiles.delete(url);impTiles.set(url,t);return t}
const c=document.createElement('canvas');c.width=c.height=256;t={img:c,ok:false,bad:false};impTiles.set(url,t);while(impTiles.size>300){const k=impTiles.keys().next().value;impTiles.get(k).img.width=0;impTiles.delete(k)}
impQ.push([url,t]);impPump();return t}
async function impPump(){if(impBusy)return;impBusy=true;while(impQ.length){const[url,t]=impQ.pop();if(impTiles.get(url)!==t)continue;try{await impDraw(url,t)}catch(e){t.bad=true}}impBusy=false}
async function impDraw(url,t){const[z,x,y]=url.slice(4).split('/').map(Number),la1=t2lat(y,z),la0=t2lat(y+1,z),lo0=t2lon(x,z),lo1=t2lon(x+1,z);
const F=impList().filter(f=>f.kind==='map'&&impOverlap(f.box,[la0,lo0,la1,lo1])).sort((a,b)=>b.res-a.res);if(!F.length){t.ok=true;return}
const cx2=t.img.getContext('2d'),img=cx2.createImageData(256,256),D=img.data,res=156543.03*Math.cos((la0+la1)/2*DEG)/2**z,M=9;
for(const f of F){let g;try{g=await impOpen(f)}catch(e){continue}const L=gtLevel(g,res),NX=new Float64Array(M*M),NY=new Float64Array(M*M);
for(let b=0;b<M;b++)for(let a=0;a<M;a++){const[px,py]=gtPix(g,t2lat(y+b/(M-1),z),t2lon(x+a/(M-1),z));NX[b*M+a]=px/L.f;NY[b*M+a]=py/L.f}
const groups=new Map();for(let j=0;j<256;j++){const fb=(j+.5)/256*(M-1),b=Math.min(M-2,Math.floor(fb)),v=fb-b;for(let i=0;i<256;i++){const fa=(i+.5)/256*(M-1),a=Math.min(M-2,Math.floor(fa)),u=fa-a,q=b*M+a;
const sx=(NX[q]*(1-u)+NX[q+1]*u)*(1-v)+(NX[q+M]*(1-u)+NX[q+M+1]*u)*v,sy=(NY[q]*(1-u)+NY[q+1]*u)*(1-v)+(NY[q+M]*(1-u)+NY[q+M+1]*u)*v;if(!(sx>=0&&sy>=0&&sx<L.w&&sy<L.h))continue;
const k=Math.floor(sy/L.th)*L.across+Math.floor(sx/L.tw);let gp=groups.get(k);if(!gp)groups.set(k,gp=[]);gp.push(j*256+i,sx,sy)}}
for(const[k,gp]of groups){const s=await gtTileRGBA(g,L,k);if(!s.rgba)continue;const ox=(k%L.across)*L.tw,oy=Math.floor(k/L.across)*L.th;
for(let p=0;p<gp.length;p+=3){const c=Math.min(s.w-1,Math.floor(gp[p+1]-ox)),r=Math.min(s.h-1,Math.floor(gp[p+2]-oy)),si=(r*s.w+c)*4,di=gp[p]*4;if(s.rgba[si+3]<8)continue;D[di]=s.rgba[si];D[di+1]=s.rgba[si+1];D[di+2]=s.rgba[si+2];D[di+3]=255}}}
cx2.putImageData(img,0,0);t.ok=true;if(!impRAF)impRAF=requestAnimationFrame(()=>{impRAF=0;draw();if(bv.on)bDraw()})}

/* ---------- Area › Your own map data ---------- */
const impMB=b=>b>=1e9?(b/1e9).toFixed(1)+' GB':b>=1e6?Math.round(b/1e6)+' MB':Math.max(1,Math.round(b/1e3))+' kB';
async function impCoverText(f){const b=aoBox();if(!impOverlap(f.box,b))return'outside the current area';if(f.kind==='off')return'';
try{const g=await impOpen(f);let n=0;for(let j=0;j<5;j++)for(let i=0;i<5;i++){const[la,lo]=xy2ll(AREA*(i+.5)/5,AREA*(j+.5)/5),[x,y]=gtPix(g,la,lo);if(x>=0&&y>=0&&x<g.L0.w&&y<g.L0.h)n++}return n===25?'covers the whole area':'covers part of the area'}catch(e){return'cannot be read: import it again'}}
let impOpenCls=null;
async function impRender(){const U=$('implist');if(!U)return;const L=impList();if(!L.length){U.innerHTML=typeof ftList==='function'&&ftList().length?'':'<li><span class="note">No files imported.</span></li>';return}
const cov=await Promise.all(L.map(impCoverText));
U.innerHTML=L.map((f,i)=>`<li class="tl"><div><b>${esc(f.name)}</b> <small>${impMB(f.bytes)}</small></div><div class="note">${esc(f.crs)} · ${f.res<1?f.res.toFixed(2):Math.round(f.res)} m pixels · ${f.w} × ${f.h}${f.levels>1?` · ${f.levels-1} overviews`:''} · ${esc(cov[i])}${f.kept?'':' · <span class="warn">not kept: import again next time</span>'}</div>
<div class="row"><label style="display:flex;align-items:center;gap:6px;color:var(--ink)">Use as<select data-ik="${f.id}" style="width:auto">${Object.entries(IMP_KINDS).map(([k,n])=>`<option value="${k}"${k===f.kind?' selected':''}>${n}</option>`).join('')}</select></label>
${f.kind==='clut'?`<button class="btn" data-ic="${f.id}">${impOpenCls===f.id?'Hide classes':'Match classes'}</button>`:''}<button class="btn warn" data-ir="${f.id}">Remove</button></div>
${f.kind==='clut'&&impOpenCls===f.id?`<div class="note">${f.known?`Recognised as ${esc(f.known)} codes; check the matches.`:'Choose what each value in the file means.'} Values found in the file:</div><div class="grid2">${(f.vals||[]).map(v=>`<label>Value ${v}<select data-iv="${f.id}" data-v="${v}">${IMP_CLS.map((n,c)=>`<option value="${c}"${f.cls[v]==c?' selected':''}>${n}</option>`).join('')}</select></label>`).join('')||'<span class="note">No values found.</span>'}</div>`:''}</li>`).join('')}
$('impbtn').addEventListener('click',()=>$('impfile').click());
$('impfile').addEventListener('change',e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)ftFiles(fs)});
$('implist').addEventListener('change',e=>{const k=e.target.closest('[data-ik]'),v=e.target.closest('[data-iv]');
if(k)impSet(k.dataset.ik,{kind:k.value});else if(v){const f=impList().find(q=>q.id===v.dataset.iv);if(f)impSet(f.id,{cls:{...f.cls,[v.dataset.v]:+v.value},known:f.known})}});
$('implist').addEventListener('click',e=>{const c=e.target.closest('[data-ic]'),r=e.target.closest('[data-ir]');if(c){impOpenCls=impOpenCls===c.dataset.ic?null:c.dataset.ic;impRender()}
else if(r){if(!r.dataset.sure){r.dataset.sure=1;r.textContent='Tap again to remove';setTimeout(()=>{if(r.isConnected){delete r.dataset.sure;r.textContent='Remove'}},4000);return}impRemove(r.dataset.ir)}});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='data')impRender()});
// A plan saved with "Your map" opened on a laptop without the map falls back to the topographic map.
{const ap0=apply;apply=function(...a){const r=ap0.apply(this,a);if(set.layer==='imp'&&!impList().some(f=>f.kind==='map'))set.layer='topo';impLayerFix();return r}}
// The switch. Turning it on takes effect at once; turning it off reloads the page, because the browser's block can't be lifted.
$('mydata').checked=MYDATA;$('mydata').addEventListener('change',e=>{myDataSet(e.target.checked);if(!e.target.checked){save();$('impmsg').textContent='Turning online data back on…';location.reload();return}
tiles.clear();btiles.clear();ipbOsmCache.clear();impLayers();save();hdrRender();areasRender();$('impmsg').textContent='';impReload()});
impLayers();impRender();
