/* RF coverage planner: Choose the area on a map: a pan-and-zoom world map with a square showing the area to load. */
/* ---------- choose area on map ---------- */
const bv={on:false,z:6,cx:0,cy:0,km:50,drag:null,ptrs:new Map(),pinch:null,raf:0},btiles=new Map();
const wpx=(lat,lon,z)=>[lon2t(lon,z)*256,lat2t(Math.max(-85,Math.min(85,lat)),z)*256];
const wll=(x,y,z)=>[t2lat(y/256,z),t2lon(x/256,z)];
function bLayer(){if(MYDATA)return impList().some(f=>f.kind==='map')?LAYERS.imp:{att:'"Use only my data" is on: no online map. Boxes show the files you have imported.'};const L=LAYERS[set.layer==='imp'?'topo':set.layer];return L&&L.url?L:LAYERS.topo}
function bTile(url){if(url.startsWith('imp:'))return impTile(url);let t=btiles.get(url);if(!t){t={img:new Image(),ok:false};t.img.crossOrigin='anonymous';t.img.onload=()=>{t.ok=true;bDraw()};t.img.src=url;btiles.set(url,t);if(btiles.size>600)btiles.delete(btiles.keys().next().value)}return t}
// Corners (lat, lon) of a square area of side km centred on lat, lon, using the planner's own projection.
function areaCorners(lat,lon,km){const sv={AO,AREA};AO={...AO,lat,lon};AREA=km*1000;try{return[[0,0],[AREA,0],[AREA,AREA],[0,AREA]].map(([x,y])=>xy2ll(x,y))}finally{AO=sv.AO;AREA=sv.AREA}}
function bDraw(){if(!bv.on||bv.raf)return;bv.raf=requestAnimationFrame(()=>{bv.raf=0;bPaint()})}
function bPaint(){const c=$('bmap'),r=c.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1),w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h}
const g=c.getContext('2d'),zi=Math.max(2,Math.min(bLayer().max||17,Math.round(bv.z))),k=2**(bv.z-zi)*dpr,L=bLayer();g.fillStyle='#cdd5c6';g.fillRect(0,0,w,h);
const cx0=bv.cx/2**(bv.z-zi),cy0=bv.cy/2**(bv.z-zi),x0=cx0-w/2/k,y0=cy0-h/2/k,n=2**zi;
if(L.url)for(let ty=Math.floor(y0/256);ty<=Math.floor((y0+h/k)/256);ty++){if(ty<0||ty>=n)continue;for(let tx=Math.floor(x0/256);tx<=Math.floor((x0+w/k)/256);tx++){const t=bTile(L.url(zi,((tx%n)+n)%n,ty));if(t.ok)g.drawImage(t.img,(tx*256-x0)*k,(ty*256-y0)*k,256*k+.5,256*k+.5)}}
const P=(lat,lon)=>{const[x,y]=wpx(lat,lon,bv.z);return[(x-bv.cx)*dpr+w/2,(y-bv.cy)*dpr+h/2]},poly=(pts,fill,stroke,lw,dash)=>{g.save();g.beginPath();pts.forEach((q,i)=>{const[x,y]=P(...q);i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}g.setLineDash(dash?dash.map(v=>v*dpr):[]);g.strokeStyle=stroke;g.lineWidth=lw*dpr;g.stroke();g.restore()};
// with "Use only my data", where your files are
if(MYDATA)for(const f of impList())if(f.kind!=='off'){const[a,b,c2,d]=f.box;poly([[a,b],[a,d],[c2,d],[c2,b]],f.kind==='map'?null:'rgba(31,95,191,.10)','#1f5fbf',1.5,null);const[x,y]=P(c2,b);g.save();g.font=`600 ${11*dpr}px Barlow,sans-serif`;g.fillStyle='#16201b';g.fillText(`${IMP_KINDS[f.kind]}: ${f.name}`,x+4*dpr,y+(f.kind==='dem'?14:f.kind==='clut'?28:42)*dpr);g.restore()}
// the current area, and the plan's stations
poly(areaCorners(AO.lat,AO.lon,AREA/1000),null,'#1f5fbf',2,[8,5]);
g.save();for(const s of st){if(s.off)continue;const[la,lo]=xy2ll(s.x,s.y),[x,y]=P(la,lo);g.beginPath();g.arc(x,y,3.5*dpr,0,7);g.fillStyle=ROLES[s.role].e?'#c8102e':'#1f5fbf';g.fill();g.strokeStyle='#fff';g.lineWidth=1.2*dpr;g.stroke()}g.restore();
// the area that will be loaded, centred on the middle of the view
const[cl,co]=wll(bv.cx,bv.cy,bv.z),sq=areaCorners(cl,co,bv.km);poly(sq,'rgba(255,255,255,.18)','#fff',5,null);poly(sq,null,'#c8102e',2.5,null);
g.save();g.strokeStyle='#c8102e';g.lineWidth=2*dpr;g.beginPath();g.moveTo(w/2-10*dpr,h/2);g.lineTo(w/2+10*dpr,h/2);g.moveTo(w/2,h/2-10*dpr);g.lineTo(w/2,h/2+10*dpr);g.stroke();
g.font=`500 ${10*dpr}px Barlow,sans-serif`;g.fillStyle='rgba(255,255,255,.85)';const at=L.att;const tw=g.measureText(at).width;g.fillRect(0,h-16*dpr,tw+10*dpr,16*dpr);g.fillStyle='#222';g.textBaseline='middle';g.fillText(at,5*dpr,h-8*dpr);g.restore();
const tl=sq[0],tr=sq[1],sz=gcDistLL(tl,tr);$('bctr').textContent=`Centre ${inGB(cl,co)?bngRef(...wgs2bng(cl,co)):mgrs(cl,co)} · ${cl.toFixed(4)}, ${co.toFixed(4)}${sz>bv.km*1500?' · far north or south: the square is distorted on this map':''}`}
const gcDistLL=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 2*6371008.8*Math.asin(Math.min(1,Math.sqrt(h)))};
// Open at the current area, zoomed so the area fills about half the view.
function openBrowse(){const r=$('mapwrap').getBoundingClientRect();bv.km=AREA/1000;const deg=bv.km*1000/(111320*Math.cos(AO.lat*DEG));bv.z=Math.max(3,Math.min(14,Math.log2(r.width*.5/256*360/deg)));[bv.cx,bv.cy]=wpx(AO.lat,AO.lon,bv.z);
$('bsize').value=String(bv.km);$('bkeep').checked=$('keeplayout').checked;$('bwrap').hidden=false;bv.on=true;bPaint()}
// Zoom out if needed so the whole red square is in view (keeps the centre).
function bFit(){const r=$('bmap').getBoundingClientRect(),[lat]=wll(bv.cx,bv.cy,bv.z),deg=bv.km*1000/(111320*Math.cos(lat*DEG)),zf=Math.log2(Math.min(r.width,r.height)*.7/256*360/deg);if(zf<bv.z){const s=2**(zf-bv.z);bv.cx*=s;bv.cy*=s;bv.z=zf;bClamp()}}
function closeBrowse(){bv.on=false;$('bwrap').hidden=true}
function bZoom(f,px,py){const r=$('bmap').getBoundingClientRect(),dx=px-r.width/2,dy=py-r.height/2,z1=Math.max(2,Math.min(17,bv.z+Math.log2(f))),s=2**(z1-bv.z);bv.cx=(bv.cx+dx)*s-dx;bv.cy=(bv.cy+dy)*s-dy;bv.z=z1;bClamp();bDraw()}
function bClamp(){const n=256*2**bv.z;bv.cx=((bv.cx%n)+n)%n;const[ymin]=wpx(80,0,bv.z).slice(1),ymax=wpx(-80,0,bv.z)[1];bv.cy=Math.max(ymin,Math.min(ymax,bv.cy))}
{const c=$('bmap'),pos=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
c.addEventListener('pointerdown',e=>{try{c.setPointerCapture(e.pointerId)}catch(err){}bv.ptrs.set(e.pointerId,pos(e));if(bv.ptrs.size===2){const[a,b]=[...bv.ptrs.values()];bv.pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])};bv.drag=null}else bv.drag={p:pos(e),cx:bv.cx,cy:bv.cy}});
c.addEventListener('pointermove',e=>{if(!bv.ptrs.has(e.pointerId))return;bv.ptrs.set(e.pointerId,pos(e));if(bv.pinch&&bv.ptrs.size===2){const[a,b]=[...bv.ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);bZoom(d/bv.pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2);bv.pinch.d=d;return}
if(bv.drag){const p=pos(e);bv.cx=bv.drag.cx-(p[0]-bv.drag.p[0]);bv.cy=bv.drag.cy-(p[1]-bv.drag.p[1]);bClamp();bDraw()}});
const up=e=>{bv.ptrs.delete(e.pointerId);if(bv.ptrs.size<2)bv.pinch=null;if(!bv.ptrs.size)bv.drag=null};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
c.addEventListener('wheel',e=>{e.preventDefault();bZoom(e.deltaY<0?1.25:.8,...pos(e))},{passive:false});
c.addEventListener('dblclick',e=>bZoom(2,...pos(e)));
$('bzin').onclick=()=>{const r=c.getBoundingClientRect();bZoom(1.6,r.width/2,r.height/2)};$('bzout').onclick=()=>{const r=c.getBoundingClientRect();bZoom(1/1.6,r.width/2,r.height/2)};
$('bsize').addEventListener('change',e=>{bv.km=+e.target.value;bFit();bDraw()});$('bcancel').onclick=closeBrowse;
$('bset').onclick=()=>{const[lat,lon]=wll(bv.cx,bv.cy,bv.z),km=bv.km;$('keeplayout').checked=$('bkeep').checked;closeBrowse();if(km*1000!==AREA)resize(km);$('areasize').value=String(km);$('areamsg').textContent='Loading the new area…';setArea(lat,lon,'')};
$('browsebtn').onclick=openBrowse;$('browsebtn2').onclick=openBrowse;
window.addEventListener('resize',()=>{if(bv.on)bDraw()});
document.addEventListener('keydown',e=>{if(bv.on&&e.key==='Escape')closeBrowse()})}
