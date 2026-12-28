/* RF coverage planner: User interface: tabs, phases, station and radio editor, map interaction and plan copy/load. */
/* ---------- UI ---------- */
let tmr=0,siteEdit=false;
/* Station siting: the two radios that would carry the link between station H and station s. An HQ is matched on band, as it can retune;
   any other station only on a frequency (or trunk pair) both really have, so a company on SN 1 is not told it reaches an HQ on Main. */
function sitePair(H,s){if(H.role==='hq')return pair(H,s);let best=null;for(const a of H.radios)for(const b of s.radios)if(lnk(a,b)&&(!best||(a.net===b.net&&best.a.net!==best.b.net)))best={a,b};return best}
/* The stations H could link to (c) and the ones ticked (sel). To start with: for an HQ, its chain of command; for a rebro, every station
   on its nets; for others, their chain of command and trunk links, or the rebros they can hear if the HQ they report to is on another frequency. */
function siteDef(H,c){const ch=c.filter(s=>s.up===H.id||s.id===H.up);if(H.role==='hq')return ch;if(H.role==='rebro')return c;
const tr=c.filter(s=>!ch.includes(s)&&H.radios.some(a=>a.lk&&s.radios.some(b=>lnk(a,b)))),rb=ch.some(s=>s.id===H.up)?[]:c.filter(s=>s.role==='rebro'&&!ch.includes(s)&&!tr.includes(s)),d=[...ch,...tr,...rb];return d.length?d:c}
function siteCand(H){const c=st.filter(s=>fr(s)&&s!==H&&sitePair(H,s)),def=siteDef(H,c).map(s=>s.id),sel=(pick.req&&pick.req[H.id])||def;return{c,sel}}
function schedule(){clearTimeout(tmr);tmr=setTimeout(analyse,250)}
async function analyse(){aimAll();if(!MODELS[set.model])set.model='auto';MSET=set.model;itmSync();itmShow();if($('modelsel').value!==set.model){$('modelsel').value=set.model;$('modeldesc').innerHTML=modelDesc(set.model)}if(!terrainReady){renderModes();$('ctl').innerHTML='';out(terrErr?`<p class="lead">The terrain could not be loaded.</p><p>${esc(terrErr)}</p><p>The tools need terrain heights to work.</p><p><button class="btn" id="retryterr">Try again</button></p>`:'<p class="lead">Loading terrain…</p><p>The tools will appear here as soon as the terrain heights for the area have downloaded. A 200 or 300 km area can take a minute on a slow connection.</p>');showStatus(terrErr?'Could not load terrain':'Loading terrain…');return}const g=++gen;lines=[];picks=[];tags=[];rings=[];ells=[];halos=[];showStatus.m='Ready';ovIdx=null;
if(!st.some(s=>!s.off)){renderModes();$('ctl').innerHTML='';ovOn=false;ovVal=null;legend();out('<p class="lead">No stations yet.</p><p>Open the <b>Stations</b> tab, choose a type (HQ, sub-unit, rebro, enemy DF or jammer), tap <b>Add, then tap map</b>, and tap where it goes. You can also set the area first in the <b>Area</b> tab.</p>');showStatus();draw();showProbe();return}
renderModes();$('ctl').innerHTML=MODES[mode].ctl();showStatus();
try{await MODES[mode].run(g)}catch(e){showStatus('Error: '+e.message);console.error(e)}
if(g===gen){const w=missWarn();if(w)$('out').insertAdjacentHTML('afterbegin',w);showStatus();draw();showProbe()}}
function retryTerrain(){terrErr='';analyse();loadAll().then(()=>{renderList();analyse()}).catch(e=>{terrErr=e.message||String(e);analyse()})}
// Trunk links lives in the Trunk section (Link check), so it is not offered here. anMode is the Analyse mode to return to.
let anMode='cov';
const THREAT_TOOLS=['int','jam','emcon']; // shown together under a Threat heading in Analyse
function renderModes(){if(mode==='tlink'&&$('ctl').parentNode===$('p-an'))mode=MODES[anMode]&&anMode!=='tlink'?anMode:'cov';const btn=k=>`<button class="mb" data-m="${k}" aria-pressed="${k===mode}">${MODES[k].n}</button>`;
$('modes').innerHTML=Object.keys(MODES).filter(k=>k!=='tlink'&&!THREAT_TOOLS.includes(k)).map(btn).join('')+`<div class="mgrp" role="group" aria-labelledby="mthr"><h3 id="mthr">Threat</h3>${THREAT_TOOLS.map(btn).join('')}</div>`}
document.addEventListener('click',e=>{if(e.target.closest('#retryterr'))retryTerrain()});
$('modes').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;if(b.dataset.m==='route'&&mode!=='route')delete pick.rsUser;mode=anMode=b.dataset.m;if(mode!=='route')routeEdit=false;if(mode!=='site')siteEdit=false;save();analyse()});
document.addEventListener('change',e=>{const t=e.target;
if(t.dataset.pk){if(t.dataset.pk==='rs')pick.rsUser=1;pick[t.dataset.pk]=t.dataset.pk==='net'||t.dataset.pk==='nnet'?t.value:+t.value;save();analyse()}
else if(t.dataset.req){const H=byId(pick.h);if(H){const{sel}=siteCand(H),id=+t.dataset.req,ns=new Set(sel);t.checked?ns.add(id):ns.delete(id);pick.req=pick.req||{};pick.req[H.id]=[...ns];save();analyse()}}
else if(t.id==='netview'){set.netView=t.value;save();analyse()}
else if(t.id==='reachsel'){set.reach=t.value;save();analyse()}
else if(t.id==='pwsteps'){set.steps=t.value.slice(0,200);save();analyse()}
else if(t.dataset.s){set[t.dataset.s]=+t.value;save();if(t.dataset.s==='objp'){ohApply();cache.clear();sendTerrain()}if(/^itm/.test(t.dataset.s)){itmSync();itmShow()}if(t.dataset.s==='noise')noiseNote();if(t.dataset.s==='clut'&&terrainReady){if(+set.clut<0&&lcState!=='ok')loadLandCover().then(fillClutter);else fillClutter()}schedule()}
else if(t.id==='modelsel'){set.model=t.value;$('modeldesc').innerHTML=modelDesc(set.model);itmShow();save();analyse()}
else if(t.id==='symsel'){set.syms=t.value;save();if(t.value==='app6')milLoad().then(()=>{renderList();renderEdit();draw()});renderList();renderEdit();draw()}
else if(t.id==='gridsel'){set.grid=t.value;save();renderList();draw();showProbe();if(terrainReady)terrainChanged()}
else if(t.dataset.f){editField(t)}else if(t.dataset.rf){editRadio(t)}});
document.addEventListener('input',e=>{const t=e.target;if(t.type==='range'&&t.dataset.s){set[t.dataset.s]=+t.value;t.parentNode.firstChild.textContent=t.parentNode.firstChild.textContent.replace(/\d+$/,t.value);save();schedule()}});
$('out').addEventListener('click',e=>{const ap=e.target.closest('[data-apw],[data-apall]');if(ap){const list=(ap.dataset.apw||ap.dataset.apall).split(',');for(const it of list){const[rid,w]=it.split(':');for(const s2 of st)for(const r of s2.radios)if(r.id==rid&&+w>0)r.p=+w}save();renderList();analyse();return}const h=e.target.closest('[data-hq]'),r=e.target.closest('[data-rb]');
if(h){const[x,y]=ctr(+h.dataset.hq);const hq=byId(pick.h);if(!hq)return;hq.x=x;hq.y=y;sel=hq.id;save();renderList();analyse()}
if(r){const a=byR(pick.ra),b=byR(pick.rb),[x,y]=ctr(+r.dataset.rb);if(!a||!b)return;const cp=e=>RB(e.band,{net:e.net,f:e.f,p:e.p,s:e.s,h:set.rbMast});const s=newSite('rebro','Rebro '+(st.filter(q=>q.role==='rebro').length+1),x,y,a.f===b.f&&a.net===b.net?[cp(a)]:[cp(a),cp(b)]);s.up=a.site.role==='hq'?a.site.id:a.site.up||0;sel=s.id;save();renderList();mode='net';pick.net=a.net;analyse()}});
// Duplicate station: arm with the button, then tap the map. The copy keeps type, Reports to and every radio (trunk radios unlinked);
// its position in each phase moves by the same amount as the tap moves it now.
let dupSt=null;
function dupStation(s,x,y){const c=JSON.parse(JSON.stringify(s)),dx=x-s.x,dy=y-s.y,names=new Set(st.map(q=>q.name));let n=s.name+' copy',k=2;while(names.has(n))n=`${s.name} copy ${k++}`;
c.id=nid++;c.name=n.slice(0,60);c.x=x;c.y=y;delete c.off;c.route={};c.pos={};for(const p of phases){const q=s.pos&&s.pos[p.id]||[s.x,s.y];c.pos[p.id]=[Math.min(AREA-1,Math.max(1,q[0]+dx)),Math.min(AREA-1,Math.max(1,q[1]+dy))]}
c.pos[ph]=[x,y];c.radios=[];for(const r of s.radios)dupRadio(r,s,c);st.push(c);return c}
function newSite(role,name,x,y,radios){const s={id:nid++,name,role,x,y,up:0,pos:{},route:{},radios:radios||[defRadio(role)]};for(const p of phases)s.pos[p.id]=[x,y];st.push(s);return s}
function defRadio(role){return role==='trunk'?RB('tb4',{net:'Trunk',bw:20}):role==='df'?RB('vhf',{net:'DF',h:10,g:3,s:-120}):role==='jam'?RB('vhf',{net:'Jammer',p:200,g:6,h:8}):role==='hq'||role==='rebro'?RB('vhf',{net:'Command',h:10}):RB('vhf',{net:'Command'})}

