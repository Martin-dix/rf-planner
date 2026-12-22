/* RF coverage planner: reads feature data files (GeoPackage, GeoJSON, Shapefile) into plain layers. No libraries.
   A layer is {name, crs, gt: 'pt'|'ln'|'pg'|'mix', fields: [names], feats: [{x: {field: value}, g: [geometry]}]}. Geometry is the
   same as the overlays use: {t:'pt',c:[lon,lat]}, {t:'ln',c:[[lon,lat]…]} or {t:'pg',c:[outer ring, holes…]}, always WGS84. */
const FR_MAX=300000; // most items read from one layer
const frMany=n=>{if(n>FR_MAX)throw new Error(`it has more than ${FR_MAX.toLocaleString('en-GB')} items. Ask for just your area`)};
const FR_ASK='Ask for WGS84 lat/long, UTM or British National Grid';
/* ---------- coordinate systems ---------- */
function frEpsg(n){n=+n;const geo=[4326,4258,4979,4269,4283,4617,4167].includes(n);return gtCRS({34735:[1,1,0,1,geo?2048:3072,0,1,geo?4326:n]})}
// From WKT (a Shapefile's .prj, or a GeoPackage's definition), by its EPSG code if it has one, else by its name.
function frWkt(w){w=String(w||'').trim();const nm=(w.match(/^\s*\w+\s*\[\s*"([^"]*)"/)||[])[1]||'',id=w.match(/(?:AUTHORITY\s*\[\s*"EPSG"\s*,\s*"?(\d+)"?\s*\]|ID\s*\[\s*"EPSG"\s*,\s*(\d+)\s*\])\s*\]\s*$/i),n=nm.replace(/[\s_/]+/g,' ');
if(id)try{return frEpsg(id[1]||id[2])}catch(e){}
if(/^PROJ/i.test(w)){if(/british national grid|osgb.*(grid|1936)/i.test(n))return frEpsg(27700);if(/web mercator|pseudo-mercator/i.test(n))return frEpsg(3857);
const u=n.match(/utm zone (\d+) ?([ns])/i);if(u&&/wgs ?(19)?84|etrs/i.test(n))return frEpsg((u[2].toLowerCase()==='s'?32700:32600)+ +u[1])}
else if(/^GEOG/i.test(w)&&/wgs ?(19)?84|etrs|crs ?84/i.test(n))return frEpsg(4326);
throw new Error(`it uses a coordinate system the planner does not support (${nm||'not named'}). ${FR_ASK}`)}
// No coordinate system given: lat/long if every number could be one, otherwise say so.
function frGuess(box){if(box[0]>=-180&&box[2]<=180&&box[1]>=-90&&box[3]<=90)return{...frEpsg(4326),name:'WGS84 lat/long (assumed: the file does not say)'};throw new Error('it does not say which coordinate system it uses'+' (a Shapefile needs its .prj file)')}
function frBox(F){let b=[1e99,1e99,-1e99,-1e99];const add=p=>{if(p[0]<b[0])b[0]=p[0];if(p[1]<b[1])b[1]=p[1];if(p[0]>b[2])b[2]=p[0];if(p[1]>b[3])b[3]=p[1]};for(const f of F)for(const g of f.g)g.t==='pt'?add(g.c):g.t==='ln'?g.c.forEach(add):g.c.forEach(r=>r.forEach(add));return b}
// Turn a layer's own coordinates into lon, lat, drop anything broken, and note what shapes and fields it has.
function frFinish(name,F,crs){F=F.filter(f=>f.g.length);if(!F.length)return null;crs=crs||frGuess(frBox(F));if(!crs.geo){const p=c=>{const[la,lo]=crs.inv(c[0],c[1]);return[lo,la]};for(const f of F)for(const g of f.g)g.c=g.t==='pt'?p(g.c):g.t==='ln'?g.c.map(p):g.c.map(r=>r.map(p))}
const okp=c=>isFinite(c[0])&&isFinite(c[1])&&Math.abs(c[1])<=90&&Math.abs(c[0])<=360;F=F.filter(f=>(f.g=f.g.filter(g=>g.t==='pt'?okp(g.c):g.t==='ln'?g.c.length>1&&g.c.every(okp):g.c.length&&g.c[0].length>2&&g.c.every(r=>r.every(okp)))).length);if(!F.length)return null;
const ts=new Set(),fs=new Set();for(const f of F){for(const g of f.g)ts.add(g.t);for(const k in f.x)fs.add(k)}return{name,crs:crs.name,gt:ts.size===1?[...ts][0]:'mix',fields:[...fs],feats:F}}
const frVal=v=>v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v).slice(0,300):String(v).slice(0,300);
const frProps=o=>{const x={};for(const[k,v]of Object.entries(o||{})){const s=frVal(v);if(s!=='')x[k]=s}return x};

