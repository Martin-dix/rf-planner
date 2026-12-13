/* RF coverage planner: Phone layout: on narrow screens the map fills the screen and everything else sits in a bottom sheet with a tab bar. */
/* ---------- phone layout ---------- */
// The desktop layout is the page as written. On a narrow screen, body gets class "mob": CSS turns #panel into a
// bottom sheet and a few controls are moved into it (and back again when the screen widens).
const mob={on:false,tab:'an',size:'peek',moved:[],drag:null};
const MOB_Q=window.matchMedia('(max-width: 700px)');
const MOB_MORE=[['ter','Area','Choose and load the area of operations'],['set','Settings','Planning assumptions, grids, saving the plan'],['mod','Model','How predictions are made'],['sum','Plan summary','Print the whole plan'],['exp','Export','KMZ for Google Earth, ATAK and GIS'],['help','Help','The user guide']];
// Move an element into a new parent, remembering where it came from.
function mobMove(el,to){if(!el||!to)return;mob.moved.push([el,el.parentNode,el.nextSibling]);to.appendChild(el)}
function mobEnter(){if(mob.on)return;mob.on=true;document.body.classList.add('mob');
$('mmore').insertAdjacentHTML('beforeend',`<ul class="mlist" id="mlist">${MOB_MORE.map(([k,n,d])=>`<li><button data-mm="${k}"><b>${n}</b><span>${d}</span></button></li>`).join('')}</ul><h3 class="msub" id="mphh">Phases and map</h3>`);
mobMove($('phsel'),$('mphase'));mobMove($('mtbar'),$('p-tools'));mobMove($('mtp'),$('p-tools'));mobMove($('phasebar'),$('mmore'));mobMove($('layerrow'),$('mmore'));mobMove($('terrnote'),$('mmore'));
mobTab(mob.tab,'peek');requestAnimationFrame(()=>{size()})}
function mobLeave(){if(!mob.on)return;mob.on=false;document.body.classList.remove('mob');for(const id of['mlist','mphh']){const l=$(id);if(l)l.remove()}
for(const[el,par,nx]of mob.moved.reverse())par.insertBefore(el,nx&&nx.parentNode===par?nx:null);mob.moved=[];
document.documentElement.style.removeProperty('--sh');delete document.body.dataset.sheet;openTab(mob.tab==='tools'||mob.tab==='more'?'an':mob.tab);requestAnimationFrame(()=>{size()})}
// Show a panel in the sheet. an, stn, set, ter, mod, help are the desktop tabs; tools and more are phone-only.
function mobTab(t,sz){mob.tab=t;const sub=['set','ter','mod','help'].includes(t);
if(['tools','more'].includes(t)){for(const p of document.querySelectorAll('.pane'))p.hidden=p.id!=='p-'+t}else openTab(t);
for(const b of $('mnav').querySelectorAll('[data-mt2]')){const on=b.dataset.mt2===t||(sub&&b.dataset.mt2==='more');b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
$('mback').hidden=!sub;if(t!=='tools'&&mt.tool){mt.tool=null;mtRender();draw()}
mobSize(sz||(mob.size==='peek'?'half':mob.size));mobPeek()}
// Sheet heights: peek shows just the headline, half leaves the top of the map visible, full is nearly the whole screen.
function mobH(s){const vh=window.innerHeight,nav=$('mnav').offsetHeight||64;return s==='peek'?118:s==='half'?Math.round((vh-nav)*.52):vh-nav-64}
function mobSize(s){mob.size=s;document.documentElement.style.setProperty('--sh',mobH(s)+'px');$('panel').dataset.size=s;document.body.dataset.sheet=s;$('mpeek').setAttribute('aria-expanded',s!=='peek')}
// The headline in the sheet's top strip, so the answer shows even when the sheet is down.
function mobPeek(){if(!mob.on)return;let t='',h='';const st0=$('status').textContent;
if(mob.tab==='an'){t=(MODES[mode]&&MODES[mode].n)||'Analyse';const big=$('out').querySelector('.big'),p=big&&big.nextElementSibling;h=big?`<b>${esc(big.textContent)}</b> ${esc(p&&p.tagName==='P'?p.textContent.split(/(?<=\.)\s/)[0]:'')}`:esc(($('out').querySelector('.lead')||{}).textContent||st0)}
else if(mob.tab==='stn'){t='Stations';const s=byId(sel);h=addRole?'<b>Tap the map</b> to place the new station':s?`<b>${esc(s.name)}</b> selected · hold it on the map to move`:`${st.length} station${st.length===1?'':'s'}`}
else if(mob.tab==='tools'){t='Map tools';const b=$('mtp').querySelector('.big');h=mt.tool?`<b>${esc((MT_TOOLS.find(q=>q[0]===mt.tool)||[])[1]||'')}</b> ${b?esc(b.textContent):'· tap the map'}`:'Measure, range rings, line of sight, go to, convert'}
else{t=(MOB_MORE.find(q=>q[0]===mob.tab)||[0,'More'])[1];h=''}
if(!terrainReady)h=esc(terrErr?'The terrain could not be loaded':st0);
$('mpeek').innerHTML=`<span class="mpt">${esc(t)}</span><span class="mph">${h}</span>`}
// Dragging the top strip resizes the sheet; a tap toggles between peek and half.
{const head=$('mhead'),P=$('panel');
head.addEventListener('pointerdown',e=>{if(!mob.on||e.target.closest('#mback'))return;mob.drag={y:e.clientY,h:P.getBoundingClientRect().height,moved:false};try{head.setPointerCapture(e.pointerId)}catch(err){}P.classList.add('dragging')});
head.addEventListener('pointermove',e=>{const d=mob.drag;if(!d)return;const dy=d.y-e.clientY;if(Math.abs(dy)>6)d.moved=true;if(d.moved)document.documentElement.style.setProperty('--sh',Math.max(90,Math.min(mobH('full'),d.h+dy))+'px')});
const up=e=>{const d=mob.drag;if(!d)return;mob.drag=null;P.classList.remove('dragging');if(!d.moved){mobSize(mob.size==='peek'?'half':'peek');return}
const h=P.getBoundingClientRect().height,opts=['peek','half','full'].map(s=>[s,Math.abs(mobH(s)-h)]).sort((a,b)=>a[1]-b[1]);mobSize(opts[0][0])};
head.addEventListener('pointerup',up);head.addEventListener('pointercancel',up);
$('mpeek').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();mobSize(mob.size==='peek'?'half':'peek')}})}
$('mnav').addEventListener('click',e=>{const b=e.target.closest('[data-mt2]');if(!b)return;const t=b.dataset.mt2;mobTab(t,mob.tab===t&&mob.size!=='peek'?'peek':(t==='stn'||t==='more')?'full':'half')});
$('p-more').addEventListener('click',e=>{const b=e.target.closest('[data-mm]');if(!b)return;const k=b.dataset.mm;if(k==='sum')$('sumbtn').click();else if(k==='exp')$('expbtn').click();else mobTab(k,'full')});
$('mback').addEventListener('click',()=>mobTab('more','full'));
// Add a station: open Stations with the new-station controls; once "Add" is pressed, drop the sheet so the map can be tapped.
$('mfab').addEventListener('click',()=>{mobTab('stn','half');const r=$('newrole');if(r){r.scrollIntoView({block:'center'});r.focus()}});
$('addbtn').addEventListener('click',()=>{if(mob.on&&addRole){mob.adding=true;mobSize('peek');mobPeek()}});
$('mloc').addEventListener('click',()=>{if(!navigator.geolocation){showStatus('This device cannot share its location');return}showStatus('Finding your location…');navigator.geolocation.getCurrentPosition(p=>{const[x,y]=ll2xy(p.coords.latitude,p.coords.longitude);if(x<0||y<0||x>AREA||y>AREA){showStatus(`You are outside the area (${(gcDist(AREA/2,AREA/2,x,y)/1000).toFixed(0)} km from its centre)`);return}mt.goto={x,y,t:'My location'};zoomTo(x,y,3000);probe=[x,y];showProbe();showStatus('Ready');draw()},()=>showStatus('Location not available'),{enableHighAccuracy:true,timeout:15000})});
// Keep the headline current: after every analysis, list change, tool change and status message.
{const a0=analyse;analyse=async function(...a){const r=await a0.apply(this,a);mobPeek();return r};
const r0=renderList;renderList=function(...a){const r=r0.apply(this,a);if(mob.on&&mob.adding&&!addRole){mob.adding=false;mobTab('stn','half')}mobPeek();return r};
const m0=mtRender;mtRender=function(...a){const r=m0.apply(this,a);mobPeek();return r};
new MutationObserver(()=>mobPeek()).observe($('status'),{childList:true,characterData:true,subtree:true})}
// Tapping a tool chip on the phone drops the sheet so the map is free to tap.
$('mtbar').addEventListener('click',()=>{if(mob.on&&mt.tool&&mt.tool!=='goto'&&mt.tool!=='conv')mobSize('peek')});
window.addEventListener('resize',()=>{if(mob.on)mobSize(mob.size)});
const mobCheck=()=>{if(MOB_Q.matches)mobEnter();else mobLeave()};
if(MOB_Q.addEventListener)MOB_Q.addEventListener('change',mobCheck);else MOB_Q.addListener(mobCheck);
mobCheck();