/* phases */
function renderPhases(){$('phsel').innerHTML=phases.map(p=>`<option value="${p.id}"${p.id===ph?' selected':''}>${esc(p.name)}</option>`).join('');$('phname').value=phName();$('phdel').disabled=phases.length<2}
$('phsel').addEventListener('change',e=>{setPhase(+e.target.value);routeEdit=false;save();renderPhases();renderList();analyse()});
$('phname').addEventListener('change',e=>{const p=phases.find(p=>p.id===ph);if(p&&e.target.value.trim()){p.name=e.target.value.trim().slice(0,40);save();renderPhases();if(mode==='route')analyse()}});
$('phadd').addEventListener('click',()=>{syncPos();const id=pnid++;phases.push({id,name:'Phase '+(phases.length+1)});for(const s of st)s.pos[id]=[s.x,s.y];ph=id;save();renderPhases();renderList();analyse()});
$('phdel').addEventListener('click',()=>{if(phases.length<2)return;const id=ph;phases=phases.filter(p=>p.id!==id);for(const s of st){delete s.pos[id];delete s.route[id]}ph=phases[0].id;for(const s of st){const p=s.pos[ph];if(p){s.x=p[0];s.y=p[1]}}save();renderPhases();renderList();analyse()});

/* help */
function openTab(t){const b=document.querySelector(`#tabs [data-t="${t}"]`);if(b)b.click()}
$('helpbtn').addEventListener('click',()=>helpToggle());
$('p-help').addEventListener('click',e=>{const a=e.target.closest('a[data-goto],a[href^="#h-"]');if(!a)return;e.preventDefault();const t=document.getElementById(a.dataset.goto||a.getAttribute('href').slice(1));if(t)t.scrollIntoView({behavior:'smooth',block:'start'})});
/* tabs */
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='help'&&!$('p-help').dataset.loaded){$('p-help').dataset.loaded=1;fetch('help.html').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{$('p-help').innerHTML=t;if(typeof gsInit==='function')gsInit()}).catch(()=>{$('p-help').dataset.loaded='';$('p-help').innerHTML='<p class="note">The user guide could not be loaded. Check your connection and open Help again.</p>'})}for(const x of $('tabs').children)x.setAttribute('aria-selected',x===b);for(const p of document.querySelectorAll('.pane'))p.hidden=p.id!=='p-'+b.dataset.t;if(b.dataset.t==='set')fillSet()});
function noiseNote(){const n=$('noisenote');if(!n)return;const d=f=>{const v=noiseD(f);return v<.5?'under 1':'+'+v.toFixed(0)};n.textContent=(set.noise|0)?`Background radio noise raises each receiver's real threshold above its quoted sensitivity: about ${d(44)} dB at 44 MHz (VHF CNR), ${d(300)} dB at 300 MHz (HCDR) and ${d(4500)} dB at SHF. Choose a noisier setting near towns, vehicles or generators.`:'Off: receivers are limited only by their own sensitivity. This overstates low-VHF range.'}
function fillSet(){noiseNote();if($('pname'))$('pname').value=planName;if(typeof renderFileState==='function'){renderFileState();renderBackups()}for(const i of document.querySelectorAll('#p-set [data-s]'))i.value=i.tagName==='SELECT'?String(set[i.dataset.s]):set[i.dataset.s];const ks=$('p-set').querySelector('[data-s=k]');if(![...ks.options].some(o=>o.value===String(set.k)))ks.value='1.333'}

