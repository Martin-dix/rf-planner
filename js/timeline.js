/* RF coverage planner: the timeline and the Problems list.
   The timeline sits along the bottom on a computer, whichever section is open: the phases, with a strip under them marked where any net
   or trunk link is weak or lost. Expanded, it has a row for each net (who loses it and when) or for each station (its moves). Dragging
   along it or pressing play shows the plan at that time on the map (playback, js/playback.js).
   Problems lists the same gaps as a to-do list, worst first, then frequency clashes and weak points (js/problems.js). Both read the
   results worked out in js/pbcomms.js. */
const TL={open:false,view:'nets',sel:'',raf:0};
try{TL.open=localStorage.getItem('rfplanner.timeline')==='open'}catch(e){}

/* ---------- the gaps ---------- */
// A gap split into the stretches where comms are lost (q 0) and only weak (q 1): [{q, t0, t1}].
function tlRuns(g){const S=PC.steps,R=[];for(let i=g.i0;i<=g.i1&&i<S.length;i++){const x=S[i],r=g.trunk?x.trunk.find(l=>l.a===g.id&&l.b===g.id2):x.nets[g.net]&&x.nets[g.net].rows.find(r=>r.id===g.id);if(!r||r.q>1)continue;
const l=R[R.length-1],t1=(S[i+1]||x).t;if(l&&l.q===r.q&&l.t1===x.t)l.t1=t1;else R.push({q:r.q,t0:x.t,t1})}return R}
/* One problem for each station on each net (and each trunk link), however many times it happens:
   {k, q (its worst), id, id2, net, trunk, W (when it is at its worst), all (that is the whole plan), dur (ms at its worst), G (its gaps, in time order),
   g (the one that is worst for longest)}.
   Worst first: lost before weak, then the longest. */
function tlProblems(){const P=new Map();for(const g of PC.gaps){if(!byId(g.id)||g.trunk&&!byId(g.id2))continue;const k=g.trunk?`t|${g.id}|${g.id2}`:`n|${g.id}|${g.net}`;let p=P.get(k);if(!p){p={k,q:2,id:g.id,id2:g.id2,net:g.net,trunk:!!g.trunk,W:[],all:false,dur:0,G:[]};P.set(k,p)}
p.G.push({...g,R:tlRuns(g)});p.q=Math.min(p.q,g.q)}
const len=(g,q)=>g.R.reduce((a,r)=>a+(r.q===q?r.t1-r.t0:0),0);
for(const p of P.values()){p.G.sort((a,b)=>a.t0-b.t0);p.W=p.G.flatMap(g=>g.R.filter(r=>r.q===p.q));p.dur=p.W.reduce((a,r)=>a+r.t1-r.t0,0);p.all=p.W.length===1&&p.W[0].t0<=PC.steps[0].t&&p.W[0].t1>=PC.steps[PC.steps.length-1].t;p.g=p.G.filter(g=>g.q===p.q).sort((a,b)=>len(b,p.q)-len(a,p.q))[0]}
return[...P.values()].sort((a,b)=>a.q-b.q||b.dur-a.dur||a.g.t0-b.g.t0||a.id-b.id)}
function tlTitle(p){const n=pcName(p.id);if(p.trunk)return`Trunk ${n} to ${pcName(p.id2)} is ${p.q?'weak':'down'}`;return p.q?`${n} is weak on ${p.net}`:p.all?`${n} has no ${p.net}`:`${n} loses ${p.net}`}
const tlHm=t=>pbFmt(t,1).split(' ').pop();
function tlSpan(a,b){const A=pbFmt(a),B=pbFmt(b),day=s=>pbRelOn()?s.split(' ')[0]:s.slice(0,2)+s.slice(-7);return day(A)===day(B)?`${A} to ${tlHm(b)}`:`${A} to ${B}`}
function tlDur(ms){const m=Math.round(ms/60e3),h=Math.floor(m/60);return h?`${h} h${m%60?` ${m%60} min`:''}`:`${m} min`}
function tlWhen(p){if(p.all)return'The whole plan';const r=p.W.reduce((a,b)=>b.t1-b.t0>a.t1-a.t0?b:a),n=p.W.length-1;return`${tlSpan(r.t0,r.t1)} (${tlDur(r.t1-r.t0)})${n?`, and ${n} other time${n===1?'':'s'}`:''}`}
const tlCap=s=>s?s[0].toUpperCase()+s.slice(1)+'.':'';
const tlCount=P=>[P.filter(p=>!p.q).length,P.filter(p=>p.q===1).length];
// Is there anything to check: a net with two stations, or a trunk link.
const tlAny=()=>{const S=pcFS();return pcNets(S).length>0||S.some(s=>s.radios.some(r=>isTr(r.band)&&r.lk))};
const tlLab=n=>`<i class="${['lost','weak','clash','point'][n]}" aria-hidden="true">${'✕▲≈◆'[n]}</i>`;

