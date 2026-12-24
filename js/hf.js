/* RF coverage planner: HF (below 30 MHz). Ground-wave paths use lfmf.js (ITU-R P.368) over the ground under the path, with
   land and water sections combined by Millington's method. HF radios get an antenna type, whose gain along the ground is
   estimated from its size and the frequency, or entered. No equipment figures are built in: efficiencies are physics estimates. */

// Ground constants (relative permittivity, conductivity S/m), as used for the curves in ITU-R P.368.
const HF_LAND=[['Wet ground',30,0.01],['Land (average)',22,0.003],['Medium dry ground',15,0.001],['Very dry ground',3,0.0001]],
HF_WATER=[['Sea',70,5],['Fresh water',80,0.003]];
// Ground-wave loss curve (dB against distance) for one frequency, ground, pair of heights and polarisation, cached.
const GW_D=(()=>{const a=[];for(let i=0;i<=72;i++)a.push(0.01*Math.pow(10,i/12));return a})(),GW_CACHE=new Map();
function gwCurve(f,eps,sig,h1,h2,pol){const k=[f.toFixed(4),eps,sig,h1.toFixed(1),h2.toFixed(1),pol].join('|');let c=GW_CACHE.get(k);if(c)return c;
c=new Float64Array(GW_D.length);let last=NaN;for(let i=0;i<GW_D.length;i++){const v=lfmf(h1,h2,f,GW_D[i],eps,sig,pol,315);c[i]=v==null||!isFinite(v)?(isFinite(last)?last+60:400):v;last=c[i]}
if(GW_CACHE.size>200)GW_CACHE.clear();GW_CACHE.set(k,c);return c}
function gwAt(c,d){if(d<=GW_D[0])return c[0];const x=Math.log10(d/GW_D[0])*12;if(x>=GW_D.length-1)return c[GW_D.length-1];const i=Math.floor(x),t=x-i;return c[i]+(c[i+1]-c[i])*t}
// Ground-wave loss (dB) over sections [{d km, w true for water}], by Millington's method: the mean of the forward and reverse sums.
function gwMill(sec,f,h1,h2,pol,O){const g=w=>w?O.gwW:O.gwL,cur=w=>{const q=g(w);return gwCurve(f,q[0],q[1],h1,h2,pol)};
if(sec.length===1)return gwAt(cur(sec[0].w),sec[0].d);
const run=s=>{let L=0,D=0;s.forEach((p,i)=>{const c=cur(p.w);if(i)L-=gwAt(c,D);D+=p.d;L+=gwAt(c,D)});return L};
return(run(sec)+run(sec.slice().reverse()))/2}
// Ground-wave loss between two points: land and water along the path from the land cover, at the antennas' heights (0–50 m).
function gwLoss(ax,ay,ah,bx,by,bh,f,n,D,out){const O=ITMO||{},sec=[];let land=0,wat=0;
for(let i=0;i<n;i++){const t=(i+.5)/n,w=ct(ax+(bx-ax)*t,ay+(by-ay)*t)===3,d=D/n/1000;if(w)wat+=d;else land+=d;const l=sec[sec.length-1];if(l&&l.w===w)l.d+=d;else sec.push({w,d})}
const h1=Math.min(50,Math.max(0,ah)),h2=Math.min(50,Math.max(0,bh)),pol=O.hp===0?0:1,Lg=gwMill(sec,f,h1,h2,pol,O.gwL?O:{gwL:[22,0.003],gwW:[70,5]});
if(out)out.gw={land,wat,pol,sec:sec.length,L:Lg};
// skywave (NVIS and beyond): VOACAP's loss between isotropic antennas, corrected for each antenna's gain at the take-off angle
const S=O.sky||(O.skyOn&&typeof nvSkyFor==='function'?nvSkyFor(null,f):null);if(!S||!S.d||!S.d.length)return Lg;
const dk=Math.max(S.d[0],D/1000),n2=S.d.length;let i=0;while(i<n2-2&&S.d[i+1]<dk)i++;const t=n2<2||dk>=S.d[n2-1]?(n2<2?0:1):Math.log(dk/S.d[i])/Math.log(S.d[i+1]/S.d[i]),
iv=v=>n2<2?v[0]:v[i]+(v[i+1]-v[i])*Math.min(1,Math.max(0,t)),Li=iv(S.L),ang=iv(S.a),sg=iv(S.sg);
const tx=typeof hfAntAt==='function'?hfAntAt(ax,ay,f):O.at||null,rx=typeof hfAntAt==='function'?hfAntAt(bx,by,f):null,dG=x=>x?hfElevG(x,ang,f)-(isFinite(x.g)?+x.g:0):0;
const Ls=Li-dG(tx)-dG(rx),L=-10*Math.log10(Math.pow(10,-Lg/10)+Math.pow(10,-Ls/10));if(Ls<Lg-3)PSG=sg;
if(out)out.sky={Li,L:Ls,ang,sg,mday:iv(S.mday),muf:iv(S.muf)};return L}
// Source for the propagation workers: everything ground wave needs.
function GW_SRC(){const v=n=>`const ${n}=${JSON.stringify(globalThis[n]??eval(n))};`;
return ['LF_NQTT','LF_ASV','LF_AV','LF_APV','LF_AKP','LF_AK'].map(v).join('\n')+`\nconst LF_PI=${LF_PI},LF_EPS0=${LF_EPS0},LF_A0=${LF_A0},LF_C=${LF_C},LF_ETA=${LF_ETA};\n`+
['cx_','cA','cS','cM','cK','cD','cAbs','cArg','cExp','cSqrt','cPowN','cPowR','lfEq'].map(n=>`const ${n}=${eval(n).toString()};`).join('\n')+'\n'+(typeof hfElevG==='function'?`const HF_SKY_ANT=${JSON.stringify(HF_SKY_ANT)};\n${hfElevG.toString()}\nconst HF_ANT=${JSON.stringify(HF_ANT)},HF_NEC=${JSON.stringify(HF_NEC)};\n${[hfGi,hfIx,hfTab,hfNecKey,hfNecEta].map(f=>f.toString()).join('\n')}\n`:'')+
`const GW_D=${JSON.stringify(GW_D)},GW_CACHE=new Map();\n`+[lfWofz,lfAiry,lfRoot,lfFlat,lfResidue,lfmf,gwCurve,gwAt,gwMill,gwLoss].map(f=>f.toString()).join('\n')+'\n'}

