/* RF coverage planner: Plan state: stations, radios, phases, saving/loading, link maths, probability and DF fix ellipse. */
/* ---------- state ---------- */
let set={...S0},st=[],nid=1,rnid=1,sel=null,mode='cov',pick={},phases=[{id:1,name:'Phase 1'}],ph=1,pnid=2,routeEdit=false;
const RB=(band,o={})=>{const b=BANDS[band];return{id:rnid++,net:b.n,band,f:b.f,p:b.p,g:b.g,s:b.s,h:b.h,az:0,bw:360,fb:20,...o}};
function sample(){nid=1;rnid=1;pnid=3;phases=[{id:1,name:'Occupy'},{id:2,name:'Advance'}];ph=1;
const S=(name,role,x,y,radios)=>({id:nid++,name,role,x,y,up:0,pos:{1:[x,y],2:[x,y]},route:{},radios});
st=[S('Bde HQ','hq',25500,31000,[RB('vhf',{net:'Bde cmd',f:46.25,h:10}),RB('hcdr',{net:'Recce',f:310,h:8}),RB('tb4',{net:'Trunk',f:4500,h:15,az:235,bw:20})]),
S('Bn HQ','hq',21000,19500,[RB('vhf',{net:'Bde cmd',f:46.25,h:8}),RB('vhf',{net:'Bn cmd',f:52.5,h:8})]),
S('1 Coy','unit',13000,21500,[RB('vhf',{net:'Bn cmd',f:52.5,p:25})]),
S('2 Coy','unit',35000,19500,[RB('vhf',{net:'Bn cmd',f:52.5,p:25})]),
S('3 Coy','unit',23500,12000,[RB('vhf',{net:'Bn cmd',f:52.5,p:25})]),
S('Recce','unit',41000,9000,[RB('hcdr',{net:'Recce',f:310})]),
S('Trunk node','trunk',7000,44000,[RB('tb4',{net:'Trunk',f:4590,az:55,bw:20})]),
S('DF North','df',18000,1600,[RB('vhf',{net:'DF',h:10,g:3,s:-120})]),
S('DF East','df',48200,13000,[RB('vhf',{net:'DF',h:10,g:3,s:-120})]),
S('Jammer','jam',31000,2400,[RB('vhf',{net:'Jammer',f:52.5,p:200,g:6,h:8})])];
const N=n=>st.find(q=>q.name===n);
{const a=N('Bde HQ').radios[2],b=N('Trunk node').radios[0];a.lk=b.id;a.lo=1;b.lk=a.id}
N('Bn HQ').up=N('Bde HQ').id;for(const n of['1 Coy','2 Coy','3 Coy'])N(n).up=N('Bn HQ').id;for(const n of['Recce','Trunk node'])N(n).up=N('Bde HQ').id;
const mv={'Bn HQ':[22000,14500],'1 Coy':[14000,14500],'2 Coy':[33000,12500],'3 Coy':[24500,6500]};for(const n in mv)N(n).pos[2]=mv[n];
N('2 Coy').route[2]=[[38500,17000],[37500,14000]];
sel=1;pick={}}
function syncPos(){for(const s of st)s.pos[ph]=[s.x,s.y]}
function setPhase(id){syncPos();ph=id;for(const s of st){const p=s.pos[ph];if(p){s.x=p[0];s.y=p[1]}else s.pos[ph]=[s.x,s.y]}}
function save(){syncPos();try{localStorage.setItem('rfplanner.v5',JSON.stringify(plan()))}catch(e){}}
let planName='';
// EM IPB settings (Area tab). Results aren't saved: they are worked out again from the terrain when needed.
const IPB0=()=>({shape:null,thr:'none',fromMap:false,thrB:null,band:'vhf',mast:10,show:'plan',ran:false,ao:'',clut:true,osm:true});let ipb=IPB0();
function plan(){syncPos();return{v:4,name:planName,ipb,st,set,mode,pick,sel,phases,ph,pnid,AO,netPlan,nnid}}
/* VHF net plan (Nets tab): each net has up to eight sub-nets, each with its own frequency. A radio linked to a net (r.nid, r.sn)
   takes its net name, band and frequency from the plan, so every tool keeps working on r.net and r.f as before. */
