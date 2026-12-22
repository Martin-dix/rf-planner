/* RF coverage planner: Area tab: place search, centring and loading the area. */
/* area: search, centre, load */
async function setArea(lat,lon,name){if(!(Math.abs(lat)<85&&Math.abs(lon)<=180)){$('areamsg').textContent='That position is out of range.';return}
const old={...AO},keep=$('keeplayout').checked;AO={lat,lon,name:name||''};reframe(old,keep);home();probe=null;
try{await loadAll();save();renderList();analyse();$('areamsg').textContent='Area loaded.';const out2=st.filter(s=>s.x<0||s.y<0||s.x>AREA||s.y>AREA).length;if(out2)$('areamsg').textContent=`Area loaded. ${out2} station${out2>1?'s are':' is'} outside it: tick "Bring the plan" to move the layout here.`}
catch(err){const nw={...AO};AO=old;reframe(nw,keep);$('areamsg').textContent='Could not load terrain: '+err.message;terrErr=err.message||String(err);renderList();draw();analyse()}}
$('areago').addEventListener('click',()=>{const v=$('areain').value.trim(),ll=parseAny(v);if(ll){setArea(ll[0],ll[1],v);return}if(!v)return;areaSearch(v)});
// Place names: your own imported ones first, then OpenStreetMap (unless "Use only my data" is on).
const areaPick=(L,more)=>{$('areamsg').textContent='Pick one:';$('arealist').innerHTML=L.map((p,i)=>`<li><button class="btn" data-ai="${i}">${esc(p.label)}</button></li>`).join('')+(more?`<li><button class="btn" data-am="1">Search OpenStreetMap instead</button></li>`:'');
$('arealist').onclick=e=>{if(e.target.closest('[data-am]')){$('arealist').innerHTML='';areaOnline(more);return}const b=e.target.closest('[data-ai]');if(!b)return;const p=L[+b.dataset.ai];$('arealist').innerHTML='';setArea(p.lat,p.lon,p.name)}};
async function areaSearch(v){$('arealist').innerHTML='';$('areamsg').textContent='Searching…';const own=await ftFind(v);if(own.length){areaPick(own.map(p=>({label:`${p.n}${p.t?` (${p.t})`:''} · ${mgrs(p.lat,p.lon)}`,lat:p.lat,lon:p.lon,name:p.n})),MYDATA?'':v);return}
if(MYDATA){$('areamsg').textContent=ftHasPlaces()?`No place called "${v}" in your place names. Try a grid reference or "lat, lon".`:'Place search is off while "Use only my data" is on and you have no place names imported. Enter a grid reference or "lat, lon".';return}areaOnline(v)}
function areaOnline(v){$('areamsg').textContent='Searching…';fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&q='+encodeURIComponent(v)).then(r=>r.json()).then(a=>{if(!a.length){$('areamsg').textContent='No place found. Try a grid reference or "lat, lon".';return}
areaPick(a.map(p=>({label:p.display_name,lat:+p.lat,lon:+p.lon,name:p.display_name.split(',')[0]})),'')}).catch(()=>{$('areamsg').textContent='Search failed. Enter a grid reference or "lat, lon" instead.'})}
$('areain').addEventListener('keydown',e=>{if(e.key==='Enter')$('areago').click()});
$('areahere').addEventListener('click',()=>{if(!probe){$('areamsg').textContent='Tap the map first to choose a point.';return}const[a,b]=xy2ll(...probe);setArea(a,b,'')});
$('areagps').addEventListener('click',()=>{if(MYDATA){$('areamsg').textContent='Device location is off while "Use only my data" is on, because browsers can look it up online.';return}if(!navigator.geolocation){$('areamsg').textContent='Location is not available in this browser.';return}$('areamsg').textContent='Finding your location…';navigator.geolocation.getCurrentPosition(p=>setArea(p.coords.latitude,p.coords.longitude,'My location'),()=>{$('areamsg').textContent='Location was refused or unavailable.'},{enableHighAccuracy:true,timeout:15000})});
$('reloadter').addEventListener('click',()=>setArea(AO.lat,AO.lon,AO.name));
$('areasize').addEventListener('change',e=>{$('areamsg').textContent='Loading the new area size…';setSize(+e.target.value).then(()=>{$('areamsg').textContent=`Area is now ${areaTxt()}.`})});

