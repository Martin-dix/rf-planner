/* RF coverage planner: Trunk links: checks every trunk link and finds the lowest masts (up to the trunk mast limit) that make it work. */
/* ---------- trunk links ---------- */
// Smallest first-Fresnel-zone clearance along the path, as a fraction of the zone radius (0.6 = the usual 60% rule).
function fresMin(A,B,hA,hB){const dx=B.x-A.x,dy=B.y-A.y,D=Math.max(30,Math.hypot(dx,dy)),Dk=D/1000,ae=6371*set.k,lam=299.792458/A.f,n=Math.max(20,Math.ceil(D/STEP)),ha=el(A.x,A.y)+hA,hb=el(B.x,B.y)+hB;let r=Infinity,at=0;
for(let i=1;i<n;i++){const t=i/n,d=t*Dk,gc=el(A.x+dx*t,A.y+dy*t)+500*d*(Dk-d)/ae,los=ha+(hb-ha)*t,d1=t*D,F=Math.sqrt(lam*d1*(D-d1)/D),q=(los-gc)/F;if(q<r){r=q;at=t}}return{r,at,D}}
// How a link performs with masts hA and hB.
function tlinkEval(A,B,hA,hB){const m=linkM({...A,h:hA},{...B,h:hB}),p=prob(m,A.f),fz=fresMin(A,B,hA,hB);return{hA,hB,m,p,fz:fz.r,at:fz.at,good:p*100>=set.pGood,clear:fz.r>=.6}}
// Every linked pair of trunk radios between friendly stations, the end where the link was made first.
function trunkLinks(){const E=ents(e=>isTr(e.band)&&fr(e.site)),L=[];for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const A=E[i],B=E[j];if(A.site===B.site||!lnk(A,B))continue;L.push(B.lo&&!A.lo?{A:B,B:A}:{A,B})}return L}
const tlId=l=>`${l.A.site.name}-${l.B.site.name}`;
const MAST_MIN=2,MAST_STEP=.5;
// Lowest masts (smallest taller mast first, then smallest total) that make the link good with 60% Fresnel clearance;
// failing that, good only. Returns null if nothing up to max works.
function mastFind(A,B,max){const hs=[];for(let h=MAST_MIN;h<=max+1e-9;h+=MAST_STEP)hs.push(+h.toFixed(1));if(!hs.length)return null;
const search=need=>{for(const top of hs){const c=[];for(const h of hs){if(h>top)break;c.push([top,h]);if(h!==top)c.push([h,top])}c.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1]));for(const[hA,hB]of c){const ev=tlinkEval(A,B,hA,hB);if(need(ev))return ev}}return null};
const top=tlinkEval(A,B,hs[hs.length-1],hs[hs.length-1]);if(!top.good)return null; // higher masts only help, so if the tallest pair fails, nothing works
const full=top.clear?search(ev=>ev.good&&ev.clear):null;if(full)return{...full,crit:'full'};const g=search(ev=>ev.good);return g?{...g,crit:'good'}:null}
const fzTxt=r=>r<0?'terrain blocks the line of sight':`${Math.round(100*r)}% of Fresnel zone clear`;
// Angle between where a radio points and where it should point, in degrees (0–180).
const offAz=(az,b)=>Math.abs(((az-b)%360+540)%360-180);
/* relay finder: where to put a relay node so that both legs of a failed trunk link work within the mast limit */
// Candidate ground: cells inside an ellipse around the link (detour up to 60%), at least 1 km from either end, not water.
function relayCands(A,B){const D=Math.hypot(B.x-A.x,B.y-A.y),lim=1.6*D,step=Math.max(RCS,D/70),C=[];
for(let y=step/2;y<AREA;y+=step)for(let x=step/2;x<AREA;x+=step){const da=Math.hypot(x-A.x,y-A.y),db=Math.hypot(x-B.x,y-B.y);if(da+db>lim||da<1000||db<1000||ct(x,y)===3)continue;C.push([x,y])}return{C,step}}
// Both legs at the tallest masts allowed, with the dishes on boresight (bw 360 = no pattern loss).
function relayEval(A,B,x,y,max){const e1=tlinkEval({...A,bw:360},{...A,x,y,bw:360},max,max);if(!e1.good)return{x,y,e1,e2:null,ok:false,full:false,score:e1.m}; // leg 1 fails: skip leg 2
const e2=tlinkEval({...B,x,y,bw:360},{...B,bw:360},max,max),ok=e2.good,full=ok&&e1.clear&&e2.clear;return{x,y,e1,e2,ok,full,score:(full?1000:ok?500:0)+Math.min(e1.m,e2.m)}}
// Best few sites, spaced apart; then the lowest masts on each leg.
async function relayFind(A,B,max,tick){const{C,step}=relayCands(A,B),R=[];for(let i=0;i<C.length;i++){R.push(relayEval(A,B,C[i][0],C[i][1],max));if(tick&&i%400===399&&await tick(i+1,C.length))return null}
R.sort((p,q)=>q.score-p.score);
// Refine: look around the best working spots on a finer grid, so a site is not off the top of a hill by half a grid step.
const fine=[];for(const r of R.slice(0,12)){if(!r.ok)break;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){if(!i&&!j)continue;const x=r.x+i*step/3,y=r.y+j*step/3;if(x<0||y<0||x>AREA||y>AREA||ct(x,y)===3||Math.hypot(x-A.x,y-A.y)<1000||Math.hypot(x-B.x,y-B.y)<1000)continue;fine.push(relayEval(A,B,x,y,max))}}
if(fine.length){R.push(...fine);R.sort((p,q)=>q.score-p.score)}const D=Math.hypot(B.x-A.x,B.y-A.y),sep=Math.max(2000,D/10),top=[];
for(const r of R){if(!r.ok)break;if(top.some(t=>Math.hypot(t.x-r.x,t.y-r.y)<sep))continue;top.push(r);if(top.length>=5)break}
for(const t of top){t.f1=mastFind({...A,bw:360},{...A,x:t.x,y:t.y,bw:360},max);t.f2=mastFind({...B,x:t.x,y:t.y,bw:360},{...B,bw:360},max)}
return{top,best:R[0],n:C.length+fine.length}}
// Frequency for the new second leg: 100 MHz away from the first, inside the trunk band.
const relayF2=(f,band)=>{const b=BANDS[band]||BANDS.tb4,d=Math.min(100,(b.hi-b.lo)/4);return f+d<=b.hi?f+d:f-d};

