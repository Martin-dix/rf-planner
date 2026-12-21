/* RF coverage planner: Military symbols (APP-6 D) for stations, drawn with milsymbol (MIT licence, © Måns Beckman, lib/milsymbol.js).
   Settings › Display › Station symbols chooses simple boxes or military symbols. Each station keeps its own symbol code (SIDC), designation
   and higher formation in s.sym; without one it uses the default for its type. The library loads only when it is needed. */
const MIL_AFF=[['3','Friend'],['2','Assumed friend'],['4','Neutral'],['1','Unknown'],['5','Suspect'],['6','Hostile']];
const MIL_ECH=[['00','None'],['11','Team or crew'],['12','Squad'],['13','Section'],['14','Platoon or troop'],['15','Company or squadron'],['16','Battalion'],['17','Regiment or group'],['18','Brigade'],['21','Division'],['22','Corps'],['23','Army']];
const MIL_ENT=[['110000','Command and control'],['111000','Signal'],['111001','Signal, radio'],['111002','Signal, radio relay'],['111004','Signal, satellite'],['110800','Radio relay'],['150500','Electronic warfare'],['151000','Military intelligence'],
['121100','Infantry'],['121102','Mechanised infantry'],['120500','Armour'],['121300','Reconnaissance'],['130300','Field artillery'],['130100','Air defence'],['140700','Engineer'],['140100','CBRN'],['141200','Military police'],['121700','Special forces'],['161300','Medical'],['163400','Supply'],['161100','Maintenance'],['163600','Transport']];
// Default symbol code for each station type: version 10, context 0, identity, land unit 10, status 0, HQ/task force/dummy, echelon, entity, modifiers.
const MIL_DEF={hq:'10031002161100000000',unit:'10031000151211000000',rebro:'10031000141110020000',trunk:'10031000141110040000',df:'10061000151505000000',jam:'10061000141505000000'};
const milLib=()=>globalThis.ms&&globalThis.ms.Symbol?globalThis.ms:null;let milLoading=null;
function milLoad(){if(milLib())return Promise.resolve(true);if(!milLoading)milLoading=new Promise(res=>{const sc=document.createElement('script');sc.src='lib/milsymbol.js';sc.onload=()=>{milImgs.clear();res(!!milLib());draw()};sc.onerror=()=>{milLoading=null;res(false)};document.head.appendChild(sc)});return milLoading}
const milOn=()=>set.syms==='app6';
const milSidc=s=>s.sym&&/^\d{20}$/.test(s.sym.c||'')?s.sym.c:MIL_DEF[s.role]||MIL_DEF.unit;
function milParse(c){return{aff:c[3],hq:+c[7]&2?1:0,tf:+c[7]&4?1:0,dm:+c[7]&1?1:0,ech:c.slice(8,10),ent:c.slice(10,16)}}
function milMake(c,p){const q={...milParse(c),...p},f=(q.dm?1:0)+(q.hq?2:0)+(q.tf?4:0);return c.slice(0,3)+q.aff+c.slice(4,7)+f+q.ech+q.ent+c.slice(16)}
// Symbols drawn at map scale, cached by code, text and size.
const milImgs=new Map();
function milImg(s,z){const M=milLib();if(!M){milLoad();return null}const c=milSidc(s),dz=s.sym&&s.sym.dz||'',hf=s.sym&&s.sym.hf||'',sz=Math.round(26*z),key=[c,dz,hf,sz].join('|');let m=milImgs.get(key);
if(!m){const S=new M.Symbol(c,{size:sz,uniqueDesignation:dz,higherFormation:hf,infoOutlineWidth:Math.max(2,sz/9),infoOutlineColor:'rgba(255,255,255,0.9)',fontfamily:'Barlow, Arial, sans-serif'}),cv=S.asCanvas(),a=S.getAnchor(),o=S.getOctagonAnchor();
m={cv,ax:a.x,ay:a.y,w:cv.width,h:cv.height,cx:o.x,cy:o.y,ok:S.isValid()};if(milImgs.size>500)milImgs.clear();milImgs.set(key,m)}return m}
// How far above its position the middle of a station's frame is, in screen pixels (an HQ's staff puts the frame above the point).
function milOff(s){if(!milOn()||!milLib())return 0;const z=W/cv.clientWidth,m=milImg(s,z);return m?(m.ay-m.cy)/z:0}
function milDraw(s,z,x,y){const m=milImg(s,z);if(!m)return false;cx.drawImage(m.cv,x-m.ax,y-m.ay);const fx=x-m.ax+m.cx,fy=y-m.ay+m.cy;
if(s.id===sel){cx.strokeStyle='#1f5fbf';cx.lineWidth=3*z;cx.beginPath();cx.arc(fx,fy,Math.max(m.w,m.h)*.42,0,7);cx.stroke()}
if(s.radios.length>1){cx.font=`700 ${9.5*z}px Barlow,sans-serif`;cx.textAlign='left';cx.textBaseline='middle';cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.9)';cx.fillStyle='#000';const t='×'+s.radios.length,tx=x-m.ax+m.w+2*z;cx.strokeText(t,tx,fy-8*z);cx.fillText(t,tx,fy-8*z)}
if(!pmNoLab){cx.font=`600 ${11.5*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='top';cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.9)';cx.fillStyle='#000';const ly=Math.max(y+4*z,y-m.ay+m.h+1*z);cx.strokeText(s.name,fx,ly);cx.fillText(s.name,fx,ly)}return true}
// Any symbol code (APP-6 D digits or 2525C letters) drawn at map scale, for overlay points.
function milCodeImg(code,z){const M=milLib();if(!M){milLoad();return null}const sz=Math.round(20*z),key='o|'+code+'|'+sz;let m=milImgs.get(key);
if(m===undefined){const S=new M.Symbol(code,{size:sz});if(!S.isValid()){milImgs.set(key,null);return null}const cv=S.asCanvas(),a=S.getAnchor();m={cv,ax:a.x,ay:a.y,w:cv.width,h:cv.height};milImgs.set(key,m)}return m}
// A symbol as an SVG string for the page (preview, station list).
function milSvg(c,o={}){const M=milLib();if(!M)return'';try{return new M.Symbol(c,{size:o.size||30,uniqueDesignation:o.dz||'',higherFormation:o.hf||''}).asSVG()}catch(e){return''}}
// The Map symbol card on a station's page.
function milCard(s){if(!milOn())return'';if(!milLib()){milLoad().then(()=>{if(stView==='edit'&&editId===s.id)renderEdit()});return'<div class="milcard"><p class="note">Loading military symbols…</p></div>'}
const c=milSidc(s),p=milParse(c),dz=s.sym&&s.sym.dz||'',hf=s.sym&&s.sym.hf||'',opt=(L,v)=>L.map(([k,n])=>`<option value="${k}"${k===v?' selected':''}>${n}</option>`).join(''),ent=MIL_ENT.some(e=>e[0]===p.ent)?MIL_ENT:[...MIL_ENT,[p.ent,`Other (${p.ent})`]];
return `<div class="milcard"><div class="milhead"><span class="cap">Map symbol · APP-6 D</span>${s.sym?`<button class="linkbtn" data-mil="reset">Reset to ${esc(ROLES[s.role].n)} default</button>`:''}</div>
<div class="milprev">${milSvg(c,{size:46,dz,hf})}</div>
<div class="grid2"><label>Affiliation<select data-mil="aff">${opt(MIL_AFF,p.aff)}</select></label><label>Echelon<select data-mil="ech">${opt(MIL_ECH,p.ech)}</select></label></div>
<label>Unit type<select data-mil="ent">${opt(ent,p.ent)}</select></label>
<div class="row milticks"><label class="chk"><input type="checkbox" data-mil="hq"${p.hq?' checked':''}> Headquarters</label><label class="chk"><input type="checkbox" data-mil="tf"${p.tf?' checked':''}> Task force</label><label class="chk"><input type="checkbox" data-mil="dm"${p.dm?' checked':''}> Dummy</label></div>
<div class="grid2"><label>Designation<input data-mil="dz" maxlength="21" value="${esc(dz)}" placeholder="e.g. 3 DIV"></label><label>Higher formation<input data-mil="hf" maxlength="21" value="${esc(hf)}" placeholder="e.g. MAIN"></label></div>
<label>Symbol code (SIDC), or paste one<input class="mono" data-mil="code" inputmode="numeric" maxlength="30" value="${c}"></label><p class="note" id="milmsg" aria-live="polite"></p></div>`}
function milSet(s,ch){const cur={c:milSidc(s),dz:s.sym&&s.sym.dz||'',hf:s.sym&&s.sym.hf||'',...ch};s.sym=cur.c===MIL_DEF[s.role]&&!cur.dz&&!cur.hf?undefined:cur;if(!s.sym)delete s.sym;save();renderEdit();renderList();draw()}
$('edit').addEventListener('change',e=>{const t=e.target,k=t.dataset.mil;if(!k||stView!=='edit')return;const s=byId(editId);if(!s)return;const c=milSidc(s);
if(k==='aff'||k==='ech'||k==='ent')milSet(s,{c:milMake(c,{[k]:t.value})});else if(k==='hq'||k==='tf'||k==='dm')milSet(s,{c:milMake(c,{[k]:t.checked?1:0})});
else if(k==='dz'||k==='hf')milSet(s,{[k]:t.value.trim().slice(0,21)});
else if(k==='code'){const v=t.value.replace(/\D/g,'');if(v.length<20||!/^1[0-9]/.test(v)){$('milmsg').textContent='An APP-6 D code is 20 digits starting 10 or 11.';return}const S=new(milLib().Symbol)(v.slice(0,20),{});if(!S.isValid()){$('milmsg').textContent='That code is not a symbol milsymbol recognises; check it.';return}milSet(s,{c:v.slice(0,20)})}});
$('edit').addEventListener('click',e=>{const b=e.target.closest('[data-mil="reset"]');if(!b)return;const s=byId(editId);if(!s)return;delete s.sym;save();renderEdit();renderList();draw()});
// KMZ export: one icon per distinct symbol, keyed by a short hash of its code and text.
const MIL_KML=new Map();
function milKey(s){const c=milSidc(s),dz=s.sym&&s.sym.dz||'',hf=s.sym&&s.sym.hf||'';let h=0;for(const ch of c+'|'+dz+'|'+hf)h=(h*31+ch.charCodeAt(0))|0;const k='mil'+(h>>>0).toString(36);MIL_KML.set(k,{c,dz,hf});return k}
function milIcon(k){const q=MIL_KML.get(k),S=new(milLib().Symbol)(q.c,{size:36,uniqueDesignation:q.dz,higherFormation:q.hf,infoOutlineWidth:4,infoOutlineColor:'rgba(255,255,255,0.9)'}),cv=S.asCanvas(),a=S.getAnchor();q.hx=a.x/cv.width;q.hy=1-a.y/cv.height;return cv}
// The small symbol beside a station in the list.
// The HQ staff is left off here: at list size it squashes the frame.
function milBadge(s){return milOn()&&milLib()?`<span class="milbadge" aria-hidden="true">${milSvg(milMake(milSidc(s),{hq:0}),{size:16})}</span>`:''}
