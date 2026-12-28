/* RF coverage planner: the checks behind Problems that aren't gaps in comms: weak points and frequency clashes.
   A weak point is a station that relays for others (a rebro or a satcom bridge) and that they have no good way round: lose it and they
   lose their net, or keep only a weak route. A clash is two radios or nets that would interfere with each other.
   Both are worked out along the whole timeline, with the gaps (pcEval in js/pbcomms.js calls pkEval at each step), and listed by
   js/timeline.js. The Frequencies tool (js/tools.js) uses the same frequency checks. */

/* ---------- frequency checks ---------- */
/* Clashes between the radios at one station: k 'sep' (closer than the co-site separation), 'har' (harmonic n of A lands on B) or
   'im' (third-order intermod of A and B, at im MHz, lands on C). */
function fqSite(s){const O=[],R=s.radios,cw=set.chW/1000;
for(let a=0;a<R.length;a++)for(let b=a+1;b<R.length;b++){const A=R[a],B=R[b],sep=Math.abs(A.f-B.f)/Math.min(A.f,B.f)*100;if(sep<set.coSep)O.push({k:'sep',s,A,B,sep});
for(const[X,Y]of[[A,B],[B,A]])for(let n=2;n<=5;n++)if(Math.abs(n*X.f-Y.f)<=cw*n)O.push({k:'har',s,A:X,B:Y,n})}
for(let a=0;a<R.length;a++)for(let b=0;b<R.length;b++){if(a===b)continue;const im=2*R[a].f-R[b].f;for(let c=0;c<R.length;c++)if(c!==a&&c!==b&&Math.abs(im-R[c].f)<=cw)O.push({k:'im',s,A:R[a],B:R[b],C:R[c],im})}
return O}
// The stronger way between two radios on a shared frequency: [margin in dB, who is heard, who hears it].
function fqHear(x,y){const L=ploss(x.x,x.y,x.h,y.x,y.y,y.h,x.f,set.k),a=dirM(x,y,L),b=dirM(y,x,L);return a>=b?[a,x,y]:[b,y,x]}

/* ---------- at one moment ---------- */
/* Weak points and the clashes that depend on where stations are. nets: the routes just worked out; linkOf(x, y): the link between two
   radios; E(s, r): a radio as it is at time t. Most of a plan is spent at the halt, so a moment that is the same as an earlier one is reused. */
function pkEval(t,S,nets,linkOf,E,hr){const hf=S.some(s=>s.radios.some(r=>r.f<30)),k=S.map(s=>`${Math.round(s.x/10)},${Math.round(s.y/10)},${scOn(s)&&scUp(s,t)?1:0},${s.radios.map(r=>{const a=pbAnt(s,r,t);return a.h+':'+a.g})}`).join('|')+(hf?'|'+hr:'');
let v=PC.memo.get(k);if(!v){v={wp:pkWeak(t,S,nets,linkOf),fq:[...pkShare(S,E),...pkTrunk(E)]};PC.memo.set(k,v)}return v}
// Take away each relay that a net's routes use, and see who is worse off: [{id, net, lost: [ids], weak: [ids]}].
function pkWeak(t,S,nets,linkOf){const O=[];for(const net in nets){const N=nets[net],used=new Set(N.rows.flatMap(r=>r.via)),sat=N.rows.some(r=>r.sat),ctl=S.find(s=>s.id===N.ctl);
for(const X of S){if(X===ctl||!(X.role==='rebro'&&used.has(X.id)||sat&&scOn(X)))continue;had='off'in X,off=X.off;let R;
X.off=true;try{R=netReach(net,ctl,S.filter(s=>s!==X),linkOf,t).rows}finally{if(had)X.off=off;else delete X.off}
const lost=[],weak=[];for(const r of N.rows){if(r.id===X.id||!r.q)continue;const w=R.find(q=>q.s.id===r.id),q=w&&w.ok?(w.good?2:1):0;if(q<r.q)(q?weak:lost).push(r.id)}
if(lost.length||weak.length)O.push({id:X.id,net,lost,weak})}}return O}
// Two nets on one frequency, where a station on one can be heard by a station on the other.
function pkShare(S,E){const cw=set.chW/1000,R=S.flatMap(s=>s.radios.map(r=>({s,r}))).sort((a,b)=>a.r.f-b.r.f),O=new Map();
for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length&&R[j].r.f-R[i].r.f<cw;j++){const x=R[i],y=R[j];if(x.s===y.s||x.r.net===y.r.net||isTr(x.r.band)&&isTr(y.r.band))continue;
const[m,a]=fqHear(E(x.s,x.r),E(y.s,y.r));if(!(m>=0))continue;const[p,q]=x.r.net<y.r.net?[x,y]:[y,x],k=`f|share|${p.r.net}|${q.r.net}`,o=O.get(k);if(o&&o.m>=m)continue;
const h=a.site===x.s?[x,y]:[y,x];O.set(k,{k,kind:'share',m,A:p.r.net,B:q.r.net,f:[p.r.f,q.r.f],ids:h.map(e=>e.s.id),rids:h.map(e=>e.r.id)})}
return[...O.values()]}
// Trunk links that break the trunk frequency rules (js/trunk.js). Two links that clash with each other are one problem.
function pkTrunk(E){const at=e=>{const q=radioOf(e.id);return q?{...e,...E(q.s,q.r)}:e},O=new Map();
for(const r of trCheck(null,trunkLinks().map(l=>({...l,A:at(l.A),B:at(l.B)})))){if(!r.why)continue;const k='f|trk|'+[r.id,r.w.m?tlId(r.w.m):''].sort().join('|');if(!O.has(k))O.set(k,{k,kind:'trk',A:r.l.A.site.id,B:r.l.B.site.id,why:r.why,ids:[r.l.A.site.id,r.l.B.site.id]})}return[...O.values()]}

