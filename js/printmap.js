/* RF coverage planner: Print map: a frame on the map at a set paper size and scale, then a PDF made on this device
   (map page with grid figures, scale bar, north arrow and credits; optional key and station list pages). Nothing is uploaded. */
const PM_PAPER={A4:[297,210],A3:[420,297]},PM_SCALES=[25000,50000,100000];
let pm=null,pmOlOff=false; // open print frame: its centre in map metres
function pmOpts(){const d={paper:'A4',land:true,scale:50000,cov:true,links:true,rings:true,ipb:true,ol:true,lab:true,title:true,legend:true,list:true,mark:''};const o=set.pm&&typeof set.pm==='object'?set.pm:{};const r={...d,...o};if(!PM_PAPER[r.paper])r.paper='A4';if(!PM_SCALES.includes(+r.scale))r.scale=50000;r.scale=+r.scale;return r}
// Page layout in mm: the map frame leaves room for grid figures, the title and marking above, and the scale bar and credits below.
function pmLayout(o){const[a,b]=PM_PAPER[o.paper],pw=o.land?a:b,ph=o.land?b:a,mx=16,top=20,bot=24;return{pw,ph,mx,my:bot,mw:pw-2*mx,mh:ph-top-bot}}
function pmGround(o){const L=pmLayout(o);return[L.mw*o.scale/1000,L.mh*o.scale/1000]}
function pmSet(x,y){const[gw,gh]=pmGround(pmOpts()),c=(v,g)=>g>=AREA?AREA/2:Math.min(AREA-g/2,Math.max(g/2,v));pm={x:c(x,gw),y:c(y,gh)}}
function pmOpen(){const[gw,gh]=pmGround(pmOpts());pmSet(VX+W/VS/2,VY+H/VS/2);if(typeof mvClose==='function'&&mv)mvClose();
pmOptsOpen=!pmMob();if(pmMob()){mobSize('peek');if(typeof mobPeek==='function')mobPeek()}pmRender();pmFit();draw()}
const pmMob=()=>typeof mob!=='undefined'&&mob.on;let pmOptsOpen=true;
// Zooms so the whole frame shows, above the card on phones.
function pmFit(){const[gw,gh]=pmGround(pmOpts()),z=W/cv.clientWidth,c=$('pmcard'),top=pmMob()?(c?c.getBoundingClientRect().top-cv.getBoundingClientRect().top:cv.clientHeight*.6)*z:H,hv=Math.max(H*.3,top-(pmMob()?110*z:40*z));
const lx=!pmMob()&&c&&cv.clientWidth>700?(c.getBoundingClientRect().right-cv.getBoundingClientRect().left+10)*z:0,wv=W-lx;
const vs=Math.min(wv*.88/gw,hv*.86/gh);ZF=Math.max(zmin(),Math.min(40,vs/vb()));VS=vb()*ZF;VX=pm.x-(lx+wv/2)/VS;VY=pm.y-((pmMob()?100*z:0)+hv/2)/VS;clampView()}
function pmClose(){pm=null;const c=$('pmcard');if(c)c.hidden=true;draw()}
// The frame on screen: everything outside it dimmed.
function pmDraw(z){if(!pm)return;const o=pmOpts(),[gw,gh]=pmGround(o),x=mx(pm.x-gw/2),y=my(pm.y-gh/2),w=gw*VS,h=gh*VS;cx.save();cx.fillStyle='rgba(10,14,20,.35)';cx.beginPath();cx.rect(0,0,W,H);cx.rect(x,y,w,h);cx.fill('evenodd');
cx.lineWidth=4*z;cx.strokeStyle='#fff';cx.strokeRect(x,y,w,h);cx.lineWidth=2*z;cx.strokeStyle='#e8a317';cx.setLineDash([8*z,5*z]);cx.strokeRect(x,y,w,h);cx.setLineDash([]);
const t=`${o.paper} ${o.land?'landscape':'portrait'} · 1:${o.scale.toLocaleString('en-GB')} · drag to move`;cx.font=`700 ${11*z}px Barlow,sans-serif`;const tw=cx.measureText(t).width;cx.fillStyle='#e8a317';cx.fillRect(x,y-18*z,tw+12*z,18*z);cx.fillStyle='#111';cx.textBaseline='middle';cx.fillText(t,x+6*z,y-9*z);cx.restore()}
// Dragging inside the frame moves it; outside, the map pans and zooms as usual.
$('mapwrap').addEventListener('pointerdown',e=>{if(!pm||e.target!==cv||e.button>0||PRINTING)return;const[x,y]=evm(e),[gw,gh]=pmGround(pmOpts());if(Math.abs(x-pm.x)>gw/2||Math.abs(y-pm.y)>gh/2)return;
e.stopPropagation();e.preventDefault();const d={id:e.pointerId,dx:pm.x-x,dy:pm.y-y};
const move=ev=>{if(ev.pointerId!==d.id)return;ev.stopPropagation();const[a,b]=evm(ev);pmSet(a+d.dx,b+d.dy);draw()};
const up=ev=>{if(ev.pointerId!==d.id)return;ev.stopPropagation();for(const[k,f]of[['pointermove',move],['pointerup',up],['pointercancel',up]])window.removeEventListener(k,f,true)};
for(const[k,f]of[['pointermove',move],['pointerup',up],['pointercancel',up]])window.addEventListener(k,f,true)},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pm&&!e.target.closest?.('input,select,textarea'))pmClose()});
function pmRender(){let c=$('pmcard');if(!c){c=document.createElement('div');c.id='pmcard';c.setAttribute('role','dialog');c.setAttribute('aria-label','Print map');$('mapwrap').appendChild(c)}
if(!pm){c.hidden=true;return}c.hidden=false;const o=pmOpts(),ck=(k,lab,dis)=>`<label class="chk"><input type="checkbox" data-pm="${k}"${o[k]&&!dis?' checked':''}${dis?' disabled':''}> ${lab}</label>`,cov=ovOn&&ovVal!==undefined,ipbOn=typeof ipbLive==='function'&&!!ipbLive();
c.innerHTML=`<div class="mvh"><b>Print map</b><span>${pmOptsOpen?'Drag the frame to the area you want':`${o.paper} ${o.land?'landscape':'portrait'} · 1:${o.scale.toLocaleString('en-GB')}`}</span><button class="mvx" id="pm-x" aria-label="Close">×</button></div>
${pmMob()?`<div class="row"><button class="btn" id="pm-more" aria-expanded="${pmOptsOpen}">${pmOptsOpen?'Hide options':'Options'}</button>${pmOptsOpen?'':'<button class="btn pri" id="pm-go2">Make PDF</button>'}</div>`:''}<div id="pm-opts"${pmOptsOpen?'':' hidden'}><div class="grid2"><label>Paper<select id="pm-paper">${['A4','A3'].flatMap(p=>[[p,1],[p,0]]).map(([p,l])=>`<option value="${p}|${l}"${o.paper===p&&!!o.land===!!l?' selected':''}>${p} ${l?'landscape':'portrait'}</option>`).join('')}</select></label>
<label>Scale<select id="pm-scale">${PM_SCALES.map(s=>`<option value="${s}"${o.scale===s?' selected':''}>1:${s.toLocaleString('en-GB')}</option>`).join('')}</select></label></div>
<p class="pmh">Show</p><div class="pmchk">${ck('cov',cov?'Coverage':'Coverage (none on the map)',!cov)}${ck('links','Links')}${ck('rings','Range rings')}${ck('ipb',ipbOn?'EM IPB':'EM IPB (not run)',!ipbOn)}${typeof olList==='function'&&olList().some(olShown)?ck('ol','Overlays'):''}${ck('lab','Station names')}</div>
<p class="pmh">Add</p><div class="pmchk">${ck('title','Title, phase and date')}${ck('legend','Key (page 2)')}${ck('list','Station list (page 2)')}</div>
<label>Marking, printed top and bottom<input id="pm-mark" maxlength="80" value="${esc(o.mark)}" placeholder="e.g. a classification or handling caveat"></label>
<div class="row"><button class="btn pri" id="pm-go">Make PDF</button><button class="btn" id="pm-cancel">Cancel</button></div></div><p class="note" id="pm-msg" aria-live="polite"></p>`;
if($('pm-more'))$('pm-more').onclick=()=>{pmOptsOpen=!pmOptsOpen;pmRender();pmFit();draw()};
const put=k=>v=>{set.pm={...pmOpts(),[k]:v};save()};
$('pm-x').onclick=$('pm-cancel').onclick=pmClose;
$('pm-paper').onchange=e=>{const[p,l]=e.target.value.split('|');set.pm={...pmOpts(),paper:p,land:l==='1'};save();pmSet(pm.x,pm.y);pmFit();draw()};
$('pm-scale').onchange=e=>{put('scale')(+e.target.value);pmSet(pm.x,pm.y);pmFit();draw()};
for(const b of c.querySelectorAll('[data-pm]'))b.onchange=()=>put(b.dataset.pm)(b.checked);
$('pm-mark').oninput=e=>put('mark')(e.target.value.slice(0,80));
const goBtn=$('pm-go2')||$('pm-go');for(const g of[$('pm-go'),$('pm-go2')].filter(Boolean))g.onclick=async()=>{const b=g;b.disabled=true;$('pm-msg').textContent='Drawing the map…';try{$('pm-msg').textContent=await pmMake(pmOpts())}catch(err){$('pm-msg').textContent='Could not make the PDF: '+(err&&err.message||err)}b.disabled=false}}

