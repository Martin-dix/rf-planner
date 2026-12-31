/* RF coverage planner: the scenario maker, and scenario files. A made scenario is the same kind of thing as a built-in one
   (js/scenarios.js), but all data: it can be saved as a file and opened by someone else. A file is rebuilt field by field when it
   is read (mkClean), so nothing in it is ever run or put on the page as markup. */
const MK_KEY='rfplanner.maker',MK_PLAN='rfplanner.maker.plan',MK_LIB='rfplanner.myscen';
const MK_TYPES={links:'Stations linked to a control station',cover:'Stations on the net over time (moves, jamming, satcom)',spare:'Still linked after losing any one rebro',hidden:'Stations DF can’t fix',clash:'No frequency clashes',trunk:'Trunk paths between stations',trunkspare:'Trunk paths survive losing any one node',freq:'Trunk frequencies assigned properly'};

/* ---------- reading a scenario ---------- */
const mkText=(v,n=200)=>String(v==null?'':v).replace(/[<>"`]/g,'').slice(0,n).trim();
const mkNum=(v,d,lo,hi)=>{const x=+v;return isFinite(x)&&v!==null&&v!==''?Math.min(hi,Math.max(lo,x)):d};
const mkArr=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const mkInts=(v,n=80)=>mkArr(v,n).map(x=>x|0).filter(x=>x>0);
const mkLines=v=>mkArr(v,12).map(x=>mkText(x,300)).filter(Boolean);
const mkAt=p=>Array.isArray(p)?[mkNum(p[0],0,0,300000),mkNum(p[1],0,0,300000)]:[0,0];
function mkRadio(r){if(!r||!BANDS[r.band])return null;const b=BANDS[r.band],o={id:r.id|0,net:mkText(r.net,30)||'Net',band:r.band,f:mkNum(r.f,b.f,0,100000),p:mkNum(r.p,b.p,0,10000),g:mkNum(r.g,b.g,-20,60),s:mkNum(r.s,b.s,-200,0),h:mkNum(r.h,b.h,0,200),az:mkNum(r.az,0,0,360),aim:r.aim|0,bw:mkNum(r.bw,360,1,360),fb:mkNum(r.fb,20,0,60)};
if(r.nid){o.nid=r.nid|0;o.sn=SNK.includes(r.sn)?r.sn:'main'}if(r.lk){o.lk=r.lk|0;if(r.lo)o.lo=1}for(const k of['om','omh','omg'])if(r[k]!=null)o[k]=mkNum(r[k],0,-20,60);return o}
function mkMark(m){if(!m||!MK_TYPES[m.t])return null;const o={t:m.t,n:mkText(m.n,80)||MK_TYPES[m.t],max:Math.round(mkNum(m.max,0,0,90))};
if(m.k)o.k=mkInts(m.k,8);if(m.sets)o.sets=mkArr(m.sets,12).map(s=>[mkText(s&&s[0],30),(s&&s[1])|0,mkInts(s&&s[2])]);if(m.pairs)o.pairs=mkArr(m.pairs,40).map(p=>[(p&&p[0])|0,(p&&p[1])|0]);
if(m.ids)o.ids=mkInts(m.ids);if(m.rebros)o.rebros=m.rebros==='all'?'all':'spare';if(m.allow!=null)o.allow=Math.round(mkNum(m.allow,1,0,8));if(m.start!=null)o.start=Math.round(mkNum(m.start,0,0,999));if(m.any)o.any=true;if(m.gate)o.gate=true;if(m.who)o.who=mkText(m.who,60);if(m.advice)o.advice=mkText(m.advice,200);return o}
// A scenario rebuilt from what was read. Throws a sentence saying what is wrong.
function mkClean(q){const bad=t=>{throw new Error(t)};if(!q||q.rfScenario!==1)bad('This isn’t a scenario file from this planner.');
const phases=mkArr(q.phases,8).map(p=>[mkText(p&&p[0],40)||'Phase',mkNum(p&&p[1],0,0,720)]);if(!phases.length)bad('It has no phases.');
const km=[50,100,200,300].includes(+q.km)?+q.km:50,ids=new Set(),rids=new Set();
const st=mkArr(q.st,80).map(d=>{const radios=mkArr(d&&d.radios,8).map(mkRadio).filter(Boolean),id=d.id|0;if(!(id>0)||ids.has(id)||!ROLES[d.role]||ROLES[d.role].e||!radios.length)bad('A station in it is not set up properly.');ids.add(id);
for(const r of radios){if(!(r.id>0)||rids.has(r.id))bad('Two radios in it share a number.');rids.add(r.id)}
const at=mkArr(d.at,8).map(mkAt);return{id,name:mkText(d.name,40)||'Station',role:d.role,up:d.up|0,at:at.length?at:[[0,0]],radios,move:mkInts(d.move,8).filter(k=>k<=phases.length),...(d.asset?{asset:true}:{}),note:mkText(d.note,200)}});
if(!st.length)bad('It has no stations.');
const netPlan=mkArr(q.netPlan,30).filter(n=>n&&BANDS[n.band]).map((n,i)=>({id:(n.id|0)===i+1?i+1:bad('Its nets are not numbered properly.'),name:mkText(n.name,30)||'Net',band:n.band,f:Object.fromEntries(SNK.filter(k=>n.f&&n.f[k]!=null&&isFinite(+n.f[k])).map(k=>[k,+n.f[k]]))}));
const marks=mkArr(q.marks,12).map(mkMark).filter(Boolean);if(!marks.length||marks.reduce((a,m)=>a+m.max,0)!==90)bad('Its marks don’t add up to 90.');
const spare={},kit=netPlan.filter(n=>n.band==='vhf'&&n.f.main!=null&&n.f.alt!=null);for(const role of['rebro','trunk']){const x=q.spare&&q.spare[role],n=Math.round(mkNum(x&&x.n,0,0,20));if(!n)continue;const from=Math.round(mkNum(x.from,1,1,phases.length));let net=mkText(x.net,30);
if(role==='rebro'&&!kit.some(n=>n.name===net)){if(!kit.length)bad('Spare rebros need a VHF net with both a Main and an Alt frequency (Nets).');net=kit[0].name}
spare[role]={n,from,...(role==='rebro'?{net,r:trRebroKit(net)}:{r:trNodeKit}),note:(role==='rebro'?`2 VHF radios on ${net} · mast up to 10 m`:'4 Band IV trunk radios · 15 m mast')+(from>1?` · available from ${phases[from-1][0]}`:'')}}
const level=['bg','bde','div'].includes(q.level)?q.level:'bde',area=q.area&&isFinite(q.area.lat)&&isFinite(q.area.lon)?{lat:mkNum(q.area.lat,51.22,-84,84),lon:mkNum(q.area.lon,-1.85,-180,180),name:mkText(q.area.name,60)}:{lat:51.22,lon:-1.85,name:'Salisbury Plain'};
const S={rfScenario:1,custom:true,id:'u'+(mkText(q.id,20).replace(/\W/g,'')||'x').replace(/^u/,''),name:mkText(q.name,60)||'Scenario',author:mkText(q.author,60)||'Not given',version:Math.round(mkNum(q.version,1,1,999)),date:mkText(q.date,20),marking:mkText(q.marking,40),
level,time:mkText(q.time,20),grade:['Easy','Medium','Hard'].includes(q.grade)?q.grade:'Medium',line:mkText(q.line,160),situation:mkText(q.situation,1200),tasks:mkLines(q.tasks),limits:mkLines(q.limits),hint:mkText(q.hint,400),pass:Math.round(mkNum(q.pass,70,11,100)),
km,area,dfS:mkNum(q.dfS,-104,-150,-60),power:mkNum(q.power,5,0.1,1000),mast:mkNum(q.mast,10,1,100),phases,netPlan,nets:netPlan.map(n=>[n.name,n.f]),st,spare,marks,
df:mkArr(q.df,8).map(mkAt),jam:mkArr(q.jam,4).map(j=>({at:mkAt(j&&j.at),p:mkNum(j&&j.p,5,0,10000),from:Math.round(mkNum(j&&j.from,1,1,phases.length))})),
bearers:Math.round(mkNum(q.bearers,0,0,20)),freqs:mkArr(q.freqs,30).map(Number).filter(f=>isFinite(f)&&f>0),trf:mkArr(q.trf,40).map(Number).filter(f=>isFinite(f)&&f>0),
lost:q.lost&&mkInts(q.lost.ids).length?{phase:Math.round(mkNum(q.lost.phase,2,1,phases.length)),ids:mkInts(q.lost.ids)}:null,example:null};
if(!S.freqs.length)delete S.freqs;if(!S.trf.length)delete S.trf;if(!S.lost)delete S.lost;if(!S.bearers)delete S.bearers;
// the example is a plan: it is read by the planner's own plan loader, which keeps only what a plan can hold
if(q.example&&q.example.plan&&q.example.plan.v===4&&Array.isArray(q.example.plan.st)&&q.example.plan.st.length<=120){const e=JSON.parse(JSON.stringify(q.example.plan),(k,v)=>typeof v==='string'?mkText(v,200):v);S.example={plan:e}}
S.marks.forEach(m=>{if(['links','cover','spare'].includes(m.t)&&!m.sets)bad('One of its marks is not set up properly.');if(['trunk','trunkspare'].includes(m.t)&&!m.pairs)bad('One of its marks is not set up properly.')});
S.assets=[...st.filter(d=>d.asset).map(d=>d.name),...Object.entries(spare).map(([r,x])=>`${x.n} ${r==='rebro'?'rebro':'trunk node'}${x.n===1?'':'s'}`),...(S.bearers?[`${S.bearers} satcom bearers`]:[])].join(' · ')||'What is deployed';
return S}
const mkRead=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const mkWrite=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
// the scenarios opened on this device
function mkLibrary(){const L=[];for(const q of mkArr(mkRead(MK_LIB),60))try{L.push(mkClean(q))}catch(e){console.warn('A saved scenario could not be read',e.message)}return L}
function mkAdd(S){const i=TR_LIST.findIndex(x=>x.id===S.id),keep={...S};
if(i>=0&&!TR_LIST[i].custom)return false;if(i>=0)TR_LIST[i]=S;else TR_LIST.push(S);
return mkWrite(MK_LIB,[...mkArr(mkRead(MK_LIB),60).filter(x=>x.id!==keep.id),keep])}
function mkRemove(id){mkWrite(MK_LIB,mkArr(mkRead(MK_LIB),60).filter(x=>x.id!==id));const i=TR_LIST.findIndex(x=>x.id===id&&x.custom);if(i>=0)TR_LIST.splice(i,1)}

/* ---------- making one ---------- */
let MK=null,mkMsg='',mkNewType='links';
const mkOn=()=>!!(MK&&MK.on)&&!trOn();
const mkStore=()=>mkWrite(MK_KEY,MK);
const mkBlank=()=>({on:true,step:0,id:'u'+Date.now().toString(36),name:'',author:'',version:0,marking:'',level:'bde',time:'30 min',grade:'Medium',line:'',situation:'',tasks:'',limits:'',hint:'',pass:70,power:5,mast:10,dfS:-104,rebros:0,rebroFrom:1,rebroNet:'',trunks:0,trunkFrom:1,bearers:0,freqs:'',trf:'',stn:{},lostPhase:2,marks:[],example:null,solved:null});
// Start a draft, from the plan on screen or from a built-in scenario. Your own plan is set aside, as for a training scenario.
function mkBegin(from){save();const m=mkBlank();let o;
if(from){const S=trBy(from);o=trStart(S,{layer:set.layer,grid:set.grid,syms:set.syms});o.st=o.st.filter(s=>s);
Object.assign(m,{name:`${S.name} (copy)`,level:S.level,time:S.time,grade:S.grade,line:S.line,situation:S.situation,tasks:S.tasks.join('\n'),limits:S.limits.join('\n'),hint:S.hint,pass:S.pass||70,power:S.power||5,mast:S.mast||10,dfS:S.dfS||-104,bearers:S.bearers||0,freqs:(S.freqs||[]).join(', '),trf:(S.trf||[]).join(', '),
marks:JSON.parse(JSON.stringify(S.copyMarks||S.marks))});
if(S.spare&&S.spare.rebro){m.rebros=S.spare.rebro.n;m.rebroNet=S.nets[0]?S.nets[0][0]:''}if(S.spare&&S.spare.trunk)m.trunks=S.spare.trunk.n;
for(const d of S.st){const f={};if(d.asset){o.st.push(trSite(S,d));f.hold=true}if(d.move&&d.move.length)f.move=true;if(S.lost&&S.lost.ids.includes(d.id))f.lost=true;m.stn[d.id]=f}if(S.lost)m.lostPhase=S.lost.phase}
else o=JSON.parse(JSON.stringify(plan()));
if(mkWrite(MK_PLAN,o)&&(MK=m,mkStore()))trReload(true);else showStatus('This browser has no room to keep the draft. Your plan has not been changed.')}
function mkExit(){if(MK){MK.on=false;mkStore()}trReload(false)}
function mkResume(){save();MK.on=true;if(mkStore())trReload(true)}
const mkList=t=>String(t).split(/[,;\s]+/).map(Number).filter(f=>isFinite(f)&&f>0);
const mkStations=()=>st.filter(s=>!ROLES[s.role].e);
// The draft as a scenario: the plan on screen is where it starts. Throws a sentence saying what is missing.
function mkBuild(){syncPos();const need=t=>{throw new Error(t)};if(!MK.name.trim())need('Give the scenario a name (Brief).');
const ph0=phases.map((p,i)=>[p.name,isFinite(p.t)?Math.max(0,(p.t-(isFinite(phases[0].t)?phases[0].t:0))/3600e3):i*2]);
const L=mkStations(),nets=netPlan.map((n,i)=>({...n,id:i+1,old:n.id})),nid=r=>{const n=nets.find(n=>n.old===r.nid);return n?n.id:0};
const rows=L.map(s=>{const f=MK.stn[s.id]||{},at=phases.map(p=>(s.pos[p.id]||[s.x,s.y]).slice());return{id:s.id,name:s.name,role:s.role,up:s.up,at:f.hold?[at[0]]:at,asset:!!f.hold,move:f.hold||f.move?phases.map((p,i)=>i+1):[],
note:f.hold?'Yours to place.':f.move?'You can move it.':'',radios:s.radios.map(r=>{const o={...r};if(o.nid)o.nid=nid(r);if(!o.nid){delete o.nid;delete o.sn}return o})}});
const q={rfScenario:1,id:MK.id,name:MK.name,author:MK.author,version:MK.version+1,date:new Date().toISOString().slice(0,10),marking:MK.marking,level:MK.level,time:MK.time,grade:MK.grade,line:MK.line,situation:MK.situation,
tasks:MK.tasks.split('\n'),limits:MK.limits.split('\n'),hint:MK.hint,pass:MK.pass,power:MK.power,mast:MK.mast,dfS:MK.dfS,km:AREA/1000,area:{lat:AO.lat,lon:AO.lon,name:AO.name},phases:ph0,
netPlan:nets,st:rows,spare:{rebro:{n:MK.rebros,from:MK.rebroFrom,net:MK.rebroNet||(nets.find(n=>n.band==='vhf')||{}).name||'Net'},trunk:{n:MK.trunks,from:MK.trunkFrom}},
df:st.filter(s=>s.role==='df'&&!s.off).map(s=>[s.x,s.y]),jam:st.filter(s=>s.role==='jam'&&!s.off).map(s=>({at:[s.x,s.y],p:Math.max(...s.radios.map(r=>r.p)),from:1})),
bearers:MK.bearers,freqs:mkList(MK.freqs),trf:mkList(MK.trf),lost:{phase:MK.lostPhase,ids:L.filter(s=>(MK.stn[s.id]||{}).lost).map(s=>s.id)},marks:MK.marks,example:MK.example?{plan:MK.example}:null};
if(!rows.length)need('Put at least one station on the map (Plan).');
const total=MK.marks.reduce((a,m)=>a+(+m.max||0),0);if(total!==90)need(`The marks add up to ${total}. They need to make 90, with 10 more for keeping the limits.`);
const have=new Set(rows.map(r=>r.id));for(const m of MK.marks){const used=[...(m.ids||[]),...(m.sets||[]).flatMap(s=>[s[1],...s[2]]),...(m.pairs||[]).flat()];if(used.some(i=>!have.has(i)))need(`The mark “${m.n}” names a station that is no longer in the plan. Remove it and add it again.`)}
return mkClean(q)}
// what was solved: anything that changes the task means it has to be solved again
const mkSig=S=>JSON.stringify([S.phases,S.st.map(d=>({...d,radios:d.radios.map(({aim,az,...r})=>r)})),S.netPlan,S.spare,S.marks,S.df,S.jam,S.bearers,S.freqs,S.trf,S.lost,S.power,S.mast,S.dfS,S.pass,S.km]);
// Solve it yourself: the draft is run exactly as someone else would get it.
function mkTry(){let S;try{S=mkBuild()}catch(e){mkMsg=e.message;trRender();return}
save();MK.trying=S;const keep={layer:set.layer,grid:set.grid,syms:set.syms};
if(mkStore()&&trWrite(TR_PLAN,trStart(S,keep))&&trWrite(TR_KEY,{on:true,id:S.id,test:true,spent:0,hint:false,result:null}))trReload(true);else{mkMsg='This browser has no room to run it.';trRender()}}
// From the debrief of a try: keep the answer as the example, and go back to the maker.
function mkKeep(){const S=TR_S;MK.example=trMineOr();MK.solved={score:TRS.result.score,asGiven:TRS.asGiven||0,sig:mkSig(S)};MK.step=4;mkStore();trExit()}
function mkSave(){let S;try{S=mkBuild()}catch(e){mkMsg=e.message;trRender();return}
if(!MK.solved||MK.solved.sig!==mkSig(S)||MK.solved.score<S.pass){mkMsg='Solve it first (Solve), and pass it. If you have changed it since you solved it, solve it again.';trRender();return}
delete S.custom;S.rfScenario=1;const fn=`${S.name.replace(/[^\w -]+/g,'').trim()||'Scenario'} v${S.version}.rfscenario.json`;
const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
MK.version=S.version;mkStore();mkAdd(mkClean(S));mkMsg=`Saved ${fn}, and added to your Training list.`;trRender()}
async function mkOpenFile(f){try{if(f.size>2e6)throw new Error('That file is too big to be a scenario.');let q;try{q=JSON.parse(await f.text())}catch(e){throw new Error('That isn’t a scenario file from this planner.')}
const S=mkClean(q);if(!mkAdd(S))throw new Error('This browser has no room to keep it.');trLevel=S.level;mkMsg=`Added “${S.name}” by ${S.author}.`}catch(e){mkMsg=e.message}trRender()}

/* ---------- the maker's pages ---------- */
const MK_STEPS=['Plan','Brief','Assets','Marks','Solve'];
const mkIn=(k,label,type='text',more='')=>`<label>${label}<input data-mkf="${k}" data-k="mk${k}" type="${type}" value="${esc(String(MK[k]))}" ${more}></label>`;
const mkArea=(k,label,rows=3)=>`<label>${label}<textarea data-mkf="${k}" data-k="mk${k}" rows="${rows}">${esc(MK[k])}</textarea></label>`;
const mkSel=(attr,label,opts,val)=>`<label>${label}<select ${attr}>${opts.map(([v,n])=>`<option value="${esc(String(v))}"${String(v)===String(val)?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const mkTicks=(attr,opts)=>`<div class="ticks">${opts.map(([v,n,on])=>`<label class="tick"><input type="checkbox" ${attr} value="${v}"${on?' checked':''}>${esc(n)}</label>`).join('')}</div>`;
function mkMarkForm(){const L=mkStations(),t=mkNewType,nets=netPlan.map(n=>n.name),stn=L.map(s=>[s.id,s.name,false]),phs=phases.map((p,i)=>[i+1,p.name,i===phases.length-1]);
const net=['links','cover','spare'].includes(t),trunk=t==='trunk'||t==='trunkspare';
let h=`<div class="netcard">${mkSel('id="mktype" data-k="mktype"','Add a mark for',Object.entries(MK_TYPES),t)}`;
if(net)h+=nets.length?`${mkSel('id="mknet"','Net',nets.map(n=>[n,n]),nets[0])}${mkSel('id="mkctl"','Control station',L.map(s=>[s.id,s.name]),L[0]&&L[0].id)}<p class="note">Stations that must be linked to it:</p>${mkTicks('data-mkids',stn)}`:'<p class="note">Make a net first (Nets).</p>';
if(t==='hidden')h+=`<p class="note">Stations that must stay hidden:</p>${mkTicks('data-mkids',stn)}<label class="chk"><input type="checkbox" id="mkreb"> Also any rebro the trainee places</label>${mkSel('id="mkallow"','How many DF sites may hear each',[[0,'None'],[1,'One (a bearing, but no fix)']],1)}`;
if(trunk)h+=`${mkSel('id="mkfrom"','From',L.map(s=>[s.id,s.name]),L[0]&&L[0].id)}<p class="note">To:</p>${mkTicks('data-mkids',stn)}`;
if(t!=='freq'&&t!=='cover'&&phases.length>1)h+=`<p class="note">In these phases:</p>${mkTicks('data-mkk',phs)}`;
if(t==='cover')h+='<label class="chk"><input type="checkbox" id="mkany"> Any one of them being on is enough</label>';
return h+`<div class="grid2"><label>What it is called<input id="mkname" maxlength="80" value="${esc(MK_TYPES[t])}"></label><label>Points<input id="mkpts" type="number" min="1" max="90" value="${Math.max(1,90-MK.marks.reduce((a,m)=>a+m.max,0))}"></label></div><div class="row"><button class="btn" data-mk="addmark">Add this mark</button></div></div>`}
function mkAddMark(){const box=$('trbody'),ticks=a=>[...box.querySelectorAll(`[${a}]:checked`)].map(i=>+i.value),t=mkNewType,m={t,n:box.querySelector('#mkname').value.trim()||MK_TYPES[t],max:Math.round(+box.querySelector('#mkpts').value)||0},ids=ticks('data-mkids'),k=phases.length>1?ticks('data-mkk'):[1],v=id=>box.querySelector(id);
const fail=x=>{mkMsg=x;trRender()};if(m.max<1)return fail('Give the mark some points.');
if(t!=='freq'&&t!=='cover'){if(!k.length)return fail('Choose at least one phase.');m.k=k}
if(['links','cover','spare'].includes(t)){if(!v('#mknet'))return fail('Make a net first.');const ctl=+v('#mkctl').value,list=ids.filter(i=>i!==ctl);if(!list.length)return fail('Tick the stations that must be linked.');m.sets=[[v('#mknet').value,ctl,list]];if(t==='cover'&&v('#mkany').checked)m.any=true}
if(t==='hidden'){if(v('#mkreb').checked)m.rebros='spare';if(!ids.length&&!m.rebros)return fail('Tick what must stay hidden.');m.ids=ids;m.allow=+v('#mkallow').value}
if(t==='trunk'||t==='trunkspare'){const from=+v('#mkfrom').value,to=ids.filter(i=>i!==from);if(!to.length)return fail('Tick where the paths must go.');m.pairs=to.map(i=>[from,i])}
MK.marks.push(m);mkMsg='';mkStore();trRender()}
function mkHtml(){const s=MK.step,L=mkStations(),total=MK.marks.reduce((a,m)=>a+m.max,0),nx=`<div class="row">${s?'<button class="btn" data-mk="step" data-v="'+(s-1)+'">Back</button>':''}${s<4?`<button class="btn pri" data-mk="step" data-v="${s+1}">Next: ${MK_STEPS[s+1]}</button>`:''}</div>`;
let h=`<h2>Make a scenario</h2>${trSeg('data-mks',MK_STEPS.map((n,i)=>[i,`${i+1} ${n}`]),s)}`;
if(s===0)h+=`<p>The map is where your scenario starts. Set it up with the normal tools: stations and their radios, nets, phases, and where stations are in each phase. Add <b>Enemy DF</b> and <b>Enemy jammer</b> stations from Stations if you want them.</p>
<ul><li>${L.length} station${L.length===1?'':'s'}, ${netPlan.length} net${netPlan.length===1?'':'s'}, ${phases.length} phase${phases.length===1?'':'s'}</li><li>${st.filter(x=>x.role==='df').length} DF site(s), ${st.filter(x=>x.role==='jam').length} jammer(s)</li></ul><p class="note">Use made-up places, frequencies and radio figures. Woods and buildings are ignored when it is marked.</p>`;
else if(s===1)h+=`${mkIn('name','Name','text','maxlength="60"')}${mkIn('author','Your name, as others will see it','text','maxlength="60"')}${mkSel('data-mkf="level" data-k="mklevel"','Level',TR_LEVELS.map(l=>[l[0],l[1]]),MK.level)}<div class="grid2">${mkIn('time','Time it takes')}${mkSel('data-mkf="grade" data-k="mkgrade"','Difficulty',[['Easy','Easy'],['Medium','Medium'],['Hard','Hard']],MK.grade)}</div>
${mkIn('line','One line for the list','text','maxlength="160"')}${mkArea('situation','Situation',4)}${mkArea('tasks','The task, one step on each line')}${mkArea('limits','Limits, one on each line (in words)',2)}${mkArea('hint','Hint (costs 5 marks)',2)}${mkIn('marking','Protective marking, if it needs one','text','maxlength="40"')}`;
else if(s===2){h+=`<div class="grid2">${mkIn('rebros','Spare rebros','number','min="0" max="20"')}${mkIn('trunks','Spare trunk nodes','number','min="0" max="20"')}${mkSel('data-mkf="rebroFrom" data-k="mkrf"','Rebros available from',phases.map((p,i)=>[i+1,p.name]),MK.rebroFrom)}${mkSel('data-mkf="trunkFrom" data-k="mktf"','Trunk nodes available from',phases.map((p,i)=>[i+1,p.name]),MK.trunkFrom)}
${mkSel('data-mkf="rebroNet" data-k="mkrn"','Rebros work on',netPlan.filter(n=>n.band==='vhf').map(n=>[n.name,n.name]),MK.rebroNet)}${mkIn('bearers','Satcom bearers','number','min="0" max="20"')}${mkIn('power','Power limit, watts','number','min="0.1" step="any"')}${mkIn('mast','Mast limit, metres','number','min="1"')}${mkIn('dfS','DF sensitivity, dBm','number','max="-60"')}</div>
${mkIn('freqs','Frequencies the trainee may use, MHz (empty: fixed)')}${mkIn('trf','Trunk frequency list, MHz (if trunk links are used)')}
<h3>What each station does</h3><table class="trm"><thead><tr><th>Station</th><th>Trainee moves it</th><th>Trainee places it</th><th>Gets lost</th></tr></thead><tbody>${L.map(x=>{const f=MK.stn[x.id]||{};return `<tr><td>${esc(x.name)}</td>${['move','hold','lost'].map(k=>`<td><input type="checkbox" data-mkst="${x.id}" data-v="${k}" aria-label="${k} ${esc(x.name)}"${f[k]?' checked':''}></td>`).join('')}</tr>`}).join('')}</tbody></table>
${phases.length>1?mkSel('data-mkf="lostPhase" data-k="mklp"','Lost stations go at the start of',phases.map((p,i)=>[i+1,p.name]),MK.lostPhase):''}`}
else if(s===3)h+=`<p>What earns the marks. They add up to 90, and 10 more are for keeping the limits.</p><ul class="res">${MK.marks.map((m,i)=>`<li class="tritem"><span><b>${esc(m.n)}</b><small class="note">${MK_TYPES[m.t]} · ${m.max} points</small></span><button class="btn sm" data-mk="delmark" data-v="${i}">Remove</button></li>`).join('')}</ul><p class="${total===90?'good':'note'}">${total} of 90</p>${mkMarkForm()}${mkIn('pass','Pass mark, out of 100','number','min="11" max="100"')}`;
else{const x=MK.solved;h+=`<p>Solve it yourself before you share it. You get it exactly as others will, and it is marked the same way. Your answer becomes the example solution.</p>
<div class="row"><button class="btn pri" data-mk="try">Try it</button></div>
${x?`<p>Last try: <b>${x.score}</b> of 100.${x.score<MK.pass?' That is below the pass mark, so it may be too hard, or something is set wrong.':''}</p>${x.asGiven>=MK.pass?`<p class="bad">The starting plan already earns ${x.asGiven} before anything is done. It is too easy.</p>`:''}`:''}
<h3>Share it</h3><p class="note">The file holds the plan, the text and your example solution, and anyone who opens it could read the answer. Check it uses made-up places and figures.</p><div class="row"><button class="btn pri" data-mk="save">Save scenario file</button></div>`}
return h+(mkMsg?`<p class="trhint" role="status">${esc(mkMsg)}</p>`:'')+nx}
function mkClick(b){const D=b.dataset;
if(D.mks!=null){MK.step=+D.mks;mkMsg='';mkStore();trRender()}else if(D.mk==='step'){MK.step=+D.v;mkMsg='';mkStore();trRender()}else if(D.mk==='addmark')mkAddMark();
else if(D.mk==='delmark'){MK.marks.splice(+D.v,1);mkStore();trRender()}else if(D.mk==='try')mkTry();else if(D.mk==='save')mkSave()}
function mkChange(t){if(t.id==='mktype'){mkNewType=t.value;trRender();return}
if(t.dataset.mkst){const f=MK.stn[t.dataset.mkst]||(MK.stn[t.dataset.mkst]={});f[t.dataset.v]=t.checked;if(t.checked&&t.dataset.v==='hold')f.move=false;if(t.checked&&t.dataset.v==='move')f.hold=false;mkStore();trRender();return}
const k=t.dataset.mkf;if(!k)return;MK[k]=typeof MK[k]==='number'?(isFinite(+t.value)?+t.value:MK[k]):t.value;mkStore()}
