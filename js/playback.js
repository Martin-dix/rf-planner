/* RF coverage planner: Playback of station moves between phases. Each phase has a start time, and each station's move into a
   phase has a depart time, an arrive time or a speed, and halts at its route's waypoints. Times are kept in UTC and shown as
   date-time groups (DTG) in the time zone chosen in Settings. Radios can have a different antenna on the move. */
const PB={on:false,t:0,play:false,x:60,raf:0,last:0,err:'',xs:0};
/* All stored times are offsets (ms) from 0000Z on D-day. Without a D-day date they are shown as D-4, D+1 and so on; with one,
   as DTGs, or still relative if Settings says so. Setting or changing the date moves everything with it. */
const PB_ANCHOR=Date.UTC(2000,0,1),PB_DAY=86400e3;
const pbDateSet=()=>/^\d{4}-\d{2}-\d{2}$/.test(set.pbDday||'');
function pbD(){if(!pbDateSet())return PB_ANCHOR;const[y,m,d]=set.pbDday.split('-').map(Number);return Date.UTC(y,m-1,d)}
const pbRelOn=()=>!pbDateSet()||+set.pbRel!==0;
const PB_MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],PB_DEF_GAP=3600e3;

/* time zones: military letters. Z = UTC, A–I = +1 to +9, K–M = +10 to +12, N–Y = −1 to −12, J = this device's local time */
function pbLetter(o){if(o!==(o|0))return '';if(o===0)return 'Z';if(o>=1&&o<=9)return 'ABCDEFGHI'[o-1];if(o>=10&&o<=12)return 'KLM'[o-10];if(o<=-1&&o>=-12)return 'NOPQRSTUVWXY'[-o-1];return ''}
function pbOffOf(L,t){L=String(L).toUpperCase();if(L==='J')return -new Date(t).getTimezoneOffset()/60;if(L==='Z')return 0;let i='ABCDEFGHI'.indexOf(L);if(i>=0)return i+1;i='KLM'.indexOf(L);if(i>=0)return i+10;i='NOPQRSTUVWXY'.indexOf(L);if(i>=0)return -(i+1);return null}
// The zone times are shown in at time t: its offset (hours) and letter.
function pbZone(t){const z=+set.pbTz;if(z===99||z===-99||!isFinite(z)){const o=-new Date(isFinite(t)?t:Date.now()).getTimezoneOffset()/60;return{off:o,L:z===99?'J':(pbLetter(o)||'J')}}return{off:z,L:pbLetter(z)||'Z'}}
const pb2=n=>String(n).padStart(2,'0');
// A DTG such as 230745A DEC 26 (short: 0745A).
function pbFmt(t,short){if(!isFinite(t))return '';const z=pbZone(t),d=new Date(t+z.off*3600e3),hm=pb2(d.getUTCHours())+pb2(d.getUTCMinutes())+z.L;
if(pbRelOn()){const n=Math.floor((t+z.off*3600e3-pbD())/PB_DAY);return `D${n?(n>0?'+':'-')+Math.abs(n):''} ${hm}`}return short?hm:pb2(d.getUTCDate())+hm+' '+PB_MON[d.getUTCMonth()]+' '+pb2(d.getUTCFullYear()%100)}
// Read a DTG (230745A DEC 26, 230745A, 0745A, 07:45) or 2026-12-23 07:45. Missing parts come from ref. Empty → null; bad → NaN.
function pbParse(str,ref){const s=String(str==null?'':str).trim().toUpperCase().replace(/\s+/g,' ');if(!s)return null;
const r=isFinite(ref)?ref:Date.now();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):?(\d{2})(?: ?([A-Z]))?$/),Y,M,D,h,mi,L;
const rel=s.replace(/−/g,'-').match(/^D(?: ?([+-]) ?(\d{1,3}))? ?(\d{2}):?(\d{2})(?: ?([A-Z]))?$/);
if(rel){const n=rel[1]?(rel[1]==='-'?-1:1)*+rel[2]:0,hh=+rel[3],mm=+rel[4];if(hh>23||mm>59)return NaN;const off=rel[5]?pbOffOf(rel[5],r):pbZone(r).off;if(off==null)return NaN;return pbD()+n*PB_DAY+(hh*60+mm)*60e3-off*3600e3}
if(m){if(!pbDateSet())return NaN;[Y,M,D,h,mi]=m.slice(1,6).map(Number);M--;L=m[6]}
else{m=s.match(/^(?:(\d{2})(\d{2})(\d{2})|(\d{2}):?(\d{2}))(?: ?([A-Z]))?(?: ?([A-Z]{3}))?(?: ?(\d{2}|\d{4}))?$/);if(!m)return NaN;
L=m[6];if(m[7]&&!PB_MON.includes(m[7]))return NaN;if(m[1]&&!pbDateSet())return NaN;
const off0=L?pbOffOf(L,r):pbZone(r).off;if(off0==null)return NaN;const rd=new Date(r+off0*3600e3);
Y=m[8]?(m[8].length===2?2000+ +m[8]:+m[8]):rd.getUTCFullYear();M=m[7]?PB_MON.indexOf(m[7]):rd.getUTCMonth();D=m[1]?+m[1]:rd.getUTCDate();h=+(m[2]||m[4]);mi=+(m[3]||m[5])}
if(h>23||mi>59||D<1||D>31)return NaN;
const off=L?pbOffOf(L,r):pbZone(r).off;if(off==null)return NaN;const t=Date.UTC(Y,M,D,h,mi)-off*3600e3;
return new Date(t+off*3600e3).getUTCDate()===D?t:NaN}

