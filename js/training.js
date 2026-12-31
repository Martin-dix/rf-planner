/* RF coverage planner: Training (the Training section). A scenario is a ready-made plan with a job to do. It is worked with the
   normal tools, then marked with the planner's own calculations, so any plan that works earns marks.
   The exercise is kept apart from your own plan: it is saved under its own key and the page is reloaded to go in and out, so your
   plan comes back exactly as you left it. */
const TR_KEY='rfplanner.training',TR_PLAN='rfplanner.training.plan',TR_BEST='rfplanner.trainbest';
// Alternate's station and radio number: far above the others, so nothing placed later can take it.
const TR_ALT=100,TR_H=3600e3,TR_PASS=70,TR_HINT=5;
// Main HQ step-up. Positions are metres in a 50 km area centred on Salisbury Plain (x east, y south). Figures are made up.
const TR_S={id:'stepup',name:'Main HQ step-up',level:'bde',time:'30 min',grade:'Medium',
line:'Move Main while Alternate holds command, without DF fixing either HQ.',assets:'Bde Alternate · 8 rebros · 6 trunk nodes',
rebros:8,trunks:6,power:5,mast:10,apart:5000,by:4*TR_H,
situation:'The battlegroups are moving up. From their next positions, Bde Main is too far back to reach BG1. Two enemy DF sites are watching from the north.',
tasks:['Site Bde Alternate, so it can take command.','Choose a new site for Bde Main.','Time the move so that one of the two HQs is always on the air.'],
limits:['Masts no higher than 10 m','Radio power no higher than 5 W','Alternate and the new Main site at least 5 km apart','Main back on the air by D 0400Z','Drive at the planned speed or slower (30 km/h)'],
hint:'One DF site gives the enemy a bearing. Two give them a fix. Look for ground that hides an HQ from at least one of them. A rebro lets an HQ sit further back.',
area:{lat:51.22,lon:-1.85,name:'Salisbury Plain'},
freq:{main:46.25,alt:49.75},
// HQ positions: at the start, then after the battlegroups move up
hqs:[{id:2,name:'Bde Rear',at:[21000,42600]},{id:3,name:'BG1 HQ',at:[25000,24000],to:[25200,13500]},{id:4,name:'BG2 HQ',at:[19000,25500],to:[18400,16300]},{id:5,name:'BG3 HQ',at:[32000,24500],to:[32800,14500]}],
main:[26000,35000],harbour:[22500,43500],
df:[[17500,4900],[31700,7500]],dfS:-104,
phases:[['Main in command',1*TR_H],['Alternate moves up',1*TR_H+40*60e3],['Main moves',2*TR_H]],
// One good answer, not the only one. It was found on the real ground: check it again if a position, frequency
// or power above changes.
example:{alt:[22000,29000],main:[27000,33000],rebros:[[24800,17200]],onAlt:[3,4],dep:2*TR_H+55*60e3}};
const trSet=(keep={})=>({...S0,areaKm:50,clut:0,esens:TR_S.dfS,pbTz:0,pbSpd:30,pbU:1,pbSet:30,...(keep.layer?{layer:keep.layer}:{}),...(keep.grid?{grid:keep.grid}:{}),...(keep.syms?{syms:keep.syms}:{})});
const trRadio=(id,sn,o={})=>({id,net:'Bde cmd',nid:1,sn,band:'vhf',f:TR_S.freq[sn],p:TR_S.power,g:0,s:-116,h:8,az:0,aim:0,bw:360,fb:20,...o});
const trSite=(id,name,role,a,b,c,radios,up=1)=>({id,name,role,x:a[0],y:a[1],up,pos:{1:a.slice(),2:(b||a).slice(),3:(c||b||a).slice()},route:{},radios});
const trHqRadio=id=>trRadio(id,'main',{h:id===1||id===TR_ALT?10:8,om:1,omh:2.5,omg:0});
const trMain=to=>trSite(1,'Bde Main','hq',TR_S.main,TR_S.main,to||TR_S.main,[trHqRadio(1)],0);
const trAlt=at=>trSite(TR_ALT,'Bde Alternate','hq',TR_S.harbour,at,at,[trHqRadio(TR_ALT)]);
const trRebro=(id,n,at,at3)=>trSite(id,'Rebro '+n,'rebro',at,at,at3||at,[trRadio(id*10,'main',{h:10}),trRadio(id*10+1,'alt',{h:10})]);
// The scenario as a plan, before the trainee has done anything.
function trStart(keep){const S=TR_S;return{v:4,name:S.name,set:trSet(keep),mode:'cov',pick:{},sel:1,ph:1,pnid:4,AO:{...S.area},nnid:2,
netPlan:[{id:1,name:'Bde cmd',band:'vhf',f:{...S.freq}}],
phases:S.phases.map(([name,t],i)=>({id:i+1,name,t})),
st:[trMain(),...S.hqs.map(h=>trSite(h.id,h.name,'hq',h.at,h.to,h.to,[trHqRadio(h.id)])),
...S.df.map((p,i)=>trSite(6+i,'DF '+(i+1),'df',p,p,p,[{id:6+i,net:'DF',band:'vhf',f:50,p:50,g:3,s:S.dfS,h:10,az:0,aim:0,bw:360,fb:20}],0))]}}
// The same plan with an answer filled in: {main, alt, rebros:[at | [phase 2, phase 3]], onAlt:[station ids], dep (Main's depart time)}.
function trAnswer(a,keep){const o=trStart(keep),move=(id,at)=>{const s=o.st.find(s=>s.id===id);s.pos[3]=at.slice()};
if(a.main)move(1,a.main);if(a.alt)o.st.push(trAlt(a.alt));
(a.rebros||[]).forEach((r,i)=>o.st.push(Array.isArray(r[0])?trRebro(9+i,i+1,r[0],r[1]):trRebro(9+i,i+1,r)));
for(const s of o.st)if((a.onAlt||[]).includes(s.id))for(const r of s.radios){r.sn='alt';r.f=TR_S.freq.alt}
if(a.dep!=null)o.st[0].mv={3:{dep:a.dep}};o.ph=3;return o}