/* ---------- GeoJSON (also one feature per line) ---------- */
function frGeoJSON(text,name){text=text.replace(/^\uFEFF/,'');let j;try{j=JSON.parse(text)}catch(e){try{j={type:'FeatureCollection',features:text.split(/\r?\n/).map(l=>l.replace(/^\x1e/,'').trim()).filter(Boolean).map(l=>JSON.parse(l))}}catch(e2){throw new Error('it is not valid GeoJSON')}}
const geo=(g,out)=>{if(!g)return out;const c=g.coordinates;switch(g.type){case'Point':out.push({t:'pt',c:c.slice(0,2)});break;case'MultiPoint':for(const p of c)out.push({t:'pt',c:p.slice(0,2)});break;case'LineString':out.push({t:'ln',c:c.map(p=>p.slice(0,2))});break;case'MultiLineString':for(const l of c)out.push({t:'ln',c:l.map(p=>p.slice(0,2))});break;
case'Polygon':out.push({t:'pg',c:c.map(r=>r.map(p=>p.slice(0,2)))});break;case'MultiPolygon':for(const q of c)out.push({t:'pg',c:q.map(r=>r.map(p=>p.slice(0,2)))});break;case'GeometryCollection':for(const q of g.geometries||[])geo(q,out)}return out};
const L=j&&j.type==='FeatureCollection'?j.features||[]:j&&j.type==='Feature'?[j]:j&&j.type&&(j.coordinates||j.geometries)?[{geometry:j}]:null;if(!L)throw new Error('it is not GeoJSON');frMany(L.length);
const cn=j.crs&&j.crs.properties&&String(j.crs.properties.name||''),m=cn&&cn.match(/EPSG:{1,2}(?:[\d.]*:)?(\d+)/i),crs=m?frEpsg(m[1]):!cn||/CRS84/i.test(cn)?frEpsg(4326):frWkt(cn);
const o=frFinish(j.name||name,L.map(f=>({x:frProps(f.properties),g:geo(f.geometry,[])})),crs);return o?[o]:[]}

