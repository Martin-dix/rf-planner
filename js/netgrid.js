/* RF coverage planner: the stations and nets grid (Nets section): who is on what, and does it work.
   One row per friendly station in chain-of-command order, one column per net, and in each cell the chance of reaching that net's
   control station in the phase shown, with everyone halted. It uses the same routes as the Network tool (netReach in tools.js), so rebros
   and satcom bridges count, and says when a figure depends on one. Tapping a cell, a net or a station opens it for editing.
   On a computer the grid covers the map while Nets is open; on a phone it is a list of one net at a time. */
const NG={view:'grid',sel:null,data:null,run:0,busy:false,cache:new Map(),sig:'',undo:[],del:0,msg:'',mnet:'',q:0};
try{if(localStorage.getItem('rfplanner.netview')==='map')NG.view='map'}catch(e){}
const ngMob=()=>typeof mob!=='undefined'&&mob.on;
const ngOpen=()=>!$('p-nets').hidden&&NG.view==='grid';

/* ---------- the figures ---------- */
// Friendly stations on the map, each under the station it reports to: [{s, d (depth)}].
function ngRows(){const S=pcFS(),seen=new Set(),out=[],rank=s=>s.role==='hq'?0:s.role==='trunk'?1:s.role==='rebro'?2:3;
const add=(s,d)=>{if(seen.has(s))return;seen.add(s);out.push({s,d});S.filter(q=>q.up===s.id).sort((a,b)=>rank(a)-rank(b)||a.id-b.id).forEach(q=>add(q,d+1))};
S.filter(s=>!S.some(q=>q.id===s.up&&q!==s)).sort((a,b)=>rank(a)-rank(b)||a.id-b.id).forEach(s=>add(s,0));
S.forEach(s=>add(s,0)); // stations that report to each other in a loop
return out}
const ngOn=(s,name)=>s.radios.filter(r=>r.net===name&&!isTr(r.band));
// The nets: those in the frequency plan first (even with nobody on them yet), then any other net name in use.
function ngNames(S){const n=new Set(netPlan.map(q=>q.name));for(const s of S)for(const r of s.radios)if(!isTr(r.band))n.add(r.net);return[...n]}
const ngQ=p=>p*100>=set.pGood?2:p*100>=set.pMin?1:0;
/* One net: its control station and, for every other station on it, {r (its radio), q (2 good, 1 weak, 0 fails), p, via, hops, d, same}.
   A good direct link is shown as direct, even where a route over satcom would score higher. same: shares a frequency with control. */
function ngNet(name,S,linkOf){const M=S.filter(s=>ngOn(s,name).length),cells=new Map();if(!M.length)return{name,ctl:null,cells,n:0};const ctl=pcCtl(M);
if(M.length>1)for(const x of netReach(name,ctl,S,linkOf,null).rows){let b=null;for(const r of ngOn(x.s,name))for(const c of ngOn(ctl,name)){if(!lnk(r,c))continue;const v=linkOf({s:ctl,r:c},{s:x.s,r});if(!b||v.p>b.p)b={r,p:v.p}}
const base={d:x.d,same:!!b};if(b&&ngQ(b.p)===2||!x.ok)cells.set(x.s.id,{...base,r:b?b.r:x.r0,q:b?ngQ(b.p):0,p:b?b.p:0,via:'',hops:[]});
else{const sat=x.hops.some(h=>/satcom|SVB/.test(h)),reb=x.hops.some(h=>!/satcom|SVB/.test(h));cells.set(x.s.id,{...base,r:x.r0,q:x.good?2:1,p:x.p,via:[reb?'rebro':'',sat?'satcom':''].filter(Boolean).join(' + '),hops:x.hops})}}
return{name,ctl:ctl.id,cells,n:M.length}}
// What every link depends on besides the two radios and where they are. A change here empties the store of links.
function ngSig(){const{layer,grid,sum,ringKm,syms,...s}=set;return JSON.stringify([s,phases,ph,AO,AREA,tver,typeof ohVer==='number'?ohVer:0,!!(typeof NV!=='undefined'&&NV.mod)])}
function ngLinker(){const sig=ngSig();if(sig!==NG.sig||NG.cache.size>20000){NG.cache.clear();NG.sig=sig}
const K=new Map(),key=x=>{let k=K.get(x.r);if(!k){k=JSON.stringify([Math.round(x.s.x),Math.round(x.s.y),x.r]);K.set(x.r,k)}return k};
return(x,y)=>{if(x.r.id>y.r.id)[x,y]=[y,x];const k=key(x)+key(y);let v=NG.cache.get(k);if(!v){const A=ent(x.s,x.r),B=ent(y.s,y.r),m=linkM(A,B),sg=LSG;v={p:prob(m,A.f,sg),m,sg};NG.cache.set(k,v)}return v}}
// Trunk links by station: {n, up}. A link is up when it is good with 60% Fresnel clearance, as in Trunk > Link check.
function ngTrunk(){const T=new Map(),of=s=>{if(!T.has(s.id))T.set(s.id,{L:[]});return T.get(s.id)};
for(const{A,B}of trunkLinks()){const e=tlinkEval(A,B,+A.h,+B.h),q=e.good&&e.clear?2:e.p*100>=set.pMin?1:0;of(A.site).L.push({to:B.site.name,q,e});of(B.site).L.push({to:A.site.name,q,e})}return T}
// Satcom by station: the links it has and the nets each carries.
function ngSat(){const T=new Map();for(const s of pcFS())if(scOn(s))T.set(s.id,{L:[]});for(const l of scLinks())for(const[a,b]of[[l.a,l.b],[l.b,l.a]])if(T.has(a.id))T.get(a.id).L.push({to:b.name,q:l.keys.length?2:1,keys:l.keys});return T}
const ngWorst=c=>c.L.length?Math.min(...c.L.map(l=>l.q)):1;
function ngBuild(){const rows=ngRows(),S=rows.map(r=>r.s),L=ngLinker();return{rows,nets:ngNames(S).map(n=>ngNet(n,S,L)),trunk:ngTrunk(),sat:ngSat()}}
function ngCount(D){const c=[0,0,0];if(D)for(const n of D.nets)for(const x of n.cells.values())c[x.q]++;return c}
const ngPc=c=>c.p>=.995?'>99%':c.p<.005?'<1%':(c.q===2?Math.round(100*c.p):Math.floor(100*c.p))+'%';