/* stations list + editor */
function renderList(){const nOff=st.filter(s=>s.off).length;$('slhid').innerHTML=nOff?`${nOff} hidden: not on the map or in any analysis. <button class="btn" id="slshow">Show all</button>`:'';$('slhid').hidden=!nOff;if(nOff)$('slshow').onclick=()=>{for(const s of st)delete s.off;save();renderList();analyse()};
$('slist').innerHTML=st.map(s=>{const e=ROLES[s.role].e;return `<li${s.off?' class="off"':''}><input type="checkbox" class="vis" data-vis="${s.id}"${s.off?'':' checked'} aria-label="Show ${esc(s.name)} on the map and in analysis" title="Untick to hide from the map and every analysis"><button data-id="${s.id}" aria-current="${s.id===sel}">${typeof milBadge==='function'&&milBadge(s)?milBadge(s):s.role==='trunk'?'<svg class="syt" viewBox="0 0 32 26" aria-hidden="true"><polygon points="1.5,1.5 30.5,1.5 16,24.5" fill="#80e0ff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/><text x="16" y="11" font-size="9" font-weight="700" text-anchor="middle" fill="#000">TN</text></svg>':`<span class="sy ${e?'e':'f'}"><b>${code(s)}</b></span>`}<span><b>${esc(s.name)}</b><small>${ROLES[s.role].n}${s.up&&byId(s.up)?' → '+esc(byId(s.up).name):''} · ${s.radios.map(r=>esc(rk(r))+' '+r.f).join(', ')} MHz · ${gr(s.x,s.y)}</small></span></button><button class="btn sted" data-edit="${s.id}" aria-label="Edit ${esc(s.name)}">Edit ›</button></li>`}).join('');stFilter();
if(stView==='edit'&&!byId(editId))stView='list';$('stlist').hidden=stView!=='list';$('stpage').hidden=stView==='list';renderEdit()}
/* Stations tab: the list (clicking a row only selects it), and a page per station opened with its Edit button. */
let stView='list',editId=null,stY=[0,0],stQ='';const openR=new Set();
function stScrollers(){return[$('p-stn'),document.scrollingElement||document.documentElement]}
function stOpen(id){const s=byId(id);if(!s)return;if(stView==='list')stY=stScrollers().map(e=>e?e.scrollTop:0);sel=id;editId=id;stView='edit';if(s.radios.length===1)openR.add(s.radios[0].id);renderList();draw();
const[p]=stScrollers();if(p)p.scrollTop=0;const pg=$('stpage');if(pg&&pg.getBoundingClientRect().top<0)pg.scrollIntoView({block:'start'})}
function stBack(){stView='list';renderList();const S=stScrollers();S.forEach((e,i)=>{if(e)e.scrollTop=stY[i]})}
function stFilter(){const q=stQ.trim().toLowerCase();for(const li of $('slist').children)li.hidden=!!q&&!li.textContent.toLowerCase().includes(q)}
$('stsearch').addEventListener('input',e=>{stQ=e.target.value;stFilter()});
$('stback').addEventListener('click',stBack);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stView!=='list'&&!$('p-stn').hidden&&!(typeof mv!=='undefined'&&mv)&&!['INPUT','SELECT','TEXTAREA'].includes((document.activeElement||{}).tagName))stBack()});
/* Trunk radios: choose the radio at the far end (same band, another station). Both ends then point at each other and share a Link ID. */
function trLink(s,r,top){const C=[];for(const q of st){if(q===s||ROLES[q.role].e)continue;q.radios.forEach((x,i)=>{if(x.band===r.band)C.push({q,x,i,d:Math.hypot(q.x-s.x,q.y-s.y)/1000})})}C.sort((a,b)=>a.d-b.d);
const p=r.lk&&radioOf(r.lk),B=BANDS[r.band],rf=(r,k,l,st2)=>`<label>${l}<input type="number" step="${st2}" data-rf="${k}" data-rid="${r.id}" value="${r[k]}"></label>`;
if(top)return `<label>Links to<select data-rf="lk" data-rid="${r.id}"><option value="0"${p?'':' selected'}>Not linked</option>${C.map(c=>{const busy=c.x.lk&&c.x.lk!==r.id;return `<option value="${c.x.id}"${p&&c.x===p.r?' selected':''}${busy?' disabled':''}>${esc(c.q.name)} · Radio ${c.i+1} · ${c.d.toFixed(c.d<10?1:0)} km${busy?` · in ${esc(linkId(c.q,c.x))}`:''}</option>`}).join('')}</select></label>`+
`<label>Link ID<input value="${esc(p?linkId(s,r):'')}" placeholder="Not linked" disabled title="Set from the two station names when you choose Links to"></label>`+
(C.length?'':`<p class="note" style="grid-column:1/-1;margin:0">No other station has a ${B.n} radio yet. Add one to link to it.</p>`)+
rf(r,'f','Tx (MHz)',.0125)+(p?`<label>Rx (MHz)<input type="number" step=".0125" data-rf="rx" data-rid="${r.id}" value="${p.r.f}" title="The Tx of ${esc(p.s.name)}"></label><label class="chk" style="grid-column:1/-1"><input type="checkbox" data-rf="fl" data-rid="${r.id}"${r.fl?' checked':''}> Lock this pair (Assign frequencies in Nets › Trunk leaves it alone)</label>`:'<label>Rx (MHz)<input placeholder="Link it first" disabled></label>');
return (p?`<label>Pointing (° true)<input type="number" value="${r.az.toFixed(1)}" disabled title="Points at ${esc(p.s.name)} automatically"></label>`:(r.bw<360?rf(r,'az','Pointing (° true)',1):''))+(r.bw<360?rf(r,'fb','Front-to-back (dB)',1):'')}
// Duplicate: copy a radio onto this station or another one on the same side. The row stays open so one radio can go to several stations in turn.
let dup={sid:0,rid:0,to:0,msg:''};
const dupOn=(s,r)=>dup.sid===s.id&&dup.rid===r.id;
function dupBox(s,r){const side=!!ROLES[s.role].e,o=st.filter(x=>x.id!==s.id&&!!ROLES[x.role].e===side).sort((a,b)=>a.name.localeCompare(b.name));const to=dup.to&&byId(dup.to)?dup.to:s.id;
return `<div class="dupbox"><div class="row" style="margin-top:6px"><label class="dupto">Copy to<select data-dupto="${r.id}"><option value="${s.id}"${to===s.id?' selected':''}>This station (${esc(s.name)})</option>${o.length?`<optgroup label="Other stations">${o.map(x=>`<option value="${x.id}"${to===x.id?' selected':''}>${esc(x.name)} · ${ROLES[x.role].n}</option>`).join('')}</optgroup>`:''}</select></label><button class="btn pri" data-dupgo="${r.id}">Copy</button></div>
<p class="note">${isTr(r.band)?'The copy keeps everything except its link, Link ID and Tx/Rx: pick its <b>Links to</b>, then Assign frequencies in Trunk.':'The copy keeps everything, including its net and pointing.'}</p>${dup.msg?`<p class="note" aria-live="polite">${esc(dup.msg)}</p>`:''}</div>`}
// Makes the copy: a new id, and for trunk radios no link and the band's default frequency until Assign frequencies runs.
function dupRadio(r,src,dst){const c=JSON.parse(JSON.stringify(r));c.id=rnid++;delete c.lk;delete c.lo;delete c.fl;if(isTr(c.band))c.f=BANDS[c.band].f;if(c.aim===dst.id)delete c.aim;
if(dst===src)dst.radios.splice(dst.radios.indexOf(r)+1,0,c);else dst.radios.push(c);return c}
function aimSel(s,r){const c=st.filter(q=>q!==s&&(fr(q)||q.id===r.aim)&&q.radios.some(x=>x.band===r.band)),sc=c.filter(q=>q.radios.some(x=>x.net===r.net&&x.band===r.band)),rest=c.filter(q=>!sc.includes(q)),o=q=>`<option value="${q.id}"${q.id===r.aim?' selected':''}>${esc(q.name)}</option>`;
return `<label>Point at<select data-rf="aim" data-rid="${r.id}"><option value="0"${r.aim?'':' selected'}>Manual: set the bearing myself</option>${sc.length?`<optgroup label="On net ${esc(r.net)}">${sc.map(o).join('')}</optgroup>`:''}${rest.length?`<optgroup label="Other stations">${rest.map(o).join('')}</optgroup>`:''}</select></label>`}
function aimNote(s,r){const t=byId(r.aim);if(!t)return'';const g=gridBrg(s.x,s.y,t.x,t.y),d=Math.hypot(t.x-s.x,t.y-s.y)/1000,q=farRadio(r,t),back=q&&q.bw<360&&q.aim!==s.id;
return `<p class="note">Pointing at ${esc(t.name)}: <b>${r.az.toFixed(1)}° true</b>${g?`, ${g.b.toFixed(1)}° ${g.n}`:''}, ${d.toFixed(1)} km. This follows both stations automatically when either moves, in every phase.${q?(q.bw<360?(q.aim===s.id?` ${esc(t.name)}'s ${esc(q.net)} radio points back here (${q.az.toFixed(1)}° true).`:''):` ${esc(t.name)}'s ${esc(q.net)} radio is omni.`):` ${esc(t.name)} has no ${BANDS[r.band].n} radio.`}</p>${back?`<div class="row"><button class="btn" data-aimback="${r.id}">Point ${esc(t.name)} back at ${esc(s.name)}</button></div>`:''}`}
function renderEdit(){if(stView==='bulk'&&typeof renderBulk==='function'){renderBulk();return}const s=stView==='edit'&&byId(editId);if(!s){$('edit').innerHTML='';return}
// Net: pick a net from the Nets tab (then a sub-net, and the frequency follows), or type a net name for anything not in the plan.
const netField=r=>{if(!netPlan.length)return `<label>Net<input data-rf="net" data-rid="${r.id}" value="${esc(r.net)}"></label>`;const n=r.nid&&netPlan.find(q=>q.id===r.nid);
return `<label>Net<select data-rf="nid" data-rid="${r.id}">${netPlan.map(q=>`<option value="${q.id}"${n===q?' selected':''}>${esc(q.name)}${q.band==='hf'?' (HF)':''}</option>`).join('')}<option value="0"${n?'':' selected'}>Other (type a net name)</option></select></label>`+(n?`<label>${n.band==='hf'?'Frequency':'Sub-net'}<select data-rf="sn" data-rid="${r.id}">${netKeys(n).filter(k=>n.f[k]!=null).map(k=>`<option value="${k}"${k===r.sn?' selected':''}>${SNL[k]} · ${n.f[k]} MHz</option>`).join('')||'<option>No frequencies set</option>'}</select></label>`:`<label>Net name<input data-rf="net" data-rid="${r.id}" value="${esc(r.net)}"></label>`)};
const rf=(r,k,l,st2)=>`<label>${l}<input type="number" step="${st2}" data-rf="${k}" data-rid="${r.id}" value="${r[k]}">${k==='h'?mastWarn(r.h):''}</label>`;
$('edit').innerHTML=`<h2>Edit ${esc(s.name)}</h2><div class="row" style="margin-top:0;margin-bottom:10px"><button class="btn" id="stgo">Go to</button><button class="btn" id="stmove">Move</button><button class="btn${dupSt===s.id?' pri':''}" id="stdup" aria-pressed="${dupSt===s.id}">${dupSt===s.id?'Tap the map to place the copy…':'Duplicate station'}</button></div>${s.off?'<p class="note">Hidden: not on the map or in any analysis. Tick it in the station list to bring it back.</p>':''}<div class="grid2"><label>Name<input data-f="name" value="${esc(s.name)}"></label><label>Role<select data-f="role">${Object.entries(ROLES).map(([k,r])=>`<option value="${k}"${k===s.role?' selected':''}>${r.n}</option>`).join('')}</select></label>${fr(s)?`<label>Reports to<select data-f="up"><option value="0">None</option>${st.filter(q=>q.role==='hq'&&q!==s).map(q=>`<option value="${q.id}"${q.id===s.up?' selected':''}>${esc(q.name)}</option>`).join('')}</select></label>`:''}</div><div class="grid2"><label class="chk"><input type="checkbox" data-f="rron"${s.rings&&s.rings.length?' checked':''}> Show range rings</label>${s.rings&&s.rings.length?`<label>Ring distances (km)<input data-f="rrkm" value="${s.rings.join(', ')}" inputmode="decimal"></label>`:''}</div>${typeof milCard==='function'?milCard(s):''}
<p class="note">${gr(s.x,s.y)}, ground ${el(s.x,s.y).toFixed(0)} m, ${CLN[clut[Math.min(T-1,s.y/CS|0)*T+Math.min(T-1,s.x/CS|0)]]}. Position is for ${esc(phName())}; tap it on the map to move it.</p>
${s.radios.length>1?`<div class="row" style="margin:12px 0 0"><button class="btn" id="ropenall">${s.radios.every(r=>openR.has(r.id))?'Collapse all radios':'Open all radios'}</button></div>`:''}${s.radios.map((r,i)=>`<details class="radio" data-rd="${r.id}"${openR.has(r.id)||s.radios.length===1?' open':''}><summary><b>Radio ${i+1}</b> · ${esc(rk(r))} · ${r.f} MHz${isTr(r.band)&&r.lk?' · '+esc(linkId(s,r)):''} · ${r.p} W · ${r.h} m · ${r.bw<360?r.bw+'° beam':'omni'}</summary><div class="grid2">${netField(r)}<label>Band preset<select data-rf="band" data-rid="${r.id}"${r.nid?' disabled title="Set by the net in the Nets tab"':''}>${Object.entries(BANDS).map(([k,b])=>`<option value="${k}"${k===r.band?' selected':''}>${b.n} (${b.lo}–${b.hi} MHz)</option>`).join('')}</select></label>${r.nid?`<label>Frequency (MHz) 🔗<input type="number" value="${r.f}" disabled title="From the net plan: change it in the Nets tab"></label>`:isTr(r.band)?trLink(s,r,1):rf(r,'f','Frequency (MHz)',.0125)}${rf(r,'p','Power (W)',1)}${rf(r,'h','Mast height (m)',.5)}${rf(r,'g','Antenna gain (dBi)',.5)}${rf(r,'s','Sensitivity (dBm)',1)}${rf(r,'bw','Beamwidth (°, 360 = omni)',1)}${isTr(r.band)?trLink(s,r,0):r.bw<360?aimSel(s,r)+(r.aim?`<label>Pointing (° true)<input type="number" value="${r.az.toFixed(1)}" disabled></label>`:rf(r,'az','Pointing (° true)',1))+rf(r,'fb','Front-to-back (dB)',1):''}</div>${!isTr(r.band)&&r.bw<360&&r.aim?aimNote(s,r):''}<div class="row"><button class="btn" data-dupr="${r.id}" aria-expanded="${dupOn(s,r)}">Duplicate</button>${s.radios.length>1?`<button class="btn warn" data-delr="${r.id}">Remove this radio</button>`:''}</div>${dupOn(s,r)?dupBox(s,r):''}</details>`).join('')}
<div class="row"><button class="btn" id="addr">Add a radio</button><button class="btn warn" id="delbtn">Delete station</button></div>`;
$('delbtn').onclick=()=>{for(const r of s.radios)unlinkR(r);st=st.filter(q=>q.id!==s.id);for(const q of st)if(q.up===s.id)q.up=0;sel=st[0]?st[0].id:null;stView='list';save();renderList();analyse()};
$('addr').onclick=()=>{const r=RB('vhf',{net:'New net'});s.radios.push(r);openR.add(r.id);save();renderList();analyse();const d=$('edit').querySelector(`[data-rd="${r.id}"]`);if(d)d.scrollIntoView({block:'nearest'})};
if($('ropenall'))$('ropenall').onclick=()=>{const all=s.radios.every(r=>openR.has(r.id));for(const r of s.radios)all?openR.delete(r.id):openR.add(r.id);renderEdit()};
for(const b of $('edit').querySelectorAll('[data-aimback]'))b.onclick=()=>{const r=s.radios.find(x=>x.id==b.dataset.aimback),q=r&&farRadio(r,byId(r.aim));if(q){q.aim=s.id;aimAll();save();renderList();analyse()}};
const mobPk=()=>{if(typeof mob!=='undefined'&&mob.on){mobSize('peek');if(typeof mobPeek==='function')mobPeek()}};
$('stgo').onclick=()=>{sel=s.id;zoomTo(s.x,s.y,1500);mobPk();renderList();draw()};
$('stmove').onclick=()=>{sel=s.id;VX=s.x-W/VS/2;VY=s.y-H/VS/2;clampView();mvOpen(s);mobPk();draw()};
$('stdup').onclick=()=>{addRole=null;$('addbtn').textContent='Add, then tap map';dupSt=dupSt===s.id?null:s.id;showStatus(dupSt?`Tap the map to place a copy of ${s.name}`:'Ready');if(dupSt&&typeof mob!=='undefined'&&mob.on){mob.adding=true;mobPk()}renderEdit()};
for(const b of $('edit').querySelectorAll('[data-dupr]'))b.onclick=()=>{const rid=+b.dataset.dupr;dup=dupOn(s,{id:rid})?{sid:0,rid:0,to:0,msg:''}:{sid:s.id,rid,to:0,msg:''};renderEdit()};
for(const b of $('edit').querySelectorAll('[data-dupto]'))b.onchange=()=>{dup.to=+b.value;dup.msg=''};
for(const b of $('edit').querySelectorAll('[data-dupgo]'))b.onclick=()=>{const r=s.radios.find(x=>x.id==b.dataset.dupgo),sel=$('edit').querySelector(`[data-dupto="${b.dataset.dupgo}"]`),dst=byId(+sel.value);if(!r||!dst)return;
const c=dupRadio(r,s,dst);dup.to=dst.id;dup.msg=dst===s?`Copied below as a new radio on ${s.name}.`:`Copied to ${dst.name}.`;if(dst===s)openR.add(c.id);if(typeof aimAll==='function')aimAll();save();renderList();analyse()};
for(const b of $('edit').querySelectorAll('[data-delr]'))b.onclick=()=>{const d=s.radios.find(r=>r.id==b.dataset.delr);if(d)unlinkR(d);s.radios=s.radios.filter(r=>r.id!=b.dataset.delr);save();renderList();analyse()}}
function editField(t){const s=byId(editId);if(!s)return;const k=t.dataset.f;
if(k==='name')s.name=t.value.slice(0,40)||s.name;else if(k==='role')s.role=t.value;else if(k==='up')s.up=+t.value||0;
else if(k==='rron'){if(t.checked)s.rings=ringList(set.ringKm||'5, 10, 20');else delete s.rings;save();renderList();draw();return}
else if(k==='rrkm'){const d=ringList(t.value);if(d.length)s.rings=d;else delete s.rings;save();renderList();draw();return}
save();renderList();analyse()}
// Masts over MAST_WARN metres are rare in the field and make links look far better than they will be, so the value is flagged.
const MAST_WARN=20,mastWarn=h=>`<span class="mastw warn"${+h>MAST_WARN?'':' hidden'}>Over ${MAST_WARN} m: check this is right. Masts this tall are rare and make links look much better than they will be.</span>`;
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||t.dataset.rf!=='h')return;const w=t.parentElement&&t.parentElement.querySelector('.mastw');if(w)w.hidden=!(+t.value>MAST_WARN)});
function editRadio(t){const s=byId(editId);if(!s)return;const r=s.radios.find(r=>r.id==t.dataset.rid);if(!r)return;const k=t.dataset.rf;
if(k==='band'){const b=BANDS[t.value];if(t.value!==r.band)unlinkR(r);Object.assign(r,{band:t.value,f:b.f,p:b.p,g:b.g,s:s.role==='df'?-120:b.s});if(fr(s))r.h=b.h;if(b.bw)r.bw=b.bw}
else if(k==='fl'){const p=r.lk&&radioOf(r.lk);if(t.checked){r.fl=1;if(p)p.r.fl=1}else{delete r.fl;if(p)delete p.r.fl}}
else if(k==='lk'){const v=+t.value;if(v)linkR(s,r,v);else unlinkR(r);aimAll()}
else if(k==='rx'){const p=r.lk&&radioOf(r.lk);let v=+t.value;if(!p||!isFinite(v))return;const b=BANDS[p.r.band];v=Math.min(b.hi,Math.max(b.lo,v));p.r.f=v}
else if(k==='net')r.net=t.value.trim().slice(0,30)||r.net;
else if(k==='nid'){const n=netPlan.find(q=>q.id==t.value);if(n){if(r.band!==n.band){const b=BANDS[n.band];Object.assign(r,{band:n.band,p:b.p,g:b.g,s:s.role==='df'?-120:b.s});if(fr(s))r.h=b.h}r.nid=n.id;r.sn=n.f[r.sn]!=null&&netKeys(n).includes(r.sn)?r.sn:netKeys(n).find(k=>n.f[k]!=null)||'main';syncNets()}else{delete r.nid;delete r.sn}}
else if(k==='sn'){r.sn=t.value;syncNets()}
else if(k==='aim'){r.aim=+t.value||0;aimAll()}
else{let v=+t.value;if(!isFinite(v))return;if(k==='f'){const b=BANDS[r.band];if(v<b.lo||v>b.hi){v=Math.min(b.hi,Math.max(b.lo,v));t.value=v}}if((k==='p'||k==='h')&&v<=0)v=.1;if(k==='bw')v=Math.min(360,Math.max(1,v));if(k==='az')v=((v%360)+360)%360;if(k==='fb')v=Math.max(0,v);r[k]=v}
save();renderList();analyse()}
$('slist').addEventListener('change',e=>{const c=e.target.closest('[data-vis]');if(!c)return;const s=byId(+c.dataset.vis);if(!s)return;if(c.checked)delete s.off;else s.off=true;save();renderList();analyse()});
$('slist').addEventListener('click',e=>{if(e.target.closest('[data-vis]'))return;const b=e.target.closest('[data-id]');if(!b)return;sel=+b.dataset.id;const s=byId(sel);if(mode==='cov'&&s)pick.r=s.radios[0].id;save();renderList();draw();if(mode==='cov')analyse()});
let addRole=null;
$('addbtn').addEventListener('click',()=>{if(dupSt){dupSt=null;renderEdit()}addRole=addRole?null:$('newrole').value;$('addbtn').textContent=addRole?'Tap the map to place…':'Add, then tap map';showStatus(addRole?'Tap the map to place the new station':'Ready')});

