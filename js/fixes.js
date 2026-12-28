/* RF coverage planner: fixes the planner can make for a problem in the Problems list (js/timeline.js).
   Each possible change is tried on a copy of the plan first, through the whole timeline. It is offered only if it clears the problem, or
   at least halves how long it lasts, and doesn't cause another: move a net to its Alt (or back to Main), assign the trunk frequencies,
   raise power, or add a rebro, at the best site found for each phase. Applying one goes through the grid's undo (js/netgrid.js).
   The search runs in slices when a problem is opened: the functions with a * stop at each yield so the page stays responsive. */
const PF={key:'',run:0,busy:false,list:[],hint:'',msg:''};

/* ---------- trying a change on a copy of the plan ---------- */
const pfCopy=()=>({st:JSON.parse(JSON.stringify(st)),netPlan:JSON.parse(JSON.stringify(netPlan)),nid,rnid,nnid,memo:new Map(),steps:[],gaps:[]});
// Run fn with the copy W in place of the plan and its results, then put the plan back.
function pfIn(W,fn){const o={st,netPlan,nid,rnid,nnid,memo:PC.memo,steps:PC.steps,gaps:PC.gaps},put=v=>{({st,netPlan,nid,rnid,nnid}=v);PC.memo=v.memo;PC.steps=v.steps;PC.gaps=v.gaps};
put(W);try{return fn()}finally{Object.assign(W,{st,netPlan,nid,rnid,nnid,steps:PC.steps,gaps:PC.gaps});put(o)}}
// Every problem there would be after the change.
function* pfTry(mut){const W=pfCopy(),n=PC.steps.length;pfIn(W,()=>{mut();syncNets();aimAll();syncPos()});
for(let i=0;i<n;i++){const t=PC.steps[i].t;pfIn(W,()=>PC.steps.push(pcEval(t)));yield}
return pfIn(W,()=>{PC.gaps=pcGaps();return prAll()})}
/* What a change does to problem p: null if it isn't worth offering, else what to say about it. own: the id of a station it adds,
   which may have problems of its own for a short time, as stations move. A weak point is only a reason to refuse when a weak point is what is being fixed. */
function pfJudge(p,B,A,own){const long=PC.steps[PC.steps.length-1].t-PC.steps[0].t,tot=x=>x.G.reduce((a,g)=>a+g.R.reduce((b,r)=>b+r.t1-r.t0,0),0),was=tot(p),q=A.find(x=>x.k===p.k),now=q?tot(q):0;
if(q&&(!was||now>was/2||q.q<p.q))return null;
for(const x of A){if(x.k===p.k||x.q===3&&p.q!==3)continue;const b=B.find(y=>y.k===x.k);if(!b){if(own&&x.id===own&&tot(x)<=long*.1)continue;return null}if(x.q<b.q||x.q<3&&tot(x)>tot(b)+PC.dt)return null}
return q?`Cuts it from ${tlDur(was)} to ${tlDur(now)}.`:'Clears it.'}

/* ---------- a site for a rebro ---------- */
// A new rebro with copies of radios R, at at[phase id] in each phase.
function pfRebro(name,up,R,at){const s=newSite('rebro',name,0,0,R.map(r=>{const{id,lk,lo,fl,aim,...o}=r;return RB(r.band,o)}));s.up=up;for(const p of phases)s.pos[p.id]=at[p.id].slice();[s.x,s.y]=at[ph];return s}
const pfName=n=>{const b=n.replace(/ \d+$/,'');let i=2,x=/rebro/i.test(b)?b:b+' Rebro';const y=x;while(st.some(s=>s.name===x))x=`${y} ${i++}`;return x};
// Places worth trying: the highest ground in each square of a grid over the stations concerned, off water and steep slopes.
function pfSpots(P,X){const pad=2000,xs=P.map(p=>p.x),ys=P.map(p=>p.y),x0=Math.max(200,Math.min(...xs)-pad),x1=Math.min(AREA-200,Math.max(...xs)+pad),y0=Math.max(200,Math.min(...ys)-pad),y1=Math.min(AREA-200,Math.max(...ys)+pad),n=9,O=[];
for(let j=0;j<n;j++)for(let i=0;i<n;i++){let b=null,h=-1e9;for(let v=0;v<5;v++)for(let u=0;u<5;u++){const x=x0+(x1-x0)*(i+(u+.5)/5)/n,y=y0+(y1-y0)*(j+(v+.5)/5)/n,c=Math.min(R-1,Math.max(0,y/RCS|0))*R+Math.min(R-1,Math.max(0,x/RCS|0));
if(cellCl[c]===3||cellSl[c]>.25||P.some(p=>Math.hypot(p.x-x,p.y-y)<(p===X?500:200)))continue;const e=el(x,y);if(e>h){h=e;b=[Math.round(x),Math.round(y)]}}if(b)O.push(b)}return O}
/* The best site in each phase for a rebro with radios R, for stations D to reach the control of net without station X (if any).
   It stays where it is from one phase to the next while that still works. Returns {phase id: [x, y]}, or null. */
