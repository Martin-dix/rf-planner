/* RF coverage planner: HF skywave, including NVIS (near-vertical incidence skywave). Predictions come from VOACAP, the
   NTIA/ITS HF prediction program, compiled to WebAssembly (vendor/voacap/voacap.wasm, built by tools/voacap/build.sh) and
   run in this browser with the CCIR monthly ionospheric maps. VOACAP gives the median loss between isotropic antennas, the
   take-off angle, the chance the frequency is below the day's MUF, the signal's spread and the radio noise. The planner then
   applies each antenna's gain at that take-off angle, and adds the skywave to the ground wave (hf.js).
   VOACAP notice: developed by an agency of the U.S. Government; NTIA/ITS has no objection to its use for any purpose, since it
   is not subject to copyright protection in the U.S. No warranty is made by NTIA/ITS or the U.S. Government. Modifications by
   J. A. Watson (voacapl) are under CC0. Translated to C with f2c and compiled to WebAssembly, 24 December 2026; see tools/voacap. */
const NV={mod:null,files:null,loading:null,err:'',curves:new Map(),days:new Map(),runs:0};
const NV_MON=['01','02','03','04','05','06','07','08','09','10','11','12'];
// Load the program and its data (about 1.3 MB, kept by the offline cache). Resolves true when ready.
function nvLoad(){if(NV.mod)return Promise.resolve(true);if(NV.loading)return NV.loading;
NV.loading=(async()=>{try{const g=async p=>{const r=await fetch(p);if(!r.ok)throw new Error(p+' '+r.status);return new Uint8Array(await r.arrayBuffer())};
const files=new Map();await Promise.all([...NV_MON.map(m=>g(`vendor/voacap/coeff${m}w.bin`).then(b=>files.set(`/v/coeffs/coeff${m}w.bin`,b))),
g('vendor/voacap/fof2CCIR.daw').then(b=>files.set('/v/coeffs/fof2CCIR.daw',b)),g('vendor/voacap/isotrope').then(b=>files.set('/v/antennas/default/isotrope',b))]);
const w=await g('vendor/voacap/voacap.wasm');NV.mod=await WebAssembly.compile(w);NV.files=files;NV.err='';return true}catch(e){NV.err=String(e&&e.message||e);NV.loading=null;return false}})();return NV.loading}

/* when: the month, UT hour and sunspot number in use */
function nvWhen(){let t=Date.now(),from='this device\'s clock';
if(typeof PB!=='undefined'&&PB.on){t=PB.t;from='the playback time'}else if(typeof phT==='function'){const i=Math.max(0,phases.findIndex(p=>p.id===ph));t=phT(i);from='the phase start time'}
const dt=new Date(t),datedPlan=typeof pbDateSet==='function'&&pbDateSet();
let mon=+set.hfMon>=1&&+set.hfMon<=12?+set.hfMon:(datedPlan||from==='this device\'s clock'?dt.getUTCMonth()+1:new Date().getUTCMonth()+1),
hour=+set.hfHour>=0&&+set.hfHour<=23?+set.hfHour:dt.getUTCHours(),ssn=Math.max(0,Math.min(250,isFinite(+set.hfSSN)?+set.hfSSN:100));
return{mon,hour,ssn,monFrom:+set.hfMon>=1?'Settings':datedPlan?'the plan date':'this month',hourFrom:+set.hfHour>=0?'Settings':from}}
const NV_MONN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const nvWhenTxt=w=>`${NV_MONN[w.mon-1]}, ${String(w.hour).padStart(2,'0')}00Z, sunspot number ${w.ssn}`;
// VOACAP's man-made noise at 3 MHz (−dBW in 1 Hz) for the app's noise environment.
const nvNoise=()=>[164,164,150,145,140][+set.noise|0]||150;

