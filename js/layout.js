/* RF coverage planner: The frame around the map on a laptop or tablet: header chips, colours, Help, and the station inspector on wide screens. */
// Colours: dark by default. The choice is kept on this device, not in the plan.
$('themesel').value=document.documentElement.dataset.theme||'dark';
$('themesel').addEventListener('change',e=>{const v=e.target.value;document.documentElement.dataset.theme=v;try{localStorage.setItem('rfplanner.theme',v)}catch(err){}});
// Header: the plan's name, whether this device is online, and when the plan was last saved here.
let savedAt=0;
function hdrRender(){$('planlbl').textContent=planName||'Untitled plan';const on=navigator.onLine!==false,n=$('netchip');n.textContent=MYDATA?'MY DATA ONLY':on?'ONLINE':'OFFLINE';n.className='chip '+(on&&!MYDATA?'ok':'off');
n.title=MYDATA?'Use only my data is on (Data section): nothing is requested from outside':on?'Connected: terrain, maps and place search can be downloaded':'No connection: the planner keeps working with what is already loaded';$('savechip').textContent=savedAt?'Saved '+new Date(savedAt).toTimeString().slice(0,5):''}
{const s0=save;save=function(...a){const r=s0.apply(this,a);savedAt=Date.now();hdrRender();return r}}
addEventListener('online',hdrRender);addEventListener('offline',hdrRender);
// Help: the ? button and F1 open the guide in the side panel, and close it again back to the section you were in.
let lastTab='an';
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t!=='help')lastTab=b.dataset.t});
function helpToggle(){if(!$('p-help').hidden)openTab(lastTab);else openTab('help')}
document.addEventListener('keydown',e=>{if(e.key==='F1'){e.preventDefault();if(typeof mob!=='undefined'&&mob.on)mobTab('help','full');else helpToggle()}});
// Inspector: on a wide screen an opened station shows in its own column on the right, so the list (or any other section) stays in view.
const INSP_Q=matchMedia('(min-width: 1360px)');
function inspWide(){return INSP_Q.matches&&!(typeof mob!=='undefined'&&mob.on)}
function inspSync(){const w=inspWide(),pg=$('stpage'),to=w?$('insp'):$('p-stn');if(!pg||!to)return;if(pg.parentNode!==to)to.appendChild(pg);
const open=stView==='bulk'||stView==='edit'&&!!byId(editId);$('insp').hidden=!(w&&open);if(w)$('stlist').hidden=false;const b=$('stback');if(b)b.textContent=w?'Close':'‹ All stations'}
{const r0=renderList;renderList=function(...a){const r=r0.apply(this,a);inspSync();return r}}
if(INSP_Q.addEventListener)INSP_Q.addEventListener('change',()=>{inspSync();requestAnimationFrame(()=>size())});
addEventListener('resize',()=>inspSync());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspWide()&&stView!=='list'&&$('p-stn').hidden&&!(typeof mv!=='undefined'&&mv)&&!['INPUT','SELECT','TEXTAREA'].includes((document.activeElement||{}).tagName))stBack()});
hdrRender();inspSync();
