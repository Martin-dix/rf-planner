/* RF coverage planner: the example plan (Settings > Load example plan). It is laid out in the part of the map in view, centred on
   the middle of the view and sized to it, and grows with it: one battlegroup in a small view, up to nine in a large one. It uses every
   part of the planner: the VHF net plan with sub-nets, a rebro, HCDR, trunk links (Band I and IV), HF with every antenna type and
   NVIS, a satcom bridge, enemy DF sites and jammers, three timed phases with routes, halts and antennas on the move, range rings,
   symbols, a hidden station and an EM IPB analysis area. */
// The part of the area in view now (metres), or the whole area when there is no map yet.
function exView(){const M=AREA;try{if(typeof W!=='undefined'&&W>0&&typeof VS!=='undefined'&&VS>0){const x0=Math.max(0,VX),y0=Math.max(0,VY),x1=Math.min(M,VX+W/VS),y1=Math.min(M,VY+(H||W)/VS);
if(x1-x0>500&&y1-y0>500)return{cx:(x0+x1)/2,cy:(y0+y1)/2,w:x1-x0,h:y1-y0}}}catch(e){}return{cx:M/2,cy:M/2,w:M,h:M}}
function sample(view){const V=view||exView(),D=Math.max(4000,Math.min(V.w,V.h)*.86),km=D/1000;
st=[];nid=1;rnid=1;netPlan=[];nnid=1;
// u, v: -0.5..0.5 across the footprint (v up the page = north); kept inside the area
const P=(u,v)=>[Math.round(Math.min(AREA-200,Math.max(200,V.cx+u*D))),Math.round(Math.min(AREA-200,Math.max(200,V.cy-v*D)))];
const nBG=Math.max(1,Math.min(9,Math.round(km/22))),big=km>=60;
phases=[{id:1,name:'Occupy',t:-6*3600e3},{id:2,name:'Advance',t:6*3600e3},{id:3,name:'Consolidate',t:14*3600e3}];ph=1;pnid=4;
const S=(name,role,uv,radios,o={})=>{const[x,y]=P(...uv);const s={id:nid++,name,role,x,y,up:0,pos:{1:[x,y],2:[x,y],3:[x,y]},route:{},radios,...o};st.push(s);return s};
const at=(s,pid,uv)=>{const[x,y]=P(...uv);s.pos[pid]=[x,y];for(const k of [3])if(pid<k&&s.pos[k][0]===s.pos[1][0]&&s.pos[k][1]===s.pos[1][1])s.pos[k]=[x,y]};
const wp=(s,pid,...uvs)=>{s.route[pid]=uvs.map(uv=>P(...uv))};
// highest ground near a point, for rebros and HF masts, when the terrain is loaded
const high=(u,v,r)=>{if(typeof terrainReady==='undefined'||!terrainReady)return[u,v];let b=[u,v],bh=-1e9;for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const uu=u+i*r/4,vv=v+j*r/4,[x,y]=P(uu,vv),h=el(x,y);if(h>bh){bh=h;b=[uu,vv]}}return b};
// net plan: brigade command, and a battalion command net per battlegroup with Main, Alt and two sub-nets
const net=(name,f,band='vhf')=>{const n={id:nnid++,name,band,f};netPlan.push(n);return n};
const BDE=net('Bde cmd',{main:46.25,alt:47.125});const BN=[];for(let i=0;i<nBG;i++)BN.push(net(`BG${i+1} cmd`,{main:50+i*4,alt:50.875+i*4,s1:53.125+i*4,s2:53.625+i*4}));
const V_=(n,sn,o={})=>RB('vhf',{nid:n.id,sn,net:n.name,f:n.f[sn],...o});
const HFN=net('Bde HF',{main:5.2,alt:3.4},'hf'),HF=(o)=>RB('hf',{nid:HFN.id,sn:'main',net:HFN.name,f:HFN.f.main,...o});
// brigade HQ just behind the centre, with its alternate (rear) HQ further back
const bde=S('Bde HQ','hq',[0,-.08],[V_(BDE,'main',{h:10}),RB('hcdr',{net:'Bde recce',f:310,h:8}),RB('tb4',{net:'Trunk',f:4500,h:15,bw:20}),HF({ha:'dip',hh:10,h:10,p:100}),RB('tb3',{net:'Trunk rear',f:2050,h:15,bw:20})],{rings:[...new Set([5,10,20].map(r=>Math.max(1,Math.round(r*km/50))))],sym:{c:'10031002181100000000',dz:'',hf:''}});
const rear=S('Bde Rear','hq',[-.18,-.34],[V_(BDE,'main',{h:8}),RB('tb4',{net:'Trunk',f:4590,h:15,bw:20}),HF({ha:'w37',h:12,p:100}),RB('tb3',{net:'Trunk rear',f:2150,h:15,bw:20}),...(big?[RB('tb1',{net:'Trunk rear',f:320,h:15,bw:30})]:[])],{up:0});
rear.up=bde.id;
// trunk node behind the HQs; a second one on a long Band I leg in a large area
const tn=S('Trunk node 1','trunk',[.2,-.42],[RB('tb4',{net:'Trunk',f:4620,h:15,bw:20}),RB('tb4',{net:'Trunk',f:4900,h:15,bw:20})],{up:bde.id});
const lk=(a,b)=>{a.lk=b.id;a.lo=1;b.lk=a.id};
lk(bde.radios[2],tn.radios[0]);lk(rear.radios[1],tn.radios[1]);lk(bde.radios[4],rear.radios[3]);
if(big){const tn2=S('Trunk node 2','trunk',[-.42,-.44],[RB('tb1',{net:'Trunk rear',f:345,h:15,bw:30})],{up:rear.id});lk(rear.radios[4],tn2.radios[0])}
// recce forward, with HCDR back to the brigade and an HF whip
const rec=S('Recce','unit',[.05,.36],[RB('hcdr',{net:'Bde recce',f:310,h:4}),HF({ha:'w4',h:2,ht:1})],{up:bde.id,sym:{c:'10031000141213000000',dz:'',hf:''}});
// battlegroups across the front
const bgs=[];for(let i=0;i<nBG;i++){const u=nBG===1?0:-.38+.76*i/(nBG-1),n=BN[i],far=i===0||i===nBG-1;
 const hq=S(`BG${i+1} HQ`,'hq',[u,.08],[V_(BDE,'main',{h:8}),V_(n,'main',{h:8}),...(far?[HF({ha:'sl',hh:8,h:8})]:[])],{up:bde.id});
 const coy=k=>S(`BG${i+1} ${['A','B','C'][k]} Coy`,'unit',[u+(k-1)*Math.min(.12,.5/nBG),.22+(k===1?.05:0)],[V_(n,k===2?'s1':'main',{p:25,h:4,om:1,omh:2.5,omg:0})],{up:hq.id});
 const cs=[coy(0),coy(1),coy(2)];
 // a rebro on high ground between the HQ and its far company, joining Main and SN 1
 const rb=S(`BG${i+1} Rebro`,'rebro',high(u+Math.min(.06,.3/nBG),.13,.04),[V_(n,'main',{h:10}),V_(n,'s1',{h:10})],{up:hq.id});
 bgs.push({hq,cs,rb,u})}
