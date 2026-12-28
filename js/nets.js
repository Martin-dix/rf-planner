/* RF coverage planner: Nets tab. A VHF and HF frequency plan: VHF nets each with Main, Alt and sub-nets 1 to 6, HF nets with Main and Alt.
   Radios pick a net and sub-net in the Stations tab and take their frequency from here (see syncNets in state.js). */
let netMsg='',netDel=0,netView='vhf',trMsg='',trFail=new Map();
const SPACING=.025; // closer than one 25 kHz VHF channel counts as a clash
const HF_SPACING=.003; // HF: closer than one 3 kHz channel
const netSp=n=>n.band==='hf'?HF_SPACING:SPACING;
function netClashes(){const L=[];for(const n of netPlan)for(const k of netKeys(n))if(n.f[k]!=null)L.push({n,k,f:n.f[k]});
const out=new Map();const add=(id,t)=>{if(!out.has(id))out.set(id,[]);out.get(id).push(t)};
for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j],d=Math.abs(a.f-b.f);if(a.n.band!==b.n.band||d>=netSp(a.n)-1e-9)continue;
const t=(x,y)=>d<1e-6?`${SNL[x.k]} ${x.f} is also ${y.n===x.n?'':esc(y.n.name)+' '}${SNL[y.k]}.`:`${SNL[x.k]} ${x.f} is only ${(d*1000).toFixed(1)} kHz from ${y.n===x.n?'':esc(y.n.name)+' '}${SNL[y.k]} ${y.f}.`;
add(a.n.id,t(a,b));if(b.n!==a.n)add(b.n.id,t(b,a))}
for(const n of netPlan){if(netPlan.some(q=>q!==n&&q.name===n.name))add(n.id,'Another net has the same name.');if(n.f.main==null&&Object.keys(n.f).length)add(n.id,'No Main frequency set.')}
return out}
const netToggle=()=>'';
function renderNets(){const tb=$('trunkbody');if(tb){renderTrunkF(tb);tb.insertAdjacentHTML('beforeend','<h2>Checking the links</h2><p class="note"><b>Link check</b> at the top shows every link on the map with its margin, path and mast heights.</p><div class="row"><button class="btn" id="trcheck">Check the trunk links</button></div>')}const box=$('netsbody');if(!box)return;const cl=netClashes();
const rad=n=>st.flatMap(s=>s.radios.filter(r=>r.nid===n.id).map(r=>({s,r})));
box.innerHTML=netToggle()+`<p class="note">Build your VHF and HF frequency plan here. VHF nets have Main, Alt and up to six sub-nets; HF nets have Main and Alt. In the Stations tab, pick a net and sub-net for each radio and its frequency is filled in from this plan; change a frequency here and every radio on it follows. HCDR, trunk and anything else not in the plan keep a typed net name.</p>
<div class="row"><button class="btn pri" id="netadd">New net</button><button class="btn" id="netbuild">Build from my stations</button></div>
${netMsg?`<p class="note" aria-live="polite">${esc(netMsg)}</p>`:''}
${netPlan.length?'':'<p class="note">No nets yet. <b>Build from my stations</b> makes a net for each VHF or HF net name already in your plan, using the frequencies its radios are on.</p>'}
${netPlan.map(n=>{const B=BANDS[n.band],K=netKeys(n),R=rad(n),by=K.filter(k=>R.some(x=>x.r.sn===k)).map(k=>`${SNL[k]} ${R.filter(x=>x.r.sn===k).length}`).join(' · '),w=cl.get(n.id)||[];
return `<fieldset class="netcard"><legend>${esc(n.name)}</legend><div class="grid2"><label>Net name<input data-nf="name" data-nid="${n.id}" value="${esc(n.name)}" maxlength="30"></label><label>Band<select data-nf="band" data-nid="${n.id}">${NET_BANDS.map(b=>`<option value="${b}"${b===n.band?' selected':''}>${BANDS[b].n} (${BANDS[b].lo}–${BANDS[b].hi} MHz)</option>`).join('')}</select></label></div>
<div class="snf">${K.map(k=>`<label>${SNL[k]}<input type="number" step="${n.band==='hf'?0.0005:SPACING}" min="${B.lo}" max="${B.hi}" data-nf="f" data-sn="${k}" data-nid="${n.id}" value="${n.f[k]??''}" placeholder="—" inputmode="decimal"></label>`).join('')}</div>
<p class="note">${R.length?`${R.length} radio${R.length>1?'s':''}${by?` (${by})`:''}: ${R.map(x=>esc(x.s.name)).join(', ')}`:'No radios on this net yet. Pick it in the Net list of a radio in the Stations tab.'}</p>
${w.length?`<ul class="netwarn">${w.map(t=>`<li>${t}</li>`).join('')}</ul>`:''}
<div class="row">${n.f.alt!=null&&R.some(x=>x.r.sn==='main')?`<button class="btn" data-nmv="${n.id}" data-to="alt">Move whole net to Alt</button>`:''}${n.f.main!=null&&R.some(x=>x.r.sn==='alt')?`<button class="btn" data-nmv="${n.id}" data-to="main">Move whole net to Main</button>`:''}<button class="btn warn" data-ndel="${n.id}">${netDel===n.id?'Confirm: delete this net':'Delete net'}</button></div></fieldset>`}).join('')}`}
// Moves every radio on a net from Main to Alt, or back.
function netMoveAll(id,to){const from=to==='alt'?'main':'alt';let c=0;for(const s of st)for(const r of s.radios)if(r.nid===id&&r.sn===from){r.sn=to;c++}netMsg=`Moved ${c} radio${c===1?'':'s'} to ${SNL[to]}.`;netChanged()}
function netChanged(){syncNets();save();renderNets();renderList();analyse()}
$('netsbody').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.nv){netView=t.dataset.nv;netMsg='';trMsg='';renderNets();return}if(netView==='trunk')return trClick(t);netMsg='';
if(t.id==='netadd'){netDel=0;const n={id:nnid++,name:'Net '+(netPlan.length+1),band:'vhf',f:{}};netPlan.push(n);save();renderNets();renderList();const i=$('netsbody').querySelector(`[data-nf="name"][data-nid="${n.id}"]`);if(i){i.focus();i.select()}return}
if(t.id==='netbuild'){netDel=0;netMsg=netBuild();netChanged();return}
if(t.dataset.nmv){netMoveAll(+t.dataset.nmv,t.dataset.to);return}
if(t.dataset.ndel){const id=+t.dataset.ndel;if(netDel!==id){netDel=id;renderNets();return}netDel=0;const n=netPlan.find(q=>q.id===id);netPlan=netPlan.filter(q=>q.id!==id);let c=0;for(const s of st)for(const r of s.radios)if(r.nid===id){delete r.nid;delete r.sn;c++}netMsg=`Deleted ${n?n.name:'the net'}. ${c?`Its ${c} radio${c===1?' keeps its':'s keep their'} net name and frequency, typed in.`:''}`;netChanged()}});
$('netsbody').addEventListener('change',e=>{if(netView==='trunk')return trChange(e.target);const t=e.target.closest('[data-nf]');if(t)netInput(t)});
// A change to a net's name, band or a frequency (from here or from the grid in netgrid.js).
function netInput(t){const n=netPlan.find(q=>q.id==t.dataset.nid);if(!n)return;netMsg='';netDel=0;
if(t.dataset.nf==='name'){n.name=t.value.trim().slice(0,30)||n.name}
else if(t.dataset.nf==='band'){const d=netSetBand(n,t.value);netMsg=`${n.name} is now ${BANDS[n.band].n}.${d?` ${d} frequenc${d===1?'y was':'ies were'} dropped: ${n.band==='hf'?`HF nets have only Main and Alt, in ${BANDS.hf.lo}–${BANDS.hf.hi} MHz`:`they were outside ${BANDS.vhf.lo}–${BANDS.vhf.hi} MHz`}.`:''}`}
else{const k=t.dataset.sn,B=BANDS[n.band];if(t.value.trim()===''){delete n.f[k]}else{let v=+t.value;if(!isFinite(v))return;v=Math.round(Math.min(B.hi,Math.max(B.lo,v))*10000)/10000;n.f[k]=v}}
netChanged()}
// Makes a net for each VHF net name in the plan (or fills in one that exists), taking the most-used frequency as Main and the rest as Alt and sub-nets.
function netBuild(){const g=new Map();for(const s of st){if(ROLES[s.role].e)continue;for(const r of s.radios){if(r.nid||!NET_BANDS.includes(r.band))continue;const key=r.band+'|'+r.net;if(!g.has(key))g.set(key,[]);g.get(key).push(r)}}
if(!g.size)return st.some(s=>!ROLES[s.role].e&&s.radios.some(r=>NET_BANDS.includes(r.band)))?'Every VHF and HF radio is already on a net in the plan.':'There are no VHF or HF radios in the plan yet.';let made=0,linked=0,left=0;
for(const[key,rs]of g){const band=key.slice(0,key.indexOf('|')),name=key.slice(key.indexOf('|')+1),K=netKeys({band});let n=netPlan.find(q=>q.name===name&&q.band===band);if(!n){n={id:nnid++,name:name.slice(0,30),band,f:{}};netPlan.push(n);made++}
const fq=[...rs.reduce((m,r)=>m.set(r.f,(m.get(r.f)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(a=>a[0]);
for(const f of fq){let k=K.find(k=>n.f[k]!=null&&Math.abs(n.f[k]-f)<1e-6);if(!k){k=K.find(k=>n.f[k]==null);if(k)n.f[k]=f}for(const r of rs)if(Math.abs(r.f-f)<1e-6){if(k){r.nid=n.id;r.sn=k;linked++}else left++}}}
return `Made ${made} net${made===1?'':'s'} and linked ${linked} radio${linked===1?'':'s'}.${left?` ${left} radio${left===1?' is':'s are'} on more frequencies than the net has slots for (eight on VHF, two on HF) and kept ${left===1?'its':'their'} typed net.`:''}`}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='nets'){netMsg='';netDel=0;renderNets()}if(b&&b.dataset.t==='trunk'){trMsg='';renderNets()}});
// Trunk section: the frequency lists, Assign frequencies and the links table.
$('trunkbody').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.id==='trcheck'){trView='check';trShow();return}trClick(t)});
// Trunk has two views: Frequencies (the lists, Assign frequencies and the links table) and Link check (the trunk link analysis).
// Link check borrows the analysis controls and results (#ctl, #out) and hands them back when Analyse is opened.
let trView='freq';
function anHost(to){const h=to==='trunk'?$('trhost'):$('p-an');if($('ctl').parentNode===h)return false;h.appendChild($('ctl'));h.appendChild($('out'));return true}
function trShow(){$('trseg').innerHTML=[['freq','Frequencies'],['check','Link check']].map(([k,n])=>`<button class="mb" data-trv="${k}" aria-pressed="${trView===k}">${n}</button>`).join('');
const ck=trView==='check';$('trunkbody').hidden=ck;$('trhost').hidden=!ck;if(!ck)return;anHost('trunk');if(mode!=='tlink'){mode='tlink';save()}analyse()}
$('trseg').addEventListener('click',e=>{const b=e.target.closest('[data-trv]');if(!b||b.dataset.trv===trView)return;trView=b.dataset.trv;trShow()});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='trunk')trShow();
else if(b.dataset.t==='an'){const moved=anHost('an');if(mode==='tlink'){mode=MODES[anMode]&&anMode!=='tlink'?anMode:'cov';save();analyse()}else if(moved)analyse()}});
$('trunkbody').addEventListener('change',e=>trChange(e.target));