/* map pointer: tap, drag stations, pan, pinch, wheel */
let drag=null;const ptrs=new Map();let pan=null,pinch=null;
function zoomTo(x,y,r){ZF=Math.max(zmin(),Math.min(40,AREA/(r*2*1.6)));VS=vb()*ZF;VX=x-W/VS/2;VY=y-H/VS/2;clampView()}
function clampView(){const vw=W/VS,vh=H/VS;VX=Math.max(0,Math.min(AREA-vw,VX));VY=Math.max(0,Math.min(AREA-vh,VY));if(vw>=AREA)VX=(AREA-vw)/2;if(vh>=AREA)VY=(AREA-vh)/2}
function zoomAt(f,px,py){const z0=ZF;ZF=Math.max(zmin(),Math.min(40,ZF*f));const m=[VX+px/VS,VY+py/VS];VS=vb()*ZF;VX=m[0]-px/VS;VY=m[1]-py/VS;clampView();draw()}
function cpos(e){const r=cv.getBoundingClientRect(),k=W/r.width;return[(e.clientX-r.left)*k,(e.clientY-r.top)*k]}
function evm(e){const[px,py]=cpos(e);return[Math.min(AREA-1,Math.max(1,VX+px/VS)),Math.min(AREA-1,Math.max(1,VY+py/VS))]}
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(err){}ptrs.set(e.pointerId,cpos(e));
if(ptrs.size===2){drag=null;pan=null;const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),zf:ZF};return}
if(!terrainReady)return;const[x,y]=evm(e);
if(typeof PB!=='undefined'&&PB.on){pan={p:cpos(e),vx:VX,vy:VY,moved:false,pb:true};return}
if(ipbTool){ipbDown(x,y);return}
if(dupSt){const o=byId(dupSt);dupSt=null;if(o){const c=dupStation(o,x,y);aimAll();save();stOpen(c.id);analyse()}else renderList();showStatus('Ready');return}
if(addRole){const n=st.filter(s=>s.role===addRole).length+1,s=newSite(addRole,(addRole==='unit'?'Unit ':ROLES[addRole].n+' ')+n,x,y);addRole=null;$('addbtn').textContent='Add, then tap map';save();stOpen(s.id);analyse();return}
if(siteEdit&&mode==='site'){const H=byId(pick.h);if(H){const[a,o]=xy2ll(x,y);pick.sa=pick.sa||{};pick.sa[H.id]={lat:a,lon:o,r:Math.min(50,Math.max(.5,+($('sarad')||{}).value||set.saR||5))};zoomTo(x,y,pick.sa[H.id].r*1000);siteEdit=false;save();analyse()}return}
if(routeEdit&&mode==='route'){pan={p:cpos(e),vx:VX,vy:VY,moved:false,rt:true};return}
if(mt.tool&&mt.tool!=='goto'){const p=cpos(e);pan={p,vx:VX,vy:VY,moved:false,tool:true};return}
const rad=22*(W/cv.clientWidth)/VS;let hit=null,bd=1e9;for(const s of st){if(s.off||ipb.show==='ipb')continue;const oy=((typeof milOff==='function'&&milOff(s))||(s.role==='trunk'&&!(typeof milOn==='function'&&milOn())?14:0))*(W/cv.clientWidth)/VS,d=Math.min(Math.hypot(s.x-x,s.y-y),Math.hypot(s.x-x,s.y-oy-y));if(d<rad&&d<bd){bd=d;hit=s}}
// Stations only move on purpose: a tap opens the move card; dragging moves a station only after "Drag on map" is chosen.
if(hit&&mv&&mv.armed&&mv.s===hit){drag={s:hit,moved:false,o:[hit.x,hit.y]};return}
const p=cpos(e);pan={p,vx:VX,vy:VY,moved:false,stn:hit}});
cv.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,cpos(e));
if(pinch&&ptrs.size===2){const[a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(pinch.zf*d/pinch.d/ZF,(a[0]+b[0])/2,(a[1]+b[1])/2);return}
if(ipbTmp){const[x,y]=evm(e);ipbMove(x,y);return}
if(drag){const[x,y]=evm(e);drag.s.x=x;drag.s.y=y;drag.moved=true;aimAll();draw();return}
if(pan){const p=cpos(e),dx=p[0]-pan.p[0],dy=p[1]-pan.p[1];if(Math.hypot(dx,dy)>6*(W/cv.clientWidth)){pan.moved=true;clearTimeout(pan.hold)}if(pan.moved){VX=pan.vx-dx/VS;VY=pan.vy-dy/VS;clampView();draw()}}});
const endPtr=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(ipbTmp){ipbUp();return}
if(drag){const d=drag;drag=null;if(d.moved)mvDone(d.s,d.o);else showStatus('Ready')}
if(pan){clearTimeout(pan.hold);if(!pan.moved&&e.type==='pointerup'&&pan.rt){const q=evm(e),s=byId(pick.rs);if(s&&routeEdit){(s.route[ph]=s.route[ph]||[]).push([q[0],q[1]]);save();analyse()}}
else if(!pan.moved&&e.type==='pointerup'&&!pan.pb){const q=evm(e);if(pan.tool&&mtTap(q[0],q[1])){}else if(pan.stn){sel=pan.stn.id;renderList();mvOpen(pan.stn)}else if(mv&&mv.armed){mvSet(mv.s,q[0],q[1])}else{if(typeof olTap==='function'&&olTap(q[0],q[1]))probe=null;else probe=q;showProbe();draw()}}pan=null}};
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
cv.addEventListener('wheel',e=>{e.preventDefault();const[px,py]=cpos(e);zoomAt(e.deltaY<0?1.25:.8,px,py)},{passive:false});
$('zin').onclick=()=>zoomAt(1.6,W/2,H/2);$('zout').onclick=()=>zoomAt(1/1.6,W/2,H/2);$('zfit').onclick=()=>{ZF=zmin();VS=vb()*ZF;VX=VY=0;clampView();draw()};
$('layer').innerHTML=Object.entries(LAYERS).map(([k,l])=>`<option value="${k}">${l.n}</option>`).join('');
$('layer').addEventListener('change',e=>{set.layer=e.target.value;save();draw()});
function showProbe(){if(!probe){$('probe').textContent='';return}const[x,y]=probe,i=ci(x,y);const lk=clut[Math.min(T-1,y/CS|0)*T+Math.min(T-1,x/CS|0)];let t=`${gr(x,y)} · ${llTxt(x,y)} · ${missAt(x,y)?'no height data here':el(x,y).toFixed(0)+' m'} · ground: ${['open (grass, crops, bare)','woods','built-up','water','shrubland'][lk]||'open'}${+set.clut<0&&lcState!=='ok'?' (land cover not loaded)':+set.clut>=0?' (fixed in Settings)':''}`;if(ovVal&&ovOn){const v=ovVal[i];t+=isNaN(v)||v<=-900?' · no value here':` · ${f1(v)} ${ovUnit}`.replace('+','');if(ovIdx&&ovIdx[i]>=0&&ovNames)t+=` · best station: ${ovNames[ovIdx[i]]}`}$('probe').textContent=t}

