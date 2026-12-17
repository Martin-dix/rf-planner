/* RF coverage planner: Offline use: saves the app on this device (sw.js), offers to install it, and shows what is stored here. */
const OFF={prompt:null,reg:null};
const offStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const offIOS=/iPhone|iPad|iPod/.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// The service worker needs https (or this computer, for testing).
if('serviceWorker' in navigator&&(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname)))
addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(r=>{OFF.reg=r;offRender()}).catch(()=>{OFF.reg=false;offRender()})});
navigator.serviceWorker&&navigator.serviceWorker.addEventListener&&navigator.serviceWorker.addEventListener('controllerchange',()=>offRender());
// Chrome and Edge offer installing through this event; we show our own button instead of the browser's banner.
addEventListener('beforeinstallprompt',e=>{e.preventDefault();OFF.prompt=e;offRender()});
addEventListener('appinstalled',()=>{OFF.prompt=null;offKeep().then(offRender);showStatus('Installed. Open RF Planner from its icon, with or without a connection.')});
async function offKeep(){try{if(navigator.storage&&navigator.storage.persist)return await navigator.storage.persist()}catch(e){}return false}
$('installbtn').addEventListener('click',async()=>{const p=OFF.prompt;if(!p)return;p.prompt();const c=await p.userChoice.catch(()=>({}));OFF.prompt=null;if(c&&c.outcome==='accepted')await offKeep();offRender()});
$('persistbtn').addEventListener('click',async()=>{const ok=await offKeep();showStatus(ok?'This browser will keep the offline data until you clear it.':'The browser did not agree to keep the data permanently. Installing the app usually allows it.');offRender()});
$('clearstore').addEventListener('click',async e=>{const b=e.target;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to clear';setTimeout(()=>{delete b.dataset.sure;b.textContent='Clear saved maps and terrain'},4000);return}
delete b.dataset.sure;b.textContent='Clear saved maps and terrain';await swAsk({t:'clear'});offRender();showStatus('Saved maps and terrain cleared. The current area stays loaded until you reload.')});
// Ask the service worker something and wait for its answer (null if there is none).
function swAsk(m){return new Promise(res=>{const c=navigator.serviceWorker&&navigator.serviceWorker.controller;if(!c)return res(null);const ch=new MessageChannel();ch.port1.onmessage=e=>res(e.data);c.postMessage(m,[ch.port2]);setTimeout(()=>res(null),3000)})}
const offMB=b=>b>=1e9?(b/1e9).toFixed(1)+' GB':Math.max(1,Math.round(b/1e6))+' MB';
// Settings › Offline use: is the app saved here, can it be installed, and how much is stored.
async function offRender(){const st=$('appstate');if(!st)return;const sw='serviceWorker' in navigator&&OFF.reg!==false,ctl=sw&&navigator.serviceWorker.controller,inst=offStandalone();
st.textContent=inst?'Running as an installed app: it opens from its icon with or without a connection.':!sw?'Offline use is not available here. It needs Chrome, Edge or Safari, with the site opened over https.':ctl?'The app is saved on this device, so this page opens even with no connection.':'Saving the app on this device…';
$('installbtn').hidden=!OFF.prompt||inst;
$('installhow').textContent=inst?'':OFF.prompt?'Installing adds RF Planner to your desktop or home screen, in its own window.':offIOS?'To install on iPhone or iPad: tap Share, then Add to Home Screen.':'To install: choose Install in the browser’s address bar or menu (Chrome and Edge).';
let pers=null;try{if(navigator.storage&&navigator.storage.persisted)pers=await navigator.storage.persisted()}catch(e){}
$('persistbtn').hidden=!(navigator.storage&&navigator.storage.persist)||pers===true;
let t='';try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();t=`Stored on this device: ${offMB(e.usage||0)}. The browser lets this site use up to about ${offMB(e.quota||0)} here (its own limit, worked out from the disk, not the disk's free space).`}}catch(e){}
const n=ctl?await swAsk({t:'count'}):null,saved=n?(n['rf-terrain']||0)+(n['rf-map']||0):0;
if(n)t+=` Saved: ${n['rf-terrain']||0} terrain and land-cover tiles and ${n['rf-map']||0} map tiles. Areas you have already viewed open again with no connection.`;
if(pers===true)t+=' The browser will keep this data until you clear it.';else if(pers===false&&ctl)t+=' The browser may clear it if the device runs short of space: Keep offline data asks it not to.';
$('storestate').textContent=t;$('clearstore').hidden=!saved}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b&&b.dataset.t==='data')offRender()});
addEventListener('online',offRender);addEventListener('offline',offRender);
