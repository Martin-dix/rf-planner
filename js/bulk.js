/* RF coverage planner: Bulk edit radios: change power, mast height, antenna gain and sensitivity for every friendly radio on one band at once.
   It opens in the station page (stView 'bulk'). Frequencies, nets and trunk link pairings are not touched here. */
const BK_F=[['p','Power','W',1],['h','Mast height','m',.5],['g','Antenna gain','dBi',.5],['s','Sensitivity','dBm',1]];
const BK_ROLES=['hq','unit','rebro','trunk'];
let bk={band:'',net:'',roles:new Set(BK_ROLES),on:{},v:{},open:false},bkUndo=null,bkMsg='';
// The friendly radios in the plan, grouped by band. Enemy DF and jammers are never included.
const bkAll=()=>st.filter(s=>!ROLES[s.role].e).flatMap(s=>s.radios.map(r=>({s,r})));
function bkBands(){const have=new Set(bkAll().map(x=>x.r.band));return Object.keys(BANDS).filter(b=>have.has(b))}
// The radios the current choices would change.
function bkPick(){return bkAll().filter(({s,r})=>r.band===bk.band&&bk.roles.has(s.role)&&(!bk.net||r.net===bk.net))}
// New value for one field, or null if that field isn't ticked or the box is empty.
function bkVal(k){if(!bk.on[k])return null;const v=parseFloat(bk.v[k]);if(!isFinite(v))return null;return k==='p'?Math.max(.001,v):k==='h'?Math.max(0,v):v}
function bkChanges(){const ks=BK_F.map(f=>f[0]).filter(k=>bkVal(k)!==null);return bkPick().map(x=>({...x,d:ks.filter(k=>+x.r[k]!==bkVal(k))})).filter(x=>x.d.length)}
function bkDefaults(){const B=BANDS[bk.band];if(!B)return;for(const[k]of BK_F){bk.v[k]=B[k];bk.on[k]=true}}
function bkOpen(){if(stView==='list')stY=stScrollers().map(e=>e?e.scrollTop:0);const b=bkBands();if(!b.includes(bk.band))bk.band=b[0]||'';bk.net='';bkUndo=null;bkMsg='';
if(bk.band&&!BK_F.some(f=>bk.on[f[0]]))for(const[k]of BK_F)bk.v[k]=BANDS[bk.band][k];stView='bulk';renderList();const[p]=stScrollers();if(p)p.scrollTop=0}
function renderBulk(){const bands=bkBands(),B=BANDS[bk.band];
if(!bands.length){$('edit').innerHTML='<h2>Bulk edit radios</h2><p class="note">There are no friendly radios in the plan yet.</p>';return}
const pk=bkPick(),ch=bkChanges(),nets=[...new Set(bkAll().filter(x=>x.r.band===bk.band).map(x=>x.r.net).filter(Boolean))].sort(),nSt=new Set(ch.map(x=>x.s.id)).size;
const fmt=(k,v)=>`${+(+v).toFixed(3)} ${BK_F.find(f=>f[0]===k)[2]}`;
$('edit').innerHTML=`<h2>Bulk edit radios</h2><p class="note">Changes power, mast height, antenna gain and sensitivity for every friendly radio on one band. Only the values you tick change. Frequencies, nets and trunk link pairings are left alone.</p>
<div class="grid2"><label>Band<select data-bk="band">${bands.map(b=>`<option value="${b}"${b===bk.band?' selected':''}>${BANDS[b].n}</option>`).join('')}</select></label>
<label>Net<select data-bk="net"><option value="">All nets on this band</option>${nets.map(n=>`<option${n===bk.net?' selected':''}>${esc(n)}</option>`).join('')}</select></label></div>
<fieldset class="netcard"><legend>Station types</legend><div class="row" style="margin:0">${BK_ROLES.map(k=>`<label class="chk"><input type="checkbox" data-bkr="${k}"${bk.roles.has(k)?' checked':''}> ${ROLES[k].n}</label>`).join('')}</div></fieldset>
<fieldset class="netcard"><legend>New values</legend><div class="grid2">${BK_F.map(([k,n,u,stp])=>`<label class="chk"><input type="checkbox" data-bko="${k}"${bk.on[k]?' checked':''}> ${n} (${u})</label><input type="number" step="${stp}" data-bkv="${k}" value="${bk.v[k]??''}" aria-label="${n} (${u})"${bk.on[k]?'':' disabled'}>`).join('')}</div>
${bkVal('h')>MAST_WARN?`<p class="note"><b class="warn">Over ${MAST_WARN} m: check this is right.</b> Masts this tall are rare and make links look much better than they will be.</p>`:''}${isTr(bk.band)&&bk.on.h?'<p class="note">Trunk masts: this sets every dish on the band to the same height. <b>Trunk › Link check</b> can instead set the lowest mast that works for each link.</p>':''}
<div class="row"><button class="btn" id="bkdef">Fill in ${esc(B.n)} defaults</button></div></fieldset>
<p class="lead">${pk.length} radio${pk.length===1?'':'s'} match. ${ch.length?`This changes <b>${ch.length} radio${ch.length===1?'':'s'}</b> on ${nSt} station${nSt===1?'':'s'}.`:BK_F.some(f=>bkVal(f[0])!==null)?'They already have these values.':'Tick at least one value to change.'}</p>
${ch.length?`<details class="paste"${bk.open?' open':''} id="bklist"><summary>Show each change</summary><ul class="res">${ch.map(({s,r,d})=>`<li><span><b>${esc(s.name)}</b> · ${esc(rk(r))} · ${d.map(k=>{const own=+r[k]!==+B[k];return `${BK_F.find(f=>f[0]===k)[1].toLowerCase()} ${fmt(k,r[k])} → ${fmt(k,bkVal(k))}${own?' <b class="warn">(set by hand)</b>':''}`}).join(', ')}</span></li>`).join('')}</ul></details>
${ch.some(({r,d})=>d.some(k=>+r[k]!==+B[k]))?'<p class="note"><b class="warn">Set by hand</b> means the radio has a value other than the band default, so someone may have chosen it on purpose.</p>':''}`:''}
<div class="row"><button class="btn pri" id="bkapply"${ch.length?'':' disabled'}>Apply to ${ch.length} radio${ch.length===1?'':'s'}</button>${bkUndo?'<button class="btn" id="bkundo">Undo</button>':''}</div>
${bkMsg?`<p class="note" aria-live="polite">${esc(bkMsg)}</p>`:''}`}
function bkApply(){const ch=bkChanges();if(!ch.length)return;bkUndo=ch.map(({s,r})=>({sid:s.id,rid:r.id,old:Object.fromEntries(BK_F.map(f=>[f[0],r[f[0]]]))}));
for(const{r,d}of ch)for(const k of d)r[k]=bkVal(k);bkMsg=`Changed ${ch.length} radio${ch.length===1?'':'s'}. Undo puts them back.`;save();renderList();analyse()}
function bkUndoIt(){if(!bkUndo)return;let n=0;for(const u of bkUndo){const r=byId(u.sid)?.radios.find(x=>x.id===u.rid);if(r){Object.assign(r,u.old);n++}}bkUndo=null;bkMsg=`Put back ${n} radio${n===1?'':'s'}.`;save();renderList();analyse()}
$('edit').addEventListener('change',e=>{if(stView!=='bulk')return;const t=e.target,d=t.dataset;
if(d.bk==='band'){bk.band=t.value;bk.net='';bkDefaultsIfEmpty()}else if(d.bk==='net')bk.net=t.value;else if(d.bkr){t.checked?bk.roles.add(d.bkr):bk.roles.delete(d.bkr)}else if(d.bko)bk.on[d.bko]=t.checked;else if(d.bkv)bk.v[d.bkv]=t.value;else return;
if(!d.bkv)bkUndo=null;bkMsg='';renderBulk()});
$('edit').addEventListener('input',e=>{if(stView!=='bulk'||!e.target.dataset.bkv)return;bk.v[e.target.dataset.bkv]=e.target.value;const f=document.activeElement===e.target;clearTimeout(bkT);bkT=setTimeout(()=>{if(stView!=='bulk')return;const k=e.target.dataset.bkv,pos=f&&e.target.selectionStart;renderBulk();if(f){const n=$('edit').querySelector(`[data-bkv="${k}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(err){}}}},350)});
let bkT=0;
// A new band starts from its own defaults, so values typed for VHF aren't carried onto trunk radios by accident.
function bkDefaultsIfEmpty(){const B=BANDS[bk.band];if(B)for(const[k]of BK_F)bk.v[k]=B[k]}
$('edit').addEventListener('click',e=>{if(stView!=='bulk')return;const b=e.target.closest('button,summary');if(!b)return;
if(b.id==='bkdef'){bkDefaults();bkMsg='';renderBulk()}else if(b.id==='bkapply')bkApply();else if(b.id==='bkundo')bkUndoIt();else if(b.tagName==='SUMMARY')setTimeout(()=>{bk.open=!!$('bklist')?.open})});
$('bulkbtn').addEventListener('click',bkOpen);
