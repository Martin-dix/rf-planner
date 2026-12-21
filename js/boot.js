/* RF coverage planner: Start-up. */
/* boot */
if(!restore())blank();
setConsts([50,100,200,300].includes(+set.areaKm)?+set.areaKm:50);startWorkers();renderPhases();renderList();fillSet();$('areasize').value=String(AREA/1000);$('modelsel').innerHTML=Object.entries(MODELS).map(([k,m])=>`<option value="${k}">${m.n}</option>`).join('');$('modelsel').value=MODELS[set.model]?set.model:'auto';$('modeldesc').innerHTML=modelDesc($('modelsel').value);$('layer').value=set.layer;$('gridsel').value=set.grid;$('symsel').value=set.syms==='app6'?'app6':'simple';if(set.syms==='app6')milLoad().then(()=>renderList());
if(typeof olBoot==='function')olBoot();const ro=new ResizeObserver(size);ro.observe(cv);size();home();draw();analyse();loadAll().then(()=>{renderList();analyse()}).catch(e=>{terrErr=e.message||String(e);analyse()});