// echelon with an end-fed HF antenna, on the brigade HF net
const ech=S('Bde Echelon','unit',[.3,-.3],[V_(BDE,'main',{h:6}),HF({ha:'ef',hh:6,h:6})],{up:rear.id});
// a droopy and a broadband dipole: a liaison detachment far out on a flank, and the trunk node's own HF
S('Liaison','unit',[-.45,.05],[HF({ha:'droop',hh:8,h:8})],{up:bde.id});
tn.radios.push(HF({ha:'bb',hh:8,h:8}));
// a reserve company kept off the map until it is committed
S('Reserve Coy','unit',[0,-.2],[V_(BN[0],'alt',{p:25,h:4})],{up:bgs[0].hq.id,off:true});
// satcom bridge (Scytale with SVB): brigade command extended to the battlegroup furthest from the brigade HQ
const farBG=bgs.reduce((a,b)=>Math.abs(b.u)>Math.abs(a.u)?b:a,bgs[0]);
bde.sc={nets:[bde.radios[0].id],to:[farBG.hq.id]};farBG.hq.sc={nets:[farBG.hq.radios[0].id],to:[bde.id]};
if(nBG>=3){const o=bgs.find(b=>b!==farBG&&Math.abs(Math.abs(b.u)-Math.abs(farBG.u))<1e-6);if(o){bde.sc.to.push(o.hq.id);o.hq.sc={nets:[o.hq.radios[0].id],to:[bde.id]}}}
// enemy: DF sites and jammers along the far edge
const nDF=2+Math.min(3,Math.floor(km/80));for(let k=0;k<nDF;k++)S(`DF ${k+1}`,'df',[-.4+.8*k/(nDF-1),.47],[RB('vhf',{net:'DF',h:10,g:3,s:-120})]);
S('Jammer','jam',[.15,.44],[RB('vhf',{net:'Jammer',f:BN[0].f.main,p:200,g:6,h:8})]);
if(big)S('Jammer 2','jam',[-.25,.45],[RB('hf',{net:'Jammer',f:5.2,p:500,g:0,h:10})]);
// phase 2 (Advance): the battlegroups and recce move forward by road, with halts; phase 3 (Consolidate): the brigade HQ steps up
const step=.12;
for(const b of bgs){const [ux,vy]=[b.u,.08];at(b.hq,2,[ux,vy+step]);for(const c of b.cs){const p=c.pos[1],uu=(p[0]-V.cx)/D,vv=-(p[1]-V.cy)/D;at(c,2,[uu,vv+step])}
 const rp=b.rb.pos[1];at(b.rb,2,[(rp[0]-V.cx)/D,-(rp[1]-V.cy)/D+step]);
 const c0=b.cs[0];wp(c0,2,[b.u-.03,.26],[b.u-.05,.3]);c0.mv={2:{dep:4.5*3600e3,spd:25,su:0,halts:[{w:1,d:20,mast:1}]}};
 b.hq.mv={2:{dep:5*3600e3,spd:30,su:0}}}
at(rec,2,[.05,.42]);wp(rec,2,[.08,.39]);rec.mv={2:{dep:4*3600e3,spd:40,su:1}};
at(bde,3,[0,.04]);wp(bde,3,[.03,-.02]);bde.mv={3:{dep:12*3600e3,spd:30,su:0,halts:[{w:1,d:15}]}};bde.radios[0].om=1;bde.radios[0].omh=3;bde.radios[0].omg=0;
// trunk and HQ antennas point at their far ends
for(const s of st)for(const r of s.radios){if(!r.lk)continue;const q=radioOf(r.lk);if(q)r.aim=q.s.id}
// EM IPB: the analysis area is the footprint, threat from the north
const c=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(uv=>P(...uv));ipb={...IPB0(),shape:{t:'free',pts:c},thr:'N',ao:typeof aoSig==='function'?aoSig():''};
planName='Example plan';syncNets();sel=bde.id;pick={}}