/* Work everything out, a net at a time so the page stays responsive, then show it. */
function ngQueue(){clearTimeout(NG.q);if(ngOpen())NG.q=setTimeout(ngRun,30)}
async function ngRun(){const run=++NG.run;if(!terrainReady){NG.data=null;NG.busy=false;return ngPaint()}NG.busy=true;ngState();
try{aimAll();hfSync();if(nvSync()&&!NV.mod){await nvLoad();if(run!==NG.run)return;nvSync()}MSET=set.model;itmSync();
const rows=ngRows(),S=rows.map(r=>r.s),L=ngLinker(),nets=[];let t0=performance.now();
for(const n of ngNames(S)){nets.push(ngNet(n,S,L));if(performance.now()-t0>30){await new Promise(r=>setTimeout(r,0));if(run!==NG.run)return;t0=performance.now()}}
NG.data={rows,nets,trunk:ngTrunk(),sat:ngSat()};NG.err=''}catch(e){console.warn(e);NG.err=e.message||String(e)}
if(run!==NG.run)return;NG.busy=false;ngPaint()}

/* ---------- changing the plan from the grid, with undo ---------- */
const ngSnap=()=>JSON.stringify([st,netPlan,nid,rnid,nnid]);
function ngDo(fn){const before=ngSnap();NG.msg='';fn();syncNets();aimAll();hfSync();syncPos();const after=ngSnap();if(after===before)return ngPaint();
NG.undo.push({before,after});if(NG.undo.length>20)NG.undo.shift();ngShow()}
function ngShow(){save();renderNets();renderList();analyse();ngPaint()}
// Undo only steps back over changes made here: anything changed elsewhere since clears it, so it can't wipe that out.
function ngCanUndo(){const u=NG.undo[NG.undo.length-1];if(!u)return false;if(u.after===ngSnap())return true;NG.undo=[];return false}
function ngUndo(){if(!ngCanUndo())return;const u=NG.undo.pop();[st,netPlan,nid,rnid,nnid]=JSON.parse(u.before);if(!byId(sel))sel=st[0]?st[0].id:null;
if(NG.sel&&NG.sel.net&&!ngNames(pcFS()).includes(NG.sel.net))NG.sel=null;NG.msg='Undone.';ngShow()}
// Edit one radio through the Stations editor's own rules (limits, bands, pointing).
function ngRadio(t){const o=radioOf(+t.dataset.rid);if(!o)return;const keep=editId;ngDo(()=>{editId=o.s.id;try{editRadio({dataset:{rf:t.dataset.ngf,rid:t.dataset.rid},value:t.value,checked:t.checked})}finally{editId=keep}});if(stView==='edit')renderEdit()}
// Put a station on a net: a new radio on the net's Main (or the frequency its control uses, for a net that isn't in the plan).
function ngJoin(s,name){const n=netPlan.find(q=>q.name===name);let r;
if(n){const sn=netKeys(n).find(k=>n.f[k]!=null)||'main';r=RB(n.band,{net:n.name,nid:n.id,sn,...(n.f[sn]!=null?{f:n.f[sn]}:{})})}
else{const M=pcFS().filter(q=>ngOn(q,name).length);if(!M.length)return null;const c=ngOn(pcCtl(M),name)[0];r=RB(c.band,{net:name,f:c.f})}
if(r.band==='vhf'&&(s.role==='hq'||s.role==='rebro'))r.h=10;s.radios.push(r);return r}
function ngLeave(rid){const o=radioOf(rid);if(!o||o.s.radios.length<2)return false;unlinkR(o.r);o.s.radios=o.s.radios.filter(r=>r!==o.r);if(typeof scTidy==='function')scTidy();return true}
function ngPower(name,w){let c=0;for(const s of pcFS())for(const r of ngOn(s,name))if(r.p!==w){r.p=w;c++}return c}

