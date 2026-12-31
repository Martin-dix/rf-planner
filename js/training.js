/* RF coverage planner: Training (the Training section). A scenario (js/scenarios.js) is a ready-made plan with a job to do. It is
   worked with the normal tools, then marked with the planner's own calculations, so any plan that works earns marks.
   The exercise is kept apart from your own plan: it is saved under its own key and the page is reloaded to go in and out, so your
   plan comes back exactly as you left it. */
const TR_KEY='rfplanner.training',TR_PLAN='rfplanner.training.plan',TR_BEST='rfplanner.trainbest';
const TR_PASS=70,TR_HINT=5,TR_SPEED=30,TR_SETUP=30;
const TR_LEVELS=[['bg','Battlegroup','up to 2 rebros, no trunk assets'],['bde','Brigade','up to 8 rebros and 6 trunk nodes'],['div','Division','up to 8 rebros and 8 trunk nodes']];
const trBy=id=>TR_LIST.find(s=>s.id===id);
let TR_S=TR_LIST[0];
const trKm=S=>S.km||50;
const trSet=(S,keep={})=>({...S0,areaKm:trKm(S),clut:0,esens:S.dfS||-104,pbTz:0,pbSpd:TR_SPEED,pbU:1,pbSet:TR_SETUP,...(S.trf?{trf:{tb4:S.trf.slice()},trr:{tb4:{rx:80,tx:20}}}:{}),...(keep.layer?{layer:keep.layer}:{}),...(keep.grid?{grid:keep.grid}:{}),...(keep.syms?{syms:keep.syms}:{})});

/* ---------- building the plan ---------- */
const trN=S=>S.phases.length;
// a position for every phase: the last one given carries on
const trAt=(S,at)=>Object.fromEntries(S.phases.map((p,i)=>[i+1,(at[i]||at[at.length-1]).slice()]));
// one radio: [net name, sub-net, extras] or ['tb4', extras] for a trunk radio
function trRadio(S,sid,i,spec){const id=sid*10+i;if(spec[0]==='tb4'){const b=BANDS.tb4;return{id,net:'Trunk',band:'tb4',f:b.f,p:b.p,g:b.g,s:b.s,h:15,az:0,aim:0,bw:b.bw,fb:20,...(spec[1]||{})}}
const n=S.nets.findIndex(n=>n[0]===spec[0]),sn=spec[1]||'main';return{id,net:spec[0],nid:n+1,sn,band:'vhf',f:S.nets[n][1][sn],p:S.power||5,g:0,s:-116,h:8,az:0,aim:0,bw:360,fb:20,...(spec[2]||{})}}
function trSite(S,d){const pos=trAt(S,d.at);return{id:d.id,name:d.name,role:d.role,x:pos[1][0],y:pos[1][1],up:d.up||0,pos,route:{},radios:d.radios?d.radios.map(r=>({...r})):d.r.map((r,i)=>trRadio(S,d.id,i,r))}}
const trEnemy=S=>[...(S.df||[]).map((p,i)=>({id:60+i,name:'DF '+(i+1),role:'df',x:p[0],y:p[1],up:0,pos:trAt(S,[p]),route:{},radios:[{id:600+i*10,net:'DF',band:'vhf',f:50,p:50,g:3,s:S.dfS||-104,h:10,az:0,aim:0,bw:360,fb:20}]})),
...(S.jam||[]).map((j,i)=>({id:70+i,name:'Jammer'+(i?' '+(i+1):''),role:'jam',x:j.at[0],y:j.at[1],up:0,pos:trAt(S,[j.at]),route:{},radios:[{id:700+i*10,net:'Jammer',band:'vhf',f:50,p:j.p,g:6,s:-116,h:8,az:0,aim:0,bw:360,fb:20}]}))];
// The scenario as a plan, before the trainee has done anything. Assets (stations still to be placed) are not in it.
function trStart(S,keep){const L=S.st.filter(d=>!d.asset).map(d=>trSite(S,d));
for(const[a,b]of S.links||[])trPair(L,a,b);
return{v:4,name:S.name,set:trSet(S,keep),mode:'cov',pick:{},sel:L[0]?L[0].id:0,ph:1,pnid:trN(S)+1,AO:{lat:51.22,lon:-1.85,name:'Salisbury Plain',...(S.area||{})},nnid:S.nets.length+1,
netPlan:S.netPlan?S.netPlan.map(n=>({...n,f:{...n.f}})):S.nets.map(([name,f],i)=>({id:i+1,name,band:'vhf',f:{...f}})),phases:S.phases.map(([name,h],i)=>({id:i+1,name,t:h*3600e3})),st:[...L,...trEnemy(S)]}}
// link a free trunk radio at station a to one at station b
function trPair(L,a,b){const free=id=>{const s=L.find(s=>s.id===id);return s&&s.radios.find(r=>r.band==='tb4'&&!r.lk)};const p=free(a),q=free(b);if(p&&q){p.lk=q.id;p.lo=1;q.lk=p.id;p.aim=b;q.aim=a}}
const trSpareSite=(S,role,id,name,at)=>trSite(S,{id,name,role,at:at||[[0,0]],r:S.spare[role].r,up:S.st[0].id});
/* The same plan with an answer filled in (the example solutions and the tests use this; a made scenario's example is a whole plan):
   {asset:{id:at}, move:{id:at}, spare:[{role, at}], sn:{id:{net:sub-net}}, pow:{id:watts}, freq:{net:{main:f}}, links:[[a, b]],
   unlink:[ids], sc:[ids], dep:{id:{phase:ms}}}. A position is [x, y] (from the first phase it can change) or a list, one per phase.
   Spare stations are numbered 200, 201 and so on. */
function trAnswer(S,a={},keep){if(a.plan)return{...JSON.parse(JSON.stringify(a.plan)),set:trSet(S,keep)};const o=trStart(S,keep),N=trN(S),get=id=>o.st.find(s=>s.id===id),many=v=>Array.isArray(v[0]);
const set1=(s,v,phs)=>{phs.forEach((k,i)=>{s.pos[k]=(many(v)?v[Math.min(i,v.length-1)]:v).slice()})};
for(const id in a.asset||{}){const d=S.st.find(d=>d.id===+id),s=trSite(S,d);set1(s,a.asset[id],d.move);o.st.push(s)}
for(const id in a.move||{}){const d=S.st.find(d=>d.id===+id);set1(get(+id),a.move[id],d.move)}
(a.spare||[]).forEach((q,i)=>{let n=1;const label=q.role==='rebro'?'Rebro ':'Node ';while(o.st.some(s=>s.name===label+n))n++;const s=trSpareSite(S,q.role,200+i,label+n,[[0,0]]);set1(s,q.at,S.phases.map((p,k)=>k+1));o.st.push(s)});
for(const s of o.st){const w=a.sn&&a.sn[s.id];if(w)for(const r of s.radios)if(w[r.net]){r.sn=w[r.net];const n=o.netPlan.find(n=>n.id===r.nid);r.f=n.f[r.sn]}
if(a.pow&&a.pow[s.id])for(const r of s.radios)if(r.band!=='tb4')r.p=a.pow[s.id];if(a.dep&&a.dep[s.id])s.mv=Object.fromEntries(Object.entries(a.dep[s.id]).map(([k,v])=>[k,{dep:v}]))}
for(const net in a.freq||{}){const n=o.netPlan.find(n=>n.name===net);Object.assign(n.f,a.freq[net]);for(const s of o.st)for(const r of s.radios)if(r.nid===n.id)r.f=n.f[r.sn]}
for(const id of a.unlink||[])for(const r of get(id).radios)if(r.lk){for(const s of o.st)for(const q of s.radios)if(q.id===r.lk){delete q.lk;delete q.lo}delete r.lk;delete r.lo}
for(const[x,y]of a.links||[])trPair(o.st,x,y);
if(a.sc)for(const id of a.sc){const s=get(id);s.sc={nets:s.radios.filter(r=>r.band!=='tb4').map(r=>r.id),to:a.sc.filter(x=>x!==id)}}
o.ph=Math.min(N,o.ph);return o}