/* ---------- making the PDF ---------- */
// Where the grid lines cross the frame's edges, in mm along each edge, with their two-figure labels.
function pmTicks(x0,y0,gw,gh,L,step){const{g,fwd}=gridFns(),N=400,out={top:[],bot:[],left:[],right:[]},lab=v=>g==='ll'?v.toFixed(2):String(Math.floor(Math.round(v)/1000)%100).padStart(2,'0');
const edge=(k,p0,p1,len,idx)=>{let prev=null;for(let i=0;i<=N;i++){const t=i/N,x=p0[0]+(p1[0]-p0[0])*t,y=p0[1]+(p1[1]-p0[1])*t,v=fwd(...xy2ll(x,y))[idx];if(prev){const lo=Math.min(prev.v,v),hi=Math.max(prev.v,v);for(let q=Math.ceil(lo/step)*step;q<=hi&&hi>lo;q+=step){const f=prev.t+(t-prev.t)*(q-prev.v)/(v-prev.v);if(!out[k].some(o=>Math.abs(o.at-f*len)<.5))out[k].push({at:f*len,t:lab(q)})}}prev={t,v}}};
edge('top',[x0,y0],[x0+gw,y0],L.mw,0);edge('bot',[x0,y0+gh],[x0+gw,y0+gh],L.mw,0);edge('left',[x0,y0+gh],[x0,y0],L.mh,1);edge('right',[x0+gw,y0+gh],[x0+gw,y0],L.mh,1);return out}
// Renders the framed ground at print resolution with the chosen layers, using the same drawing as the screen.
async function pmImage(o,x0,y0,gw,gh,L){const dpi=o.paper==='A3'?170:200,w=Math.round(L.mw/25.4*dpi),h=Math.round(L.mh/25.4*dpi),c=document.createElement('canvas');c.width=w;c.height=h;
const sv={cx,W,H,VX,VY,VS,ZO,probe,lines,rings,ovOn,show:ipb.show,sr:stationRings},ly=set.layer;let url,plain=false;
cx=c.getContext('2d');W=w;H=h;VX=x0;VY=y0;VS=w/gw;ZO=dpi/96*0.85;probe=null;PRINTING=true;pmNoLab=!o.lab;PM_STEP=o.scale<=50000?1000:2000;
if(!o.links)lines=[];if(!o.rings){rings=[];stationRings=()=>{}}if(!o.cov)ovOn=false;pmOlOff=!o.ol;if(!o.ipb&&ipb.show!=='plan')ipb.show='plan';
try{await preloadTiles();draw();try{url=c.toDataURL('image/jpeg',.9)}catch(err){set.layer='shade';draw();url=c.toDataURL('image/jpeg',.9);plain=true}}
finally{set.layer=ly;({cx,W,H,VX,VY,VS,ZO,probe,lines,rings,ovOn}=sv);ipb.show=sv.show;stationRings=sv.sr;PRINTING=false;pmNoLab=false;pmOlOff=false;PM_STEP=0;draw()}
const bin=atob(url.split(',')[1]),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return{w,h,bytes,plain}}
// Text for the PDF's built-in Helvetica (WinAnsi): a few typographic characters mapped, anything else outside Latin-1 shown as '?'.
const PM_SUB={'≥':'>=','≤':'<=','±':'+/-'},PM_WA={'–':150,'—':151,'‘':145,'’':146,'“':147,'”':148,'•':149,'…':133,'€':128,'›':155,'‹':139,'→':187,'×':215};
function pdfTxt(t){let s='';for(const ch of String(t).replace(/[≥≤]/g,m=>PM_SUB[m])){let c=PM_WA[ch]??ch.codePointAt(0);if(c>255)c=63;const b=String.fromCharCode(c);s+=b==='('||b===')'||b==='\\'?'\\'+b:b}return s}
const pmMeasure=(()=>{let g=null;return(t,pt,bold)=>{g=g||document.createElement('canvas').getContext('2d');g.font=`${bold?'bold ':''}${pt}px Helvetica, Arial, sans-serif`;return g.measureText(String(t)).width}})();
// A page's drawing operations, in mm from the bottom-left corner.
function pdfPage(pw,ph){const k=72/25.4,f=v=>(+v).toFixed(2),ops=[];return{pw,ph,ops,
 text(x,y,t,pt,{bold,align,rgb,max}={}){let s=String(t);if(max)while(s.length>1&&pmMeasure(s,pt,bold)/k>max)s=s.slice(0,-2)+'…';const w=pmMeasure(s,pt,bold)/k,dx=align==='c'?-w/2:align==='r'?-w:0;ops.push(`BT ${rgb?rgb.map(v=>f(v/255)).join(' ')+' rg ':'0 0 0 rg '}/${bold?'F2':'F1'} ${pt} Tf ${f((x+dx)*k)} ${f(y*k)} Td (${pdfTxt(s)}) Tj ET`)},
 line(x1,y1,x2,y2,w=.3){ops.push(`${f(w)} w 0 0 0 RG ${f(x1*k)} ${f(y1*k)} m ${f(x2*k)} ${f(y2*k)} l S`)},
 rect(x,y,w,h,{fill,stroke=true,lw=.3}={}){ops.push(`${f(lw)} w 0 0 0 RG ${fill?fill.map(v=>f(v/255)).join(' ')+' rg ':''}${f(x*k)} ${f(y*k)} ${f(w*k)} ${f(h*k)} re ${fill&&stroke?'B':fill?'f':'S'}`)},
 poly(P,fill){ops.push(`${fill.map(v=>f(v/255)).join(' ')} rg ${P.map((p,i)=>`${f(p[0]*k)} ${f(p[1]*k)} ${i?'l':'m'}`).join(' ')} h f`)},
 image(x,y,w,h){ops.push(`q ${f(w*k)} 0 0 ${f(h*k)} ${f(x*k)} ${f(y*k)} cm /Im1 Do Q`)}}}
