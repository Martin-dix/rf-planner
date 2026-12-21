/* RF coverage planner: Overlays: KML and KMZ files from C2 systems and GIS shown over the map (points, lines and areas, in their folders).
   They are kept on this device only, never in plan files. Each overlay can be shown or hidden (also folder by folder), faded, recoloured,
   limited to some phases, reordered, renamed, zoomed to and deleted. Tapping a feature shows its details. */
const OL_KEY='rfplanner.overlays',OL_COL=['#1f4fd6','#c8102e','#1d8a43','#e8a317','#7a3fd0','#111111'];
const olMem=new Map(),olProj=new Map(),olImg=new Map();let olSel=null,olOpen=null,olStoreOK=null;
function olList(){try{const a=JSON.parse(localStorage.getItem(OL_KEY));return Array.isArray(a)?a:[]}catch(e){return[]}}
function olSave(a){try{localStorage.setItem(OL_KEY,JSON.stringify(a))}catch(e){}}

/* ---------- reading the files ---------- */
// A small XML reader: elements (namespace prefixes dropped), attributes, text and CDATA. Enough for KML; no DTDs.
const OL_ENT={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"};
const olUnesc=s=>s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi,(m,e)=>e[0]==='#'?String.fromCodePoint(e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):+e.slice(1)):OL_ENT[e]??m);
function olXml(src){const root={n:'#root',a:{},c:[],t:''},stack=[root];let i=0;const L=src.length;
while(i<L){const lt=src.indexOf('<',i);const top=stack[stack.length-1];if(lt<0){top.t+=olUnesc(src.slice(i));break}if(lt>i)top.t+=olUnesc(src.slice(i,lt));
if(src.startsWith('<!--',lt)){const e=src.indexOf('-->',lt+4);i=e<0?L:e+3;continue}
if(src.startsWith('<![CDATA[',lt)){const e=src.indexOf(']]>',lt+9);top.t+=src.slice(lt+9,e<0?L:e);i=e<0?L:e+3;continue}
if(src[lt+1]==='?'||src[lt+1]==='!'){const e=src.indexOf('>',lt);i=e<0?L:e+1;continue}
const gt=src.indexOf('>',lt);if(gt<0)break;let tag=src.slice(lt+1,gt);i=gt+1;
if(tag[0]==='/'){const nm=tag.slice(1).trim().replace(/^.*:/,'');for(let k=stack.length-1;k>0;k--)if(stack[k].n===nm){stack.length=k;break}continue}
const self=tag.endsWith('/');if(self)tag=tag.slice(0,-1);const m=tag.match(/^\s*([^\s/>]+)/);if(!m)continue;const el={n:m[1].replace(/^.*:/,''),a:{},c:[],t:''};
for(const q of tag.slice(m[0].length).matchAll(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g))el.a[q[1].replace(/^.*:/,'')]=olUnesc(q[3]??q[4]);
top.c.push(el);if(!self)stack.push(el)}return root}
const olKid=(e,n)=>e&&e.c.find(k=>k.n===n),olKids=(e,n)=>e?e.c.filter(k=>k.n===n):[],olTxt=(e,n)=>{const k=olKid(e,n);return k?k.t.trim():''};
function olAll(e,n,out=[]){for(const k of e.c){if(k.n===n)out.push(k);olAll(k,n,out)}return out}
// KML colours are aabbggrr.
function olKcol(s){s=(s||'').trim().replace(/^#/,'');if(!/^[0-9a-f]{8}$/i.test(s))return null;const a=parseInt(s.slice(0,2),16)/255,b=parseInt(s.slice(2,4),16),g=parseInt(s.slice(4,6),16),r=parseInt(s.slice(6,8),16);return{r,g,b,a}}
const olCoords=s=>s.trim().split(/\s+/).map(p=>p.split(',').map(Number)).filter(p=>p.length>=2&&isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[1])<=90&&Math.abs(p[0])<=360).map(p=>[p[0]>180?p[0]-360:p[0],p[1]]);
function olStyle(st){if(!st)return{};const o={},ls=olKid(st,'LineStyle'),ps=olKid(st,'PolyStyle'),is=olKid(st,'IconStyle'),lb=olKid(st,'LabelStyle');
if(ls){const c=olKcol(olTxt(ls,'color'));if(c)o.lc=c;const w=+olTxt(ls,'width');if(w>0)o.lw=Math.min(12,w)}
if(ps){const c=olKcol(olTxt(ps,'color'));if(c)o.pc=c;if(olTxt(ps,'fill')==='0')o.nofill=1;if(olTxt(ps,'outline')==='0')o.noline=1}
if(is){const c=olKcol(olTxt(is,'color'));if(c)o.ic=c;const sc=+olTxt(is,'scale');if(sc>0)o.isc=Math.min(4,sc);const h=olTxt(olKid(is,'Icon'),'href');if(h)o.href=h}
if(lb){const sc=olTxt(lb,'scale');if(sc!==''&&+sc===0)o.nolab=1}return o}
// A symbol code in the placemark's data (MIL-STD-2525 SIDC or a CoT type such as a-f-G-U) gives its affiliation: f friend, h hostile, n neutral, u unknown.
// The symbol code an item carries in its data, if any (APP-6 D or 2525 digits, or 2525B/C letters).
function olSid(f){if(f.sc!==undefined)return f.sc;f.sc='';for(const[k,v]of Object.entries(f.x||{}))if(/sidc|symbol|2525|milsym|app6/i.test(k)){const s=String(v).trim();if(/^\d{20}(\d{10})?$/.test(s)){f.sc=s.slice(0,20);break}if(/^[a-z*-]{15}$/i.test(s)){f.sc=s.toUpperCase().replace(/\*/g,'-');break}}return f.sc}
function olAff(x,name){for(const[k,v]of Object.entries(x||{})){const s=String(v).trim();if(/^a-[a-z]-/i.test(s)){const c=s[2].toLowerCase();return'af'.includes(c)?'f':'hsjk'.includes(c)?'h':c==='n'?'n':'u'}
if(/sidc|symbol|2525|milsym|app6/i.test(k)){if(/^\d{20,30}$/.test(s)){const d=s[3];return'23'.includes(d)?'f':'56'.includes(d)?'h':d==='4'?'n':'u'}if(/^[a-z*-]{10,15}$/i.test(s)){const c=s[1].toLowerCase();return'fad'.includes(c)?'f':'hsjk'.includes(c)?'h':'ln'.includes(c)?'n':'u'}}}return''}
async function olUnzip(buf){const u=new Uint8Array(buf),dv=new DataView(u.buffer,u.byteOffset,u.byteLength),out=new Map();let e=-1;for(let i=u.length-22;i>=Math.max(0,u.length-65600);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
if(e<0)throw new Error('not a valid KMZ (zip) file');let p=dv.getUint32(e+16,true);const n=dv.getUint16(e+10,true),td=new TextDecoder();
for(let k=0;k<n&&p+46<=u.length;k++){if(dv.getUint32(p,true)!==0x02014b50)break;const meth=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),fl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true),name=td.decode(u.subarray(p+46,p+46+fl));p+=46+fl+xl+cl;
if(name.endsWith('/'))continue;const ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true),raw=u.subarray(ds,ds+csz);let data;
if(meth===0)data=raw.slice();else if(meth===8){const s=new Response(raw).body.pipeThrough(new DecompressionStream('deflate-raw'));data=new Uint8Array(await new Response(s).arrayBuffer())}else continue;out.set(name,data)}return out}
const olB64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
// Reads a .kml or .kmz into folders and features. Icons packed in a KMZ are kept as data URLs; icons on web servers are not fetched.
async function olParse(name,buf){let kml,files=new Map();
if(/\.kmz$/i.test(name)||new Uint8Array(buf.slice(0,2))[0]===0x50){files=await olUnzip(buf);const k=[...files.keys()].find(n=>/(^|\/)doc\.kml$/i.test(n))||[...files.keys()].find(n=>/\.kml$/i.test(n));if(!k)throw new Error('the KMZ has no KML file inside');kml=new TextDecoder().decode(files.get(k))}
else kml=new TextDecoder().decode(buf);const X=olXml(kml),styles={},maps={};
for(const s of olAll(X,'Style'))if(s.a.id)styles[s.a.id]=olStyle(s);
for(const m of olAll(X,'StyleMap'))if(m.a.id){const pr=olKids(m,'Pair').find(p=>olTxt(p,'key')==='normal')||olKids(m,'Pair')[0];if(pr){const u=olTxt(pr,'styleUrl').replace(/^.*#/,'');maps[m.a.id]=styles[u]||olStyle(olKid(pr,'Style'))}}
const icons={},iconKey=href=>{if(!href)return'';const h=href.replace(/^\.\//,'');const f=files.get(h)||[...files.entries()].find(([n])=>n.endsWith('/'+h)||n===decodeURIComponent(h))?.[1];if(!f)return'';const k='i'+Object.keys(icons).length;const t=/\.png$/i.test(h)?'png':/\.gif$/i.test(h)?'gif':/\.svg$/i.test(h)?'svg+xml':'jpeg';icons[k]=`data:image/${t};base64,${olB64(f)}`;return k},iconSeen=new Map();
const D={folders:[],feats:[],icons,skip:{net:olAll(X,'NetworkLink').length,img:olAll(X,'GroundOverlay').length+olAll(X,'ScreenOverlay').length+olAll(X,'PhotoOverlay').length}};
const geo=(g,out)=>{if(!g)return;if(g.n==='Point'){const c=olCoords(olTxt(g,'coordinates'));if(c.length)out.push({t:'pt',c:c[0]})}else if(g.n==='LineString'||g.n==='LinearRing'){const c=olCoords(olTxt(g,'coordinates'));if(c.length>1)out.push({t:'ln',c})}
else if(g.n==='Polygon'){const ring=b=>olCoords(olTxt(olKid(olKid(g,b)||{c:[]},'LinearRing')||{c:[]},'coordinates')||''),o=olCoords(olTxt(olKid(olKid(g,'outerBoundaryIs'),'LinearRing'),'coordinates'));if(o.length>2)out.push({t:'pg',c:[o,...olKids(g,'innerBoundaryIs').map(b=>olCoords(olTxt(olKid(b,'LinearRing'),'coordinates'))).filter(r=>r.length>2)]})}
else if(g.n==='MultiGeometry'||g.n==='MultiTrack')for(const k of g.c)geo(k,out);else if(g.n==='Track'){const c=olKids(g,'coord').map(k=>k.t.trim().split(/\s+/).map(Number)).filter(p=>p.length>=2&&isFinite(p[0])&&isFinite(p[1]));if(c.length>1)out.push({t:'ln',c})}};
const walk=(e,fi)=>{for(const k of e.c){if(k.n==='Folder'||k.n==='Document'&&e.n!=='#root'&&e.n!=='kml'){D.folders.push({n:olTxt(k,'name')||'Folder',p:fi,off:olTxt(k,'visibility')==='0'?1:0});walk(k,D.folders.length-1)}
else if(k.n==='Document'||k.n==='kml')walk(k,fi);else if(k.n==='Placemark'){const g=[];for(const q of k.c)geo(q,g);if(!g.length)continue;const su=olTxt(k,'styleUrl').replace(/^.*#/,''),s={...(styles[su]||maps[su]||{}),...olStyle(olKid(k,'Style'))},x={};
const ed=olKid(k,'ExtendedData');if(ed){for(const d of olKids(ed,'Data'))if(d.a.name)x[d.a.name]=olTxt(d,'value');for(const sd of olKids(ed,'SchemaData'))for(const v of olKids(sd,'SimpleData'))if(v.a.name)x[v.a.name]=v.t.trim()}
if(s.href){if(!iconSeen.has(s.href))iconSeen.set(s.href,iconKey(s.href));s.ik=iconSeen.get(s.href)}delete s.href;
const nm=olTxt(k,'name');D.feats.push({f:fi,n:nm.slice(0,120),d:olTxt(k,'description').slice(0,4000),x:Object.keys(x).length?x:undefined,s,g,af:olAff(x,nm)||undefined,hid:olTxt(k,'visibility')==='0'?1:undefined})}}};
walk(X,-1);if(!D.feats.length)throw new Error(D.skip.net?'it only links to live data on a server (network links), which cannot be loaded here':D.skip.img?'it only holds image overlays, which are not supported':'no points, lines or areas were found in it');return D}
// The latitude and longitude box of everything in an overlay: west, south, east, north.
function olBox(D){let w=180,s=90,e=-180,n=-90;const add=p=>{w=Math.min(w,p[0]);e=Math.max(e,p[0]);s=Math.min(s,p[1]);n=Math.max(n,p[1])};for(const f of D.feats)for(const g of f.g)g.t==='pt'?add(g.c):g.t==='ln'?g.c.forEach(add):g.c[0].forEach(add);return[w,s,e,n]}

/* ---------- keeping them on this device ---------- */
async function olDir(){const r=await navigator.storage.getDirectory();return r.getDirectoryHandle('overlays',{create:true})}
async function olKeep(id,D){olMem.set(id,D);try{if(!(navigator.storage&&navigator.storage.getDirectory))return false;const h=await(await olDir()).getFileHandle(id+'.json',{create:true}),w=await h.createWritable();await w.write(JSON.stringify(D));await w.close();return true}catch(e){return false}}
async function olData(id){if(olMem.has(id))return olMem.get(id);try{const f=await(await(await olDir()).getFileHandle(id+'.json')).getFile(),D=JSON.parse(await f.text());olMem.set(id,D);return D}catch(e){return null}}
async function olImport(files){olPanel(true);const msg=t=>{const c=$('lycard');if(c)c.dataset.msg=t;const m=$('olmsg');if(m)m.textContent=t},done=[],bad=[];
for(const file of files){msg(`Reading ${file.name}…`);try{const D=await olParse(file.name,await file.arrayBuffer()),id='ol'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),kept=await olKeep(id,D);
const meta={id,name:file.name.replace(/\.(kml|kmz)$/i,'').slice(0,60),file:file.name,n:D.feats.length,box:olBox(D),on:1,op:1,col:'',ph:[],off:D.folders.map((f,i)=>f.off?i:-1).filter(i=>i>=0),mem:kept?0:1,skip:D.skip};
olSave([...olList(),meta]);done.push(meta)}catch(e){bad.push(`${file.name}: ${e&&e.message||e}`)}}
const L=done.map(m=>`${m.name} (${m.n} item${m.n===1?'':'s'}${m.skip.net?`; ${m.skip.net} network link${m.skip.net===1?'':'s'} not loaded`:''}${m.skip.img?`; ${m.skip.img} image overlay${m.skip.img===1?'':'s'} not shown`:''}${m.mem?'; kept only until this page closes':''})`);
msg([done.length?`Added ${L.join(', ')}.`:'',bad.length?`Could not read ${bad.join('; ')}.`:''].filter(Boolean).join(' '));if(done.length){const last=done[done.length-1];olZoom(last.id);if(!olIn(last))msg(($('lycard').dataset.msg||'')+' It lies outside the current area: use Move area on map to plan there.')}olRender();draw()}
// aoBox() is south, west, north, east; an overlay's box is west, south, east, north.
function olIn(m){const b=aoBox();return!(m.box[2]<b[1]||m.box[0]>b[3]||m.box[3]<b[0]||m.box[1]>b[2])}
async function olRemove(id){olSave(olList().filter(m=>m.id!==id));olMem.delete(id);olProj.delete(id);if(olSel&&olSel.id===id)olCardClose();try{await(await olDir()).removeEntry(id+'.json')}catch(e){}olRender();draw()}
function olSet(id,ch){olSave(olList().map(m=>m.id===id?{...m,...ch}:m));olRender();draw()}
function olMove(id,d){const L=olList(),i=L.findIndex(m=>m.id===id),j=i+d;if(i<0||j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];olSave(L);olRender();draw()}
function olZoom(id){const m=olList().find(q=>q.id===id);if(!m)return;const b=aoBox(),w=Math.max(b[1],m.box[0]),e=Math.min(b[3],m.box[2]),s=Math.max(b[0],m.box[1]),n=Math.min(b[2],m.box[3]);if(w>e||s>n)return;
const[x0,y0]=ll2xy(n,w),[x1,y1]=ll2xy(s,e),cx0=(x0+x1)/2,cy0=(y0+y1)/2,r=Math.max(500,Math.abs(x1-x0)/2,Math.abs(y1-y0)/2)*1.15;zoomTo(cx0,cy0,r);draw()}

/* ---------- drawing ---------- */
const olShown=m=>m.on&&(!m.ph||!m.ph.length||m.ph.includes(phases.find(p=>p.id===ph)?.name));
// Map positions of every feature, worked out once per area.
function olXY(m,D){const sig=aoSig();let P=olProj.get(m.id);if(P&&P.sig===sig)return P.F;const ring=c=>{const a=new Float64Array(c.length*2);c.forEach((p,i)=>{const[x,y]=ll2xy(p[1],p[0]);a[2*i]=x;a[2*i+1]=y});return a};
const F=D.feats.map(f=>{const G=f.g.map(g=>g.t==='pt'?{t:'pt',a:ring([g.c])}:g.t==='ln'?{t:'ln',a:ring(g.c)}:{t:'pg',r:g.c.map(ring)});let x0=1e12,y0=1e12,x1=-1e12,y1=-1e12;for(const g of G)for(const a of g.r||[g.a])for(let i=0;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1])}return{G,bb:[x0,y0,x1,y1]}});
olProj.set(m.id,{sig,F});return F}
const olCss=(c,a)=>c?`rgba(${c.r},${c.g},${c.b},${+(c.a*a).toFixed(3)})`:null;
function olHex(h,a){const n=parseInt(h.slice(1),16);return{r:n>>16&255,g:n>>8&255,b:n&255,a}}
function olFolderOn(m,D,fi){const off=new Set(m.off||[]);for(let k=fi;k>=0;k=D.folders[k].p)if(off.has(k))return false;return true}
function olIcon(k,src){let im=olImg.get(k);if(!im){im=new Image();im.onload=()=>draw();im.src=src;olImg.set(k,im)}return im.complete&&im.naturalWidth?im:null}
// A plain marker where the file has no packed icon: the frame shape follows the affiliation (friend rectangle, hostile diamond, neutral square, unknown circle).
function olMark(x,y,af,col,sz){cx.save();cx.lineWidth=Math.max(1.5,sz/9);cx.strokeStyle='#111';const C=af==='f'?'#80c8ff':af==='h'?'#ff8080':af==='n'?'#aaffaa':af==='u'?'#ffff80':col;cx.fillStyle=C;cx.beginPath();
if(af==='f')cx.rect(x-sz*.75,y-sz*.5,sz*1.5,sz);else if(af==='h'){cx.moveTo(x,y-sz*.75);cx.lineTo(x+sz*.75,y);cx.lineTo(x,y+sz*.75);cx.lineTo(x-sz*.75,y);cx.closePath()}else if(af==='n')cx.rect(x-sz*.55,y-sz*.55,sz*1.1,sz*1.1);else cx.arc(x,y,sz*(af==='u'?.62:.42),0,Math.PI*2);cx.fill();cx.stroke();cx.restore()}
function olDraw(z){if(typeof pmOlOff!=='undefined'&&pmOlOff)return;const L=olList().filter(olShown);if(!L.length)return;const vx1=VX+W/VS,vy1=VY+H/VS;let labels=[];
for(const m of L){const D=olMem.get(m.id);if(!D){olData(m.id).then(d=>{if(d)draw()});continue}const F=olXY(m,D),a=m.op??1,ov=m.col?olHex(m.col,1):null;cx.save();
D.feats.forEach((f,i)=>{if(f.hid&&!(m.show||[]).includes(i))return;if(!olFolderOn(m,D,f.f))return;const P=F[i],bb=P.bb;if(bb[2]<VX||bb[0]>vx1||bb[3]<VY||bb[1]>vy1)return;const s=f.s||{},sel=olSel&&olSel.id===m.id&&olSel.i===i;
const lc=ov?{...ov,a:(s.lc?s.lc.a:1)}:s.lc||{r:31,g:79,b:214,a:1},pc=ov?{...ov,a:s.pc?Math.min(.35,s.pc.a):.25}:s.pc||{r:31,g:79,b:214,a:.25},lw=(s.lw||2)*z*(sel?1.8:1);
for(const g of P.G){if(g.t==='pg'){cx.beginPath();for(const r of g.r){for(let k=0;k<r.length;k+=2){const X=mx(r[k]),Y=my(r[k+1]);k?cx.lineTo(X,Y):cx.moveTo(X,Y)}cx.closePath()}if(!s.nofill){cx.fillStyle=olCss(pc,a);cx.fill('evenodd')}if(!s.noline||sel){cx.strokeStyle=olCss(lc,a);cx.lineWidth=lw;cx.stroke()}}
else if(g.t==='ln'){const r=g.a;cx.beginPath();for(let k=0;k<r.length;k+=2){const X=mx(r[k]),Y=my(r[k+1]);k?cx.lineTo(X,Y):cx.moveTo(X,Y)}cx.strokeStyle=olCss(lc,a);cx.lineWidth=lw;cx.lineJoin='round';cx.lineCap='round';cx.stroke()}
else{const X=mx(g.a[0]),Y=my(g.a[1]),sz=11*z*(s.isc||1)*(sel?1.3:1);cx.globalAlpha=a;const im=s.ik&&D.icons[s.ik]?olIcon(m.id+s.ik,D.icons[s.ik]):null;
const sc=!im&&olSid(f),mi=sc&&typeof milCodeImg==='function'?milCodeImg(sc,z*(s.isc||1)):null;
if(im){const h=sz*2.4,w=h*im.naturalWidth/im.naturalHeight;cx.drawImage(im,X-w/2,Y-h/2,w,h)}else if(mi)cx.drawImage(mi.cv,X-mi.ax,Y-mi.ay);else olMark(X,Y,f.af,ov?m.col:olCss(s.ic||s.lc,1)||'#e8a317',sz);
if(sel){cx.strokeStyle='#e8a317';cx.lineWidth=3*z;cx.beginPath();cx.arc(X,Y,sz*1.6,0,Math.PI*2);cx.stroke()}cx.globalAlpha=1;if(f.n&&!s.nolab)labels.push([X,Y+sz*1.25,f.n,a])}}});cx.restore()}
if(labels.length&&labels.length<=300){cx.save();cx.font=`600 ${11*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='top';cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.9)';cx.fillStyle='#111';
for(const[X,Y,t,a]of labels){cx.globalAlpha=a;cx.strokeText(t,X,Y);cx.fillText(t,X,Y)}cx.restore()}}

/* ---------- tapping a feature ---------- */
function olDist(px,py,a){let best=1e12;for(let k=0;k+3<a.length;k+=2){const x1=a[k],y1=a[k+1],x2=a[k+2],y2=a[k+3],dx=x2-x1,dy=y2-y1,L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/L)):0;best=Math.min(best,Math.hypot(px-x1-t*dx,py-y1-t*dy))}return best}
function olInside(px,py,r){let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const xi=r[i],yi=r[i+1],xj=r[j],yj=r[j+1];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)c=!c}return c}
// The feature under a tap: points first, then lines, then areas, topmost overlay first.
function olHit(x,y){const z=ZO||W/cv.clientWidth,tol=14*z/VS,L=olList().filter(olShown).reverse();for(const pass of['pt','ln','pg'])for(const m of L){const D=olMem.get(m.id);if(!D)continue;const F=olXY(m,D);
for(let i=D.feats.length-1;i>=0;i--){const f=D.feats[i];if(f.hid||!olFolderOn(m,D,f.f))continue;const bb=F[i].bb;if(x<bb[0]-tol||x>bb[2]+tol||y<bb[1]-tol||y>bb[3]+tol)continue;
for(const g of F[i].G){if(g.t!==pass)continue;if(pass==='pt'&&Math.hypot(g.a[0]-x,g.a[1]-y)<tol*1.3)return{id:m.id,i,g};if(pass==='ln'&&olDist(x,y,g.a)<tol)return{id:m.id,i,g};if(pass==='pg'&&(olInside(x,y,g.r[0])&&!g.r.slice(1).some(h=>olInside(x,y,h))||olDist(x,y,g.r[0])<tol))return{id:m.id,i,g}}}}return null}
function olTap(x,y){const h=olHit(x,y);if(!h){if(olSel)olCardClose();return false}olSel=h;olCard();return true}
const olStrip=s=>{const d=document.createElement('div');d.innerHTML=String(s).replace(/<(script|style)[\s\S]*?<\/\1>/gi,'').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/tr>/gi,'\n');return(d.textContent||'').replace(/\n{3,}/g,'\n\n').trim()};
function olCard(){let c=$('olcard');if(!c){c=document.createElement('div');c.id='olcard';c.setAttribute('role','dialog');c.setAttribute('aria-label','Overlay item');$('mapwrap').appendChild(c)}
const m=olList().find(q=>q.id===olSel.id),D=olMem.get(olSel.id);if(!m||!D)return olCardClose();const f=D.feats[olSel.i],g=olSel.g,path=[];for(let k=f.f;k>=0;k=D.folders[k].p)path.unshift(D.folders[k].n);
const at=g.t==='pt'?[g.a[0],g.a[1]]:g.t==='ln'?[g.a[0],g.a[1]]:(()=>{const r=g.r[0];let sx=0,sy=0;for(let k=0;k<r.length;k+=2){sx+=r[k];sy+=r[k+1]}return[sx/(r.length/2),sy/(r.length/2)]})();
const inA=at[0]>=0&&at[1]>=0&&at[0]<=AREA&&at[1]<=AREA,len=g.t==='ln'?(()=>{let d=0;for(let k=0;k+3<g.a.length;k+=2)d+=Math.hypot(g.a[k+2]-g.a[k],g.a[k+3]-g.a[k+1]);return d})():0,desc=olStrip(f.d||'').slice(0,600),x=Object.entries(f.x||{}).slice(0,8);
c.hidden=false;c.innerHTML=`<div class="mvh"><b>${esc(f.n||'(no name)')}</b><span>${esc([m.name,...path].join(' › '))}</span><button class="mvx" id="ol-x" aria-label="Close">×</button></div>
<p class="note">${g.t==='pt'?'Point':g.t==='ln'?`Line · ${(len/1000).toFixed(2)} km`:'Area'}${inA?` · ${g.t==='pt'?'':'centre '}${gr(...at)}`:' · outside the current area'}</p>${desc?`<p class="oldesc">${esc(desc).replace(/\n/g,'<br>')}</p>`:''}
${x.length?`<table class="oltab">${x.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(String(v).slice(0,80))}</td></tr>`).join('')}</table>`:''}
<div class="row">${g.t==='pt'&&inA?'<button class="btn" id="ol-st">Make station here</button>':''}${g.t==='pg'&&inA?'<button class="btn" id="ol-ipb">Use as EM IPB area</button>':''}</div>`;
$('ol-x').onclick=olCardClose;if($('ol-st'))$('ol-st').onclick=()=>{const role=$('newrole').value||'unit',s=newSite(role,(f.n||ROLES[role].n).slice(0,60),Math.round(at[0]),Math.round(at[1]));if(typeof aimAll==='function')aimAll();save();olCardClose();openTab('stn');stOpen(s.id);analyse()};
if($('ol-ipb'))$('ol-ipb').onclick=()=>{const r=g.r[0],pts=[];for(let k=0;k<r.length;k+=2)pts.push([Math.round(Math.min(AREA,Math.max(0,r[k]))),Math.round(Math.min(AREA,Math.max(0,r[k+1])))]);const X=pts.map(p=>p[0]),Y=pts.map(p=>p[1]);
if(pts.length<3||Math.max(Math.max(...X)-Math.min(...X),Math.max(...Y)-Math.min(...Y))<1000){$('ol-ipb').textContent='Too small for EM IPB (under 1 km)';return}
ipb.shape={t:'free',pts:pts.length>400?pts.filter((_,k)=>k%Math.ceil(pts.length/400)===0):pts};ipb.ao=aoSig();ipbOn();save();olCardClose();openTab('ipb');ipbStop(`Analysis area set from ${f.n||'the overlay area'}. Run EM IPB to read the ground inside it.`);ipbPanel()};draw()}
function olCardClose(){olSel=null;const c=$('olcard');if(c)c.hidden=true;draw()}

/* ---------- the Overlays panel ---------- */
function olRender(){const c=$('lycard');if(!c||c.hidden)return;const L=olList(),PH=phases.map(p=>p.name);
c.innerHTML=`<div class="mvh"><b>Overlays</b><span>KML and KMZ, kept on this device only</span><button class="mvx" id="ly-x" aria-label="Close">×</button></div>
<div class="row"><button class="btn pri" id="ly-imp">Import KML or KMZ</button></div><p class="note" id="olmsg" aria-live="polite">${esc(c.dataset.msg||'')}</p>
${L.length?`<ul class="lylist">${[...L].reverse().map((m,ri)=>{const D=olMem.get(m.id),open=olOpen===m.id,i=L.length-1-ri;return `<li class="${open?'open':''}"><div class="lyrow"><label class="chk"><input type="checkbox" data-lyon="${m.id}"${m.on?' checked':''}> <b>${esc(m.name)}</b></label><span class="note">${m.n} item${m.n===1?'':'s'}${olIn(m)?'':' · outside area'}${m.ph&&m.ph.length?' · some phases':''}</span>
<span class="lybtns"><button class="btn sm" data-lyzoom="${m.id}" title="Zoom to">Zoom</button><button class="btn sm" data-lyup="${m.id}"${i===L.length-1?' disabled':''} aria-label="Move up" title="Draw above">▲</button><button class="btn sm" data-lydn="${m.id}"${i===0?' disabled':''} aria-label="Move down" title="Draw below">▼</button><button class="btn sm" data-lyopen="${m.id}" aria-expanded="${open}">${open?'Done':'Edit'}</button></span></div>
${open?`<div class="lyedit"><label>Name<input data-lyname="${m.id}" value="${esc(m.name)}" maxlength="60"></label>
<label>Opacity <span class="note">${Math.round((m.op??1)*100)}%</span><input type="range" min="0.15" max="1" step="0.05" value="${m.op??1}" data-lyop="${m.id}"></label>
<div class="lycols"><span class="note">Colour</span><button class="lysw${m.col?'':' on'}" data-lycol="${m.id}" data-c="" title="The file's own colours">File</button>${OL_COL.map(h=>`<button class="lysw${m.col===h?' on':''}" data-lycol="${m.id}" data-c="${h}" style="background:${h}" aria-label="Colour ${h}"></button>`).join('')}</div>
<div><span class="note">Show in phases</span><div class="pmchk"><label class="chk"><input type="checkbox" data-lyall="${m.id}"${!m.ph||!m.ph.length?' checked':''}> All phases</label>${PH.map(n=>`<label class="chk"><input type="checkbox" data-lyph="${m.id}" value="${esc(n)}"${m.ph&&m.ph.includes(n)?' checked':''}${!m.ph||!m.ph.length?' disabled':''}> ${esc(n)}</label>`).join('')}</div></div>
${D&&D.folders.length?`<div><span class="note">Folders</span><ul class="lyfold">${D.folders.map((f,k)=>{let d=0;for(let q=f.p;q>=0;q=D.folders[q].p)d++;return `<li style="padding-left:${d*14}px"><label class="chk"><input type="checkbox" data-lyfold="${m.id}" value="${k}"${(m.off||[]).includes(k)?'':' checked'}> ${esc(f.n)}</label></li>`}).join('')}</ul></div>`:''}
${m.skip&&(m.skip.net||m.skip.img)?`<p class="note">${m.skip.net?`${m.skip.net} network link${m.skip.net===1?'':'s'} (live data from a server) not loaded. `:''}${m.skip.img?`${m.skip.img} image overlay${m.skip.img===1?'':'s'} not shown.`:''}</p>`:''}${m.mem?'<p class="note">This browser could not store it, so it is kept only until the page closes.</p>':''}
<div class="row"><button class="btn warn" data-lydel="${m.id}">Delete overlay</button></div></div>`:''}</li>`}).join('')}</ul>`:'<p class="note">No overlays yet. Import KML or KMZ files from C2 systems or GIS, or drop them on the map. They are never put in plan files.</p>'}
<input type="file" id="ly-file" accept=".kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz" multiple hidden>`;
for(const m of L)if(!olMem.has(m.id)&&olOpen===m.id)olData(m.id).then(d=>{if(d)olRender()})}
function olPanel(show){let c=$('lycard');if(!c){c=document.createElement('div');c.id='lycard';c.setAttribute('role','dialog');c.setAttribute('aria-label','Overlays');$('mapwrap').appendChild(c);olWire(c)}c.hidden=!show;if(show){if(typeof mob!=='undefined'&&mob.on){mobSize('peek');if(typeof mobPeek==='function')mobPeek()}olRender()}}
function olWire(c){c.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(b.id==='ly-x')olPanel(false);else if(b.id==='ly-imp')$('ly-file').click();else if(d.lyzoom)olZoom(d.lyzoom);else if(d.lyup)olMove(d.lyup,1);else if(d.lydn)olMove(d.lydn,-1);
else if(d.lyopen){olOpen=olOpen===d.lyopen?null:d.lyopen;olRender()}else if(d.lycol!==undefined&&d.lycol)olSet(d.lycol,{col:d.c||''});else if(d.lydel){const m=olList().find(q=>q.id===d.lydel);if(m&&confirmDel(b))olRemove(d.lydel)}});
c.addEventListener('change',e=>{const t=e.target,d=t.dataset,L=olList(),m=L.find(q=>q.id===(d.lyon||d.lyname||d.lyop||d.lyall||d.lyph||d.lyfold));
if(t.id==='ly-file'){const F=[...t.files];t.value='';if(F.length)olImport(F);return}if(!m)return;
if(d.lyon)olSet(m.id,{on:t.checked?1:0});else if(d.lyname)olSet(m.id,{name:t.value.trim().slice(0,60)||m.name});else if(d.lyop)olSet(m.id,{op:+t.value});
else if(d.lyall)olSet(m.id,{ph:t.checked?[]:[phases.find(p=>p.id===ph)?.name].filter(Boolean)});
else if(d.lyph){const s=new Set(m.ph||[]);t.checked?s.add(t.value):s.delete(t.value);olSet(m.id,{ph:s.size?[...s]:[]})}
else if(d.lyfold){const s=new Set(m.off||[]),k=+t.value;t.checked?s.delete(k):s.add(k);olSet(m.id,{off:[...s]})}});
c.addEventListener('input',e=>{const t=e.target;if(t.dataset.lyop){const L=olList().map(m=>m.id===t.dataset.lyop?{...m,op:+t.value}:m);olSave(L);const n=t.parentElement.querySelector('.note');if(n)n.textContent=Math.round(t.value*100)+'%';draw()}})}
// Delete needs a second tap on the same button, so an overlay is not lost by a slip.
function confirmDel(b){if(b.dataset.sure)return true;b.dataset.sure='1';b.textContent='Tap again to delete';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Delete overlay'}},4000);return false}
// Loads stored overlays so they draw as soon as the map is ready.
function olBoot(){for(const m of olList())olData(m.id).then(d=>{if(d)draw();else if(!m.mem)olSave(olList().map(q=>q.id===m.id?{...q,lost:1}:q))});
const b=$('lybtn');if(b)b.onclick=()=>olPanel($('lycard')?$('lycard').hidden:true);const d=$('olopen');if(d)d.onclick=()=>{if(typeof mob!=='undefined'&&mob.on)mobTab('map');olPanel(true)}}
// Every overlay feature as KML placemarks, for the KMZ export.
function olKml(){const L=olList().filter(olShown);if(!L.length)return'';const k=c=>c?[c.a,c.b,c.g,c.r].map((v,i)=>Math.round(i?v:v*255).toString(16).padStart(2,'0')).join(''):'ffd64f1f',cr=c=>c.map(p=>`${+p[0].toFixed(6)},${+p[1].toFixed(6)}`).join(' ');
return `<Folder><name>Imported overlays</name>${L.map(m=>{const D=olMem.get(m.id);if(!D)return'';const ov=m.col?olHex(m.col,1):null;return `<Folder><name>${kx(m.name)}</name>${D.feats.filter(f=>!f.hid&&olFolderOn(m,D,f.f)).map(f=>{const s=f.s||{},lc=ov||s.lc,pc=ov?{...ov,a:.25}:s.pc;
const geo=f.g.map(g=>g.t==='pt'?`<Point><coordinates>${cr([g.c])}</coordinates></Point>`:g.t==='ln'?`<LineString><coordinates>${cr(g.c)}</coordinates></LineString>`:`<Polygon><outerBoundaryIs><LinearRing><coordinates>${cr(g.c[0])}</coordinates></LinearRing></outerBoundaryIs>${g.c.slice(1).map(h=>`<innerBoundaryIs><LinearRing><coordinates>${cr(h)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`).join('');
return `<Placemark><name>${kx(f.n||'')}</name>${f.d?`<description>${kx(olStrip(f.d).slice(0,2000))}</description>`:''}<Style><LineStyle><color>${k(lc)}</color><width>${s.lw||2}</width></LineStyle><PolyStyle><color>${k(pc||{r:31,g:79,b:214,a:.25})}</color>${s.nofill?'<fill>0</fill>':''}</PolyStyle></Style>${f.g.length>1?`<MultiGeometry>${geo}</MultiGeometry>`:geo}</Placemark>`}).join('')}</Folder>`}).join('')}</Folder>`}
