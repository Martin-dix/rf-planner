/* RF coverage planner: Feature data you import (masts, power lines, airfields, radars, place names) from GeoPackage, GeoJSON,
   Shapefile and KML/KMZ, and importing a whole folder. Each layer is given a use: EM IPB and place search then take it in place of
   OpenStreetMap. Like your GeoTIFFs, it is kept in this browser on this device, never uploaded and never put in plan files. */
const FT_KEY='rfplanner.features',FT_MEMO='rfplanner.ftmemo',ftMem=new Map();
const FT_KINDS={mast:'Masts and towers',bc:'Broadcast sites',radar:'Radar sites',power:'Power lines',air:'Airfields',place:'Place names',overlay:'Overlay (show on the map)',off:'Not used'};
const FT_FIELDS={mast:['name','type'],bc:['name','h'],radar:['name'],power:['kv'],air:['name','type'],place:['name','type'],overlay:['name'],off:[]};
const FT_FN={name:'Name',type:'Type',kv:'Voltage',h:'Height (m)'};
const FT_SRC={mast:'tx',bc:'bc',radar:'rd',power:'pl',air:'af',place:'pc'};
function ftList(){try{const a=JSON.parse(localStorage.getItem(FT_KEY));return Array.isArray(a)?a:[]}catch(e){return[]}}
function ftStore(a){try{localStorage.setItem(FT_KEY,JSON.stringify(a));return true}catch(e){return false}}
async function ftDir(){const r=await navigator.storage.getDirectory();return r.getDirectoryHandle('features',{create:true})}
async function ftKeep(id,D){ftMem.set(id,D);try{if(!(navigator.storage&&navigator.storage.getDirectory))return false;const h=await(await ftDir()).getFileHandle(id+'.json',{create:true}),w=await h.createWritable();await w.write(JSON.stringify(D));await w.close();return true}catch(e){return false}}
async function ftData(id){if(ftMem.has(id))return ftMem.get(id);try{const D=JSON.parse(await(await(await(await ftDir()).getFileHandle(id+'.json')).getFile()).text());ftMem.set(id,D);return D}catch(e){return null}}
// A KML layer is stored as the overlay reader gives it (with its folders and icons); other layers as plain features.
const ftFeats=D=>!D?[]:D.kml?D.kml.feats.map(f=>({x:{Name:f.n,...(f.x||{})},g:f.g})):D.feats;

/* ---------- guessing what a layer is ---------- */
function ftGuessFields(fields,sample){const find=(...R)=>{for(const r of R){const f=fields.find(n=>r.test(n));if(f)return f}return''};
return{name:find(/^(name|name_?1|nam|namn|label|title|site_?name|full_?name|dist_?name|text_?string)$/i,/name/i,/^(nam|label|title|text)/i),type:find(/^(type|local_?type|tower_?type|class|category|use|function|kind|aerodrome_?type)$/i,/type|class|categ/i,/^(f_?code|use)/i),
kv:find(/volt/i,/^kva?$/i,/(^|_)kv(_|$)/i),h:find(/^(height|height_m|hgt)$/i,/height|hgt/i)}}
function ftGuess(L){const t=`${L.name} ${L.fields.join(' ')}`.replace(/_/g,' ').toLowerCase(),n=L.name.replace(/[_-]/g,' ').toLowerCase(),codes=new Set(L.feats.slice(0,200).map(f=>String(f.x.F_CODE||f.x.FCODE||f.x.f_code||'').toUpperCase())),has=c=>codes.has(c);
const map=ftGuessFields(L.fields);let k='off';
if(L.gt!=='pt'&&(/power ?line|transmission|electric|overhead|pylon ?line|\bhv\b/.test(n)||map.kv||has('AT030')))k='power';
else if(/radar/.test(n)||has('AT045'))k='radar';else if(/airfield|airport|aerodrome|air ?base|heliport/.test(n)||has('GB005'))k='air';
else if(/broadcast|\btv\b|television/.test(n))k='bc';else if(/mast|tower|telecom|comms?\b|antenna|cell ?site|base ?station/.test(n)&&!/water|church|cooling/.test(n)||has('AT080'))k='mast';
else if(/place|gazetteer|settlement|town|populated|toponym|locality|geographic ?names?|named ?location/.test(n)||has('ZD040'))k='place';
return{kind:k,map}}
const ftSig=L=>L.name.toLowerCase()+'|'+[...L.fields].sort().join();
function ftMemo(){try{return JSON.parse(localStorage.getItem(FT_MEMO))||{}}catch(e){return{}}}

