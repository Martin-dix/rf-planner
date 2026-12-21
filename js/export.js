/* RF coverage planner: Export: the plan and coverage layers as a KMZ for Google Earth, ATAK, QGIS and ArcGIS, with optional GeoTIFFs. */
/* ---------- export: file building blocks (no page access, so they can be tested) ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC_T[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
const utf8=s=>new TextEncoder().encode(s);
// A ZIP archive with every file stored as it is (KMZ is a ZIP; PNG and TIFF data gain little from compressing again).
function zipStore(files){const parts=[],cent=[];let off=0;const d=new Date(),dt=((d.getFullYear()-1980)<<25|(d.getMonth()+1)<<21|d.getDate()<<16|d.getHours()<<11|d.getMinutes()<<5|(d.getSeconds()>>1))>>>0;
for(const f of files){const name=utf8(f.name),data=f.data instanceof Uint8Array?f.data:utf8(String(f.data)),crc=crc32(data),h=new DataView(new ArrayBuffer(30));
h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint32(10,dt,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
parts.push(new Uint8Array(h.buffer),name,data);const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint32(12,dt,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
cent.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length}
const csz=cent.reduce((n,p)=>n+p.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,csz,true);e.setUint32(16,off,true);
const all=[...parts,...cent,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((n,p)=>n+p.length,0));let p=0;for(const a of all){out.set(a,p);p+=a.length}return out}
// Single-band 32-bit float GeoTIFF on a latitude/longitude (WGS84) grid, north-up. b = {n,s,e,w} in degrees.
function tiffF32(w,h,vals,b,nodata){const tags=[],ex=[];let exOff=0;const T=(id,type,count,v)=>tags.push({id,type,count,v});
const ps=[(b.e-b.w)/w,(b.n-b.s)/h,0],tp=[0,0,0,b.w,b.n,0],gk=[1,1,0,4,1024,0,1,2,1025,0,1,1,2048,0,1,4326,2054,0,1,9102],nd=utf8(String(nodata)+'\0');
T(256,4,1,w);T(257,4,1,h);T(258,3,1,32);T(259,3,1,1);T(262,3,1,1);T(273,4,1,0);T(277,3,1,1);T(278,4,1,h);T(279,4,1,w*h*4);T(284,3,1,1);T(339,3,1,3);
T(33550,12,3,ps);T(33922,12,6,tp);T(34735,3,gk.length,gk);T(42113,2,nd.length,nd);tags.sort((a,c)=>a.id-c.id);
const ifdOff=8,ifdLen=2+tags.length*12+4;let extra=ifdOff+ifdLen;const exts=[];for(const t of tags){const n={2:1,3:2,4:4,12:8}[t.type]*t.count;if(n>4){t.off=extra;exts.push(t);extra+=n+(n&1)}}
const dataOff=extra+(extra%4?4-extra%4:0),buf=new ArrayBuffer(dataOff+w*h*4),v=new DataView(buf);v.setUint16(0,0x4949,true);v.setUint16(2,42,true);v.setUint32(4,ifdOff,true);v.setUint16(ifdOff,tags.length,true);
const put=(t,o)=>{const a=Array.isArray(t.v)||t.v instanceof Uint8Array?t.v:[t.v];for(let i=0;i<t.count;i++){if(t.type===2)v.setUint8(o+i,a[i]);else if(t.type===3)v.setUint16(o+2*i,a[i],true);else if(t.type===4)v.setUint32(o+4*i,a[i],true);else v.setFloat64(o+8*i,a[i],true)}};
tags.forEach((t,i)=>{const o=ifdOff+2+12*i;v.setUint16(o,t.id,true);v.setUint16(o+2,t.type,true);v.setUint32(o+4,t.count,true);if(t.id===273)v.setUint32(o+8,dataOff,true);else if(t.off)v.setUint32(o+8,t.off,true);else put(t,o+8)});
for(const t of exts)put(t,t.off);v.setUint32(ifdOff+2+12*tags.length,0,true);const f=new Float32Array(buf,dataOff,w*h);for(let i=0;i<w*h;i++)f[i]=vals[i];return new Uint8Array(buf)}
// Bounding box in latitude/longitude of the whole area, and the size of a re-fitted grid with square-ish cells.
function llBox(){const c=[[0,0],[AREA,0],[0,AREA],[AREA,AREA],[AREA/2,0],[AREA/2,AREA],[0,AREA/2],[AREA,AREA/2]].map(([x,y])=>xy2ll(x,y));return{n:Math.max(...c.map(q=>q[0])),s:Math.min(...c.map(q=>q[0])),e:Math.max(...c.map(q=>q[1])),w:Math.min(...c.map(q=>q[1]))}}
// For each cell of a latitude/longitude grid, the index of the area cell under it (-1 if outside the area).
function refit(b,w,h){const ix=new Int32Array(w*h);for(let j=0;j<h;j++){const lat=b.n-(j+.5)*(b.n-b.s)/h;for(let i=0;i<w;i++){const[x,y]=ll2xy(lat,b.w+(i+.5)*(b.e-b.w)/w);ix[j*w+i]=x<0||y<0||x>=AREA||y>=AREA?-1:Math.min(R-1,y/RCS|0)*R+Math.min(R-1,x/RCS|0)}}return ix}
// Outlines of each category in an R×R grid (-1 = none): closed or open polylines in grid corner coordinates, then smoothed.
function outlines(cat,n,tol=.6){const segs=new Map(),key=(x,y)=>y*(n+1)+x,add=(c,a,b)=>{if(!segs.has(c))segs.set(c,[]);segs.get(c).push([a,b])},at=(x,y)=>x<0||y<0||x>=n||y>=n?-1:cat[y*n+x];
for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=at(x,y);if(c<0)continue;if(at(x,y-1)!==c)add(c,key(x,y),key(x+1,y));if(at(x+1,y)!==c)add(c,key(x+1,y),key(x+1,y+1));if(at(x,y+1)!==c)add(c,key(x+1,y+1),key(x,y+1));if(at(x-1,y)!==c)add(c,key(x,y+1),key(x,y))}
const res=new Map();for(const[c,S]of segs){const adj=new Map();S.forEach((s,i)=>{for(const p of s){if(!adj.has(p))adj.set(p,[]);adj.get(p).push(i)}});const used=new Uint8Array(S.length),L=[];
for(let i=0;i<S.length;i++){if(used[i])continue;used[i]=1;const pl=[S[i][0],S[i][1]];let end=S[i][1];for(;;){const nx=(adj.get(end)||[]).find(k=>!used[k]);if(nx===undefined)break;used[nx]=1;end=S[nx][0]===end?S[nx][1]:S[nx][0];pl.push(end);if(end===pl[0])break}
const P=pl.map(k=>[k%(n+1),Math.floor(k/(n+1))]),xs=P.map(q=>q[0]),ys=P.map(q=>q[1]);if(pl[0]===end&&Math.max(...xs)-Math.min(...xs)<=1&&Math.max(...ys)-Math.min(...ys)<=1)continue; // drop single-cell specks
L.push(dp(P,tol))}res.set(c,L)}return res}
// Douglas–Peucker simplification (keeps the ends; a closed ring stays closed).
function dp(P,tol){if(P.length<4)return P;const keep=new Uint8Array(P.length);keep[0]=keep[P.length-1]=1;const st=[[0,P.length-1]];
while(st.length){const[a,b]=st.pop();let md=-1,mi=-1;const[ax,ay]=P[a],[bx,by]=P[b],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);for(let i=a+1;i<b;i++){const d=L?Math.abs(dy*(P[i][0]-ax)-dx*(P[i][1]-ay))/L:Math.hypot(P[i][0]-ax,P[i][1]-ay);if(d>md){md=d;mi=i}}
if(md>tol){keep[mi]=1;st.push([a,mi],[mi,b])}}return P.filter((_,i)=>keep[i])}
const kx=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const kcd=s=>'<![CDATA['+String(s).replace(/]]>/g,']]]]><![CDATA[>')+']]>';
// KML colour is aabbggrr.
const kcol=(r,g,b,a=255)=>[a,b,g,r].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const kpt=(x,y)=>{const[la,lo]=xy2ll(x,y);return `${lo.toFixed(6)},${la.toFixed(6)},0`};
const LINKC=[[200,16,46],[217,142,4],[29,138,67]];

/* ---------- export: drawing pictures for the file ---------- */
const canvasBytes=c=>new Promise((ok,no)=>c.toBlob(b=>b?b.arrayBuffer().then(a=>ok(new Uint8Array(a))):no(new Error('Could not make an image')),'image/png'));
// Station icon like the map symbol: blue box (friendly), red diamond (enemy), upside-down triangle (trunk node).
function iconCanvas(role,txt){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),en=ROLES[role].e;g.lineWidth=3;g.strokeStyle='#000';g.lineJoin='round';
if(role==='trunk'){g.fillStyle='#80e0ff';g.beginPath();g.moveTo(4,4);g.lineTo(60,4);g.lineTo(32,60);g.closePath();g.fill();g.stroke()}
else if(en){g.fillStyle='#ff8080';g.beginPath();g.moveTo(32,4);g.lineTo(60,32);g.lineTo(32,60);g.lineTo(4,32);g.closePath();g.fill();g.stroke()}
else{g.fillStyle='#80e0ff';g.fillRect(4,14,56,36);g.strokeRect(4,14,56,36)}
g.fillStyle='#000';g.font=`700 ${txt.length>2?17:20}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,32,role==='trunk'?22:33);return c}
// The legend currently shown under the map, as colour/label pairs.
function legendItems(){const L=$('legend'),items=[];for(const el of L.querySelectorAll('[style*="background"]')){const bg=el.style.background||el.style.backgroundColor;let t='';let s=el.nextSibling;while(s&&!t){t=(s.textContent||'').trim();if(s.nodeType===1&&s.querySelector&&s.querySelector('[style*="background"]'))break;s=s.nextSibling}if(!t)t=(el.parentElement?.textContent||'').trim();if(bg&&t)items.push([bg,t.slice(0,40)])}return items}
function legendCanvas(title,items){const c=document.createElement('canvas'),rowH=26,w=340;c.width=w;c.height=40+rowH*Math.max(1,items.length);const g=c.getContext('2d');g.fillStyle='rgba(255,255,255,.92)';g.fillRect(0,0,w,c.height);g.strokeStyle='#333';g.strokeRect(.5,.5,w-1,c.height-1);
g.fillStyle='#000';g.font='700 15px sans-serif';g.textBaseline='middle';g.fillText(title.slice(0,40),10,20);g.font='14px sans-serif';items.forEach(([bg,t],i)=>{const y=40+i*rowH+rowH/2;g.fillStyle=bg;g.fillRect(10,y-7,26,14);g.strokeStyle='#555';g.strokeRect(10.5,y-6.5,25,13);g.fillStyle='#000';g.fillText(t,44,y)});return c}

/* ---------- export: layers ---------- */
// Snapshot of what the map overlay shows now: colours, values and legend.
function snapLayer(name){if(!ovOn)return null;const d=ov.getContext('2d').getImageData(0,0,R,R).data;return{name,rgba:new Uint8ClampedArray(d),vals:ovVal?Float32Array.from(ovVal,v=>isNaN(v)?-9999:v):null,unit:ovUnit||'',idx:ovIdx?Int32Array.from(ovIdx):null,names:ovNames?[...ovNames]:null,legend:legendItems()}}
// Categories for outlines: one per distinct colour (best-station layers: one per station); many-coloured heat maps get one outline round everything coloured.
function layerCats(L){const cat=new Int32Array(R*R).fill(-1),cols=[],names=[],key=new Map();
for(let i=0;i<R*R;i++){const a=L.rgba[i*4+3];if(!a)continue;const k=L.idx&&L.idx[i]>=0?'s'+L.idx[i]:L.rgba[i*4]+','+L.rgba[i*4+1]+','+L.rgba[i*4+2];let c=key.get(k);if(c===undefined){c=cols.length;key.set(k,c);cols.push([L.rgba[i*4],L.rgba[i*4+1],L.rgba[i*4+2]]);names.push(L.idx&&L.names&&L.idx[i]>=0?L.names[L.idx[i]]:'')}cat[i]=c}
if(cols.length>8){for(let i=0;i<R*R;i++)if(cat[i]>=0)cat[i]=0;return{cat,cols:[[40,40,40]],names:['']}}return{cat,cols,names}}
async function layerFiles(L,k,b,fmt,tif,files){const out=[],W2=2*R,H2=Math.round(2*R*(b.n-b.s)/((b.e-b.w)*Math.cos((b.n+b.s)/2*Math.PI/180)))||2*R,ix=refit(b,W2,H2),dir=`layers/${k}`;
if(fmt!=='line'){const c=document.createElement('canvas');c.width=W2;c.height=H2;const g=c.getContext('2d'),im=g.createImageData(W2,H2);for(let i=0;i<W2*H2;i++){const j=ix[i];if(j<0)continue;for(let q=0;q<4;q++)im.data[i*4+q]=L.rgba[j*4+q]}g.putImageData(im,0,0);files.push({name:dir+'.png',data:await canvasBytes(c)});
out.push(`<GroundOverlay><name>${kx(L.name)} (image)</name><color>ccffffff</color><drawOrder>${k+1}</drawOrder><Icon><href>${dir}.png</href></Icon><LatLonBox><north>${b.n}</north><south>${b.s}</south><east>${b.e}</east><west>${b.w}</west></LatLonBox></GroundOverlay>`)}
if(fmt!=='img'){const{cat,cols,names}=layerCats(L),ol=outlines(cat,R),pm=[];for(const[c,ls]of ol){const col=cols[c],nm=names[c];
pm.push(`<Placemark><name>${kx(L.name)} outline${nm?': '+kx(nm):''}</name><Style><LineStyle><color>${kcol(...col)}</color><width>2.5</width></LineStyle></Style><MultiGeometry>${ls.filter(l=>l.length>1).map(l=>`<LineString><tessellate>1</tessellate><coordinates>${l.map(([x,y])=>kpt(x*RCS,y*RCS)).join(' ')}</coordinates></LineString>`).join('')}</MultiGeometry></Placemark>`)}out.push(`<Folder><name>Outlines</name>${pm.join('')}</Folder>`)}
if(L.legend.length){files.push({name:dir+'-key.png',data:await canvasBytes(legendCanvas(L.name,L.legend))});out.push(`<ScreenOverlay><name>Key</name><Icon><href>${dir}-key.png</href></Icon><overlayXY x="0" y="1" xunits="fraction" yunits="fraction"/><screenXY x="10" y="1" xunits="pixels" yunits="fraction"/><size x="0" y="0" xunits="pixels" yunits="pixels"/></ScreenOverlay>`)}
if(tif&&L.vals){const v=new Float32Array(W2*H2).fill(-9999);for(let i=0;i<W2*H2;i++){const j=ix[i];if(j>=0&&L.rgba[j*4+3]>0)v[i]=L.vals[j]}tif.push({name:L.name.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_').slice(0,60)+'.tif',data:tiffF32(W2,H2,v,b,-9999)})}
return `<Folder><name>${kx(L.name)}</name><description>${kx(L.unit?'Values: '+L.unit+'. ':'')}Phase: ${kx(phases.find(p=>p.id===ph)?.name||'')}</description>${out.join('')}</Folder>`}

/* ---------- export: stations, links and routes ---------- */
function stationsKml(S,icons){return S.map(s=>{const k=typeof milOn==='function'&&milOn()&&milLib()?milKey(s):s.role+'-'+code(s);icons.add(k);const up=s.up&&byId(s.up);
const d=`<b>${kx(ROLES[s.role].n)}</b><br>${kx(gr(s.x,s.y))}<br>Ground ${el(s.x,s.y).toFixed(0)} m, ${kx(CLN[ct(s.x,s.y)])}${up?'<br>Reports to '+kx(up.name):''}<br>${s.radios.map(r=>`${kx(r.net)}: ${r.f} MHz, ${r.p} W, ${r.h} m mast, ${r.g} dBi${r.bw<360?`, ${r.bw}° beam at ${(+r.az).toFixed(1)}° true`:''}`).join('<br>')}`;
return `<Placemark><name>${kx(s.name)}</name><description>${kcd(d)}</description><styleUrl>#i-${kx(k)}</styleUrl><Point><coordinates>${kpt(s.x,s.y)}</coordinates></Point></Placemark>`}).join('')}
const lineKml=(name,a,b,k,desc)=>`<Placemark><name>${kx(name)}</name><description>${kcd(desc)}</description><styleUrl>#l${k}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${kpt(a.x,a.y)} ${kpt(b.x,b.y)}</coordinates></LineString></Placemark>`;
function trunkKml(){return trunkLinks().map(({A,B})=>{const ev=tlinkEval(A,B,+A.h,+B.h),k=ev.good&&ev.clear?2:cls(ev.m,A.f,ev.sg)?1:0,gA=gridBrg(A.x,A.y,B.x,B.y),gB=gridBrg(B.x,B.y,A.x,A.y);
return lineKml(`${A.site.name} ↔ ${B.site.name} (${A.net})`,A,B,k,`${A.f} MHz · ${(Math.hypot(B.x-A.x,B.y-A.y)/1000).toFixed(1)} km<br>${(100*ev.p).toFixed(0)}% (${f1(ev.m)} dB) · ${fzTxt(ev.fz)}<br>Masts ${A.h} m / ${B.h} m<br>${kx(A.site.name)}: ${trueBrg(A.x,A.y,B.x,B.y).toFixed(1)}° true${gA?`, ${gA.b.toFixed(1)}° ${gA.n}`:''}<br>${kx(B.site.name)}: ${trueBrg(B.x,B.y,A.x,A.y).toFixed(1)}° true${gB?`, ${gB.b.toFixed(1)}° ${gB.n}`:''}`)}).join('')}
function netKml(){const E=ents(fr).filter(e=>!isTr(e.band)),nets=[...new Set(E.map(e=>e.net))];return nets.map(n=>{const m=E.filter(e=>e.net===n),L=[];for(let i=0;i<m.length;i++)for(let j=i+1;j<m.length;j++){if(m[i].site===m[j].site)continue;const mg=linkM(m[i],m[j]),sg=LSG;L.push(lineKml(`${m[i].site.name} ↔ ${m[j].site.name}`,m[i],m[j],cls(mg,m[i].f,sg),`${kx(n)} · ${m[i].f} MHz · ${(Math.hypot(m[j].x-m[i].x,m[j].y-m[i].y)/1000).toFixed(1)} km<br>${(100*prob(mg,m[i].f,sg)).toFixed(0)}% (${f1(mg)} dB)`))}return `<Folder><name>${kx(n)}</name>${L.join('')}</Folder>`}).join('')}
function routesKml(S){return S.filter(s=>s.route[ph]&&s.route[ph].length).map(s=>`<Placemark><name>${kx(s.name)} route</name><styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><coordinates>${[...s.route[ph],[s.x,s.y]].map(([x,y])=>kpt(x,y)).join(' ')}</coordinates></LineString></Placemark>`).join('')}

