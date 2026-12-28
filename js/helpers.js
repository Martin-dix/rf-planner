/* RF coverage planner: Status line, legend and small UI helpers shared by the tools. */
/* ---------- status / helpers ---------- */
function showStatus(msg){const el2=$('status');const n=queue.length+cbs.size;if(msg!==undefined)showStatus.m=msg;if(n){el2.textContent=`Computing… ${n} coverage map${n>1?'s':''} to go`;el2.className='busy'}else{el2.textContent=showStatus.m||'Ready';el2.className=''}}
const ci=(x,y)=>Math.min(R-1,Math.max(0,y/RCS|0))*R+Math.min(R-1,Math.max(0,x/RCS|0));
const ctr=i=>[(i%R+.5)*RCS,((i/R|0)+.5)*RCS];
function legend(kind){const L=$('legend');
if(kind==='m')L.innerHTML=`<i style="width:14px;height:14px;background:rgb(25,150,60)"></i><span>Good (≥${set.pGood}%)</span><i style="width:14px;height:14px;background:rgb(245,160,0)"></i><span>Possible (≥${set.pMin}%)</span>`;
else if(kind==='int')L.innerHTML='<i style="width:14px;height:14px;background:rgb(200,20,45)"></i><span>Enemy can hear</span>';
else if(kind==='site')L.innerHTML='<span>Poor</span><i style="background:linear-gradient(90deg,rgb(253,235,200),rgb(217,72,15))"></i><span>Best HQ site</span>';
else if(kind==='jam')L.innerHTML='<i style="width:14px;height:14px;background:rgb(60,165,75)"></i><span>Works</span><i style="width:14px;height:14px;background:rgb(200,20,45)"></i><span>Jammed</span>';
else if(kind==='netw')L.innerHTML='<i style="width:14px;height:4px;background:#1d8a43"></i><span>Good link</span><i style="width:14px;height:4px;background:#d98e04"></i><span>Possible</span><i style="width:12px;height:12px;border:3px solid #c8102e;border-radius:50%;background:none"></i><span>Single point of failure</span>';
else if(kind==='tlink')L.innerHTML='<i style="width:14px;height:4px;background:#1d8a43"></i><span>Good</span><i style="width:14px;height:4px;background:#d98e04"></i><span>Possible</span><i style="width:14px;height:4px;background:#c8102e"></i><span>Fails</span>';
else if(kind==='emc')L.innerHTML='<i style="width:14px;height:14px;background:rgb(200,20,45)"></i><span>Detectable at lower power</span><i style="width:14px;height:14px;background:rgb(255,170,180)"></i><span>No longer detectable</span>';
else if(kind==='route')L.innerHTML='<i style="width:14px;height:4px;background:#1d8a43"></i><span>Good</span><i style="width:14px;height:4px;background:#d98e04"></i><span>Marginal</span><i style="width:14px;height:4px;background:#c8102e"></i><span>No comms</span>';
else L.innerHTML=''}
const optS=(arr,v)=>arr.map(s=>`<option value="${s.id}"${s.id==v?' selected':''}>${esc(s.name)}</option>`).join('');
const optE=(arr,v)=>arr.map(e=>`<option value="${e.rid}"${e.rid==v?' selected':''}>${esc(e.name)} (${e.f} MHz)</option>`).join('');
const sSel=(key,label,arr)=>`<label>${label}<select data-pk="${key}">${optS(arr,pick[key])}</select></label>`;
const eSel=(key,label,arr)=>`<label>${label}<select data-pk="${key}">${optE(arr,pick[key])}</select></label>`;
const nIn=(key,label,step)=>`<label>${label}<input type="number" step="${step||1}" data-s="${key}" value="${set[key]}"></label>`;
function out(h){$('out').innerHTML=h}
function commit(v,col,unit){ovIdx=null;ovVal=v;ovUnit=unit;paint(i=>col(v[i],i))}
function ensureS(k,def,ok){const s=byId(pick[k]);if(!s||s.off||(ok&&!ok(s)))pick[k]=def?def.id:null}
function ensureE(k,def,ok){const e=byR(pick[k]);if(!e||e.site.off||(ok&&!ok(e)))pick[k]=def?def.rid:null}
const none=(m)=>{ovOn=false;ovVal=null;legend();out(`<p class="lead">${m}</p>`)};