/* phases and moves */
function pbBase(){return pbD()+6*3600e3}
// Start time of phase i: its own, or an hour after the one before (the first, without one: D-day 0600Z).
function phT(i){const p=phases[i];if(!p)return NaN;if(isFinite(p.t)&&p.t!==null)return pbD()+ +p.t;return i?phT(i-1)+PB_DEF_GAP:pbBase()}
const pbKmh=(v,u)=>u?v:v*1.609344;
function pbMv(s,pid){return s.mv&&s.mv[pid]||{}}
// The same move with its times as absolute UTC ms.
function pbMvAbs(s,pid){const m=pbMv(s,pid),D=pbD(),a=v=>v!==null&&v!==undefined&&isFinite(v)?D+ +v:undefined;return{...m,dep:a(m.dep),arr:a(m.arr),...(m.halts?{halts:m.halts.map(h=>({...h,lv:a(h.lv)}))}:{})}}
// Speed (m/s) for a station's move into phase pid: its own, else the default in Settings (40 mph unless changed).
function pbSpeed(s,pid){const m=pbMv(s,pid),own=isFinite(m.spd)&&m.spd>0,v=own?+m.spd:(+set.pbSpd>0?+set.pbSpd:40),u=own?(m.su|0):(set.pbU|0);return pbKmh(v,u)/3.6}
const pbOm=s=>s.radios.some(r=>r.om);
// The route of a station's move into phase i, from where it was in the phase before: [from, ...waypoints, to], or null if it doesn't move.
function pbPts(s,i){const p=phases[i],q=phases[i-1];if(!p||!q)return null;const a=s.pos[q.id],b=s.pos[p.id];if(!a||!b)return null;const wp=s.route[p.id]||[];
if(!wp.length&&Math.hypot(a[0]-b[0],a[1]-b[1])<=50)return null;return [a,...wp,b]}
// The timed move into phase i: legs, halts and mast set-up, with warnings. Null when the station doesn't move.
function pbSched(s,i){const pts=pbPts(s,i);if(!pts)return null;const pid=phases[i].id,m=pbMvAbs(s,pid),warn=[],dep=isFinite(m.dep)&&m.dep!==null?+m.dep:phT(i);
const leg=[];let D=0;for(let k=1;k<pts.length;k++){const d=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);leg.push(d);D+=d}
const H=new Map((m.halts||[]).filter(h=>h.w>0&&h.w<pts.length-1).map(h=>[h.w,h])),om=pbOm(s),setup=Math.max(0,+set.pbSet||0)*60e3;
let v=pbSpeed(s,pid);
if(isFinite(m.arr)&&m.arr!==null){const fixed=[...H.values()].reduce((a,h)=>a+(isFinite(h.d)&&h.d!==null&&!(isFinite(h.lv)&&h.lv!==null)?h.d*60e3:0),0)+(om?setup:0),avail=m.arr-dep-fixed;
if(avail>0)v=D/(avail/1000);else warn.push('The arrive time is too soon after departure for the halts.')}
const seg=[];let t=dep;
for(let k=1;k<pts.length;k++){const dt=v>0?leg[k-1]/v*1000:0;if(dt>0)seg.push({k:'move',t0:t,t1:t+dt,a:pts[k-1],b:pts[k]});t+=dt;
const h=k<pts.length-1&&H.get(k);if(h){let t1=t;if(isFinite(h.lv)&&h.lv!==null){if(h.lv<t)warn.push(`Halt at waypoint ${k}: reached ${pbFmt(t,1)}, after its leave time ${pbFmt(h.lv,1)}.`);t1=Math.max(t,+h.lv)}else if(isFinite(h.d)&&h.d!==null)t1=t+h.d*60e3;
if(t1>t)seg.push({k:'halt',t0:t,t1,a:pts[k],w:k,mast:h.mast&&om?1:0,su:h.mast&&om?Math.min(t1,t+setup):t});t=t1}}
const arr=t,end=om&&setup?arr+setup:arr;if(end>arr)seg.push({k:'setup',t0:arr,t1:end,a:pts[pts.length-1]});
if(isFinite(m.arr)&&m.arr!==null&&Math.abs(end-m.arr)>60e3&&!warn.length)warn.push(`Arrives ${pbFmt(end)}, not ${pbFmt(m.arr)}: a halt's leave time holds it up.`);
if(i+1<phases.length&&end>phT(i+1))warn.push(`Still moving when ${phases[i+1].name} starts (${pbFmt(phT(i+1),1)}).`);
return{i,pid,pts,dep,arr,end,seg,D,v,early:phT(i)-dep,warn}}
// Where a station is at time t, and what it is doing: static, move, halt, mast (halted with the mast up), setup (putting the mast up).
function pbAt(s,t){let cur=s.pos[phases[0].id]||[s.x,s.y];
for(let i=1;i<phases.length;i++){const c=pbSched(s,i);if(!c){if(t>=phT(i)&&s.pos[phases[i].id])cur=s.pos[phases[i].id];continue}
if(t<c.dep)break;if(t>=c.end){cur=c.pts[c.pts.length-1];continue}
for(const g of c.seg){if(t>=g.t1)continue;if(t<g.t0)break;
if(g.k==='move'){const u=(t-g.t0)/(g.t1-g.t0);return{x:g.a[0]+(g.b[0]-g.a[0])*u,y:g.a[1]+(g.b[1]-g.a[1])*u,state:'move',c}}
if(g.k==='halt')return{x:g.a[0],y:g.a[1],state:g.mast?(t<g.su?'setup':'mast'):'halt',c};return{x:g.a[0],y:g.a[1],state:'setup',c}}
const p=c.pts[c.pts.length-1];return{x:p[0],y:p[1],state:'static',c}}
return{x:cur[0],y:cur[1],state:'static',c:null}}
// Antenna height and gain a radio has at time t: the on-the-move one while moving, halted without the mast, or putting it up.
function pbAnt(s,r,t){const a=pbAt(s,t);if(r.om&&a.state!=='static'&&a.state!=='mast')return{h:isFinite(r.omh)?+r.omh:+set.pbOmH,g:isFinite(r.omg)?+r.omg:+set.pbOmG,om:true};return{h:r.h,g:r.g,om:false}}
// The span the timeline covers: from the first phase or earliest departure to the last arrival, or an hour after the last phase starts.
function pbRange(){let a=phT(0),b=phT(phases.length-1)+PB_DEF_GAP;for(const s of st){if(s.off)continue;for(let i=1;i<phases.length;i++){const c=pbSched(s,i);if(c){a=Math.min(a,c.dep);b=Math.max(b,c.end)}}}
a=Math.floor(a/60e3)*60e3;return[a-15*60e3,Math.ceil(b/60e3)*60e3+15*60e3]}
const pbUnit=()=>set.pbU|0?{f:1/1000,n:'km'}:{f:1/1609.344,n:'mi'};
const pbSpdTxt=v=>{const u=set.pbU|0;return u?`${Math.round(v*3.6)} km/h`:`${Math.round(v*3.6/1.609344)} mph`};
const pbStateTxt={move:'Moving',halt:'Halted',mast:'Halted, mast up',setup:'Putting the mast up',static:''};

