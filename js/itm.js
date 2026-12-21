/* RF coverage planner: Longley-Rice Irregular Terrain Model (ITM), point-to-point mode.
   Ported to JavaScript from the NTIA/ITS reference implementation (https://github.com/NTIA/itm, version 1.4).
   The reference code is a work of the US Government and is not subject to copyright in the United States; elsewhere NTIA
   grants a royalty-free, worldwide right to modify and distribute it. NTIA provides it "as is", with no warranty.
   Changed 21 December 2026: translated from C++ to JavaScript; functions renamed with an itm prefix; profile passed
   as a typed array; warnings and error codes reduced to a single warning bit field; added itmSpread(), which
   returns ITM's own location and time spread for a path. The model maths is unchanged.
   Also sent to the Web Workers as source text, so every function here must be self-contained. */
function itmDim(a,b){return a>b?a-b:0}
function itmICCDF(q){const C0=2.515516,C1=.802853,C2=.010328,D1=1.432788,D2=.189269,D3=.001308;let x=q>.5?1-q:q;const T=Math.sqrt(-2*Math.log(x)),z=((C2*T+C1)*T+C0)/(((D3*T+D2)*T+D1)*T+1);let Q=T-z;return q>.5?-Q:Q}
function itmFit(p,d0,d1){const np=p[0]|0;let is=Math.trunc(itmDim(d0/p[1],0)),ie=np-Math.trunc(itmDim(np,d1/p[1]));
if(ie<=is){is=Math.trunc(itmDim(is,1));ie=np-Math.trunc(itmDim(np,ie+1))}
const xl=ie-is;let mi=-.5*xl;const me=ie+mi;let sy=.5*(p[is+2]+p[ie+2]),ss=.5*(p[is+2]-p[ie+2])*mi;
for(let i=2;i<=xl;i++){is++;mi++;sy+=p[is+2];ss+=p[is+2]*mi}
sy/=xl;ss=ss*12/((xl*xl+2)*xl);return[sy-ss*me,sy+ss*(np-me)]}
function itmDeltaH(p,d0,d1){const np=p[0]|0;let xs=d0/p[1],xe=d1/p[1];if(xe-xs<2)return 0;
let p10=Math.trunc(.1*(xe-xs+8));p10=Math.min(Math.max(4,p10),25);const n=10*p10-5,p90=n-p10,nps=n-1,s=new Float64Array(n+2);s[0]=nps;s[1]=1;
xe=(xe-xs)/nps;let i=Math.trunc(xs);xs-=i+1;
for(let j=0;j<n;j++){while(xs>0&&i+1<np){xs--;i++}s[j+2]=p[i+3]+(p[i+3]-p[i+2])*xs;xs+=xe}
let[y1,y2]=itmFit(s,0,nps);y2=(y2-y1)/nps;const df=new Float64Array(n);for(let j=0;j<n;j++){df[j]=s[j+2]-y1;y1+=y2}
df.sort();const q10=df[n-p10],q90=df[n-1-p90];return(q10-q90)/(1-.8*Math.exp(-(d1-d0)/50e3))}
function itmHorizons(p,ae,h){const np=p[0]|0,xi=p[1],d=p[0]*p[1],zt=p[2]+h[0],zr=p[np+2]+h[1],th=[(zr-zt)/d-d/(2*ae),-(zr-zt)/d-d/(2*ae)],dh=[d,d];let dt=0,dr=d;
for(let i=1;i<np;i++){dt+=xi;dr-=xi;const a=(p[i+2]-zt)/dt-dt/(2*ae),b=-(zr-p[i+2])/dr-dr/(2*ae);if(a>th[0]){th[0]=a;dh[0]=dt}if(b>th[1]){th[1]=b;dh[1]=dr}}return[th,dh]}
function itmQuickPfl(p,ge,h){const d=p[0]*p[1],np=p[0]|0,ae=1/ge,[th,dh]=itmHorizons(p,ae,h),he=[0,0];
const ds=Math.min(15*h[0],.1*dh[0]),de=d-Math.min(15*h[1],.1*dh[1]),Dh=itmDeltaH(p,ds,de);
if(dh[0]+dh[1]>1.5*d){const[ft,fr]=itmFit(p,ds,de);he[0]=h[0]+itmDim(p[2],ft);he[1]=h[1]+itmDim(p[np+2],fr);
for(let i=0;i<2;i++)dh[i]=Math.sqrt(2*he[i]*ae)*Math.exp(-.07*Math.sqrt(Dh/Math.max(he[i],5)));
const c=dh[0]+dh[1];if(c<=d){const q=(d/c)**2;for(let i=0;i<2;i++){he[i]*=q;dh[i]=Math.sqrt(2*he[i]*ae)*Math.exp(-.07*Math.sqrt(Dh/Math.max(he[i],5)))}}
for(let i=0;i<2;i++){const q=Math.sqrt(2*he[i]*ae);th[i]=(.65*Dh*(q/dh[i]-1)-2*he[i])/q}}
else{const ft=itmFit(p,ds,.9*dh[0])[0];he[0]=h[0]+itmDim(p[2],ft);const fr=itmFit(p,d-.9*dh[1],de)[1];he[1]=h[1]+itmDim(p[np+2],fr)}
return{th,dh,he,Dh,d}}
function itmRough(d,Dh){return Dh*(1-.8*Math.exp(-d/50e3))}
function itmSigH(Dh){return .78*Dh*Math.exp(-.5*Math.pow(Dh,.25))}
function itmFresnel(v2){return v2<5.76?6.02+9.11*Math.sqrt(v2)-1.27*v2:12.953+10*Math.log10(v2)}
function itmKnife(d,f,ae,tl,dh){const dml=dh[0]+dh[1],tn=d/ae-tl,dn=d-dml,k=.0795775*(f/47.7)*tn*tn;return itmFresnel(k*dh[0]*dn/(dn+dh[0]))+itmFresnel(k*dh[1]*dn/(dn+dh[1]))}
function itmHgt(x,K){let w,r;if(x<200){w=-Math.log(K);if(K<1e-5||x*w*w*w>5495){r=-117;if(x>1)r+=17.372*Math.log(x)}else r=2.5e-5*x*x/K-8.686*w-15}
else{r=.05751*x-4.343*Math.log(x);if(x<2000){w=.0134*x*Math.exp(-.005*x);r=(1-w)*r+w*(17.372*Math.log(x)-117)}}return r}
function itmSmooth(d,f,ae,tl,dh,he,zm){const tn=d/ae-tl,dml=dh[0]+dh[1],a=[(d-dml)/(d/ae-tl),.5*dh[0]*dh[0]/he[0],.5*dh[1]*dh[1]/he[1]],dk=[a[0]*tn/1000,dh[0]/1000,dh[1]/1000],C=[],K=[],B=[],x=[],f3=Math.cbrt(f);
for(let i=0;i<3;i++){C[i]=Math.cbrt(4/3*6370e3/a[i]);K[i]=.017778*C[i]/f3/zm;B[i]=1.607-K[i]}
x[1]=B[1]*C[1]*C[1]*f3*dk[1];x[2]=B[2]*C[2]*C[2]*f3*dk[2];x[0]=B[0]*C[0]*C[0]*f3*dk[0]+x[1]+x[2];
return .05751*x[0]-10*Math.log10(x[0])-itmHgt(x[1],K[1])-itmHgt(x[2],K[2])-20}
function itmDiff(d,dh,he,zr,zi,ae,Dh,h,tl,dsml,f){const zm=Math.hypot(zr,zi),Ak=itmKnife(d,f,ae,tl,dh),As=itmSmooth(d,f,ae,tl,dh,he,zm),
Afo=Math.min(15,5*Math.log10(1+1e-5*h[0]*h[1]*f*itmSigH(itmRough(dsml,Dh)))),Dhd=itmRough(d,Dh);let q=h[0]*h[1];const qk=he[0]*he[1]-q;q+=10;
const t1=Math.sqrt(1+qk/q),dml=dh[0]+dh[1];q=(t1+(-tl*ae+dml)/d)*Math.min(Dhd*f/47.7,6283.2);const w=25.1/(25.1+Math.sqrt(q));return w*As+(1-w)*Ak+Afo}
function itmLos(d,he,zr,zi,Dh,Md,Ad0,dsml,f){const sh=itmSigH(itmRough(d,Dh)),wn=f/47.7,hs=he[0]+he[1],sp=hs/Math.sqrt(d*d+hs*hs);
/* R_e = (sin_psi - Z_g)/(sin_psi + Z_g) * exp(-min(10, wn*sigma_h*sin_psi)) */
const nr=sp-zr,ni=-zi,dr=sp+zr,di=zi,dd=dr*dr+di*di,e=Math.exp(-Math.min(10,wn*sh*sp));let rr=(nr*dr+ni*di)/dd*e,ri=(ni*dr-nr*di)/dd*e;
const q=rr*rr+ri*ri;if(q<.25||q<sp){const s=Math.sqrt(sp/q);rr*=s;ri*=s}
let dp=wn*2*he[0]*he[1]/d;if(dp>Math.PI/2)dp=Math.PI-(Math.PI/2)**2/dp;const xr=Math.cos(dp)+rr,xi=-Math.sin(dp)+ri,At=-10*Math.log10(xr*xr+xi*xi),Ad=Md*d+Ad0,
w=1/(1+f*Dh/Math.max(10e3,dsml));return w*At+(1-w)*Ad}
function itmH0c(j,r){const a=[25,80,177,395,705],b=[24,45,68,80,105];return 10*Math.log10(1+a[j]*Math.pow(1/r,4)+b[j]*Math.pow(1/r,2))}
function itmH0(r,es){es=Math.min(Math.max(es,1),5);const i=Math.trunc(es),q=es-i;let v=itmH0c(i-1,r);if(q!==0)v=(1-q)*v+q*itmH0c(i,r);return v}
function itmF(td){const i=td<=10e3?0:td<=70e3?1:2;return[133.4,104.6,71.8][i]+[.332e-3,.212e-3,.157e-3][i]*td+[-10,-2.5,5][i]*Math.log10(td)}
function itmTropo(d,th,dh,he,ae,Ns,f,tl,h0){const wn=f/47.7;let H0;
if(h0.v>15)H0=h0.v;else{let ad=dh[0]-dh[1],rr=he[1]/he[0];if(ad<0){ad=-ad;rr=1/rr}const t=th[0]+th[1]+d/ae,r1=2*wn*t*he[0],r2=2*wn*t*he[1];if(r1<.2&&r2<.2)return 1001;
let s=(d-ad)/(d+ad);const q=Math.min(Math.max(.1,rr/s),10);s=Math.max(.1,s);const hm=(d-ad)*(d+ad)*t*.25/d,
es=hm/1.7556e3*(1+(.031-Ns*2.32e-3+Ns*Ns*5.67e-6)*Math.exp(-Math.pow(Math.min(1.7,hm/8e3),6))),H00=(itmH0(r1,es)+itmH0(r2,es))/2,
dH=Math.min(H00,6*(.6-Math.log10(Math.max(es,1)))*Math.log10(s)*Math.log10(q));H0=Math.max(H00+dH,0);
if(es<1)H0=es*H0+(1-es)*10*Math.log10(((1+Math.SQRT2/r1)*(1+Math.SQRT2/r2))**2*(r1+r2)/(r1+r2+2*Math.SQRT2));if(H0>15&&h0.v>=0)H0=h0.v}
h0.v=H0;const tt=d/ae-tl;return itmF(tt*d)+10*Math.log10(wn*47.7*tt**4)-.1*(Ns-301)*Math.exp(-tt*d/40e3)+H0}
/* Reference attenuation relative to free space (LongleyRice.cpp). Returns {A, mode, warn}. */
function itmRef(th,f,zr,zi,dh,he,ge,Ns,Dh,h,d){const ae=1/ge,dhs=[Math.sqrt(2*he[0]*ae),Math.sqrt(2*he[1]*ae)],dsml=dhs[0]+dhs[1],dml=dh[0]+dh[1],tl=-Math.max(th[0]+th[1],-dml/ae);let w=0;
if(Math.abs(th[0])>.2||Math.abs(th[1])>.2)w|=1;if(dh[0]<.1*dhs[0]||dh[1]<.1*dhs[1]||dh[0]>3*dhs[0]||dh[1]>3*dhs[1])w|=2;
const c3=Math.cbrt(ae*ae/f),d3=Math.max(dsml,dml+5*c3),d4=d3+10*c3,A3=itmDiff(d3,dh,he,zr,zi,ae,Dh,h,tl,dsml,f),A4=itmDiff(d4,dh,he,zr,zi,ae,Dh,h,tl,dsml,f),Md=(A4-A3)/(d4-d3),Ad0=A3-Md*d3;
if(d<Math.abs(he[0]-he[1])/.2||d<1e3)w|=4;let A,mode;
if(d<dsml){const As=dsml*Md+Ad0;let d0=.04*f*he[0]*he[1],d1;if(Ad0>=0){d0=Math.min(d0,.5*dml);d1=d0+.25*(dml-d0)}else d1=Math.max(-Ad0/Md,.25*dml);
const A1=itmLos(d1,he,zr,zi,Dh,Md,Ad0,dsml,f);let fl=false,k1=0,k2=0;
if(d0<d1){const A0=itmLos(d0,he,zr,zi,Dh,Md,Ad0,dsml,f),q=Math.log(dsml/d0);k2=Math.max(0,((dsml-d0)*(A1-A0)-(d1-d0)*(As-A0))/((dsml-d0)*Math.log(d1/d0)-(d1-d0)*q));fl=Ad0>0||k2>0;
if(fl){k1=(As-A0-k2*q)/(dsml-d0);if(k1<0){k1=0;k2=itmDim(As,A0)/q;if(k2===0)k1=Md}}}
if(!fl){k1=itmDim(As,A1)/(dsml-d1);k2=0;if(k1===0)k1=Md}
A=As-k1*dsml-k2*Math.log(dsml)+k1*d+k2*Math.log(d);mode=1}
else{const d5=dml+200e3,d6=dml+400e3,h0={v:-1},A6=itmTropo(d6,th,dh,he,ae,Ns,f,tl,h0),A5=itmTropo(d5,th,dh,he,ae,Ns,f,tl,h0);let Ms,As0,dx;
if(A5<1000){Ms=(A6-A5)/200e3;dx=Math.max(Math.max(dsml,dml+1.088*c3*Math.log(f)),(A5-Ad0-Ms*d5)/(Md-Ms));As0=(Md-Ms)*dx+Ad0}else{Ms=Md;As0=Ad0;dx=10e6}
if(d>dx){A=Ms*d+As0;mode=3}else{A=Md*d+Ad0;mode=2}}
return{A:Math.max(A,0),mode,warn:w}}
/* Variability.cpp. clim is 1..7; mdvar as in the reference (0..3, +10 no location, +20 no situation). */
function itmVar(time,loc,sit,he,Dh,f,d,Aref,clim,mdvar){const c=clim-1,
AY=[[-9.67,-.62,1.26,-9.21,-.62,-.39,3.15],[12.7,9.19,15.5,9.05,9.19,2.86,857.9],[144.9e3,228.9e3,262.6e3,84.1e3,228.9e3,141.7e3,2222e3],[190.3e3,205.2e3,185.2e3,101.1e3,205.2e3,315.9e3,164.8e3],[133.8e3,143.6e3,99.8e3,98.6e3,143.6e3,167.4e3,116.3e3]],
bsm1=[2.13,2.66,6.11,1.98,2.68,6.86,8.51],bsm2=[159.5,7.67,6.65,13.11,7.16,10.38,169.8],xsm1=[762.2e3,100.4e3,138.2e3,139.1e3,93.7e3,187.8e3,609.8e3],xsm2=[123.6e3,172.5e3,242.2e3,132.7e3,186.8e3,169.6e3,119.9e3],xsm3=[94.5e3,136.4e3,178.6e3,193.5e3,133.5e3,108.9e3,106.6e3],
bsp1=[2.11,6.87,10.08,3.68,4.75,8.58,8.43],bsp2=[102.3,15.53,9.6,159.3,8.12,13.97,8.19],xsp1=[636.9e3,138.7e3,165.3e3,464.4e3,93.2e3,216e3,136.2e3],xsp2=[134.8e3,143.7e3,225.7e3,93.1e3,135.9e3,152e3,188.5e3],xsp3=[95.6e3,98.6e3,129.7e3,94.2e3,113.4e3,122.7e3,122.9e3],
CD=[1.224,.801,1.38,1,1.224,1.518,1.518],zD=[1.282,2.161,1.282,20,1.282,1.282,1.282],bfm1=[1,1,1,1,.92,1,1],bfm2=[0,0,0,0,.25,0,0],bfm3=[0,0,0,0,1.77,0,0],bfp1=[1,.93,1,.93,.93,1,1],bfp2=[0,.31,0,.19,.31,0,0],bfp3=[0,2,0,1.79,2,0,0],
cv=(c1,c2,x1,x2,x3,de)=>(c1+c2/(1+((de-x2)/x3)**2))*((de/x1)**2)/(1+(de/x1)**2);
let zT=itmICCDF(time/100),zL=itmICCDF(loc/100);const zS=itmICCDF(sit/100),wn=f/47.7,dex=Math.sqrt(2*9000e3*he[0])+Math.sqrt(2*9000e3*he[1])+Math.cbrt(575.7e12/wn),de=d<dex?130e3*d/dex:130e3+d-dex;
let m=mdvar;const p20=m>=20;if(p20)m-=20;const sS=p20?0:5+3*Math.exp(-de/100e3),p10=m>=10;if(p10)m-=10;
const Vmed=cv(AY[0][c],AY[1][c],AY[2][c],AY[3][c],AY[4][c],de);if(m===0){zT=zS;zL=zS}else if(m===1)zL=zS;else if(m===2)zL=zT;
const sL=p10?0:10*wn*itmRough(d,Dh)/(wn*itmRough(d,Dh)+13),YL=sL*zL,q=Math.log(.133*wn),gm=bfm1[c]+bfm2[c]/((bfm3[c]*q)**2+1),gp=bfp1[c]+bfp2[c]/((bfp3[c]*q)**2+1),
sTm=cv(bsm1[c],bsm2[c],xsm1[c],xsm2[c],xsm3[c],de)*gm,sTp=cv(bsp1[c],bsp2[c],xsp1[c],xsp2[c],xsp3[c],de)*gp,sTD=CD[c]*sTp,tg=(sTp-sTD)*zD[c],
sT=zT<0?sTm:zT<=zD[c]?sTp:sTD+tg/zT,YT=sT*zT,Yt=sS*sS+YT*YT/(7.8+zS*zS)+YL*YL/(24+zS*zS);let YR,YS;
if(m===0){YR=0;YS=Math.sqrt(sT*sT+sL*sL+Yt)*zS}else if(m===1){YR=YT;YS=Math.sqrt(sL*sL+Yt)*zS}else if(m===2){YR=Math.sqrt(sT*sT+sL*sL)*zT;YS=Math.sqrt(Yt)*zS}else{YR=YT+YL;YS=Math.sqrt(Yt)*zS}
let r=Aref-Vmed-YR-YS;if(r<0)r=r*(29-r)/(29-10*r);return{A:r,sL,sTp,sTm,Vmed}}
/* Point-to-point path set-up. p is a PFL array: [points-1, spacing m, elevations...]. o = {clim, N0, pol (0 h, 1 v), eps, sig}. */
function itmPath(p,htx,hrx,f,o){const np=p[0]|0,p10=Math.trunc(.1*np);let hs=0;for(let i=p10;i<=np-p10;i++)hs+=p[i+2];hs/=np-2*p10+1;
const Ns=hs===0?o.N0:o.N0*Math.exp(-hs/9460),ge=157e-9*(1-.04665*Math.exp(Ns/179.3)),er=o.eps,ei=18000*o.sig/f;
/* Z_g = sqrt(ep_r - 1), divided by ep_r for vertical polarisation */
let ar=er-1,ai=ei,mg=Math.hypot(ar,ai),zr=Math.sqrt((mg+ar)/2),zi=Math.sign(ai)*Math.sqrt((mg-ar)/2);if(o.pol===1){const dd=er*er+ei*ei,r=(zr*er+zi*ei)/dd,i=(zi*er-zr*ei)/dd;zr=r;zi=i}
const h=[Math.max(.5,htx),Math.max(.5,hrx)],q=itmQuickPfl(p,ge,h),R=itmRef(q.th,f,zr,zi,q.dh,q.he,ge,Ns,q.Dh,h,q.d);return{q,R,h,Ns,ge,Afs:32.45+20*Math.log10(f)+20*Math.log10(q.d/1000)}}
/* Basic transmission loss (dB) at time/location/situation percentages, as ITM_P2P_TLS. */
function itmP2P(p,htx,hrx,f,o,time,loc,sit,mdvar){const P=itmPath(p,htx,hrx,f,o),V=itmVar(time,loc,sit,P.q.he,P.q.Dh,f,P.q.d,P.R.A,o.clim,mdvar);return{A:V.A+P.Afs,Aref:P.R.A,Afs:P.Afs,mode:P.R.mode,Dh:P.q.Dh,he:P.q.he,warn:P.R.warn,sL:V.sL,sT:V.sTp,Vmed:V.Vmed}}
/* Median loss plus ITM's own spread for this path: location σ and time σ (upper side), combined. */
function itmSpread(r){return Math.sqrt(r.sL*r.sL+r.sT*r.sT)}
/* ---------- main thread only: settings and labels (not sent to workers) ---------- */
const ITM_FNS=[itmDim,itmICCDF,itmFit,itmDeltaH,itmHorizons,itmQuickPfl,itmRough,itmSigH,itmFresnel,itmKnife,itmHgt,itmSmooth,itmDiff,itmLos,itmH0c,itmH0,itmF,itmTropo,itmRef,itmVar,itmPath,itmP2P,itmSpread];
const ITM_GND=[['Average ground',15,.005],['Poor ground (dry, sandy, rocky)',4,.001],['Good ground (wet, farmland)',25,.02],['Fresh water',81,.01],['Sea water',81,5]];
const ITM_CLIM=['','Equatorial','Continental subtropical','Maritime subtropical','Desert','Continental temperate','Maritime temperate, over land','Maritime temperate, over sea'];
const ITM_MODE=['','line-of-sight range','diffraction range','troposcatter range'];
function itmSync(){const g=ITM_GND[+set.itmGnd]||ITM_GND[0],c=+set.itmClim;ITMO={clim:c>=1&&c<=7?c:6,N0:301,pol:+set.itmPol===0?0:1,eps:g[1],sig:g[2],md:3,v:+set.itmVar===1}}
function itmKey(){return[ITMO.clim,ITMO.pol,ITMO.eps,ITMO.sig,ITMO.v?1:0].join('/')}
function itmDesc(){return`${ITM_CLIM[ITMO.clim]} climate, ${(ITM_GND[+set.itmGnd]||ITM_GND[0])[0].toLowerCase()} (ε ${ITMO.eps}, σ ${ITMO.sig} S/m), ${ITMO.pol?'vertical':'horizontal'} polarisation, surface refractivity ${ITMO.N0} N-units, median (50% time, location and situation)`}
function itmSgTxt(S){let lo=1e9,hi=0;for(let i=0;i<S.length;i++){const v=S[i];if(v>0){if(v<lo)lo=v;if(v>hi)hi=v}}return hi?(hi-lo<.1?lo.toFixed(1):`${lo.toFixed(1)}–${hi.toFixed(1)}`):'—'}
function itmShow(){const b=document.getElementById('itmset');if(!b)return;b.hidden=set.model!=='itm';const n=document.getElementById('itmnote');if(n)n.textContent=+set.itmVar===1?"Each path gets its own spread from ITM: wider over rough ground and long paths, narrower over flat, short ones. The σ box below is not used while this is on.":"Paths use ITM's median loss. The chance of success uses the planner's σ, as with the other models."}