const SNK=['main','alt','s1','s2','s3','s4','s5','s6'],SNL={main:'Main',alt:'Alt',s1:'SN 1',s2:'SN 2',s3:'SN 3',s4:'SN 4',s5:'SN 5',s6:'SN 6'};
let netPlan=[],nnid=1;
function syncNets(){for(const s of st)for(const r of s.radios){if(!r.nid)continue;const n=netPlan.find(q=>q.id===r.nid);if(!n){delete r.nid;delete r.sn;continue}
if(n.f[r.sn]==null)r.sn=SNK.find(k=>n.f[k]!=null)||r.sn||'main';r.net=n.name;r.band=n.band;if(n.f[r.sn]!=null)r.f=n.f[r.sn]}}
// A radio's net as shown in lists: "Div comd · Alt" for a linked radio, otherwise its typed net name.
const rk=r=>r.nid&&r.sn?`${r.net} · ${SNL[r.sn]}`:r.net;
function restore(){try{const o=JSON.parse(localStorage.getItem('rfplanner.v5')||'null');if(o&&o.v===4&&Array.isArray(o.st)){apply(o);return true}}catch(e){}return false}
function apply(o){const num=(v,d)=>isFinite(+v)?+v:d;
st=o.st.filter(s=>ROLES[s.role]&&Array.isArray(s.radios)).map(s=>({id:s.id|0,name:String(s.name||'Station'),role:s.role,x:num(s.x,AREA/2),y:num(s.y,AREA/2),up:s.up|0,pos:s.pos&&typeof s.pos==='object'?s.pos:{},route:s.route&&typeof s.route==='object'?s.route:{},...(s.off?{off:true}:{}),...(Array.isArray(s.rings)&&s.rings.length?{rings:ringList(s.rings.join(','))}:{}),...(s.sym&&/^\d{20}$/.test(s.sym.c)?{sym:{c:s.sym.c,dz:String(s.sym.dz||'').slice(0,21),hf:String(s.sym.hf||'').slice(0,21)}}:{}),
radios:s.radios.map(r=>r&&r.band==='trunk'?{...r,band:trBand(+r.f)}:r).filter(r=>r&&BANDS[r.band]).map(r=>({id:r.id|0,net:String(r.net||'Net'),...(isTr(r.band)&&r.lk?{lk:r.lk|0,...(r.lo?{lo:1}:{}),...(r.fl?{fl:1}:{})}:{}),...(r.nid?{nid:r.nid|0,sn:SNK.includes(r.sn)?r.sn:'main'}:{}),band:r.band,f:num(r.f,50),p:num(r.p,10),g:num(r.g,0),s:num(r.s,-110),h:num(r.h,4),az:num(r.az,0),aim:r.aim|0,bw:Math.min(360,Math.max(1,num(r.bw,360))),fb:num(r.fb,20)}))})).filter(s=>s.radios.length);
set={...S0,...(o.set||{})};if(!LAYERS[set.layer])set.layer='topo';AO=o.AO&&isFinite(o.AO.lat)&&isFinite(o.AO.lon)?{lat:+o.AO.lat,lon:+o.AO.lon,name:String(o.AO.name||'')}:{lat:51.22,lon:-1.85,name:'Salisbury Plain'};mode=MODES[o.mode]?o.mode:'cov';pick=o.pick||{};sel=o.sel||null;
phases=Array.isArray(o.phases)&&o.phases.length?o.phases.map(p=>({id:p.id|0,name:String(p.name||'Phase')})):[{id:1,name:'Phase 1'}];pnid=Math.max(o.pnid|0,...phases.map(p=>p.id+1));
ph=phases.some(p=>p.id===o.ph)?o.ph:phases[0].id;nid=Math.max(0,...st.map(s=>s.id))+1;rnid=Math.max(0,...st.flatMap(s=>s.radios.map(r=>r.id)))+1;
for(const s of st){const p=s.pos[ph];if(p){s.x=+p[0];s.y=+p[1]}}
netPlan=Array.isArray(o.netPlan)?o.netPlan.filter(n=>n&&BANDS[n.band]).map(n=>({id:n.id|0,name:String(n.name||'Net').slice(0,30),band:n.band,f:Object.fromEntries(SNK.filter(k=>n.f&&isFinite(n.f[k])&&n.f[k]!==null&&n.f[k]!=='').map(k=>[k,+n.f[k]]))})):[];
planName=String(o.name||'').slice(0,60);{const q=o.ipb&&typeof o.ipb==='object'?o.ipb:{},d=IPB0(),sh=q.shape&&Array.isArray(q.shape.pts)&&q.shape.pts.length>2?{t:String(q.shape.t||'free'),pts:q.shape.pts.filter(p=>Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1])).map(p=>[+p[0],+p[1]]),...(isFinite(q.shape.r)?{r:+q.shape.r}:{})}:null;ipb={...d,shape:sh,thr:['none','N','NE','E','SE','S','SW','W','NW'].includes(q.thr)?q.thr:'none',fromMap:!!q.fromMap,thrB:isFinite(q.thrB)&&q.thrB!==null?+q.thrB:null,band:BANDS[q.band]?q.band:'vhf',mast:Math.min(30,Math.max(1,+q.mast||10)),show:['plan','ipb','both'].includes(q.show)?q.show:'plan',ran:!!q.ran,ao:String(q.ao||''),clut:q.clut!==false,osm:q.osm!==false}}nnid=Math.max(o.nnid|0,1,...netPlan.map(n=>n.id+1));syncNets();pairOld();syncLinks()}
const byId=id=>st.find(s=>s.id==id);
// Hidden stations (unticked in the Stations list) are left off the map and out of every tool.
const fr=s=>!ROLES[s.role].e&&!(s.site||s).off;
const ent=(s,r)=>({...r,rid:r.id,x:s.x,y:s.y,site:s,role:s.role,name:s.radios.length>1?`${s.name} · ${r.net}`:s.name});
const ents=f=>st.filter(s=>!s.off).flatMap(s=>s.radios.map(r=>ent(s,r))).filter(e=>!f||f(e));
function byR(rid){for(const s of st)for(const r of s.radios)if(r.id==rid)return ent(s,r);return null}
const rxG=e=>BANDS[e.band].g;
/* auto-pointing: a directional radio with aim = a station id always points at that station */
function trueBrg(ax,ay,bx,by){const r=Math.PI/180,[p1,l1]=xy2ll(ax,ay),[p2,l2]=xy2ll(bx,by),dl=(l2-l1)*r;return(Math.atan2(Math.sin(dl)*Math.cos(p2*r),Math.cos(p1*r)*Math.sin(p2*r)-Math.sin(p1*r)*Math.cos(p2*r)*Math.cos(dl))/r+360)%360}
function gridBrg(ax,ay,bx,by){const a=xy2ll(ax,ay),b=xy2ll(bx,by),g=gridSys();let A,B,n;if(g==='bng'&&inGB(...a)&&inGB(...b)){A=wgs2bng(...a);B=wgs2bng(...b);n='OS grid'}else{const u=ll2utm(...a),v=ll2utm(...b);if(u.zone!==v.zone)return null;A=[u.E,u.N];B=[v.E,v.N];n='UTM grid'}return{b:(Math.atan2(B[0]-A[0],B[1]-A[1])*180/Math.PI+360)%360,n}}
/* Trunk pairs: a Band I, III or IV radio links to exactly one radio of the same band on another station (r.lk, both ways).
   The end where the link was made has r.lo, so its Link ID is "this station-far station". A pair always points at each other. */