/* keep the new fields when a plan is loaded */
function pbRestore(o){if(!o)return;const num=v=>v!==null&&v!==''&&isFinite(v);
for(const q of Array.isArray(o.phases)?o.phases:[]){const p=phases.find(p=>p.id===(q.id|0));if(p&&num(q.t))p.t=+q.t}
const ids=new Set(phases.map(p=>String(p.id)));
for(const q of Array.isArray(o.st)?o.st:[]){const s=st.find(x=>x.id===(q.id|0));if(!s)continue;
if(q.mv&&typeof q.mv==='object'){const mv={};for(const k in q.mv){if(!ids.has(String(k)))continue;const m=q.mv[k]||{},n={};
if(num(m.dep))n.dep=+m.dep;if(num(m.arr))n.arr=+m.arr;if(num(m.spd)&&m.spd>0){n.spd=+m.spd;n.su=m.su?1:0}
if(Array.isArray(m.halts)){const h=m.halts.filter(h=>h&&(h.w|0)>0).map(h=>({w:h.w|0,...(num(h.d)?{d:Math.max(0,+h.d)}:{}),...(num(h.lv)?{lv:+h.lv}:{}),...(h.mast?{mast:1}:{})})).filter(h=>'d' in h||'lv' in h);if(h.length)n.halts=h}
if(Object.keys(n).length)mv[k]=n}if(Object.keys(mv).length)s.mv=mv}
for(const qr of Array.isArray(q.radios)?q.radios:[]){const r=s.radios.find(r=>r.id===(qr.id|0));if(r&&qr.om){r.om=1;r.omh=num(qr.omh)?Math.max(.1,+qr.omh):+set.pbOmH;r.omg=num(qr.omg)?+qr.omg:+set.pbOmG}}}}
{const a0=apply;apply=function(o){const r=a0.apply(this,arguments);try{pbRestore(o)}catch(e){console.warn('Playback times not loaded',e)}return r}}

