/* RF coverage planner: Map tools: measure distance and bearing, range rings, quick line of sight, go to a grid reference, and convert coordinates. */
/* ---------- map tools ---------- */
const mt={tool:null,pts:[],rings:[],los:[],goto:null,conv:null,msg:''};
const MT_TOOLS=[['measure','Measure'],['rings','Range rings'],['los','Line of sight'],['goto','Go to'],['conv','Convert']];
// Great-circle distance in metres between two area positions (more accurate than the flat grid across big areas).
function gcDist(ax,ay,bx,by){const r=Math.PI/180,[p1,l1]=xy2ll(ax,ay),[p2,l2]=xy2ll(bx,by),a=Math.sin((p2-p1)*r/2)**2+Math.cos(p1*r)*Math.cos(p2*r)*Math.sin((l2-l1)*r/2)**2;return 2*6371008.8*Math.asin(Math.min(1,Math.sqrt(a)))}
const kmTxt=m=>m<1000?`${m.toFixed(0)} m`:`${(m/1000).toFixed(m<10000?2:1)} km`;
const bdeg=v=>v.toFixed(1).padStart(5,'0')+'°';
function brgTxt(ax,ay,bx,by){const g=gridBrg(ax,ay,bx,by);return `${bdeg(trueBrg(ax,ay,bx,by))} true${g?` · ${bdeg(g.b)} ${g.n.replace(' grid','')}`:''}`}
// Parse a list of ring distances in km, e.g. "5, 10, 20".
const ringList=s=>[...new Set(String(s).split(/[\s,;]+/).map(Number).filter(v=>v>0&&v<=1000))].sort((a,b)=>a-b).slice(0,8);
// Snap a tap to a nearby station, so measuring from a station starts exactly on it.
function mtSnap(x,y){const rad=22*(W/cv.clientWidth)/VS;let hit=null,bd=rad;for(const s of st){if(s.off)continue;const d=Math.hypot(s.x-x,s.y-y);if(d<bd){bd=d;hit=s}}return hit?{x:hit.x,y:hit.y,s:hit}:{x,y,s:null}}
function dms(v,pos,neg){const t=Math.round(Math.abs(v)*36000),d=Math.floor(t/36000),m=Math.floor(t%36000/600),sc=(t%600)/10;return `${d}°${String(m).padStart(2,'0')}′${sc.toFixed(1).padStart(4,'0')}″${v>=0?pos:neg}`} // rounded to 0.1″ first, so 59.95″ becomes the next minute
function convRows(lat,lon){const r=[];if(inGB(lat,lon)){const[E,N]=wgs2bng(lat,lon);r.push(['OS grid',bngRef(E,N)],['OS easting, northing',`${Math.floor(E)} E, ${Math.floor(N)} N`])}
r.push(['MGRS',mgrs(lat,lon)],['Lat, long (decimal)',`${lat.toFixed(6)}, ${lon.toFixed(6)}`],['Lat, long (DMS)',`${dms(lat,'N','S')} ${dms(lon,'E','W')}`]);return r}

