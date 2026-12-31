/* RF coverage planner: training results. A trainee saves their answer to a scenario as a result file and sends it in; whoever is
   running the training opens the files, compares scores and looks at each answer on the map. The answer is marked again on the
   reviewer's device, so a score edited in the file shows up. A file is rebuilt field by field when it is read (rsClean). */
const RS_LIB='rfplanner.results',RS_WHO='rfplanner.trainee',RS_MAX=100;
let rsMsg='';
const rsAll=()=>mkArr(mkRead(RS_LIB),RS_MAX);
// A result rebuilt from what was read. Throws a sentence saying what is wrong.
function rsClean(q){const bad=t=>{throw new Error(t)};if(!q||q.rfResult!==1)bad('isn’t a result file from this planner');
const sc=q.scenario||{},id=mkText(sc.id,20).replace(/\W/g,'');if(!id)bad('doesn’t say which scenario it is for');
if(!q.plan||q.plan.v!==4||!Array.isArray(q.plan.st)||q.plan.st.length>120)bad('has no answer in it');
const plan=JSON.parse(JSON.stringify(q.plan),(k,v)=>typeof v==='string'?mkText(v,200):v);
const parts=mkArr(q.parts,14).map(p=>[mkText(p&&p[0],80),Math.round(mkNum(p&&p[1],0,0,100)),Math.round(mkNum(p&&p[2],0,0,100))]);
return{rfResult:1,scenario:{id,name:mkText(sc.name,60)||'Scenario',version:Math.round(mkNum(sc.version,0,0,999))},who:mkText(q.who,60)||'No name',saved:mkText(q.saved,20),minutes:Math.round(mkNum(q.minutes,0,0,100000)),
hint:!!q.hint,score:Math.round(mkNum(q.score,0,0,100)),pass:!!q.pass,parts,plan}}
// the same answer opened twice is kept once
const rsKey=r=>JSON.stringify([r.scenario.id,r.who,r.saved,r.score,r.plan.st]);
function rsAdd(list){const L=rsAll(),have=new Set(L.map(rsKey));let n=0;for(const r of list){if(have.has(rsKey(r))||L.length>=RS_MAX)continue;have.add(rsKey(r));L.push({...r,key:Date.now().toString(36)+'-'+L.length});n++}
return mkWrite(RS_LIB,L)?n:-1}
function rsRemove(key){mkWrite(RS_LIB,key?rsAll().filter(r=>r.key!==key):[])}
async function rsOpenFiles(files){const good=[],bad=[];for(const f of [...files].slice(0,RS_MAX)){try{if(f.size>2e6)throw new Error('is too big to be a result file');let q;try{q=JSON.parse(await f.text())}catch(e){throw new Error('isn’t a result file from this planner')}good.push(rsClean(q))}catch(e){bad.push(`${f.name} ${e.message}.`)}}
const n=good.length?rsAdd(good):0;rsMsg=[n<0?'This browser has no room to keep them.':`Added ${n} result${n===1?'':'s'}.${good.length>n?' The rest were already here, or the list is full.':''}`,...bad].join(' ');trRender()}

// the file a trainee sends in, from the marked exercise that is open
function rsFile(who){const m=TRS.result,S=TR_S;return{rfResult:1,scenario:{id:S.id,name:S.name,version:S.version||0},who,saved:new Date().toISOString().slice(0,19),minutes:Math.round((TRS.spent||0)/60e3),hint:!!m.hinted,score:m.score,pass:m.pass,parts:m.parts,plan:trMineOr()}}
function rsSave(){const i=$('trbody').querySelector('#rswho'),who=mkText(i&&i.value,60);if(!who){showStatus('Type your name first, so they know whose it is.');if(i)i.focus();return}
mkWrite(RS_WHO,who);const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(rsFile(who))],{type:'application/json'}));a.href=u;a.download=`${TR_S.name} - ${who}.rfresult.json`.replace(/[^\w .-]+/g,'');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}

// Look at one answer: your own plan is set aside and theirs is opened, read only, then marked here.
function rsView(key){const r=rsAll().find(r=>r.key===key);if(!r)return;const S=trBy(r.scenario.id);
if(!S){rsMsg=`Open the scenario file for “${r.scenario.name}” first.`;trRender();return}
save();const keep={layer:set.layer,grid:set.grid,syms:set.syms};
if(trWrite(TR_PLAN,{...r.plan,set:trSet(S,keep)})&&trWrite(TR_KEY,{on:true,id:S.id,review:r.who,rkey:r.key,spent:r.minutes*60e3,hint:r.hint,result:null}))trReload(true);else{rsMsg='This browser has no room to open it.';trRender()}}
// once marked, the list remembers what this device made of it
function rsChecked(key,score,parts){mkWrite(RS_LIB,rsAll().map(r=>r.key===key?{...r,checked:score,checkedParts:parts}:r))}

/* ---------- the list ---------- */
// one scenario's results: how the group did, and the mark they found hardest
function rsSummary(L){const n=L.length,score=r=>r.checked==null?r.score:r.checked,avg=Math.round(L.reduce((a,r)=>a+score(r),0)/n),S=trBy(L[0].scenario.id),passed=L.filter(r=>score(r)>=((S&&S.pass)||TR_PASS)).length,parts=new Map();
for(const r of L)for(const[name,got,max]of r.checkedParts||r.parts)if(max){const p=parts.get(name)||[0,0];p[0]+=got;p[1]+=max;parts.set(name,p)}
const worst=[...parts].map(([name,[g,m]])=>[name,g/m]).sort((a,b)=>a[1]-b[1])[0];
return `${n} answer${n===1?'':'s'} · average ${avg} · ${passed} passed${worst&&worst[1]<1?` · hardest: ${esc(worst[0])} (${Math.round(100*worst[1])}%)`:''}`}
function rsHtml(){const L=rsAll(),groups=new Map();for(const r of L){const k=r.scenario.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
const row=r=>{const S=trBy(r.scenario.id),old=S&&(S.version||0)!==r.scenario.version,diff=r.checked!=null&&r.checked!==r.score;
return `<li class="tritem"><span><b>${esc(r.who)}: ${r.checked==null?r.score:r.checked}</b><small class="note">${esc(r.saved.replace('T',' '))} · ${r.minutes} min${r.hint?' · used the hint':''}${diff?` · <span class="bad">the file says ${r.score}</span>`:''}${old?' · made with another version of the scenario':''}</small></span><span class="row"><button class="btn sm" data-trb="rsview" data-id="${esc(r.key)}">View</button><button class="btn sm" data-trb="rsdel" data-id="${esc(r.key)}">Remove</button></span></li>`};
return `<h3>Results from others</h3><p class="note">Running the training? Open the result files people send you to compare them and see each answer on the map.</p><div class="row"><button class="btn" data-trb="rsopen">Open result files</button></div><input type="file" id="rsfile" accept=".json,application/json" multiple hidden>${rsMsg?`<p class="trhint" role="status">${esc(rsMsg)}</p>`:''}
${[...groups.values()].map(g=>`<h4>${esc(g[0].scenario.name)}</h4><p class="note">${rsSummary(g)}</p><ul class="res">${g.slice().sort((a,b)=>(b.checked??b.score)-(a.checked??a.score)).map(row).join('')}</ul>`).join('')}`}