/* phase start time in the phase bar */
{const r0=renderPhases;renderPhases=function(){const r=r0.apply(this,arguments);const e=$('pht');if(e){const i=phases.findIndex(p=>p.id===ph),p=phases[i];e.value=p&&isFinite(p.t)&&p.t!==null?pbFmt(phT(i)):'';e.placeholder=pbFmt(phT(i));e.title='Start time, for example '+pbFmt(phT(i))}const d=$('pbdday');if(d&&d.value!==(set.pbDday||''))d.value=set.pbDday||'';return r}}
function pbPhaseTime(e){const i=phases.findIndex(p=>p.id===ph),p=phases[i];if(!p)return;const v=pbParse(e.value,phT(i));
if(v===null)delete p.t;else if(isNaN(v)){showStatus('Start time not understood: use '+(pbDateSet()?'a DTG such as ':'D-day time such as ')+pbFmt(phT(i)));e.value=isFinite(p.t)&&p.t!==null?pbFmt(phT(i)):'';return}else p.t=v-pbD();
if(i>0&&phT(i)<phT(i-1))showStatus(`${p.name} now starts before ${phases[i-1].name}.`);save();renderPhases();renderEdit();pbRefresh()}

/* station editor: the move into this phase, and each radio's antenna on the move */
function pbEditHtml(s){const i=phases.findIndex(p=>p.id===ph);if(i<1)return '';const c=pbSched(s,i);
if(!c)return `<div class="pbmove"><h3>Move into ${esc(phName())}</h3><p class="note">${esc(s.name)} doesn't move into this phase. Move it on the map, or draw a route with the Route tool, to set its move times.</p></div>`;
const m=pbMvAbs(s,ph),u=pbUnit(),wp=c.pts.slice(1,-1),H=new Map((m.halts||[]).map(h=>[h.w,h])),om=pbOm(s);
const early=c.early>60e3?` Departs ${Math.round(c.early/60e3)} min before ${esc(phName())} starts.`:c.early<-60e3?` Departs ${Math.round(-c.early/60e3)} min after the phase starts.`:'';
const halts=wp.length?wp.map((p,j)=>{const k=j+1,h=H.get(k)||{},kind=isFinite(h.lv)&&h.lv!=null?'lv':isFinite(h.d)&&h.d!=null?'d':'';
return `<div class="pbhalt"><span>Waypoint ${k} · ${gr(p[0],p[1])}</span><select data-pb="hk" data-w="${k}" aria-label="Halt at waypoint ${k}"><option value=""${kind?'':' selected'}>No halt</option><option value="d"${kind==='d'?' selected':''}>Halt for (min)</option><option value="lv"${kind==='lv'?' selected':''}>Leave at (DTG)</option></select>${kind?`<input data-pb="hv" data-w="${k}" aria-label="${kind==='d'?'Minutes':'Leave time'} at waypoint ${k}" value="${kind==='d'?h.d:pbFmt(h.lv)}"${kind==='d'?' type="number" min="0" step="1"':''}>`:''}${kind&&om?`<label class="chk"><input type="checkbox" data-pb="hm" data-w="${k}"${h.mast?' checked':''}> Mast up</label>`:''}</div>`}).join(''):'<p class="note">No waypoints. Add them with the Route tool in Analyse to set halts.</p>';
return `<div class="pbmove"><h3>Move into ${esc(phName())}</h3><div class="grid2">
<label>Depart<input data-pb="dep" autocomplete="off" value="${isFinite(m.dep)&&m.dep!=null?pbFmt(m.dep):''}" placeholder="${pbFmt(phT(i))} (phase start)"></label>
<label>Arrive<input data-pb="arr" autocomplete="off" value="${isFinite(m.arr)&&m.arr!=null?pbFmt(m.arr):''}" placeholder="Worked out from the speed"></label>
<label>Average speed${isFinite(m.arr)&&m.arr!=null?' (set by the arrive time)':''}<input type="number" min="1" step="1" data-pb="spd" value="${isFinite(m.spd)&&m.spd>0?m.spd:''}" placeholder="${+set.pbSpd||40} (default)"${isFinite(m.arr)&&m.arr!=null?' disabled':''}></label>
<label>Speed unit<select data-pb="su"${isFinite(m.arr)&&m.arr!=null?' disabled':''}><option value="0"${(isFinite(m.spd)&&m.spd>0?m.su|0:set.pbU|0)?'':' selected'}>mph</option><option value="1"${(isFinite(m.spd)&&m.spd>0?m.su|0:set.pbU|0)?' selected':''}>km/h</option></select></label></div>
<p class="note">Route ${(c.D*u.f).toFixed(1)} ${u.n} at ${pbSpdTxt(c.v)}. Arrives ${pbFmt(c.arr)}${c.end>c.arr?`, mast up by ${pbFmt(c.end,1)}`:''}.${early}${PB.err?` <span class="pbwarn">${esc(PB.err)}</span>`:''}</p>
${c.warn.map(w=>`<p class="note pbwarn">${esc(w)}</p>`).join('')}
<h4>Halts</h4>${halts}</div>`}
function pbRadioHtml(r){return `<label class="chk pbom"><input type="checkbox" data-pb="om" data-rid="${r.id}"${r.om?' checked':''}> Different antenna on the move</label>${r.om?`<label>Height on the move (m)<input type="number" step="0.5" min="0.5" data-pb="omh" data-rid="${r.id}" value="${isFinite(r.omh)?r.omh:set.pbOmH}"></label><label>Gain on the move (dBi)<input type="number" step="0.5" data-pb="omg" data-rid="${r.id}" value="${isFinite(r.omg)?r.omg:set.pbOmG}"></label>`:''}`}
{const e0=renderEdit;renderEdit=function(){const r=e0.apply(this,arguments);try{const s=stView==='edit'&&byId(editId),box=$('edit');if(!s||!box)return r;
const note=[...box.querySelectorAll('p.note')].find(p=>/Position is for/.test(p.textContent));if(note)note.insertAdjacentHTML('afterend',pbEditHtml(s));
for(const d of box.querySelectorAll('details.radio[data-rd]')){const rr=s.radios.find(x=>x.id==d.dataset.rd),g=d.querySelector('.grid2');if(rr&&g)g.insertAdjacentHTML('beforeend',pbRadioHtml(rr))}}catch(e){console.warn(e)}return r}}
function pbEdit(t){const s=byId(editId);if(!s)return;const k=t.dataset.pb;PB.err='';
if(k==='om'||k==='omh'||k==='omg'){const r=s.radios.find(r=>r.id==t.dataset.rid);if(!r)return;
if(k==='om'){if(t.checked){r.om=1;r.omh=+set.pbOmH||2;r.omg=+set.pbOmG||0}else{delete r.om;delete r.omh;delete r.omg}}
else{const v=+t.value;if(!isFinite(v))return;r[k]=k==='omh'?Math.max(.1,v):v}}
else{const i=phases.findIndex(p=>p.id===ph);if(i<1)return;s.mv=s.mv||{};const m=s.mv[ph]=s.mv[ph]||{};
if(k==='dep'||k==='arr'){const D=pbD(),v=pbParse(t.value,k==='arr'&&isFinite(m.dep)?D+m.dep:phT(i));if(v===null)delete m[k];else if(isNaN(v))PB.err=`${k==='dep'?'Depart':'Arrive'} time not understood: use a time such as ${pbFmt(phT(i))}.`;else m[k]=v-D;
if(isFinite(m.arr)&&m.arr<=(isFinite(m.dep)?m.dep:phT(i)-D)){PB.err='The arrive time must be after the depart time.';delete m.arr}}
else if(k==='spd'){const v=+t.value;if(t.value===''||!(v>0)){delete m.spd;delete m.su}else{m.spd=v;m.su=m.su??(set.pbU|0)}}
else if(k==='su'){if(isFinite(m.spd)&&m.spd>0)m.su=+t.value?1:0;else{const v=+set.pbSpd||40;m.spd=v;m.su=+t.value?1:0}}
else if(k==='hk'||k==='hv'||k==='hm'){const w=+t.dataset.w;m.halts=(m.halts||[]).filter(h=>h.w!==w||k!=='hk');let h=m.halts.find(h=>h.w===w);
if(k==='hk'){if(t.value==='d')m.halts.push({w,d:10});else if(t.value==='lv'){const c=pbSched(s,i),g=c&&c.seg.find(g=>g.k==='move'&&g.b===c.pts[w]);m.halts.push({w,lv:Math.ceil(((g?g.t1:phT(i))+10*60e3)/60e3)*60e3-pbD()})}}
else if(h&&k==='hm'){if(t.checked)h.mast=1;else delete h.mast}
else if(h){if('lv' in h){const v=pbParse(t.value,pbD()+h.lv);if(v&&!isNaN(v))h.lv=v-pbD();else PB.err='Leave time not understood.'}else{const v=+t.value;if(isFinite(v)&&v>=0)h.d=v}}
if(!m.halts.length)delete m.halts}
if(!Object.keys(m).length)delete s.mv[ph];if(!Object.keys(s.mv).length)delete s.mv}
save();renderEdit();pbRefresh()}
document.addEventListener('change',e=>{const t=e.target;if(t&&t.id==='pht'){pbPhaseTime(t);return}
if(t&&t.id==='pbdday'){set.pbDday=/^\d{4}-\d{2}-\d{2}$/.test(t.value)?t.value:'';save();renderPhases();renderEdit();pbRefresh();showStatus(set.pbDday?`D-day is ${set.pbDday}. All times keep their place relative to it.`:'No D-day date: times show as D-4, D+1 and so on.');return}
if(t&&t.dataset&&t.dataset.s==='pbRel'&&+t.value===0&&!pbDateSet())showStatus('Set D-day\'s date to show actual dates.');if(t&&t.dataset&&t.dataset.pb)pbEdit(t);else if(t&&t.dataset&&/^pb/.test(t.dataset.s||'')){renderPhases();renderEdit();pbRefresh()}});