// Writes the PDF: catalog, page tree, two standard fonts, at most one JPEG image, then each page and its content.
function pdfBytes(pages,img){const enc=s=>{const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;return b},parts=[],offs=[];let len=0;
const put=b=>{const u=typeof b==='string'?enc(b):b;parts.push(u);len+=u.length},obj=(n,body)=>{offs[n]=len;put(`${n} 0 obj\n`);for(const b of[].concat(body))put(b);put('\nendobj\n')};
put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');const imgN=5,first=img?6:5,kids=pages.map((_,i)=>`${first+2*i} 0 R`).join(' ');
obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');obj(4,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
if(img)obj(imgN,[`<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,img.bytes,'\nendstream']);
pages.forEach((p,i)=>{const n=first+2*i,k=72/25.4,c=p.ops.join('\n');obj(n,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${(p.pw*k).toFixed(2)} ${(p.ph*k).toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${img?` /XObject << /Im1 ${imgN} 0 R >>`:''} >> /Contents ${n+1} 0 R >>`);obj(n+1,[`<< /Length ${c.length} >>\nstream\n`,c,'\nendstream'])});
const n=first+2*pages.length,xref=len;put(`xref\n0 ${n}\n0000000000 65535 f \n`);for(let i=1;i<n;i++)put(String(offs[i]).padStart(10,'0')+' 00000 n \n');put(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
const out=new Uint8Array(len);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out}
const pmRGB=(()=>{let g=null;return c=>{g=g||document.createElement('canvas').getContext('2d');if(/gradient/.test(c)){const m=c.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}/gi);if(m)c=m[m.length-1]}g.fillStyle='#000';g.fillStyle=c;const v=g.fillStyle;if(v[0]==='#')return[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));const m=v.match(/[\d.]+/g)||[0,0,0];return m.slice(0,3).map(Number)}})();
const pmGridName=()=>{const g=gridSys();return g==='bng'&&inGB(AO.lat,AO.lon)?'British National Grid':g==='ll'?'Latitude and longitude':`UTM zone ${Math.floor((AO.lon+180)/6)+1}`};
async function pmMake(o){const L=pmLayout(o),[gw,gh]=pmGround(o),x0=pm.x-gw/2,y0=pm.y-gh/2,step=o.scale<=50000?1000:2000;
const img=await pmImage(o,x0,y0,gw,gh,L),pages=[],phName=phases.find(p=>p.id===ph)?.name||'',date=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),title=planName||AO.name||'RF plan';
const deco=(P,n,of)=>{if(o.mark){P.text(P.pw/2,P.ph-6,o.mark,9,{bold:true,align:'c',max:P.pw-30});P.text(P.pw/2,3.5,o.mark,9,{bold:true,align:'c',max:P.pw-30})}if(of>1)P.text(P.pw-L.mx,3.5,`Page ${n} of ${of}`,7,{align:'r'})};
// Page 1: the map.
const P=pdfPage(L.pw,L.ph);P.image(L.mx,L.my,L.mw,L.mh);P.rect(L.mx,L.my,L.mw,L.mh,{lw:.6});
const T=pmTicks(x0,y0,gw,gh,L,step),top=L.my+L.mh;
for(const t of T.top){P.line(L.mx+t.at,top,L.mx+t.at,top+1.5);P.text(L.mx+t.at,top+2.3,t.t,6.5,{align:'c'})}
for(const t of T.bot){P.line(L.mx+t.at,L.my,L.mx+t.at,L.my-1.5);P.text(L.mx+t.at,L.my-4.3,t.t,6.5,{align:'c'})}
for(const t of T.left){P.line(L.mx,L.my+t.at,L.mx-1.5,L.my+t.at);P.text(L.mx-2,L.my+t.at-1,t.t,6.5,{align:'r'})}
for(const t of T.right){P.line(L.mx+L.mw,L.my+t.at,L.mx+L.mw+1.5,L.my+t.at);P.text(L.mx+L.mw+2,L.my+t.at-1,t.t,6.5)}
if(o.title){P.text(L.mx,L.ph-14,title,11,{bold:true,max:L.mw*.6});P.text(L.mx+L.mw,L.ph-14,`${phName?'Phase: '+phName+' · ':''}${date}`,8,{align:'r'})}
// Scale bar: the longest of these lengths that fits in about 80 mm.
const kmPerMm=o.scale/1e6,bar=[.5,1,2,4,5,10].filter(v=>v/kmPerMm<=80).pop()||.5,segs=bar>=4?4:bar>=2?2:2,bl=bar/kmPerMm;
for(let i=0;i<segs;i++)P.rect(L.mx+bl*i/segs,13,bl/segs,2,{fill:i%2?[255,255,255]:[0,0,0],lw:.3});
for(let i=0;i<=segs;i++)P.text(L.mx+bl*i/segs,9.8,String(+(bar*i/segs).toFixed(2)),6.5,{align:'c'});P.text(L.mx+bl+3,13.3,`km   Scale 1:${o.scale.toLocaleString('en-GB')}`,7.5,{bold:true});
P.text(L.mx+L.mw/2+20,13.3,`Grid: ${pmGridName()}, ${step/1000} km squares`,7.5,{align:'c'});
const nx=L.pw-8;P.poly([[nx,17.5],[nx-2.2,11.5],[nx,13],[nx+2.2,11.5]],[0,0,0]);P.text(nx,18.3,'N',7,{bold:true,align:'c'});
P.text(L.mx,6.6,attText()+(img.plain?' · Base map left out: the map server does not allow it in files':''),5.5,{max:L.mw});
pages.push(P);
// Page 2 onwards: key and station list.
if(o.legend||o.list){let Q=pdfPage(L.pw,L.ph),y=L.ph-16;const top2=()=>{Q.text(L.mx,L.ph-14,(o.legend&&o.list?'Key and station list':o.legend?'Key':'Station list')+(o.title?' · '+title:''),11,{bold:true,max:L.mw})};top2();y=L.ph-22;
const newPage=()=>{pages.push(Q);Q=pdfPage(L.pw,L.ph);top2();y=L.ph-22};
if(o.legend){const items=(ovOn&&o.cov&&typeof legendItems==='function'?legendItems():[]);
if(ovOn&&o.cov&&typeof curDesc==='function'){Q.text(L.mx,y,curDesc(),9,{bold:true,max:L.mw});y-=6}
const fixed=[];if(o.links&&!items.some(([,t])=>/good/i.test(t)))fixed.push(['#1d8a43','Good link'],['#d98e04','Possible link'],['#c8102e','Fails, or single point of failure']);
if(o.ol&&typeof olList==='function')for(const m of olList().filter(olShown)){const D=olMem.get(m.id),s=D&&D.feats.find(f=>f.s&&(f.s.lc||f.s.pc))?.s||{},c=m.col||(s.lc?`rgb(${s.lc.r},${s.lc.g},${s.lc.b})`:s.pc?`rgb(${s.pc.r},${s.pc.g},${s.pc.b})`:'#1f4fd6');fixed.push([c,'Overlay: '+m.name])}
const all=[...items,...fixed],colW=L.mw/3;all.forEach(([c,t],i)=>{const cx0=L.mx+(i%3)*colW,cy=y-Math.floor(i/3)*6;Q.rect(cx0,cy-1,4,3.2,{fill:pmRGB(c),lw:.2});Q.text(cx0+6,cy-.2,t,8,{max:colW-8})});y-=Math.ceil(all.length/3)*6+2;
Q.text(L.mx,y,typeof milOn==='function'&&milOn()?'Station symbols: APP-6 D military symbols (drawn with milsymbol). Blue fans show directional antennas.':'Symbols: HQ = headquarters, U = sub-unit, RB = rebro, TN = trunk node (triangle); red diamonds are enemy DF and jammers. Blue fans show directional antennas.',7.5,{max:L.mw});y-=10}
if(o.list){const S=st.filter(s=>!s.off),cols=[['Station',.2],['Type',.1],['Grid ref',.15],['Reports to',.15],['Radios',.4]],head=()=>{let x=L.mx;for(const[c,w]of cols){Q.text(x,y,c,8,{bold:true});x+=w*L.mw}Q.line(L.mx,y-1.3,L.mx+L.mw,y-1.3,.4);y-=5.5};
Q.text(L.mx,y,`${S.length} station${S.length===1?'':'s'} in ${phName||'this phase'}`,9,{bold:true});y-=6;head();
for(const s of S){if(y<12){newPage();head()}const v=[s.name,ROLES[s.role].n,gr(s.x,s.y),byId(s.up)?.name||'',s.radios.map(r=>`${r.net||BANDS[r.band].n} ${+(+r.f).toFixed(3)} MHz`).join('; ')];let x=L.mx;cols.forEach(([,w],i)=>{Q.text(x,y,v[i],7.5,{max:w*L.mw-2});x+=w*L.mw});y-=4.6}}
pages.push(Q)}
pages.forEach((p,i)=>deco(p,i+1,pages.length));
const bytes=pdfBytes(pages,img),file=(planName||AO.name||'rf-plan').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').toLowerCase().slice(0,40)||'rf-plan',name=`${file}-map-1-${o.scale/1000}k.pdf`;
download(name,bytes,'application/pdf');return `Made ${name} (${pages.length} page${pages.length===1?'':'s'}, ${(bytes.length/1048576).toFixed(1)} MB).${img.plain?' The base map could not be included, so shaded relief is used.':''}`}