/* ---------- Shapefile ---------- */
// Encoding from the .cpg file or, without one, UTF-8 if it reads as that, else Windows western European.
function frDbf(buf,cpg){const d=new DataView(buf),u=new Uint8Array(buf),n=d.getUint32(4,true),h=d.getUint16(8,true),rl=d.getUint16(10,true),F=[],asc=(a,b)=>{let s='';for(;a<b&&u[a];a++)s+=String.fromCharCode(u[a]);return s};
let enc=(cpg||'').trim().toLowerCase();enc=/^(utf-?8|65001)$/.test(enc)?'utf-8':/^\d{3,5}$/.test(enc)?'windows-'+enc:enc.replace(/^ansi /,'windows-');const mk=(e,f)=>{try{return new TextDecoder(e,{fatal:f})}catch(x){return null}},t8=mk('utf-8',true),t1=mk(enc||'windows-1252')||mk('windows-1252')||mk('utf-8');
const txt=(a,b)=>{const s=u.subarray(a,b);if(!enc||enc==='utf-8')try{return t8.decode(s)}catch(e){}return t1.decode(s)};
let o=1;for(let p=32;p+32<=h&&u[p]!==13;p+=32){F.push({n:asc(p,p+11).trim(),t:String.fromCharCode(u[p+11]),o,l:u[p+16]});o+=u[p+16]}
return{n,row(i){const b=h+i*rl;if(b+rl>u.length||u[b]===42)return null;const x={};for(const f of F){let v=txt(b+f.o,b+f.o+f.l).replace(/\0/g,'').trim();if(/^\*+$/.test(v))v='';if(f.t==='N'&&v&&isFinite(+v))v=String(+v);if(v!=='')x[f.n]=v}return x}}}
function frShp(name,shp,dbf,prj,cpg){const d=new DataView(shp);if(shp.byteLength<100||d.getInt32(0)!==9994)throw new Error('it is not a Shapefile');const T=dbf?frDbf(dbf,cpg):null,F=[];let p=100;
for(let i=0;p+12<=shp.byteLength;i++){const len=d.getInt32(p+4)*2,b=p+8;p=b+len;if(len<4||p>shp.byteLength)break;const t=d.getInt32(b,true)%10,g=[],pt=o=>[d.getFloat64(o,true),d.getFloat64(o+8,true)];
if(t===1)g.push({t:'pt',c:pt(b+4)});else if(t===8){const n=d.getInt32(b+36,true);for(let k=0;k<n;k++)g.push({t:'pt',c:pt(b+40+16*k)})}
else if(t===3||t===5){const np=d.getInt32(b+36,true),n=d.getInt32(b+40,true),q=b+44+4*np;for(let k=0;k<np;k++){const a=d.getInt32(b+44+4*k,true),e=k+1<np?d.getInt32(b+48+4*k,true):n,r=[];for(let m=a;m<e;m++)r.push(pt(q+16*m));if(r.length<2)continue;
if(t===3){g.push({t:'ln',c:r});continue}let ar=0;for(let m=1;m<r.length;m++)ar+=r[m-1][0]*r[m][1]-r[m][0]*r[m-1][1];/* clockwise rings are outlines, the others are holes in the one before */if(ar<=0||!g.length)g.push({t:'pg',c:[r]});else g[g.length-1].c.push(r)}}
const x=T?T.row(i):{};if(x===null)continue;F.push({x,g});frMany(F.length)}
const o=frFinish(name,F,prj?frWkt(prj):null);return o?[o]:[]}