/* ---------- marking ---------- */
/* The plan as it will be marked: the scenario, with only the trainee's own choices taken from the plan on screen (where the movable
   and spare stations go, sub-nets and frequencies, power, mast heights, trunk links, satcom and timings). Power and masts over the
   limit are marked at the limit. */
function trWorld(S){const base=trStart(S),lim={mast:false,power:false,speed:false,bearers:false},N=trN(S),mine=new Map(st.map(s=>[s.id,s])),maxH=S.mast||10,maxP=S.power||5,key=k=>phases[k-1]?phases[k-1].id:k;
const radio=(d,u)=>{if(!u)return d;const trunk=d.band==='tb4',h=+u.h||d.h,p=+u.p||d.p,top=trunk?20:(d.top||maxH),pm=trunk?d.p:(d.pmax||maxP);if(h>top+1e-9)lim.mast=true;if(p>pm+1e-9)lim.power=true;
return{...d,h:Math.min(top,h),p:Math.min(pm,p),...(trunk?{f:+u.f||d.f,...(u.lk?{lk:u.lk,...(u.lo?{lo:1}:{})}:{lk:0})}:{sn:d.nid&&u.sn&&base.netPlan[d.nid-1].f[u.sn]!=null?u.sn:d.sn})}};
let bearers=0;const sc=(s,u)=>{if(!S.bearers||!u||!u.sc||(S.scAt&&!S.scAt.includes(s.id)))return;if(++bearers>S.bearers){lim.bearers=true;return}s.sc={nets:(u.sc.nets||[]).slice(),to:(u.sc.to||[]).slice(),...(u.sc.rb?{rb:1}:{})}};
const take=(s,u,move)=>{for(const k of move||[])if(u.pos[key(k)])s.pos[k]=u.pos[key(k)].slice();s.radios=s.radios.map((d,i)=>radio(d,u.radios[i]));if(u.mv){s.mv={};for(let k=2;k<=N;k++)if(u.mv[key(k)])s.mv[k]={...u.mv[key(k)]}}if(u.route)for(let k=2;k<=N;k++)if(u.route[key(k)]){s.route[k]=u.route[key(k)]}sc(s,u);if(u.off&&!(S.lost&&S.lost.ids.includes(s.id))&&!(S.spare&&S.spare[s.role]&&S.spare[s.role].from>1&&!S.st.some(d=>d.id===s.id)))s.off=true};
const L=[];for(const d of S.st){const u=mine.get(d.id);if(d.asset&&(!u||u.off))continue;const s=trSite(S,d);s.radios.forEach((r,i)=>{const o=d.radios?d.radios[i]:(d.r[i]&&d.r[i][2])||{};if(o.p>maxP)r.pmax=o.p;if(o.h>maxH)r.top=o.h});
const b=base.st.find(q=>q.id===d.id);if(b)s.radios.forEach((r,i)=>{if(b.radios[i].lk){r.lk=b.radios[i].lk;r.lo=b.radios[i].lo}});if(u)take(s,u,d.move);L.push(s)}
const used={rebro:0,trunk:0};for(const u of st){if(!S.spare||!S.spare[u.role]||(u.off&&!(S.spare[u.role].from>1))||S.st.some(d=>d.id===u.id))continue;if(used[u.role]>=S.spare[u.role].n)continue;used[u.role]++;
const s=trSpareSite(S,u.role,u.id,u.name);s.radios.forEach((r,i)=>r.id=u.radios[i]?u.radios[i].id:r.id);take(s,u,S.phases.map((p,k)=>k+1));L.push(s)}
const np=base.netPlan.map(n=>{const u=netPlan.find(q=>q.id===n.id),f={...n.f};if(S.freqs&&u)for(const k in f)if(S.freqs.some(a=>Math.abs(a-u.f[k])<1e-6))f[k]=+u.f[k];return{...n,f}});
return{S,st:L,enemy:trEnemy(S),netPlan:np,lim,used,bearers}}
// Marks the plan as it stands.
function trMark(hinted,S=TR_S){syncPos();const W=trWorld(S),keep={st,set,netPlan,MSET,phases,pb:PB.on,ph};
const N=trN(S);
try{set=trSet(S);MSET='auto';netPlan=W.netPlan;PB.on=false;
phases=S.phases.map(([name,h],i)=>({id:i+1,name,t:keep.phases[i]&&isFinite(keep.phases[i].t)?keep.phases[i].t:h*3600e3}));
st=W.st;ph=1;for(const s of st){s.x=s.pos[1][0];s.y=s.pos[1][1]}syncNets();syncLinks();
// a drive faster than planned doesn't count, so it is timed at the planned speed
for(const s of W.st)for(let i=1;i<N;i++){const c=pbSched(s,i);if(c&&c.v*3.6>TR_SPEED+.5){W.lim.speed=true;if(s.mv&&s.mv[i+1]){delete s.mv[i+1].spd;delete s.mv[i+1].arr}}}
const C=trCalc(W),goals=S.mark?S.mark(C):S.marks.map(m=>trGoal(C,m)),extra=S.limit?S.limit(C):[];
// limits: everything the scenario limits has to be kept, and the job attempted
const bad=Object.values(W.lim).filter(Boolean).length+extra.filter(x=>!x.ok).length,limits=Math.max(0,10-bad*4);
const notes=goals.flatMap(g=>g.notes);
if(W.lim.mast)notes.push({k:'weak',t:'A mast was over the limit',d:'It was marked at the limit.',n:'keep to the mast limit.'});
if(W.lim.power)notes.push({k:'weak',t:'A radio was over the power limit',d:'It was marked at the limit.',n:'keep to the power limit.'});
if(W.lim.speed)notes.push({k:'weak',t:'A move was faster than planned',d:`It was timed at ${TR_SPEED} km/h.`,n:'plan the move at the set speed.'});
if(W.lim.bearers)notes.push({k:'weak',t:'Too many satcom bearers',d:`Only ${S.bearers} were counted.`,n:'use only what you have.'});
for(const x of extra)if(!x.ok)notes.push({k:'weak',t:x.t,d:x.d||'',n:x.n});
if(hinted)notes.push({k:'weak',t:`You used the hint (${TR_HINT} marks)`,d:'',n:null});
const score=Math.max(0,goals.reduce((a,g)=>a+g.got,0)+limits-(hinted?TR_HINT:0));
return{score,pass:score>=(S.pass||TR_PASS),parts:[...goals.map(g=>[g.n,g.got,g.max]),['Limits',limits,10]],notes,hinted:!!hinted,
used:[...S.st.filter(d=>d.asset).map(d=>[d.name,W.st.some(s=>s.id===d.id)?1:0,1]),...Object.keys(S.spare||{}).map(k=>[k==='rebro'?'Rebros':'Trunk nodes',W.used[k],S.spare[k].n]),...(S.bearers?[['Satcom bearers',Math.min(W.bearers,S.bearers),S.bearers]]:[])]}}
finally{st=keep.st;set=keep.set;netPlan=keep.netPlan;MSET=keep.MSET;phases=keep.phases;PB.on=keep.pb;ph=keep.ph}}