/* ---------- marking ---------- */
const trRebros=()=>st.filter(s=>s.role==='rebro');
/* Marks the plan as it stands. Only the trainee's own choices are taken from it (where Alternate, Main and the rebros go, sub-nets,
   power, mast heights and timings): everything else comes from the scenario, whatever has been changed on screen. */
function trMark(hinted){syncPos();const S=TR_S,keep={st,set,netPlan,MSET},P2=phases[1]&&phases[1].id,P3=phases[2]&&phases[2].id;
const base=trStart(),mine=id=>st.find(s=>s.id===id),lim={mast:false,power:false,speed:false};
// a friendly station as marked: the scenario's radio with the trainee's sub-net, power and mast height
const radios=(src,def)=>def.map((d,i)=>{const r=(src&&src.radios[i])||d,sn=r.sn==='alt'?'alt':'main';if(+r.h>S.mast+1e-9)lim.mast=true;if(+r.p>S.power+1e-9)lim.power=true;
return{...d,sn,f:S.freq[sn],p:Math.min(S.power,+r.p||d.p),h:Math.min(S.mast,+r.h||d.h)}});
const uM=mine(1),uA=mine(TR_ALT),alt=uA&&!uA.off?uA:null;
const world=base.st.filter(s=>s.id!==1&&s.role!=='df').map(s=>({...s,radios:radios(mine(s.id),s.radios)}));
const main={...trMain(),radios:radios(uM,[trHqRadio(1)])};if(uM&&uM.pos[P3])main.pos[3]=uM.pos[P3].slice();
if(uM){main.route=uM.route||{};main.mv=uM.mv}
const altS=alt?{...trAlt(alt.pos[P2]),radios:radios(alt,[trHqRadio(TR_ALT)]),route:alt.route||{},mv:alt.mv}:null;if(altS&&alt.pos[P3])altS.pos[3]=alt.pos[P3].slice();
const rebros=trRebros().filter(s=>!s.off).slice(0,S.rebros).map(s=>({...s,radios:radios(s,s.radios.map(r=>trRadio(r.id,r.sn==='alt'?'alt':'main',{h:10})))}));
const dfs=base.st.filter(s=>s.role==='df');
try{set={...trSet()};MSET='auto';netPlan=base.netPlan;
// timings: a drive faster than planned doesn't count, so it is timed at the planned speed
st=[main,altS].filter(Boolean);for(const s of st)for(let i=1;i<phases.length;i++){const c=pbSched(s,i);if(c&&c.v*3.6>set.pbSpd+.5){lim.speed=true;const m=s.mv&&s.mv[phases[i].id];if(m){s.mv={...s.mv,[phases[i].id]:{...m}};delete s.mv[phases[i].id].spd;delete s.mv[phases[i].id].arr}}}
const moved=!!P3&&Math.hypot(main.pos[3][0]-S.main[0],main.pos[3][1]-S.main[1])>500;
const place=(s,k)=>{const p=s.pos[phases[k-1]?phases[k-1].id:k]||s.pos[k];return{...s,x:p[0],y:p[1]}};
// every HQ's chance of reaching control: from Alternate (as it takes over) and from the new Main site
const reach=(ctl,k)=>{const Sx=[ctl,...world.filter(s=>s.role==='hq'),...rebros].map(s=>place(s,k)),C=Sx[0];st=Sx;
const rows=netReach('Bde cmd',C,Sx,(a,b)=>{const A=ent(a.s,a.r),B=ent(b.s,b.r),m=linkM(A,B),sg=LSG;return{p:prob(m,A.f,sg),m,sg}},null).rows;
return S.hqs.map(h=>{const r=rows.find(r=>r.s.id===h.id);const p=r&&r.ok?r.p:0;return{id:h.id,name:h.name,q:r&&r.ok?(r.good?2:1):0,p}})};
// which DF sites can hear an HQ, and the fix that gives them
const exposure=(s,k)=>{const h=place(s,k),hear=[];for(const d of dfs){const D=ent(d,d.radios[0]);let ok=false;for(const r of h.radios){const e=ent(h,r),rx=dBm(e.p)+e.g+D.g-set.sys-ploss(e.x,e.y,e.h,D.x,D.y,D.h,e.f,set.k);if(rx-D.s-noiseD(e.f)>=0)ok=true}if(ok)hear.push(D)}
return{n:hear.length,fix:hear.length>1?fixEll(h.x,h.y,hear):null}};
const R={alt:altS?reach(altS,2):null,main:moved?reach(main,3):null},X={alt:altS?exposure(altS,2):null,main:moved?exposure(main,3):null};
const links=[R.alt,R.main].reduce((a,L)=>a+(L?L.reduce((b,r)=>b+[0,2,5][r.q],0):0),0),hidden=[X.alt,X.main].reduce((a,x)=>a+(x&&x.n<2?15:0),0);
// handover: minutes with neither HQ on the air (moving, halted or putting the mast up counts as off)
st=[main,altS].filter(Boolean);let gap=0,from=null,ready=null,off=null,back=null;
if(altS&&moved){const sch=s=>phases.map((p,i)=>i?pbSched(s,i):null).filter(Boolean),A=sch(altS),M=sch(main);
ready=A.length?A[0].end:phT(0);off=M.length?M[0].dep:phT(2);back=M.length?M[M.length-1].end:phT(2);
const z=Math.max(back,...A.map(c=>c.end))+60e3;for(let t=Math.min(phT(0),off);t<z;t+=60e3){const on=pbAt(main,t).state==='static'||(t>=ready&&pbAt(altS,t).state==='static');if(!on){gap++;if(from===null)from=t}}}
const handover=altS&&moved?(gap===0?20:gap<=15?10:0):0;
const sep=altS&&moved?Math.hypot(main.pos[3][0]-altS.pos[2][0],main.pos[3][1]-altS.pos[2][1]):null,late=moved&&back!==null&&back-pbD()>S.by+59e3;
const kit=!lim.mast&&!lim.power&&!lim.speed,limits=(kit?4:0)+(sep!==null&&sep>=S.apart?3:0)+(sep!==null&&!late?3:0);
const used={alt:!!altS,rebros:rebros.length,trunks:keep.st.filter(s=>s.role==='trunk').length};
const score=Math.max(0,links+hidden+handover+limits-(hinted?TR_HINT:0));
return{score,pass:score>=TR_PASS,links,hidden,handover,limits,hinted:!!hinted,moved,R,X,gap,from,off,ready,back,sep,late,lim,used}}
finally{st=keep.st;set=keep.set;netPlan=keep.netPlan;MSET=keep.MSET}}
// What the marks say: [{k:'bad'|'weak'|'good', t:title, d:detail, n:next time}].
function trNotes(m){const S=TR_S,N=[],add=(k,t,d,n)=>N.push({k,t,d,n}),spare=S.rebros-m.used.rebros,t=x=>pbFmt(x),
rb=spare?`you had ${spare} rebro${spare===1?'':'s'} spare. A rebro passes Bde cmd from Main (${S.freq.main}) to Alt (${S.freq.alt}), so put the station it serves on Alt.`:'move a rebro or the HQ to better ground, and check each station is on the right sub-net.';
if(!m.used.alt)add('bad','Bde Alternate was not placed','Nothing could take command while Main moved.','place it from Assets before you submit.');
if(!m.moved)add('bad','Bde Main was not moved','It is still at its first site, too far back for the next phase.','set its new site from Assets.');
for(const[key,where]of[['alt','Alternate'],['main','the new Main site']]){const L=m.R[key];if(!L)continue;const bad=L.filter(r=>r.q<2);
for(const r of bad)add(r.q?'weak':'bad',`${r.name} ${r.q?'is weak on':'has no'} Bde cmd from ${where}`,r.q?`${Math.round(r.p*100)}% chance. Good needs 90%.`:'No route that is even possible.',rb);
if(!bad.length)add('good',`Every HQ has a good link from ${where}`,'',null)}
for(const[key,name]of[['alt','Bde Alternate'],['main','Bde Main']]){const x=m.X[key];if(!x)continue;
if(x.n>1)add('bad',`Both DF sites can hear ${name}`,x.fix?`They can fix it to an area of ${km(x.fix.A)} × ${km(x.fix.B)}.`:'They can fix it.','use ground that hides it from one of them. One bearing is not a fix.');
else add('good',x.n?`Only one DF site hears ${name}`:`No DF site hears ${name}`,x.n?'A bearing, but no fix.':'',null)}
if(m.used.alt&&m.moved){if(m.gap)add('bad',`No HQ was on the air for ${m.gap} minute${m.gap===1?'':'s'}`,`Main went off the air at ${t(m.off)}. Alternate was ready at ${t(m.ready)}.`,'keep Main on the air until Alternate has arrived and put its mast up.');else add('good','An HQ was on the air throughout',`Alternate was ready at ${t(m.ready)} and Main left at ${t(m.off)}.`,null);
if(m.late)add('weak','Main was back on the air too late',`It was ready at ${t(m.back)}; the limit is D 0400Z.`,'leave sooner, or choose a site with a shorter drive.');
if(m.sep<S.apart)add('weak','Alternate and Main are too close',`${km(m.sep)} apart; the limit is ${S.apart/1000} km.`,'keep them apart so one strike cannot take both.')}
if(m.lim.mast)add('weak','A mast was over 10 m','It was marked at 10 m.','keep to the mast limit.');
if(m.lim.power)add('weak','A radio was over 5 W','It was marked at 5 W.','keep to the power limit.');
if(m.lim.speed)add('weak','A move was faster than planned','It was timed at 30 km/h.','plan the move at the set speed.');
if(m.hinted)add('weak',`You used the hint (${TR_HINT} marks)`,'',null);
return N}