/* ---------- the Problems section ---------- */
/* Everything in the list, in order: gaps (as tlProblems gives them), then frequency clashes (q 2) and weak points (q 3). */
const prAll=(P=tlProblems())=>PC.steps.length?[...P,...pkClashList(),...pkWeakList()]:P;
const PR_H=['Lost','Weak','Frequency clashes','Weak points'],prTitle=p=>p.title||tlTitle(p);
function prHead(P){if(!terrainReady)return terrErr?'The terrain could not be loaded':'Loading terrain…';if(PC.err)return 'Could not check the plan';if(!tlAny())return 'Nothing to check yet';
if(!PC.sig||PC.busy&&!PC.gaps.length)return `Checking the plan… ${PC.pct}%`;const[l,w]=tlCount(P);return l?`Comms are lost in ${l} place${l===1?'':'s'}`:w?`Comms are weak in ${w} place${w===1?'':'s'}`:P.length?`No gaps in comms, but ${P.length} thing${P.length===1?'':'s'} to check`:'No problems found'}
function prHtml(P){const h=`<h2 class="prh">${esc(prHead(P))}</h2>${pfDone()}`;if(!terrainReady)return h;
if(PC.err)return h+`<p class="note bad">${esc(PC.err)}</p>`;
if(!tlAny())return h+'<p class="note">Problems appear here once two stations share a net, or a trunk link is made.</p>';
const mins=Math.round(PC.dt/60e3),foot=PC.steps.length?`<p class="note">Checks whether every station can reach its net's control, every trunk link, frequencies, and what each net depends on, every ${mins} min through the plan, moves included. It updates as you change the plan.${PC.busy?` <b>Updating… ${PC.pct}%</b>`:''}</p>`:'';
if(!P.length)return h+(PC.busy?foot:`<p>Every station keeps a good route to its control on every net, for the whole plan, with a way round if any one rebro or satcom bridge goes down, and no frequencies clash.</p>${foot}`);
const item=p=>{const on=TL.sel===p.k,s=byId(p.id),R=p.G.flatMap(g=>g.R);return `<li class="${on?'on':''}"><button class="prb" data-pr="${esc(p.k)}" data-k="${esc(p.k)}" aria-expanded="${on}">${tlLab(p.q)}<span><b>${esc(prTitle(p))}</b><small>${esc(tlWhen(p))}</small><small>${esc(tlCap(p.why||p.g.why))}</small>${p.fix?`<small><b>Fix:</b> ${esc(p.fix)}.</small>`:''}</span></button>
${on?`<div class="prd">${pfHtml(p)}${R.length>1?`<p class="note">Every time it happens:</p><div class="row">${R.map(r=>`<button class="btn sm" data-prt="${r.t0}" data-k="t${esc(p.k)}${r.t0}">${tlLab(r.q)} ${esc(tlSpan(r.t0,r.t1))}</button>`).join('')}</div>`:''}<div class="row"><button class="btn" data-pro="${p.id}" data-k="o${esc(p.k)}">Open ${esc(s.name)}</button></div></div>`:''}</li>`},Q=PR_H.map((n,q)=>[n,q,P.filter(p=>p.q===q)]).filter(x=>x[2].length);
return h+`${Q.length>1?`<div class="row prj">${Q.map(([n,q,L])=>`<button class="btn sm" data-prj="${q}" data-k="j${q}">${tlLab(q)} ${n} ${L.length}</button>`).join('')}</div>`:''}${Q.map(([n,q,L])=>`<h3 id="prh${q}" tabindex="-1">${n}</h3><ul class="prl">${L.map(item).join('')}</ul>`).join('')}${foot}`}
function prRender(P){const N=[0,0,0,0],b=$('prbadge');for(const p of P)N[p.q]++;b.textContent=N[0]||P.length||'';b.hidden=!P.length;b.className=N[0]?'lost':'weak';b.parentNode.setAttribute('aria-label','Problems'+PR_H.map((n,q)=>N[q]?`, ${N[q]} ${n.toLowerCase()}`:'').join(''));
if(!$('p-prob').hidden){pfWant(P);ngSwap($('prbody'),prHtml(P))}if(pbMob()&&mob.tab==='prob')mobPeek()}
// The headline on a phone: the chosen problem, else how many there are.
function prPeek(){const P=prAll(),p=P.find(p=>p.k===TL.sel&&(PB.on||p.t===null));return p?`${tlLab(p.q)} ${esc(prTitle(p))}, ${esc(tlWhen(p).toLowerCase().replace(/\b(d[+-]?\d*|\d{4}[a-z])\b/g,m=>m.toUpperCase()))}`:esc(prHead(P))}
// Choose a problem: the map goes to the time it is at its worst, and to the stations concerned.
function prPick(k,keep){const p=prAll().find(p=>p.k===k);if(!p)return;if(TL.sel===k&&!keep){TL.sel='';tlRender();return}TL.sel=k;prGo(p,p.g?PC.steps[p.g.wi].t:p.t)}
// A clash at one station is there all the time (t is null), so the map stays at the time it shows.
function prGo(p,t){if($('p-prob').hidden)openTab('prob');if(t===null)pbPlay(false);else tlSeek(t);const at=t===null&&PB.on?PB.t:t,x=at===null?null:pcStep(at),ids=p.ids||[p.id,p.trunk?p.id2:x&&x.nets[p.net]?x.nets[p.net].ctl:0],L=(t===null?[p.id]:ids).map(byId).filter(Boolean).map(s=>at===null?s:pbAt(s,at)),X=L.map(a=>a.x),Y=L.map(a=>a.y),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y);
sel=p.id;size();zoomTo((x0+x1)/2,(y0+y1)/2,Math.max(2500,Math.hypot(x1-x0,y1-y0)*.75));if(pbMob()){VY+=H/VS*.2;clampView();mobTab('prob','peek')}tlRender();draw();
const li=$('prbody').querySelector('li.on');if(li)li.scrollIntoView({block:'nearest'})}
$('p-prob').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.pr)prPick(D.pr);
else if(D.prf)pfApply(+D.prf);
else if(D.prun)pfUndo();
else if(D.prj){const h=$('prh'+D.prj);h.scrollIntoView({block:'start'});h.focus({preventScroll:true})}
else if(D.prt){const p=prAll().find(p=>p.k===TL.sel);if(p)prGo(p,+D.prt)}
else if(D.pro){pbOpen(false);if(pbMob())mobTab('stn','full');else if(!inspWide())openTab('stn');stOpen(+D.pro)}});