function* pfSites(net,D,X,Rs){const at={},W=pfCopy();let N,last=null,any=false;pfIn(W,()=>{if(X)byId(X).off=true;N=pfRebro('?',0,Rs,Object.fromEntries(phases.map(p=>[p.id,[0,0]]))).id});
const score=(t,xy)=>pfIn(W,()=>{const s=byId(N);for(const p of phases)s.pos[p.id]=xy;const V=pcEval(t,net).nets[net];let v=0,all=true;for(const id of D){const r=V&&V.rows.find(r=>r.id===id);if(r&&r.q===2)v+=1+r.p;else{all=false;if(r&&r.q)v+=.3}}return{v,all}});
for(let i=0;i<phases.length;i++){const a=phT(i),z=i<phases.length-1?phT(i+1):Infinity;let S=null,m=1e9;for(const x of PC.steps)if(x.t>=a&&x.t<z){const k=Object.values(x.state).filter(s=>PC_ST[s]).length;if(k<=m){m=k;S=x}}
const pid=phases[i].id;if(!S){at[pid]=last;continue}if(last&&score(S.t,last).all){at[pid]=last;continue}
const pos=id=>pbAt(byId(id),S.t),c=S.nets[net]&&S.nets[net].ctl,xp=X?pos(X):null,P=[...new Set([...D,...(c?[c]:[])])].filter(byId).map(pos);if(xp)P.push(xp);let b=null,bv=0;
for(const xy of pfSpots(P,xp)){const{v}=score(S.t,xy);if(v>bv){bv=v;b=xy}yield}if(b){last=b;any=true}at[pid]=last}
if(!any)return null;const first=phases.map(p=>at[p.id]).find(Boolean);for(const p of phases)at[p.id]=at[p.id]||first;return at}

/* ---------- the fixes for each kind of problem ---------- */
const pfTop=()=>Math.max(...String(set.steps).split(/[\s,;]+/).map(Number).filter(v=>v>0),0);
// Every change worth trying for problem p, simplest first: {n (the button), say, mut, own}. Rebro sites are searched for on the way.
function* pfIdeas(p){
if(p.q===2&&p.rids){const seen=new Set();for(const id of p.rids){const o=radioOf(id),r=o&&o.r,n=r&&r.nid&&netPlan.find(q=>q.id===r.nid),from=r&&r.sn,to=from==='main'?'alt':from==='alt'?'main':'';if(!n||!to||n.f[to]==null||seen.has(n.id+from))continue;seen.add(n.id+from);
yield{n:`Move ${n.name} to ${SNL[to]}`,say:`Every station on ${SNL[from]} changes to ${n.f[to]} MHz.`,mut:()=>{for(const s of st)for(const r of s.radios)if(r.nid===n.id&&r.sn===from)r.sn=to}}}return}
if(p.kind==='trk'){yield{n:'Assign trunk frequencies',say:'Gives every trunk link that isn\'t locked a new pair from your lists.',mut:()=>{trAssign()}};return}
if(p.q===3){const X=byId(p.id);if(X.role!=='rebro')return;const net=p.net,at=yield*pfSites(net,p.D,X.id,X.radios);if(at)yield pfAdd(pfName(X.name),X.up,X.radios,at);return}
if(p.q>1||p.trunk)return;
// a gap: more power, then a rebro between the member's frequency and control's
const s=byId(p.id),x=PC.steps[p.g.wi],V=x&&x.nets[p.net],c=V&&byId(V.ctl),on=r=>r.net===p.net&&!isTr(r.band);if(!s||!c)return;const top=pfTop(),up=L=>L.filter(o=>o.r.p<top),mine=s.radios.filter(on).map(r=>({s,r})),far=pcFS().filter(q=>q!==s&&(q===c||q.role==='rebro')).flatMap(q=>q.radios.filter(on).map(r=>({s:q,r})));
const pw=L=>{const ids=L.map(o=>o.r.id),nm=[...new Set(L.map(o=>o.s.name))];return{n:`Raise ${nm.length>2?`${nm.length} stations`:pkAnd(nm)} to ${top} W on ${p.net}`,say:`${nm.length>2?`These are ${pkAnd(nm)}. `:''}More power is easier for the enemy to hear.`,mut:()=>{for(const q of st)for(const r of q.radios)if(ids.includes(r.id))r.p=top}}};
const a=up(mine),b=up([...mine,...far.filter(o=>o.s===c)]),d=up([...mine,...far]);if(a.length)yield pw(a);if(b.length>a.length)yield pw(b);if(d.length>b.length)yield pw(d);
if(!p.G.some(g=>g.atHalt))return;const m=mine[0].r,k=c.radios.find(r=>on(r)&&r.band===m.band&&Math.abs(r.f-m.f)>=.0125);if(!k)return;
const T=[k,m].map(r=>({...r,bw:360,g:r.bw<360?BANDS[r.band].g:r.g,h:set.rbMast,om:undefined})),at=yield*pfSites(p.net,[p.id],0,T);if(at)yield pfAdd(pfName(p.net),c.id,T,at)}
function pfAdd(name,up,Rs,at){const P=[...new Set(phases.map(p=>at[p.id].join()))].length,[x,y]=at[ph],own=nid;Rs=JSON.parse(JSON.stringify(Rs));
return{n:`Add ${name}`,say:`At ${gr(x,y)}${P>1?` in ${(phases.find(p=>p.id===ph)||{}).name||'this phase'}. It moves to stay in reach in later phases`:', for the whole plan'}.`,own,mut:()=>{pfRebro(name,up,Rs,at)}}}
// Up to two fixes that work, as {n, say, does, mut}.
function* pfSearch(p){const B=prAll(),O=[],G=pfIdeas(p);for(;;){const v=G.next();if(v.done)break;yield;if(!v.value)continue;const A=yield*pfTry(v.value.mut),does=pfJudge(p,B,A,v.value.own);if(does){O.push({...v.value,does});if(O.length>1||p.q<2&&does==='Clears it.')break}}return O}
// What to say when there is nothing to offer.
function pfNone(p){if(p.kind==='trk'&&trList(radioBand(p.A,p.B)).length<2)return'Enter the frequencies you have been given in Trunk, and the planner can assign them.';
if(p.q===2&&p.kind!=='trk')return p.rids?(pfIdeas(p).next().done?'These nets have no Alt to move to.':'Moving a net between Main and Alt doesn\'t clear this, or causes another problem.')+' Choose another frequency in Nets.':'Change its radios on the station\'s page.';
if(p.trunk)return'Use Link check in Trunk to find the mast heights or the relay it needs.';
if(p.q===3&&(byId(p.id)||{}).role!=='rebro')return'The planner can\'t choose this one for you.';
if(p.q<2&&!p.G.some(g=>g.atHalt))return'This happens only during a move. Change when stations move, or how, on their pages.';
return'The planner found no single change that clears this. Try Station siting or Rebro in Analyse.'}
const radioBand=(a,b)=>{const l=trunkLinks().find(l=>[l.A.site.id,l.B.site.id].sort().join()===[a,b].sort().join());return l?l.A.band:'tb4'};

