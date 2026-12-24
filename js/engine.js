/* RF coverage planner: Propagation engine: terrain lookup, clutter, diffraction and path-loss models. Also sent to the Web Workers as source text, so functions here must only use the shared globals T, CS, STEP, R, RCS, elev, clut, buf, pfb, MSET, ITMO and PSG. */
/* ---------- propagation engine (also sent to workers) ---------- */
function el(x,y){let fx=x/CS-.5,fy=y/CS-.5;if(fx<0)fx=0;if(fy<0)fy=0;if(fx>T-1)fx=T-1;if(fy>T-1)fy=T-1;const x0=fx|0,y0=fy|0,x1=x0<T-1?x0+1:x0,y1=y0<T-1?y0+1:y0,a=fx-x0,b=fy-y0;return (elev[y0*T+x0]*(1-a)+elev[y0*T+x1]*a)*(1-b)+(elev[y1*T+x0]*(1-a)+elev[y1*T+x1]*a)*b}
function ct(x,y){const c=Math.min(T-1,Math.max(0,x/CS|0)),r=Math.min(T-1,Math.max(0,y/CS|0));return clut[r*T+c]}
function endL(x,y,ux,uy,D,f){const t=ct(x,y),bi=f<200?0:f<1000?1:2;if(t===2)return[8,14,20][bi];if(t===4)return[2,4,6][bi];if(t!==1)return 0;if(f<230)return 6;
const n=Math.hypot(ux,uy)||1,sx=ux/n,sy=uy/n,lim=Math.min(400,D);let d=20;for(;d<lim;d+=20){if(ct(x+sx*d,y+sy*d)!==1)break}d=Math.min(d,lim);const F=Math.pow(f/1000,.284);return d<=14?.45*F*d:1.33*F*Math.pow(d,.588)}
function J(v){return v>-0.78?6.9+20*Math.log10(Math.sqrt((v-.1)*(v-.1)+1)+v-.1):0}
// Height (m) of buildings and trees at a profile point, added to the ground there when measured heights are on (OBJ). Not used within the first and last sample of each path, which the end clutter covers.
function objAdd(x,y,i,n){if(typeof OBJ==='undefined'||!OBJ||i<=1||i>=n-1)return 0;const c=Math.min(T-1,Math.max(0,x/CS|0)),r=Math.min(T-1,Math.max(0,y/CS|0)),v=OBJ[r*T+c];return v>2?v:0}
function ploss(ax,ay,ah,bx,by,bh,f,k,out){
const dx=bx-ax,dy=by-ay;let D=Math.hypot(dx,dy);if(D<30)D=30;
const n=Math.max(2,Math.ceil(D/STEP)),Dk=D/1000,lam=299.792458/f,ae=6371*k,hts=el(ax,ay)+ah,hrs=el(bx,by)+bh;
let Stim=-1e9,sum=0;
for(let i=1;i<n;i++){const t=i/n,di=t*Dk,px=ax+dx*t,py=ay+dy*t,h=el(px,py),ho=h+objAdd(px,py,i,n);sum+=h;pfb[i+2]=ho;const hc=ho+500*di*(Dk-di)/ae;buf[i]=hc;const s=(hc-hts)/di;if(s>Stim)Stim=s}
const Str=(hrs-hts)/Dk;let v=-9;
if(Stim<Str){for(let i=1;i<n;i++){const di=i/n*Dk,vi=(buf[i]-(hts*(Dk-di)+hrs*di)/Dk)*Math.sqrt(.002*Dk/(lam*di*(Dk-di)));if(vi>v)v=vi}}
else{let Srim=-1e9;for(let i=1;i<n;i++){const di=i/n*Dk,s=(buf[i]-hrs)/(Dk-di);if(s>Srim)Srim=s}let db=(hrs-hts+Srim*Dk)/(Stim+Srim);if(!(db>0&&db<Dk))db=Dk/2;v=(hts+Stim*db-(hts*(Dk-db)+hrs*db)/Dk)*Math.sqrt(.002*Dk/(lam*db*(Dk-db)))}
const Ld=J(v),mean=sum/(n-1),h1=Math.max(ah,hts-mean),h2=Math.max(bh,hrs-mean);
const fs=32.45+20*Math.log10(f*Dk),pe=40*Math.log10(D)-20*Math.log10(h1*h2),cc=endL(ax,ay,dx,dy,D,f)+endL(bx,by,-dx,-dy,D,f);
let M=MSET==='auto'?(f<30?'gw':f>=1000?'los':'std'):MSET;if(M==='itm'&&(f<20||f>20000))M='std';if(M==='gw'&&f>=30)M='std';let L,LD=Ld,emp=0,ir=null;PSG=0;
if(M==='gw'){L=gwLoss(ax,ay,ah,bx,by,bh,f,n,D,out);LD=L-fs}
else if(M==='itm'){pfb[0]=n;pfb[1]=D/n;pfb[2]=hts-ah;pfb[n+2]=hrs-bh;ir=itmP2P(pfb,ah,bh,f,ITMO,50,50,50,ITMO.md);L=ir.A+cc;LD=ir.A-fs;if(ITMO.v)PSG=itmSpread(ir)}
else if(M==='std')L=Math.max(fs,pe)+Ld+cc;
else if(M==='dey'||M==='los'){LD=deyg(n,Dk,lam,hts,hrs);L=(M==='dey'?Math.max(fs,pe):fs)+LD+cc}
else if(M==='hata'){const lowA=ah<=bh,e=ct(lowA?ax:bx,lowA?ay:by),env=e===2?2:(e===1||e===4)?1:0;emp=Math.max(fs,hata(f,Dk,Math.max(h1,h2),Math.min(ah,bh),env));L=emp;LD=0}
else{emp=Math.max(fs,egli(f,Dk,Math.max(h1,h2),Math.min(ah,bh)));L=emp+cc;LD=0}
if(out){out.fs=fs;out.pe=pe;out.Ld=LD;out.v=v;out.cc=M==='hata'||M==='gw'?0:cc;out.M=M;out.emp=emp;out.itm=ir;out.sg=PSG}
return L}
function deyg(n,Dk,lam,hts,hrs){const ve=(i0,i1,h0,h1)=>{let v=-9,im=-1;if(i1-i0<2)return[v,im];const d0=i0/n*Dk,dd=(i1-i0)/n*Dk;for(let i=i0+1;i<i1;i++){const a=i/n*Dk-d0,b=dd-a,los=h0+(h1-h0)*a/dd,x=(buf[i]-los)*Math.sqrt(.002*dd/(lam*a*b));if(x>v){v=x;im=i}}return[v,im]};
const r=ve(0,n,hts,hrs),m=r[1];let L=J(r[0]);if(r[0]>-.78&&m>0)L+=J(ve(0,m,hts,buf[m])[0])+J(ve(m,n,buf[m],hrs)[0]);return L}
function hata(f,dkm,hb,hm,env){const lf=Math.log10(f),lh=Math.log10(Math.max(30,hb)),d=Math.max(.1,dkm),M=Math.min(10,Math.max(1,hm)),a=(1.1*lf-.7)*M-(1.56*lf-.8),sl=(44.9-6.55*lh)*Math.log10(d)-13.82*lh-a;
let L=f<=150?69.6+26.2*Math.log10(150)-20*Math.log10(150/f)+sl:f<=1500?69.55+26.16*lf+sl:f<=2000?46.3+33.9*lf+sl:46.3+33.9*Math.log10(2000)+10*Math.log10(f/2000)+sl;
const lc=Math.log10(Math.min(2000,Math.max(150,f)));if(env===1)L-=2*(lc-Math.log10(28))**2+5.4;else if(env===0)L-=4.78*lc*lc-18.33*lc+40.94;return L}
function egli(f,dkm,hb,hm){const d=Math.max(.1,dkm);return 20*Math.log10(f)+40*Math.log10(d)-20*Math.log10(Math.max(1,hb))+(hm<=10?76.3-10*Math.log10(Math.max(1,hm)):83.9-20*Math.log10(hm))}
function raster(ax,ay,ah,rh,f,k){const o=new Float32Array(R*R),sv=(MSET==='itm'&&ITMO.v)||(f<30&&ITMO.sky)?new Float32Array(R*R):null;for(let j=0;j<R;j++)for(let i=0;i<R;i++){o[j*R+i]=ploss(ax,ay,ah,(i+.5)*RCS,(j+.5)*RCS,rh,f,k);if(sv)sv[j*R+i]=PSG}if(sv)o.sg=sv;return o}