// The Trunk links tool's view while it searches for a relay for one link.
async function relayView(g,l,i,max){const{A,B}=l,sn=e=>esc(e.site.name),D=Math.hypot(B.x-A.x,B.y-A.y);
lines.push({a:[A.x,A.y],b:[B.x,B.y],c:CC[0],dash:true,w:2});
const res=await relayFind(A,B,max,async(k,n)=>{out(`<p class="lead">Searching for relay sites for ${sn(A)} ↔ ${sn(B)}… ${Math.round(100*k/n)}%</p>`);await new Promise(r=>setTimeout(r,0));return g!==gen});
if(!res||g!==gen)return;
const back='<div class="row"><button class="btn" id="tlback">Back to all trunk links</button></div>',deg=v=>v.toFixed(1).padStart(5,'0')+'°';
if(!res.top.length){const b=res.best;out(`<p class="lead">No relay site found for link ${i+1}: ${sn(A)} ↔ ${sn(B)}</p><p>None of the ${res.n} places searched (up to ${(0.3*D/1000).toFixed(0)} km off the direct line) gives two good legs with masts up to ${max} m.${b?` The best spot reaches ${(100*b.e1.p).toFixed(0)}%${b.e2?` and ${(100*b.e2.p).toFixed(0)}%`:''} on its ${b.e2?'two legs':'first leg'}.`:''}</p><p>Try two relays (place one by hand, then search again for each half), a higher mast limit, or moving one end.</p>${back}`);$('tlback').onclick=()=>{pick.tlr=null;save();analyse()};return}
const t0=res.top[0];lines.push({a:[A.x,A.y],b:[t0.x,t0.y],c:CC[2],w:3},{a:[t0.x,t0.y],b:[B.x,B.y],c:CC[2],w:3});
picks=res.top.map((t,k)=>({x:t.x,y:t.y,label:'R'+(k+1),r:10,fill:k?'#fff':'#1d8a43',ink:k?'#000':'#fff'}));
const leg=(f,nx,ny,dk)=>f?`${nx} ${f.hA} m, ${ny} ${f.hB} m · ${(100*f.p).toFixed(0)}% (${f1(f.m)} dB) · ${fzTxt(f.fz)}${f.crit==='good'?' (under 60%)':''} · ${dk.toFixed(1)} km`:'—';
out(`<p class="lead">Relay sites for link ${i+1}: ${sn(A)} ↔ ${sn(B)}</p><p>${res.top.length} site${res.top.length>1?'s':''} where both legs work with masts up to ${max} m, best first (R1 is drawn on the map). Searched ${res.n} places up to ${(0.3*D/1000).toFixed(0)} km off the direct line.</p>
<ul class="res tlist">${res.top.map((t,k)=>{const d1=Math.hypot(t.x-A.x,t.y-A.y)/1000,d2=Math.hypot(t.x-B.x,t.y-B.y)/1000;return `<li class="tl"><div><b>R${k+1}</b> · ${gr(t.x,t.y)} · ground ${el(t.x,t.y).toFixed(0)} m, ${CLN[ct(t.x,t.y)]}${t.full?'':' · <span class="warn">good, but under 60% Fresnel clearance</span>'}</div>
<div>Leg 1, ${sn(A)} → relay: ${leg(t.f1,sn(A),'relay',d1)}</div><div>Leg 2, relay → ${sn(B)}: ${leg(t.f2,'relay',sn(B),d2)}</div>
<div>From the relay: ${sn(A)} ${deg(trueBrg(t.x,t.y,A.x,A.y))} true, ${sn(B)} ${deg(trueBrg(t.x,t.y,B.x,B.y))} true</div>
<div class="row"><button class="btn" data-rladd="${k}">Add relay node here</button></div></li>`}).join('')}</ul>
<p class="note">Adding a relay puts a trunk node here with two trunk radios at the masts shown, keeps leg 1 on ${esc(A.net)} (${A.f} MHz), moves leg 2 to a new net on ${relayF2(A.f,A.band)} MHz (change it to your allocated frequency), points all four dishes, and sets the masts at both ends.</p>${back}`);
$('tlback').onclick=()=>{pick.tlr=null;save();analyse()};
for(const b of $('out').querySelectorAll('[data-rladd]'))b.onclick=()=>{const t=res.top[+b.dataset.rladd];addRelay(A,B,t)}}
function addRelay(A,B,t){const sa=byId(A.site.id),sb=byId(B.site.id),ra=sa&&sa.radios.find(x=>x.id===A.rid),rb=sb&&sb.radios.find(x=>x.id===B.rid);if(!ra||!rb||!t.f1||!t.f2)return;
const n=st.filter(s=>s.role==='trunk'&&/^TN Relay/.test(s.name)).length+1,net2=(ra.net+' (2)').slice(0,30),f2=relayF2(ra.f,ra.band),bw=r=>r.bw<360?r.bw:20;
const r1=RB(ra.band,{net:ra.net,f:rb.f,p:ra.p,g:ra.g,s:ra.s,h:t.f1.hB,bw:bw(ra),fb:ra.fb}),r2=RB(rb.band,{net:net2,f:f2,p:rb.p,g:rb.g,s:rb.s,h:t.f2.hA,bw:bw(rb),fb:rb.fb});
const s=newSite('trunk','TN Relay '+n,t.x,t.y,[r1,r2]);
s.up=sa.up||sb.up||0;ra.h=t.f1.hA;rb.h=t.f2.hB;rb.net=net2;rb.f=relayF2(f2,rb.band);unlinkR(ra);linkR(sa,ra,r1.id);linkR(s,r2,rb.id);pick.tlr=null;sel=s.id;aimAll();save();renderList();analyse()}