/* the panel under the map */
function mtRender(){const p=$('mtp');for(const b of $('mtbar').querySelectorAll('[data-mt]'))b.setAttribute('aria-pressed',b.dataset.mt===mt.tool);
if(!mt.tool){p.hidden=true;p.innerHTML='';return}p.hidden=false;let h='';
if(mt.tool==='measure'){const P=mt.pts;let tot=0;const legs=P.slice(1).map((q,i)=>{const a=P[i],d=gcDist(a.x,a.y,q.x,q.y);tot+=d;return `<tr><td>${i+1}</td><td>${a.s?esc(a.s.name):gr(a.x,a.y)}</td><td>${q.s?esc(q.s.name):gr(q.x,q.y)}</td><td>${kmTxt(d)}</td><td>${brgTxt(a.x,a.y,q.x,q.y)}</td></tr>`});
h=`<p class="note">Tap points on the map (tapping a station starts or ends exactly on it). Each leg shows its distance and bearing.</p>${P.length>1?`<div class="big">${kmTxt(tot)}</div><p>total over ${P.length-1} leg${P.length>2?'s':''}${P.length>2?`; straight line start to end ${kmTxt(gcDist(P[0].x,P[0].y,P.at(-1).x,P.at(-1).y))}, ${brgTxt(P[0].x,P[0].y,P.at(-1).x,P.at(-1).y)}`:''}</p><div class="scroll"><table><thead><tr><th>Leg</th><th>From</th><th>To</th><th>Distance</th><th>Bearing</th></tr></thead><tbody>${legs.join('')}</tbody></table></div>`:P.length?'<p>Tap the next point.</p>':'<p>Tap the first point.</p>'}<div class="row"><button class="btn" id="mt-undo"${P.length?'':' disabled'}>Undo last point</button><button class="btn" id="mt-clear"${P.length?'':' disabled'}>Clear</button></div>`}
if(mt.tool==='rings')h=`<p class="note">Tap the map or a station to put range rings round it. To keep rings on a station, use <b>Show range rings</b> in its editor in the Stations tab.</p><label>Ring distances (km)<input id="mt-rd" value="${esc(set.ringKm||'5, 10, 20')}" inputmode="decimal"></label>
${mt.rings.length?`<ul class="res">${mt.rings.map((r,i)=>`<li><span>${r.s?esc(r.s.name):gr(r.x,r.y)}: ${r.d.join(', ')} km</span><button class="btn" data-mtrd="${i}">Remove</button></li>`).join('')}</ul><div class="row"><button class="btn" id="mt-clear">Clear all</button></div>`:''}`;
if(mt.tool==='los'){const L=mt.los;h=`<p class="note">Tap two points (or stations) to see the ground between them and whether there is line of sight. Heights are above the ground; the frequency sets the Fresnel zone.</p><div class="grid2"><label>Height at A (m)<input id="mt-ha" type="number" step=".5" value="${set.losHa??2}"></label><label>Height at B (m)<input id="mt-hb" type="number" step=".5" value="${set.losHb??2}"></label><label>Frequency (MHz)<input id="mt-lf" type="number" value="${set.losF??300}"></label></div>`;
if(L.length<2)h+=`<p>Tap ${L.length?'point B':'point A'}.</p>`;else{const c=losCalc();h+=`<div class="pill" style="background:${c.col}">${c.stat}</div><p>${kmTxt(c.D)} · ${brgTxt(L[0].x,L[0].y,L[1].x,L[1].y)} from A</p><p>${c.txt}</p><div class="prof">${profLegend()}${profSvg(c.c,Math.min(760,Math.max(320,$('mtp').clientWidth-10)))}</div>`}
h+=`<div class="row"><button class="btn" id="mt-clear"${L.length?'':' disabled'}>Clear</button></div>`}
if(mt.tool==='goto')h=`<label>Grid reference or "lat, lon"<input id="mt-gi" placeholder="SU 100 400, 30U WB 61899 75596 or 51.2, -1.8" value="${esc(mt.gin||'')}"></label><div class="row"><button class="btn pri" id="mt-go">Go</button>${mt.goto?'<button class="btn" id="mt-clear">Clear marker</button>':''}</div><p class="note" id="mt-gm">${mt.msg||'Centres the map on the place and marks it. Accepts OS grid, MGRS and latitude/longitude.'}</p>`;
if(mt.tool==='conv'){const c=mt.conv;h=`<p class="note">Tap the map, or type a reference, to see it in every format.</p><label>Grid reference or "lat, lon"<input id="mt-ci" placeholder="SU 100 400, 30U WB 61899 75596 or 51.2, -1.8"></label><div class="row"><button class="btn" id="mt-cgo">Convert</button></div>
${c?`<div class="scroll"><table class="conv"><tbody>${convRows(c.lat,c.lon).map(([k,v])=>`<tr><th>${k}</th><td>${esc(v)}</td><td><button class="btn" data-copy="${esc(v)}">Copy</button></td></tr>`).join('')}${c.in?`<tr><th>Height</th><td>${el(c.x,c.y).toFixed(0)} m, ${CLN[ct(c.x,c.y)]}</td><td></td></tr>`:'<tr><th>Area</th><td colspan="2">Outside the current area</td></tr>'}</tbody></table></div>`:''}<p class="note" id="mt-cm">${mt.msg||''}</p>`}
p.innerHTML=h;mt.msg='';mtWire()}
function mtWire(){const on=(id,f,ev='click')=>{const e=$(id);if(e)e.addEventListener(ev,f)};
on('mt-undo',()=>{mt.pts.pop();mtRender();draw()});on('mt-clear',()=>{if(mt.tool==='measure')mt.pts=[];if(mt.tool==='rings')mt.rings=[];if(mt.tool==='los')mt.los=[];if(mt.tool==='goto')mt.goto=null;mtRender();draw()});
for(const b of $('mtp').querySelectorAll('[data-mtrd]'))b.onclick=()=>{mt.rings.splice(+b.dataset.mtrd,1);mtRender();draw()};
on('mt-rd',e=>{set.ringKm=e.target.value;save()},'change');
for(const[k,id]of[['losHa','mt-ha'],['losHb','mt-hb'],['losF','mt-lf']])on(id,e=>{const v=+e.target.value;if(isFinite(v)&&v>=0&&(k!=='losF'||v>=1)){set[k]=v;save();mtRender();draw()}},'change');
const go=()=>{const v=$('mt-gi').value.trim(),ll=parseAny(v);mt.gin=v;if(!ll){mt.msg='Not recognised. Try SU 100 400, 30U WB 61899 75596 or 51.2, -1.8.';mtRender();return}const[x,y]=ll2xy(ll[0],ll[1]);
if(x<0||y<0||x>AREA||y>AREA){mt.goto=null;mt.msg=`That is outside the current area (${(gcDist(AREA/2,AREA/2,x,y)/1000).toFixed(0)} km from its centre). To work there, move the area in the Area tab.`;mtRender();draw();return}
mt.goto={x,y,t:v};zoomTo(x,y,3000);probe=[x,y];showProbe();mt.msg=`Marked ${esc(gr(x,y))}, ground ${el(x,y).toFixed(0)} m.`;mtRender();draw()};
on('mt-go',go);on('mt-gi',e=>{if(e.key==='Enter')go()},'keydown');
const cgo=()=>{const v=$('mt-ci').value.trim(),ll=parseAny(v);if(!ll){mt.msg='Not recognised. Try SU 100 400, 30U WB 61899 75596 or 51.2, -1.8.';mtRender();return}const[x,y]=ll2xy(ll[0],ll[1]);mt.conv={lat:ll[0],lon:ll[1],x,y,in:x>=0&&y>=0&&x<=AREA&&y<=AREA};mtRender();draw()};
on('mt-cgo',cgo);on('mt-ci',e=>{if(e.key==='Enter')cgo()},'keydown');
for(const b of $('mtp').querySelectorAll('[data-copy]'))b.onclick=()=>{const t=b.dataset.copy;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{b.textContent='Copied'},()=>{b.textContent='Select and copy'});setTimeout(()=>{b.textContent='Copy'},1500)}}
// A tap on the map while a tool is open.
function mtTap(x,y){const p=mtSnap(x,y);if(mt.tool==='measure')mt.pts.push(p);
else if(mt.tool==='rings'){const d=ringList(set.ringKm||'5, 10, 20');if(d.length)mt.rings.push({x:p.x,y:p.y,s:p.s,d})}
else if(mt.tool==='los'){if(mt.los.length>=2)mt.los=[];mt.los.push(p)}
else if(mt.tool==='conv'){const[lat,lon]=xy2ll(p.x,p.y);mt.conv={lat,lon,x:p.x,y:p.y,in:true}}
else if(mt.tool==='goto')return false;mtRender();draw();return true}