/* The calculations a scenario's marking is made from (called with the marked plan in place). k is a phase number from 1. */
function trCalc(W){const S=W.S,byS=id=>W.st.find(s=>s.id===id),nm=id=>{const s=byS(id),d=S.st.find(d=>d.id===id);return s?s.name:d?d.name:'?'};
const lost=(id,k)=>{if(S.lost&&k>=S.lost.phase&&S.lost.ids.includes(id))return true;const s=byS(id);return!!(s&&!S.st.some(d=>d.id===id)&&S.spare&&S.spare[s.role]&&S.spare[s.role].from>k)};
const here=(s,k)=>({...s,x:s.pos[k][0],y:s.pos[k][1]});
const present=(k,without=[])=>W.st.filter(s=>!s.off&&!lost(s.id,k)&&!without.includes(s.id)).map(s=>here(s,k));
const jammers=k=>(S.jam||[]).map((j,i)=>({j,s:W.enemy.find(e=>e.id===70+i)})).filter(x=>k>=(x.j.from||1)).map(x=>ent(x.s,x.s.radios[0]));
// is B's reception of A swamped by a jammer
const jammed=(A,B,J)=>J.some(j=>{const L=ploss(A.x,A.y,A.h,B.x,B.y,B.h,A.f,set.k),sig=dBm(A.p)+A.g+B.g-set.sys-L,jm=dBm(j.p)+j.g+B.g-set.sys-ploss(j.x,j.y,j.h,B.x,B.y,B.h,A.f,set.k);return jm-sig>set.js});
const linkOf=(k,J)=>(a,b)=>{const A=ent(a.s,a.r),B=ent(b.s,b.r);if(J.length&&(jammed(A,B,J)||jammed(B,A,J)))return null;const m=linkM(A,B),sg=LSG;return{p:prob(m,A.f,sg),m,sg}};
// every member's chance of reaching control on a net: [{id, q (2 good, 1 possible, 0 none), p}]
const reach=(k,net,ctl,members,without)=>{const Sx=present(k,without),c=Sx.find(s=>s.id===ctl),keep=st;st=Sx;
try{const rows=c?netReach(net,c,Sx,linkOf(k,jammers(k)),null).rows:[];return members.map(id=>{const r=rows.find(r=>r.s.id===id);return{id,q:r&&r.ok?(r.good?2:1):0,p:r&&r.ok?r.p:0}})}finally{st=keep}};
// how many DF sites hear a station, and the fix that gives them
const df=(id,k)=>{const s=byS(id);if(!s)return null;const h=here(s,k),hear=[];for(const d of W.enemy.filter(e=>e.role==='df')){const D=ent(d,d.radios[0]);if(h.radios.some(r=>{if(isTr(r.band))return false;const e=ent(h,r),rx=dBm(e.p)+e.g+D.g-set.sys-ploss(e.x,e.y,e.h,D.x,D.y,D.h,e.f,set.k);return rx-D.s-noiseD(e.f)>=0}))hear.push(D)}
return{n:hear.length,fix:hear.length>1?fixEll(h.x,h.y,hear):null}};
// frequency clashes in a phase: a Map of key -> what clashes
const clashes=k=>{const O=new Map(),Sx=present(k).filter(fr),keep=st;st=Sx;
try{for(const s of Sx)for(const c of fqSite(s)){if(isTr(c.A.band)||c.A.net===c.B.net&&Math.abs(c.A.f-c.B.f)<.0125)continue;const x=rk(c.A),y=rk(c.B);
O.set(`${s.id}|${[x,y].sort().join('|')}`,`${s.name}: ${c.k==='sep'?`${x} (${c.A.f}) and ${y} (${c.B.f}) are too close`:c.k==='har'?`a harmonic of ${x} lands on ${y}`:`${x} and ${y} together interfere with ${rk(c.C)}`}`)}
const R=Sx.flatMap(s=>s.radios.filter(r=>!isTr(r.band)).map(r=>({s,r})));for(const x of R)for(const y of R)if(x.s.id<y.s.id&&x.r.net<y.r.net&&Math.abs(x.r.f-y.r.f)<set.chW/1000&&fqHear(ent(x.s,x.r),ent(y.s,y.r))[0]>=0)O.set(`share|${x.r.net}|${y.r.net}`,`${x.r.net} and ${y.r.net} share ${x.r.f} MHz within range of each other`)}finally{st=keep}return O};
// trunk: the links that are good between stations, at a time or in a phase
const tmemo=new Map();
const trunkGood=(A,q,B,r)=>{const k=[q.id,r.id,A.x,A.y,B.x,B.y,q.h,r.h,q.f,r.f].join();let v=tmemo.get(k);if(v===undefined){const e=(s,x,o)=>({...ent(s,x),az:trueBrg(s.x,s.y,o.x,o.y)});v=tlinkEval(e(A,q,B),e(B,r,A),q.h,r.h).good;tmemo.set(k,v)}return v};
const trunkEdges=Sx=>{const E=[];for(const A of Sx)for(const q of A.radios){if(q.band!=='tb4'||!q.lk)continue;for(const B of Sx)if(B!==A)for(const r of B.radios)if(r.id===q.lk&&r.lk===q.id&&q.id<r.id&&trunkGood(A,q,B,r))E.push([A.id,B.id])}return E};
const path=(E,a,b)=>{const seen=new Set([a]),Q=[a];while(Q.length){const u=Q.shift();if(u===b)return true;for(const[x,y]of E){const v=x===u?y:y===u?x:0;if(v&&!seen.has(v)){seen.add(v);Q.push(v)}}}return false};
const trunk=(k,a,b,without=[])=>{const Sx=present(k,without);return Sx.some(s=>s.id===a)&&Sx.some(s=>s.id===b)&&path(trunkEdges(Sx),a,b)};
// trunk frequencies against the planner's own rules: links with a problem, and links in all
// dishes are pointed at their far ends first, as the planner keeps them
const trunkFreq=()=>{const keep=st,x=W.st.map(s=>here(s,trN(S)));for(const s of x)s.radios=s.radios.map(q=>{const far=q.lk&&x.find(o=>o!==s&&o.radios.some(r=>r.id===q.lk));return far?{...q,az:trueBrg(s.x,s.y,far.x,far.y)}:q});st=x;try{const L=trCheck(null);return{n:L.length,bad:L.filter(r=>r.why).length}}finally{st=keep}};
const moved=(id,k)=>{const s=byS(id),d=S.st.find(d=>d.id===id);if(!s)return false;const b=trAt(S,d.at)[k];return Math.hypot(s.pos[k][0]-b[0],s.pos[k][1]-b[1])>500};
// the same as reach, at a time: stations are where their moves put them, and a satcom bearer on the move is down
const reachAt=(t,net,ctl,members)=>{let k=1;for(let i=1;i<trN(S);i++)if(t>=phT(i))k=i+1;
const Sx=W.st.filter(s=>!s.off&&!lost(s.id,k)).map(s=>{const a=pbAt(s,t);return{...s,x:a.x,y:a.y}}),c=Sx.find(s=>s.id===ctl),keep=st;st=Sx;
try{const rows=c?netReach(net,c,Sx,linkOf(k,jammers(k)),t).rows:[];return members.map(id=>{const r=rows.find(r=>r.s.id===id);return{id,q:r&&r.ok?(r.good?2:1):0}})}finally{st=keep}};
// has the trainee changed anything at all
const changed=()=>{const sig=L=>JSON.stringify(L.filter(s=>!ROLES[s.role].e).map(s=>[s.id,Object.values(s.pos).map(p=>p.map(v=>Math.round(v/100))),s.radios.map(r=>[r.f,r.p,r.h,r.lk||0]),s.mv||0,s.sc||0]));return sig(W.st)!==sig(trStart(S).st)};
return{W,S,byS,nm,present,lost,reach,reachAt,df,clashes,trunk,trunkEdges,path,trunkFreq,moved,changed}}