/* the timeline bar */
function pbBar(){let b=$('pbbar');if(!b){b=document.createElement('div');b.id='pbbar';b.setAttribute('role','region');b.setAttribute('aria-label','Playback');b.hidden=true;$('mapwrap').appendChild(b);
b.addEventListener('click',e=>{const q=e.target.closest('[data-pbb]');if(q){const k=q.dataset.pbb;if(k==='play')pbPlay(!PB.play);else if(k==='close')pbOpen(false);else if(k==='go'){pbSeek(+q.dataset.t)}return}
const tr=e.target.closest('.pbtrack');if(tr){const[a,z]=pbRange(),r=tr.getBoundingClientRect();pbSeek(a+(z-a)*Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)))}});
b.addEventListener('input',e=>{if(e.target.id==='pbslide'){pbPlay(false);pbSeek(+e.target.value)}});
b.addEventListener('change',e=>{if(e.target.id==='pbx'){PB.x=+e.target.value||60;PB.xs=1}})}return b}
// What a station does and when: its moves, halts and mast set-ups, in time order.
function pbSegs(s){const segs=[];for(let i=1;i<phases.length;i++){const c=pbSched(s,i);if(!c)continue;for(const g of c.seg){if(g.k==='halt'&&g.mast&&g.su>g.t0)segs.push({k:'setup',t0:g.t0,t1:g.su},{k:'halt',t0:g.su,t1:g.t1});else segs.push(g)}}return segs}
// Early departures, and moves that don't fit their times: [{t, w (a warning), x (the text)}].
function pbNotes(){const notes=[];for(const s of st){if(s.off)continue;for(let i=1;i<phases.length;i++){const c=pbSched(s,i);if(!c)continue;if(c.early>60e3)notes.push({t:c.dep,w:0,x:`${s.name} departs ${Math.round(c.early/60e3)} min before ${phases[i].name} starts.`});for(const w of c.warn)notes.push({t:c.dep,w:1,x:`${s.name}: ${w}`})}}
return notes.sort((p,q)=>p.t-q.t)}
const PB_X=[10,60,300,600,1800];
// Until a speed is chosen, one that plays the whole plan in about a minute.
function pbAutoX(){if(PB.xs)return;const[a,z]=pbRange(),w=(z-a)/60e3;PB.x=PB_X.find(x=>x>=w)||PB_X[PB_X.length-1]}
const pbMob=()=>typeof mob!=='undefined'&&mob.on;
const pbPhaseAt=t=>{let k=0;for(let i=0;i<phases.length;i++)if(t>=phT(i))k=i;return k};
// On a phone, playback has its own bar over the map. On a computer the timeline (js/timeline.js) takes its place.
function pbRender(){const b=pbBar(),btn=$('pbbtn');if(btn)btn.textContent=PB.on&&!pbMob()?'Back to planning':'Playback';if(typeof tlRender==='function')tlRender();
if(!PB.on||!pbMob()){b.hidden=true;return}b.hidden=false;const[a,z]=pbRange(),pc=t=>((t-a)/(z-a)*100).toFixed(2)+'%';
const rows=st.filter(s=>!s.off).map(s=>{const segs=pbSegs(s);
return `<span class="pbname" title="${esc(s.name)}">${esc(s.name)}</span><div class="pbtrack" aria-hidden="true">${phases.map((p,i)=>`<i class="pbph" style="left:${pc(phT(i))}"></i>`).join('')}${typeof pcSegs==='function'?pcSegs(s,pc):''}${segs.map(g=>`<i class="pbseg ${g.k}" style="left:${pc(g.t0)};width:calc(${pc(g.t1)} - ${pc(g.t0)})" title="${pbStateTxt[g.k==='halt'?'halt':g.k]||'Moving'} ${pbFmt(g.t0,1)}–${pbFmt(g.t1,1)}"></i>`).join('')}<i class="pbcur"></i></div>`}).join('');
const notes=pbNotes();
b.innerHTML=`<div class="pbtop"><button class="btn" data-pbb="play" id="pbplay" aria-label="${PB.play?'Pause':'Play'}">${PB.play?'❚❚':'▶'}</button><span class="pbt" id="pbtime"></span><label class="pbxl">Speed<select id="pbx">${PB_X.map(x=>`<option value="${x}"${x===PB.x?' selected':''}>×${x}</option>`).join('')}</select></label><span class="pbphase" id="pbphase"></span><button class="mvx" data-pbb="close" aria-label="Close playback">×</button></div>
<label class="sr-only" for="pbslide">Time</label><input type="range" id="pbslide" min="${a}" max="${z}" step="60000" value="${PB.t}">
<div class="pbaxis">${phases.map((p,i)=>`<span style="left:${pc(phT(i))}">${esc(p.name)}</span>`).join('')}</div>
${rows?`<div class="pbrows">${rows}</div>`:'<p class="note">No stations.</p>'}
<p class="note pbkey"><i class="pbseg move"></i> Moving <i class="pbseg halt"></i> Halted <i class="pbseg setup"></i> Putting the mast up</p>
${notes.length?`<div class="pbnotes">${notes.map(n=>`<button class="pbnote${n.w?' pbwarn':''}" data-pbb="go" data-t="${n.t}">${pbFmt(n.t,1)} · ${esc(n.x)}</button>`).join('')}</div>`:''}
<div id="pcbox">${typeof pcHtml==='function'?pcHtml():''}</div>
${phases.length<2?'<p class="note">Add a second phase and move stations into it to see them move.</p>':''}`;pbTick()}
// Update the clock, slider and cursors for the current time, and redraw the map.
function pbTick(){const b=$('pbbar');if(!PB.on)return;if(typeof tlTick==='function')tlTick();
if(b&&!b.hidden){const[a,z]=pbRange(),pc=((PB.t-a)/(z-a)*100).toFixed(2)+'%',tm=$('pbtime');if(tm)tm.textContent=pbFmt(PB.t);const sl=$('pbslide');if(sl&&+sl.value!==PB.t)sl.value=PB.t;
const p=phases[pbPhaseAt(PB.t)],pe=$('pbphase');if(pe)pe.textContent=p?p.name:'';for(const c of b.querySelectorAll('.pbcur'))c.style.left=pc}draw()}
function pbSeek(t){const[a,z]=pbRange();PB.t=Math.min(z,Math.max(a,t));pbTick()}
function pbPlay(on){PB.play=!!on;const p=$('pbplay');if(p){p.textContent=PB.play?'❚❚':'▶';p.setAttribute('aria-label',PB.play?'Pause':'Play')}cancelAnimationFrame(PB.raf);if(typeof tlTick==='function')tlTick();
if(PB.play){pbAutoX();const px=$('pbx');if(px)px.value=PB.x;const[a,z]=pbRange();if(PB.t>=z)PB.t=a;PB.last=performance.now();const step=now=>{if(!PB.play)return;const dt=now-PB.last;PB.last=now;const[,z2]=pbRange();PB.t=Math.min(z2,PB.t+dt*PB.x);pbTick();if(PB.t>=z2){pbPlay(false);return}PB.raf=requestAnimationFrame(step)};PB.raf=requestAnimationFrame(step)}}
function pbOpen(on){PB.on=!!on;document.body.classList.toggle('pbon',PB.on);const btn=$('pbbtn');if(btn){btn.setAttribute('aria-pressed',PB.on);btn.classList.toggle('pri',PB.on)}
if(PB.on){pbAutoX();const[a,z]=pbRange();if(!(PB.t>=a&&PB.t<=z))PB.t=Math.max(a,Math.min(z,phT(Math.max(0,phases.findIndex(p=>p.id===ph)))));if(pbMob())mobSize('peek')}else pbPlay(false);
pbRender();draw();if(PB.on&&typeof pcStart==='function')pcStart()}
function pbRefresh(){if(PB.on)pbRender();else if(typeof tlRender==='function')tlRender()}
{const b=$('pbbtn');if(b)b.addEventListener('click',()=>pbOpen(!PB.on))}