/* the deck: one circuit per receiver, east of the transmitter */
const NV_D=[1,3,6,10,16,25,40,60,90,130,180,250,350,500,700];
function nvCard(lat,lon,w,c){const a=Math.abs(lat).toFixed(2),o=Math.abs(lon).toFixed(2);return(w===5?a.padStart(5):a.padStart(9))+(lat>=0?'N':'S')+o.padStart(9)+(lon>=0?'E':'W')}
function nvDest(lat,lon,dkm){const R=6371,la=lat*Math.PI/180,lo=lon*Math.PI/180,d=dkm/R,b=Math.PI/2;const la2=Math.asin(Math.sin(la)*Math.cos(d)+Math.cos(la)*Math.sin(d)*Math.cos(b));
return[la2*180/Math.PI,((lo+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(la),Math.cos(d)-Math.sin(la)*Math.sin(la2)))*180/Math.PI+540)%360-180]}
function nvDeck(lat,lon,dists,freqs,w,h0,h1){const H=h=>(h===0?24:h);const fr=freqs.slice(0,11).map(f=>Math.min(30,Math.max(1.5,f)).toFixed(2).padStart(5)).join('')+' 0.00'.repeat(Math.max(0,11-freqs.length));
let s=`LINEMAX      55       number of lines-per-page\nCOEFFS    CCIR\nTIME       ${String(H(h0)).padStart(4)} ${String(H(h1)).padStart(4)}    1    1\nMONTH      2026${w.mon.toFixed(2).padStart(5)}\nSUNSPOT    ${String(Math.round(w.ssn)).padStart(4)}.\nLABEL     A                    B\n`+
`SYSTEM       1. ${String(nvNoise()).padStart(3)}. 0.10  90. 73.0 3.00 0.10\nFPROB      1.00 1.00 1.00 0.00\nANTENNA       1    1    2   30     0.000[default/isotrope     ]  0.0    0.1000\nANTENNA       2    2    2   30     0.000[default/isotrope     ]  0.0    0.0000\nFREQUENCY  ${fr}\nMETHOD       30    0\n`;
for(const d of dists){const[l2,o2]=nvDest(lat,lon,d);s+=`CIRCUIT   ${nvCard(lat,lon,5)}${nvCard(l2,o2,9)}  S     0\nEXECUTE\n`}return s+'QUIT\n'}
// Read VOACAP's output: one block per circuit and hour, each with the MUF and, per frequency, mode, angle, loss and so on.
function nvParse(txt){const out=[];let cur=null;const rows=new Set(['MODE','TANGLE','MUFday','LOSS','N DBW','SIG LW','SIG UP','SNR']);
for(const raw of txt.split('\n')){const l=raw.replace(/\s+$/,'');if(/ FREQ$/.test(l)){const v=l.slice(0,-4).trim().split(/\s+/).map(Number);cur={hour:v[0]%24,muf:v[1],f:v.slice(2),r:{}};out.push(cur);continue}
if(!cur)continue;const m=l.match(/^(.*?)\s+([A-Z][A-Za-z ]{1,7}?)\s*$/);
if(m&&rows.has(m[2].trim()))cur.r[m[2].trim()]=m[1].trim().split(/\s+/)}return out}
function nvRun(deck){if(!NV.mod)return null;const files=new Map(NV.files);files.set('/v/run/in.dat',new TextEncoder().encode(deck));NV.runs++;
const r=wasiRun(NV.mod,files,['voa']),o=r.out.get('/v/run/out.txt');return o?new TextDecoder().decode(o):null}
const nvNum=x=>x==null||x==='-'?NaN:+x;

