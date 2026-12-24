/* RF coverage planner: Satcom bearer (Scytale) with a strategic voice bridge (SVB) at a station.
   A station with the bearer ticked has an SVB that carries some of its radios' nets (s.sc.nets, radio ids) and satcom links
   to other stations with the bearer (s.sc.to, station ids; a link listed at either end counts both ways).
   A net on the SVB at both ends of a satcom link is extended between them, so separate groups ("puddles") of that net
   become one. The same net means the same net and sub-net (rk). Different nets are never joined over satcom.
   With s.sc.rb (rebroadcast connected nets) the nets on that station's SVB are also joined to each other there.
   The bearer works at the halt only: while playback shows a station moving, its satcom links are down.
   Satcom itself is assumed to work: the planner doesn't model the satellite path. */
const SC_C='#6a3d9a';
const scOn=s=>!!(s&&s.sc&&typeof s.sc==='object')&&fr(s);
// Radios on the station's SVB (trunk radios are bearers, not nets, so they can't go on it).
const scR=s=>scOn(s)?s.radios.filter(r=>!isTr(r.band)&&(s.sc.nets||[]).includes(r.id)):[];
const scKeys=s=>[...new Set(scR(s).map(rk))];
const scLinked=(a,b)=>!!a&&!!b&&a!==b&&scOn(a)&&scOn(b)&&((a.sc.to||[]).includes(b.id)||(b.sc.to||[]).includes(a.id));
// Is the station's satcom up at time t (or now)? Down only while playback shows it on the move.
function scUp(s,t){if(typeof PB==='undefined'||typeof pbAt!=='function')return true;if(t==null){if(!PB.on)return true;t=PB.t}
try{return pbAt(s,t).state!=='move'}catch(e){return true}}
// Every satcom link in the plan: the nets it carries (on the SVB at both ends) and the nets on only one end.
function scLinks(t){const S=st.filter(scOn),L=[];for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const a=S[i],b=S[j];if(!scLinked(a,b))continue;
const ka=scKeys(a),kb=scKeys(b);L.push({a,b,keys:ka.filter(k=>kb.includes(k)),onlyA:ka.filter(k=>!kb.includes(k)),onlyB:kb.filter(k=>!ka.includes(k)),up:scUp(a,t)&&scUp(b,t)})}return L}
/* Where a net reaches over the SVBs, starting from station s's SVB with net key k: every (station, net) pair that carries it,
   over satcom links that are up and carry that net, and across nets at stations that rebroadcast connected nets.
   Returns a Map 'stationId|key' -> {s, k, from (previous pair or null), sat (reached over satcom)}. */
function scReach(s,k,t){const out=new Map();if(!scOn(s)||!scUp(s,t)||!scKeys(s).includes(k))return out;
const q=[{s,k,from:null,sat:false}];out.set(s.id+'|'+k,q[0]);
while(q.length){const u=q.shift();
for(const v of st){if(!scLinked(u.s,v)||!scUp(v,t)||!scKeys(v).includes(u.k))continue;const id=v.id+'|'+u.k;if(out.has(id))continue;const n={s:v,k:u.k,from:u,sat:true};out.set(id,n);q.push(n)}
if(u.s.sc.rb)for(const k2 of scKeys(u.s)){const id=u.s.id+'|'+k2;if(out.has(id))continue;const n={s:u.s,k:k2,from:u,sat:false};out.set(id,n);q.push(n)}}
return out}
/* What the SVB does with a signal that radio r at station s receives: the other SVB radios that send it on, each with how it got
   there (a short description of the satcom hops and rebroadcasts). Radio r itself is left out. */