/* quick line of sight between any two points */
function losCalc(){const[A,B]=mt.los,f=Math.max(1,+set.losF||300),band=f<88?'vhf':f<1000?'hcdr':f<3000?'tb3':'tb4',pt=(q,h,n)=>({x:q.x,y:q.y,h,f,band,p:1,g:0,s:-100,bw:360,az:0,fb:0,net:'',rid:0,name:n,site:{name:n,role:'unit',x:q.x,y:q.y,radios:[]}});
const a=pt(A,Math.max(0,+(set.losHa??2)),A.s?A.s.name:'A'),b=pt(B,Math.max(0,+(set.losHb??2)),B.s?B.s.name:'B'),c=pathCalc(a,b),blk=c.wd.gc-c.wd.los,clr=c.wf.c60>=0;
const stat=blk>0?'Blocked':clr?'Clear line of sight':'Line of sight, Fresnel zone obstructed',col=blk>0?'#c8102e':clr?'#1d8a43':'#d98e04';
const txt=blk>0?`The ground rises ${blk.toFixed(0)} m above the line of sight at ${gr(c.wd.x,c.wd.y)}, ${c.wd.d.toFixed(1)} km from A (earth curvature included).`:clr?`At least 60% of the first Fresnel zone at ${f} MHz is clear all the way; the closest point is ${f1(c.wf.c60)} m clear of the 60% line, ${c.wf.d.toFixed(1)} km from A.`:`The line of sight is clear, but the ground comes within 60% of the first Fresnel zone at ${f} MHz: ${f1(c.wf.c60)} m at ${gr(c.wf.x,c.wf.y)}, ${c.wf.d.toFixed(1)} km from A. Expect some extra loss.`;
return{c,stat,col,txt,D:gcDist(A.x,A.y,B.x,B.y)}}