/* ---------- the marks a scenario is built from. Each gives {n, got, max, notes} ---------- */
const trNote=(k,t,d='',n=null)=>({k,t,d,n});
/* HQs and units linked to control: list of {k, net, ctl, ids, where}. A good link scores in full, a possible one two fifths. */
function gLinks(C,name,max,list,advice){let got=0,n=0;const notes=[];for(const L of list){const R=C.reach(L.k,L.net,L.ctl,L.ids,L.without),bad=R.filter(r=>r.q<2),where=L.where?` ${L.where}`:'';
for(const r of R){n++;got+=r.q===2?1:r.q===1?.4:0}
if(bad.length<=3)for(const r of bad)notes.push(trNote(r.q?'weak':'bad',`${C.nm(r.id)} ${r.q?'is weak on':'has no'} ${L.net}${where}`,r.q?`${Math.round(r.p*100)}% chance. Good needs 90%.`:'No route that is even possible.',advice));
else notes.push(trNote('bad',`${bad.length} stations are without a good link on ${L.net}${where}`,bad.map(r=>C.nm(r.id)).join(', ')+'.',advice));
if(!bad.length)notes.push(trNote('good',`Every station has a good link on ${L.net}${where}`))}
return{n:name,max,got:n?Math.floor(max*got/n+1e-9):0,notes}}
/* Stations DF mustn't fix: list of {id, k, allow (DF sites that may hear it, 1 unless said), where}. */
function gHidden(C,name,max,list){let got=0;const notes=[];for(const L of list){const x=C.df(L.id,L.k),allow=L.allow===undefined?1:L.allow,where=L.where?` ${L.where}`:'';
if(!x)continue;if(x.n<=allow){got++;notes.push(trNote('good',x.n?`Only one DF site hears ${C.nm(L.id)}${where}`:`No DF site hears ${C.nm(L.id)}${where}`,x.n?'A bearing, but no fix.':''))}
else notes.push(trNote('bad',x.n>1?`Both DF sites can hear ${C.nm(L.id)}${where}`:`A DF site can hear ${C.nm(L.id)}${where}`,x.fix?`They can fix it to an area of ${km(x.fix.A)} × ${km(x.fix.B)}.`:'That gives the enemy a bearing on it.',allow?'use ground that hides it from one of them, or less power.':'put it on ground that hides it, or use less power.'))}
return{n:name,max,got:list.length?Math.floor(max*got/list.length+1e-9):0,notes}}
/* No frequency clashes in the phases given. Half marks for clearing some of them. */
function gClash(C,name,max,ks,start){const O=new Map();for(const k of ks)for(const[a,b]of C.clashes(k))O.set(a,b);const notes=[...O.values()].slice(0,4).map(t=>trNote('bad','Frequency clash',t+'.','move one of the nets to another of your frequencies, well away from the others.'));
if(!O.size)notes.push(trNote('good','No frequency clashes'));return{n:name,max,got:!O.size?max:O.size<start?Math.floor(max/4):0,notes}}
/* Still linked after losing any one rebro: list as for gLinks. */
function gSpare(C,name,max,list){const relays=C.W.st.filter(s=>s.role==='rebro');let ok=0,n=0;const hurt=new Map();
for(const L of list){const R=C.reach(L.k,L.net,L.ctl,L.ids),X=relays.map(x=>[x,C.reach(L.k,L.net,L.ctl,L.ids,[x.id])]);
R.forEach((r,i)=>{n++;const bad=X.filter(([x,Y])=>Y[i].q<2);if(r.q===2&&!bad.length)ok++;else if(r.q===2)for(const[x]of bad){if(!hurt.has(x.id))hurt.set(x.id,new Set());hurt.get(x.id).add(r.id)}})}
const notes=[...hurt].map(([x,ids])=>trNote('bad',`Losing ${C.nm(x)} cuts off ${[...ids].map(C.nm).join(', ')}`,'','give them a second way through, with another rebro.'));
if(n&&ok===n)notes.push(trNote('good','Losing any one rebro cuts nobody off'));return{n:name,max,got:n?Math.floor(max*ok/n+1e-9):0,notes}}
/* Trunk connections: pairs [a, b] in each phase given. */
function gTrunk(C,name,max,ks,pairs,advice,where){let ok=0;const notes=[];for(const k of ks){const bad=pairs.filter(([a,b])=>!C.trunk(k,a,b));ok+=pairs.length-bad.length;const w=where?` ${where[k]||''}`:'';
for(const[a,b]of bad)notes.push(trNote('bad',`No trunk path from ${C.nm(a)} to ${C.nm(b)}${w}`,'',advice));if(!bad.length)notes.push(trNote('good',`Trunk paths all work${w}`))}
return{n:name,max,got:Math.floor(max*ok/(ks.length*pairs.length)+1e-9),notes}}
/* The trunk connections survive the loss of any one trunk node or HQ in between. */
function gTrunkSpare(C,name,max,k,pairs){const nodes=C.present(k).filter(s=>s.radios.some(r=>r.band==='tb4'));let ok=0;const hurt=new Map();
for(const[a,b]of pairs){if(!C.trunk(k,a,b))continue;const bad=nodes.filter(x=>x.id!==a&&x.id!==b&&!C.trunk(k,a,b,[x.id]));if(!bad.length)ok++;else for(const x of bad){if(!hurt.has(x.id))hurt.set(x.id,[]);hurt.get(x.id).push(b)}}
const notes=[...hurt].map(([x,ids])=>trNote('bad',`Losing ${C.nm(x)} cuts off ${ids.map(C.nm).join(', ')}`,'','add a second route that goes a different way.'));
if(ok===pairs.length)notes.push(trNote('good','Losing any one node cuts nobody off'));return{n:name,max,got:Math.floor(max*ok/pairs.length+1e-9),notes}}
/* Trunk frequencies assigned by the planner's rules. */
function gTrunkFreq(C,name,max){const x=C.trunkFreq();return{n:name,max,got:x.n&&!x.bad?max:0,notes:[x.n&&!x.bad?trNote('good','Trunk frequencies keep the separation rules'):trNote('weak',x.n?`${x.bad} trunk link${x.bad===1?'':'s'} break the frequency rules`:'No trunk links to give frequencies','','use Trunk › Assign frequencies once your links are made.')]}}
/* Share of the time, from the first phase to the end of the last move, that each unit is on the net from control. A list of
   {net, ctl, ids (units), any (true: one of ids being on is enough), name}. */
function gCover(C,name,max,list,advice){let got=0,n=0;const notes=[],W=C.W;let a=phT(0),b=phT(trN(C.S)-1);for(const s of W.st)for(let i=1;i<trN(C.S);i++){const c=pbSched(s,i);if(c)b=Math.max(b,c.end)}b+=30*60e3;
for(const L of list){const off=new Map();for(let t=a;t<=b;t+=10*60e3){const R=C.reachAt(t,L.net,L.ctl,L.ids);if(L.any){if(!R.some(r=>r.q===2)){const q=off.get(0)||{m:0,t};q.m+=10;off.set(0,q)}}
else for(const r of R){n++;got+=r.q===2?1:r.q===1?.4:0;if(r.q<2){const q=off.get(r.id)||{m:0,t};q.m+=10;off.set(r.id,q)}}}
// where any one of them will do, it is all or nothing but for a short break, as for a handover
if(L.any){const m=off.size?off.get(0).m:0;n++;got+=!m?1:m<=30?.5:0}
for(const[id,q]of off)notes.push(trNote(q.m>30?'bad':'weak',`${id?C.nm(id):L.name} was off ${L.net} for about ${q.m} minutes`,`First lost at ${pbFmt(q.t)}.`,advice));
if(!off.size)notes.push(trNote('good',`${L.name} stayed on ${L.net} throughout`))}
return{n:name,max,got:n?Math.floor(max*got/n+1e-9):0,notes}}
/* Marks only count once something has been done: a plan left as it was found earns nothing but the limits. */
function gGate(C,g){return C.changed()?g:{...g,got:0,notes:[trNote('bad',`${g.n}: nothing was changed`)]}}
/* Time, stepping through every few minutes: how long ok(t) is false between the first phase and the end of the last move. */
function trGaps(C,ok,step=5){const W=C.W;let a=phT(0),b=phT(trN(C.S)-1);for(const s of W.st)for(let i=1;i<trN(C.S);i++){const c=pbSched(s,i);if(c){a=Math.min(a,c.dep);b=Math.max(b,c.end)}}
let gap=0,from=null;for(let t=a;t<=b+step*60e3;t+=step*60e3)if(!ok(t)){gap+=step;if(from===null)from=t}return{gap,from}}
const trStill=(s,t)=>pbAt(s,t).state==='static';