/* antennas for HF radios. L: length (m); rl: assumed loss resistance (Ω) of the tuner, coil and ground; pol 1 vertical, 0 horizontal */
const HF_ANT={
w2:{n:'2 m vehicle whip',pol:1,tie:1,nec:'w2'},
w4:{n:'4 m vehicle whip',pol:1,tie:1,nec:'w4'},
w37:{n:'12 m cosite (vertical, with radials)',pol:1,nec:'w37'},
ef:{n:'¾-wave end-fed (vertical and horizontal)',pol:1,h:6,nec:'ef'},
sl:{n:'Sloping wire (points at the most distant station on its net)',pol:1,h:8,nec:'sl'},
dip:{n:'½-wave horizontal dipole',pol:0,g:2.15,h:6,eff:.9,nec:'dip'},
droop:{n:'Droopy dipole (inverted V)',pol:0,g:1.15,h:8,eff:.9,nec:'droop'},
bb:{n:'Broadband dipole (terminated)',pol:0,g:2.15,h:8,nec:'bb'},
nvis:{n:'NVIS antenna (enter its figures)',pol:0,cust:1},
cust:{n:'Custom (enter its figures)',cust:1}};
// Estimated efficiency (0–1) of a whip of length L m at f MHz: radiation resistance against an assumed loss resistance.
/* Antenna gains from NEC-2 (js/hfant.js, built by tools/hfant/build.py). The table for a ground is chosen from the land
   constants in use (ITMO.gwL: relative permittivity and conductivity). Frequencies are interpolated in log f, heights and angles linearly. */