function radioOf(rid){for(const s of st)for(const r of s.radios)if(r.id===rid)return{s,r};return null}
function syncLinks(){for(const s of st)for(const r of s.radios){if(!r.lk)continue;const p=radioOf(r.lk);if(!p||p.s===s||p.r.band!==r.band||!isTr(r.band)||(p.r.lk&&p.r.lk!==r.id)){delete r.lk;delete r.lo;continue}
p.r.lk=r.id;if(r.lo&&p.r.lo)delete p.r.lo;if(!r.lo&&!p.r.lo)r.lo=1;r.aim=p.s.id;p.r.aim=s.id}}
function unlinkR(r){if(!r.lk)return;const p=radioOf(r.lk);if(p&&p.r.lk===r.id){delete p.r.lk;delete p.r.lo;delete p.r.fl}delete r.lk;delete r.lo;delete r.fl}
function linkR(s,r,q){unlinkR(r);const p=radioOf(q);if(!p)return;unlinkR(p.r);r.lk=p.r.id;r.lo=1;p.r.lk=r.id;delete p.r.lo;r.aim=p.s.id;p.r.aim=s.id}
// "TRUNK1-TRUNK5": the station where the link was made, then the far one. Follows renames.
function linkId(s,r){if(!r.lk)return'';const p=radioOf(r.lk);if(!p)return'';return r.lo?`${s.name}-${p.s.name}`:`${p.s.name}-${s.name}`}
// Older plans linked trunk radios by net and frequency: pair those up (pairs that point at each other first).
function pairOld(){const T=[];for(const s of st)if(!ROLES[s.role].e)for(const r of s.radios)if(isTr(r.band)&&!r.lk)T.push({s,r});
const ok=(a,b)=>a.s!==b.s&&a.r.band===b.r.band&&a.r.net===b.r.net&&Math.abs(a.r.f-b.r.f)<.0125&&!a.r.lk&&!b.r.lk;
for(const pass of[1,2])for(const a of T)for(const b of T){if(!ok(a,b))continue;const n=T.filter(c=>ok(a,c)).length;if(pass===1?(a.r.aim===b.s.id&&b.r.aim===a.s.id):n===1&&T.filter(c=>ok(b,c)).length===1){a.r.lk=b.r.id;a.r.lo=1;b.r.lk=a.r.id}}}
// Two radios that talk to each other: a trunk pair, or any other radios on the same band and frequency.
const lnk=(a,b)=>a.band===b.band&&(isTr(a.band)?!!a.lk&&a.lk===b.id&&b.lk===a.id:Math.abs(a.f-b.f)<.0125);
function aimAll(){syncLinks();for(const s of st)for(const r of s.radios){if(!r.aim)continue;const t=byId(r.aim);if(!t||t===s){r.aim=0;continue}r.az=Math.round(trueBrg(s.x,s.y,t.x,t.y)*10)/10}}
const farRadio=(r,t)=>t&&(t.radios.find(q=>q.net===r.net&&q.band===r.band)||t.radios.find(q=>q.band===r.band));
function pat(e,tx,ty){if(!(e.bw<360))return 0;const b=Math.atan2(tx-e.x,-(ty-e.y))*180/Math.PI,d=Math.abs(((b-e.az)%360+540)%360-180);return Math.min(12*(d/e.bw)**2,e.fb)}
/* Radio noise picked up by the antenna (ITU-R P.372 median man-made noise for the chosen environment, plus galactic noise),
   as the number of dB it raises a receiver's real threshold above its quoted sensitivity. Assumes a 6 dB receiver noise figure.
   Large at low VHF (about 16 dB at 44 MHz in rural ground), about 1 dB at 225 MHz and nothing at SHF. */
