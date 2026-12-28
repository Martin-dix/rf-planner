/* RF coverage planner: the Settings screen. Five sections that open one at a time. Each shows a one-line summary when closed, and any
   setting that differs from its default is marked, with a Reset button. The controls themselves are handled in ui.js, playback.js,
   layout.js and mobile.js: Reset puts the default in the control and lets them act on it as if you had typed it. */
const SET_SECS=['plan','disp','link','enemy','adv'];
// Colours are kept on this device and symbols are only stored once chosen, so neither has a default in S0.
const setDef=k=>k==='theme'?'dark':k==='syms'?'simple':S0[k];
const setNow=k=>k==='theme'?document.documentElement.dataset.theme||'dark':k==='syms'?(set.syms==='app6'?'app6':'simple'):k==='model'?(MODELS[set.model]?set.model:'auto'):set[k];
// D-day's date is a fact about the plan, not a setting with a default.
function setChanged(k){if(k==='pbDday')return false;const a=setNow(k),d=setDef(k);return typeof d==='number'?+a!==d:a!==d}
const setMinus=v=>String(v).replace('-','−');
const setTheme=()=>({dark:'Dark',light:'Light',auto:'Colours match this device'})[setNow('theme')]||'Dark';
// The line under each section's name.
function setSummary(id){
if(id==='plan')return`${planName||'Untitled plan'}, ${!fileAt?'not saved to a file yet':planSig()===fileSig?'saved to a file':'changed since saved to a file'}`;
if(id==='disp')return`${setTheme()}, ${({auto:'automatic grid',bng:'OS grid',mgrs:'MGRS',ll:'latitude and longitude'})[set.grid]||'automatic grid'}, ${setNow('syms')==='app6'?'military symbols':'simple symbols'}`;
if(id==='link')return`Good ${set.pGood}%, possible ${set.pMin}%, ${set.sys} dB loss, ${['noise off','quiet rural noise','rural noise','residential noise','town noise'][set.noise|0]||'rural noise'}`;
if(id==='enemy')return`Hears down to ${setMinus(set.esens)} dBm, DF ±${set.dfSig}°, jams above ${setMinus(set.js)} dB`;
return`${setNow('model')==='auto'?'Automatic model':MODELS[setNow('model')].n.replace(/ \(.*/,'')+' model'}, HF skywave ${+set.hfSky===0?'off':'on'}, moves at ${set.pbSpd} ${+set.pbU?'km/h':'mph'}`}
const setCtl=f=>f.querySelector('label select,label input');
function setSync(){for(const[id,v]of[['modelsel',setNow('model')],['gridsel',set.grid],['symsel',setNow('syms')]])if($(id).options.length)$(id).value=v;
$('modeldesc').innerHTML=modelDesc(setNow('model'));itmShow();
for(const id of SET_SECS){let n=0;for(const f of $('set-'+id).querySelectorAll('.sf')){const k=f.dataset.k,on=setChanged(k),c=setCtl(f);let p=f.querySelector('.sfc');
if(on&&!f.closest('[hidden]:not(.pane)'))n++;f.classList.toggle('chg',on);
if(!on){if(p){if(p.contains(document.activeElement))c.focus();p.remove()}continue}
if(!p){p=document.createElement('p');p.className='sfc';f.appendChild(p)}
const d=String(setDef(k)),o=c.tagName==='SELECT'?[...c.options].find(q=>q.value===d):null,name=f.querySelector('label span').textContent;
p.innerHTML=`<span>Changed. Default: ${esc(o?o.textContent:setMinus(d))}</span><button class="btn" data-reset="${k}" aria-label="Reset ${esc(name)}">Reset</button>`}
$('ssd-'+id).textContent=setSummary(id);const b=$('ssc-'+id);b.hidden=!n;b.textContent=n+' changed'}}
$('p-set').addEventListener('click',e=>{const b=e.target.closest('[data-reset]');if(!b)return;const c=setCtl(b.closest('.sf'));c.value=String(setDef(b.dataset.reset));c.dispatchEvent(new Event('change',{bubbles:true}))});
// One section at a time. Newer browsers do this themselves from the shared name; this covers the rest, and keeps the opened one in view.
for(const id of SET_SECS)$('set-'+id).addEventListener('toggle',e=>{const d=e.target;if(d.id!=='set-'+id||!d.open)return;
for(const q of SET_SECS)if(q!==id&&$('set-'+q).open)$('set-'+q).open=false;
requestAnimationFrame(()=>{const p=$('panel').getBoundingClientRect(),r=d.getBoundingClientRect();if(r.top<Math.max(0,p.top)||r.bottom>Math.min(innerHeight,p.bottom))d.scrollIntoView({block:'start'})})});
document.addEventListener('change',()=>{if(!$('p-set').hidden)setSync()});
{const f0=fillSet;fillSet=function(...a){const r=f0.apply(this,a);setSync();return r}}
{const r0=renderFileState;renderFileState=function(...a){const r=r0.apply(this,a);$('ssd-plan').textContent=setSummary('plan');return r}}
