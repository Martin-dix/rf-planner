/* RF coverage planner: GeoTIFF reader for your own map data (elevation, clutter and map sheets).
   Reads only the parts of a file it needs, straight from the file on this device; nothing is sent anywhere.
   Supports: classic TIFF and BigTIFF; tiled or striped; uncompressed, LZW, Deflate, PackBits and JPEG; predictors 2 and 3;
   8/16/32-bit integers and 32/64-bit floats; palette, grey, RGB and RGBA; reduced-resolution overviews.
   Coordinate systems: WGS84 lat/long (EPSG 4326, and ETRS89 4258 treated as WGS84), British National Grid (27700),
   UTM on WGS84 or ETRS89 (326xx, 327xx, 258xx) and Web Mercator (3857). */
const GT_SIZE={1:1,2:1,3:2,4:4,5:8,6:1,7:1,8:2,9:4,10:8,11:4,12:8,16:8,17:8,18:8};
function gtVals(dv,o,type,n,le){if(type===2){let s='';for(let i=0;i<n;i++){const c=dv.getUint8(o+i);if(c)s+=String.fromCharCode(c)}return s}
const a=new Array(n),z=GT_SIZE[type]||1;for(let i=0;i<n;i++){const p=o+i*z;a[i]=type===1||type===7?dv.getUint8(p):type===6?dv.getInt8(p):type===3?dv.getUint16(p,le):type===8?dv.getInt16(p,le):type===4?dv.getUint32(p,le):type===9?dv.getInt32(p,le)
:type===5?dv.getUint32(p,le)/(dv.getUint32(p+4,le)||1):type===10?dv.getInt32(p,le)/(dv.getInt32(p+4,le)||1):type===11?dv.getFloat32(p,le):type===12?dv.getFloat64(p,le):type===16||type===18?Number(dv.getBigUint64(p,le)):type===17?Number(dv.getBigInt64(p,le)):0}return a}
// Open a GeoTIFF: read every image directory (full image and overviews) and the georeferencing.
async function gtOpen(blob){const rd=async(o,n)=>new DataView(await blob.slice(o,o+n).arrayBuffer());const h=await rd(0,16),bo=h.getUint16(0);
if(bo!==0x4949&&bo!==0x4d4d)throw new Error('not a TIFF file');const le=bo===0x4949,ver=h.getUint16(2,le),big=ver===43;if(ver!==42&&!big)throw new Error('not a TIFF file');
let off=big?Number(h.getBigUint64(8,le)):h.getUint32(4,le);const ifds=[],seen=new Set();
while(off&&ifds.length<40&&!seen.has(off)){seen.add(off);const n=big?Number((await rd(off,8)).getBigUint64(0,le)):(await rd(off,2)).getUint16(0,le),es=big?20:12,hd=big?8:2,v=await rd(off+hd,n*es+(big?8:4)),t={};
for(let i=0;i<n;i++){const p=i*es,tag=v.getUint16(p,le),type=v.getUint16(p+2,le),cnt=big?Number(v.getBigUint64(p+4,le)):v.getUint32(p+4,le),bytes=(GT_SIZE[type]||1)*cnt;
if(bytes<=(big?8:4))t[tag]=gtVals(v,p+(big?12:8),type,cnt,le);else{const vo=big?Number(v.getBigUint64(p+12,le)):v.getUint32(p+8,le);t[tag]=gtVals(await rd(vo,bytes),0,type,cnt,le)}}
ifds.push(t);off=big?Number(v.getBigUint64(n*es,le)):v.getUint32(n*es,le)}
const one=x=>Array.isArray(x)?x[0]:x;
const levels=ifds.filter(t=>!(one(t[254])&4)&&t[256]).map(t=>{const w=one(t[256]),hh=one(t[257]),tiled=!!t[322],bps=t[258]||[1],spp=one(t[277])||1,planar=one(t[284])||1;
return{w,h:hh,tiled,tw:tiled?one(t[322]):w,th:tiled?one(t[323]):Math.min(hh,one(t[278])||hh),offs:tiled?t[324]:t[273],cnts:tiled?t[325]:t[279],bps:bps[0],spp,planar,comp:one(t[259])||1,photo:one(t[262])??1,
pred:one(t[317])||1,sf:(t[339]||[1])[0],cmap:t[320]||null,jt:t[347]||null,nodata:t[42113]!=null?parseFloat(String(t[42113]).trim()):null,extra:(t[338]||[])}}).sort((a,b)=>b.w-a.w);
if(!levels.length)throw new Error('the file has no image');const L0=levels[0];for(const L of levels){L.le=le;L.f=L0.w/L.w;L.across=Math.ceil(L.w/L.tw);L.down=Math.ceil(L.h/L.th)}
const g0=ifds.find(t=>t[256]===L0.w||one(t[256])===L0.w)||ifds[0];
return{blob,le,levels,L0,crs:gtCRS(g0),aff:gtAffine(g0),tileCache:new Map()}}
// Pixel ↔ model coordinates. Pixel coordinates are continuous, with (0,0) the top-left corner of the first pixel.
function gtAffine(t){let a,b,c,d,e,f;const pt=(()=>{const k=t[34735];if(!k)return false;for(let i=4;i+3<k.length;i+=4)if(k[i]===1025)return k[i+3]===2;return false})();
if(t[34264]){const m=t[34264];[a,b,c,d,e,f]=[m[0],m[1],m[3],m[4],m[5],m[7]]}else if(t[33922]&&t[33550]){const tp=t[33922],s=t[33550];a=s[0];b=0;d=0;e=-s[1];c=tp[3]-tp[0]*a;f=tp[4]-tp[1]*e}else throw new Error('the file has no georeferencing (it is a plain TIFF, not a GeoTIFF)');
if(pt){c-=.5*(a+b);f-=.5*(d+e)}const det=a*e-b*d;if(!det)throw new Error('the georeferencing is broken');
return{fwd:(i,j)=>[a*i+b*j+c,d*i+e*j+f],inv:(X,Y)=>{const x=X-c,y=Y-f;return[(e*x-b*y)/det,(-d*x+a*y)/det]},px:Math.hypot(a,d),py:Math.hypot(b,e)}}
// The coordinate system from the GeoKeys, as functions between lat/long and the file's own coordinates.
function gtCRS(t){const k=t[34735],keys={};if(k)for(let i=4;i+3<k.length;i+=4)keys[k[i]]=k[i+1]===0?k[i+3]:k[i+1]===34736?(t[34736]||[])[k[i+3]]:k[i+3];
const model=keys[1024],geo=keys[2048],proj=keys[3072];const ll={geo:true,fwd:(la,lo)=>[lo,la],inv:(X,Y)=>[Y,X]};
if(model===2||(!proj&&geo)){if(!geo||[4326,4258,4269,4283,4617,4167,32767].includes(geo))return{code:geo||4326,name:'WGS84 lat/long',...ll};throw new Error(`the file uses a lat/long datum the planner does not know (EPSG ${geo}). Ask for WGS84`)}
if(proj===27700)return{code:27700,name:'British National Grid',fwd:(la,lo)=>wgs2bng(la,lo),inv:(E,N)=>bng2wgs(E,N)};
if(proj>=32601&&proj<=32660||proj>=32701&&proj<=32760||proj>=25828&&proj<=25838){const s=proj>=32701&&proj<=32760,z=proj>=25828&&proj<=25838?proj-25800:proj%100;
return{code:proj,name:`UTM zone ${z}${s?'S':'N'}`,fwd:(la,lo)=>{const u=ll2utm(la,lo,z);return[u.E,s?(la<0?u.N:u.N+1e7):(la<0?u.N-1e7:u.N)]},inv:(E,N)=>utm2ll(z,E,N,s)}}
if([3857,900913,3785,102100].includes(proj)){const R=6378137;return{code:3857,name:'Web Mercator',fwd:(la,lo)=>[R*lo*DEG,R*Math.log(Math.tan(Math.PI/4+la*DEG/2))],inv:(X,Y)=>[(2*Math.atan(Math.exp(Y/R))-Math.PI/2)/DEG,X/R/DEG]}}
if(!model&&!proj&&!geo)return{code:4326,name:'WGS84 lat/long (assumed: the file does not say)',...ll};
throw new Error(`the file uses a coordinate system the planner does not support (EPSG ${proj||'not given'}). Ask for WGS84 lat/long, UTM or British National Grid`)}
// The lat/long box a file covers, from points around its edge.
function gtBox(g){const{w,h}=g.L0,la=[],lo=[];for(let s=0;s<=8;s++)for(const[i,j]of[[w*s/8,0],[w*s/8,h],[0,h*s/8],[w,h*s/8]]){const[X,Y]=g.aff.fwd(i,j),[a,o]=g.crs.inv(X,Y);la.push(a);lo.push(o)}
return[Math.min(...la),Math.min(...lo),Math.max(...la),Math.max(...lo)]}
// Ground size of a pixel in metres (full resolution).
function gtRes(g){const b=gtBox(g),la=(b[0]+b[2])/2;return g.crs.geo?Math.sqrt(g.aff.px*mLon(la)*g.aff.py*mLat(la)):Math.sqrt(g.aff.px*g.aff.py)}
// Pixel position (full-resolution, continuous) of a lat/long.
function gtPix(g,la,lo){const[X,Y]=g.crs.fwd(la,lo);return g.aff.inv(X,Y)}