/* ---------- showing it ---------- */
const NG_W=['Fails','Weak','Good'],NG_K=['bad','weak','ok'];
const ngBadge=s=>typeof milBadge==='function'&&milBadge(s)||`<span class="sy f" aria-hidden="true"><b>${code(s)}</b></span>`;
const ngIs=(k,a,b)=>{const s=NG.sel;return!!s&&s.k===k&&(k==='cell'?s.id===a&&s.net===b:k==='net'?s.net===a:s.id===a)};
function ngChip(n,s){if(n.ctl===s.id)return n.n>1?'<span class="ngc ctl">Control</span>':'<span class="ngc ctl">Alone</span>';const c=n.cells.get(s.id);if(!c)return'';
const sub=[c.r.nid&&c.r.sn&&c.r.sn!=='main'?SNL[c.r.sn]:'',c.via?'via '+c.via:''].filter(Boolean).join(' · ');
return `<span class="ngc ${NG_K[c.q]}">${c.q===2?'':`<i aria-hidden="true">${c.q?'▲':'✕'}</i> `}${ngPc(c)}</span>${sub?`<small>${esc(sub)}</small>`:''}`}
function ngLabel(n,s){if(n.ctl===s.id)return`${s.name}, control for ${n.name}`;const c=n.cells.get(s.id);return c?`${s.name} on ${n.name}: ${NG_W[c.q].toLowerCase()}, ${ngPc(c)}${c.via?', via '+c.via:''}`:`${s.name} is not on ${n.name}`}
function ngFreq(name){const n=netPlan.find(q=>q.name===name);if(n)return[n.f.main!=null?String(n.f.main):'No Main set',n.f.alt!=null?'Alt '+n.f.alt:''];
const F=[...new Set(pcFS().flatMap(s=>ngOn(s,name).map(r=>r.f)))];return[F.slice(0,2).join(', ')+(F.length>2?'…':''),'']}
function ngTable(D){const tr=D.trunk.size||D.rows.some(x=>x.s.radios.some(r=>isTr(r.band))),sc=D.sat.size,nT=[...D.trunk.values()].reduce((a,t)=>a+t.L.length,0)/2,nS=[...D.sat.values()].reduce((a,t)=>a+t.L.length,0)/2,cl=netClashes(),bad=name=>{const n=netPlan.find(q=>q.name===name);return n&&cl.has(n.id)};
const btn=(cls,a,r,c,l,h)=>`<button class="${cls}" ${a} data-r="${r}" data-c="${c}" tabindex="-1"${l?` aria-label="${esc(l)}"`:''}>${h}</button>`;
const ext=(T,s,r,c,w)=>{const t=T.get(s.id);if(!t)return '';const q=ngWorst(t),n=[0,1,2].map(k=>t.L.filter(l=>l.q===k).length),x=!t.L.length?'No link':q===2?'Up':n.filter(Boolean).length>1?[[2,'up'],[1,'weak'],[0,'down']].filter(([k])=>n[k]).map(([k,l])=>n[k]+' '+l).join(', '):q?'Weak':'Down';
return btn('ngcell',`data-ngs="${s.id}" data-x="${w}"`,r,c,`${s.name}, ${w}: ${x}`,`<span class="ngx ${q===2?'':NG_K[q]}">${q===2?'':`<i aria-hidden="true">${q?'▲':'✕'}</i> `}${x}</span>`)};
return `<table class="ngt" role="grid" aria-label="Stations and nets"><thead><tr><th scope="col">Station</th>${D.nets.map((n,i)=>{const f=ngFreq(n.name);return `<th scope="col"${ngIs('net',n.name)?' class="on"':''}>${btn('ngnet',`data-ngn="${esc(n.name)}"`,0,i+1,'',`<b>${esc(n.name)}</b><span>${esc(f[0])}</span><span>${esc(f[1])}</span>${bad(n.name)?'<span class="ngw">▲ Check frequencies</span>':''}`)}</th>`}).join('')}${tr?`<th scope="col"><div class="ngnet"><b>Trunk</b><span>${nT} link${nT===1?'':'s'}</span></div></th>`:''}${sc?`<th scope="col"><div class="ngnet"><b>Satcom</b><span>${nS} link${nS===1?'':'s'}</span></div></th>`:''}</tr></thead>
<tbody>${D.rows.map(({s,d},j)=>`<tr><th scope="row"${ngIs('st',s.id)?' class="on"':''}>${btn('ngst',`data-ngs="${s.id}" style="padding-left:${10+Math.min(d,4)*16}px"`,j+1,0,'',`${ngBadge(s)}<span>${esc(s.name)}</span>`)}</th>${D.nets.map((n,i)=>{const h=ngChip(n,s);return `<td${ngIs('cell',s.id,n.name)?' class="on"':''}>${btn('ngcell'+(h?'':' none'),`data-ngs="${s.id}" data-ngn="${esc(n.name)}"`,j+1,i+1,ngLabel(n,s),h||'<span aria-hidden="true">+</span>')}</td>`}).join('')}${tr?`<td>${ext(D.trunk,s,j+1,D.nets.length+1,'trunk')}</td>`:''}${sc?`<td>${ext(D.sat,s,j+1,D.nets.length+1+(tr?1:0),'satcom')}</td>`:''}</tr>`).join('')}</tbody></table>`}
function ngHead(){if(NG.err)return 'Could not work out the links';if(!NG.data)return terrainReady?'Working out the links…':'';const[b,w,g]=ngCount(NG.data),n=b+w+g;return n?`${g} of ${n} good${w?`, ${w} weak`:''}${b?`, ${b} fail${b===1?'s':''}`:''}`:'No nets with two stations yet'}
const ngSeg=()=>[['grid',ngMob()?'Who can talk':'Grid'],['map',ngMob()?'Frequencies':'Map']].map(([k,n])=>`<button class="mb" data-ngv="${k}" aria-pressed="${NG.view===k}">${n}</button>`).join('');
function ngFoot(){const ck=netClashes().size;return `Each figure is the chance of reaching the net's control station in <b>${esc(phName())}</b>, with everyone halted. Green is good (${set.pGood}% or more on every link), ▲ is weak, ✕ fails (under ${set.pMin}%). “Via” means there is no good direct link, so it depends on a rebro or satcom.${ck?` <b class="warn">${ck} net${ck===1?' has':'s have'} a frequency to check.</b>`:netPlan.length?' No frequency in the plan is used twice or is too close to another.':''}`}
const ngEmpty=()=>!terrainReady?`<p class="lead">${terrErr?'The terrain could not be loaded.':'Loading terrain…'}</p><p class="note">The figures need terrain heights for the area.</p>`:NG.err?`<p class="lead">The links could not be worked out.</p><p class="note">${esc(NG.err)}</p>`:'<p class="lead">No stations yet.</p><p class="note">Add an HQ and the stations it talks to, and they appear here with their nets.</p>';
// The updating message, without redrawing the grid.
function ngState(){$('ngsum').textContent=ngHead()+(NG.busy&&NG.data?' · updating…':'');if(ngMob()&&typeof mobPeek==='function')mobPeek()}

