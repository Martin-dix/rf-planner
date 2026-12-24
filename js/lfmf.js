/* RF coverage planner: ground-wave propagation over a smooth earth, for 10 kHz to 30 MHz (Recommendation ITU-R P.368).
   This is a JavaScript port of NTIA's LFMF-SmoothEarth reference implementation (https://github.com/NTIA/LFMF).

   NTIA notice: This software was developed by employees of the National Telecommunications and Information Administration
   (NTIA), an agency of the Federal Government and is provided to you as a public service. Pursuant to Title 17 United States
   Code Section 105, works of NTIA employees are not subject to copyright protection within the United States. To the extent
   that NTIA holds rights in countries other than the United States, it grants the non-exclusive irrevocable and unconditional
   right to print, publish, prepare derivative works and distribute the NTIA software, in any medium, on a royalty-free basis
   throughout the World. NTIA MAKES NO WARRANTY OF ANY KIND, EXPRESS, IMPLIED OR STATUTORY, as to this software or its results.

   Changed 24 December 2026: translated from C++ to JavaScript; only the Airy functions the method uses (Ai, Ai' and Wait's
   w2, w2') are kept; errors return null instead of throwing. Results match the C++ code (see tests/lfmf.test.mjs).
   Ground-wave paths over mixed ground (land and sea) are combined with Millington's method in hf.js, not here. */