/* One mark from a scenario's settings. t is the kind: links, hidden, clash, spare, trunk, trunkspare, freq or cover.
   k lists phase numbers; sets lists [net, control station, stations]; pairs lists [station, station] for the trunk. */
function trGoal(C,m){const S=C.S,where=k=>trN(S)>1&&S.phases[k-1]?`in “${S.phases[k-1][0]}”`:'',ks=(m.k||[1]).filter(k=>k<=trN(S)),
links=()=>ks.flatMap(k=>m.sets.map(([net,ctl,ids])=>({k,net,ctl,ids:ids.filter(id=>!C.lost(id,k)),where:where(k)}))),W=Object.fromEntries(ks.map(k=>[k,where(k)]));let g;
if(m.t==='links')g=gLinks(C,m.n,m.max,links(),m.advice);
else if(m.t==='spare')g=gSpare(C,m.n,m.max,links());
else if(m.t==='hidden'){const relays=m.rebros?C.W.st.filter(s=>s.role==='rebro'&&(m.rebros==='all'||!S.st.some(d=>d.id===s.id))).map(s=>s.id):[],ids=[...new Set([...(m.ids||[]),...relays])];
g=gHidden(C,m.n,m.max,ks.flatMap(k=>ids.filter(id=>!C.lost(id,k)).map(id=>({id,k,allow:m.allow,where:where(k)}))))}
else if(m.t==='clash')g=gClash(C,m.n,m.max,ks,m.start||0);
else if(m.t==='trunk')g=gTrunk(C,m.n,m.max,ks,m.pairs,m.advice,W);
else if(m.t==='trunkspare')g=gTrunkSpare(C,m.n,m.max,ks[0]||1,m.pairs);
else if(m.t==='freq')g=gTrunkFreq(C,m.n,m.max);
else if(m.t==='cover')g=gCover(C,m.n,m.max,m.sets.map(([net,ctl,ids])=>({net,ctl,ids,any:!!m.any,name:m.who||'Every station'})),m.advice);
else g={n:m.n,max:m.max,got:0,notes:[]};
// nothing is earned by leaving the plan as it was found (trunk frequencies need links, and clashes start present)
return S.nogate||m.gate===false||(m.t==='clash'&&!m.gate)||m.t==='freq'?g:gGate(C,g)}

// what the starting plan is worth if marks didn't have to be worked for, so a maker can see a task that is too easy
function trAsGiven(){const keep=st;st=trStart(TR_S).st.filter(s=>!ROLES[s.role].e);try{return trMark(false,{...TR_S,nogate:true}).score-10}finally{st=keep}}
const trMineOr=()=>JSON.parse(JSON.stringify(trShowEg?trMine:plan()));

/* ---------- the session ---------- */
let TRS=null,trArm='',trTab='brief',trLevel='bde',trShowEg=false,trMine=null;
const trRead=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const trWrite=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const trOn=()=>!!(TRS&&TRS.on);
const trDone=()=>trOn()&&!!TRS.result;
function trReload(show){try{if(show)sessionStorage.setItem('rfplanner.showtrain','1')}catch(e){}location.reload()}
// Start a scenario afresh. Your own plan is already saved; the page reloads into the exercise.
function trBegin(id){const S=trBy(id)||TR_S;if(!trOn())save();const keep={layer:set.layer,grid:set.grid,syms:set.syms};
if(trWrite(TR_PLAN,trStart(S,keep))&&trWrite(TR_KEY,{on:true,id:S.id,spent:0,hint:false,result:null}))trReload(true);else showStatus('This browser has no room to keep the exercise. Your plan has not been changed.')}
function trResume(){save();if(TRS&&trWrite(TR_KEY,{...TRS,on:true}))trReload(true)}
function trExit(){if(TRS){TRS.on=false;if(TRS.result||TRS.test||TRS.review)try{localStorage.removeItem(TR_KEY);localStorage.removeItem(TR_PLAN)}catch(e){}else trWrite(TR_KEY,TRS)}trReload(false)}
function trSubmit(){if(trDone()||TRS.review)return;if(!terrainReady){showStatus('Wait for the terrain to load, then submit.');return}
save();const m=trMark(TRS.hint);if(TRS.test)TRS.asGiven=trAsGiven();TRS.result=m;trWrite(TR_KEY,TRS);PLAN_RO=true;
if(!TRS.test){const B=trRead(TR_BEST)||{};B[TR_S.id]=Math.max(B[TR_S.id]||0,m.score);trWrite(TR_BEST,B)}
addRole=null;trArm='';trShowEg=false;openTrain();trRefresh();trBar()}
function trRefresh(){stView='list';renderPhases();renderList();fillSet();aimAll();analyse();if(typeof pcStart==='function')pcStart();tlRender();trRender()}
// Debrief: swap the map between the trainee's answer and the example one.
function trShow(eg){if(!trDone()||eg===trShowEg||!TR_S.example)return;if(eg){trMine=JSON.parse(JSON.stringify(plan()));const o=trAnswer(TR_S,TR_S.example,{layer:set.layer,grid:set.grid,syms:set.syms});o.ph=ph;apply(o);trAssignIf()}else apply(trMine);trShowEg=eg;trLose();trRefresh()}
const trAssignIf=()=>{if(TR_S.trf){aimAll();trAssign()}};
// Stations the scenario takes away are off the map from the phase they are lost.
function trLose(){const L=TR_S.lost,k=phases.findIndex(p=>p.id===ph)+1;for(const s of st){if(L&&L.ids.includes(s.id)){if(k>=L.phase)s.off=true;else delete s.off}
const x=TR_S.spare&&TR_S.spare[s.role];if(x&&x.from>1&&!TR_S.st.some(d=>d.id===s.id)){if(k<x.from)s.off=true;else delete s.off}}}
/* Hold what the scenario fixes, so what is on screen is what will be marked. A station that can move, moved in one phase, stays
   there in the phases after (until you move it again). */
const trPrev=new Map();
function trHold(){if(!trOn()||PLAN_RO)return;syncPos();const S=TR_S,N=trN(S),now=phases.findIndex(p=>p.id===ph)+1,same=(a,b)=>a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<1;let why='';
const carry=(s,phs)=>{const old=trPrev.get(s.id);if(old&&same(old[now],s.pos[now]))return;if(!old)return;for(const k of phs)if(k>now&&same(s.pos[k],old[k]))s.pos[k]=s.pos[now].slice()};
for(const s of st){const d=S.st.find(d=>d.id===s.id);
if(d){const base=trAt(S,d.at),mv=d.move||[];carry(s,mv);for(let k=1;k<=N;k++)if(!mv.includes(k)){if(!same(s.pos[k],base[k]))why=mv.length?`${s.name} can only be moved in ${mv.map(k=>S.phases[k-1][0]).join(' or ')}.`:`${s.name} is fixed in this scenario.`;s.pos[k]=base[k]}}
else if(s.role==='df'||s.role==='jam'){const e=trEnemy(S).find(e=>e.id===s.id);if(e)s.pos={...e.pos}}
else carry(s,S.phases.map((p,k)=>k+1));
const p=s.pos[ph];if(p){s.x=p[0];s.y=p[1]}}
for(const s of st)trPrev.set(s.id,JSON.parse(JSON.stringify(s.pos)));
for(const n of netPlan){const b=S.nets[n.id-1];if(!b)continue;for(const k in b[1]){const v=n.f[k];if(!S.freqs||!S.freqs.some(a=>Math.abs(a-v)<1e-6)){if(Math.abs(v-b[1][k])>1e-6&&!(v==null)&&S.freqs)why=`Use one of your frequencies: ${S.freqs.join(', ')} MHz.`;else if(Math.abs(v-b[1][k])>1e-6)why='Frequencies are fixed in this scenario.';n.f[k]=b[1][k]}}n.name=b[0]}
netPlan=netPlan.filter(n=>S.nets[n.id-1]);syncNets();
if(why){showStatus(why);draw()}}