function scSend(s,r,t){if(!scR(s).includes(r))return[];const R=scReach(s,rk(r),t),out=[];
for(const n of R.values())for(const w of scR(n.s)){if(w===r||rk(w)!==n.k)continue;if(n.s===s&&n.k===rk(r))continue;out.push({s:n.s,r:w,txt:scPath(n),back:scPath(n,true)})}return out}
// The path to n as text; rev reads it from n back to the start (as the Network tool lists routes, member first).
function scPath(n,rev){let P=[];for(let u=n;u;u=u.from)P.unshift(u);const F=P.map(u=>u.sat);if(rev)P=P.reverse();const parts=[];let ch=null;
for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],sat=rev?a.sat:b.sat;if(sat){if(!ch){ch=[a.s.name];parts.push(ch)}ch.push(b.s.name)}else{ch=null;parts.push(`${esc(b.s.name)} SVB rebroadcast (${esc(a.k)} › ${esc(b.k)})`)}}
return parts.map(p=>Array.isArray(p)?p.map(esc).join(' ⇄ ')+' by satcom':p).join(', ')}
/* Warnings about the satcom set-up, optionally only those that concern one net (key or net name). */
function scWarn(only){const W=[],hit=k=>!only||k===only||k.startsWith(only+' · ');
for(const s of st.filter(scOn)){if(!scR(s).length&&!only)W.push(`<b>${esc(s.name)}</b> has a satcom bearer but no nets on its SVB. Tick the nets in its station editor.`);
if(!st.some(q=>scLinked(s,q))&&!only)W.push(`<b>${esc(s.name)}</b> has a satcom bearer but no satcom links. Tick the stations it links to.`)}
for(const l of scLinks()){for(const k of l.onlyA.filter(hit))W.push(`<b>${esc(k)}</b> is on ${esc(l.a.name)}'s SVB but not ${esc(l.b.name)}'s, so the satcom link between them doesn't carry it.`);
for(const k of l.onlyB.filter(hit))W.push(`<b>${esc(k)}</b> is on ${esc(l.b.name)}'s SVB but not ${esc(l.a.name)}'s, so the satcom link between them doesn't carry it.`);
if(!l.keys.length&&!only)W.push(`${esc(l.a.name)} ⇄ ${esc(l.b.name)}: no net is on the SVB at both ends, so the satcom link carries nothing.`)}
return W}
/* One sub-net with satcom: how members that don't hear control directly reach it through the SVBs.
   A member reaches control if it hears an SVB station H1 carrying the net (or is one), and control hears another SVB station H2
   on the same satcom group (or is one). Returns, for each member, the best such route, and the puddles. */