/* ---------- the session ---------- */
let TRS=null,trArm='',trTab='brief',trLevel='bde',trShowEg=false,trMine=null;
const trRead=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const trWrite=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const trOn=()=>!!(TRS&&TRS.on);
const trDone=()=>trOn()&&!!TRS.result;
function trReload(show){try{if(show)sessionStorage.setItem('rfplanner.showtrain','1')}catch(e){}location.reload()}
// Start the scenario afresh. Your own plan is already saved; the page reloads into the exercise.
function trBegin(){if(!trOn())save();const keep={layer:set.layer,grid:set.grid,syms:set.syms};
if(trWrite(TR_PLAN,trStart(keep))&&trWrite(TR_KEY,{on:true,id:TR_S.id,spent:0,hint:false,result:null}))trReload(true);else showStatus('This browser has no room to keep the exercise. Your plan has not been changed.')}
function trResume(){save();if(TRS&&trWrite(TR_KEY,{...TRS,on:true}))trReload(true)}
function trExit(){if(TRS){TRS.on=false;if(TRS.result)try{localStorage.removeItem(TR_KEY);localStorage.removeItem(TR_PLAN)}catch(e){}else trWrite(TR_KEY,TRS)}trReload(false)}
function trSubmit(){if(!trDone()&&!terrainReady){showStatus('Wait for the terrain to load, then submit.');return}if(trDone())return;
save();const m=trMark(TRS.hint);TRS.result=m;trWrite(TR_KEY,TRS);PLAN_RO=true;
const B=trRead(TR_BEST)||{};B[TR_S.id]=Math.max(B[TR_S.id]||0,m.score);trWrite(TR_BEST,B);
addRole=null;trArm='';trShowEg=false;openTrain();trRefresh();trBar()}
function trRefresh(){stView='list';renderPhases();renderList();fillSet();aimAll();analyse();if(typeof pcStart==='function')pcStart();tlRender();trRender()}
// Debrief: swap the map between the trainee's answer and the example one.
function trShow(eg){if(!trDone()||eg===trShowEg||!TR_S.example)return;if(eg){trMine=JSON.parse(JSON.stringify(plan()));apply(trAnswer(TR_S.example,{layer:set.layer,grid:set.grid,syms:set.syms}))}else apply(trMine);trShowEg=eg;trRefresh()}
// Snap back anything the scenario holds fixed, so what is on screen is what will be marked.
function trHold(){if(!trOn()||PLAN_RO)return;syncPos();const S=TR_S,same=(a,b)=>a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<1;let why='';
for(const s of st){const h=S.hqs.find(h=>h.id===s.id);
if(h){const want={1:h.at,2:h.to||h.at,3:h.to||h.at};for(const k in want){if(!same(s.pos[k],want[k]))why=`${h.name} is fixed in this scenario.`;s.pos[k]=want[k].slice()}}
else if(s.id===1){for(const k of[1,2]){if(!same(s.pos[k],S.main))why='Main’s new site is set in the “Main moves” phase (Training › Assets).';s.pos[k]=S.main.slice()}}
else if(s.id===TR_ALT){const at=ph>1?s.pos[ph]:s.pos[2];s.pos={1:S.harbour.slice(),2:at.slice(),3:at.slice()}}
else if(s.role==='df'){const p=S.df[s.id-6];if(p)s.pos={1:p.slice(),2:p.slice(),3:p.slice()}}
else if(s.role==='rebro'&&ph===1){const old=trPrev.get(s.id);for(const k of[2,3])if(old&&same(s.pos[k],old))s.pos[k]=s.pos[1].slice()}
const p=s.pos[ph];if(p){s.x=p[0];s.y=p[1]}}
for(const s of st)if(s.role==='rebro')trPrev.set(s.id,(s.pos[1]||[s.x,s.y]).slice());
netPlan=[{id:1,name:'Bde cmd',band:'vhf',f:{...S.freq}}];syncNets();
if(why){showStatus(why);draw()}}
const trPrev=new Map();