const NOISE=[null,[53.6,28.6],[67.2,27.7],[72.5,27.7],[76.8,27.7]],NOISE_N=['Off (receiver noise only)','Quiet rural','Rural','Residential','Town'],_nd=new Map();
function noiseD(f){const m=NOISE[set.noise|0];if(!m||!(f>0))return 0;const k=(set.noise|0)+'|'+f;let d=_nd.get(k);if(d===undefined){const lf=Math.log10(f),fa=10**((m[0]-m[1]*lf)/10)+10**((52-23*lf)/10),fr=10**.6;d=Math.max(0,10*Math.log10((fa-1+fr)/fr));if(_nd.size>500)_nd.clear();_nd.set(k,d)}return d}
const sE=e=>e.s+noiseD(e.f);
function dirM(A,B,L){return dBm(A.p)+A.g-pat(A,B.x,B.y)+B.g-pat(B,A.x,A.y)-set.sys-L-B.s-noiseD(A.f)}
function sigL(f,sg){if(sg>0)return sg;if(+set.sig>0)return +set.sig;const x=Math.log10(Math.min(3000,Math.max(100,f))/100);return 5.25+.42*x+1.01*x*x}
function Phi(z){const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),q=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-q:q}
function zq(p){let lo=-8,hi=8;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(Phi(m)<p)lo=m;else hi=m}return(lo+hi)/2}
const prob=(m,f,sg)=>Phi(m/sigL(f,sg)),needG=(f,sg)=>zq(Math.min(.999,Math.max(.501,set.pGood/100)))*sigL(f,sg),needP=(f,sg)=>zq(Math.min(.99,Math.max(.01,set.pMin/100)))*sigL(f,sg);
/* sg: ITM's own spread for one path (or a raster of them); 0 or missing means the planner's σ. LSG is the spread of the last linkM path. */
const sgAt=(L,i)=>L&&L.sg?L.sg[i]:0;let LSG=0;
const cls=(m,f,sg)=>isNaN(m)?0:m>=needG(f,sg)?2:m>=needP(f,sg)?1:0,pct=(m,f,sg)=>{const v=100*prob(m,f,sg);return(v>99.5?'>99':v<.5?'<1':v.toFixed(0))+'%'};
const pcol=(f,S)=>(m,i)=>{const c=cls(m,f,S?S[i]:0);return c===2?[25,150,60,150]:c===1?[245,160,0,150]:null};
const CC=['#c8102e','#d98e04','#1d8a43'],CW=['fails','possible','good'],CK=['bad','warn','good'];
// Stations that hear transmitter e: each other station's radio on the same net (same band and frequency), strongest first.
function coverHears(e){return ents(q=>q.site!==e.site&&(isTr(e.band)?lnk(e,q):q.band===e.band&&q.net===e.net&&Math.abs(q.f-e.f)<.0125)&&!ROLES[q.site.role].e).map(q=>{const m=dirM(e,q,ploss(e.x,e.y,e.h,q.x,q.y,q.h,e.f,set.k)),sg=PSG;return{q,m,sg,p:prob(m,e.f,sg),k:cls(m,e.f,sg),d:Math.hypot(q.x-e.x,q.y-e.y)}}).sort((a,b)=>b.m-a.m)}
function linkM(A,B){const L=ploss(A.x,A.y,A.h,B.x,B.y,B.h,A.f,set.k);LSG=PSG;return Math.min(dirM(A,B,L),dirM(B,A,L))}
function pair(S1,S2){let best=null;for(const a of S1.radios)for(const b of S2.radios){if(a.band!==b.band)continue;const sc=(isTr(a.band)&&a.lk===b.id&&b.lk===a.id?4:0)+(a.net===b.net?2:0)+(Math.abs(a.f-b.f)<.0125?1:0);if(!best||sc>best.sc)best={a,b,sc}}return best}
function fixEll(x,y,ds){if(ds.length<2)return null;let a=0,b=0,c=0;for(const d of ds){const dx=x-d.x,dy=y-d.y,r=Math.hypot(dx,dy)||1,sp=Math.max(30,r*set.dfSig*Math.PI/180),w=1/(sp*sp),nx=-dy/r,ny=dx/r;a+=w*nx*nx;b+=w*nx*ny;c+=w*ny*ny}
const det=a*c-b*b;if(!(det>1e-30))return{A:1e6,B:1e6,ang:0};const xx=c/det,yy=a/det,xy=-b/det,tr=(xx+yy)/2,ds2=Math.sqrt((xx-yy)**2/4+xy*xy),k=2.4477;return{A:k*Math.sqrt(tr+ds2),B:k*Math.sqrt(Math.max(0,tr-ds2)),ang:.5*Math.atan2(2*xy,xx-yy)}}
const km=m=>m>=1e5?'>100 km':m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m';