/* plan copy / load / reset */
$('copyplan').addEventListener('click',async()=>{const txt=JSON.stringify(plan());try{await navigator.clipboard.writeText(txt);$('planmsg').textContent='Copied.'}catch(e){$('planin').value=txt;$('planmsg').textContent='Copy failed; the plan is in the box above to copy by hand.'}});
// A plan object read from a file, a backup or pasted text, or null if it isn't one.
function planFrom(txt){try{const o=typeof txt==='string'?JSON.parse(txt):txt;return o&&(o.v===3||o.v===4)&&Array.isArray(o.st)?o:null}catch(e){return null}}
function loadPlanObj(o){apply(o);setConsts([50,100,200,300].includes(+set.areaKm)?+set.areaKm:50);restartWorkers();cache.clear();home();probe=null;stView='list';$('areasize').value=String(AREA/1000);save();renderPhases();renderList();fillSet();$('layer').value=set.layer;$('gridsel').value=set.grid;return loadAll().then(()=>{renderList();analyse()}).catch(e=>showStatus('Could not load terrain: '+e.message))}
$('loadplan').addEventListener('click',()=>{const o=planFrom($('planin').value);if(!o){$('planmsg').textContent='That is not a plan copied from this page.';return}backupNow('Before pasting a plan');loadPlanObj(o);$('planmsg').textContent='Loaded. Loading terrain for the plan…'});
$('resetplan').addEventListener('click',()=>{if(st.length&&!armed('resetplan','Tap again to replace your plan'))return;backupNow('Before loading the example');planName='';const vw=exView();set={...S0,layer:set.layer,grid:set.grid,areaKm:set.areaKm};fillClutter();sample(vw);mode='cov';save();renderPhases();renderList();fillSet();analyse()});
$('clearplan').addEventListener('click',()=>{if(!armed('clearplan','Tap again to clear everything'))return;backupNow('Before clearing everything');planName='';blank();save();renderPhases();renderList();fillSet();analyse();$('planmsg').textContent='Cleared. Add stations in the Stations tab.'});
function armed(id,msg){const b=$(id);if(b.dataset.armed){delete b.dataset.armed;b.textContent=b.dataset.lbl;return true}b.dataset.lbl=b.textContent;b.dataset.armed=1;b.textContent=msg;setTimeout(()=>{if(b.dataset.armed){delete b.dataset.armed;b.textContent=b.dataset.lbl}},4000);return false}
function blank(){st=[];nid=1;rnid=1;sel=null;pick={};phases=[{id:1,name:'Phase 1'}];ph=1;pnid=2;routeEdit=false;probe=null}