/* complex numbers as [re, im] */
const cx_=(r,i)=>[r,i||0],cA=(a,b)=>[a[0]+b[0],a[1]+b[1]],cS=(a,b)=>[a[0]-b[0],a[1]-b[1]],cM=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],
cK=(a,k)=>[a[0]*k,a[1]*k],cD=(a,b)=>{const d=b[0]*b[0]+b[1]*b[1];return[(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d]},cAbs=a=>Math.hypot(a[0],a[1]),
cArg=a=>Math.atan2(a[1],a[0]),cExp=a=>{const e=Math.exp(a[0]);return[e*Math.cos(a[1]),e*Math.sin(a[1])]},
cSqrt=a=>{const r=cAbs(a);if(r===0)return[0,0];const t=Math.sqrt((r+Math.abs(a[0]))/2);return a[0]>=0?[t,a[1]/(2*t)]:[Math.abs(a[1])/(2*t),a[1]<0?-t:t]},
cPowN=(a,n)=>{let r=[1,0];for(let i=0;i<n;i++)r=cM(r,a);return r},cPowR=(a,p)=>{const r=cAbs(a);if(r===0)return[0,0];const m=Math.pow(r,p),t=cArg(a)*p;return[m*Math.cos(t),m*Math.sin(t)]};
const LF_PI=3.1415926535897932384,LF_EPS0=8.854187817e-12,LF_A0=6370,LF_C=299792458.0,LF_ETA=119.9169832*LF_PI;
const lfEq=(A,B,m=2.220446049250313e-16)=>{const d=Math.abs(A-B),l=Math.max(Math.abs(A),Math.abs(B));return d<=l*m};

// Faddeeva function w(z) (TOMS 680, as in the C++).
function lfWofz(z){const FACTOR=1.12837916709551257388,RMAXREAL=0.5E+154,RMAXEXP=708.503061461606,RMAXGONI=3.53711887601422E+15;
const XI=z[0],YI=z[1],XABS=Math.abs(XI),YABS=Math.abs(YI),X=XABS/6.3,Y=YABS/4.4;let U,V,U2=0,V2=0;
if(XABS>RMAXREAL||YABS>RMAXREAL)return[0,0];let QRHO=X*X+Y*Y;const XABSQ=XABS*XABS;let XQUAD=XABSQ-YABS*YABS;const YQUAD=2*XABS*YABS,A=QRHO<0.085264;
if(A){QRHO=(1-0.85*Y)*Math.sqrt(QRHO);const N=Math.round(6+72*QRHO);let J=2*N+1,XSUM=1/J,YSUM=0;
for(let I=N;I>0;I--){J-=2;const XAUX=(XSUM*XQUAD-YSUM*YQUAD)/I;YSUM=(XSUM*YQUAD+YSUM*XQUAD)/I;XSUM=XAUX+1/J}
const U1=-FACTOR*(XSUM*YABS+YSUM*XABS)+1,V1=FACTOR*(XSUM*XABS-YSUM*YABS),DAUX=Math.exp(-XQUAD);U2=DAUX*Math.cos(YQUAD);V2=-DAUX*Math.sin(YQUAD);U=U1*U2-V1*V2;V=U1*V2+V1*U2}
else{let H,H2=0,KAPN,NU;if(QRHO>1){H=0;KAPN=0;QRHO=Math.sqrt(QRHO);NU=Math.trunc(3+1442/(26*QRHO+77))}else{QRHO=(1-Y)*Math.sqrt(1-QRHO);H=1.88*QRHO;H2=2*H;KAPN=Math.round(7+34*QRHO);NU=Math.round(16+26*QRHO)}
const B=H>0;let QLAMBDA=B?Math.pow(H2,KAPN):0,RX=0,RY=0,SX=0,SY=0;
for(let N=NU;N>=0;N--){const NP1=N+1;let TX=YABS+H+NP1*RX,TY=XABS-NP1*RY;const CC=0.5/(TX*TX+TY*TY);RX=CC*TX;RY=CC*TY;if(B&&N<=KAPN){TX=QLAMBDA+SX;SX=RX*TX-RY*SY;SY=RY*TX+RX*SY;QLAMBDA/=H2}}
if(lfEq(H,0)){U=FACTOR*RX;V=FACTOR*RY}else{U=FACTOR*SX;V=FACTOR*SY}if(lfEq(YABS,0))U=Math.exp(-XABS*XABS)}
if(YI<0){if(A){U2*=2;V2*=2}else{XQUAD=-XQUAD;if(YQUAD>RMAXGONI||XQUAD>RMAXEXP)return[0,0];const W1=2*Math.exp(XQUAD);U2=W1*Math.cos(YQUAD);V2=-W1*Math.sin(YQUAD)}U=U2-U;V=V2-V;if(XI>0)V=-V}
else if(XI<0)V=-V;return[U,V]}

/* Airy functions: Ai and Ai' (kind 'ai'), and Wait's w2 and w2' (kind 'w'), by Taylor series about tabulated centres or asymptotic series. */
const LF_NQTT=[1,3,7,12,17,23,29,35,41,47,53,59,64,68,71];
const LF_ASV=[[0.5989251E+5,-0.6133571E+5],[0.9207207E+4,-0.9446355E+4],[0.1533169E+4,-0.1576357E+4],[0.2784651E+3,-0.2870332E+3],[0.5562279E+2,-0.5750830E+2],[0.1234157E+2,-0.1280729E+2],[0.3079453E+1,-0.3210494E+1],[0.8776670E+0,-0.9204800E+0],[0.2915914E+0,-0.3082538E+0],[0.1160991E+0,-0.1241059E+0],[0.5764919E-1,-0.6266216E-1],[0.3799306E-1,-0.4246283E-1],[0.3713349E-1,-0.4388503E-1],[0.6944444E-1,-0.9722222E-1],[0.1000000E+1,0.1000000E+1]];
const LF_AV=[[-3.2914520e-001,0],[-2.6780040e+000,1.4774590e+000],[3.5076100e-001,0],[2.4122260e+000,6.9865120e-001],[3.3635530e+001,-3.4600960e+000],[3.4449740e+002,-3.3690890e+002],[-7.0265530e-002,0],[-5.4818220e-001,-1.9207370e+000],[-1.3383400e+001,-1.6022590e+001],[-2.2967800e+002,-3.2072450e+001],[-1.8040780e+003,2.1917680e+003],[-3.7881430e-001,0],[-1.3491840e+000,8.4969080e-001],[-6.0453340e+000,1.0623180e+001],[3.1169620e+001,9.8813520e+001],[9.8925350e+002,1.3905290e+002],[2.2740740e-001,0],[7.1857400e-001,9.7809090e-001],[6.0621090e+000,2.7203010e+000],[3.6307080e+001,-2.0961360e+001],[-6.7139790e+001,-3.0904640e+002],[-2.8001650e+003,4.6649370e+002],[5.3556090e-001,0],[9.2407370e-001,-1.9106560e-001],[1.8716190e+000,-2.5743310e+000],[-7.2188440e+000,-1.2924200e+001],[-8.1787380e+001,3.2087010e+001],[2.9933950e+002,5.6922180e+002],[3.5502810e-001,0],[3.1203440e-001,-3.8845390e-001],[-5.2840000e-001,-1.0976410e+000],[-4.2009350e+000,1.1940150e+000],[7.1858830e+000,1.9600910e+001],[1.0129120e+002,-7.5951230e+001],[1.3529240e-001,0],[3.2618480e-002,-1.7084870e-001],[-3.4215380e-001,-8.9067650e-002],[-1.4509640e-001,1.0328020e+000],[4.1001970e+000,-6.8936910e-001],[-1.3030120e+001,-1.6910540e+001],[3.4924130e-002,0],[-8.4464730e-003,-4.2045150e-002],[-6.9313270e-002,3.5364800e-002],[1.5227620e-001,1.2848450e-001],[1.0681370e-001,-6.7766150e-001],[-2.6193430e+000,1.5699860e+000],[6.5911390e-003,0],[-3.9443990e-003,-6.8060110e-003],[-5.9820130e-003,1.1799010e-002],[2.9922500e-002,-5.9772930e-003],[-7.7464130e-002,-5.2292400e-002],[1.1276590e-001,3.5112440e-001],[9.5156390e-004,0],[-8.0843000e-004,-7.6590130e-004],[1.6147820e-004,1.7661760e-003],[2.0138720e-003,-3.1976720e-003],[-9.5086780e-003,4.5377830e-003],[3.7560190e-002,5.7361920e-004],[1.0834440e-004,0],[-1.0968610e-004,-5.9902330e-005],[1.0778190e-004,1.5771600e-004],[-6.8980940e-005,-3.7626460e-004],[-1.6166130e-004,9.7457770e-004],[9.9476940e-006,0],[-1.0956820e-005,-2.9508800e-006],[1.4709070e-005,8.1042090e-006],[-2.4446020e-005,-2.0638140e-005],[7.4921290e-007,0],[-8.4619070e-007,-3.6807340e-008],[1.2183960e-006,8.3589200e-008]];
const LF_APV=[[3.4593550e-001,0],[4.1708880e+000,6.2414440e+000],[3.2719280e-001,0],[1.0828740e+000,-5.4928300e+000],[-2.3363520e+001,-7.4901850e+001],[-1.0264880e+003,-5.6707940e+002],[-7.9062860e-001,0],[-3.8085830e+000,1.5129610e+000],[-2.6086380e+001,3.5540710e+001],[1.0761840e+002,5.1239940e+002],[6.6597800e+003,1.8096190e+003],[3.1458380e-001,0],[1.8715430e+000,2.0544840e+000],[2.2591740e+001,4.8563000e+000],[1.6163000e+002,-1.4335600e+002],[-8.0047160e+002,-2.1527450e+003],[6.1825900e-001,0],[1.3019600e+000,-1.2290770e+000],[1.5036120e-001,-1.1008090e+001],[-7.0116800e+001,-4.0480820e+001],[-4.8317170e+002,4.9692760e+002],[4.8970660e+003,4.8627290e+003],[-1.0160570e-002,0],[-5.4826640e-001,-7.1365290e-001],[-4.6749130e+000,-1.1924250e-001],[-1.0536400e+001,2.4943710e+001],[1.6333770e+002,9.0394910e+001],[5.6449460e+002,-1.4248320e+003],[-2.5881940e-001,0],[-4.8620750e-001,1.5689920e-001],[-4.7348130e-001,1.7093440e+000],[7.0373840e+000,3.6281820e+000],[1.7739590e+001,-4.0360420e+001],[-2.9791510e+002,-3.8408890e+001],[-1.5914740e-001,0],[-1.1340420e-001,1.9730500e-001],[4.0126210e-001,3.9223000e-001],[1.3348650e+000,-1.4377270e+000],[-7.9022490e+000,-4.2063640e+000],[-1.3892750e+000,5.1229420e+001],[-5.3090380e-002,0],[-1.6832970e-003,6.8366970e-002],[1.3789400e-001,-1.1613800e-002],[-1.4713730e-001,-3.7151990e-001],[-1.0070200e+000,1.1591350e+000],[7.5045050e+000,4.6913120e-001],[-1.1912980e-002,0],[5.1468570e-003,1.3660890e-002],[1.8309710e-002,-1.8808590e-002],[-6.4461590e-002,-1.3611790e-002],[1.0516240e-001,1.9313050e-001],[2.0520050e-001,-9.1772620e-001],[-1.9586410e-003,0],[1.4695650e-003,1.8086380e-003],[5.9709950e-004,-3.8332700e-003],[-6.8910890e-003,5.4467430e-003],[2.6167930e-002,-8.4092000e-004],[-8.8284470e-002,-4.6475310e-002],[-2.4741390e-004,0],[2.3707840e-004,1.6461110e-004],[-1.7465570e-004,-4.2026780e-004],[-1.0394520e-004,9.4761840e-004],[1.3004110e-003,-2.2446660e-003],[-2.4765200e-005,0],[2.6714870e-005,9.8691570e-006],[-3.3539770e-005,-2.7113280e-005],[4.9197840e-005,6.9349090e-005],[-2.0081510e-006,0],[2.2671240e-006,2.7848510e-007],[-3.2692130e-006,-7.3943490e-007]];
// kind: 'ai' (Ai), 'aid' (Ai'), 'w' (Wait's w2, the C++ WONE with WAIT scaling) or 'wd' (its derivative).
function lfAiry(Z,kind){const der=kind==='aid'||kind==='wd',di=der?1:0,w=kind==='w'||kind==='wd';
let U=w?[Math.cos(-2*LF_PI/3),Math.sin(-2*LF_PI/3)]:[1,0],ZU=cM(Z,U),refl=false;if(ZU[1]<=0){refl=true;ZU=[ZU[0],-ZU[1]]}
const A=[[0,0],[0,0]];let N=0,NQ8=0;
if(ZU[0]>=-6.5&&ZU[0]<=7.5&&ZU[1]<=6.35){const re=Math.trunc(ZU[0]+Math.sign(ZU[0]||1)*0.5),ie=Math.trunc(Math.sin(LF_PI/3)*(ZU[1]+0.5));N=LF_NQTT[re+6]+ie;if(N>=70)return null;NQ8=LF_NQTT[re+7];
if(N<NQ8){const CoE=[re,ie/Math.sin(LF_PI/3)];ZU=cS(ZU,CoE);const Ai=LF_AV[N-1],Aip=LF_APV[N-1];
let B1=Ai,B3=cM(cM(B1,CoE),ZU);A[1]=Aip;let B2=cM(A[1],ZU),B0;A[0]=cA(B2,B1);A[1]=cA(A[1],B3);let AN=1;
for(let cnt=0;cnt<3;cnt++){do{AN+=1;B3=cK(cM(B3,ZU),1/AN);A[0]=cA(B3,A[0]);B0=B1;B1=B2;B2=B3;B3=cK(cM(cA(cM(CoE,B1),cM(ZU,B0)),ZU),1/AN);A[1]=cA(B3,A[1])}
while(cAbs(B2)>0.5E-7*cAbs(A[0])||cAbs(B3)>0.5E-7*cAbs(A[1]))}}}
if(ZU[0]<-6.5||ZU[0]>7.5||ZU[1]>6.35||N>=NQ8||(lfEq(Z[0],0)&&lfEq(Z[1],0))){const ZA=cSqrt(ZU),ZT=cK(cM(ZU,ZA),2/3);
let s1=[0,0];for(let i=0;i<14;i++)s1=cD(cA([(i%2?-1:1)*LF_ASV[i][di],0],s1),ZT);s1=cA([LF_ASV[14][di],0],s1);
let s2=[0,0];if(Math.abs(cArg(ZU))>LF_PI/3){for(let i=0;i<14;i++)s2=cD(cA([LF_ASV[i][di],0],s2),ZT);s2=cA([LF_ASV[14][di],0],s2)}
const ZB=der?cK(cSqrt(ZA),-1):cD([1,0],cSqrt(ZA)),eZ=cExp(ZT),sp=Math.sqrt(LF_PI),ZB1=cD(ZB,cK(eZ,2*sp)),ZB2=cK(cM(ZB,eZ),1/(2*sp)),iZ=cM([0,1],cM(ZB2,s2));
A[di]=der?cS(cM(ZB1,s1),iZ):cA(cM(ZB1,s1),iZ)}
let Ai=A[di];if(refl)Ai=[Ai[0],-Ai[1]];
if(w)U=der?[-Math.sqrt(3*LF_PI),-Math.sqrt(LF_PI)]:[Math.sqrt(3*LF_PI),-Math.sqrt(LF_PI)];else U=[1,0];return cM(Ai,U)}

// The i-th root of w2'(t) − q·w2(t) = 0, by Newton's method from an asymptotic start (C++ WiRoot, WONE with WAIT scaling).
const LF_AKP=[-1.0187929716,-3.2481975822,-4.8200992112,-6.1633073556,-7.3721772550,-8.4884867340,-9.5354490524,-10.5276603970,-11.4750666335,-12.3847883718,-13.2636395229],
LF_AK=[-2.3381074105,-4.0879494441,-5.5205698281,-6.7867080901,-7.9441335871,-9.0226508533,-10.0401743416,-11.0085243037,-11.9360255632,-12.8287867529,-13.6914890352];
function lfRoot(i,q){const ph=[Math.cos(2*LF_PI/3),Math.sin(2*LF_PI/3)];let ti,tt;
if(Math.pow(cAbs(q),3)<=4*(i-1)+3){if(i<=10)tt=LF_AKP[i-1];else{const t=3/8*LF_PI*(4*(i-1)+1);tt=-Math.pow(t,2/3)*(1-7/48*Math.pow(t,-2)+35/288*Math.pow(t,-4))}ti=cK(ph,tt);ti=cA(ti,cD(q,ti))}
else{if(i<=10)tt=LF_AK[i-1];else{const t=3/8*LF_PI*(4*(i-1)+3);tt=-Math.pow(t,2/3)*(1+5/48*Math.pow(t,-2)-5/36*Math.pow(t,-4))}ti=cK(ph,tt);ti=cA(ti,cD([1,0],q))}
let cnt=0,A;do{const Wi=lfAiry(ti,'w'),DWi=lfAiry(ti,'wd');if(!Wi||!DWi)return null;A=cD(cS(DWi,cM(q,Wi)),cS(cM(ti,Wi),cM(q,DWi)));ti=cS(ti,A);cnt++;const r=cD(A,ti);if(!(Math.abs(r[0])+Math.abs(r[1])>0.5e-6))break}while(cnt<=25);
return cnt>25?null:ti}

// Short distances: flat-earth attenuation with a curvature correction. Returns the ground-wave factor (relative to 1).
function lfFlat(delta,q,h1,h2,d,k,ae){const j=[0,1],sp=Math.sqrt(LF_PI),qi=cK(cM([-0.5,0.5],delta),Math.sqrt(k*d)),p=cM(qi,qi),p2=cM(p,p),q3=cPowN(q,3),q6=cPowN(q,6),q9=cPowN(q,9);let f;
if(cAbs(q)>0.1){const F=cA([1,0],cM(cK(cM(j,qi),sp),lfWofz(qi))),sq=cSqrt(cK(p,LF_PI));
f=cA(F,cD(cS(cS([1,0],cM(j,sq)),cM(cA([1,0],cK(p,2)),F)),cK(q3,4)));
f=cA(f,cD(cA(cA(cS(cS([1,0],cM(cM(j,sq),cS([1,0],p))),cK(p,2)),cK(p2,5/6)),cM(cS(cK(p2,.5),[1,0]),F)),cK(q6,4)))}
else{const iq3=cD([1,0],q3),iq6=cD([1,0],q6),iq9=cD([1,0],q9),jsp=[0,sp],m=(a,b)=>cM(a,b),one=[1,0];
const A=[[1,0],[0,-sp],[-2,0],m(jsp,cA(one,cK(iq3,1/4))),cK(cA(one,cK(iq3,1/2)),4/3),cK(m(jsp,cA(one,cK(iq3,3/4))),-1/4),cK(cA(cA(one,iq3),cK(iq6,7/32)),-8/15),
cK(m(jsp,cA(cA(one,cK(iq3,5/4)),cK(iq6,27/32))),1/6),cK(cA(cA(one,cK(iq3,3/2)),cK(iq6,27/32)),16/105),cK(m(jsp,cA(cA(cA(one,cK(iq3,7/4)),cK(iq6,5/4)),cK(iq9,21/64))),-1/24)];
const x=d/ae*Math.pow(k*ae/2,1/3),base=cK(cM(cExp([0,LF_PI/4]),q),Math.sqrt(x));f=[0,0];let pw=[1,0];for(let ii=0;ii<10;ii++){f=cA(f,cM(A[ii],pw));pw=cM(pw,base)}}
return cAbs(cM(cM(f,cA([1,0],cK(cM(j,delta),k*h2))),cA([1,0],cK(cM(j,delta),k*h1))))}
// Longer distances: the residue series over a spherical earth.
function lfResidue(k,h1,h2,nu,th,q){const yH=k*h2/nu,yL=k*h1/nu,x=nu*th,qq=cM(q,q);let GW=[0,0];
for(let i=0;i<200;i++){const T=lfRoot(i+1,q);if(!T)return null;const W1=lfAiry(T,'w');if(!W1)return null;let W;
if(h1>0){const a=lfAiry(cS(T,[yL,0]),'w');if(!a)return null;W=cD(a,W1);if(h2>0){const b=lfAiry(cS(T,[yH,0]),'w');if(!b)return null;W=cM(W,cD(b,W1))}}
else if(h2>0){const b=lfAiry(cS(T,[yH,0]),'w');if(!b)return null;W=cD(b,W1)}else W=[1,0];
W=cD(W,cS(T,qq));const G=cM(W,cExp(cM([0,-x],T)));GW=cA(GW,G);
if(i){const g2=cM(GW,GW);if(lfEq(Math.abs(g2[0])+Math.abs(g2[1]),0,0.9))return 0;const r=cD(G,GW);if(Math.abs(r[0])+Math.abs(r[1])<0.0005)break}}
return cAbs(cK(cM([Math.sqrt(LF_PI/2),-Math.sqrt(LF_PI/2)],GW),Math.sqrt(x)))}
// Basic transmission loss (dB) of the ground wave. Heights in m (0–50), f in MHz (0.01–30), d in km, eps relative
// permittivity, sigma conductivity (S/m), pol 0 horizontal or 1 vertical, Ns surface refractivity. Null where out of range.
function lfmf(htx,hrx,f,d,eps,sig,pol,Ns){Ns=Ns||315;if(!((pol===0||pol===1)&&htx>=0&&htx<=50&&hrx>=0&&hrx<=50&&f>=0.01&&f<=30&&d>=0.001&&d<=10000&&eps>=1&&sig>0&&Ns>=250&&Ns<=400))return null;
const fh=f*1e6,lam=LF_C/fh,h1=Math.min(htx,hrx)/1000,h2=Math.max(htx,hrx)/1000,ae=LF_A0/(1-0.04665*Math.exp(0.005577*Ns)),th=d/ae,k=2*LF_PI*1000/lam,nu=Math.cbrt(ae*k/2),
eta=[eps,-sig/(LF_EPS0*2*LF_PI*fh)];let delta=cSqrt(cS(eta,[1,0]));if(pol===1)delta=cD(delta,eta);const q=cM(cK([0,1],-nu),delta);
let E=d<80/Math.cbrt(f)?lfFlat(delta,q,h1,h2,d,k,ae):lfResidue(k,h1,h2,nu,th,q);if(E==null)return null;
const G=Math.pow(10,4.77/10),E0=Math.sqrt(LF_ETA*G/(4*LF_PI))/d;E*=E0;
return 10*Math.log10(G)+10*Math.log10(LF_ETA*4*LF_PI)+20*Math.log10(fh)-20*Math.log10(E/1000)-20*Math.log10(LF_C)}
