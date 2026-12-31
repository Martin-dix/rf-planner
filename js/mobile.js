/* RF coverage planner: Phone layout: on narrow screens the map fills the screen and everything else sits in a bottom sheet with a tab bar. */
/* ---------- phone layout ---------- */
// The desktop layout is the page as written. On a narrow screen, body gets class "mob": CSS turns #panel into a
// bottom sheet and a few controls are moved into it (and back again when the screen widens).
const mob={on:false,tab:'an',size:'peek',moved:[],drag:null};
const MOB_Q=window.matchMedia('(max-width: 700px)');
// The tab bar holds four sections chosen in Settings (kept on this device), then More, which lists the rest.
const MOB_TABS={tools:['Map','Measure, range rings, line of sight, go to, convert'],stn:['Stations','Add, edit and move stations'],nets:['Nets','Who can talk on each net, and the VHF and HF frequencies'],trunk:['Trunk','Trunk frequencies and links'],an:['Analyse','Coverage, network and the other analyses'],prob:['Problems','Where and when comms are weak or lost'],ipb:['EM IPB','Electromagnetic reading of the ground'],ter:['Area','Choose and load the area of operations'],data:['Data','Offline areas, your own map data, installing the app'],set:['Settings','Planning assumptions, grids, saving the plan'],train:['Training','Practise on ready-made scenarios'],help:['Help','The user guide']};
const MOB_DEF=['tools','stn','nets','an'];
const MOB_ICON={tools:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></svg>',more:($('mnav').querySelector('[data-mt2=more] svg')||{}).outerHTML||''};
function mobChosen(){try{const a=JSON.parse(localStorage.getItem('rfplanner.tabs'));if(Array.isArray(a)&&a.length===4&&a.every(k=>MOB_TABS[k])&&new Set(a).size===4)return a}catch(e){}return MOB_DEF.slice()}
function mobMore(){const c=mobChosen();return[...Object.keys(MOB_TABS).filter(k=>!c.includes(k)).map(k=>[k,...MOB_TABS[k]]),['sum','Plan summary','Print the whole plan'],['exp','Export','KMZ for Google Earth, ATAK and GIS']]}
function mobIcon(k){if(MOB_ICON[k])return MOB_ICON[k];const i=document.querySelector(`#tabs [data-t="${k}"] svg`);return i?i.outerHTML.replace(/width="22" height="22"/,'width="24" height="24"'):''}
function mobNav(){$('mnav').innerHTML=mobChosen().map(k=>`<button data-mt2="${k}">${mobIcon(k)}${MOB_TABS[k][0]}</button>`).join('')+`<button data-mt2="more">${MOB_ICON.more}More</button>`;if(mob.on)mobTab(mob.tab,mob.size)}
function mobMoreRender(){const l=$('mlist');if(l)l.innerHTML=mobMore().map(([k,n,d])=>`<li><button data-mm="${k}"><b>${n}</b><span>${d}</span></button></li>`).join('')}
// Settings: four pickers. Choosing a section that is already in another slot swaps the two.
function tabPick(){const c=mobChosen(),P=$('tabpick');if(!P)return;P.innerHTML=c.map((k,i)=>`<label>Tab ${i+1}<select data-tp="${i}">${Object.entries(MOB_TABS).map(([q,[n]])=>`<option value="${q}"${q===k?' selected':''}>${n}</option>`).join('')}</select></label>`).join('')+'<div class="row" style="grid-column:1/-1;margin-top:0"><button class="btn" id="tabreset">Reset to Map, Stations, Nets, Analyse</button></div>'}
function tabSet(c){try{localStorage.setItem('rfplanner.tabs',JSON.stringify(c))}catch(e){}tabPick();mobNav();mobMoreRender()}
$('tabpick').addEventListener('change',e=>{const i=+e.target.dataset.tp;if(isNaN(i))return;const c=mobChosen(),v=e.target.value,j=c.indexOf(v);if(j>=0)c[j]=c[i];c[i]=v;tabSet(c)});
$('tabpick').addEventListener('click',e=>{if(e.target.id==='tabreset')tabSet(MOB_DEF.slice())});
// Move an element into a new parent, remembering where it came from.
function mobMove(el,to){if(!el||!to)return;mob.moved.push([el,el.parentNode,el.nextSibling]);to.appendChild(el)}
function mobEnter(){if(mob.on)return;mob.on=true;document.body.classList.add('mob');
$('mmore').insertAdjacentHTML('beforeend','<ul class="mlist" id="mlist"></ul><h3 class="msub" id="mphh">Phases and map</h3>');mobMoreRender();
mobMove($('phsel'),$('mphase'));mobMove($('mtbar'),$('p-tools'));mobMove($('mtp'),$('p-tools'));mobMove($('phasebar'),$('mmore'));mobMove($('layerrow'),$('mmore'));mobMove($('terrnote'),$('mmore'));
mobTab(mob.tab,'peek');requestAnimationFrame(()=>{size()})}
function mobLeave(){if(!mob.on)return;mob.on=false;document.body.classList.remove('mob');for(const id of['mlist','mphh']){const l=$(id);if(l)l.remove()}
for(const[el,par,nx]of mob.moved.reverse())par.insertBefore(el,nx&&nx.parentNode===par?nx:null);mob.moved=[];
document.documentElement.style.removeProperty('--sh');delete document.body.dataset.sheet;openTab(mob.tab==='tools'||mob.tab==='more'?'an':mob.tab);requestAnimationFrame(()=>{size()})}
// Show a panel in the sheet. an, stn, set, ter, mod, help are the desktop tabs; tools and more are phone-only.
function mobTab(t,sz){mob.tab=t;const sub=t!=='more'&&!mobChosen().includes(t);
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
else if(mob.tab==='stn'){t='Stations';const s=byId(sel);h=addRole?'<b>Tap the map</b> to place the new station':s?`<b>${esc(s.name)}</b> selected · tap it on the map to move`:`${st.length} station${st.length===1?'':'s'}`}
else if(mob.tab==='tools'){t='Map tools';const b=$('mtp').querySelector('.big');h=mt.tool?`<b>${esc((MT_TOOLS.find(q=>q[0]===mt.tool)||[])[1]||'')}</b> ${b?esc(b.textContent):'· tap the map'}`:'Measure, range rings, line of sight, go to, convert'}
else{t=(MOB_TABS[mob.tab]||['More'])[0];h=mob.tab==='nets'&&typeof ngHead==='function'&&ngOpen()?esc(ngHead()):mob.tab==='prob'&&typeof prPeek==='function'?prPeek():''}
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
$('mloc').addEventListener('click',()=>{if(MYDATA){showStatus('Device location is off while "Use only my data" is on');return}if(!navigator.geolocation){showStatus('This device cannot share its location');return}showStatus('Finding your location…');navigator.geolocation.getCurrentPosition(p=>{const[x,y]=ll2xy(p.coords.latitude,p.coords.longitude);if(x<0||y<0||x>AREA||y>AREA){showStatus(`You are outside the area (${(gcDist(AREA/2,AREA/2,x,y)/1000).toFixed(0)} km from its centre)`);return}mt.goto={x,y,t:'My location'};zoomTo(x,y,3000);probe=[x,y];showProbe();showStatus('Ready');draw()},()=>showStatus('Location not available'),{enableHighAccuracy:true,timeout:15000})});
// Keep the headline current: after every analysis, list change, tool change and status message.
{const a0=analyse;analyse=async function(...a){const r=await a0.apply(this,a);mobPeek();return r};
const r0=renderList;renderList=function(...a){const r=r0.apply(this,a);if(mob.on&&mob.adding&&!addRole){mob.adding=false;mobTab('stn','half')}mobPeek();return r};
const m0=mtRender;mtRender=function(...a){const r=m0.apply(this,a);mobPeek();return r};
new MutationObserver(()=>mobPeek()).observe($('status'),{childList:true,characterData:true,subtree:true})}
// Tapping a tool chip on the phone drops the sheet so the map is free to tap.
$('mtbar').addEventListener('click',()=>{if(mob.on&&mt.tool&&mt.tool!=='goto'&&mt.tool!=='conv')mobSize('peek')});
window.addEventListener('resize',()=>{if(mob.on)mobSize(mob.size)});
mobNav();tabPick();
const mobCheck=()=>{if(MOB_Q.matches)mobEnter();else mobLeave()};
if(MOB_Q.addEventListener)MOB_Q.addEventListener('change',mobCheck);else MOB_Q.addListener(mobCheck);
mobCheck();