/* ---------- the timeline ---------- */
const tlNow=()=>PB.on?PB.t:phT(Math.max(0,phases.findIndex(p=>p.id===ph)));
const tlPc=(a,z)=>t=>Math.min(100,Math.max(0,(t-a)/(z-a)*100)).toFixed(3)+'%';
// Overlapping stretches joined up: [{t0, t1, ids}].
function tlJoin(R){const O=[];for(const r of R.slice().sort((a,b)=>a.t0-b.t0)){const l=O[O.length-1];if(l&&r.t0<=l.t1){l.t1=Math.max(l.t1,r.t1);if(!l.P.includes(r.p))l.P.push(r.p)}else O.push({t0:r.t0,t1:r.t1,P:[r.p]})}return O}
const tlOf=(P,q)=>tlJoin(P.flatMap(p=>p.G.flatMap(g=>g.R.filter(r=>r.q===q).map(r=>({...r,p})))));
// The parts of A not covered by B, so a weak stretch doesn't run under a lost one.
function tlLess(A,B){let O=A;for(const b of B)O=O.flatMap(r=>b.t1<=r.t0||b.t0>=r.t1?[r]:[...(b.t0>r.t0?[{...r,t1:b.t0}]:[]),...(b.t1<r.t1?[{...r,t0:b.t1}]:[])]);return O}
const tlBox=(r,pc)=>`left:${pc(r.t0)};width:max(3px,calc(${pc(r.t1)} - ${pc(r.t0)}))`;
// The hours along the top of the expanded timeline, at a spacing that leaves room for them.
function tlTicks(a,z){const o=pbZone(a).off*3600e3,s=[1,2,3,6,12,24,48,96,168].find(h=>(z-a)/(h*3600e3)<=9)||336,d=s*3600e3,T=[];for(let t=Math.ceil((a+o)/d)*d-o;t<z-(z-a)*.03;t+=d){const mid=((t+o)%PB_DAY+PB_DAY)%PB_DAY===0;T.push({t,mid,n:mid?(pbRelOn()?pbFmt(t).split(' ')[0]:pbFmt(t).slice(0,2)+' '+pbFmt(t).split(' ')[1]):tlHm(t).slice(0,4)})}return T}
function tlNets(P,pc){const row=(n,sub,Q,k)=>{const lost=tlOf(Q,0),weak=tlLess(tlOf(Q,1),lost),lab=(r,q)=>r.P.length>1?`${r.P.length} ${Q[0].trunk?'links':'stations'} ${q?'weak':Q[0].trunk?'down':'lost'}`:Q[0].trunk?`${pcName(r.P[0].id)} to ${pcName(r.P[0].id2)} ${q?'weak':'down'}`:`${pcName(r.P[0].id)} ${q?'weak':'lost'}`;
const box=(r,q,i)=>`<button class="tlg ${q?'weak':'lost'}" style="${tlBox(r,pc)}" data-pr="${esc(r.P[0].k)}" data-t="${r.t0}" data-k="${esc(k)}${q}${i}" title="${esc(lab(r,q)+', '+tlSpan(r.t0,r.t1))}" aria-label="${esc(n+': '+lab(r,q)+', '+tlSpan(r.t0,r.t1))}"><span>${q?'▲':'✕'} ${esc(lab(r,q))}</span></button>`;
return `<div class="tlrow"><div class="tlname"><b>${esc(n)}</b><small>${esc(sub)}</small></div><div class="tlline">${weak.map((r,i)=>box(r,1,i)).join('')}${lost.map((r,i)=>box(r,0,i)).join('')}</div></div>`};
const S=pcFS(),nT=trunkLinks().length;return pcNets(S).map(n=>row(n,ngFreq(n)[0],P.filter(p=>!p.trunk&&p.net===n),'n'+n)).join('')+(nT?row('Trunk',`${nT} link${nT===1?'':'s'}`,P.filter(p=>p.trunk),'t'):'')||'<p class="note">Nets appear here once two stations share one.</p>'}
function tlMoves(P,pc){const N=pbNotes();return(pcFS().map(s=>{const G=pbSegs(s),Q=P.filter(p=>p.id===s.id||p.id2===s.id);
return `<div class="tlrow"><div class="tlname"><b>${esc(s.name)}</b></div><div class="tlline">${G.map(g=>`<i class="tlm ${g.k}" style="${tlBox(g,pc)}" title="${esc((pbStateTxt[g.k]||'Moving')+', '+tlSpan(g.t0,g.t1))}"></i>`).join('')}${[1,0].flatMap(q=>tlOf(Q,q).map(r=>`<i class="tlu ${q?'weak':'lost'}" style="${tlBox(r,pc)}"></i>`)).join('')}</div></div>`}).join('')||'<p class="note">No stations yet.</p>')+
`<p class="note tlkey"><i class="tlm move"></i> Moving <i class="tlm halt"></i> Halted <i class="tlm setup"></i> Putting the mast up <i class="tlu weak"></i> Weak <i class="tlu lost"></i> Lost</p>${N.length?`<div class="pbnotes">${N.map((n,i)=>`<button class="pbnote${n.w?' pbwarn':''}" data-t="${n.t}" data-k="nt${i}">${esc(pbFmt(n.t))} · ${esc(n.x)}</button>`).join('')}</div>`:''}`}
function tlSum(P){if(!terrainReady||!tlAny())return '';if(PC.err)return 'Check failed';if(PC.busy||!PC.sig)return `Checking ${PC.pct}%`;const[l,w]=tlCount(P);return l||w?`${l?`<span class="n">${tlLab(0)} ${l}</span>`:''}${w?`<span class="n">${tlLab(1)} ${w}</span>`:''}`:'No gaps'}
// Draw the timeline and Problems. Called often, so it waits for the next frame and only replaces what has changed.
function tlRender(){if(TL.raf)return;TL.raf=requestAnimationFrame(()=>{TL.raf=0;tlPaint()})}
function tlPaint(){const P=tlProblems();prRender(prAll(P));if(pbMob())return;const[a,z]=pbRange(),pc=tlPc(a,z),n=phases.length;
$('tl').classList.toggle('open',TL.open);$('tl').classList.toggle('stale',PC.busy);
ngSwap($('tlph'),phases.map((p,i)=>{const t0=i?Math.max(a,phT(i)):a,t1=i<n-1?Math.max(t0,phT(i+1)):z;return `<span class="tlp" style="left:${pc(t0)};width:calc(${pc(t1)} - ${pc(t0)} - 3px)" title="${esc(p.name)}, from ${esc(pbFmt(phT(i)))}">${esc(p.name)}</span>`}).join(''));
ngSwap($('tlgap'),[1,0].flatMap(q=>tlOf(P,q).map(r=>`<i class="${q?'weak':'lost'}" style="${tlBox(r,pc)}"></i>`)).join(''));
const s=$('tlslide');s.min=a;s.max=z;$('tlsum').innerHTML=tlSum(P);const[l,w]=tlCount(P);$('tlsum').setAttribute('aria-label',PC.busy?'Checking comms. Open Problems':`${l} lost, ${w} weak. Open Problems`);
const t=$('tltog');t.setAttribute('aria-expanded',TL.open);t.title=TL.open?'Minimise the timeline':'Expand the timeline';t.setAttribute('aria-label',t.title);
$('tlbody').hidden=!TL.open;if(TL.open){for(const b of $('tlseg').querySelectorAll('[data-tlv]'))b.setAttribute('aria-pressed',b.dataset.tlv===TL.view);$('tlx').value=PB.xs||PB.on?PB.x:0;
ngSwap($('tlaxis'),tlTicks(a,z).map(k=>`<span class="${k.mid?'mid':''}" style="left:${pc(k.t)}">${k.n}</span>`).join(''));ngSwap($('tlrows'),(TL.view==='nets'?tlNets:tlMoves)(P,pc));
// a scroll bar takes room from the rows, so give it back on the right to keep them in line with the phases
const R=$('tlrows');R.style.setProperty('--sb',R.offsetWidth-R.clientWidth+'px')}
tlTick()}
// The clock, the cursor and the phase in view: the time shown in playback, else the start of the phase being planned.
function tlTick(){if(pbMob())return;const[a,z]=pbRange(),t=tlNow(),i=PB.on?pbPhaseAt(t):Math.max(0,phases.findIndex(p=>p.id===ph)),s=$('tlslide'),p=$('tlplay');
$('tl').style.setProperty('--t',Math.min(1,Math.max(0,(t-a)/(z-a))));$('tltime').textContent=pbFmt(t);$('tlname').textContent=phases[i]?phases[i].name:'';if(+s.value!==t)s.value=t;s.setAttribute('aria-valuetext',`${pbFmt(t)}, ${phases[i]?phases[i].name:''}`);
[...$('tlph').children].forEach((e,k)=>e.classList.toggle('on',k===i));$('tl').classList.toggle('live',PB.on);if(p.dataset.on!==String(PB.play)){p.dataset.on=PB.play;p.setAttribute('aria-label',PB.play?'Pause':'Play the plan');p.innerHTML=PB.play?'<svg width="16" height="16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z" fill="currentColor"/></svg>':'<svg width="16" height="16" aria-hidden="true"><path d="M4 1 15 8 4 15Z" fill="currentColor"/></svg>'}}
function tlStatus(){tlRender()}
// Show the map at time t. The stations and nets grid covers the map, so it gives way to Problems.
function tlShow(t){if(!pbMob()&&ngOpen())openTab('prob');if(!PB.on){PB.t=t;pbOpen(true)}}
function tlSeek(t){pbPlay(false);tlShow(t);pbSeek(t)}
function tlToggle(on){TL.open=on;try{localStorage.setItem('rfplanner.timeline',on?'open':'min')}catch(e){}tlPaint()}
$('tlx').innerHTML='<option value="0">Auto</option>'+PB_X.map(x=>`<option value="${x}">×${x}</option>`).join('');
$('tl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
if(b.id==='tlplay'){if(PB.play)pbPlay(false);else{tlShow(tlNow());pbPlay(true)}}
else if(b.id==='tltog')tlToggle(!TL.open);
else if(b.id==='tlsum')openTab('prob');
else if(D.tlv){TL.view=D.tlv;tlPaint()}
else if(D.pr)prPick(D.pr,true);
else if(D.t)tlSeek(+D.t)});
$('tlslide').addEventListener('input',e=>tlSeek(+e.target.value));
$('tlx').addEventListener('change',e=>{const v=+e.target.value;PB.xs=v?1:0;if(v)PB.x=v;else pbAutoX()});
// Choosing a phase while the map shows a time goes to the start of that phase.
$('phsel').addEventListener('change',()=>{if(PB.on)pbSeek(phT(Math.max(0,phases.findIndex(p=>p.id===ph))))});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&PB.on&&!pbMob()&&stView==='list'&&!e.defaultPrevented&&(document.activeElement===$('tlslide')||!['INPUT','SELECT','TEXTAREA'].includes((document.activeElement||{}).tagName)))pbOpen(false)});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='prob'){tlPaint();pcQueue()}});
{const r0=renderPhases;renderPhases=function(){const r=r0.apply(this,arguments);tlRender();return r}
const s0=save;save=function(){const r=s0.apply(this,arguments);tlRender();return r}}
if(MOB_Q.addEventListener)MOB_Q.addEventListener('change',()=>{pbRender();pcQueue()});
