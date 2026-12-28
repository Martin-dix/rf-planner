/* RF coverage planner: comms through the moves (playback, part 2).
   After any change to the plan, the planner steps through the whole timeline (every few minutes) and works out, at each step, where every
   station is, which antenna each radio has (the on-the-move one while moving), and whether each member of each net reaches its
   control station: directly, through rebros, through satcom bridges (down while either end moves), or any chain of them.
   From that it draws the links at the time shown in green or amber, rings stations that have lost a net, marks the gaps on each
   station's row of the timeline, and lists every gap: who loses which net, from when to when, and why.
   The work is done in slices so the page stays responsive; links between stations that haven't moved are reused. */
const PC={sig:'',run:0,busy:false,pct:0,a:0,z:0,dt:0,steps:[],gaps:[],cache:new Map(),err:'',csig:'',rk:new Map(),memo:new Map(),hold:0};
// The net's control station: the HQ highest up the chain of command among its members.
function pcCtl(M){const lvl=s=>{let k=0,u=s;while(u&&u.up&&k<30){u=byId(u.up);k++}return k};return[...M].sort((a,b)=>((a.role==='hq'?0:1)-(b.role==='hq'?0:1))||(lvl(a)-lvl(b))||(a.id-b.id))[0]}
const pcFS=()=>st.filter(s=>fr(s)&&!s.off);
function pcNets(S){const n=new Set();for(const s of S)for(const r of s.radios)if(!isTr(r.band))n.add(r.net);return[...n].filter(name=>S.filter(s=>s.radios.some(r=>r.net===name&&!isTr(r.band))).length>1).sort()}
// What every link depends on besides the two radios and where they are: the settings (less those that only change what is shown) and the ground.
function pcBase(){const{layer,grid,sum,ringKm,syms,netView,reach,steps,...s}=set;return[s,AO,AREA,tver,typeof ohVer==='number'?ohVer:0,!!(typeof NV!=='undefined'&&NV.mod)]}
// What decides the result: the plan, without the phase in view (positions come from pos; a radio that follows a station is pointed at each step).
function pcSigNow(){return JSON.stringify([st.map(({x,y,pos,radios,...s})=>({...s,pos:{...pos,[ph]:[x,y]},radios:radios.map(r=>r.aim&&r.bw<360?{...r,az:0}:r)})),phases,netPlan,pcBase()])}
const pcHr=t=>{const d=new Date(t);return d.getUTCFullYear()*1e4+(d.getUTCMonth()+1)*100+d.getUTCHours()};
/* One moment: every net's routes, the trunk links, and each station's state. With only (a net's name): that net's routes and nothing else. */
function pcEval(t,only){const S=pcFS(),A=S.map(s=>pbAt(s,t)),keep=S.map(s=>[s.x,s.y]),sv={on:PB.on,t:PB.t};
PB.on=true;PB.t=t;S.forEach((s,i)=>{s.x=A[i].x;s.y=A[i].y});if(typeof NV_AT!=='undefined')NV_AT=null;const hr=pcHr(t);
try{const byS=new Map(S.map(s=>[s.id,s]));
// a directional antenna is pointed at its far station where that station is now (crews re-point at the halt)
const E=(s,r)=>{const a=pbAnt(s,r,t),e={...ent(s,r),h:a.h,g:a.g},q=r.aim&&byS.get(r.aim);if(q&&r.bw<360&&q!==s)e.az=Math.round(trueBrg(s.x,s.y,q.x,q.y)*10)/10;return e},pos=s=>Math.round(s.x/10)+','+Math.round(s.y/10);
// each radio, as it is now, by a short number, so links are only worked out again for radios that have changed
const RK=new Map(),rkey=({s,r})=>{let k=RK.get(r);if(!k){const j=JSON.stringify([r,E(s,r).az]);k=PC.rk.get(j);if(!k){k=PC.rk.size+1;PC.rk.set(j,k)}RK.set(r,k)}return k};
const linkOf=(x,y)=>{const ax=pbAnt(x.s,x.r,t),by=pbAnt(y.s,y.r,t),k=`${rkey(x)}|${rkey(y)}|${pos(x.s)}|${pos(y.s)}|${ax.h},${ax.g}|${by.h},${by.g}${x.r.f<30||y.r.f<30?'|'+hr:''}`;
let v=PC.cache.get(k);if(v)return v;const P=E(x.s,x.r),Q=E(y.s,y.r),m=linkM(P,Q),sg=LSG;v={p:prob(m,P.f,sg),m,sg};PC.cache.set(k,v);return v};
const nets={};for(const name of only?pcNets(S).filter(n=>n===only):pcNets(S)){const M=S.filter(s=>s.radios.some(r=>r.net===name&&!isTr(r.band))),ctl=pcCtl(M),R=netReach(name,ctl,S,linkOf,t);
nets[name]={ctl:ctl.id,rows:R.rows.map(r=>({id:r.s.id,q:r.ok?(r.good?2:1):0,p:r.ok?r.p:0,via:r.ok?r.E.flatMap(e=>[e.a.s.id,e.b.s.id]):[],sat:!!(r.ok&&r.hops.some(h=>/satcom|SVB/.test(h))),E:r.ok?r.E.map(e=>[e.a.s.id,e.b.s.id,e.good?1:0]):[]}))}}
if(only)return{t,nets};
const trunk=[];for(const s of S)for(const r of s.radios){if(!isTr(r.band)||!r.lk||!r.lo)continue;const q=radioOf(r.lk);if(!q||!S.includes(q.s))continue;const v=linkOf({s,r},{s:q.s,r:q.r});trunk.push({a:s.id,b:q.s.id,net:r.net,q:v.p*100>=set.pGood?2:v.p*100>=set.pMin?1:0})}
const state={};S.forEach((s,i)=>{state[s.id]=A[i].state});return{t,nets,trunk,state,...pkEval(t,S,nets,linkOf,E,hr)}}
finally{S.forEach((s,i)=>{s.x=keep[i][0];s.y=keep[i][1]});PB.on=sv.on;PB.t=sv.t;if(typeof NV_AT!=='undefined')NV_AT=null}}
/* Run the whole timeline, a slice at a time, giving way to any analysis under way. The last result stays until the new one is ready. */
const pcClear=()=>{PC.sig='';PC.run++;PC.busy=false;PC.steps=[];PC.gaps=[];PC.err=''};
async function pcStart(){if(!terrainReady){pcClear();pcShow();return}const sig=pcSigNow();if(sig===PC.sig&&(PC.busy||PC.steps.length))return;PC.sig=sig;PC.err='';const run=++PC.run,first=!PC.gaps.length,wait=ms=>new Promise(r=>setTimeout(r,ms));PC.busy=true;PC.pct=0;pcShow();
try{if(+set.hfSky!==0&&st.some(s=>!s.off&&s.radios.some(r=>r.f<30))&&typeof nvLoad==='function'&&!NV.mod){await nvLoad();if(run!==PC.run)return;PC.sig=pcSigNow()}
while(PC.hold){await wait(50);if(run!==PC.run)return}
if(typeof nvSync==='function')nvSync();itmSync();const base=JSON.stringify(pcBase());if(base!==PC.csig||PC.cache.size>60000){PC.cache.clear();PC.rk.clear();PC.csig=base}
PC.memo.clear();
const[a,z]=pbRange(),span=z-a,dt=Math.max(5,Math.ceil(span/240/60e3/5)*5)*60e3,n=Math.floor(span/dt)+1,S=[],show=()=>{PC.a=a;PC.z=z;PC.dt=dt;PC.steps=S};if(first)show();
for(let i=0;i<n;){const t0=performance.now(),slice=PB.on?30:12;while(i<n&&performance.now()-t0<slice){S.push(pcEval(a+i*dt));i++}PC.pct=Math.round(100*i/n);pcShow();await wait(PB.on?0:8);if(run!==PC.run)return;while(PC.hold){await wait(50);if(run!==PC.run)return}}
show();PC.gaps=pcGaps();PC.busy=false;pcShow();if(PB.on){pbRender();draw()}}
catch(e){console.warn(e);if(run===PC.run){PC.busy=false;PC.err=e.message||String(e);pcShow()}}}
/* When to run: on a computer after every change, because the timeline is always there; on a phone only while playback or Problems is open.
   A short pause first, so typing doesn't start it at every key. */