/* the skywave against distance for one frequency, between isotropic antennas, from the middle of the area */
function nvCurve(f){if(!NV.mod||!(f<30))return null;const w=nvWhen(),[lat,lon]=xy2ll(AREA/2,AREA/2),k=[f.toFixed(3),w.mon,w.hour,w.ssn,nvNoise(),lat.toFixed(1),lon.toFixed(1)].join('|');
let c=NV.curves.get(k);if(c)return c;const txt=nvRun(nvDeck(lat,lon,NV_D,[f],w,w.hour,w.hour));if(!txt)return null;const b=nvParse(txt);
c={k,d:[],L:[],a:[],sg:[],mday:[],muf:[],nd:[],when:w};
b.forEach((x,i)=>{const L=nvNum(x.r.LOSS&&x.r.LOSS[1]),a=nvNum(x.r.TANGLE&&x.r.TANGLE[1]);if(!isFinite(L)||!isFinite(a))return;
c.d.push(NV_D[i]);c.L.push(L);c.a.push(a);c.sg.push(Math.max(2,nvNum(x.r['SIG LW']&&x.r['SIG LW'][1])/1.2816||8));c.mday.push(nvNum(x.r.MUFday&&x.r.MUFday[1]));c.muf.push(x.muf);c.nd.push(nvNum(x.r['N DBW']&&x.r['N DBW'][1]))});
if(!c.d.length)c=null;if(NV.curves.size>60)NV.curves.clear();NV.curves.set(k,c);return c}
// The same curve for 24 hours and a sweep of frequencies at one distance, for the usable-frequency chart.
function nvDay(f,dkm){if(!NV.mod)return null;const w=nvWhen(),[lat,lon]=xy2ll(AREA/2,AREA/2),fs=[...new Set([2,3,4,5,6,7,8,10,12,15,+f.toFixed(2)])].sort((a,b)=>a-b).slice(0,11),
k=[fs.join(','),dkm,w.mon,w.ssn,nvNoise(),lat.toFixed(1),lon.toFixed(1)].join('|');let c=NV.days.get(k);if(c)return c;
const txt=nvRun(nvDeck(lat,lon,[dkm],fs,w,1,24));if(!txt)return null;const b=nvParse(txt);
c={fs,when:w,dkm,h:b.map(x=>({hour:x.hour,muf:x.muf,L:fs.map((_,j)=>nvNum(x.r.LOSS&&x.r.LOSS[j+1])),a:fs.map((_,j)=>nvNum(x.r.TANGLE&&x.r.TANGLE[j+1])),
mday:fs.map((_,j)=>nvNum(x.r.MUFday&&x.r.MUFday[j+1])),nd:fs.map((_,j)=>nvNum(x.r['N DBW']&&x.r['N DBW'][j+1])),sg:fs.map((_,j)=>Math.max(2,nvNum(x.r['SIG LW']&&x.r['SIG LW'][j+1])/1.2816||8))}))};
if(NV.days.size>20)NV.days.clear();NV.days.set(k,c);return c}

/* antennas: gain (dBi) at an elevation angle, from the NEC-2 tables (js/hfant.js), for the ground in use. Upright whips and the cosite
   are ground-wave antennas and aren't used for skywave; a tied-back whip is. Custom antennas use the figures entered. */
function hfElevG(x,ang,f){if(!x||!x.ha)return x&&isFinite(x.g)?+x.g:0;const S=HF_SKY_ANT[x.ha];if(!S)return isFinite(x.g)?+x.g:0;
if(S.cust){const lo=isFinite(x.hg)?+x.hg:0,hi=isFinite(x.hs)?+x.hs:lo;return ang>=45?hi:lo+(hi-lo)*ang/45}
if(S.gwOnly&&!(S.tie&&x.ht))return -99;
const G=(typeof ITMO!=='undefined'&&ITMO&&ITMO.gwL)||[22,.003],gi=hfGi(G),k=hfNecKey(x),T=HF_NEC.ant[k];if(!T)return isFinite(x.g)?+x.g:0;
const F=f||x.f,y={...x,f:F},h=x.hh>0?+x.hh:S.h,row=hfTab(T.sky[gi],T.H,F,h),[i,j,u]=hfIx(HF_NEC.EL,Math.max(5,Math.min(90,ang)),0),v=row[i]+(row[j]-row[i])*u;
const e0=hfNecEta(y,gi),A=HF_ANT[x.ha],own=x.he>0&&x.he<=100;
// NEC dipoles are lossless: take off the dipole's own efficiency (balun and wire), or the one entered
const adj=own?10*Math.log10((x.he/100)/(T.eta?e0:k==='bb'?e0:1)):(!T.eta&&k!=='bb'&&A.eff?10*Math.log10(A.eff):0);return Math.max(-99,v+adj)}
// Antenna data for skywave: heights (m) and which antennas are ground-wave only.
const HF_SKY_ANT={w2:{tie:1,gwOnly:1},w4:{tie:1,gwOnly:1},w37:{gwOnly:1},ef:{h:6},sl:{h:8},dip:{h:6},droop:{h:8},bb:{h:8},nvis:{cust:1},cust:{cust:1}};