function hfGi(G){const er=G&&isFinite(G[0])?+G[0]:22;return er>=26?'wet':er>=18?'avg':er>=9?'med':'dry'}
function hfIx(xs,x,lg){const v=lg?Math.log(x):x,q=lg?xs.map(Math.log):xs;if(v<=q[0])return[0,0,0];const n=q.length-1;if(v>=q[n])return[n,n,0];let i=0;while(q[i+1]<v)i++;return[i,i+1,(v-q[i])/(q[i+1]-q[i])]}
// table t: by frequency (then by height, when H is given): a number or an array (by angle); returns the value at f, h (and angle index pair)
function hfTab(t,H,f,h){const[a,b,u]=hfIx(HF_NEC.F,f,1),row=i=>{if(!H)return t[i];const[c,d,w]=hfIx(H,h,0),A=t[i][c],B=t[i][d];return Array.isArray(A)?A.map((x,k)=>x+(B[k]-x)*w):A+(B-A)*w};
const A=row(a),B=row(b);return Array.isArray(A)?A.map((x,k)=>x+(B[k]-x)*u):A+(B-A)*u}
function hfNecKey(x){const a=HF_ANT[x.ha];if(!a||!a.nec)return null;return a.tie&&x.ht?a.nec+'t':a.nec}
// The efficiency NEC found (radiated over input power, matching loss included) for antennas that need matching; for dipoles 1, and
// for the broadband dipole its gain against a plain dipole at the same height (the power its terminating resistor takes).
function hfNecEta(x,gi){const k=hfNecKey(x),T=HF_NEC.ant[k],a=HF_ANT[x.ha];if(!T)return 1;const h=x.hh>0?+x.hh:a.h;
if(T.eta)return Math.min(1,Math.max(1e-5,hfTab(T.eta[gi],T.H,x.f,h)));
if(k==='bb'){const D=HF_NEC.ant.dip,s=hfTab(T.sky[gi],T.H,x.f,h),d=hfTab(D.sky[gi],D.H,x.f,h);return Math.min(1,Math.pow(10,(s[s.length-1]-d[d.length-1])/10))}
return a.eff||1}
// The antenna's efficiency and gain along the ground (dBi), and whether either is estimated.
function hfAnt(r){const a=HF_ANT[r.ha];if(!a)return null;const own=r.he>0&&r.he<=100;
if(a.cust)return{a,pol:r.hp===1?1:0,g:isFinite(r.hg)?+r.hg:0,eff:own?r.he/100:null,est:false};
const L=HF_LAND[+set.hfLand]||HF_LAND[1],gi=hfGi([L[1],L[2]]),k=hfNecKey(r),T=HF_NEC.ant[k],h=r.hh>0?+r.hh:a.h,tie=a.tie&&r.ht?1:0;
const e0=hfNecEta(r,gi),eff=own?r.he/100:e0;let g;
if(T&&T.gw){g=hfTab(T.gw[gi],T.H,r.f,h)+(own?10*Math.log10(eff/e0):0);if(T.fb&&T.fb[gi])g+=hfTab(T.fb[gi],T.H,r.f,h)/2}
else g=a.g+10*Math.log10(Math.max(1e-4,eff));
return{a,pol:a.pol,g,eff,est:!own,tie}}
// Keep each HF radio's gain in step with its antenna and frequency.
// A sloping wire points its low end at the most distant station with a radio on the same net.
function hfSlope(s,r){let best=null,bd=-1;for(const q of st){if(q===s||q.off||!q.radios.some(x=>x.net===r.net&&x.f<30))continue;const d=Math.hypot(q.x-s.x,q.y-s.y);if(d>bd){bd=d;best=q}}
if(best){r.aim=best.id;r.az=Math.round(trueBrg(s.x,s.y,best.x,best.y)*10)/10;r.bw=180;const T=HF_NEC.ant.sl,gi=hfGi(ITMO&&ITMO.gwL);r.fb=Math.max(1,Math.round(hfTab(T.fb[gi],T.H,r.f,r.hh>0?+r.hh:8)*10)/10)}else{r.aim=0;r.bw=360}}
function hfSync(){for(const s of st)for(const r of s.radios){if(r.f<30&&r.ha==='sl')hfSlope(s,r);if(!(r.f<30)||!r.ha)continue;const h=hfAnt(r);if(h&&!HF_ANT[r.ha].cust)r.g=Math.round(h.g*10)/10;else if(h&&isFinite(r.hg))r.g=+r.hg}}
// Polarisation of a link's ground wave: horizontal only when both antennas are horizontal.
function hfPolOf(x){const r=x&&(x.radio||x);const h=r&&r.ha&&hfAnt(r);return h?h.pol:1}
// Ground constants and polarisation for the engine and workers, carried on ITMO.
function hfOpts(){const L=HF_LAND[+set.hfLand]||HF_LAND[1],W=HF_WATER[+set.hfWater]||HF_WATER[0];ITMO.gwL=[L[1],L[2]];ITMO.gwW=[W[1],W[2]];if(ITMO.hp===undefined)ITMO.hp=1}
{const s0=itmSync;itmSync=function(){const r=s0.apply(this,arguments);hfOpts();return r}}
{const l0=linkM;linkM=function(A,B){const sv=ITMO.hp;ITMO.hp=hfPolOf(A)===0&&hfPolOf(B)===0?0:1;try{return l0(A,B)}finally{ITMO.hp=sv}}}
{const a0=analyse;analyse=async function(){hfSync();return a0.apply(this,arguments)}}