const pcWanted=()=>PB.on||!pbMob()||!$('p-prob').hidden;
let pcT=0;function pcQueue(){clearTimeout(pcT);pcT=setTimeout(()=>{if(pcWanted())pcStart()},800)}
{const s0=save;save=function(){const r=s0.apply(this,arguments);pcQueue();return r}
const a0=analyse;analyse=async function(){PC.hold++;try{return await a0.apply(this,arguments)}finally{PC.hold--;pcQueue()}}
const p0=apply;apply=function(){const r=p0.apply(this,arguments);pcClear();return r}}
const pcName=id=>{const s=byId(id);return s?s.name:'?'},pcStep=t=>PC.steps.length?PC.steps[Math.max(0,Math.min(PC.steps.length-1,Math.round((t-PC.a)/PC.dt)))]:null;
const PC_ST={move:'moving',setup:'putting the mast up',halt:'halted without the mast'};
/* Gaps: for each member of each net, each run of steps where it has no good route to control; and for each trunk link. */
function pcGaps(){const G=[],S=PC.steps;if(!S.length)return G;const names=new Set();for(const x of S)for(const k in x.nets)names.add(k);
for(const name of names){const ids=new Set();for(const x of S)if(x.nets[name])for(const r of x.nets[name].rows)ids.add(r.id);
for(const id of ids){let g=null,last=null;const row=x=>x.nets[name]&&x.nets[name].rows.find(r=>r.id===id);
for(let i=0;i<=S.length;i++){const x=S[i],r=x&&row(x),bad=r&&r.q<2;
if(bad){if(!g)g={net:name,id,i0:i,q:r.q,wi:i,prev:last};if(r.q<g.q){g.q=r.q;g.wi=i}g.i1=i}
else{if(g){G.push(pcWhy(g,S));g=null}if(r)last=r}}}}
// trunk links
const tk=new Map();for(const x of S)for(const l of x.trunk)tk.set(l.a+'-'+l.b,l);
for(const[k,l0]of tk){let g=null;for(let i=0;i<=S.length;i++){const x=S[i],l=x&&x.trunk.find(q=>q.a+'-'+q.b===k),bad=l&&l.q<2;
if(bad){if(!g)g={trunk:1,net:l0.net,id:l0.a,id2:l0.b,i0:i,q:l.q,wi:i};if(l.q<g.q){g.q=l.q;g.wi=i}g.i1=i}else if(g){G.push(pcWhy(g,S));g=null}}}
return G.sort((p,q)=>p.t0-q.t0||p.q-q.q)}
function pcWhy(g,S){const x=S[g.wi],t0=S[g.i0].t,t1=(S[g.i1+1]||S[g.i1]).t,ctl=g.trunk?g.id2:x.nets[g.net]?x.nets[g.net].ctl:null;
// who matters: the member, control, and the stations its last good route went through
const who=[...new Set([g.id,ctl,g.id2,...(g.prev?g.prev.via:[])].filter(v=>v))],busyAt=i=>who.filter(id=>PC_ST[S[i].state[id]]);
// a gap that is there at some step with all of them set up is a planning gap, not (only) the move
let atHalt=false;for(let i=g.i0;i<=g.i1;i++)if(!busyAt(i).length){atHalt=true;break}
const busy=busyAt(g.wi).map(id=>`${pcName(id)} ${PC_ST[x.state[id]]}`),why=[];
if(atHalt)why.push(g.q?'weak even at the halt':'out of reach even at the halt');
if(busy.length)why.push((atHalt?'worst while ':'')+busy.join(', '));
if(!atHalt&&g.prev&&g.prev.sat&&!x.nets[g.net]?.rows.find(r=>r.id===g.id)?.sat)why.push('satcom bridge down while moving');
return{...g,t0,t1,why:why.join('; '),atHalt,all:g.i0===0&&g.i1===S.length-1}}
/* The map at the time shown: the links each net uses, green or amber; a red ring and label on stations that have lost a net. */
function pcLines(at){const x=pcStep(PB.t);if(!x)return[];const P=new Map(st.map((s,i)=>[s.id,at[i]])),L=[],seen=new Set();
for(const k in x.nets)for(const r of x.nets[k].rows)for(const[a,b,good]of r.E){const key=a<b?a+'-'+b:b+'-'+a;if(seen.has(key))continue;seen.add(key);const p=P.get(a),q=P.get(b);if(!p||!q)continue;
L.push({a:[p.x,p.y],b:[q.x,q.y],c:good?'#1d8a43':'#d98e04',dash:!good,w:good?3:2})}
for(const l of x.trunk){const p=P.get(l.a),q=P.get(l.b);if(p&&q)L.push({a:[p.x,p.y],b:[q.x,q.y],c:l.q===2?'#1d8a43':l.q?'#d98e04':'#b3261e',dash:l.q<2,w:2})}return L}
function pcOver(at){const x=pcStep(PB.t);if(!x)return;const z=ZO||W/cv.clientWidth,lost=new Map();
for(const k in x.nets)for(const r of x.nets[k].rows)if(r.q<2){const v=lost.get(r.id)||{q:2,n:[]};v.q=Math.min(v.q,r.q);v.n.push(k);lost.set(r.id,v)}
cx.save();st.forEach((s,i)=>{const v=lost.get(s.id);if(!v||s.off)return;const a=at[i],c=v.q?'#d98e04':'#b3261e';cx.strokeStyle=c;cx.lineWidth=3*z;cx.beginPath();cx.arc(mx(a.x),my(a.y),18*z,0,2*Math.PI);cx.stroke();
const tx=(v.q?'Weak: ':'No ')+v.n.join(', ');cx.font=`600 ${11*z}px Barlow,sans-serif`;const w=Math.min(cx.measureText(tx).width,300*z)+8*z,X=mx(a.x)-w/2,Y=my(a.y)+(a.state!=='static'?47:30)*z;
cx.fillStyle=v.q?'rgba(255,244,214,.95)':'rgba(255,228,226,.95)';cx.fillRect(X,Y,w,15*z);cx.fillStyle=v.q?'#5c3d00':'#7a1410';cx.textBaseline='middle';cx.fillText(tx,X+4*z,Y+7.5*z,w-8*z)});cx.restore()}
/* The timeline: gap marks on each station's row, and the list of gaps. */
function pcSegs(s,pc){if(!PC.gaps.length)return '';return PC.gaps.filter(g=>g.id===s.id||g.id2===s.id).map(g=>`<i class="pbseg gap${g.q?' weak':''}" style="left:${pc(g.t0)};width:calc(${pc(g.t1)} - ${pc(g.t0)})" title="${g.q?'Weak':'No'} ${esc(g.net)} ${pbFmt(g.t0,1)}–${pbFmt(g.t1,1)}"></i>`).join('')}
function pcHtml(){if(PC.err)return `<p class="note bad">Couldn't work out comms through the moves: ${esc(PC.err)}</p>`;
if(PC.busy)return `<p class="note pcbusy" id="pcstat">Working out comms through the moves… ${PC.pct}%</p>`;if(!PC.steps.length)return '';
const G=PC.gaps,mv=G.filter(g=>!g.atHalt),hl=G.filter(g=>g.atHalt),line=g=>`<button class="pbnote pcgap${g.q?'':' pcl'}" data-pbb="go" data-t="${PC.steps[g.wi].t}">${pbFmt(g.t0,1)}–${pbFmt(g.t1,1)} · ${g.trunk?`Trunk ${esc(pcName(g.id))} ↔ ${esc(pcName(g.id2))}`:`${esc(pcName(g.id))}: ${g.q?'weak on':'no'} ${esc(g.net)}`}${g.why?' · '+esc(g.why):''}</button>`;
const mins=PC.dt/60e3;
return `<h4 class="pch">Comms through the moves</h4>${G.length?`<p class="note">${mv.length} gap${mv.length===1?'':'s'} caused by moves${hl.length?` and ${hl.length} at the halt (a planning gap, not the move)`:''}, checked every ${mins} min. Tap one to go to its worst moment.</p><div class="pbnotes">${[...mv,...hl].map(line).join('')}</div>`:`<p class="note good">Every station keeps a good route to its control on every net throughout, checked every ${mins} min.</p>`}
<p class="note pbkey"><i class="pbseg gap"></i> No route <i class="pbseg gap weak"></i> Weak only (possible, not good) · routes may go through rebros and satcom bridges, in any order</p>`}
function pcShow(){const e=$('pcbox');if(e)e.innerHTML=pcHtml();if(typeof tlStatus==='function')tlStatus()}