/* drawing: station rings go under the symbols, tool marks on top */
function ringsAt(x,y,d,z,col,dash){cx.save();cx.strokeStyle=col;cx.lineWidth=1.8*z;if(dash)cx.setLineDash([8*z,5*z]);for(const km of d){const r=km*1000*VS;cx.beginPath();cx.arc(mx(x),my(y),r,0,7);cx.stroke()}cx.setLineDash([]);
cx.font=`700 ${11*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';for(const km of d){const yy=my(y)-km*1000*VS;const t=km+' km',w=cx.measureText(t).width+8*z;cx.fillStyle='rgba(255,255,255,.9)';cx.fillRect(mx(x)-w/2,yy-8*z,w,16*z);cx.fillStyle=col;cx.fillText(t,mx(x),yy)}cx.restore()}
function stationRings(z){for(const s of st)if(!s.off&&Array.isArray(s.rings)&&s.rings.length)ringsAt(s.x,s.y,s.rings,z,ROLES[s.role].e?'#a3122a':'#14406e',true)}
function mtDraw(z){const line=(P,col,w)=>{cx.save();cx.lineJoin='round';cx.beginPath();P.forEach((q,i)=>i?cx.lineTo(mx(q.x),my(q.y)):cx.moveTo(mx(q.x),my(q.y)));cx.strokeStyle='#fff';cx.lineWidth=(w+3)*z;cx.stroke();cx.strokeStyle=col;cx.lineWidth=w*z;cx.stroke();cx.restore()};
const dot=(q,t)=>{cx.save();cx.beginPath();cx.arc(mx(q.x),my(q.y),(t?9:4.5)*z,0,7);cx.fillStyle=t?'#16201b':'#fff';cx.fill();cx.lineWidth=2*z;cx.strokeStyle=t?'#fff':'#16201b';cx.stroke();if(t){cx.fillStyle='#fff';cx.font=`700 ${11*z}px Barlow,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.fillText(t,mx(q.x),my(q.y)+.5*z)}cx.restore()};
for(const r of mt.rings)ringsAt(r.x,r.y,r.d,z,'#5b2a86',false);
if(mt.tool==='measure'&&mt.pts.length){line(mt.pts,'#16201b',2.5);mt.pts.forEach(q=>dot(q));mt.pts.slice(1).forEach((q,i)=>{const a=mt.pts[i];tagBox({x:(a.x+q.x)/2,y:(a.y+q.y)/2,t:[kmTxt(gcDist(a.x,a.y,q.x,q.y)),bdeg(trueBrg(a.x,a.y,q.x,q.y))+' true'],c:'#16201b',mid:true},z)})}
if(mt.tool==='los'&&mt.los.length){if(mt.los.length===2){const c=losCalc();line(mt.los,c.col,3)}mt.los.forEach((q,i)=>dot(q,'AB'[i]))}
if(mt.goto){const x=mx(mt.goto.x),y=my(mt.goto.y);cx.save();cx.strokeStyle='#fff';cx.lineWidth=6*z;cx.beginPath();cx.arc(x,y,12*z,0,7);cx.stroke();cx.strokeStyle='#c8102e';cx.lineWidth=3*z;cx.stroke();cx.beginPath();cx.moveTo(x-18*z,y);cx.lineTo(x+18*z,y);cx.moveTo(x,y-18*z);cx.lineTo(x,y+18*z);cx.lineWidth=2*z;cx.stroke();cx.restore()}
if(mt.tool==='conv'&&mt.conv&&mt.conv.in)dot(mt.conv)}
$('mtbar').innerHTML=MT_TOOLS.map(([k,n])=>`<button class="mb" data-mt="${k}" aria-pressed="false">${n}</button>`).join('');
$('mtbar').addEventListener('click',e=>{const b=e.target.closest('[data-mt]');if(!b)return;mt.tool=mt.tool===b.dataset.mt?null:b.dataset.mt;addRole=null;mtRender();draw();if(mt.tool==='goto'||mt.tool==='conv')setTimeout(()=>{const i=$(mt.tool==='goto'?'mt-gi':'mt-ci');if(i)i.focus()},0)});