/* radio editor: the antenna for HF radios */
function hfRadioHtml(r){if(!(r.f<30))return '';const h=hfAnt(r),a=h&&h.a;
const opts=['',...Object.keys(HF_ANT)].map(k=>`<option value="${k}"${(r.ha||'')===k?' selected':''}>${k?HF_ANT[k].n:'Not set (use the gain above)'}</option>`).join('');
let more='';if(a){if(a.cust)more=`<label>Gain along the ground (dBi)<input type="number" step="0.5" data-hf="hg" data-rid="${r.id}" value="${isFinite(r.hg)?r.hg:''}"></label><label>Gain at high angles, for skywave (dBi)<input type="number" step="0.5" data-hf="hs" data-rid="${r.id}" value="${isFinite(r.hs)?r.hs:''}" placeholder="Same as along the ground"></label><label>Polarisation<select data-hf="hp" data-rid="${r.id}"><option value="1"${r.hp===1?' selected':''}>Vertical</option><option value="0"${r.hp!==1?' selected':''}>Horizontal</option></select></label>`;
if(['dip','droop','bb','ef','sl'].includes(r.ha))more+=`<label>${r.ha==='ef'?'Height of the vertical section (m)':r.ha==='sl'?'Height of the top of the wire (m)':'Height above ground (m)'}<input type="number" min="0.5" max="50" step="0.5" data-hf="hh" data-rid="${r.id}" value="${r.hh>0?r.hh:''}" placeholder="${HF_ANT[r.ha].h||(r.ha==='dip'?6:8)}"></label>`;
if(a.tie)more+=`<label class="chk"><input type="checkbox" data-hf="ht" data-rid="${r.id}"${r.ht?' checked':''}> Tied back</label>`;
more+=`<label>Efficiency (%)<input type="number" min="0.1" max="100" step="0.1" data-hf="he" data-rid="${r.id}" value="${r.he>0?r.he:''}" placeholder="${h.eff!=null&&!a.cust?(h.eff*100).toFixed(h.eff<.1?1:0)+' (estimate)':'Enter yours'}"></label>`}
const up=a&&typeof hfElevG==='function'?hfElevG(r,80,r.f):NaN,upT=isFinite(up)?` At 80° elevation (NVIS): ${up.toFixed(1)} dBi.`:'';
const sl=r.ha==='sl'?(()=>{const t=r.aim&&byId(r.aim);return t?` Low end pointed at ${esc(t.name)} (${r.az}°), the most distant station on ${esc(r.net)}.`:` No other station on ${esc(r.net)} to point at.`})():'';
const note=a?(a.cust?`Gain ${r.g} dBi along the ground, as entered.${upT}`:`Gain along the ground ${h.g.toFixed(1)} dBi at ${r.f} MHz, efficiency ${(h.eff*100).toFixed(h.eff<.1?1:0)}%${h.est?' (from NEC-2 models of a generic antenna of this type; enter your own figure if you have one)':''}${h.tie?'; tied back: less ground wave, and only a little skywave':''}.${upT}`):'Choose the antenna so the gain follows the frequency.';const note2=note+sl;
return `<div class="hfant"><label>HF antenna<select data-hf="ha" data-rid="${r.id}">${opts}</select></label>${more}<p class="note">${note2}</p></div>`}
{const e0=renderEdit;renderEdit=function(){const r=e0.apply(this,arguments);try{const s=stView==='edit'&&byId(editId),box=$('edit');if(!s||!box)return r;
for(const d of box.querySelectorAll('details.radio[data-rd]')){const rr=s.radios.find(x=>x.id==d.dataset.rd),g=d.querySelector('.grid2');if(rr&&g&&rr.f<30)g.insertAdjacentHTML('beforeend',hfRadioHtml(rr))}}catch(e){console.warn(e)}return r}}
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.dataset||!t.dataset.hf)return;const s=byId(editId),r=s&&s.radios.find(x=>x.id==t.dataset.rid);if(!r)return;const k=t.dataset.hf;
if(k==='ha'){if(r.ha==='sl'&&t.value!=='sl'){r.aim=0;r.bw=360}if(t.value)r.ha=t.value;else{delete r.ha;delete r.ht;delete r.he}}else if(k==='ht'){if(t.checked)r.ht=1;else delete r.ht}else if(k==='he'){const v=+t.value;if(t.value===''||!(v>0))delete r.he;else r.he=Math.min(100,v)}
else if(k==='hg'||k==='hs'){const v=+t.value;if(t.value===''||!isFinite(v))delete r[k];else r[k]=v}else if(k==='hh'){const v=+t.value;if(t.value===''||!(v>0))delete r.hh;else r.hh=Math.min(50,v)}else if(k==='hp')r.hp=+t.value?1:0;
hfSync();save();renderEdit();analyse()});

/* keep the antenna fields when a plan is loaded */
{const a0=apply;apply=function(o){const res=a0.apply(this,arguments);try{for(const q of Array.isArray(o&&o.st)?o.st:[]){const s=st.find(x=>x.id===(q.id|0));if(!s)continue;
for(const qr of Array.isArray(q.radios)?q.radios:[]){const r=s.radios.find(x=>x.id===(qr.id|0));if(!r||!HF_ANT[qr.ha])continue;r.ha=qr.ha;if(qr.ht)r.ht=1;
if(qr.he>0&&qr.he<=100)r.he=+qr.he;if(isFinite(qr.hg)&&qr.hg!==null)r.hg=+qr.hg;if(isFinite(qr.hs)&&qr.hs!==null)r.hs=+qr.hs;if(qr.hh>0&&qr.hh<=50)r.hh=+qr.hh;if(qr.hp===1||qr.hp===0)r.hp=qr.hp}}}catch(e){console.warn('HF antennas not loaded',e)}return res}}