/* the map while playing: stations where they are at the time shown, analysis hidden, routes of the moves under way */
{const d0=draw;draw=function(){if(!PB.on||typeof PRINTING!=='undefined'&&PRINTING)return d0.apply(this,arguments);
const keep=st.map(s=>[s.x,s.y]),L=lines,R=rings,G=tags,O=ovOn,at=st.map(s=>pbAt(s,PB.t));lines=typeof pcLines==='function'?pcLines(at):[];rings=[];tags=[];ovOn=false;
st.forEach((s,i)=>{s.x=at[i].x;s.y=at[i].y});
try{d0.apply(this,arguments);if(W){pbOver(at);if(typeof pcOver==='function')pcOver(at)}}finally{st.forEach((s,i)=>{s.x=keep[i][0];s.y=keep[i][1]});lines=L;rings=R;tags=G;ovOn=O}}}
function pbOver(at){const z=ZO||W/cv.clientWidth;cx.save();
st.forEach((s,i)=>{const a=at[i];if(s.off||!a.c||a.state==='static')return;cx.strokeStyle='rgba(20,20,20,.7)';cx.lineWidth=2*z;cx.setLineDash([7*z,5*z]);cx.beginPath();a.c.pts.forEach((p,k)=>k?cx.lineTo(mx(p[0]),my(p[1])):cx.moveTo(mx(p[0]),my(p[1])));cx.stroke();cx.setLineDash([]);
const tx=pbStateTxt[a.state]+(a.state==='move'?' · '+pbSpdTxt(a.c.v):'');cx.font=`600 ${11*z}px Barlow,sans-serif`;const w=cx.measureText(tx).width+8*z,x=mx(a.x)-w/2,y=my(a.y)+30*z;
cx.fillStyle='rgba(255,255,255,.88)';cx.fillRect(x,y,w,15*z);cx.fillStyle='#16201b';cx.textBaseline='middle';cx.fillText(tx,x+4*z,y+7.5*z)});cx.restore()}