/* ---------- in the Problems list ---------- */
// Look for fixes for the open problem, unless that has been done for the plan as it is.
function pfWant(P){const p=PC.busy||!PC.steps.length?null:P.find(p=>p.k===TL.sel),key=p?p.k+'\n'+PC.sig:'';if(!p||key===PF.key)return;PF.key=key;PF.list=[];PF.hint='';PF.busy=true;pfLoop(p,++PF.run,PC.sig)}
async function pfLoop(p,run,sig){const live=()=>run===PF.run&&PC.sig===sig&&!PC.busy&&TL.sel===p.k;
try{const G=pfSearch(p);let v={};while(!v.done){while(PC.hold)await new Promise(r=>setTimeout(r,50));if(!live()){if(run===PF.run){PF.key='';PF.busy=false}return}const t0=performance.now();while(!v.done&&performance.now()-t0<14)v=G.next();await new Promise(r=>setTimeout(r,4))}if(run!==PF.run)return;PF.list=v.value;PF.hint=v.value.length?'':pfNone(p)}
catch(e){console.warn(e);if(run===PF.run)PF.hint='Could not look for a fix.'}if(run===PF.run){PF.busy=false;tlRender()}}
function pfHtml(p){if(PF.key!==p.k+'\n'+PC.sig)return PC.busy?'<p class="note">Updating…</p>':'';if(PF.busy)return'<p class="note" role="status">Looking for a fix the planner can make…</p>';
return PF.list.map((f,i)=>`<div class="prfix"><button class="btn pri" data-prf="${i}" data-k="f${i}">${esc(f.n)}</button><p class="note">${esc(f.does)} ${esc(f.say)}</p></div>`).join('')||`<p class="note">${esc(PF.hint)}</p>`}
function pfApply(i){const f=PF.list[i];if(!f||PC.busy||PF.key!==TL.sel+'\n'+PC.sig)return;PF.run++;PF.key='';PF.list=[];TL.sel='';PF.msg=f.n.replace(/^\w+/,w=>({Move:'Moved',Assign:'Assigned',Raise:'Raised',Add:'Added'}[w]||w))+'.';ngDo(f.mut);tlRender()}
function pfUndo(){PF.msg='';ngUndo();tlRender()}
// The line at the top after a fix, with Undo until the plan is changed some other way.
const pfDone=()=>{if(PF.msg&&!ngCanUndo())PF.msg='';return PF.msg?`<div class="prdone" role="status"><span>${esc(PF.msg)}</span><button class="btn sm" data-prun="1" data-k="undo">Undo</button></div>`:''};
