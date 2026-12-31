/* RF coverage planner: plan files and backups (Settings › Plan).
   Save to file downloads the whole plan as a .json file (or, where the browser offers it, asks where to save it).
   Open file (or dropping a file on the page) loads one. Backups are copies kept in this browser before anything
   replaces the plan, and every half hour while you work. */
const BK='rfplanner.backups',BKN=10,BKGAP=30*60e3;
let fileAt=0,fileSig='',fileName0='';
// A quick fingerprint of the plan, to tell whether it has changed since a save or backup.
function planSig(){const s=JSON.stringify(plan());let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h+':'+s.length}
function bkList(){try{const L=JSON.parse(localStorage.getItem(BK)||'[]');return Array.isArray(L)?L:[]}catch(e){return[]}}
// Store the list, dropping the oldest backups if the browser runs out of room.
function bkStore(L){while(L.length){try{localStorage.setItem(BK,JSON.stringify(L));return true}catch(e){L.pop()}}try{localStorage.removeItem(BK)}catch(e){}return false}
function backupNow(why){if(!st.length||PLAN_KEY!=='rfplanner.v5')return;const sig=planSig(),L=bkList();if(L[0]&&L[0].sig===sig)return;L.unshift({t:Date.now(),why,name:planName,n:st.length,sig,p:plan()});bkStore(L.slice(0,BKN));renderBackups()}
const z2=n=>String(n).padStart(2,'0');
function when(t){const d=new Date(t),now=new Date(),hm=`${z2(d.getHours())}:${z2(d.getMinutes())}`;if(d.toDateString()===now.toDateString())return'Today '+hm;const y=new Date(now);y.setDate(now.getDate()-1);if(d.toDateString()===y.toDateString())return'Yesterday '+hm;return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:d.getFullYear()===now.getFullYear()?undefined:'numeric'})+' '+hm}
// "Exercise Iron Hawk 2026-12-15 0814.json": letters, digits, spaces, dots, dashes and underscores only.
function planFileName(name=planName,t=Date.now(),extra=''){const d=new Date(t),base=(name||'RF plan').replace(/[^\p{L}\p{N} ._-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,60)||'RF plan';return `${base}${extra} ${d.getFullYear()}-${z2(d.getMonth()+1)}-${z2(d.getDate())} ${z2(d.getHours())}${z2(d.getMinutes())}.json`}
function planText(p){return JSON.stringify({...(p||plan()),app:'rfplanner.uk',saved:new Date().toISOString()})}
async function saveFile(p,name){const txt=planText(p),fn=name||planFileName();
if(window.showSaveFilePicker&&!document.body.classList.contains('mob')){try{const h=await window.showSaveFilePicker({suggestedName:fn,types:[{description:'RF plan',accept:{'application/json':['.json']}}]});const w=await h.createWritable();await w.write(txt);await w.close();return h.name}catch(e){if(e&&e.name==='AbortError')return null}}
const a=document.createElement('a'),u=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);return fn}
function renderFileState(){const e=$('filestate');if(!e)return;e.textContent=!fileAt?'Not saved to a file yet in this session.':planSig()===fileSig?`Saved to ${fileName0} at ${when(fileAt).replace('Today ','')}.`:`Changed since you saved ${fileName0} at ${when(fileAt).replace('Today ','')}.`}
function renderBackups(){const u=$('backups');if(!u)return;const L=bkList();
u.innerHTML=L.length?L.map((b,i)=>`<li><span><b>${esc(b.name||'Untitled plan')}</b> · ${b.n} station${b.n===1?'':'s'}<small>${esc(when(b.t))} · ${esc(b.why)}</small></span><span class="bkb"><button class="btn" data-bkr="${i}">Restore</button><button class="btn" data-bks="${i}">Save to file</button></span></li>`).join(''):'<li><span class="note">None yet. One is made before anything replaces your plan.</span></li>'}
async function openText(txt,label){if(PLAN_KEY!=='rfplanner.v5'&&PLAN_KEY!=='rfplanner.maker.plan'){$('planmsg').textContent='Exit the training scenario before opening a plan.';return false}const o=planFrom(txt);if(!o){$('planmsg').textContent=`${label} isn't a plan saved from this page.`;return false}
backupNow('Before opening '+label);const done=loadPlanObj(o);fileAt=Date.now();fileSig=planSig();fileName0=label;
$('planmsg').textContent=`Opened ${label}: ${o.name?o.name+', ':''}${st.length} station${st.length===1?'':'s'}${o.saved?`, saved ${when(Date.parse(o.saved))}`:''}. Loading terrain…`;renderFileState();renderBackups();await done;return true}
$('pname').addEventListener('change',e=>{planName=e.target.value.trim().slice(0,60);save();renderFileState()});
$('savefile').addEventListener('click',async()=>{planName=$('pname').value.trim().slice(0,60);save();const n=await saveFile();if(!n)return;fileAt=Date.now();fileSig=planSig();fileName0=n;$('planmsg').textContent=`Saved ${n}. Check your downloads folder if you weren't asked where to save it.`;renderFileState()});
$('openfile').addEventListener('click',()=>$('planfile').click());
$('planfile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{await openText(await f.text(),f.name)}catch(err){$('planmsg').textContent='Could not read that file.'}});
$('backups').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const L=bkList(),k=+(b.dataset.bkr??b.dataset.bks),x=L[k];if(!x)return;
if(b.dataset.bks!==undefined){const n=await saveFile(x.p,planFileName(x.name,x.t,' backup'));if(n)$('planmsg').textContent=`Saved ${n}.`;return}
if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to restore';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Restore'}},4000);return}
backupNow('Before restoring a backup');loadPlanObj(x.p);$('planmsg').textContent=`Restored the backup from ${when(x.t)}. Loading terrain…`;renderBackups();renderFileState()});
// Drop a plan file anywhere on the page to open it.
addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});
addEventListener('drop',async e=>{const f=e.dataTransfer&&e.dataTransfer.files[0];if(!f)return;e.preventDefault();const F=[...e.dataTransfer.files],E=[...(e.dataTransfer.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
if(E.some(q=>q.isDirectory)){openTab('data');$('impmsg').textContent='Looking through the folder…';ftFolder(await ftEntries(E),E.length===1?E[0].name:'Dropped files');return}
if(F.some(q=>/\.(gpkg|geojsonl?|shp|zip)$/i.test(q.name))||/\.json$/i.test(f.name)&&/"FeatureCollection"/.test(await f.slice(0,4000).text())){ftFiles(F);return}if(/\.rfarea$/i.test(f.name)&&typeof areaImport==='function'){openTab('data');areaImport(f);return}if(/\.km[lz]$/i.test(f.name)&&typeof olImport==='function'){olImport([...e.dataTransfer.files].filter(q=>/\.km[lz]$/i.test(q.name)));return}if(/\.tiff?$/i.test(f.name)&&typeof impImport==='function'){openTab('data');impImport([...e.dataTransfer.files].filter(q=>/\.tiff?$/i.test(q.name)));return}if(!/\.(json|txt)$/i.test(f.name)){showStatus('Drop a plan file (.json), an area pack (.rfarea), map data (GeoTIFF, GeoPackage, GeoJSON or Shapefile), a folder of map data, or a KML/KMZ overlay to open it.');return}
const ok=await openText(await f.text(),f.name);if(!ok){showStatus($('planmsg').textContent);return}setTimeout(()=>showStatus(`Opened ${f.name}. Your previous plan is in Settings › Plan › Backups.`),600)});
// Automatic backups: at the start of a session, then every half hour while the plan keeps changing.
setTimeout(()=>{const L=bkList();if(!L[0]||Date.now()-L[0].t>BKGAP)backupNow('Start of session');renderBackups();renderFileState()},3000);
setInterval(()=>{const L=bkList();if(st.length&&(!L[0]||Date.now()-L[0].t>BKGAP))backupNow('Automatic, every half hour');if(!$('p-set').hidden)renderFileState()},60e3);