/* ---------- the Training section and bar ---------- */
function openTrain(){if(typeof mob!=='undefined'&&mob.on)mobTab('train','full');else openTab('train')}
const trHave=role=>st.filter(s=>s.role===role&&!TR_S.st.some(d=>d.id===s.id)).length;
const trSeg=(attr,list,on)=>`<div class="segrow">${list.map(([k,n])=>`<button class="mb" ${attr}="${k}" aria-pressed="${k===on}">${n}</button>`).join('')}</div>`;
function trListHtml(){const B=trRead(TR_BEST)||{},open=TRS&&!TRS.on&&!TRS.result&&TRS.id,lv=TR_LEVELS.find(l=>l[0]===trLevel),
card=S=>`<li class="trcard"><b>${S.name}</b><span class="note">${B[S.id]==null?'Not tried yet':'Best '+B[S.id]}</span><p>${S.line}</p><p class="note">${S.time} · ${S.grade}</p><p class="note">Assets: ${S.assets}</p>${S.custom?`<p class="note">Made by ${esc(S.author)} · ${esc(S.date)} · version ${S.version}${S.marking?' · '+esc(S.marking):''}</p>`:''}<div class="row">${S.custom?`<button class="btn" data-trb="remove" data-id="${S.id}">Remove</button>`:''}${open===S.id?`<button class="btn pri" data-trb="resume">Carry on</button><button class="btn" data-trb="start" data-id="${S.id}">Start again</button>`:`<button class="btn pri" data-trb="start" data-id="${S.id}">Start scenario</button>`}</div></li>`;
return `<h2>Training</h2><p>Practise on a ready-made plan with the normal tools, then see how you did.</p>${trSeg('data-trl',TR_LEVELS.map(l=>[l[0],l[1]]),trLevel)}<p class="note"><b>${lv[1]}:</b> ${lv[2]}.</p><ul class="res trlist">${TR_LIST.filter(s=>s.level===trLevel).map(card).join('')}</ul><p class="note">Your own plan is set aside when you start, and comes back exactly as you left it. ${open?'Starting another scenario drops the unfinished one. ':''}Asset figures are made-up examples.</p>
<h3>Your own scenarios</h3><div class="row"><button class="btn" data-trb="openfile">Open a scenario file</button></div>${typeof mkMsg!=='undefined'&&mkMsg?`<p class="trhint" role="status">${esc(mkMsg)}</p>`:''}
<input type="file" id="mkfile" accept=".json,application/json" hidden>
<div class="row">${MK?'<button class="btn pri" data-trb="mkresume">Carry on making your scenario</button>':''}<button class="btn" data-trb="mknew">Make one from the plan on screen</button></div>
<label>Or start from a built-in one<select data-mkcopy><option value="">Choose…</option>${TR_LIST.filter(s=>!s.custom).map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
${rsHtml()}`}
function trBriefHtml(){const S=TR_S;return `<p>${S.situation}</p><h3>Your task</h3><ol>${S.tasks.map(x=>`<li>${x}</li>`).join('')}</ol><h3>Limits</h3><ul>${S.limits.map(x=>`<li>${x}</li>`).join('')}</ul>
<h3>How it is marked</h3><table class="trm"><tbody>${[...S.marks,{n:'Limits kept',max:10}].map(m=>`<tr><td>${m.n}</td><td>${m.max}</td></tr>`).join('')}</tbody></table><p class="note">Pass mark ${S.pass||TR_PASS}. Woods and buildings are ignored (open ground everywhere), so everyone is marked alike.</p>
<p class="note">Problems and comms gaps stay hidden until you submit.</p>
${!S.hint?'':TRS.hint?`<p class="trhint"><b>Hint:</b> ${S.hint}</p>`:`<div class="row"><button class="btn" data-trb="hint">Show a hint (costs ${TR_HINT} marks)</button></div>`}`}
function trAssetsHtml(){const S=TR_S,item=(n,sub,btns)=>`<li class="tritem"><span><b>${n}</b><small class="note">${sub}</small></span><span class="row">${btns}</span></li>`,
pb=(k,t)=>`<button class="btn${trArm===k&&addRole?' pri':''}" data-trb="arm" data-k="${k}">${trArm===k&&addRole?'Tap the map…':t}</button>`,
assets=S.st.filter(d=>d.asset),spare=Object.entries(S.spare||{}),mv=S.st.filter(d=>!d.asset&&d.move&&d.move.length),fixed=S.st.filter(d=>!d.asset&&!(d.move&&d.move.length));
const rows=[...assets.map(d=>{const has=byId(d.id);return item(d.name,(has?'Placed. ':'')+d.note,pb('s'+d.id,has?'Move':'Place')+(has?`<button class="btn" data-trb="back" data-k="s${d.id}">Take back</button>`:''))}),
...spare.map(([role,x])=>{const have=trHave(role),left=Math.max(0,x.n-have),name=role==='rebro'?'Rebros':'Trunk nodes';return item(`${name}: ${left} of ${x.n} left`,x.note,(left?pb(role,'Place'):'')+(have?`<button class="btn" data-trb="back" data-k="${role}">Take back</button>`:''))}),
...(S.bearers?[item(`Satcom bearers: ${Math.max(0,S.bearers-st.filter(s=>s.sc).length)} of ${S.bearers} left`,'Fit one in Stations › Edit › Satcom bearer, then tick its net and who it links to. Works at the halt only.','')]:[])];
return `${rows.length?`<h3>Spare</h3><ul class="res">${rows.join('')}</ul>`:'<p>Nothing spare: work with what is deployed.</p>'}<h3>Already deployed</h3><ul class="res">
${mv.map(d=>item(d.name,d.note||'You can move it',pb('s'+d.id,'Move'))).join('')}
${fixed.length?item(fixed.map(d=>d.name).join(', '),'Fixed in place.',''):''}
</ul>${S.nets.length?'<h3>Frequencies</h3>':''}<p>${S.nets.map(([n,f])=>`${n}: ${Object.entries(f).map(([k,v])=>`${SNL[k]} ${v}`).join(', ')}`).join('<br>')}</p>${S.freqs?`<p>You may use: ${S.freqs.join(', ')} MHz. Change them in <b>Nets</b>.</p>`:''}
${S.spare&&S.spare.rebro?'<p class="note">A rebro passes traffic from one frequency to another. To reach a station through one, open the station (Stations › Edit) and set its radio’s Sub-net to Alt.</p>':''}
${S.spare&&S.spare.trunk?'<p class="note">Link trunk radios with <b>Links to</b> in the station editor, then use <b>Trunk › Assign frequencies</b>.</p>':''}
${trN(S)>1?'<p class="note">Moving a station in one phase moves it for the phases after as well. To change when a move starts, choose the phase, open the station and set <b>Depart</b>.</p>':''}`}
function trDebriefHtml(){const m=TRS.result,S=TR_S,icon={bad:'✕',weak:'▲',good:'✓'},
items=L=>L.map(n=>`<li class="trn ${n.k}"><i aria-hidden="true">${icon[n.k]}</i><div><b>${esc(n.t)}</b>${n.d?`<p>${esc(n.d)}</p>`:''}${n.n?`<p><b>Next time:</b> ${esc(n.n)}</p>`:''}</div></li>`).join(''),bad=m.notes.filter(n=>n.k!=='good'),good=m.notes.filter(n=>n.k==='good'),
table=L=>`<table class="trm"><tbody>${L.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;
return `<h2>${TRS.review?esc(TRS.review)+': debrief':'Debrief'}</h2><div class="big">${m.score}</div><p class="${m.pass?'good':'bad'}">${m.pass?'Passed':'Not passed'}</p><p class="note">out of 100 · pass mark ${S.pass||TR_PASS}</p>
${table([...m.parts.map(([n,g,x])=>[n,`${g} / ${x}`]),...(m.hinted?[['Hint',`−${TR_HINT}`]]:[])])}
${S.example?`<h3>On the map</h3>${trSeg('data-trv',[['mine',TRS.review?'Their answer':'Your answer'],['eg','Example solution']],trShowEg?'eg':'mine')}<p class="note">${trShowEg?'One good answer, not the only one.':'Problems now lists any gaps in your plan.'}</p>`:''}
${m.used.length?`<h3>Assets used</h3>${table(m.used.map(([n,a,b])=>[n,`${a} of ${b}`]))}`:''}
${bad.length?`<h3>What cost you marks</h3><ul class="trnotes">${items(bad)}</ul>`:''}${good.length?`<h3>What you got right</h3><ul class="trnotes">${items(good)}</ul>`:''}
<p class="note">Marks come from what the planner predicts. Real ground, weather and an active enemy can change the result.</p>
${TRS.review?'<div class="row"><button class="btn pri" data-trb="all">Back to the results</button></div>':TRS.test?'<div class="row"><button class="btn pri" data-trb="keep">Use as the example and go back</button><button class="btn" data-trb="all">Back to the maker</button></div>':
`<h3>Send it in</h3><label>Your name<input id="rswho" maxlength="60" value="${esc(String(trRead(RS_WHO)||''))}"></label><div class="row"><button class="btn" data-trb="rssave">Save result file</button><button class="btn" data-trb="file">Save as text</button></div>
<div class="row"><button class="btn pri" data-trb="start" data-id="${S.id}">Try again</button><button class="btn" data-trb="all">All scenarios</button></div>`}`}
function trRender(){const box=$('trbody');if(!box)return;const h=mkOn()?mkHtml():!trOn()?trListHtml():TRS.result?trDebriefHtml():TRS.review?`<h2>${esc(TRS.review)}’s answer</h2><p class="note">Marking it once the terrain has loaded…</p>`:`<h2>${TR_S.name}</h2>${trSeg('data-trt',[['brief','Brief'],['assets','Assets']],trTab)}${trTab==='brief'?trBriefHtml():trAssetsHtml()}<div class="row"><button class="btn pri" data-trb="submit">Submit for marking</button></div>`;
if(box.dataset.h!==h&&!(mkOn()&&box.contains(document.activeElement)&&/^(text|number|textarea)$/.test(document.activeElement.type))){box.dataset.h=h;box.innerHTML=h}}
function trResultText(){const m=TRS.result;return[`RF planner training: ${TR_S.name}`,`Saved ${new Date().toLocaleString('en-GB')}`,'',`Score ${m.score} of 100 (pass mark ${TR_S.pass||TR_PASS}): ${m.pass?'passed':'not passed'}`,m.parts.map(([n,g,x])=>`${n} ${g}/${x}`).join(', ')+(m.hinted?`, hint -${TR_HINT}`:''),`Used: ${m.used.map(([n,a,b])=>`${n} ${a}/${b}`).join(', ')}`,'',...m.notes.map(n=>`${n.k==='good'?'Right':'Lost marks'}: ${n.t}. ${n.d}${n.n?' Next time: '+n.n:''}`)].join('\n')}
function trArmSet(k){if(trArm===k&&addRole){addRole=null;trArm='';showStatus('Ready');trRender();return}
if(!terrainReady){showStatus('Wait for the terrain to load.');return}
pbOpen(false);trArm=k;const d=k[0]==='s'&&k!=='sub'?TR_S.st.find(d=>d.id===+k.slice(1)):null;addRole=d?'hq':k;showStatus(d?`Tap the map where ${d.name} should go`:`Tap the map to place the ${k==='rebro'?'rebro':'trunk node'}`);trRender();
if(typeof mob!=='undefined'&&mob.on){mob.adding=false;mobSize('peek');mobPeek()}}
function trTakeBack(k){const L=st.filter(s=>k[0]==='s'?s.id===+k.slice(1):s.role===k&&!TR_S.st.some(d=>d.id===s.id)),s=L[L.length-1];if(!s)return;for(const r of s.radios)unlinkR(r);st=st.filter(q=>q!==s);trPrev.delete(s.id);if(sel===s.id)sel=st[0].id;stView='list';save();renderList();analyse()}
$('trbody').addEventListener('change',e=>{const t=e.target;if(t.id==='rsfile'){const f=[...t.files];t.value='';if(f.length)rsOpenFiles(f)}else if(t.id==='mkfile'){const f=t.files[0];t.value='';if(f)mkOpenFile(f)}else if(t.dataset.mkcopy!=null){if(t.value)mkBegin(t.value)}else if(mkOn())mkChange(t)});
$('trbody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(mkOn()){mkClick(b);return}
if(D.trl){trLevel=D.trl;trRender()}else if(D.trt){trTab=D.trt;trRender()}else if(D.trv)trShow(D.trv==='eg');
else if(D.trb==='start')trBegin(D.id);else if(D.trb==='resume')trResume();else if(D.trb==='all')trExit();else if(D.trb==='submit')trSubmit();
else if(D.trb==='rsopen')$('rsfile').click();else if(D.trb==='rsview')rsView(D.id);else if(D.trb==='rsdel'){rsRemove(D.id);rsMsg='';trRender()}else if(D.trb==='rssave')rsSave();
else if(D.trb==='openfile')$('mkfile').click();else if(D.trb==='remove'){mkRemove(D.id);trRender()}else if(D.trb==='mknew')mkBegin();else if(D.trb==='mkresume')mkResume();else if(D.trb==='keep')mkKeep();
else if(D.trb==='hint'){TRS.hint=true;trWrite(TR_KEY,TRS);trRender()}else if(D.trb==='arm')trArmSet(D.k);else if(D.trb==='back')trTakeBack(D.k);
else if(D.trb==='file'){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([trResultText()],{type:'text/plain'}));a.href=u;a.download=`Training ${TR_S.name} ${TRS.result.score}.txt`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}});
function trBar(){const bar=$('trbar'),mk=mkOn();bar.hidden=!trOn()&&!mk;$('trtag').textContent=mk?'MAKING':trOn()&&TRS.review?'REVIEW':'TRAINING';$('trbrief').textContent=mk?'Maker':'Brief';
if(mk){$('trname').textContent=MK.name||'New scenario';$('trbinfo').textContent=typeof mob!=='undefined'&&mob.on?'your plan is safe':'Your own plan is set aside, unchanged';$('trsubmit').hidden=true;return}if(!trOn())return;const min=Math.round((TRS.spent||0)/60e3);
$('trname').textContent=TR_S.name;
if(TRS.review){$('trbinfo').textContent=`${TRS.review}’s answer${TRS.result?' · score '+TRS.result.score:''} · your plan is safe`;$('trsubmit').hidden=true;return}
$('trbinfo').textContent=TRS.result?`Submitted after ${min} min · score ${TRS.result.score}`:typeof mob!=='undefined'&&mob.on?`${min} min · your plan is safe`:`Your own plan is set aside, unchanged · ${min} min so far`;$('trsubmit').hidden=!!TRS.result}
$('trbrief').addEventListener('click',()=>{trTab='brief';openTrain();trRender()});
$('trsubmit').addEventListener('click',trSubmit);$('trexit').addEventListener('click',()=>mkOn()?mkExit():trExit());
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='train')trRender()});
document.addEventListener('click',e=>{if(e.target.closest('[data-trgo]'))openTrain()});

/* ---------- while a scenario is open ---------- */
{for(const S of mkLibrary())if(!trBy(S.id))TR_LIST.push(S);
MK=mkRead(MK_KEY);TRS=trRead(TR_KEY);
// a try from the maker runs the draft itself
if(TRS&&TRS.test){if(MK&&MK.trying&&MK.trying.id===TRS.id){const i=TR_LIST.findIndex(s=>s.id===TRS.id);try{const S=mkClean(MK.trying);if(i>=0)TR_LIST[i]=S;else TR_LIST.push(S)}catch(e){TRS=null}}else TRS=null}
if(TRS&&!trBy(TRS.id))TRS=null;if(TRS){TR_S=trBy(TRS.id);trLevel=TR_S.level}
// a result saved by an older version of the marking is marked again rather than shown
if(TRS&&TRS.result&&!TRS.result.parts)TRS.result=null;
if(trOn()){PLAN_KEY=TR_PLAN;PLAN_RO=!!TRS.result||!!TRS.review;document.body.classList.add('training');if(!localStorage.getItem(TR_PLAN))trWrite(TR_PLAN,trStart(TR_S))}}
if(mkOn()){PLAN_KEY=MK_PLAN;
const s1=save;save=function(){const r=s1.apply(this,arguments);trRender();trBar();return r};
const r1=renderList;renderList=function(){const r=r1.apply(this,arguments);trRender();return r};
setTimeout(()=>{document.body.classList.add('making');if(typeof mobH==='function'){const h0=mobH;mobH=function(z){return h0.apply(this,arguments)-(z==='full'?58:0)};if(mob.on)mobSize(mob.size)}trBar();trRender();let show=false;try{show=!!sessionStorage.getItem('rfplanner.showtrain');sessionStorage.removeItem('rfplanner.showtrain')}catch(e){}if(show)openTrain()},0)}
else if(!trOn())setTimeout(()=>{let show=false;try{show=!!sessionStorage.getItem('rfplanner.showtrain');sessionStorage.removeItem('rfplanner.showtrain')}catch(e){}if(show){openTrain();trRender()}},0);
if(trOn()){
// placing: the map tap that would add a station places or moves what is being placed
const ns0=newSite;newSite=function(role,name,x,y,radios){const a=trArm;trArm='';const S=TR_S,now=phases.findIndex(p=>p.id===ph)+1;
if(a[0]==='s'){const d=S.st.find(d=>d.id===+a.slice(1));let s=byId(d.id);const fresh=!s,k=d.move.includes(now)?now:d.move[0];if(fresh){s=trSite(S,d);st.push(s)}
if(k!==now){setPhase(phases[k-1].id);renderPhases()}for(const j of d.move)if(fresh||j>=k)s.pos[j]=[x,y];s.x=x;s.y=y;trPrev.set(s.id,JSON.parse(JSON.stringify(s.pos)));return s}
if(S.spare&&S.spare[role]){if(trHave(role)>=S.spare[role].n){showStatus(`No ${role==='rebro'?'rebros':'trunk nodes'} left.`);return{id:0,pos:{},radios:[],x,y}}
let n=1;const label=role==='rebro'?'Rebro ':'Node ';while(st.some(s=>s.name===label+n))n++;
const s=ns0.call(this,role,label+n,x,y,S.spare[role].r.map((spec,i)=>{const r=trRadio(S,0,i,spec);r.id=rnid++;return r}));s.up=S.st[0].id;return s}
showStatus('That isn’t one of your assets in this scenario.');return{id:0,pos:{},radios:[],x,y}};
const s0=save;save=function(){trHold();const r=s0.apply(this,arguments);trRender();return r};
const r0=renderList;renderList=function(){const r=r0.apply(this,arguments);trRender();return r};
const e0=renderEdit;renderEdit=function(){const r=e0.apply(this,arguments);const s=stView==='edit'&&byId(editId);if(s)for(const b of $('edit').querySelectorAll(`#stdup,#addr,[data-delr],[data-dupr]${TR_S.st.some(d=>d.id===s.id)?',#delbtn':''}`))b.remove();return r};
const sp0=setPhase;setPhase=function(){const r=sp0.apply(this,arguments);trLose();return r};
const a0=apply;apply=function(){const r=a0.apply(this,arguments);trPrev.clear();for(const s of st)trPrev.set(s.id,JSON.parse(JSON.stringify(s.pos)));trLose();return r};
if(TR_S.lost){const pc=pcEval;pcEval=function(t){const L=TR_S.lost,gone=t>=phT(L.phase-1),keep=[];for(const s of st)if(L.ids.includes(s.id)){keep.push([s,s.off]);s.off=gone}try{return pc.apply(this,arguments)}finally{for(const[s,o]of keep)s.off=o}}}
// no moving the area, and no gaps or Problems until the answer is in
setArea=async function(){$('areamsg').textContent='The area is fixed during a training scenario.'};setSize=async function(){};
const pc0=pcStart;pcStart=async function(){if(!TRS.result){pcClear();pcShow();return}return pc0.apply(this,arguments)};
const ph0=prHead;prHead=function(P){return TRS.result?ph0(P):'Hidden until you submit'};
const pr0=prHtml;prHtml=function(P){return TRS.result?pr0(P):'<h2 class="prh">Hidden until you submit</h2><p class="note">Problems and comms gaps would give the answers away. Submit your plan for marking to see them.</p>'};
const ts0=tlSum;tlSum=function(P){return TRS.result?ts0(P):'Gaps hidden'};
// command passes to Alternate while Main is off the air, so the timeline and Problems check the net from whoever holds it
if(TR_S.alt){const cc0=pcCtl;pcCtl=function(M){const m=M.find(s=>s.id===TR_S.alt[0]),al=M.find(s=>s.id===TR_S.alt[1]);if(m&&al&&pbAt(m,PB.on?PB.t:tlNow()).state!=='static')return al;return cc0.apply(this,arguments)}}
for(const id of['phadd','phdel'])$(id).hidden=true;
// on a phone the bar takes room at the top, so the sheet stops lower
if(typeof mobH==='function'){const h0=mobH;mobH=function(z){return h0.apply(this,arguments)-(z==='full'?58:0)};if(mob.on)mobSize(mob.size)}
setInterval(()=>{if(TRS.on&&!TRS.result&&!TRS.review&&!document.hidden){TRS.spent=(TRS.spent||0)+15e3;const t=trRead(TR_KEY);if(t&&t.on){trWrite(TR_KEY,TRS);trBar()}}},15e3)}
// reviewing someone's answer: it is marked here as soon as there is ground to mark it on
if(trOn()&&TRS.review&&!TRS.result){const t=setInterval(()=>{if(!terrainReady)return;clearInterval(t);TRS.result=trMark(TRS.hint);trWrite(TR_KEY,TRS);rsChecked(TRS.rkey,TRS.result.score,TRS.result.parts);trRefresh();trBar()},500)}
// after boot: show the bar, and open the Training section if we have just come in or out of a scenario
setTimeout(()=>{for(const s of st)trPrev.set(s.id,JSON.parse(JSON.stringify(s.pos)));if(trOn())trLose();trBar();trRender();let show=false;try{show=!!sessionStorage.getItem('rfplanner.showtrain');sessionStorage.removeItem('rfplanner.showtrain')}catch(e){}if(show){openTrain();if(trDone())tlRender()}},0);