/* ---------- the Training section and bar ---------- */
function openTrain(){if(typeof mob!=='undefined'&&mob.on)mobTab('train','full');else openTab('train')}
const trLeft=()=>({rebros:TR_S.rebros-st.filter(s=>s.role==='rebro').length,trunks:TR_S.trunks-st.filter(s=>s.role==='trunk').length});
const trSeg=(attr,list,on)=>`<div class="segrow">${list.map(([k,n])=>`<button class="mb" ${attr}="${k}" aria-pressed="${k===on}">${n}</button>`).join('')}</div>`;
function trListHtml(){const best=(trRead(TR_BEST)||{})[TR_S.id],open=TRS&&!TRS.on&&!TRS.result;
const lv={bg:'<p class="note"><b>Battlegroup:</b> up to 2 rebros, no trunk assets.</p><p>Battlegroup scenarios are still to come.</p>',div:'<p class="note"><b>Division:</b> up to 8 rebros and 8 trunk nodes.</p><p>Division scenarios are still to come.</p>',
bde:`<p class="note"><b>Brigade:</b> up to 8 rebros and 6 trunk nodes.</p><ul class="res trlist"><li class="trcard"><b>${TR_S.name}</b><span class="note">${best==null?'Not tried yet':'Best '+best}</span><p>${TR_S.line}</p><p class="note">${TR_S.time} · ${TR_S.grade}</p><p class="note">Assets: ${TR_S.assets}</p><div class="row">${open?'<button class="btn pri" data-trb="resume">Carry on</button><button class="btn" data-trb="start">Start again</button>':'<button class="btn pri" data-trb="start">Start scenario</button>'}</div></li></ul><p class="note">More brigade scenarios are still to come.</p>`};
return `<h2>Training</h2><p>Practise on a ready-made plan with the normal tools, then see how you did.</p>${trSeg('data-trl',[['bg','Battlegroup'],['bde','Brigade'],['div','Division']],trLevel)}${lv[trLevel]}<p class="note">Your own plan is set aside when you start, and comes back exactly as you left it. Asset figures are made-up examples.</p>`}
function trBriefHtml(){const S=TR_S;return `<p>${S.situation}</p><h3>Your task</h3><ol>${S.tasks.map(x=>`<li>${x}</li>`).join('')}</ol><h3>Limits</h3><ul>${S.limits.map(x=>`<li>${x}</li>`).join('')}</ul>
<h3>How it is marked</h3><table class="trm"><tbody><tr><td>Every HQ linked from both Alternate and the new Main</td><td>40</td></tr><tr><td>Neither HQ heard by both DF sites</td><td>30</td></tr><tr><td>One of the two always on the air</td><td>20</td></tr><tr><td>Limits kept</td><td>10</td></tr></tbody></table><p class="note">Pass mark ${TR_PASS}. Woods and buildings are ignored (open ground everywhere), so everyone is marked alike.</p>
<p class="note">Problems and comms gaps stay hidden until you submit.</p>
${TRS.hint?`<p class="trhint"><b>Hint:</b> ${S.hint}</p>`:`<div class="row"><button class="btn" data-trb="hint">Show a hint (costs ${TR_HINT} marks)</button></div>`}`}
function trAssetsHtml(){const S=TR_S,L=trLeft(),alt=byId(TR_ALT),main=byId(1),moved=main&&Math.hypot(main.pos[3][0]-S.main[0],main.pos[3][1]-S.main[1])>500,
item=(n,sub,btns)=>`<li class="tritem"><span><b>${n}</b><small class="note">${sub}</small></span><span class="row">${btns}</span></li>`,
pb=(k,t)=>`<button class="btn${trArm===k&&addRole?' pri':''}" data-trb="arm" data-k="${k}">${trArm===k&&addRole?'Tap the map…':t}</button>`;
return `<h3>Spare</h3><ul class="res">
${item('Bde Alternate',(alt?'Placed. ':'Starts near Bde Rear. ')+'Drives to its site at 30 km/h, then 30 min to set up.',pb('alt',alt?'Move':'Place')+(alt?'<button class="btn" data-trb="back" data-k="alt">Take back</button>':''))}
${item(`Rebros: ${Math.max(0,L.rebros)} of ${S.rebros} left`,'2 VHF radios, on Bde cmd Main and Alt · 5 W · mast up to 10 m',(L.rebros>0?pb('rebro','Place'):'')+(L.rebros<S.rebros?'<button class="btn" data-trb="back" data-k="rebro">Take back</button>':''))}
${item(`Trunk nodes: ${Math.max(0,L.trunks)} of ${S.trunks} left`,'Not marked in this scenario',(L.trunks>0?pb('trunk','Place'):'')+(L.trunks<S.trunks?'<button class="btn" data-trb="back" data-k="trunk">Take back</button>':''))}
</ul><h3>Already deployed</h3><ul class="res">
${item('Bde Main',moved?'You can move it. New site chosen.':'You can move it',pb('main','Set new site'))}
${item('Bde Rear, BG1 to BG3 HQs','Fixed. You can change their sub-net.','')}
</ul><h3>Frequencies</h3><p>Bde cmd: Main ${S.freq.main} MHz, Alt ${S.freq.alt} MHz.</p>
<p class="note">A rebro passes traffic from one frequency to the other. To reach a station through one, open the station (Stations › Edit) and set its radio's Sub-net to Alt.</p>
<p class="note">To change when a move starts, choose the phase, open Bde Main or Bde Alternate in Stations and set <b>Depart</b>.</p>`}
function trDebriefHtml(){const m=TRS.result,S=TR_S,N=trNotes(m),icon={bad:['✕','Lost marks'],weak:['▲','Lost marks'],good:['✓','Right']},
items=L=>L.map(n=>`<li class="trn ${n.k}"><i aria-hidden="true">${icon[n.k][0]}</i><div><b>${esc(n.t)}</b>${n.d?`<p>${esc(n.d)}</p>`:''}${n.n?`<p><b>Next time:</b> ${esc(n.n)}</p>`:''}</div></li>`).join(''),bad=N.filter(n=>n.k!=='good'),good=N.filter(n=>n.k==='good');
return `<h2>Debrief</h2><div class="big">${m.score}</div><p class="${m.pass?'good':'bad'}">${m.pass?'Passed':'Not passed'}</p><p class="note">out of 100 · pass mark ${TR_PASS}</p>
<table class="trm"><tbody><tr><td>Links kept</td><td>${m.links} / 40</td></tr><tr><td>Hidden from DF</td><td>${m.hidden} / 30</td></tr><tr><td>Handover</td><td>${m.handover} / 20</td></tr><tr><td>Limits</td><td>${m.limits} / 10</td></tr>${m.hinted?`<tr><td>Hint</td><td>−${TR_HINT}</td></tr>`:''}</tbody></table>
${S.example?`<h3>On the map</h3>${trSeg('data-trv',[['mine','Your answer'],['eg','Example solution']],trShowEg?'eg':'mine')}<p class="note">${trShowEg?'One good answer, not the only one. Play the plan to watch the handover.':'Play the plan to watch your handover (the timeline, or Playback on a phone). Problems now lists the gaps.'}</p>`:''}
<h3>Assets used</h3><table class="trm"><tbody><tr><td>Bde Alternate</td><td>${m.used.alt?1:0} of 1</td></tr><tr><td>Rebros</td><td>${m.used.rebros} of ${S.rebros}</td></tr><tr><td>Trunk nodes</td><td>${m.used.trunks} of ${S.trunks}</td></tr></tbody></table>
${bad.length?`<h3>What cost you marks</h3><ul class="trnotes">${items(bad)}</ul>`:''}${good.length?`<h3>What you got right</h3><ul class="trnotes">${items(good)}</ul>`:''}
<p class="note">Marks come from what the planner predicts. Real ground, weather and an active enemy can change the result.</p>
<div class="row"><button class="btn pri" data-trb="again">Try again</button><button class="btn" data-trb="file">Save result</button><button class="btn" data-trb="all">All scenarios</button></div>`}
function trRender(){const box=$('trbody');if(!box)return;const h=!trOn()?trListHtml():TRS.result?trDebriefHtml():`<h2>${TR_S.name}</h2>${trSeg('data-trt',[['brief','Brief'],['assets','Assets']],trTab)}${trTab==='brief'?trBriefHtml():trAssetsHtml()}<div class="row"><button class="btn pri" data-trb="submit">Submit for marking</button></div>`;
if(box.dataset.h!==h){box.dataset.h=h;box.innerHTML=h}}
function trResultText(){const m=TRS.result,N=trNotes(m);return[`RF planner training: ${TR_S.name}`,`Saved ${new Date().toLocaleString('en-GB')}`,'',`Score ${m.score} of 100 (pass mark ${TR_PASS}): ${m.pass?'passed':'not passed'}`,`Links kept ${m.links}/40, hidden from DF ${m.hidden}/30, handover ${m.handover}/20, limits ${m.limits}/10${m.hinted?`, hint -${TR_HINT}`:''}`,`Used: Alternate ${m.used.alt?1:0}/1, rebros ${m.used.rebros}/${TR_S.rebros}, trunk nodes ${m.used.trunks}/${TR_S.trunks}`,'',...N.map(n=>`${n.k==='good'?'Right':'Lost marks'}: ${n.t}. ${n.d}${n.n?' Next time: '+n.n:''}`)].join('\n')}
function trArmSet(k){if(trArm===k&&addRole){addRole=null;trArm='';showStatus('Ready');trRender();return}
if(!terrainReady){showStatus('Wait for the terrain to load.');return}
pbOpen(false);trArm=k;addRole=k==='rebro'||k==='trunk'?k:'hq';showStatus(k==='main'?'Tap the map where Bde Main should go':k==='alt'?'Tap the map where Bde Alternate should go':`Tap the map to place the ${k==='rebro'?'rebro':'trunk node'}`);trRender();
if(typeof mob!=='undefined'&&mob.on){mob.adding=false;mobSize('peek');mobPeek()}}
function trTakeBack(k){const L=st.filter(s=>k==='alt'?s.id===TR_ALT:s.role===k),s=L[L.length-1];if(!s)return;for(const r of s.radios)unlinkR(r);st=st.filter(q=>q!==s);if(sel===s.id)sel=1;stView='list';save();renderList();analyse()}
$('trbody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
if(D.trl){trLevel=D.trl;trRender()}else if(D.trt){trTab=D.trt;trRender()}else if(D.trv)trShow(D.trv==='eg');
else if(D.trb==='start')trBegin();else if(D.trb==='resume')trResume();else if(D.trb==='again')trBegin();else if(D.trb==='all')trExit();else if(D.trb==='submit')trSubmit();
else if(D.trb==='hint'){TRS.hint=true;trWrite(TR_KEY,TRS);trRender()}else if(D.trb==='arm')trArmSet(D.k);else if(D.trb==='back')trTakeBack(D.k);
else if(D.trb==='file'){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([trResultText()],{type:'text/plain'}));a.href=u;a.download=`Training ${TR_S.name} ${TRS.result.score}.txt`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}});
function trBar(){const bar=$('trbar');bar.hidden=!trOn();if(!trOn())return;const min=Math.round((TRS.spent||0)/60e3);
$('trbinfo').textContent=TRS.result?`Submitted after ${min} min · score ${TRS.result.score}`:typeof mob!=='undefined'&&mob.on?`${min} min · your plan is safe`:`Your own plan is set aside, unchanged · ${min} min so far`;$('trsubmit').hidden=!!TRS.result}
$('trbrief').addEventListener('click',()=>{trTab='brief';openTrain();trRender()});
$('trsubmit').addEventListener('click',trSubmit);$('trexit').addEventListener('click',trExit);
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='train')trRender()});
document.addEventListener('click',e=>{if(e.target.closest('[data-trgo]'))openTrain()});

