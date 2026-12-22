/* RF coverage planner: Map drawing: base layers, overlays, symbols, labels, grid and map furniture. */
/* ---------- drawing ---------- */
let cx=$('map').getContext('2d'),H=0,VX=0,VY=0,VS=1,ZO=0,ZF=1;const cv=$('map'),base=document.createElement('canvas'),ov=document.createElement('canvas');
base.width=base.height=T;ov.width=ov.height=R;
let ovIdx=null,ovNames=null,W=0,ovOn=false,lines=[],picks=[],tags=[],rings=[],ells=[],halos=[],probe=null,ovVal=null,ovUnit='';
// PRINTING: drawing a print page (no on-screen furniture); pmNoLab: leave station names off.
let PRINTING=false,pmNoLab=false,PM_STEP=0;
const lcC=document.createElement('canvas');lcC.width=lcC.height=T;
function renderLC(){const g=lcC.getContext('2d'),im=g.createImageData(T,T),d=im.data,C=[[236,232,206],[46,125,50],[200,60,60],[70,140,210],[214,170,60]];for(let i=0;i<T*T;i++){const c=C[clut[i]]||C[0];d[i*4]=c[0];d[i*4+1]=c[1];d[i*4+2]=c[2];d[i*4+3]=clut[i]?200:120}g.putImageData(im,0,0)}
function renderBase(){renderLC();
const ctx=base.getContext('2d'),im=ctx.createImageData(T,T),d=im.data,rg=emax-emin||1;
const HS=[[0,[196,214,176]],[.45,[228,222,190]],[.8,[214,192,160]],[1,[196,182,170]]];
const L=[-.55,-.55,.63];
for(let y=0;y<T;y++)for(let x=0;x<T;x++){const i=y*T+x;
const dzx=(elev[y*T+Math.min(T-1,x+1)]-elev[y*T+Math.max(0,x-1)])/(2*CS)*3,dzy=(elev[Math.min(T-1,y+1)*T+x]-elev[Math.max(0,y-1)*T+x])/(2*CS)*3;
const nl=Math.hypot(dzx,dzy,1),sh=Math.max(0,(-dzx*L[0]-dzy*L[1]+L[2])/nl),fct=.5+.62*sh;
let c=ramp(HS,(elev[i]-emin)/rg);const t=clut[i];
if(t===1)c=mix(c,[112,156,98],.6);else if(t===2)c=mix(c,[168,160,156],.75);else if(t===3)c=[110,165,210];
const ff=t===3?1:fct;d[i*4]=c[0]*ff;d[i*4+1]=c[1]*ff;d[i*4+2]=c[2]*ff;d[i*4+3]=255}
ctx.putImageData(im,0,0);draw()}
function mix(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function ramp(S,t){t=Math.max(0,Math.min(1,t));for(let i=1;i<S.length;i++)if(t<=S[i][0]){const a=S[i-1],b=S[i];return mix(a[1],b[1],(t-a[0])/(b[0]-a[0]))}return S[S.length-1][1]}
const MR=[[0,[240,170,40]],[.35,[60,165,75]],[1,[20,95,190]]];
const mcol=m=>m<0||isNaN(m)?null:[...ramp(MR,m/30),170];
function paint(fn){const ctx=ov.getContext('2d'),im=ctx.createImageData(R,R),d=im.data;for(let i=0;i<R*R;i++){const c=missCell(i)?null:fn(i);if(c){d[i*4]=c[0];d[i*4+1]=c[1];d[i*4+2]=c[2];d[i*4+3]=c[3]}}ctx.putImageData(im,0,0);ovOn=true}
// Base scale fills the longer side of the map (on a square desktop map that is simply the width); zmin() lets you zoom out to see the whole area on a tall phone map.
const vb=()=>Math.max(W,H)/AREA,zmin=()=>W&&H?Math.min(W,H)/Math.max(W,H):1;
// Starting view: the whole area on a computer; filled to the screen edges on a phone.
function home(){ZF=document.body.classList.contains('mob')?1:zmin();VS=vb()*ZF;VX=VY=0;clampView()}
function size(){const w=cv.clientWidth,h=cv.clientHeight||w;if(!w)return;const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);W=cv.width;H=cv.height;ZF=Math.max(zmin(),ZF);VS=vb()*ZF;clampView();draw()}
const mx=m=>(m-VX)*VS,my=m=>(m-VY)*VS;
// The data credits shown along the bottom of the map (and on printed maps).
function attText(){return[layerOk(set.layer)?LAYERS[set.layer].att:'',(typeof impElevNote==='function'&&impElevNote())||'Elevation: AWS Terrain Tiles',lcState==='ok'?(lcSrc.startsWith('your data')?'Land cover: your data':lcSrc==='OpenStreetMap'?'Land cover © OpenStreetMap contributors':'Land cover © ESA WorldCover (2021)'):''].filter(Boolean).join(' · ')}
function draw(){if(!W)return;const z=ZO||W/cv.clientWidth,vw=W/VS,vh=H/VS;
cx.imageSmoothingEnabled=true;cx.drawImage(base,VX/CS,VY/CS,vw/CS,vh/CS,0,0,W,H);drawTiles();if(set.layer==='lc')cx.drawImage(lcC,VX/CS,VY/CS,vw/CS,vh/CS,0,0,W,H);if(ovOn&&ipb.show!=='ipb'){cx.save();cx.globalAlpha=set.layer==='shade'?1:set.layer==='lc'?.65:.8;cx.drawImage(ov,VX/RCS,VY/RCS,vw/RCS,vh/RCS,0,0,W,H);cx.restore()}
missDraw();drawGrid(z);if(typeof olDraw==='function')olDraw(z);if(typeof ipbDraw==='function')ipbDraw(z);const PL=ipb.show!=='ipb';
if(PL)for(const l of lines){cx.save();cx.strokeStyle=l.c;cx.lineWidth=(l.w||2.5)*z;if(l.dash)cx.setLineDash([7*z,5*z]);cx.beginPath();cx.moveTo(mx(l.a[0]),my(l.a[1]));cx.lineTo(mx(l.b[0]),my(l.b[1]));cx.stroke();cx.restore()}
if(PL)for(const r of rings){cx.save();cx.beginPath();cx.arc(mx(r.x),my(r.y),r.r*VS,0,7);if(r.search){cx.lineWidth=3*z;cx.strokeStyle='#16201b';cx.setLineDash([10*z,6*z]);cx.stroke()}else{cx.fillStyle='rgba(31,95,191,.08)';cx.fill();cx.setLineDash([6*z,5*z]);cx.strokeStyle='#1f5fbf';cx.lineWidth=2*z;cx.stroke()}cx.restore()}
if(PL)for(const s of st)if(!s.off)for(const r of s.radios)if(r.bw<360){const R0=r.bw<=60?6000:4000,a0=(r.az-r.bw/2-90)*Math.PI/180,a1=(r.az+r.bw/2-90)*Math.PI/180;cx.save();cx.beginPath();cx.moveTo(mx(s.x),my(s.y));cx.arc(mx(s.x),my(s.y),R0*VS,a0,a1);cx.closePath();const en=ROLES[s.role].e;cx.fillStyle=en?'rgba(200,16,46,.22)':'rgba(31,95,191,.25)';cx.fill();cx.strokeStyle=en?'#c8102e':'#1f5fbf';cx.lineWidth=1.8*z;cx.stroke();cx.restore()}
if(PL)for(const q of ells){cx.save();cx.beginPath();cx.ellipse(mx(q.x),my(q.y),Math.max(3*z,q.A*VS),Math.max(3*z,q.B*VS),q.ang,0,7);cx.fillStyle='rgba(255,255,255,.35)';cx.fill();cx.strokeStyle='#fff';cx.lineWidth=5*z;cx.stroke();cx.strokeStyle='#000';cx.lineWidth=2.5*z;cx.setLineDash([6*z,4*z]);cx.stroke();cx.restore();tagBox({x:q.x,y:q.y-q.A*Math.abs(Math.cos(q.ang))-q.B*Math.abs(Math.sin(q.ang)),c:'#000',mid:1,t:['DF fix 95%: '+km(q.A)+' × '+km(q.B)]},z)}
if(PL)for(const p of picks){const x=mx(p.x),y=my(p.y);cx.beginPath();cx.arc(x,y,(p.r||11)*z,0,7);cx.fillStyle=p.fill||'#16201b';cx.fill();cx.lineWidth=2*z;cx.strokeStyle=p.fill?'#000':'#fff';cx.stroke();cx.fillStyle=p.ink||'#fff';cx.font=`700 ${12*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.fillText(p.label,x,y+.5*z);cx.textAlign='left';cx.textBaseline='alphabetic'}
if(PL)for(const h of halos){cx.save();cx.beginPath();cx.arc(mx(h.x),my(h.y),24*z,0,7);cx.lineWidth=4*z;cx.strokeStyle=h.c;if(h.dash)cx.setLineDash([5*z,4*z]);cx.stroke();cx.restore()}
if(PL){stationRings(z);for(const s of st)if(!s.off)sym(s,z)}if(!PRINTING)mtDraw(z);
if(PL)for(const t of tags)tagBox(t,z);if(typeof ipbLabels==='function')ipbLabels(z);if(PRINTING)return;furniture(z);const at=attText();cx.save();cx.font=`500 ${9*z}px Barlow,sans-serif`;const aw=cx.measureText(at).width;cx.fillStyle='rgba(255,255,255,.8)';cx.fillRect(0,H-13*z,Math.min(W,aw+8*z),13*z);cx.fillStyle='#222';cx.textBaseline='bottom';cx.fillText(at,4*z,H-2*z,W-8*z);cx.restore();
if(probe){const x=mx(probe[0]),y=my(probe[1]);cx.strokeStyle='#000';cx.lineWidth=2*z;cx.beginPath();cx.moveTo(x-8*z,y);cx.lineTo(x+8*z,y);cx.moveTo(x,y-8*z);cx.lineTo(x,y+8*z);cx.stroke()}if(typeof pmDraw==='function')pmDraw(z)}
function tagBox(t,z){cx.save();const fs=[12*z,10.5*z];cx.font=`700 ${fs[0]}px Barlow,sans-serif`;let w=0;t.t.forEach((s,i)=>{cx.font=`${i?500:700} ${fs[i?1:0]}px Barlow,sans-serif`;w=Math.max(w,cx.measureText(s).width)});w+=14*z;const h=(t.t.length>1?34:20)*z;let x=mx(t.x)-w/2,y=t.mid?my(t.y)-h-8*z:my(t.y)-h-24*z;if(y<4*z)y=my(t.y)+24*z;x=Math.max(4*z,Math.min(W-w-4*z,x));
cx.fillStyle='rgba(255,255,255,.94)';cx.strokeStyle=t.c;cx.lineWidth=2*z;cx.beginPath();if(cx.roundRect)cx.roundRect(x,y,w,h,5*z);else cx.rect(x,y,w,h);cx.fill();cx.stroke();cx.fillStyle='#111';cx.textAlign='center';cx.textBaseline='top';t.t.forEach((s,i)=>{cx.font=`${i?500:700} ${fs[i?1:0]}px Barlow,sans-serif`;cx.fillStyle=i?'#444':'#111';cx.fillText(s,x+w/2,y+(i?19:4)*z)});cx.restore()}
function furniture(z){cx.save();const r=15*z,x=W-r-8*z,y=r+18*z;cx.beginPath();cx.arc(x,y,r,0,7);cx.fillStyle='rgba(255,255,255,.92)';cx.fill();cx.strokeStyle='#16201b';cx.lineWidth=1.5*z;cx.stroke();cx.beginPath();cx.moveTo(x,y-r*.75);cx.lineTo(x+r*.42,y+r*.55);cx.lineTo(x,y+r*.25);cx.lineTo(x-r*.42,y+r*.55);cx.closePath();cx.fillStyle='#16201b';cx.fill();cx.font=`700 ${10*z}px Barlow,sans-serif`;cx.textAlign='center';cx.fillText('N',x,y-r-3*z);
const sm=[100,200,500,1000,2000,5000,10000,20000,50000,100000].find(v=>v*VS>W/7)||100000,L=sm*VS,bx=W-L-32*z,by=H-22*z;cx.fillStyle='rgba(255,255,255,.88)';cx.fillRect(bx-4*z,by-20*z,L+40*z,26*z);cx.fillStyle='#16201b';cx.fillRect(bx,by-6*z,L,5*z);cx.textAlign='left';cx.font=`600 ${10.5*z}px Barlow,sans-serif`;cx.fillText('0',bx,by-9*z);cx.fillText(sm>=1000?sm/1000+' km':sm+' m',bx+L-6*z,by-9*z);cx.restore()}
function code(s){const b=s.radios&&s.radios[0]?s.radios[0].band:'vhf';return s.role==='hq'?'HQ':s.role==='trunk'?'TN':s.role==='rebro'?'RB':s.role==='df'?'DF':s.role==='jam'?'J':isTr(b)?'TN':b==='hcdr'?'H':'U'}
function sym(s,z){const x=mx(s.x),y=my(s.y),en=ROLES[s.role].e;cx.save();if(typeof milOn==='function'&&milOn()&&milDraw(s,z,x,y)){cx.restore();return}cx.lineWidth=1.6*z;cx.strokeStyle='#000';
if(en){const r=12*z;cx.beginPath();cx.moveTo(x,y-r);cx.lineTo(x+r,y);cx.lineTo(x,y+r);cx.lineTo(x-r,y);cx.closePath();cx.fillStyle='#ff8080';cx.fill();cx.stroke()}
else if(s.role==='trunk'){cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+17*z,y-28*z);cx.lineTo(x-17*z,y-28*z);cx.closePath();cx.fillStyle='#80e0ff';cx.fill();cx.lineJoin='round';cx.stroke();cx.beginPath();cx.arc(x,y,2.2*z,0,7);cx.fillStyle='#000';cx.fill()}
else{cx.fillStyle='#80e0ff';cx.fillRect(x-14*z,y-9.5*z,28*z,19*z);cx.strokeRect(x-14*z,y-9.5*z,28*z,19*z)}
const tr=s.role==='trunk',cy=tr?y-17*z:y;
if(s.id===sel){cx.strokeStyle='#1f5fbf';cx.lineWidth=3*z;cx.beginPath();cx.arc(x,tr?y-14*z:y,tr?24*z:20*z,0,7);cx.stroke()}
cx.fillStyle='#000';cx.textAlign='center';cx.textBaseline='middle';cx.font=`700 ${10.5*z}px Barlow,sans-serif`;cx.fillText(code(s),x,cy+.5*z);if(s.radios.length>1){cx.font=`700 ${9.5*z}px Barlow,sans-serif`;cx.textAlign='left';cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.9)';cx.strokeText('×'+s.radios.length,x+(tr?18:16)*z,cy-6*z);cx.fillText('×'+s.radios.length,x+(tr?18:16)*z,cy-6*z);cx.textAlign='center'}
if(!pmNoLab){cx.font=`600 ${11.5*z}px Barlow,sans-serif`;cx.textBaseline='top';cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.9)';cx.strokeText(s.name,x,y+(en?14:tr?5:12)*z);cx.fillText(s.name,x,y+(en?14:tr?5:12)*z)}cx.restore()}