/* Trunk: the frequencies allocated for each trunk band, the separation rules, and Assign frequencies (rules in trunk.js). */
function renderTrunkF(box){const rows=trCheck(trFail),n=b=>rows.filter(r=>r.band===b).length,hz=v=>+(+v).toFixed(4);
box.innerHTML=netToggle()+`<p class="note">Enter the frequencies you've been allocated for each trunk band. <b>Assign frequencies</b> gives every trunk link (made with Links to in the Stations tab) a Tx and Rx from these lists that meets the separation rules. Locked links keep theirs.</p>
${TRB.map(b=>{const B=BANDS[b],R=trRule(b),L=trList(b);return `<fieldset class="netcard"><legend>${B.n} · ${B.lo}–${B.hi} MHz</legend>
<label>Frequencies (MHz)<textarea data-trf="${b}" rows="2" placeholder="Separate with commas or spaces">${L.join(', ')}</textarea></label>
<div class="grid2"><label>Tx/Rx separation (MHz)<input type="number" min="0" step="1" data-trr="${b}" data-k="rx" value="${R.rx}"></label><label>Co-site Tx/Tx separation (MHz)<input type="number" min="0" step="1" data-trr="${b}" data-k="tx" value="${R.tx}"></label></div>
<p class="note">${L.length} frequenc${L.length===1?'y':'ies'} · ${n(b)} link${n(b)===1?'':'s'} on this band${b==='tb1'?' · Band I keeps clear of HCDR frequencies in the plan':''}</p></fieldset>`}).join('')}
<div class="row"><button class="btn pri" id="trassign">Assign frequencies</button></div>
${trMsg?`<p class="note" aria-live="polite">${esc(trMsg)}</p>`:''}
${rows.length?`<div class="scroll"><table class="trt"><thead><tr><th>Link ID</th><th>Band</th><th>A Tx</th><th>B Tx</th><th>Lock</th><th>Check</th></tr></thead><tbody>${rows.map(r=>{const f=trFail.get(r.id),ok=!r.why&&!f;
return `<tr><td>${esc(r.id)}</td><td>${BANDS[r.band].n.replace('Trunk Band ','')}</td><td>${hz(r.fa)}</td><td>${hz(r.fb)}</td><td><input type="checkbox" data-trl="${r.l.A.id}"${r.lock?' checked':''} aria-label="Lock ${esc(r.id)}"></td><td class="${ok?'good':'bad'}">${f?'No pair: '+esc(f):r.why?esc(r.why):r.reuse.length?'OK · reused with '+r.reuse.map(m=>esc(tlId(m))).join(', '):'OK'}</td></tr>`}).join('')}</tbody></table></div>
<p class="note">A is the station where the link was made (the first name in the Link ID). Rows are checked against the current frequencies, so manual changes in the Stations tab are checked too.</p>`:'<p class="note">No trunk links yet. Link two trunk radios with <b>Links to</b> in the Stations tab.</p>'}`}
function trClick(t){if(t.id!=='trassign')return;trFail=new Map();const fail=trAssign(),L=trunkLinks();for(const[l,why]of fail)trFail.set(tlId(l),why);
const done=L.length-fail.size-L.filter(trLocked).length;trMsg=L.length?`Assigned ${done} link${done===1?'':'s'}${fail.size?`; ${fail.size} couldn't be assigned (see the table)`:''}.`:'No trunk links to assign.';aimAll();save();renderNets();renderList();analyse()}
function trChange(t){trMsg='';
if(t.dataset.trf){const b=t.dataset.trf,B=BANDS[b],v=t.value.split(/[\s,;]+/).filter(Boolean).map(Number),ok=v.filter(f=>isFinite(f)&&f>=B.lo&&f<=B.hi),bad=v.length-ok.length;set.trf={...(set.trf||{}),[b]:[...new Set(ok.map(f=>+f.toFixed(4)))].sort((x,y)=>x-y)};if(bad)trMsg=`${bad} value${bad===1?' was':'s were'} left out: ${B.n} frequencies must be numbers from ${B.lo} to ${B.hi} MHz.`}
else if(t.dataset.trr){const b=t.dataset.trr,v=+t.value;if(!isFinite(v)||v<0)return renderNets();set.trr={...(set.trr||{}),[b]:{...trRule(b),[t.dataset.k]:v}}}
else if(t.dataset.trl){const a=radioOf(+t.dataset.trl);if(!a)return;const p=a.r.lk&&radioOf(a.r.lk);if(t.checked){a.r.fl=1;if(p)p.r.fl=1}else{delete a.r.fl;if(p)delete p.r.fl}renderList()}
else return;trFail=new Map();save();renderNets()}