/* ---------- while a scenario is open ---------- */
{TRS=trRead(TR_KEY);if(TRS&&TRS.id!==TR_S.id)TRS=null;
if(trOn()){PLAN_KEY=TR_PLAN;PLAN_RO=!!TRS.result;document.body.classList.add('training');if(!localStorage.getItem(TR_PLAN))trWrite(TR_PLAN,trStart())}}
if(trOn()){
// placing: the map tap that would add a station places the asset being placed
const ns0=newSite;newSite=function(role,name,x,y,radios){const a=trArm;trArm='';
if(a==='main'||a==='alt'&&byId(TR_ALT)){const s=byId(a==='main'?1:TR_ALT),i=a==='main'?2:1;setPhase(phases[i].id);renderPhases();s.x=x;s.y=y;s.pos[ph]=[x,y];if(a==='alt')for(const p of phases.slice(1))s.pos[p.id]=[x,y];return s}
if(a==='alt'){const s=trAlt([x,y]);st.push(s);setPhase(phases[1].id);renderPhases();return s}
if(role==='rebro'||role==='trunk'){const have=st.filter(s=>s.role===role);if(have.length>=(role==='rebro'?TR_S.rebros:TR_S.trunks)){showStatus(`No ${role==='rebro'?'rebros':'trunk nodes'} left.`);return{id:0,pos:{},radios:[],x,y}}
let n=1;const label=role==='rebro'?'Rebro ':'Trunk node ';while(st.some(s=>s.name===label+n))n++;const s=ns0.call(this,role,label+n,x,y,role==='rebro'?[RB('vhf',{p:TR_S.power,h:10,net:'Bde cmd',nid:1,sn:'main',f:TR_S.freq.main}),RB('vhf',{p:TR_S.power,h:10,net:'Bde cmd',nid:1,sn:'alt',f:TR_S.freq.alt})]:radios);s.up=1;return s}
return ns0.apply(this,arguments)};
const s0=save;save=function(){trHold();const r=s0.apply(this,arguments);trRender();return r};
const r0=renderList;renderList=function(){const r=r0.apply(this,arguments);trRender();return r};
const e0=renderEdit;renderEdit=function(){const r=e0.apply(this,arguments);const s=stView==='edit'&&byId(editId);if(s)for(const b of $('edit').querySelectorAll(`#stdup,#addr,[data-delr],[data-dupr]${['rebro','trunk'].includes(s.role)?'':',#delbtn'}`))b.remove();return r};
// no moving the area, and no gaps or Problems until the answer is in
setArea=async function(){$('areamsg').textContent='The area is fixed during a training scenario.'};setSize=async function(){};
const pc0=pcStart;pcStart=async function(){if(!TRS.result){pcClear();pcShow();return}return pc0.apply(this,arguments)};
const ph0=prHead;prHead=function(P){return TRS.result?ph0(P):'Hidden until you submit'};
const pr0=prHtml;prHtml=function(P){return TRS.result?pr0(P):'<h2 class="prh">Hidden until you submit</h2><p class="note">Problems and comms gaps would give the answers away. Submit your plan for marking to see them.</p>'};
const ts0=tlSum;tlSum=function(P){return TRS.result?ts0(P):'Gaps hidden'};
// command passes to Alternate while Main is off the air, so the timeline and Problems check the net from whoever holds it
const cc0=pcCtl;pcCtl=function(M){const m=M.find(s=>s.id===1),al=M.find(s=>s.id===TR_ALT);if(m&&al&&pbAt(m,PB.on?PB.t:tlNow()).state!=='static')return al;return cc0.apply(this,arguments)};
for(const id of['phadd','phdel'])$(id).hidden=true;
// on a phone the bar takes room at the top, so the sheet stops lower
if(typeof mobH==='function'){const h0=mobH;mobH=function(z){return h0.apply(this,arguments)-(z==='full'?58:0)};if(mob.on)mobSize(mob.size)}
setInterval(()=>{if(TRS.on&&!TRS.result&&!document.hidden){TRS.spent=(TRS.spent||0)+15e3;const t=trRead(TR_KEY);if(t&&t.on){trWrite(TR_KEY,TRS);trBar()}}},15e3)}
// after boot: show the bar, and open the Training section if we have just come in or out of a scenario
setTimeout(()=>{trBar();trRender();let show=false;try{show=!!sessionStorage.getItem('rfplanner.showtrain');sessionStorage.removeItem('rfplanner.showtrain')}catch(e){}if(show){openTrain();if(trDone())tlRender()}},0);