/* The panel beside the grid: what needs attention, or the cell, net or station chosen. Its status and its fields are kept apart, so new
   figures arriving don't wipe out something half typed. */
const ngF=(r,k,l,step)=>`<label>${l}<input type="number" step="${step}" data-ngf="${k}" data-rid="${r.id}" data-k="${k}${r.id}" value="${r[k]}" inputmode="decimal"></label>`;
function ngRadioForm(s,r,many){const n=r.nid&&netPlan.find(q=>q.id===r.nid),ha=r.f<30&&r.ha,K=n?netKeys(n).filter(k=>n.f[k]!=null):[];
return `${many?`<h4>${esc(rk(r))}</h4>`:''}<div class="grid2">${n?`<label>Channel<select data-ngf="sn" data-rid="${r.id}" data-k="sn${r.id}">${K.map(k=>`<option value="${k}"${k===r.sn?' selected':''}>${SNL[k]}, ${n.f[k]} MHz</option>`).join('')||'<option>No frequencies set</option>'}</select></label>`:ngF(r,'f','Frequency (MHz)',.0125)}${ngF(r,'p','Power (W)',1)}${ha?'':ngF(r,'h','Mast height, halted (m)',.5)+ngF(r,'g','Antenna gain (dBi)',.5)}${ngF(r,'s','Sensitivity (dBm)',1)}</div>
${ha?`<p class="note">Antenna: ${esc(HF_ANT[r.ha]?HF_ANT[r.ha].n:'')}. Change it in the station's page.</p>`:''}${r.om?`<p class="note">On the move: ${r.omh} m, ${r.omg} dBi.</p>`:''}
${s.radios.length>1?`<div class="row"><button class="btn warn sm" data-ngb="leave" data-rid="${r.id}" data-k="lv${r.id}">${NG.del===r.id?'Confirm: remove this radio':'Take off this net'}</button></div>`:''}`}
function ngPanel(D){const S=NG.sel,s=S&&S.id&&byId(S.id),x='<button class="mvx" data-ngb="close" data-k="x" aria-label="Close">×</button>',full=s?`<div class="row"><button class="btn" data-ngb="full" data-k="full">Open ${esc(s.name)}</button><button class="btn" data-ngb="where" data-k="where">Show on map</button></div>`:'';
if(S&&S.k==='cell'&&s){const n=D.nets.find(q=>q.name===S.net),c=n&&n.cells.get(s.id),R=ngOn(s,S.net),ctl=n&&byId(n.ctl);let st1='';
if(n&&n.ctl===s.id)st1=n.n>1?`<p>Control station for this net. The other ${n.n-1} station${n.n===2?' is':'s are'} measured to here.</p>`:'<p>The only station on this net so far.</p>';
else if(c&&ctl)st1=`<p><span class="ngc ${NG_K[c.q]}">${NG_W[c.q]} ${ngPc(c)}</span> ${c.d.toFixed(1)} km from ${esc(ctl.name)}</p><p class="note">${c.hops.length?`Route: ${c.hops.join(' → ')}. There is no good direct link.`:c.same?c.q===2?'Direct link.':c.q?'Direct link. No rebro or satcom route does better.':'This is the direct link, and no rebro or satcom route reaches it.':`Not on the same frequency as ${esc(ctl.name)}, and no rebro joins them.`}</p>`;
return{t:`${esc(s.name)} on ${esc(S.net)}`,x,st:st1,f:R.length?R.map(r=>ngRadioForm(s,r,R.length>1)).join('')+full:`<p>${esc(s.name)} isn't on this net.</p><div class="row"><button class="btn pri" data-ngb="join" data-k="join">Add ${esc(s.name)} to ${esc(S.net)}</button></div><p class="note">Adds a radio with the band's generic power, gain and sensitivity. Set your own figures afterwards.</p>`}}
if(S&&S.k==='net'){const n=netPlan.find(q=>q.name===S.net),d=D.nets.find(q=>q.name===S.net),M=pcFS().filter(q=>ngOn(q,S.net).length),R=M.flatMap(q=>ngOn(q,S.net)),w=n&&netClashes().get(n.id)||[],P=new Set(R.map(r=>r.p)),ctl=d&&byId(d.ctl);let f='';
if(n){const B=BANDS[n.band];f=`<div class="grid2"><label>Net name<input data-nf="name" data-nid="${n.id}" data-k="nm" value="${esc(n.name)}" maxlength="30"></label><label>Band<select data-nf="band" data-nid="${n.id}" data-k="bd">${NET_BANDS.map(b=>`<option value="${b}"${b===n.band?' selected':''}>${BANDS[b].n}</option>`).join('')}</select></label></div><div class="snf">${netKeys(n).map(k=>`<label>${SNL[k]}<input type="number" step="${n.band==='hf'?.0005:SPACING}" min="${B.lo}" max="${B.hi}" data-nf="f" data-sn="${k}" data-nid="${n.id}" data-k="f${k}" value="${n.f[k]??''}" placeholder="—" inputmode="decimal"></label>`).join('')}</div>`}
else f='<p class="note">This net isn\'t in the frequency plan, so each radio has its own typed frequency. For a VHF or HF net, <b>Build from my stations</b> under Map adds it to the plan.</p>';
const on=k=>n&&R.some(r=>r.nid===n.id&&r.sn===k),mv=(to,l)=>`<button class="btn" data-ngb="move" data-to="${to}" data-k="mv${to}">Move all of ${esc(S.net)} to ${l}</button>`;
return{t:esc(S.net),x,st:`<p>${M.length} station${M.length===1?'':'s'}${ctl&&M.length>1?`, control ${esc(ctl.name)}`:''}</p>${w.length?`<ul class="netwarn">${w.map(t=>`<li>${t}</li>`).join('')}</ul>`:''}`,
f:f+(R.length?`<h4>Change every radio on this net</h4>${n?`<div class="row">${n.f.alt!=null&&on('main')?mv('alt','Alt'):''}${n.f.main!=null&&on('alt')?mv('main','Main'):''}</div>`:''}<label>Power for all ${R.length} radios (W)<input type="number" min="0.1" step="1" data-ngp="1" data-k="pw" value="${P.size===1?[...P][0]:''}" placeholder="Mixed: ${[...P].sort((a,b)=>a-b).join(', ')}" inputmode="decimal"></label>`:'<p class="note">Nobody is on this net yet. Tap <b>+</b> in its column to add a station.</p>')}}
if(S&&S.k==='st'&&s){const L=[];for(const n of D.nets){if(n.ctl===s.id)L.push([n.name,'<span class="ngc ctl">Control</span>',n.name]);else if(n.cells.has(s.id)){const c=n.cells.get(s.id);L.push([n.name,`<span class="ngc ${NG_K[c.q]}">${ngPc(c)}</span>`,n.name])}}
const t=D.trunk.get(s.id),sc=D.sat.get(s.id),up=byId(s.up);
return{t:esc(s.name),x,st:`<p>${ROLES[s.role].n}${up?`, reports to ${esc(up.name)}`:''}</p><ul class="res">${L.map(([n,c,k])=>`<li><button class="linkbtn" data-ngs="${s.id}" data-ngn="${esc(k)}" data-k="go${esc(k)}">${esc(n)}</button>${c}</li>`).join('')}${t?t.L.map(l=>`<li><span>Trunk to ${esc(l.to)}</span><span class="ngc ${NG_K[l.q]}">${ngPc({p:l.e.p,q:l.q})}${l.e.good&&!l.e.clear?', path obstructed':''}</span></li>`).join(''):''}${sc?sc.L.map(l=>`<li><span>Satcom to ${esc(l.to)}</span><span>${l.keys.length?'carries '+l.keys.map(esc).join(', '):'<span class="ngc weak">carries no net</span>'}</span></li>`).join(''):''}</ul>${t?'<div class="row"><button class="btn sm" data-ngb="trunk" data-k="trunk">Trunk link check</button></div>':''}`,f:full}}
const P=[];for(const n of D.nets)for(const[id,c]of n.cells)if(c.q<2)P.push({id,n:n.name,c});P.sort((a,b)=>a.c.q-b.c.q||a.c.p-b.c.p);
return{t:P.length?'Look at these first':'Every net works',x:'',st:P.length?`<ul class="res ngprob">${P.slice(0,12).map(p=>`<li><button class="linkbtn" data-ngs="${p.id}" data-ngn="${esc(p.n)}" data-k="p${p.id}${esc(p.n)}">${esc(pcName(p.id))} on ${esc(p.n)}</button><span class="ngc ${NG_K[p.c.q]}">${NG_W[p.c.q]} ${ngPc(p.c)}</span></li>`).join('')}</ul>${P.length>12?`<p class="note">And ${P.length-12} more in the grid.</p>`:''}`:ngCount(D)[2]?'<p>Every station has a good route to control on every net it is on.</p>':'<p>Nets appear here once two stations share one.</p>',f:'<p class="note">Tap a figure to change that radio, <b>+</b> to add a station to a net, a net\'s name to change its frequencies or every radio on it, or a station to see all its nets.</p>'}}
function ngSide(D){const e=$('ngside');if(!D){e.hidden=true;return}e.hidden=ngMob()&&!NG.sel;if(e.hidden)return;const p=ngPanel(D),a=document.activeElement,inF=a&&$('ngform').contains(a),same=e.dataset.sel===JSON.stringify(NG.sel);
$('nghd').innerHTML=`<h3>${p.t}</h3>${p.x}`;ngSwap($('ngstat'),p.st);
if(!(same&&inF&&a.tagName==='INPUT'&&a.value!==a.defaultValue))ngSwap($('ngform'),p.f);if(!same)e.scrollTop=0;e.dataset.sel=JSON.stringify(NG.sel)}
// Replace some HTML, keeping the keyboard where it was.
function ngSwap(el,h){if(el._h===h&&!el.querySelector(':focus'))return;const a=document.activeElement,k=a&&el.contains(a)?a.dataset:null,q=k&&(k.k!=null?`[data-k="${CSS.escape(k.k)}"]`:k.r!=null?`[data-r="${k.r}"][data-c="${k.c}"]`:'');el.innerHTML=h;el._h=h;if(q){const t=el.querySelector(q);if(t)t.focus({preventScroll:true})}}
function ngPhone(D){const box=$('ngmob');if(!D||!D.nets.length)return ngSwap(box,D&&D.rows.length?'<p class="note">No nets yet. Add one under Frequencies.</p>':ngEmpty());
if(!D.nets.some(n=>n.name===NG.mnet)){const b=D.nets.find(n=>[...n.cells.values()].some(c=>c.q<2))||D.nets[0];NG.mnet=b.name}const n=D.nets.find(q=>q.name===NG.mnet),M=D.rows.filter(r=>n.ctl===r.s.id||n.cells.has(r.s.id)),O=D.rows.filter(r=>!M.includes(r)),cnt=q=>[...q.cells.values()].filter(c=>c.q<2).length;
const side=$('ngside');$('ngpark').appendChild(side); // keep the panel out of what is about to be replaced
ngSwap(box,`<div class="row"><label style="flex:1 1 180px">Net<select id="ngmnet" data-k="mnet">${D.nets.map(q=>`<option${q===n?' selected':''} value="${esc(q.name)}">${esc(q.name)}${cnt(q)?` (${cnt(q)} to look at)`:''}</option>`).join('')}</select></label><button class="btn" style="align-self:end" data-ngn="${esc(n.name)}" data-k="mn" aria-expanded="${ngIs('net',n.name)}">Net settings</button><button class="btn" style="align-self:end" data-ngb="undo" data-k="undo"${ngCanUndo()?'':' disabled'}>Undo</button></div>
${ngIs('net',n.name)?'<div class="ngslot"></div>':''}<ul class="ngl">${M.map(({s})=>`<li><button data-ngs="${s.id}" data-ngn="${esc(n.name)}" data-k="m${s.id}" aria-expanded="${ngIs('cell',s.id,n.name)}">${ngBadge(s)}<b>${esc(s.name)}</b><span class="ngr">${ngChip(n,s)}</span></button>${ngIs('cell',s.id,n.name)?'<div class="ngslot"></div>':''}</li>`).join('')||'<li class="note">Nobody is on this net yet.</li>'}</ul>
${O.length?`<label style="margin-top:10px">Add a station to ${esc(n.name)}<select id="ngmadd" data-k="madd"><option value="">Choose a station</option>${O.map(({s})=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>`:''}<p class="note">${ngFoot()}</p>`);
const slot=box.querySelector('.ngslot');if(slot)slot.appendChild(side);else if(NG.sel){NG.sel=null}}
function ngPaint(){const m=ngMob(),on=ngOpen(),big=on&&!m;$('ngseg').innerHTML=ngSeg();$('ngwrap').hidden=!big;$('mapcol').inert=big;$('p-nets').classList.toggle('under',big);$('ngmob').hidden=!(on&&m);$('netsbody').hidden=on&&m;if(!on)return;
const D=NG.data&&NG.data.rows.length?NG.data:null;if(D&&NG.sel&&NG.sel.id&&!byId(NG.sel.id))NG.sel=null;
if(m){ngPhone(D);ngSide(D);ngState();return}if($('ngside').parentNode!==$('ngwrap'))$('ngwrap').appendChild($('ngside'));
$('ngseg2').innerHTML=ngSeg();$('ngundo').disabled=!ngCanUndo();$('ngmsg').textContent=NG.msg;ngSwap($('ngtab'),D?ngTable(D):NG.busy&&terrainReady?'<p class="note">Working out the links…</p>':ngEmpty());$('ngfoot').innerHTML=D?ngFoot():'';ngRove();ngSide(D);ngState()}
// One stop for the Tab key in the grid; the arrow keys move between cells.
function ngRove(r,c){const T=$('ngtab');if(!T.querySelector('[data-r]'))return;const has=T.querySelector('[data-r][tabindex="0"]'),want=r!=null?T.querySelector(`[data-r="${r}"][data-c="${c}"]`):document.activeElement&&T.contains(document.activeElement)&&document.activeElement.dataset.r!=null?document.activeElement:has||T.querySelector('td.on button')||T.querySelector('[data-r]');
if(!want)return;if(has)has.tabIndex=-1;want.tabIndex=0;return want}
$('ngtab').addEventListener('keydown',e=>{const b=e.target.closest('[data-r]'),d={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!b||!d)return;e.preventDefault();let r=+b.dataset.r,c=+b.dataset.c;
for(let i=0;i<60;i++){r+=d[0];c+=d[1];if(r<0||c<0)return;const t=ngRove(r,c);if(t){t.focus();t.scrollIntoView({block:'nearest',inline:'nearest'});return}}});

/* ---------- taps and edits ---------- */
function ngView(v){NG.view=v;try{localStorage.setItem('rfplanner.netview',v)}catch(e){}NG.sel=null;if(v==='grid'){if(typeof PB!=='undefined'&&PB.on)pbOpen(false);ngPaint();ngRun()}else{renderNets();ngPaint();requestAnimationFrame(()=>size())}}
function ngPick(o){NG.del=0;NG.msg='';if(stView!=='list'){stView='list';renderList()}const same=NG.sel&&JSON.stringify(NG.sel)===JSON.stringify(o);NG.sel=same&&ngMob()?null:o;if(o&&o.id)sel=o.id;ngPaint()}
function ngStation(id){if(ngMob()){mobTab('stn','full');stOpen(id);return}NG.sel=null;if(!inspWide())openTab('stn');stOpen(id);ngPaint()}
function ngClick(e){const b=e.target.closest('button');if(!b)return;const D=b.dataset,S=NG.sel;if(D.ngv){if(D.ngv!==NG.view)ngView(D.ngv);return}
const k=D.ngb;if(k){if(k!=='leave')NG.del=0;
if(k==='close')ngPick(null);
else if(k==='undo')ngUndo();
else if(k==='net'){let n;ngDo(()=>{let i=netPlan.length+1;while(ngNames(pcFS()).includes('Net '+i))i++;n={id:nnid++,name:'Net '+i,band:'vhf',f:{}};netPlan.push(n)});NG.sel={k:'net',net:n.name};ngPaint();const i=$('ngform').querySelector('[data-nf=name]');if(i){i.focus();i.select()}}
else if(k==='station'){openTab('stn');const r=$('newrole');if(r)r.focus()}
else if(k==='full'&&S)ngStation(S.id);
else if(k==='where'&&S){const s=byId(S.id);sel=s.id;if(ngMob())mobTab('stn','peek');else ngView('map');requestAnimationFrame(()=>{size();zoomTo(s.x,s.y,4000);draw()})}
else if(k==='trunk'){trView='check';if(ngMob())mobTab('trunk','full');else openTab('trunk')}
else if(k==='join'&&S){const s=byId(S.id);ngDo(()=>ngJoin(s,S.net))}
else if(k==='leave'){const id=+D.rid;if(NG.del!==id){NG.del=id;return ngPaint()}NG.del=0;ngDo(()=>ngLeave(id))}
else if(k==='move'&&S){const n=netPlan.find(q=>q.name===S.net);if(n)ngDo(()=>netMoveAll(n.id,D.to))}
return}
if(D.ngs&&D.ngn)ngPick({k:'cell',id:+D.ngs,net:D.ngn});else if(D.ngn)ngPick({k:'net',net:D.ngn});else if(D.ngs)ngPick({k:'st',id:+D.ngs})}
function ngChange(e){const t=e.target,D=t.dataset;if(t.id==='ngmnet'){NG.mnet=t.value;NG.sel=null;return ngPaint()}
if(t.id==='ngmadd'){const s=byId(+t.value);if(s){ngDo(()=>ngJoin(s,NG.mnet));NG.sel={k:'cell',id:s.id,net:NG.mnet};ngPaint()}return}
// after the event has finished, so the next field keeps the focus
const go=f=>setTimeout(f,0);
if(D.ngf)go(()=>ngRadio(t));
else if(D.ngp){const v=+t.value;if(t.value!==''&&isFinite(v)&&NG.sel)go(()=>ngDo(()=>ngPower(NG.sel.net,Math.max(.1,v))))}
else if(D.nf){const n=netPlan.find(q=>q.id==D.nid);if(n)go(()=>ngDo(()=>{const was=n.name;netInput(t);if(NG.mnet===was)NG.mnet=n.name;NG.sel={k:'net',net:n.name}}))}}
for(const id of['ngwrap','ngmob','ngseg']){$(id).addEventListener('click',ngClick);$(id).addEventListener('change',ngChange)}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ngOpen()&&NG.sel&&stView==='list')ngPick(null)});
// The station page's map buttons need the map.
$('edit').addEventListener('click',e=>{if(e.target.closest('#stgo,#stmove,#stdup')&&ngOpen()&&!ngMob()){NG.view='map';ngPaint();size();draw()}});
// Shown while Nets is open, and worked out again after any change to the plan, the phase or the terrain.
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='nets'&&NG.view==='grid'&&typeof PB!=='undefined'&&PB.on)pbOpen(false);ngPaint();ngQueue()});
{const a0=analyse;analyse=function(){const r=a0.apply(this,arguments);ngQueue();return r}}
if(MOB_Q.addEventListener)MOB_Q.addEventListener('change',()=>{ngPaint();ngQueue()});