/* ---------- looking through what was chosen ---------- */
const FT_SIDE=/\.(tfw|tifw|wld|prj|dbf|shx|cpg|sbn|sbx|qix|qpj|qml|qlr|sld|lyrx?|ovr|cst|ind|atx|xml|gpkg-(wal|shm|journal)|ds_store|ini|txt|pdf|docx?|md)$/i;
const FT_HINT={dt0:'DTED heights: ask for GeoTIFF',dt1:'DTED heights: ask for GeoTIFF',dt2:'DTED heights: ask for GeoTIFF',ecw:'ECW picture: ask for GeoTIFF',sid:'MrSID picture: ask for GeoTIFF',ntf:'NITF picture: ask for GeoTIFF',nitf:'NITF picture: ask for GeoTIFF',jp2:'JPEG 2000 picture: ask for GeoTIFF',asc:'text grid: ask for GeoTIFF',gdb:'File Geodatabase: ask for GeoPackage',gml:'GML: ask for GeoPackage',csv:'table: ask for GeoPackage',tab:'MapInfo: ask for GeoPackage',mbtiles:'map tiles: ask for GeoTIFF'};
const ftExt=n=>(n.match(/\.([^.\/]+)$/)||['',''])[1].toLowerCase();
// Files → things that can be imported, with what each one is. F is [{file, path}].
async function ftScan(F,say){const items=[],bad=[],base=p=>p.replace(/\.[^.\/]+$/,'').toLowerCase();let all=[],gdb=new Set();
for(const q of F){const g=q.path.match(/^(.*?\.gdb)\//i);if(g){gdb.add(g[1]);continue}if(ftExt(q.path)!=='zip'){all.push(q);continue}
say(`Opening ${q.file.name}…`);try{for(const[n,d]of await olUnzip(await q.file.arrayBuffer()))if(!/(^|\/)(__MACOSX|\._)/.test(n)){const z=new Blob([d]);z.name=n.split('/').pop();all.push({file:z,path:q.path+'/'+n})}}catch(e){bad.push({n:q.path,w:e.message||String(e)})}}
for(const g of gdb)bad.push({n:g,w:FT_HINT.gdb});const by=new Map(all.map(q=>[q.path.toLowerCase(),q]));
for(const q of all){const x=ftExt(q.path),nm=q.path.split('/').pop();if(/^\./.test(nm))continue;say(`Looking at ${nm}…`);
try{if(x==='tif'||x==='tiff'){const g=await gtOpen(q.file),{kind}=await impGuess(g);items.push({t:'tif',q,n:nm,d:{dem:'Elevation',clut:'Clutter',map:'Map picture'}[kind],k:kind,here:impOverlap(gtBox(g),aoBox())})}
else if(x==='shp'){const s=e=>by.get(base(q.path)+'.'+e),w=[];if(!s('dbf'))w.push('no .dbf, so names and details are missing');if(!s('prj'))w.push('no .prj, so the coordinate system is a guess');items.push({t:'shp',q,dbf:s('dbf'),prj:s('prj'),cpg:s('cpg'),n:nm,d:'Shapefile layer',k:'feat',warn:w.join('; ')})}
else if(x==='gpkg'){const g=await gpList(q.file),n=g.layers.length,wal=by.get(q.path.toLowerCase()+'-wal');if(!n)throw new Error('it has no feature layers'+(g.tiles?' (map pictures only: ask for GeoTIFF)':''));items.push({t:'gpkg',q,n:nm,d:`GeoPackage, ${n} layer${n===1?'':'s'}: ${g.layers.map(l=>l.name).join(', ').slice(0,160)}`,k:'feat',warn:wal&&wal.file.size?'it was still open in another program, so recent changes may be missing':''})}
else if(x==='geojson'||x==='geojsonl'||x==='json'&&/"(FeatureCollection|Feature)"/.test(await q.file.slice(0,4000).text()))items.push({t:'json',q,n:nm,d:'GeoJSON layer',k:'feat'});
else if(x==='kml'||x==='kmz')items.push({t:'kml',q,n:nm,d:x.toUpperCase()+', added as an overlay',k:'feat'});
else if(!FT_SIDE.test(nm)||(x==='dbf'&&!by.has(base(q.path)+'.shp')))bad.push({n:q.path,w:x==='dbf'?'part of a Shapefile, but its .shp is missing':FT_HINT[x]||'not a type the planner reads'})}
catch(e){bad.push({n:q.path,w:e.message||String(e)})}}return{items,bad}}

/* ---------- importing ---------- */
const ftIoU=(a,b)=>{const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]),A=q=>Math.max(1e-9,(q[2]-q[0])*(q[3]-q[1]));if(w<0||h<0)return 0;return Math.max(1e-9,w*h)/(A(a)+A(b)-Math.max(1e-9,w*h))};
async function ftRead(it,say){const nm=it.n.replace(/\.[^.]+$/,''),buf=async q=>q?await q.file.arrayBuffer():null,txt=async q=>q?await q.file.text():'';
if(it.t==='shp')return{layers:frShp(nm,await buf(it.q),await buf(it.dbf),await txt(it.prj),await txt(it.cpg)),bad:[]};if(it.t==='json')return{layers:frGeoJSON(await txt(it.q),nm),bad:[]};if(it.t==='gpkg')return frGpkg(it.q.file,l=>say(`Reading ${it.n}: ${l}…`));
const D=await olParse(it.n,await buf(it.q)),feats=ftFeats({kml:D}),fs=new Set(),ts=new Set();for(const f of feats){for(const k in f.x)fs.add(k);for(const g of f.g)ts.add(g.t)}return{layers:[{name:nm,crs:'WGS84 lat/long',gt:ts.size===1?[...ts][0]:'mix',fields:[...fs],feats,kml:D}],bad:[]}}
async function ftImport(items,say){const before=ftList(),memo=ftMemo(),done=[],bad=[];
for(const it of items){say(`Reading ${it.n}…`);await new Promise(r=>setTimeout(r,0));let R;try{R=await ftRead(it,say);if(!R.layers.length&&!R.bad.length)throw new Error('it has nothing in it that can be used')}catch(e){bad.push(`${it.n}: ${e.message||e}`);continue}
for(const b of R.bad)bad.push(`${it.n}, ${b}`);for(const L of R.layers){const id='ft'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),box=frBox(L.feats),old=before.find(f=>f.file===it.n&&f.name===L.name&&ftIoU(f.box,box)>.5),g=ftGuess(L),m=old||memo[ftSig(L)];
if(L.kml)g.kind='overlay';const okf=v=>Object.fromEntries(Object.entries(v||{}).filter(([,n])=>!n||L.fields.includes(n))),ex={};for(const k of L.fields){const f=L.feats.find(q=>q.x[k]);if(f)ex[k]=String(f.x[k]).slice(0,30)}
const f={id,file:it.n.slice(0,80),name:L.name.slice(0,80),crs:L.crs,gt:L.gt,n:L.feats.length,box,fields:L.fields.slice(0,80),ex:Object.fromEntries(Object.entries(ex).slice(0,80)),kind:m?m.kind:g.kind,map:{...g.map,...okf(m&&m.map)},at:Date.now()};
f.kept=await ftKeep(id,L.kml?{kml:L.kml}:{feats:L.feats});if(old)await ftRemove(old.id,true);if(!ftStore([...ftList(),f])){bad.push(`${L.name}: this browser has no room left to list it`);continue}if(f.kind==='overlay')await ftOverlay(f);done.push({...f,re:!!old})}}
return{done,bad}}
// Show a layer through the Overlays panel, or take it out again.
async function ftOverlay(f){const D=await ftData(f.id);if(!D)return;const nk=f.map.name,O=D.kml||{folders:[],icons:{},skip:{net:0,img:0},feats:D.feats.map(q=>({f:-1,n:String(q.x[nk]||'').slice(0,120),d:'',x:q.x,s:{},g:q.g,af:olAff(q.x)||undefined}))},id='ol'+f.id,kept=await olKeep(id,O);
olSave([...olList().filter(m=>m.id!==id),{id,name:f.name.slice(0,60),file:f.file,n:O.feats.length,box:f.box,on:1,op:1,col:'',ph:[],off:O.folders.map((q,i)=>q.off?i:-1).filter(i=>i>=0),mem:kept?0:1,skip:O.skip}]);olProj.delete(id);olRender();draw()}
async function ftUnOverlay(id){if(olList().some(m=>m.id==='ol'+id))await ftOlRemove('ol'+id)}
const ftOlRemove=olRemove;olRemove=async function(id){await ftOlRemove(id);const L=ftList(),f=L.find(q=>'ol'+q.id===id);if(f&&f.kind==='overlay'){f.kind='off';ftStore(L);ftRender()}};
async function ftRemove(id,quiet){const f=ftList().find(q=>q.id===id);ftStore(ftList().filter(q=>q.id!==id));ftMem.delete(id);await ftUnOverlay(id);try{await(await ftDir()).removeEntry(id+'.json')}catch(e){}if(!quiet){ftRender();$('impmsg').textContent=f?`Removed ${f.name}.`:'';ftChanged()}}
async function ftSet(id,ch){const L=ftList(),f=L.find(q=>q.id===id);if(!f)return;const was=f.kind;Object.assign(f,ch,{map:{...f.map,...(ch.map||{})}});ftStore(L);const M=ftMemo();M[ftSig(f)]={kind:f.kind,map:f.map};const ks=Object.keys(M);while(ks.length>200)delete M[ks.shift()];try{localStorage.setItem(FT_MEMO,JSON.stringify(M))}catch(e){}
if(was==='overlay'&&f.kind!=='overlay')await ftUnOverlay(id);if(f.kind==='overlay')await ftOverlay(f);ftRender();ftChanged()}
// EM IPB picks up the change at once if its results are showing.
function ftChanged(){if(typeof ipbRes==='undefined'||!ipbRes)return;const R=ipbRes;R.osm=null;for(const t of R.towns||[])t.name='';ipbOsmLoad(R).finally(()=>ipbNameTowns(R));ipbPanel();draw()}
// Import everything chosen: GeoTIFFs through their own importer, the rest as feature layers.
async function ftRun(items,badScan){const msg=t=>{$('impmsg').textContent=t};const tif=items.filter(i=>i.t==='tif'),ft=items.filter(i=>i.t!=='tif'),R=ft.length?await ftImport(ft,msg):{done:[],bad:[]},out=[];
if(R.done.length)out.push(`Imported ${R.done.map(f=>`${f.name} (${f.n.toLocaleString('en-GB')} item${f.n===1?'':'s'}, ${FT_KINDS[f.kind].replace(/ \(.*/,'').toLowerCase()}${f.re?', replacing the copy you had':''})`).join(', ')}.`);
const off=R.done.filter(f=>f.kind==='off').length;if(off)out.push(`Choose what ${off===1?'the layer':`the ${off} layers`} marked Not used ${off===1?'is':'are'} below.`);if(R.done.some(f=>!f.kept))out.push('This browser could not keep a copy, so you will need to import again next time.');
const bad=[...R.bad,...(badScan||[]).map(b=>`${b.n}: ${b.w}`)];if(bad.length)out.push(`Not imported: ${bad.join('; ')}.`);ftRender();if(R.done.length)ftChanged();if(tif.length)await impImport(tif.map(i=>i.q.file),out.join(' '));else msg(out.join(' ')||'Nothing to import.')}
async function ftFiles(files){openTab('data');const r=await ftScan([...files].map(f=>({file:f,path:f.name})),t=>{$('impmsg').textContent=t});await ftRun(r.items,r.bad)}

/* ---------- a whole folder ---------- */
const FT_MAXF=5000;let ftPlan=null;
async function ftWalk(h,path,out){for await(const e of h.values()){if(out.length>=FT_MAXF){out.more=true;return}if(e.kind==='directory')await ftWalk(e,path+e.name+'/',out);else out.push({file:await e.getFile(),path:path+e.name})}}
async function ftEntries(E){const out=[],one=async(e,path)=>{if(out.length>=FT_MAXF){out.more=true;return}if(e.isFile)out.push({file:await new Promise((a,b)=>e.file(a,b)),path:path+e.name});else{const rd=e.createReader();for(;;){const k=await new Promise((a,b)=>rd.readEntries(a,b));if(!k.length)break;for(const q of k)await one(q,path+e.name+'/')}}};for(const e of E)await one(e,'');return out}
async function ftFolder(F,name){openTab('data');ftPlan=null;ftPlanRender();const r=await ftScan(F,t=>{$('impmsg').textContent=t});$('impmsg').textContent='';const od={dem:0,clut:1,map:2,feat:3};r.items.sort((a,b)=>od[a.k]-od[b.k]||a.n.localeCompare(b.n));ftPlan={name,more:F.more,...r,on:r.items.map(()=>true)};ftPlanRender()}
function ftPlanRender(){const B=$('impplan');if(!B)return;const P=ftPlan;B.hidden=!P;if(!P){B.innerHTML='';return}const c=k=>P.items.filter(i=>i.k===k).length,s=(n,a,b)=>n?`${n} ${n===1?a:b}`:'',sum=[s(c('dem'),'elevation file','elevation files'),s(c('clut'),'clutter file','clutter files'),s(c('map'),'map sheet','map sheets'),s(c('feat'),'feature file','feature files'),s(P.bad.length,'file it can’t use','files it can’t use')].filter(Boolean).join(', ');
B.innerHTML=`<h3>${esc(P.name||'Folder')}: ${sum||'nothing to import'}</h3>${P.more?`<p class="note warn">Only the first ${FT_MAXF.toLocaleString('en-GB')} files were looked at. Choose a smaller folder for the rest.</p>`:''}${P.items.length?'<p class="note">Untick anything you don’t want.</p>':''}<ul class="res">${P.items.map((i,k)=>`<li class="tl"><label class="chk"><input type="checkbox" data-pk="${k}"${P.on[k]?' checked':''}> <b>${esc(i.n)}</b></label><div class="note">${esc(i.d)}${i.t==='tif'&&!i.here?' · outside the current area':''}${i.q.path!==i.n?` · ${esc(i.q.path)}`:''}${i.warn?`<br><span class="warn">${esc(i.warn)}</span>`:''}</div></li>`).join('')}</ul>
${P.bad.length?`<details><summary>${P.bad.length} it can’t use</summary><ul class="res">${P.bad.slice(0,200).map(b=>`<li class="tl"><div>${esc(b.n)}</div><div class="note">${esc(b.w)}</div></li>`).join('')}</ul></details>`:''}<div class="row">${P.items.length?`<button class="btn pri" id="ppgo">Import ${P.on.filter(Boolean).length} file${P.on.filter(Boolean).length===1?'':'s'}</button>`:''}<button class="btn" id="ppno">Cancel</button></div>`}
$('impplan').addEventListener('change',e=>{const k=e.target.dataset.pk;if(k===undefined)return;ftPlan.on[+k]=e.target.checked;const n=ftPlan.on.filter(Boolean).length,b=$('ppgo');b.textContent=`Import ${n} file${n===1?'':'s'}`;b.disabled=!n});
$('impplan').addEventListener('click',e=>{if(e.target.id==='ppno'){ftPlan=null;ftPlanRender()}else if(e.target.id==='ppgo'){const it=ftPlan.items.filter((_,k)=>ftPlan.on[k]);ftPlan=null;ftPlanRender();ftRun(it)}});
$('impdir').addEventListener('click',async()=>{if(!window.showDirectoryPicker){$('impdirin').click();return}let h;try{h=await window.showDirectoryPicker()}catch(e){if(e&&e.name!=='AbortError')$('impdirin').click();return}$('impmsg').textContent='Looking through the folder…';const F=[];try{await ftWalk(h,'',F)}catch(e){$('impmsg').textContent=`Could not read the folder: ${e.message||e}.`;return}ftFolder(F,h.name)});
$('impdirin').addEventListener('change',e=>{const F=[...e.target.files].map(f=>({file:f,path:(f.webkitRelativePath||f.name).replace(/^[^/]*\//,'')})),n=(e.target.files[0]&&e.target.files[0].webkitRelativePath||'').split('/')[0];e.target.value='';if(F.length>FT_MAXF){F.length=FT_MAXF;F.more=true}if(F.length)ftFolder(F,n)});

/* ---------- the list ---------- */
function ftRender(){const U=$('ftlist');if(!U)return;if(!impList().length)impRender();const b=aoBox(),sel=(f,k)=>`<label>${FT_FN[k]}<select data-fk="${k}" data-fi="${f.id}"><option value="">None</option>${f.fields.map(n=>`<option value="${esc(n)}"${f.map[k]===n?' selected':''}>${esc(n)}${f.ex&&f.ex[n]?` (${esc(f.ex[n])})`:''}</option>`).join('')}</select></label>`;
U.innerHTML=ftList().map(f=>{const w=f.kind==='power'&&f.gt==='pt'?'Power lines need line shapes, and this layer only has points.':f.kind==='place'&&!f.map.name?'Choose which field holds the name.':'',here=f.box[0]<b[3]&&f.box[2]>b[1]&&f.box[1]<b[2]&&f.box[3]>b[0];
return `<li class="tl"><div><b>${esc(f.name)}</b> <small>${esc(f.file)}</small></div><div class="note">${f.n.toLocaleString('en-GB')} ${{pt:'point',ln:'line',pg:'area',mix:'item'}[f.gt]}${f.n===1?'':'s'} · ${esc(f.crs)}${here?'':' · outside the current area'}${f.kept?'':' · <span class="warn">not kept: import again next time</span>'}</div>
<div class="row"><label style="display:flex;align-items:center;gap:6px;color:var(--ink)">Use as<select data-fu="${f.id}" style="width:auto">${Object.entries(FT_KINDS).map(([k,n])=>`<option value="${k}"${k===f.kind?' selected':''}>${n}</option>`).join('')}</select></label><button class="btn warn" data-fr="${f.id}">Remove</button></div>${FT_FIELDS[f.kind].length&&f.fields.length?`<div class="grid2">${FT_FIELDS[f.kind].map(k=>sel(f,k)).join('')}</div>`:''}${w?`<div class="note warn">${w}</div>`:''}</li>`}).join('')}
$('ftlist').addEventListener('change',e=>{const d=e.target.dataset;if(d.fu)ftSet(d.fu,{kind:e.target.value});else if(d.fi)ftSet(d.fi,{map:{[d.fk]:e.target.value}})});
$('ftlist').addEventListener('click',e=>{const r=e.target.closest('[data-fr]');if(!r)return;if(!r.dataset.sure){r.dataset.sure=1;r.textContent='Tap again to remove';setTimeout(()=>{if(r.isConnected){delete r.dataset.sure;r.textContent='Remove'}},4000);return}ftRemove(r.dataset.fr)});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='data')ftRender()});

/* ---------- EM IPB ---------- */
// One position for an item: a point itself, the middle of a line, or the middle of an area.
function ftPos(g){if(g.t==='pt')return g.c;if(g.t==='ln')return g.c[g.c.length>>1];let w=1e9,s=1e9,e=-1e9,n=-1e9;for(const p of g.c[0]){w=Math.min(w,p[0]);e=Math.max(e,p[0]);s=Math.min(s,p[1]);n=Math.max(n,p[1])}return[(w+e)/2,(s+n)/2]}
// Volts or kilovolts, in any of the usual ways ("400kV", "132000", "275;132"): the highest, in kV. 0 when not given.
function ftKv(v){let b=0;for(const m of String(v||'').replace(/(\d),(?=\d{3}\b)/g,'$1').matchAll(/(\d+(?:\.\d+)?)/g)){const n=+m[1];b=Math.max(b,n>=1000?n/1000:n)}return b}
const ftRank=t=>/city|town|capital|urban/i.test(t)?3:/suburb|hamlet|farm|locality|district|isolated/i.test(t)?1:2;
// Your own layers for the analysis box, in the same form as the OpenStreetMap data. src says which layers gave what.
async function ftOwn(){const o={tx:[],bc:[],rd:[],af:[],pl:[],plKm:0,pc:[],src:{},low:0,noKv:0},L=ftList().filter(f=>FT_SRC[f.kind]);if(!L.length)return o;const b=aoBox(),[bx0,by0,bx1,by1]=ipbBox(),inA=(x,y)=>x>=bx0&&x<=bx1&&y>=by0&&y<=by1&&ipbIn(x,y);
// The same item supplied twice (say as a Shapefile and in a GeoPackage) counts once.
const seen=new Set(),dup=k=>seen.has(k)||!seen.add(k),r3=p=>p[0].toFixed(3)+','+p[1].toFixed(3);
for(const f of L){if(f.box[0]>b[3]||f.box[2]<b[1]||f.box[1]>b[2]||f.box[3]<b[0])continue;const D=await ftData(f.id);if(!D)continue;const mark=k=>{(o.src[k]=o.src[k]||new Set()).add(f.name)},v=(q,k)=>f.map[k]?String(q.x[f.map[k]]||''):'';mark(FT_SRC[f.kind]);
for(const q of ftFeats(D)){const name=v(q,'name').slice(0,50);
if(f.kind==='power'){const kv=ftKv(v(q,'kv'));let any=false;for(const g of q.g){if(g.t!=='ln')continue;const pts=g.c.map(p=>ll2xy(p[1],p[0]));let km=0;for(let i=1;i<pts.length;i++){const[a,c]=[pts[i-1],pts[i]];if(inA((a[0]+c[0])/2,(a[1]+c[1])/2))km+=Math.hypot(c[0]-a[0],c[1]-a[1])/1000}if(!km||dup(`pl${r3(g.c[0])}|${r3(g.c[g.c.length-1])}|${g.c.length}|${Math.round(kv)}`))continue;any=true;if(kv&&kv<100)continue;o.pl.push({pts,kv:Math.round(kv)});o.plKm+=km}if(any&&kv&&kv<100)o.low++;else if(any&&!kv)o.noKv++;continue}
for(const g of q.g[0].t==='pt'?q.g:[q.g[0]]){const p=ftPos(g);if(p[0]<b[1]||p[0]>b[3]||p[1]<b[0]||p[1]>b[2])continue;const[x,y]=ll2xy(p[1],p[0]),ty=v(q,'type');if(dup(f.kind+r3(p)+name.toLowerCase()))continue;if(f.kind==='place'){if(name)o.pc.push({x,y,name:name.slice(0,40),r:ftRank(ty)});continue}if(!inA(x,y))continue;
if(f.kind==='air')o.af.push({x,y,name:name||'Airfield',mil:/milit|air ?force|\braf\b|\baac\b|army|navy/i.test(ty+' '+name),icao:''});
else if(f.kind==='radar'||f.kind==='mast'&&/radar/i.test(ty)){o.rd.push({x,y,name});mark('rd')}else if(f.kind==='bc'||f.kind==='mast'&&/broadcast|\btv\b|televis|\bdab\b|\bfm\b/i.test(ty)){o.bc.push({x,y,name,h:parseFloat(v(q,'h'))||0});mark('bc')}else o.tx.push({x,y,name})}}}
o.bc.sort((a,c)=>c.h-a.h);o.af.sort((a,c)=>c.mil-a.mil);return o}
const FT_ALL=['tx','bc','rd','af','pl','pc'],ftNeed=own=>FT_ALL.some(k=>!own.src[k]);
// Your layers first; OpenStreetMap fills in only the kinds you have none of. src is a list of layer names, 'osm', or missing for no data.
function ftMerge(own,osm,err){if(!osm&&err&&!Object.keys(own.src).length)return{st:'fail',err};const o={st:'ok',src:{},low:own.low,noKv:own.noKv,plKm:0};if(err)o.err=err;if(osm&&osm.from)o.from=osm.from;for(const k of FT_ALL){const s=own.src[k]?own:osm;o[k]=s?s[k]:[];if(k==='pl')o.plKm=s?s.plKm:0;if(own.src[k])o.src[k]=[...own.src[k]];else if(osm)o.src[k]='osm'}return o}

/* ---------- place search ---------- */
const ftNorm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const ftHasPlaces=()=>ftList().some(f=>f.kind==='place'&&f.map.name);
// Best matches in your place names: whole name first, then names that start with it, then any that contain it; bigger places first.
async function ftFind(q,box){const Q=ftNorm(q),out=[];if(!Q)return out;for(const f of ftList()){if(f.kind!=='place'||!f.map.name)continue;for(const e of ftFeats(await ftData(f.id))){const n=e.x[f.map.name];if(!n)continue;const N=ftNorm(n),s=N===Q?0:N.startsWith(Q+' ')?1:N.startsWith(Q)?2:N.includes(Q)?3:9;if(s>3)continue;const p=ftPos(e.g[0]);if(box&&(p[1]<box[0]||p[1]>box[2]||p[0]<box[1]||p[0]>box[3]))continue;const t=f.map.type?String(e.x[f.map.type]||''):'';out.push({n:String(n),t,lat:p[1],lon:p[0],s,r:ftRank(t)})}}
return out.sort((a,b)=>a.s-b.s||b.r-a.r||a.n.length-b.n.length).slice(0,8)}
ftRender();