/* ---------- decompression ---------- */
function gtLZW(src,cap){let out=new Uint8Array(cap||Math.max(4096,src.length*4)),op=0;const pre=new Int32Array(4096),suf=new Uint8Array(4096),len=new Uint16Array(4096),fst=new Uint8Array(4096);
for(let i=0;i<256;i++){pre[i]=-1;suf[i]=i;len[i]=1;fst[i]=i}let nx=258,w=9,bp=0,old=-1;const nb=src.length*8;
const grow=n=>{if(n<=out.length)return;const o2=new Uint8Array(Math.max(n,out.length*2));o2.set(out);out=o2};
const emit=c=>{const L=len[c];grow(op+L);let k=op+L-1,x=c;while(x>=0){out[k--]=suf[x];x=pre[x]}op+=L};
for(;;){if(bp+w>nb)break;const p=bp>>3,v=((src[p]<<16)|((src[p+1]||0)<<8)|(src[p+2]||0))>>>(24-(bp&7)-w)&((1<<w)-1);bp+=w;
if(v===257)break;if(v===256){nx=258;w=9;old=-1;continue}if(old<0){emit(v);old=v;continue}
let f;if(v<nx){emit(v);f=fst[v]}else{f=fst[old];emit(old);grow(op+1);out[op++]=f}
if(nx<4096){pre[nx]=old;suf[nx]=f;len[nx]=len[old]+1;fst[nx]=fst[old];nx++}if(nx>=(1<<w)-1&&w<12)w++;old=v}
return out.subarray(0,op)}
function gtPackBits(src){const out=[];for(let i=0;i<src.length;){const n=src[i++]<<24>>24;if(n>=0){for(let k=0;k<=n&&i<src.length;k++)out.push(src[i++])}else if(n!==-128){const b=src[i++];for(let k=0;k<1-n;k++)out.push(b)}}return new Uint8Array(out)}
async function gtInflate(u8){const s=new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));return new Uint8Array(await new Response(s).arrayBuffer())}
// JPEG tiles: the browser decodes them (with the file's shared tables if it has them) and we read the pixels back.
async function gtJPEG(u8,jt,w,h){let b=u8;if(jt&&jt.length>4){const t=new Uint8Array(jt).subarray(0,jt.length-2);b=new Uint8Array(t.length+u8.length-2);b.set(t);b.set(u8.subarray(2),t.length)}
const bm=await createImageBitmap(new Blob([b],{type:'image/jpeg'})),c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h}),x=c.getContext('2d');x.drawImage(bm,0,0);bm.close&&bm.close();return x.getImageData(0,0,w,h).data}
// Read and decode one tile (or strip) of one band group. Returns {data, w, h, n} where data holds n samples per pixel,
// or {rgba} for JPEG. Decoded tiles are kept in a small cache.
async function gtTile(g,L,k,band=0){const key=g.levels.indexOf(L)+':'+k+':'+band,C=g.tileCache;if(C.has(key)){const v=C.get(key);C.delete(key);C.set(key,v);return v}
const idx=L.planar===2?k+band*L.across*L.down:k,o=L.offs[idx],n=L.cnts[idx],rows=L.tiled?L.th:Math.min(L.th,L.h-Math.floor(k/L.across)*L.th),w=L.tw,spp=L.planar===2?1:L.spp;
let res;if(!n){res={data:null,w,h:rows,n:spp}}else{const raw=new Uint8Array(await g.blob.slice(o,o+n).arrayBuffer());
if(L.comp===7||L.comp===6){res={rgba:await gtJPEG(raw,L.jt,w,rows),w,h:rows,n:4}}else{
const bytes=L.bps/8,need=w*rows*spp*bytes;let u=L.comp===1?raw:L.comp===5?gtLZW(raw,need):L.comp===8||L.comp===32946?await gtInflate(raw):L.comp===32773?gtPackBits(raw):null;
if(!u)throw new Error(`compression type ${L.comp} is not supported. Ask for uncompressed, LZW or Deflate`);
if(u.length<need){const p=new Uint8Array(need);p.set(u);u=p}res={data:gtSamples(u,L,w,rows,spp),w,h:rows,n:spp}}}
C.set(key,res);while(C.size>48)C.delete(C.keys().next().value);return res}
// Turn decompressed bytes into numbers, undoing the predictor.
function gtSamples(u,L,w,h,spp){const B=L.bps/8,le=L.le!==undefined?L.le:true,nS=w*h*spp;
if(L.pred===3){const out=new Uint8Array(nS*B),rowB=w*spp*B;for(let r=0;r<h;r++){const o=r*rowB;for(let i=spp;i<rowB;i++)u[o+i]=(u[o+i]+u[o+i-spp])&255;
for(let i=0;i<w*spp;i++)for(let b=0;b<B;b++)out[o+i*B+(B-1-b)]=u[o+b*w*spp+i]}const dv=new DataView(out.buffer),a=B===4?new Float32Array(nS):new Float64Array(nS);for(let i=0;i<nS;i++)a[i]=B===4?dv.getFloat32(i*4,true):dv.getFloat64(i*8,true);return a}
const dv=new DataView(u.buffer,u.byteOffset,u.byteLength),isF=L.sf===3,isS=L.sf===2,a=isF?(B===8?new Float64Array(nS):new Float32Array(nS)):B===1?(isS?new Int8Array(nS):new Uint8Array(nS)):B===2?(isS?new Int16Array(nS):new Uint16Array(nS)):(isS?new Int32Array(nS):new Uint32Array(nS));
for(let i=0;i<nS;i++)a[i]=isF?(B===8?dv.getFloat64(i*8,le):dv.getFloat32(i*4,le)):B===1?(isS?dv.getInt8(i):dv.getUint8(i)):B===2?(isS?dv.getInt16(i*2,le):dv.getUint16(i*2,le)):(isS?dv.getInt32(i*4,le):dv.getUint32(i*4,le));
if(L.pred===2)for(let r=0;r<h;r++)for(let i=spp;i<w*spp;i++){const p=r*w*spp+i;a[p]=a[p]+a[p-spp]}return a}
// The overview to read for a wanted ground resolution: the coarsest one still at least as fine as asked.
function gtLevel(g,want){const r0=gtRes(g);let best=g.levels[0];for(const L of g.levels)if(r0*L.f<=want*1.01)best=L;return best}
// Sample one band at many points at once. px, py are full-resolution pixel positions (NaN to skip). Points are grouped by tile so
// each tile is read once. Returns Float64Array of values (NaN where outside, missing or nodata). bilinear for heights, nearest for classes.
async function gtSample(g,L,px,py,{bilinear=false,band=0,progress}={}){const n=px.length,out=new Float64Array(n).fill(NaN),groups=new Map(),f=L.f;
for(let i=0;i<n;i++){const x=px[i]/f,y=py[i]/f;if(!(x>=0&&y>=0&&x<L.w&&y<L.h))continue;const k=Math.floor(y/L.th)*L.across+Math.floor(x/L.tw);let a=groups.get(k);if(!a)groups.set(k,a=[]);a.push(i)}
let done=0;for(const[k,list]of groups){const t=await gtTile(g,L,k,L.planar===2?band:0);done++;if(progress&&done%8===0)progress(done,groups.size);if(!t.data)continue;
const ox=(k%L.across)*L.tw,oy=Math.floor(k/L.across)*L.th,nn=t.n,bd=L.planar===2?0:band,D=t.data,nd=L.nodata;
const at=(c,r)=>{c=Math.max(0,Math.min(t.w-1,c));r=Math.max(0,Math.min(t.h-1,r));return D[(r*t.w+c)*nn+bd]};
for(const i of list){const x=px[i]/f-ox,y=py[i]/f-oy;let v;if(bilinear){const x0=Math.floor(x-.5),y0=Math.floor(y-.5),u=x-.5-x0,w=y-.5-y0,a=at(x0,y0),b=at(x0+1,y0),c=at(x0,y0+1),d=at(x0+1,y0+1);
if([a,b,c,d].some(q=>q===nd||!isFinite(q)))v=at(Math.floor(x),Math.floor(y));else v=(a*(1-u)+b*u)*(1-w)+(c*(1-u)+d*u)*w}else v=at(Math.floor(x),Math.floor(y));
out[i]=v===nd||!isFinite(v)?NaN:v}}return out}
// RGBA pixels of a tile, for map images: palette, grey, RGB(A) and JPEG all come out as 4 bytes per pixel.
async function gtTileRGBA(g,L,k){const t=await gtTile(g,L,k);if(t.rgba||!t.data&&L.planar!==2)return t.rgba?t:{rgba:null,w:t.w,h:t.h};
if(t.rgbaDone)return t.rgbaDone;const N=t.w*t.h,o=new Uint8ClampedArray(N*4),sc=v=>L.bps===16?v>>8:v;
if(L.planar===2&&L.spp>=3){const r=t,gg=await gtTile(g,L,k,1),b=await gtTile(g,L,k,2);for(let i=0;i<N;i++){o[i*4]=sc(r.data[i]);o[i*4+1]=sc(gg.data[i]);o[i*4+2]=sc(b.data[i]);o[i*4+3]=255}}
else if(L.photo===3&&L.cmap){const m=L.cmap,c=m.length/3;for(let i=0;i<N;i++){const v=t.data[i*t.n];o[i*4]=m[v]>>8;o[i*4+1]=m[c+v]>>8;o[i*4+2]=m[2*c+v]>>8;o[i*4+3]=v===L.nodata?0:255}}
else if(t.n>=3){for(let i=0;i<N;i++){o[i*4]=sc(t.data[i*t.n]);o[i*4+1]=sc(t.data[i*t.n+1]);o[i*4+2]=sc(t.data[i*t.n+2]);o[i*4+3]=t.n>=4&&L.extra.length?sc(t.data[i*t.n+3]):255}}
else for(let i=0;i<N;i++){let v=sc(t.data[i*t.n]);if(L.photo===0)v=255-v;o[i*4]=o[i*4+1]=o[i*4+2]=v;o[i*4+3]=t.data[i*t.n]===L.nodata?0:255}
t.rgbaDone={rgba:o,w:t.w,h:t.h};return t.rgbaDone}
// A few values from across the image (for guessing what it is, and listing clutter classes).
async function gtSurvey(g,n=64){const L=g.levels[g.levels.length-1],px=[],py=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){px.push((i+.5)/n*g.L0.w);py.push((j+.5)/n*g.L0.h)}
return gtSample(g,L,px,py)}