/* Move card: tap a station to move it by dragging, tapping its new spot, or typing a grid, lat/long or place name. */
let mv=null;
function mvOpen(s){mv={s,armed:false,undo:mv&&mv.s===s?mv.undo:null,msg:'',res:null};mvRender()}
function mvClose(){mv=null;const c=$('mvcard');if(c)c.hidden=true;cv.style.cursor='';draw()}
function mvSet(s,x,y){if(x<0||y<0||x>AREA||y>AREA){mv.msg=`That is outside the current area (${(gcDist(AREA/2,AREA/2,x,y)/1000).toFixed(0)} km from its centre). Move the area first in the Area tab.`;mvRender();return}const o=[s.x,s.y];s.x=x;s.y=y;mvDone(s,o)}
function mvDone(s,o){mv=mv&&mv.s===s?mv:{s};mv.armed=false;mv.res=null;mv.undo=o;mv.msg=`Moved to ${gr(s.x,s.y)}.`;cv.style.cursor='';aimAll();save();renderList();analyse();mvRender();draw()}
function mvRender(){let c=$('mvcard');if(!c){c=document.createElement('div');c.id='mvcard';c.setAttribute('role','dialog');c.setAttribute('aria-label','Move station');$('mapwrap').appendChild(c)}
if(!mv||!st.includes(mv.s)||mv.s.off){c.hidden=true;return}const s=mv.s;c.hidden=false;
c.innerHTML=`<div class="mvh"><b>${esc(s.name)}</b><span>${esc(gr(s.x,s.y))}</span><button class="mvx" id="mv-x" aria-label="Close">×</button></div>
<div class="row"><button class="btn${mv.armed?' pri':''}" id="mv-drag" aria-pressed="${mv.armed}">${mv.armed?'Cancel drag':'Drag on map'}</button>${mv.undo?'<button class="btn" id="mv-undo">Undo move</button>':''}<button class="btn" id="mv-edit">Edit station</button></div>
${mv.armed?`<p class="note">Drag ${esc(s.name)} to its new position, or tap the map where it should go.</p>`:''}
<label>Grid, lat/long or place<span class="row"><input id="mv-in" placeholder="e.g. SU 100 400 or Tidworth" autocomplete="off"><button class="btn pri" id="mv-go">Move</button></span></label>
${mv.res?`<ul class="mvres">${mv.res.map((r,i)=>`<li><button class="btn" data-mvr="${i}">${esc(r.n)}</button></li>`).join('')}</ul>`:''}
${mv.msg?`<p class="note" aria-live="polite">${esc(mv.msg)}</p>`:''}`;
cv.style.cursor=mv.armed?'move':'';
$('mv-x').onclick=mvClose;$('mv-edit').onclick=()=>{const id=s.id;mvClose();if(document.body.classList.contains('mob')&&typeof mobTab==='function')mobTab('stn','half');else openTab('stn');stOpen(id)};$('mv-drag').onclick=()=>{mv.armed=!mv.armed;mv.msg='';mvRender()};
if(mv.undo)$('mv-undo').onclick=()=>{const u=mv.undo,o=[s.x,s.y];s.x=u[0];s.y=u[1];mv.undo=null;aimAll();save();renderList();analyse();mv.msg=`Moved back to ${gr(s.x,s.y)}.`;void o;mvRender();draw()};
const go=()=>{const v=$('mv-in').value.trim();if(!v)return;const ll=parseAny(v);if(ll){const[x,y]=ll2xy(ll[0],ll[1]);mvSet(s,x,y);return}mvFind(v)};
$('mv-go').onclick=go;$('mv-in').onkeydown=e=>{if(e.key==='Enter')go()};
for(const b of c.querySelectorAll('[data-mvr]'))b.onclick=()=>{const r=mv.res[+b.dataset.mvr];mvSet(s,r.x,r.y)}}
// Place names: OpenStreetMap search limited to the current area, so only the typed name leaves the device.
async function mvFind(v){const s0=mv.s;mv.msg='Searching…';mv.res=null;mvRender();const own=await ftFind(v,aoBox());if(!mv||mv.s!==s0)return;
if(own.length){const res=own.map(p=>{const[x,y]=ll2xy(p.lat,p.lon);return{n:p.n+(p.t?` (${p.t})`:''),x,y}}).filter(r=>r.x>=0&&r.y>=0&&r.x<=AREA&&r.y<=AREA);if(res.length===1){mvSet(mv.s,res[0].x,res[0].y);return}if(res.length){mv.res=res;mv.msg='Choose the place:';mvRender();return}}
if(MYDATA){mv.msg=ftHasPlaces()?`No place called "${v}" in your place names for this area. Try a grid reference.`:'Place search is off while "Use only my data" is on and you have no place names imported. Try a grid reference or lat/long.';mvRender();return}const c=[[0,0],[AREA,0],[0,AREA],[AREA,AREA]].map(p=>xy2ll(p[0],p[1])),la=c.map(q=>q[0]),lo=c.map(q=>q[1]),box=[Math.min(...lo),Math.max(...la),Math.max(...lo),Math.min(...la)].map(q=>q.toFixed(5)).join(','),s=mv.s;
fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&bounded=1&viewbox='+box+'&q='+encodeURIComponent(v)).then(r=>r.json()).then(a=>{if(!mv||mv.s!==s)return;const res=a.map(q=>{const[x,y]=ll2xy(+q.lat,+q.lon);return{n:q.display_name.split(',').slice(0,3).join(','),x,y}}).filter(r=>r.x>=0&&r.y>=0&&r.x<=AREA&&r.y<=AREA);
if(!res.length){mv.msg=`No place called "${v}" found in the current area. Try a grid reference.`;mvRender();return}if(res.length===1){mvSet(s,res[0].x,res[0].y);return}mv.res=res;mv.msg='Choose the place:';mvRender()}).catch(()=>{if(mv&&mv.s===s){mv.msg='Place search needs an internet connection. Try a grid reference or lat/long.';mvRender()}})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mv){if(mv.armed){mv.armed=false;mvRender()}else mvClose()}});

$('edit').addEventListener('toggle',e=>{const d=e.target;if(!d.dataset||!d.dataset.rd)return;if(d.open)openR.add(+d.dataset.rd);else openR.delete(+d.dataset.rd)},true);
$('slist').addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b){e.stopPropagation();stOpen(+b.dataset.edit)}},true);