/* ---------- the problems ---------- */
const pkAnd=(L,n=4)=>{const A=L.length>n+1?[...L.slice(0,n),`${L.length-n} others`]:L;return A.length>1?A.slice(0,-1).join(', ')+' and '+A[A.length-1]:A[0]||''};
const pkOrd=n=>n+(['th','st','nd','rd'][n]||'th');
// The stretches of the timeline where on(step) is true.
function pkRuns(on,q){const S=PC.steps,R=[];let l=null;S.forEach((x,i)=>{if(!on(x)){l=null;return}const t1=(S[i+1]||x).t;if(l)l.t1=t1;else R.push(l={q,t0:x.t,t1})});return R}
const pkTimes=(p,W)=>({...p,W,all:W.length===1&&W[0].t0<=PC.steps[0].t&&W[0].t1>=PC.steps[PC.steps.length-1].t,dur:W.reduce((a,r)=>a+r.t1-r.t0,0),G:[{R:W}]});
/* Weak points, one per relay, the one most stations depend on first. The time and the names are from when most depend on it. */
function pkWeakList(){const P=new Map();for(const x of PC.steps){const by=new Map();for(const w of x.wp||[])by.set(w.id,[...(by.get(w.id)||[]),w]);
for(const[id,L]of by){const D=[...new Set(L.flatMap(w=>[...w.lost,...w.weak]))].filter(byId),n=D.length,lost=new Set(L.flatMap(w=>w.lost)).size;if(!byId(id)||!n)continue;const o=P.get(id);if(!o||n>o.n||n===o.n&&lost>o.lost)P.set(id,{id,n,lost,D,L,t:x.t})}}
return[...P.values()].map(o=>{const X=byId(o.id),nm=pcName(o.id),nets=[...new Set(o.L.map(w=>w.net))],say=(I,v)=>{I=I.filter(byId);return I.length?`${pkAnd(I.map(pcName))} ${v[I.length>1?1:0]}`:''};
const why=o.L.map(w=>[say(w.lost,['loses','lose'])&&say(w.lost,['loses','lose'])+' '+w.net,say(w.weak,['is only weak on','are only weak on'])&&say(w.weak,['is only weak on','are only weak on'])+' '+w.net].filter(Boolean).join(', and ')).filter(Boolean).join('. ');
return pkTimes({k:'w|'+o.id,q:3,id:o.id,D:o.D,net:o.L.slice().sort((a,b)=>b.lost.length-a.lost.length||b.weak.length-a.weak.length)[0].net,ids:[o.id,...o.D],n:o.n,lost:o.lost,t:o.t,title:`${o.n===1?`${pcName(o.D[0])} depends`:`${o.n} stations depend`} on ${nm}${nets.length===1?` for ${nets[0]}`:''}`,why:`If ${nm} goes down, ${why}`,
fix:X.role==='rebro'?'Add a second rebro, or move one, to give another way to control':'Add a rebro or a second satcom bridge, to give another way to control'},pkRuns(x=>(x.wp||[]).some(w=>w.id===o.id),3))}).sort((a,b)=>b.n-a.n||b.lost-a.lost||b.dur-a.dur||a.id-b.id)}
/* Frequency clashes, the worst kind first. A clash between the same two nets at several stations is one problem. */
function pkClashList(){const P=new Map(),S=PC.steps;if(!S.length)return[];
for(const x of S)for(const c of x.fq||[]){if(!c.ids.every(byId))continue;const o=P.get(c.k);if(!o||c.m>o.m)P.set(c.k,{...c,t:x.t})}
const O=[...P.values()].map(c=>pkTimes({...c,q:2,id:c.ids[0],...(c.kind==='share'?{r:0,title:`${c.A} and ${c.B} are both on ${c.f[0]===c.f[1]?c.f[0]:c.f.join(' and ')} MHz`,why:`${pcName(c.ids[0])} can be heard by ${pcName(c.ids[1])}, on the other net`,fix:'Move one of the nets to another frequency'}
:{r:1,title:`Trunk ${pcName(c.A)} to ${pcName(c.B)} has a frequency clash`,why:c.why,fix:'Change its frequencies in Trunk, or let the planner assign them'})},pkRuns(x=>(x.fq||[]).some(q=>q.k===c.k),2)));
const at=new Map(),add=(k,s,p)=>{const o=at.get(k);if(o){if(!o.ids.includes(s.id))o.ids.push(s.id)}else at.set(k,{k,q:2,id:s.id,ids:[s.id],t:null,W:[],all:true,dur:0,G:[],...p})},N=r=>rk(r);
for(const{s,rs}of rebroSame())add(`f|dup|${s.id}|${rs[0].f}`,s,{r:0,title:`${s.name} can't retransmit on ${rs[0].f} MHz`,why:`It has ${rs.length} radios on ${N(rs[0])}, and a rebro can't send on the frequency it is listening to`,fix:'Put its radios on different sub-nets or nets',one:1});
for(const s of pcFS())for(const c of fqSite(s)){const{A,B}=c,[p,q]=N(A)<=N(B)?[A,B]:[B,A],rids=[A,B,...(c.C?[c.C]:[])].map(r=>r.id);
if(c.k==='sep'){// spare radios on one net aren't a clash, trunk radios have rules of their own, and nets sharing a frequency are listed above
if(isTr(A.band)&&isTr(B.band)||A.net===B.net&&Math.abs(A.f-B.f)<.0125||Math.abs(A.f-B.f)<set.chW/1000&&P.has(`f|share|${[A.net,B.net].sort().join('|')}`))continue;
add(`f|sep|${N(p)}|${p.f}|${N(q)}|${q.f}`,s,{r:2,rids,title:`${N(p)} and ${N(q)} are too close`,why:`${p.f} and ${q.f} MHz are ${c.sep.toFixed(1)}% apart, and radios at one station need ${set.coSep}%`,fix:'Move one of the nets to another frequency'})}
else if(c.k==='har')add(`f|har|${N(A)}|${A.f}|${N(B)}|${B.f}`,s,{r:3,rids,title:`${N(A)} interferes with ${N(B)}`,why:`The ${pkOrd(c.n)} harmonic of ${A.f} MHz is ${+(c.n*A.f).toFixed(3)} MHz, which lands on ${N(B)}`,fix:'Move one of the nets to another frequency'});
else add(`f|im|${[N(A)+A.f,N(B)+B.f].sort().join('|')}|${N(c.C)}`,s,{r:4,rids,title:`${[N(A),N(B)].sort().join(' and ')} together interfere with ${N(c.C)}`,why:`Their signals mix to ${+c.im.toFixed(3)} MHz (2 × ${A.f} − ${B.f}), which lands on ${N(c.C)}`,fix:'Move one of the nets to another frequency'})}
return[...O,...[...at.values()].map(p=>p.one?p:{...p,title:`${p.title} at ${p.ids.length>1?`${p.ids.length} stations`:pcName(p.id)}`,why:p.ids.length>1?`${p.why}. At ${pkAnd(p.ids.map(pcName))}`:p.why})].sort((a,b)=>a.r-b.r||b.ids.length-a.ids.length||b.dur-a.dur||(a.title<b.title?-1:1))}