/* links: find the radio at a point, so ploss can apply both antennas' patterns */
let NV_AT=null;
function hfAntAt(x,y,f){if(!NV_AT){NV_AT=new Map();for(const e of ents())NV_AT.set(Math.round(e.x)+','+Math.round(e.y)+','+(+e.f).toFixed(4),e)}return NV_AT.get(Math.round(x)+','+Math.round(y)+','+(+f).toFixed(4))||null}
// Skywave data for the engine: the curve and the transmitter's antenna (for coverage maps).
function nvSkyFor(s,f){const c=nvCurve(f);if(!c)return null;return{d:c.d,L:c.L,a:c.a,sg:c.sg,mday:c.mday,muf:c.muf,k:c.k}}
const nvAntOf=e=>e&&e.ha?{ha:e.ha,f:e.f,he:e.he,ht:e.ht,hg:e.hg,hs:e.hs,hp:e.hp,hh:e.hh,g:e.g}:null;
// Before each analysis: load VOACAP if any HF radio is in the plan, and give the engine the curves.
function nvSync(){NV_AT=null;const on=+set.hfSky!==0&&st.some(s=>!s.off&&s.radios.some(r=>r.f<30));NV.on=on;ITMO.sky=null;ITMO.skyOn=on&&!!NV.mod;return on}
// itmSync rebuilds ITMO, so put the skywave switch back on it each time.
{const s0=itmSync;itmSync=function(){const r=s0.apply(this,arguments);ITMO.sky=null;ITMO.skyOn=!!NV.on&&!!NV.mod;return r}}
{const a0=analyse;analyse=async function(){const on=nvSync();if(on&&!NV.mod){showStatus('Loading the HF skywave model…');const ok=await nvLoad();ITMO.skyOn=ok&&NV.on;if(!ok)showStatus('HF skywave not available: '+NV.err)}return a0.apply(this,arguments)}}
// The noise VOACAP finds at the receiver (atmospheric, man-made and galactic) replaces the simpler estimate at HF.
// At HF the outside noise is far above any receiver's own, so HF receivers are taken to have a 15 dB noise figure (VHF and up
// keep 6 dB): a 0.5 µV (−113 dBm) receiver in 3 kHz then needs about 10 dB signal-to-noise, as HF voice does.
const NV_FR=Math.pow(10,1.5),nvDeg=fa=>Math.max(0,10*Math.log10((fa-1+NV_FR)/NV_FR));
{const n0=noiseD;noiseD=function(f){if(!(f<30)||!(set.noise|0))return n0.apply(this,arguments);
if(ITMO.skyOn){const c=nvCurve(f),N=c&&c.nd.find(isFinite);if(isFinite(N))return nvDeg(Math.pow(10,(N+204)/10))}
const m=NOISE[set.noise|0],lf=Math.log10(f);return nvDeg(10**((m[0]-m[1]*lf)/10)+10**((52-23*lf)/10))}}

/* the usable-frequency chart for an HF radio: by hour, the band between the lowest frequency that gives a link at the distance
   and the MUF, with the radio's own frequency marked where it fails */
