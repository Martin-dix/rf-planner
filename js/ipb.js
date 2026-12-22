/* RF coverage planner: EM IPB (Area tab). Reads the ground with no stations: commanding ground, ground screened from
   the threat (or low-signature ground when there is no threat) and radio shadows, inside an analysis area you draw.
   Line of sight from a mast of the chosen height, allowing for diffraction at the chosen band and the earth's curve. */
const IPB_DIR={N:0,NE:45,E:90,SE:135,S:180,SW:225,W:270,NW:315},IPB_RAYS=24,IPB_R=25000,IPB_RC=40000;
const IPB_COL=[null,[239,159,39,.62],[29,158,117,.45],[70,70,70,.45],[127,119,221,.6]]; // commanding, screened/low-signature, radio shadow, built-up
const ipbNames=new Map(); // reverse-geocoded town names, by rounded position
let ipbRes=null,ipbBusy=0,ipbTool=null,ipbTmp=null,ipbImg=null,ipbTried='';
const aoSig=()=>`${(+AO.lat).toFixed(4)},${(+AO.lon).toFixed(4)},${AREA}`;
function ipbShape(){if(ipb.shape&&ipb.ao&&ipb.ao!==aoSig())ipb.shape=null;return ipb.shape}
function ipbBox(){const s=ipbShape();if(!s)return[0,0,AREA,AREA];const X=s.pts.map(p=>p[0]),Y=s.pts.map(p=>p[1]);return[Math.max(0,Math.min(...X)),Math.max(0,Math.min(...Y)),Math.min(AREA,Math.max(...X)),Math.min(AREA,Math.max(...Y))]}
function ipbIn(x,y){const s=ipbShape();if(!s)return true;let c=false;const P=s.pts;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function ipbCentre(){const b=ipbBox();return[(b[0]+b[2])/2,(b[1]+b[3])/2]}
const ipbBearing=()=>ipb.thr==='none'?null:IPB_DIR[ipb.thr];
// One ray from (x,y) at antenna height h: how many points (from dMin on) a 2 m receiver could see, and the steepest horizon angle.
// Seen = in line of sight over the earth's curve, allowing a small dip into the first Fresnel zone (10% of it, at most 5 m).
// vis/tot count points out to 25 km (in the area); wv is the area those seen out to 40 km stand for (each weighted by its distance).
// Obstruction heights (m) of land cover when woods and buildings are included: open, woods, built-up, water, shrub.
const IPB_CH=[0,15,12,0,3];
// Obstruction height (m) at a point: your measured object height where it covers the area (under 2 m counts as none), else the fixed guess for its land cover.
function ipbOb(px,py){const oh=typeof ohAt==='function'?ohAt(px,py):null;if(oh!=null)return oh>2?oh:0;return IPB_CH[ct(px,py)]}
function ipbRay(x,y,h,b,dMin,lam,kR){const CH=ipb.clut?IPB_CH:null;const dx=Math.sin(b*Math.PI/180),dy=-Math.cos(b*Math.PI/180),z0=el(x,y)+h,st=Math.max(CS,250),rx=+set.rxh||2;let mA=-1e9,vis=0,tot=0,wv=0;
for(let d=st;d<=IPB_RC;d+=st){const px=x+dx*d,py=y+dy*d;if(px<0||py<0||px>AREA||py>AREA)break;const g=el(px,py)-d*d/(2*kR),aG=(g+(CH?ipbOb(px,py):0)-z0)/d,aT=(g+rx-z0)/d,see=aT>=mA-Math.min(.05*Math.sqrt(lam*d),5)/d;
if(see)wv+=d;if(d>=dMin&&d<=IPB_R){tot++;if(see)vis++}if(aG>mA)mA=aG}return{vis,tot,mA,wv}}
async function ipbRun(){if(!terrainReady||ipbBusy)return;ipbBusy=Date.now();const tok=ipbBusy;ipbTried=ipbSig();const[x0,y0,x1,y1]=ipbBox(),size=Math.max(x1-x0,y1-y0),step=Math.max(CS,size/90),nx=Math.max(1,Math.ceil((x1-x0)/step)),ny=Math.max(1,Math.ceil((y1-y0)/step));
const f=(BANDS[ipb.band]||BANDS.vhf).f,lam=299.792458/f,kR=(+set.k||4/3)*6371e3,h=ipb.mast,tb=ipbBearing(),N=nx*ny,full=(()=>{const st=Math.max(CS,250);let w=0;for(let d=st;d<=IPB_RC;d+=st)w+=d;return IPB_RAYS*w})(),V=new Float32Array(N).fill(-1),C=new Float32Array(N).fill(-1),PX=new Float32Array(N),PY=new Float32Array(N),S=new Float32Array(N).fill(-1),HZ=new Float32Array(N);
for(let j=0;j<ny;j++){if(j%4===0){showStatus(`EM IPB: reading the ground… ${Math.round(100*j/ny)}%`);await new Promise(r=>setTimeout(r));if(ipbBusy!==tok)return}
for(let i=0;i<nx;i++){const cx0=x0+(i+.5)*step,cy0=y0+(j+.5)*step;if(!ipbIn(cx0,cy0)||missAt(cx0,cy0))continue;
// Look from the highest point in the square, where a mast would actually go (a 4 x 4 search).
let x=cx0,y=cy0,zb=-1e9;const sub=step>=2*CS?4:1;for(let a=0;a<sub;a++)for(let b=0;b<sub;b++){const qx=x0+(i+(a+.5)/sub)*step,qy=y0+(j+(b+.5)/sub)*step;if(!ipbIn(qx,qy))continue;const z=el(qx,qy);if(z>zb){zb=z;x=qx;y=qy}}PX[j*nx+i]=x;PY[j*nx+i]=y;let v=0,t=0,w=0;for(let k=0;k<IPB_RAYS;k++){const r=ipbRay(x,y,h,k*360/IPB_RAYS,0,lam,kR);v+=r.vis;t+=r.tot;w+=r.wv}V[j*nx+i]=t?v/t:0;C[j*nx+i]=w/full;
if(tb!==null){let hid=0,tt=0,mA=-1e9;for(const o of[-20,0,20]){const r=ipbRay(x,y,h,tb+o,3000,lam,kR);hid+=r.tot-r.vis;tt+=r.tot;mA=Math.max(mA,r.mA)}S[j*nx+i]=tt?hid/tt:0;HZ[j*nx+i]=Math.atan(mA)*180/Math.PI}}}
// Classes. Commanding = top tenth by how much of the 40 km circle around it it sees, by area (ground outside the area counts as unseen,
// so the edges aren't flattered). Radio shadow = sees under 8% of the ground around it inside the area. Screened = the threat
// side is hidden for at least 90% of 3-25 km out; with no threat, low-signature = the quarter that sees the least.
const srt=A=>[...A].filter(v=>v>=0).sort((a,b)=>a-b),vals=srt(V),cv2=srt(C),pc=(L,q)=>L.length?L[Math.min(L.length-1,Math.floor(q*L.length))]:0,p90=pc(cv2,.9),p25=pc(vals,.25),cls=new Uint8Array(N);
for(let k=0;k<N;k++){const v=V[k];if(v<0)continue;cls[k]=v<.08?3:C[k]>=p90&&C[k]>.15&&C[k]>pc(cv2,.5)*1.1?1:(tb!==null?S[k]>=.9:v<=p25)?2:0}
const cell=k=>({x:x0+((k%nx)+.5)*step,y:y0+((k/nx|0)+.5)*step}),top=k=>({x:PX[k],y:PY[k]}),sep=Math.max(3000,size/8),sites=[];
for(const k of [...Array(N).keys()].filter(k=>cls[k]===1).sort((a,b)=>C[b]-C[a])){const c=top(k);if(sites.every(s=>Math.hypot(s.x-c.x,s.y-c.y)>=sep))sites.push({...c,v:C[k],z:el(c.x,c.y)});if(sites.length>=5)break}
const seen=new Uint8Array(N),areas=[];for(let k=0;k<N;k++){if(cls[k]!==2||seen[k])continue;const q=[k],m=[];seen[k]=1;while(q.length){const a=q.pop();m.push(a);const ai=a%nx,aj=a/nx|0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const bi=ai+di,bj=aj+dj;if(bi<0||bj<0||bi>=nx||bj>=ny)continue;const b=bj*nx+bi;if(!seen[b]&&cls[b]===2){seen[b]=1;q.push(b)}}}
const km2=m.length*step*step/1e6;if(km2<.5)continue;const mxs=m.reduce((s,a)=>s+cell(a).x,0)/m.length,mys=m.reduce((s,a)=>s+cell(a).y,0)/m.length,best=m.reduce((b,a)=>{const c=cell(a),d=Math.hypot(c.x-mxs,c.y-mys);return!b||d<b.d?{a,d}:b},null);
areas.push({...cell(best.a),km2,hz:tb!==null?m.reduce((s,a)=>s+HZ[a],0)/m.length:null,v:m.reduce((s,a)=>s+V[a],0)/m.length})}
areas.sort((a,b)=>b.km2-a.km2);areas.length=Math.min(areas.length,5);
// Built-up ground: cells at least 35% built-up in the land cover. Needs real land cover (not a fixed clutter type).
const U=new Uint8Array(N),towns=[];if(ipbLC()){for(let k=0;k<N;k++){if(V[k]<0)continue;const i=k%nx,j=k/nx|0;let b=0;for(let a=0;a<6;a++)for(let c2=0;c2<6;c2++)if(ct(x0+(i+(a+.5)/6)*step,y0+(j+(c2+.5)/6)*step)===2)b++;U[k]=b>=13}
const su=new Uint8Array(N);for(let k=0;k<N;k++){if(!U[k]||su[k])continue;const q=[k],m=[];su[k]=1;while(q.length){const a=q.pop();m.push(a);const ai=a%nx,aj=a/nx|0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const bi=ai+di,bj=aj+dj;if(bi<0||bj<0||bi>=nx||bj>=ny)continue;const b=bj*nx+bi;if(!su[b]&&U[b]){su[b]=1;q.push(b)}}}
const km2=m.length*step*step/1e6;if(km2<1)continue;const mxs=m.reduce((s,a)=>s+cell(a).x,0)/m.length,mys=m.reduce((s,a)=>s+cell(a).y,0)/m.length,best=m.reduce((b,a)=>{const c=cell(a),d=Math.hypot(c.x-mxs,c.y-mys);return!b||d<b.d?{a,d}:b},null);towns.push({...cell(best.a),km2,top:Math.min(...m.map(a=>cell(a).y))-step/2})}
towns.sort((a,b)=>b.km2-a.km2);towns.length=Math.min(towns.length,5);for(const t of towns)t.name=ipbNames.get(ipbNk(t))||''}
const c=document.createElement('canvas');c.width=nx;c.height=ny;const g=c.getContext('2d'),im=g.createImageData(nx,ny);for(let k=0;k<N;k++){const col=IPB_COL[U[k]?4:cls[k]];if(!col)continue;im.data.set([col[0],col[1],col[2],Math.round(col[3]*255)],k*4)}g.putImageData(im,0,0);
const n=k=>[...cls].filter(v=>v===k).length*step*step/1e6;
ipbRes={x0,y0,step,nx,ny,V,C,cls,U,sites,areas,towns,tb,km:{c:n(1),s:n(2),d:n(3),u:U.reduce((s,v)=>s+v,0)*step*step/1e6,all:vals.length*step*step/1e6},sig:ipbSig()};ipbImg=c;ipbBusy=0;ipb.ran=true;ipb.ao=aoSig();save();
showStatus(`EM IPB done: ${sites.length} commanding site${sites.length===1?'':'s'}, ${areas.length} ${tb!==null?'screened':'low-signature'} area${areas.length===1?'':'s'}.`);ipbPanel();draw();const R0=ipbRes;ipbOsmLoad(R0).finally(()=>ipbNameTowns(R0))}
const ipbSig=()=>JSON.stringify([ipb.shape,ipb.thr,ipb.band,ipb.mast,aoSig(),+set.rxh,+set.k,ipb.clut,ipb.clut||ipbLC()?clutSig():0,typeof ohVer==='number'?ohVer:0]);
// Real land cover is loaded (built-up ground can only be found from that).
function ipbLC(){return +set.clut<0&&lcState==='ok'}
const ipbNk=t=>{const[la,lo]=xy2ll(t.x,t.y);return la.toFixed(2)+','+lo.toFixed(2)};
// Names any built-up areas still unnamed (OpenStreetMap places off, or none near) with Nominatim, one request a second as it asks.
// Only town positions are sent. Asks at town level and never uses council or district names.
async function ipbNameTowns(R){if(MYDATA||R.osm&&R.osm.src&&Array.isArray(R.osm.src.pc))return;for(const t of R.towns){if(t.name)continue;const k=ipbNk(t);if(ipbNames.has(k)){t.name=ipbNames.get(k);continue}
try{const[la,lo]=xy2ll(t.x,t.y),r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&lat=${la.toFixed(4)}&lon=${lo.toFixed(4)}`);const a=(await r.json()).address||{};t.name=String(a.town||a.city||a.village||a.suburb||a.hamlet||'').slice(0,40);ipbNames.set(k,t.name)}catch(e){return}
if(ipbRes!==R)return;ipbPanel();draw();await new Promise(r=>setTimeout(r,1100))}}
const townName=(t,i)=>t.name||`Built-up ${i+1}`;
// Changes when the land cover changes (loaded, failed, or a fixed clutter type picked in Settings).
function clutSig(){let h=0;for(let k=0;k<clut.length;k+=97)h=(h*31+clut[k])|0;return h}
const ipbLive=()=>ipbRes&&ipbRes.sig===ipbSig()?ipbRes:null;
// ---------- drawing on the map ----------
function ipbDraw(z){const s=ipbShape(),show=ipb.show!=='plan'||ipbTool||ipbTmp;const R=ipb.show!=='plan'&&ipbLive();
if(R&&ipbImg){cx.save();cx.imageSmoothingEnabled=false;cx.drawImage(ipbImg,mx(R.x0),my(R.y0),R.nx*R.step*VS,R.ny*R.step*VS);cx.restore()}
if(R&&ipb.osm)ipbOsmDraw(R,z);
const P=ipbTmp?ipbTmp.pts:s&&show?s.pts:null;if(P&&P.length>1){cx.save();cx.beginPath();P.forEach((p,i)=>i?cx.lineTo(mx(p[0]),my(p[1])):cx.moveTo(mx(p[0]),my(p[1])));if(!ipbTmp||ipbTmp.t!=='free')cx.closePath();cx.lineWidth=2.5*z;cx.strokeStyle='#16201b';cx.setLineDash([9*z,5*z]);cx.stroke();cx.restore()}
const b=ipbBearing();if(b!==null&&show){const[cx0,cy0]=ipbCentre(),bx=ipbBox(),L=Math.max(bx[2]-bx[0],bx[3]-bx[1])/2+3000,dx=Math.sin(b*Math.PI/180),dy=-Math.cos(b*Math.PI/180),x1=mx(cx0+dx*L),y1=my(cy0+dy*L),x0=mx(cx0+dx*(L-6000)),y0=my(cy0+dy*(L-6000)),a=Math.atan2(y1-y0,x1-x0);
cx.save();cx.strokeStyle=cx.fillStyle='#c8102e';cx.lineWidth=4*z;cx.beginPath();cx.moveTo(x0,y0);cx.lineTo(x1,y1);cx.stroke();cx.beginPath();cx.moveTo(x1,y1);cx.lineTo(x1-14*z*Math.cos(a-.45),y1-14*z*Math.sin(a-.45));cx.lineTo(x1-14*z*Math.cos(a+.45),y1-14*z*Math.sin(a+.45));cx.closePath();cx.fill();cx.restore();tagBox({x:cx0+dx*L,y:cy0+dy*L,c:'#c8102e',mid:1,t:['Threat '+ipb.thr]},z)}}
function ipbLabels(z){const R=ipb.show!=='plan'&&ipbLive();if(!R)return;const pin=(x,y,t,sq)=>{const X=mx(x),Y=my(y);cx.save();cx.beginPath();sq?cx.rect(X-11*z,Y-9*z,22*z,18*z):cx.arc(X,Y,11*z,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=2*z;cx.strokeStyle=sq?'#0f6e56':'#854f0b';cx.stroke();cx.fillStyle=sq?'#085041':'#633806';cx.font=`700 ${12*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.fillText(t,X,Y+.5*z);cx.restore()};
if(ipb.osm)ipbOsmLabels(R,z);(R.towns||[]).forEach((t,i)=>tagBox({x:t.x,y:(t.top??t.y)-14*z/VS,c:'#3c3489',mid:1,t:[townName(t,i)]},z));R.sites.forEach((s,i)=>pin(s.x,s.y,String(i+1)));R.areas.forEach((a,i)=>pin(a.x,a.y,'ABCDE'[i],1))}
// ---------- drawing tools ----------
function ipbStart(t){ipbTool=t;if(document.body.classList.contains('mob')&&typeof mobSize==='function')mobSize('peek');
showStatus(t==='thr'?'Tap where the threat is · Esc to cancel':t==='free'?'Draw round the analysis area, then let go · Esc to cancel':t==='circ'?'Drag from the centre to draw the circle · Esc to cancel':`Drag corner to corner to draw the ${t==='sq'?'square':'rectangle'} · Esc to cancel`);cv.style.cursor='crosshair'}
function ipbStop(msg){ipbTool=null;ipbTmp=null;cv.style.cursor='';if(msg)showStatus(msg);ipbPanel();draw()}
function ipbDown(x,y){if(ipbTool==='thr'){const[c0,c1]=ipbCentre(),b=(Math.atan2(x-c0,-(y-c1))*180/Math.PI+360)%360,k=['N','NE','E','SE','S','SW','W','NW'][Math.round(b/45)%8];ipb.thr=k;ipb.fromMap=true;ipb.thrB=Math.round(b);ipbOn();save();return ipbStop(`Threat set to ${k} (${String(Math.round(b)).padStart(3,'0')}°). Run EM IPB to update.`)}
ipbTmp={t:ipbTool,a:[x,y],pts:[[x,y]]}}
function ipbMove(x,y){const t=ipbTmp,[ax,ay]=t.a;if(t.t==='free'){const l=t.pts[t.pts.length-1];if(Math.hypot(x-l[0],y-l[1])>4/VS)t.pts.push([x,y])}
else if(t.t==='circ'){const r=Math.hypot(x-ax,y-ay);t.r=r;t.pts=[...Array(64).keys()].map(i=>[ax+r*Math.cos(i*Math.PI/32),ay+r*Math.sin(i*Math.PI/32)])}
else{let w=x-ax,h=y-ay;if(t.t==='sq'){const m=Math.max(Math.abs(w),Math.abs(h));w=Math.sign(w||1)*m;h=Math.sign(h||1)*m}t.pts=[[ax,ay],[ax+w,ay],[ax+w,ay+h],[ax,ay+h]]}draw()}
function ipbUp(){const t=ipbTmp;ipbTmp=null;const X=t.pts.map(p=>p[0]),Y=t.pts.map(p=>p[1]),w=Math.max(...X)-Math.min(...X),h=Math.max(...Y)-Math.min(...Y);
if(t.pts.length<3||Math.max(w,h)<1000){ipbTool=t.t;draw();return showStatus('Too small: draw an area at least 1 km across · Esc to cancel')}
ipb.shape={t:t.t,pts:t.pts.map(p=>[Math.round(p[0]),Math.round(p[1])]),...(t.r?{r:Math.round(t.r)}:{})};ipb.ao=aoSig();ipbOn();save();ipbStop('Analysis area drawn. Run EM IPB to read the ground inside it.')}
addEventListener('keydown',e=>{if(e.key==='Escape'&&ipbTool){ipbStop('Cancelled.')}});
// ---------- panel ----------
const ipbKm=v=>v>=100?v.toFixed(0):v.toFixed(1);
function shapeText(){const s=ipbShape();if(!s)return'Whole area';const b=ipbBox(),w=(b[2]-b[0])/1000,h=(b[3]-b[1])/1000;return s.t==='circ'?`Circle · ${ipbKm((s.r||w*500)/1000)} km radius`:s.t==='sq'?`Square · ${ipbKm(w)} km`:s.t==='rect'?`Rectangle · ${ipbKm(w)} × ${ipbKm(h)} km`:`Freehand · ${ipbKm(w)} × ${ipbKm(h)} km`}
function ipbPanel(){const box=$('ipbbody');if(!box)return;const s=ipbShape();
const sh=$('ipbshape');sh.value=ipbTool&&ipbTool!=='thr'?ipbTool:s?s.t:'';for(const o of sh.options)o.textContent=o.value===(s&&s.t)&&!ipbTool?shapeText():{'':'Whole area',rect:'Rectangle',sq:'Square',circ:'Circle',free:'Freehand'}[o.value];
const th=$('ipbthr');th.value=ipbTool==='thr'?'map':ipb.fromMap&&ipb.thr!=='none'?'map':ipb.thr;th.querySelector('[value=map]').textContent=ipb.fromMap&&ipb.thr!=='none'?`${ipb.thr} (from map, ${String(ipb.thrB).padStart(3,'0')}°)`:'Click on the map…';
$('ipbband').value=ipb.band;$('ipbmast').value=ipb.mast;$('ipbclut').checked=ipb.clut;$('ipbosm').checked=ipb.osm;$('ipbclear').disabled=!ipb.shape&&ipb.thr==='none'&&!ipbRes&&!ipb.ran;for(const r of document.querySelectorAll('[name=ipbshow]'))r.checked=r.value===ipb.show;
const R=ipbLive();$('ipbmsg').textContent=ipbBusy?'Reading the ground…':!R?(ipb.ran?'Settings or area changed since the last run: run EM IPB again.':'Not run yet.'):`${shapeText()} · ${BANDS[ipb.band].n}, ${ipb.mast} m mast · threat ${ipb.thr==='none'?'none':ipb.thr} · ${!ipb.clut?'terrain only':+set.clut>=0?'clutter fixed in Settings':lcState==='ok'?'with woods and buildings':'land cover not loaded, terrain only'}.`;
if(!R){$('ipbout').innerHTML='';return}const tN=R.tb!==null;
$('ipbout').innerHTML=`<h3>Commanding ground</h3><p class="note">Sees the most ground out to 40 km: good rebro, relay and trunk sites, and likely enemy ESM and DF sites.</p><ul class="res">${R.sites.map((x,i)=>`<li><span><b>${i+1}</b> · ${esc(gr(x.x,x.y))} · ${x.z.toFixed(0)} m</span><span>sees ${Math.round(100*x.v)}% <button class="btn" data-ipbp="rebro" data-i="${i}">Place rebro</button></span></li>`).join('')||'<li><span class="note">No standout high ground in this area.</span></li>'}</ul>
<h3>${tN?`Screened from the ${ipb.thr} threat`:'Low-signature ground'}</h3><p class="note">${tN?`Ground where the ${ipb.thr} side is hidden for at least 90% of the way out from 3 to 25 km: hard for an enemy in that direction to intercept or DF.`:'The quarter of the area that sees, and is seen from, the least of the ground around it: hard to intercept or DF from any direction, though comms are shorter.'}</p><ul class="res">${R.areas.map((a,i)=>`<li><span><b>${'ABCDE'[i]}</b> · ${esc(gr(a.x,a.y))} · ${ipbKm(a.km2)} km²</span><span>${tN?`horizon ${a.hz>=0?'+':''}${a.hz.toFixed(1)}°`:`sees ${Math.round(100*a.v)}%`} <button class="btn" data-ipbp="hq" data-i="${i}">Place HQ</button></span></li>`).join('')||`<li><span class="note">None larger than 0.5 km².</span></li>`}</ul>
${!ipbLC()?`<h3>Built-up areas</h3><p class="note">${+set.clut>=0?'Clutter is set to a fixed type in Settings, so the planner has no land cover to find towns in. Set “Clutter at each end” back to the ESA WorldCover map.':lcState==='loading'?'Land cover is still loading; built-up areas will appear when it has.':'Land cover did not load for this area, so towns cannot be found. The Area section says why; tap Reload terrain there to try again.'}</p>`:`<h3>Built-up areas (busy EM environment)</h3><p class="note">Towns are full of civilian signals and man-made noise (at VHF, town noise is about 15 dB above quiet countryside), with buildings causing reflections. Your emissions are harder to pick out and DF among it, so they're a place to hide an HQ, but your own nets lose range there, and civilian masts and power lines bring interference. ${ipbKm(R.km.u)} km² in all.</p><ul class="res">${R.towns.map((t,i)=>`<li><span><b>${esc(townName(t,i))}</b> · ${esc(gr(t.x,t.y))} · ${ipbKm(t.km2)} km²</span><span><button class="btn" data-ipbp="hq" data-k="towns" data-i="${i}">Place HQ</button></span></li>`).join('')||'<li><span class="note">No built-up areas larger than 1 km².</span></li>'}</ul>`}
${ipbOsmHtml(R)}<p>Radio shadow (sees under 8% of the ground around it): ${ipbKm(R.km.d)} km² of ${ipbKm(R.km.all)} km². Comms will struggle there whoever is transmitting.</p>
<p class="note">Line of sight from a ${ipb.mast} m mast to a ${+set.rxh||2} m receiver in ${IPB_RAYS} directions (out to 40 km for commanding ground, 25 km for the rest; "sees" is the share of that circle), with a small allowance for the Fresnel zone at ${BANDS[ipb.band].n}, over the earth's curve. ${ipbClutTxt()}. It doesn't replace a coverage check once stations are placed.</p>`}
function ipbChanged(){ipbPanel();draw()}
// Setting up an analysis puts it on show, so Plan only can hide it completely.
function ipbOn(){if(ipb.show==='plan')ipb.show='both'}
// Clear: back to a whole-area analysis with no threat and no results; band, mast and clutter choice are kept.
function ipbClear(){if(ipbTool)ipbStop('');ipbBusy=0;ipb={...IPB0(),band:ipb.band,mast:ipb.mast,clut:ipb.clut};ipbRes=null;ipbImg=null;ipbTried=null;save();ipbChanged();showStatus('EM IPB cleared.')}
$('ipbshape').addEventListener('change',e=>{const v=e.target.value;if(!v){ipb.shape=null;save();ipbStop(ipbTool?'':'Analysis area: whole area.');return}ipbStart(v);ipbPanel()});
$('ipbthr').addEventListener('change',e=>{const v=e.target.value;if(v==='map'){ipbStart('thr');return}ipb.thr=v;ipb.fromMap=false;ipb.thrB=null;if(v!=='none')ipbOn();save();ipbChanged()});
$('ipbband').addEventListener('change',e=>{ipb.band=e.target.value;save();ipbChanged()});
$('ipbmast').addEventListener('change',e=>{ipb.mast=Math.min(30,Math.max(1,Math.round(+e.target.value)||10));save();ipbChanged()});
$('ipbclut').addEventListener('change',e=>{ipb.clut=e.target.checked;save();ipbChanged()});
$('ipbclear').addEventListener('click',ipbClear);
$('ipbosm').addEventListener('change',e=>{ipb.osm=e.target.checked;save();if(ipb.osm&&ipbRes)ipbOsmLoad(ipbRes);ipbChanged()});
$('ipbrun').addEventListener('click',async()=>{if(ipb.show==='plan'){ipb.show='both';save()}ipbPanel();await ipbRun()});
for(const r of document.querySelectorAll('[name=ipbshow]'))r.addEventListener('change',()=>{ipb.show=r.value;save();if(ipb.show!=='plan'&&!ipbLive()&&ipb.ran)ipbRun();ipbChanged()});
$('ipbout').addEventListener('click',e=>{if(e.target.id==='ipbosmre'&&ipbRes){ipbOsmLoad(ipbRes);return}const b=e.target.closest('[data-ipbp]');if(!b||!ipbRes)return;const role=b.dataset.ipbp,x=(b.dataset.k==='towns'?ipbRes.towns:role==='hq'?ipbRes.areas:ipbRes.sites)[+b.dataset.i];if(!x)return;
const n=st.filter(s=>s.role===role).length+1,s=newSite(role,`${ROLES[role].n} ${n}`,x.x,x.y);if(ipb.show==='ipb')ipb.show='both';save();renderList();analyse();ipbPanel();showStatus(`${s.name} placed at ${gr(x.x,x.y)}. Edit it in the Stations tab.`)});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)setTimeout(()=>{ipbPanel();draw()})});
// A saved plan showing EM IPB: work it out again once the terrain is in.
setInterval(()=>{if(terrainReady&&ipb.ran&&ipb.show!=='plan'&&!ipbBusy&&!ipbTool&&!ipbLive()&&ipbTried!==ipbSig()){ipbTried=ipbSig();ipbRun()}},1500);

// KMZ: the analysis area and the numbered sites, when EM IPB has been run for this plan.
function ipbKml(){const R=ipbLive();if(!R)return'';const pt=(x,y,n,d)=>{const[la,lo]=xy2ll(x,y);return `<Placemark><name>${kx(n)}</name><description>${kx(d)}</description><Point><coordinates>${lo.toFixed(6)},${la.toFixed(6)},0</coordinates></Point></Placemark>`},s=ipbShape(),tN=R.tb!==null;
const poly=s?`<Placemark><name>EM IPB analysis area</name><Style><LineStyle><color>ff1b2016</color><width>2</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>${[...s.pts,s.pts[0]].map(p=>{const[la,lo]=xy2ll(p[0],p[1]);return lo.toFixed(6)+','+la.toFixed(6)+',0'}).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`:'';
return `<Folder><name>EM IPB</name><description>${kx(`${shapeText()}, ${BANDS[ipb.band].n}, ${ipb.mast} m mast, threat ${ipb.thr}. ${ipbClutTxt()}.`)}</description>${poly}${R.sites.map((x,i)=>pt(x.x,x.y,`Commanding ${i+1}`,`${gr(x.x,x.y)}, ${x.z.toFixed(0)} m, sees ${Math.round(100*x.v)}% out to 40 km`)).join('')}${R.areas.map((a,i)=>pt(a.x,a.y,`${tN?'Screened':'Low signature'} ${'ABCDE'[i]}`,`${gr(a.x,a.y)}, ${ipbKm(a.km2)} km²`)).join('')}${(R.towns||[]).map((t,i)=>pt(t.x,t.y,`Built-up: ${townName(t,i)}`,`${gr(t.x,t.y)}, ${ipbKm(t.km2)} km², busy EM environment`)).join('')}${ipb.osm?ipbOsmKml(R,pt):''}</Folder>`}

// How woods and buildings were counted, for notes, the summary and the KMZ.
function ipbClutTxt(){return !ipb.clut?'Terrain only: woods and buildings not counted':(+set.clut<0&&lcState!=='ok')?'Terrain only: land cover was not loaded':(typeof ohH!=='undefined'&&ohH?'Your measured heights of buildings and trees where they cover the area; elsewhere ':'')+'Woods (15 m), built-up areas (12 m) and shrubland (3 m) count as solid obstructions'}

// ---------- civilian infrastructure from OpenStreetMap ----------
// Transmitter masts (phone and other comms), broadcast sites, radar sites, airfields and high-voltage power lines (100 kV and up).
// Fetched once per analysis box through the Overpass API; only the box is sent. OpenStreetMap is incomplete, especially for phone masts.
// Place types used to name built-up areas, largest first: a town beats a village, a village beats a suburb of a town.
const IPB_PLR={city:3,town:3,village:2,suburb:1};
// Names each built-up area after the most important town or village near its middle, from the OpenStreetMap places just loaded.
// Search radius grows with the area's size (about 4.4 km for a 23 km² town), and is at least 2 km.
function ipbPlaceName(t,pc){const r=Math.max(2000,600*Math.sqrt(t.km2)+1500);let b=null;for(const p of pc||[]){const d=Math.hypot(p.x-t.x,p.y-t.y);if(d>r)continue;if(!b||p.r>b.r||p.r===b.r&&d<b.d)b={...p,d}}return b?b.name:''}
function ipbOsmNames(R){const o=R&&R.osm;if(!o||o.st!=='ok'||!o.pc)return;for(const t of R.towns||[]){const n=ipbPlaceName(t,o.pc);if(n){t.name=n;t.nm='osm';ipbNames.set(ipbNk(t),n)}}}
const ipbOsmCache=new Map(),IPB_OSMC={tx:'#534ab7',bc:'#26215c',rd:'#993c1d',af:'#185fa5',pl:'#a32d2d'};
const ipbOsmKey=()=>{const[x0,y0,x1,y1]=ipbBox();return[aoSig(),x0,y0,x1,y1].map(v=>typeof v==='number'?Math.round(v):v).join('|')};
async function ipbOsmLoad(R){if(!ipb.osm||!R||R.osm&&(R.osm.st==='loading'||R.osm.st==='ok'&&!R.osm.err))return;
R.osm={st:'loading'};ipbPanel();const key=ipbOsmKey(),[x0,y0,x1,y1]=ipbBox(),c=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]].map(([x,y])=>xy2ll(x,y)),bb=[Math.min(...c.map(q=>q[0])),Math.min(...c.map(q=>q[1])),Math.max(...c.map(q=>q[0])),Math.max(...c.map(q=>q[1]))].map(v=>v.toFixed(4)).join(',');
// Your own imported layers come first (js/features.js). OpenStreetMap is asked only if you have no layer for something.
const own=await ftOwn(),show=(osm,err)=>{R.osm=ftMerge(own,osm,err);ipbOsmNames(R);if(ipbRes===R){ipbPanel();draw()}};if(MYDATA||!ftNeed(own))return show(null);if(ipbOsmCache.has(key))return show(ipbOsmCache.get(key));
let j,saved=null;const la=c.map(q=>q[0]),lo=c.map(q=>q[1]),box=[Math.min(...la),Math.min(...lo),Math.max(...la),Math.max(...lo)];
// With no connection, or if OpenStreetMap doesn't answer, use a downloaded offline area that covers the analysis box.
const fromArea=async()=>{saved=typeof areaOsmFor==='function'?await areaOsmFor(box):null;return saved?{elements:saved.elements}:null};
try{if(navigator.onLine===false&&(j=await fromArea()))throw 0;const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(ipbOsmQuery(bb)),headers:{'Content-Type':'application/x-www-form-urlencoded'}});if(!r.ok)throw new Error('HTTP '+r.status);j=await r.json()}
catch(e){if(e!==0&&!(j=await fromArea()))return show(null,String(e.message||e))}
const o=ipbOsmParse(j.elements||[]);if(saved)o.from=saved.name;ipbOsmCache.set(key,o);show(o)}
// The Overpass query for masts, radars, airfields, power lines and town and village names in a box ("south,west,north,east").
function ipbOsmQuery(bb){return `[out:json][timeout:60];(nwr["man_made"~"^(mast|tower|communications_tower)$"]["tower:type"~"communication|broadcast|radar"](${bb});node["communication:mobile_phone"="yes"](${bb});nwr["man_made"~"^(radar|radome)$"](${bb});nwr["aeroway"="aerodrome"](${bb});node["place"~"^(city|town|village|suburb)$"]["name"](${bb}););out center tags;way["power"="line"]["voltage"~"^[1-9][0-9]{5}"](${bb});out tags geom;`}
function ipbOsmParse(E){const o={st:'ok',tx:[],bc:[],rd:[],af:[],pl:[],plKm:0,pc:[]},seen=new Set(),[bx0,by0,bx1,by1]=ipbBox(),inA=(x,y)=>x>=bx0&&x<=bx1&&y>=by0&&y<=by1&&ipbIn(x,y);
for(const e of E){const t=e.tags||{},la=e.lat??e.center?.lat,lo=e.lon??e.center?.lon;
if(e.type==='way'&&t.power==='line'&&Array.isArray(e.geometry)){const pts=e.geometry.map(g=>ll2xy(g.lat,g.lon));let km=0;for(let i=1;i<pts.length;i++){const[a,b]=[pts[i-1],pts[i]];if(inA((a[0]+b[0])/2,(a[1]+b[1])/2))km+=Math.hypot(b[0]-a[0],b[1]-a[1])/1000}if(km>0){o.pl.push({pts,kv:Math.round((parseInt(t.voltage)||0)/1000)});o.plKm+=km}continue}
if(!isFinite(la)||!isFinite(lo))continue;const[x,y]=ll2xy(la,lo);if(t.place&&!t.aeroway&&!t.man_made){if(t.name&&IPB_PLR[t.place])o.pc.push({x,y,name:String(t.name).slice(0,40),r:IPB_PLR[t.place]});continue}if(!inA(x,y))continue;const id=e.type+e.id;if(seen.has(id))continue;seen.add(id);const name=String(t.name||t.operator||'').slice(0,50);
if(t.aeroway==='aerodrome'){o.af.push({x,y,name:name||'Airfield',mil:/military/.test(t['aerodrome:type']||'')||t.military==='airfield'||/^(RAF|AAC)\b/.test(t.name||''),icao:t.icao||''});continue}
const ty=t['tower:type']||'';if(/radar/.test(ty)||/^(radar|radome)$/.test(t.man_made)){o.rd.push({x,y,name});continue}
if(/broadcast/.test(ty)||t['communication:television']==='yes'||t['communication:radio']==='yes'){o.bc.push({x,y,name,h:parseFloat(t.height)||0});continue}
o.tx.push({x,y,name})}
o.bc.sort((a,b)=>b.h-a.h);o.af.sort((a,b)=>b.mil-a.mil);return o}
function ipbOsmDraw(R,z){const o=R.osm;if(!o||o.st!=='ok')return;cx.save();const s=ipbShape();if(s){cx.beginPath();s.pts.forEach((p,i)=>i?cx.lineTo(mx(p[0]),my(p[1])):cx.moveTo(mx(p[0]),my(p[1])));cx.closePath();cx.clip()}
cx.strokeStyle=IPB_OSMC.pl;cx.lineWidth=2*z;cx.setLineDash([7*z,3*z]);for(const l of o.pl){cx.beginPath();l.pts.forEach((p,i)=>i?cx.lineTo(mx(p[0]),my(p[1])):cx.moveTo(mx(p[0]),my(p[1])));cx.stroke()}cx.setLineDash([]);
const tri=(x,y,r,c)=>{const X=mx(x),Y=my(y);cx.beginPath();cx.moveTo(X,Y-r*z);cx.lineTo(X+.87*r*z,Y+.5*r*z);cx.lineTo(X-.87*r*z,Y+.5*r*z);cx.closePath();cx.fillStyle=c;cx.fill();cx.lineWidth=1.2*z;cx.strokeStyle='#fff';cx.stroke()};
for(const t of o.tx)tri(t.x,t.y,5,IPB_OSMC.tx);for(const b of o.bc){tri(b.x,b.y,8,IPB_OSMC.bc);cx.beginPath();cx.arc(mx(b.x),my(b.y),12*z,0,7);cx.strokeStyle=IPB_OSMC.bc;cx.lineWidth=1.5*z;cx.stroke()}cx.restore()}
function ipbOsmLabels(R,z){const o=R.osm;if(!o||o.st!=='ok')return;const disc=(x,y,c,t)=>{const X=mx(x),Y=my(y);cx.save();cx.beginPath();cx.arc(X,Y,9*z,0,7);cx.fillStyle=c;cx.fill();cx.lineWidth=1.5*z;cx.strokeStyle='#fff';cx.stroke();cx.fillStyle='#fff';cx.font=`700 ${10*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.fillText(t,X,Y+.5*z);cx.restore()};
for(const r of o.rd)disc(r.x,r.y,IPB_OSMC.rd,'R');for(const a of o.af){disc(a.x,a.y,IPB_OSMC.af,'A');tagBox({x:a.x,y:a.y-16*z/VS,c:IPB_OSMC.af,mid:1,t:[a.name]},z)}
for(const b of o.bc.slice(0,5))if(b.name)tagBox({x:b.x,y:b.y-20*z/VS,c:IPB_OSMC.bc,mid:1,t:[b.name]},z)}
// Where the infrastructure came from, in a sentence.
function ipbSrcTxt(o){const N={tx:'masts',bc:'broadcast sites',rd:'radars',af:'airfields',pl:'power lines',pc:'place names'},K=Object.keys(N),and=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a[a.length-1]:a[0]||'',own=K.filter(k=>Array.isArray(o.src[k])),osm=K.filter(k=>o.src[k]==='osm'),cap=t=>t[0].toUpperCase()+t.slice(1);
return[own.length?`${cap(and(own.map(k=>N[k])))} from your own data (${[...new Set(own.flatMap(k=>o.src[k]))].join(', ')}).`:'',osm.length?`${own.length?cap(and(osm.map(k=>N[k])))+' from':'From'} OpenStreetMap${o.from?`, in the offline area ${o.from} saved on this device`:''}, which is mapped by volunteers, so some sites will be missing, phone masts especially.${o.from?'':' Only the analysis box is sent to it.'}`:''].filter(Boolean).join(' ')}
// Counts for the plan summary, with "no data" for anything not looked up.
function ipbCountTxt(o){const p=[['tx',o.tx.length,'phone and comms masts'],['bc',o.bc.length,'broadcast sites'],['rd',o.rd.length,'radar sites'],['af',o.af.length,'airfields'],['pl',ipbKm(o.plKm)+' km of','power lines']],no=p.filter(q=>!o.src[q[0]]).map(q=>q[2]);
return[p.filter(q=>o.src[q[0]]).map(q=>q[1]+' '+(q[1]===1?q[2].replace(/s$/,''):q[2])).join(', '),no.length?`no data for ${no.join(', ')} (this does not mean there are none)`:''].filter(Boolean).join('; ').replace(/^n/,'N')+'.'}
function ipbOsmHtml(R){if(!ipb.osm)return'';const o=R.osm,h='<h3>Civilian infrastructure</h3>',again=' <button class="btn" id="ipbosmre">Try again</button>';
if(MYDATA&&(!o||o.st!=='ok'||!Object.keys(o.src||{}).length))return h+'<p class="note"><b>No data.</b> "Use only my data" is on, so masts, power lines, airfields, radars and town names were not looked up. This does not mean there are none. You can import them in Data › Your own map data.</p>';
if(!o||o.st==='loading')return h+'<p class="note">Loading…</p>';
if(o.st==='fail')return h+`<p class="note">Couldn't reach OpenStreetMap (${esc(o.err)}).${again}</p>`;
const li=(a,f)=>a.map(f).join(''),row=(k,what,note)=>o.src[k]?`<li><span>${what}</span><span class="note">${note}</span></li>`:`<li><span><b>No data</b> for ${{tx:'phone and comms masts',bc:'broadcast sites',rd:'radar sites',af:'airfields',pl:'power lines'}[k]}</span><span class="note">Not looked up, so this does not mean there are none.</span></li>`;
return h+`<p class="note">${esc(ipbSrcTxt(o))}${o.err?` Couldn't reach OpenStreetMap for the rest (${esc(o.err)}).${again}`:''}</p><ul class="res">
${row('tx',`<b>${o.tx.length}</b> phone and comms mast${o.tx.length===1?'':'s'}`,'Strong local signals: co-site interference and blocking for your radios nearby, and a busy spectrum to hide in. Masts are also sites the enemy may use or target.')}
${row('bc',`<b>${o.bc.length}</b> broadcast site${o.bc.length===1?'':'s'}`,'TV and radio transmitters of high power on tall masts: avoid siting near them (receiver blocking and intermod); they dominate the spectrum for tens of km.')}
${li(o.bc.slice(0,5),b=>`<li><span>${esc(b.name||'Broadcast site')}</span><span>${esc(gr(b.x,b.y))}${b.h?` · ${b.h.toFixed(0)} m`:''}</span></li>`)}
${row('rd',`<b>${o.rd.length}</b> radar site${o.rd.length===1?'':'s'}`,'High-power pulsed emitters: interference at their bands, and sites of military interest.')}
${li(o.rd,r=>`<li><span>${esc(r.name||'Radar')}</span><span>${esc(gr(r.x,r.y))}</span></li>`)}
${row('af',`<b>${o.af.length}</b> airfield${o.af.length===1?'':'s'}`,'Radars, navigation aids and air-ground radio; military airfields are likely enemy targets and ESM interest.')}
${li(o.af.slice(0,8),a=>`<li><span>${esc(a.name)}${a.mil?' (military)':''}${a.icao?` · ${esc(a.icao)}`:''}</span><span>${esc(gr(a.x,a.y))}</span></li>`)}
${row('pl',`<b>${ipbKm(o.plKm)} km</b> of power lines (100 kV and up)`,`Corona and arcing noise, worst at HF and low VHF and in wet weather: keep receivers a few hundred metres clear. Pylons also reflect and scatter signals.${o.low?` ${o.low} line${o.low===1?'':'s'} under 100 kV left out.`:''}${o.noKv?` ${o.noKv} line${o.noKv===1?' has':'s have'} no voltage given and ${o.noKv===1?'is':'are'} included.`:''}`)}</ul>`}
function ipbOsmKml(R,pt){const o=R.osm;if(!o||o.st!=='ok')return'';const ls=o.pl.map(l=>`<Placemark><name>${kx(`Power line${l.kv?' '+l.kv+' kV':''}`)}</name><Style><LineStyle><color>ff2d2da3</color><width>2</width></LineStyle></Style><LineString><coordinates>${l.pts.map(p=>{const[la,lo]=xy2ll(p[0],p[1]);return lo.toFixed(6)+','+la.toFixed(6)+',0'}).join(' ')}</coordinates></LineString></Placemark>`).join('');
const f=(n,a,lab)=>a.length?`<Folder><name>${kx(n)}</name>${a.map(s=>pt(s.x,s.y,s.name||lab,`${gr(s.x,s.y)}, ${lab}`)).join('')}</Folder>`:'';
return `<Folder><name>Civilian infrastructure</name><description>${kx(ipbSrcTxt(o))}</description>${f('Phone and comms masts',o.tx,'Comms mast')}${f('Broadcast sites',o.bc,'Broadcast site')}${f('Radar sites',o.rd,'Radar')}${f('Airfields',o.af,'Airfield')}${ls?`<Folder><name>Power lines</name>${ls}</Folder>`:''}</Folder>`}