/* ---------- GeoPackage (an SQLite database): just enough SQLite to read whole tables ---------- */
async function sqOpen(blob){const h=new DataView(await blob.slice(0,100).arrayBuffer());if(blob.size<512||new TextDecoder().decode(new Uint8Array(h.buffer,0,15))!=='SQLite format 3')throw new Error('it is not a GeoPackage');
const ps=h.getUint16(16)===1?65536:h.getUint16(16),U=ps-h.getUint8(20),enc=['','utf-8','utf-16le','utf-16be'][h.getUint32(56)]||'utf-8',td=new TextDecoder(enc),CH=Math.max(1,Math.floor(2097152/ps))*ps,chunks=new Map();
// Pages are read from the file in 2 MB pieces, keeping the last 40.
const chunk=async k=>{let c=chunks.get(k);if(c)chunks.delete(k);else c=new Uint8Array(await blob.slice(k*CH,(k+1)*CH).arrayBuffer());chunks.set(k,c);if(chunks.size>40)chunks.delete(chunks.keys().next().value);return c};
const page=async n=>{const o=(n-1)*ps,k=Math.floor(o/CH),c=chunks.get(k)||await chunk(k),a=o-k*CH;if(n<1||a+ps>c.length)throw new Error('the file is damaged or cut short');return c.subarray(a,a+ps)};
const vi=(u,p)=>{let v=0;for(let i=0;i<8;i++){const b=u[p+i];v=v*128+(b&127);if(b<128)return[v,p+i+1]}return[v*256+u[p+8],p+9]};
const rec=u=>{const[hl,q]=vi(u,0),d=new DataView(u.buffer,u.byteOffset,u.byteLength),out=[];let p=q,o=hl;while(p<hl){let t;[t,p]=vi(u,p);let v=null;
if(t===1){v=d.getInt8(o);o+=1}else if(t===2){v=d.getInt16(o);o+=2}else if(t===3){v=(d.getInt8(o)<<16)|d.getUint16(o+1);o+=3}else if(t===4){v=d.getInt32(o);o+=4}else if(t===5){v=d.getInt16(o)*4294967296+d.getUint32(o+2);o+=6}else if(t===6){v=d.getInt32(o)*4294967296+d.getUint32(o+4);o+=8}
else if(t===7){v=d.getFloat64(o);o+=8}else if(t===8)v=0;else if(t===9)v=1;else if(t>=12){const n=(t-(t%2?13:12))/2,s=u.subarray(o,o+n);v=t%2?td.decode(s):s;o+=n}out.push(v)}return out};
// Every row of the table whose tree starts at a page, in order: fn(values, rowid).
const rows=async(root,fn)=>{const walk=async(n,dep)=>{if(dep>40)throw new Error('the file is damaged');const u=await page(n),d=new DataView(u.buffer,u.byteOffset,u.byteLength),b=n===1?100:0,ty=u[b],nc=d.getUint16(b+3);
if(ty===5){for(let i=0;i<nc;i++)await walk(d.getUint32(d.getUint16(b+12+2*i)),dep+1);await walk(d.getUint32(b+8),dep+1);return}if(ty!==13)throw new Error('the file is damaged');
for(let i=0;i<nc;i++){let p=d.getUint16(b+8+2*i),P,id;[P,p]=vi(u,p);[id,p]=vi(u,p);const X=U-35;if(P<=X){fn(rec(u.subarray(p,p+P)),id);continue}
const M=Math.floor((U-12)*32/255)-23,K=M+(P-M)%(U-4),loc=K<=X?K:M,buf=new Uint8Array(P);buf.set(u.subarray(p,p+loc));let o=loc,nx=d.getUint32(p+loc);while(nx&&o<P){const v=await page(nx),m=Math.min(U-4,P-o);buf.set(v.subarray(4,4+m),o);o+=m;nx=new DataView(v.buffer,v.byteOffset,4).getUint32(0)}fn(rec(buf),id)}};await walk(root,0)};
// Column names from the CREATE TABLE text.
const cols=sql=>{sql=sql.replace(/--[^\n]*/g,'').replace(/\/\*[\s\S]*?\*\//g,'');const out=[];let s=sql.slice(sql.indexOf('(')+1),dep=0,q='',cur='';for(const c of s){if(q){cur+=c;if(c===q)q='';continue}if(c==='"'||c==="'"||c==='`'||c==='['){q=c==='['?']':c;cur+=c;continue}if(c==='(')dep++;if(c===')'){if(!dep)break;dep--}if(c===','&&!dep){out.push(cur);cur='';continue}cur+=c}out.push(cur);
return out.map(t=>t.trim()).filter(t=>t&&!/^(constraint|primary\s+key|unique|check|foreign)\b/i.test(t)).map(t=>{const m=t.match(/^(?:"((?:[^"]|"")*)"|`([^`]*)`|\[([^\]]*)\]|'([^']*)'|([^\s(]+))/);return{n:(m[1]??m[2]??m[3]??m[4]??m[5]).replace(/""/g,'"'),pk:/^\S+\s+integer\b[^,]*primary\s+key/i.test(t)||/integer\s+(not\s+null\s+)?primary\s+key/i.test(t)}})};
const tab=new Map();await rows(1,r=>{if(r[0]==='table')tab.set(String(r[1]).toLowerCase(),{name:r[1],root:r[3],cols:cols(String(r[4]||''))});else if(r[0]==='view')tab.set(String(r[1]).toLowerCase(),{name:r[1],view:true})});
return{tab,each:async(name,fn)=>{const t=tab.get(name.toLowerCase());if(!t||t.view)return;await rows(t.root,(r,id)=>{const o={};t.cols.forEach((c,i)=>{o[c.n]=c.pk&&r[i]===null?id:r[i]??null});fn(o)})}}}
// WKB geometry (ISO or extended, with or without Z and M).
function frWkb(u,p0,out){const d=new DataView(u.buffer,u.byteOffset,u.byteLength);let p=p0;const one=()=>{const le=d.getUint8(p)===1;let t=d.getUint32(p+1,le);p+=5;let dim=2;if(t&0x80000000)dim++;if(t&0x40000000)dim++;if(t&0x20000000)p+=4;t&=0x0fffffff;const h=Math.floor(t/1000);t%=1000;dim+=h===3?2:h?1:0;
const n=()=>{const v=d.getUint32(p,le);p+=4;return v},pt=()=>{const c=[d.getFloat64(p,le),d.getFloat64(p+8,le)];p+=8*dim;return c},ln=()=>{const k=n(),a=[];for(let i=0;i<k;i++)a.push(pt());return a};
if(t===1){const c=pt();if(isFinite(c[0]))out.push({t:'pt',c})}else if(t===2)out.push({t:'ln',c:ln()});else if(t===3){const k=n(),r=[];for(let i=0;i<k;i++)r.push(ln());out.push({t:'pg',c:r})}else if(t>=4&&t<=7){const k=n();for(let i=0;i<k;i++)one()}else throw new Error('curve')};one();return out}
function frGpGeom(b){if(!(b instanceof Uint8Array)||b[0]!==71||b[1]!==80)return[];const f=b[3];if(f&16)return[];const e=[0,32,48,48,64][f>>1&7]||0;try{return frWkb(b,8+e,[])}catch(x){return[]}}
async function gpList(blob){const db=await sqOpen(blob),C=[],G=new Map(),S=new Map();if(!db.tab.has('gpkg_contents'))throw new Error('it is a database, but not a GeoPackage');
await db.each('gpkg_contents',r=>{C.push(r)});await db.each('gpkg_geometry_columns',r=>{G.set(String(r.table_name).toLowerCase(),r)});await db.each('gpkg_spatial_ref_sys',r=>{S.set(r.srs_id,r)});
return{db,S,G,layers:C.filter(r=>r.data_type==='features'&&G.has(String(r.table_name).toLowerCase())).map(r=>({t:r.table_name,name:r.identifier||r.table_name,view:!!(db.tab.get(String(r.table_name).toLowerCase())||{}).view})),tiles:C.filter(r=>r.data_type==='tiles').length}}
async function frGpkg(blob,say){const{db,S,G,layers,tiles}=await gpList(blob),out=[],bad=[];
for(const L of layers){if(say)say(L.name);try{if(L.view)throw new Error('it is a database view, not a table');const g=G.get(String(L.t).toLowerCase()),gc=g.column_name,s=S.get(g.srs_id),F=[];
const crs=s&&/epsg/i.test(s.organization||'')&&s.organization_coordsys_id>0?(()=>{try{return frEpsg(s.organization_coordsys_id)}catch(e){return frWkt(s.definition)}})():s&&s.srs_id>0?frWkt(s.definition):null;
await db.each(L.t,r=>{const q=frGpGeom(r[gc]);delete r[gc];const x={};for(const[k,v]of Object.entries(r))if(v!==null&&!(v instanceof Uint8Array)&&v!=='')x[k]=frVal(v);F.push({x,g:q});frMany(F.length)});
const o=frFinish(L.name,F,crs);if(o)out.push(o);else bad.push(`${L.name}: it is empty`)}catch(e){bad.push(`${L.name}: ${e.message||e}`)}}
if(tiles)bad.push(`${tiles} map picture layer${tiles===1?'':'s'}: ask for map pictures as GeoTIFF`);return{layers:out,bad}}