function scNetOne(N,M,ctl,P){const hub=M.filter(s=>scKeys(s).includes(N)),lk=(a,b)=>a===b?{p:1,good:true,ok:true}:P.find(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));
const grp=new Map();for(const h of hub){const R=scReach(h,N);grp.set(h,hub.filter(x=>R.has(x.id+'|'+N)))}
const via=s=>{let b=null;for(const h1 of hub){const e1=lk(s,h1);if(!e1||!e1.ok)continue;for(const h2 of grp.get(h1)){if(h2===h1)continue;const e2=lk(h2,ctl);if(!e2||!e2.ok)continue;const p=e1.p*e2.p;if(!b||p>b.p)b={p,good:e1.good&&e2.good,h1,h2}}}return b};
// Puddles: members joined by good radio links on the net, without and with the satcom links.
const pud=sat=>{const g=new Map(M.map(s=>[s,s])),f=x=>g.get(x)===x?x:f(g.get(x)),u=(a,b)=>g.set(f(a),f(b));for(const e of P)if(e.good)u(e.a,e.b);
if(sat)for(const h of hub)for(const h2 of grp.get(h))u(h,h2);const C=new Map();for(const s of M){const r=f(s);if(!C.has(r))C.set(r,[]);C.get(r).push(s)}return[...C.values()]};
return{hub,via,grp,before:pud(false),after:pud(true)}}
/* The map: a purple dashed line for each satcom link, labelled with the nets it carries; grey while one end is moving. */
function scOver(){if(typeof cx==='undefined'||!cx||typeof W==='undefined'||!W)return;const L=scLinks();if(!L.length)return;const z=(typeof ZO!=='undefined'&&ZO)||W/cv.clientWidth;cx.save();
for(const l of L){const ax=mx(l.a.x),ay=my(l.a.y),bx=mx(l.b.x),by=my(l.b.y),c=l.up?SC_C:'rgba(90,90,90,.75)';cx.strokeStyle=c;cx.lineWidth=3*z;cx.setLineDash([3*z,5*z]);cx.beginPath();cx.moveTo(ax,ay);cx.lineTo(bx,by);cx.stroke();cx.setLineDash([]);
const tx=(l.up?'Satcom: ':'Satcom down (moving): ')+(l.keys.length?l.keys.join(', '):'no shared nets');cx.font=`600 ${11*z}px Barlow,sans-serif`;const w=Math.min(cx.measureText(tx).width,360*z)+8*z,x=(ax+bx)/2-w/2,y=(ay+by)/2-7.5*z;
cx.fillStyle='rgba(255,255,255,.9)';cx.fillRect(x,y,w,15*z);cx.strokeStyle=c;cx.lineWidth=1*z;cx.strokeRect(x,y,w,15*z);cx.fillStyle=l.up?'#3d1f63':'#333';cx.textBaseline='middle';cx.fillText(tx,x+4*z,y+7.5*z,w-8*z)}cx.restore()}
{const d0=draw;draw=function(){const r=d0.apply(this,arguments);try{scOver()}catch(e){console.warn(e)}return r}}
/* loading: the bearer is kept on the station in the plan file */
function scRestore(o){for(const q of Array.isArray(o&&o.st)?o.st:[]){const s=st.find(x=>x.id===(q.id|0));if(!s||!q.sc||typeof q.sc!=='object')continue;
const ids=new Set(s.radios.map(r=>r.id)),sids=new Set((o.st||[]).map(x=>x.id|0));
s.sc={nets:[...new Set((Array.isArray(q.sc.nets)?q.sc.nets:[]).map(v=>v|0).filter(v=>ids.has(v)))],to:[...new Set((Array.isArray(q.sc.to)?q.sc.to:[]).map(v=>v|0).filter(v=>v!==s.id&&sids.has(v)))],...(q.sc.rb?{rb:1}:{})}}}
{const a0=apply;apply=function(o){const r=a0.apply(this,arguments);try{scRestore(o)}catch(e){console.warn('Satcom bearers not loaded',e)}return r}}
// A copied station keeps its bearer and which of its radios are on the SVB, but not the satcom links (link the copy yourself).
if(typeof dupStation==='function'){const d0=dupStation;dupStation=function(s){const c=d0.apply(this,arguments);try{if(c&&s.sc){c.sc={nets:s.radios.map((r,i)=>(s.sc.nets||[]).includes(r.id)&&c.radios[i]?c.radios[i].id:0).filter(Boolean),to:[],...(s.sc.rb?{rb:1}:{})};save()}else if(c)delete c.sc}catch(e){console.warn(e)}return c}}
// Deleting a station takes it out of every satcom link.
function scTidy(){const ids=new Set(st.map(s=>s.id));for(const s of st)if(s.sc){s.sc.to=(s.sc.to||[]).filter(i=>ids.has(i)&&i!==s.id);s.sc.nets=(s.sc.nets||[]).filter(i=>s.radios.some(r=>r.id===i))}}
/* station editor */
function scEditHtml(s){if(!fr(s))return '';const on=!!s.sc;let h=`<div class="scbox"><h3>Satcom bearer</h3><label class="chk"><input type="checkbox" data-sc="on"${on?' checked':''}> Satcom bearer (Scytale) with SVB</label>`;
if(!on)return h+'<p class="note">Tick to extend nets from this station to other stations over satcom.</p></div>';
const R=s.radios.filter(r=>!isTr(r.band)),O=st.filter(q=>q!==s&&scOn(q)),mine=scKeys(s);
h+=`<h4>Nets on the SVB</h4>${R.length?`<div class="ticks">${R.map(r=>`<label class="tick"><input type="checkbox" data-sc="net" data-rid="${r.id}"${(s.sc.nets||[]).includes(r.id)?' checked':''}>${esc(rk(r))} · ${r.f} MHz</label>`).join('')}</div>`:'<p class="note">No radio nets on this station to put on the SVB.</p>'}
<label class="chk"><input type="checkbox" data-sc="rb"${s.sc.rb?' checked':''}> Rebroadcast connected nets</label><p class="note">${s.sc.rb?'The nets ticked above are joined to each other here, as well as over satcom.':'The nets ticked above are kept apart here: each is only extended over satcom to the same net at the far end.'}</p>
<h4>Satcom links to</h4>${O.length?`<div class="ticks">${O.map(q=>{const k=scKeys(q).filter(x=>mine.includes(x));return `<label class="tick"><input type="checkbox" data-sc="to" data-sid="${q.id}"${scLinked(s,q)?' checked':''}>${esc(q.name)}<span class="note"> · ${k.length?'carries '+k.map(esc).join(', '):'no nets in common'}</span></label>`}).join('')}</div>`:'<p class="note">No other station has a satcom bearer yet. Tick it on the stations at the far end too.</p>'}
${warnList(scWarn().filter(w=>w.includes(esc(s.name))))}<p class="note">A net is extended only where it is on the SVB at both ends of a link. Satcom works at the halt only, so in playback the link is down while either station moves.</p></div>`;return h}
{const e0=renderEdit;renderEdit=function(){const r=e0.apply(this,arguments);try{const s=stView==='edit'&&byId(editId),box=$('edit');if(!s||!box)return r;
const a=box.querySelector('#addr'),row=a&&a.closest('.row');if(row)row.insertAdjacentHTML('beforebegin',scEditHtml(s))}catch(e){console.warn(e)}return r}}
function scEdit(t){const s=byId(editId);if(!s)return;const k=t.dataset.sc;
if(k==='on'){if(t.checked)s.sc={nets:[],to:[]};else{delete s.sc;for(const q of st)if(q.sc)q.sc.to=(q.sc.to||[]).filter(i=>i!==s.id)}}
else if(!s.sc)return;
else if(k==='net'){const id=+t.dataset.rid,n=new Set(s.sc.nets||[]);t.checked?n.add(id):n.delete(id);s.sc.nets=[...n]}
else if(k==='rb'){if(t.checked)s.sc.rb=1;else delete s.sc.rb}
else if(k==='to'){const q=byId(+t.dataset.sid);if(!q||!q.sc)return;const set1=(x,id,on)=>{const n=new Set(x.sc.to||[]);on?n.add(id):n.delete(id);x.sc.to=[...n]};set1(s,q.id,t.checked);set1(q,s.id,t.checked)}
scTidy();save();renderEdit();analyse()}
document.addEventListener('change',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.sc)scEdit(t)});
/* plan summary: the satcom links and the nets they carry */
function scSumHtml(){const L=scLinks(null),S=st.filter(scOn);if(!S.length)return '<p>No satcom bearers in the plan.</p>';
return `<p>Stations with a satcom bearer (Scytale) and SVB, and the nets each satcom link extends. A net is extended only where it is on the SVB at both ends. Satcom works at the halt only.</p>
<div class="scroll"><table><thead><tr><th>Station</th><th>Grid ref</th><th>Nets on the SVB</th><th>Rebroadcast</th></tr></thead><tbody>${S.map(s=>`<tr><td>${esc(s.name)}</td><td>${gr(s.x,s.y)}</td><td>${scKeys(s).map(esc).join(', ')||'None'}</td><td>${s.sc.rb?'Yes: nets joined here':'No'}</td></tr>`).join('')}</tbody></table></div>
${L.length?`<h3>Satcom links</h3><div class="scroll"><table><thead><tr><th>Link</th><th>Nets extended</th><th>On one end only</th></tr></thead><tbody>${L.map(l=>`<tr><td>${esc(l.a.name)} ⇄ ${esc(l.b.name)}</td><td>${l.keys.map(esc).join(', ')||'None'}</td><td>${[...l.onlyA.map(k=>`${esc(k)} (${esc(l.a.name)})`),...l.onlyB.map(k=>`${esc(k)} (${esc(l.b.name)})`)].join(', ')||'–'}</td></tr>`).join('')}</tbody></table></div>`:'<p>No satcom links set.</p>'}${warnList(scWarn())}`}