function nvChart(e,dkm){const D=nvDay(e.f,dkm);if(!D)return '';const fs=D.fs,i0=fs.indexOf(+e.f.toFixed(2)),need=needP(e.f,0);
const marg=(h,j)=>{const L=h.L[j],a=h.a[j];if(!isFinite(L)||!isFinite(a))return -99;const g=hfElevG(e,a,fs[j])*2,N=h.nd[j],nz=(set.noise|0)?nvDeg(Math.pow(10,((isFinite(N)?N:-170)+204)/10)):0;
return dBm(e.p)+g-set.sys-L-e.s-nz-(zq(Math.min(.99,Math.max(.01,set.pMin/100)))*h.sg[j]-need)};
const H=D.h.slice().sort((a,b)=>a.hour-b.hour),luf=H.map(h=>{for(let j=0;j<fs.length;j++)if(marg(h,j)>=need&&h.mday[j]>=.5)return fs[j];return NaN}),muf=H.map(h=>h.muf),
ok=H.map(h=>i0>=0&&marg(h,i0)>=need&&h.mday[i0]>=.5);
const W=640,Ht=200,x=h=>50+h/24*560,top=Math.max(8,Math.ceil(Math.max(...muf.filter(isFinite),e.f)+1)),y=v=>170-Math.min(top,v)/top*150;
let band='';H.forEach((h,i)=>{if(isFinite(luf[i])&&luf[i]<=muf[i])band+=`<rect x="${x(h.hour).toFixed(1)}" y="${y(muf[i]).toFixed(1)}" width="${(560/24).toFixed(1)}" height="${(y(luf[i])-y(muf[i])).toFixed(1)}" fill="#1D9E75" fill-opacity=".35"/>`});
const mline=H.map((h,i)=>`${i?'L':'M'}${(x(h.hour)+560/48).toFixed(1)} ${y(muf[i]).toFixed(1)}`).join(' ');
let bad='';H.forEach((h,i)=>{if(!ok[i])bad+=`<rect x="${x(h.hour).toFixed(1)}" y="${(y(e.f)-3).toFixed(1)}" width="${(560/24).toFixed(1)}" height="6" fill="#E24B4A"/>`});
const ticks=[0,6,12,18,24].map(t=>`<text x="${x(t)}" y="188" font-size="11" text-anchor="middle" fill="currentColor">${String(t%24).padStart(2,'0')}00Z</text>`).join('')+
[0,Math.round(top/2),top].map(v=>`<text x="44" y="${y(v)+4}" font-size="11" text-anchor="end" fill="currentColor">${v}</text>`).join('');
const fail=H.filter((h,i)=>!ok[i]).map(h=>h.hour),alt={};H.forEach((h,i)=>{if(!ok[i]&&isFinite(luf[i]))alt[luf[i]]=(alt[luf[i]]||0)+1});const best=Object.keys(alt).sort((a,b)=>alt[b]-alt[a])[0];
const span=hs=>{if(!hs.length)return '';const r=[];let a=hs[0],p=hs[0];for(const h of hs.slice(1)){if(h===p+1){p=h;continue}r.push([a,p]);a=p=h}r.push([a,p]);return r.map(([a,b])=>`${String(a).padStart(2,'0')}00–${String((b+1)%24).padStart(2,'0')}00Z`).join(', ')};
const msg=i0<0?'':fail.length===24?`${e.f} MHz does not reach ${dkm} km by skywave at any hour.`:fail.length?`${e.f} MHz fails by skywave at ${dkm} km ${span(fail)}.${best?` ${best} MHz works for most of those hours.`:''}`:`${e.f} MHz works by skywave at ${dkm} km at every hour.`;
return `<h3>HF usable frequencies by hour (${dkm} km)</h3><svg viewBox="0 0 ${W} ${Ht}" width="100%" role="img" aria-label="Usable skywave frequencies by hour at ${dkm} km. ${esc(msg)}"><rect x="50" y="20" width="560" height="150" fill="none" stroke="currentColor" stroke-opacity=".25"/>${band}<path d="${mline}" fill="none" stroke="#0F6E56" stroke-width="2"/><line x1="50" x2="610" y1="${y(e.f)}" y2="${y(e.f)}" stroke="#185FA5" stroke-width="2"/>${bad}${ticks}<text x="14" y="100" font-size="11" fill="currentColor" transform="rotate(-90 14 100)" text-anchor="middle">MHz</text></svg>
<p class="note">${esc(msg)} Green: frequencies that give a link at ${dkm} km between the same antennas; the line is the MUF. Blue: ${e.f} MHz, red where it fails. ${esc(nvWhenTxt(D.when))}. Monthly median from VOACAP: on a given day the ionosphere can differ a lot.</p>`}
{const a0=analyse;analyse=async function(){const r=await a0.apply(this,arguments);try{if(mode==='cov'&&ITMO.skyOn){const e=byR(pick.r),o=$('out');if(e&&e.f<30&&o&&!o.querySelector('.nvchart')){const h=nvChart(e,Math.min(150,Math.max(30,AREA/1000/2)));if(h)o.insertAdjacentHTML('beforeend',`<div class="nvchart">${h}</div>`)}}}catch(err){console.warn(err)}return r}}