/* ---------- export: the form ---------- */
function expOpts(){const d={file:'',stations:true,trunk:true,nets:false,routes:true,enemy:true,ol:true,ph:'cur',fmt:'both',tif:false,cur:true,net:{},intc:{}};const o=set.exp&&typeof set.exp==='object'?set.exp:{};return{...d,...o,net:{...(o.net||{})},intc:{...(o.intc||{})}}}
function curDesc(){const m=MODES[mode];if(!m)return'';const e=k=>byR(pick[k])?.name,s=k=>byId(pick[k])?.name;const x={cov:e('r'),net:pick.net&&`${pick.net}, ${{all:'overall coverage',best:'best station',rebro:'rebros only'}[set.netView||'all']}`,int:s('s'),site:s('h'),rebro:e('ra')&&e('rb')&&`${e('ra')} to ${e('rb')}`,jam:e('j')&&e('tx')&&`${e('j')} against ${e('tx')}`,emcon:pick.es===0?'all stations':s('es')}[mode];return m.n+(x?': '+x:'')}
function openExport(){const o=expOpts(),nets=[...new Set(ents(fr).map(e=>e.net))],hq=st.filter(s=>s.role==='hq'&&!s.off),rb=n=>ents(e=>fr(e)&&e.net===n&&e.site.role==='rebro').length>0,cur=ovOn&&ovVal!==undefined;
$('reptitle').textContent='Export';$('repprint').hidden=true;$('repopts').hidden=true;document.documentElement.style.removeProperty('--mark');
const ck=(id,on,lab,dis)=>`<label class="chk"><input type="checkbox" id="${id}"${on&&!dis?' checked':''}${dis?' disabled':''}> ${lab}</label>`;
$('repbody').innerHTML=`<h1>Export</h1><h2>Print map (PDF)</h2><p>Puts a frame on the map at a paper size and scale (1:25,000 to 1:100,000). Drag it to the area you want, choose what to show, and make a PDF with grid figures, scale bar and a key. Made on this device.</p><div class="row"><button class="btn pri" id="ex-pm">Set up print map</button></div><h2>KMZ for Google Earth, ATAK, QGIS or ArcGIS</h2><p>Saves the plan as a <b>KMZ</b> file for Google Earth, ATAK, QGIS or ArcGIS. Each item is a layer you can switch on and off there. Coverage is for the current phase (${esc(phases.find(p=>p.id===ph)?.name||'')}).</p>
<label>File name<input id="ex-file" value="${esc(o.file||(AO.name||'rf-plan').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').toLowerCase()||'rf-plan')}"></label>
<h2>Plan</h2><div class="smsecs">${ck('ex-st',o.stations,'Stations')}${ck('ex-tr',o.trunk,'Trunk links')}${ck('ex-nl',o.nets,'Net links (every pair on each net)')}${ck('ex-rt',o.routes,'Routes')}${ck('ex-en',o.enemy,'Enemy positions')}${typeof olList==='function'&&olList().some(olShown)?ck('ex-ol',o.ol,'Imported overlays (shown ones)'):''}</div>
<label>Phases for stations, links and routes<select id="ex-ph"><option value="cur"${o.ph!=='all'?' selected':''}>This phase only</option><option value="all"${o.ph==='all'?' selected':''}>All ${phases.length} phases, one folder each</option></select></label>
<h2>Coverage layers</h2>${cur?ck('ex-cur',o.cur,`What is on the map now: <b>${esc(curDesc())}</b>`):'<p class="note">Nothing is drawn on the map now. Run a tool on the Analyse tab to export its map, or tick layers below.</p>'}
${nets.length?`<h3>Net coverage</h3><div class="scroll"><table class="extab"><thead><tr><th>Net</th><th>Overall coverage</th><th>Best station</th><th>Rebros only</th></tr></thead><tbody>${nets.map(n=>`<tr><td>${esc(n)}</td>${['all','best','rebro'].map(v=>`<td><input type="checkbox" data-exn="${esc(n)}" data-exv="${v}"${o.net[n+'|'+v]&&(v!=='rebro'||rb(n))?' checked':''}${v==='rebro'&&!rb(n)?' disabled title="No rebro on this net"':''} aria-label="${esc(n)} ${v}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="row"><button class="btn" id="ex-nall">Tick overall coverage for every net</button></div>`:''}
${hq.length?`<h3>Intercept footprint</h3><div class="smsecs">${hq.map(s=>`<label class="chk"><input type="checkbox" data-exi="${s.id}"${o.intc[s.id]?' checked':''}> ${esc(s.name)}</label>`).join('')}</div>`:''}
<label>Draw coverage as<select id="ex-fmt"><option value="both"${o.fmt==='both'?' selected':''}>Image and outline</option><option value="img"${o.fmt==='img'?' selected':''}>Image only</option><option value="line"${o.fmt==='line'?' selected':''}>Outline only</option></select></label>
<p class="note">Images look like the app's map but go blocky when zoomed in. Outlines are crisp lines round each area at any zoom, slightly smoothed, and let the map show through.</p>
${ck('ex-tif',o.tif,'Also save a GeoTIFF of each coverage layer, with the values in each cell (for QGIS or ArcGIS)')}
<p class="note">The file holds your unit locations and frequencies: handle it like any document that does. It is made on this device; nothing is uploaded.</p>
<div class="row"><button class="btn pri" id="ex-go">Export</button></div><p id="ex-msg" class="note"></p>`;
$('ex-pm').onclick=()=>{$('report').hidden=true;pmOpen()};
$('ex-nall')&&($('ex-nall').onclick=()=>{for(const c of $('repbody').querySelectorAll('[data-exv="all"]'))c.checked=true});
$('ex-go').onclick=()=>{const n={file:$('ex-file').value.trim().replace(/[^\w\- ]+/g,'').replace(/\s+/g,'-').slice(0,60)||'rf-plan',stations:$('ex-st').checked,trunk:$('ex-tr').checked,nets:$('ex-nl').checked,routes:$('ex-rt').checked,ol:!!($('ex-ol')&&$('ex-ol').checked),enemy:$('ex-en').checked,ph:$('ex-ph').value,fmt:$('ex-fmt').value,tif:$('ex-tif').checked,cur:!!($('ex-cur')&&$('ex-cur').checked),net:{},intc:{}};
for(const c of $('repbody').querySelectorAll('[data-exn]'))if(c.checked)n.net[c.dataset.exn+'|'+c.dataset.exv]=true;for(const c of $('repbody').querySelectorAll('[data-exi]'))if(c.checked)n.intc[c.dataset.exi]=true;set.exp=n;save();runExport(n)};
$('report').hidden=false;$('report').scrollTop=0}

/* ---------- export: building the files ---------- */
const download=(name,bytes,type)=>{const u=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)};
async function runExport(o){const msg=t=>{const m=$('ex-msg');if(m)m.textContent=t},btn=$('ex-go');btn.disabled=true;const sv={mode,pick:JSON.parse(JSON.stringify(pick)),ph,netView:set.netView},hid=[],files=[],tif=[],icons=new Set(),layers=[];let k=0;
try{const b=llBox();
if(o.cur&&ovOn){msg('Adding the map now…');const L=snapLayer(curDesc());if(L)layers.push(await layerFiles(L,k++,b,o.fmt,o.tif?tif:null,files))}
for(const key of Object.keys(o.net)){const i=key.lastIndexOf('|'),n=key.slice(0,i),v=key.slice(i+1);if(!ents(e=>fr(e)&&e.net===n).length)continue;msg(`Net coverage: ${n}, ${v}…`);set.netView=v;await capMode('net',{net:n});const L=snapLayer(`${n}: ${{all:'overall coverage',best:'best station',rebro:'rebros only'}[v]}`);if(L)layers.push(await layerFiles(L,k++,b,o.fmt,o.tif?tif:null,files))}
for(const id of Object.keys(o.intc)){const s=byId(+id);if(!s||s.off)continue;msg(`Intercept footprint: ${s.name}…`);await capMode('int',{s:s.id});const L=snapLayer(`${s.name}: intercept footprint`);if(L)layers.push(await layerFiles(L,k++,b,o.fmt,o.tif?tif:null,files))}
}finally{mode=sv.mode;for(const q of Object.keys(pick))delete pick[q];Object.assign(pick,sv.pick);set.netView=sv.netView}
msg('Writing the file…');if(!o.enemy)for(const s of st)if(ROLES[s.role].e&&!s.off){s.off=true;hid.push(s)}
const plan=[];try{syncPos();const PH=o.ph==='all'?phases.map(p=>p.id):[sv.ph];for(const pid of PH){setPhase(pid);aimAll();const S=st.filter(s=>!s.off),body=[];
if(o.stations)body.push(`<Folder><name>Stations</name>${stationsKml(S,icons)}</Folder>`);if(o.trunk)body.push(`<Folder><name>Trunk links</name>${trunkKml()}</Folder>`);if(o.nets)body.push(`<Folder><name>Net links</name>${netKml()}</Folder>`);if(o.routes)body.push(`<Folder><name>Routes</name>${routesKml(S)}</Folder>`);
plan.push(PH.length>1?`<Folder><name>${kx(phases.find(p=>p.id===pid).name)}</name><visibility>${pid===sv.ph?1:0}</visibility>${body.join('')}</Folder>`:body.join(''))}}
finally{for(const s of hid)delete s.off;setPhase(sv.ph);aimAll()}
for(const ic of icons){if(typeof MIL_KML!=='undefined'&&MIL_KML.has(ic)){files.push({name:`icons/${ic}.png`,data:await canvasBytes(milIcon(ic))});continue}const[role,...t]=ic.split('-');files.push({name:`icons/${ic}.png`,data:await canvasBytes(iconCanvas(role,t.join('-')))})}
const styles=[...icons].map(ic=>`<Style id="i-${kx(ic)}"><IconStyle><scale>1.1</scale><Icon><href>icons/${kx(ic)}.png</href></Icon><hotSpot ${typeof MIL_KML!=='undefined'&&MIL_KML.has(ic)?`x="${MIL_KML.get(ic).hx.toFixed(3)}" y="${MIL_KML.get(ic).hy.toFixed(3)}"`:`x="0.5" y="${ic.startsWith('trunk-')?0.06:0.5}"`} xunits="fraction" yunits="fraction"/></IconStyle><LabelStyle><scale>0.9</scale></LabelStyle></Style>`).join('')+LINKC.map((c,i)=>`<Style id="l${i}"><LineStyle><color>${kcol(...c)}</color><width>${i===2?4:3}</width></LineStyle></Style>`).join('')+`<Style id="route"><LineStyle><color>${kcol(20,20,20)}</color><width>2.5</width></LineStyle></Style>`;
const kml=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${kx(o.file)}</name><description>${kx(`Exported from RF coverage planner ${new Date().toLocaleString('en-GB')}. ${AO.name||''} ${AREA/1000} × ${AREA/1000} km.`)}</description><open>1</open>${styles}${plan.join('')}${typeof ipbKml==='function'?ipbKml():''}${o.ol&&typeof olKml==='function'?olKml():''}${layers.length?`<Folder><name>Coverage (${kx(phases.find(p=>p.id===sv.ph)?.name||'')})</name>${layers.join('')}</Folder>`:''}</Document></kml>`;
files.unshift({name:'doc.kml',data:kml});const kmz=zipStore(files);download(o.file+'.kmz',kmz,'application/vnd.google-earth.kmz');
if(tif.length)download(o.file+'-geotiff.zip',zipStore(tif),'application/zip');
msg(`Saved ${o.file}.kmz (${(kmz.length/1024).toFixed(0)} KB, ${layers.length} coverage layer${layers.length===1?'':'s'})${tif.length?` and ${o.file}-geotiff.zip (${tif.length} GeoTIFF${tif.length>1?'s':''})`:''}. Check your downloads.`);btn.disabled=false;save();analyse()}
$('expbtn').addEventListener('click',openExport);$('expbtn2').addEventListener('click',openExport);
