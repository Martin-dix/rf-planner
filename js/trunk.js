/* RF coverage planner: Trunk links: checks every trunk link and finds the lowest masts (up to the trunk mast limit) that make it work. */
/* ---------- trunk links ---------- */
// Smallest first-Fresnel-zone clearance along the path, as a fraction of the zone radius (0.6 = the usual 60% rule).
function fresMin(A,B,hA,hB){const dx=B.x-A.x,dy=B.y-A.y,D=Math.max(30,Math.hypot(dx,dy)),Dk=D/1000,ae=6371*set.k,lam=299.792458/A.f,n=Math.max(20,Math.ceil(D/STEP)),ha=el(A.x,A.y)+hA,hb=el(B.x,B.y)+hB;let r=Infinity,at=0;
for(let i=1;i<n;i++){const t=i/n,d=t*Dk,gc=el(A.x+dx*t,A.y+dy*t)+500*d*(Dk-d)/ae,los=ha+(hb-ha)*t,d1=t*D,F=Math.sqrt(lam*d1*(D-d1)/D),q=(los-gc)/F;if(q<r){r=q;at=t}}return{r,at,D}}
// How a link performs with masts hA and hB.
function tlinkEval(A,B,hA,hB){const m=linkM({...A,h:hA},{...B,h:hB}),p=prob(m,A.f),fz=fresMin(A,B,hA,hB);return{hA,hB,m,p,fz:fz.r,at:fz.at,good:p*100>=set.pGood,clear:fz.r>=.6}}
// Every pair of trunk radios at different friendly stations on the same net and frequency.
function trunkLinks(){const E=ents(e=>e.band==='trunk'&&fr(e.site)),L=[];for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const A=E[i],B=E[j];if(A.site===B.site||A.net!==B.net||Math.abs(A.f-B.f)>=.0125)continue;L.push({A,B})}return L}
const MAST_MIN=2,MAST_STEP=.5;
// Lowest masts (smallest taller mast first, then smallest total) that make the link good with 60% Fresnel clearance;
// failing that, good only. Returns null if nothing up to max works.
function mastFind(A,B,max){const hs=[];for(let h=MAST_MIN;h<=max+1e-9;h+=MAST_STEP)hs.push(+h.toFixed(1));if(!hs.length)return null;
const search=need=>{for(const top of hs){const c=[];for(const h of hs){if(h>top)break;c.push([top,h]);if(h!==top)c.push([h,top])}c.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1]));for(const[hA,hB]of c){const ev=tlinkEval(A,B,hA,hB);if(need(ev))return ev}}return null};
const top=tlinkEval(A,B,hs[hs.length-1],hs[hs.length-1]);if(!top.good)return null; // higher masts only help, so if the tallest pair fails, nothing works
const full=top.clear?search(ev=>ev.good&&ev.clear):null;if(full)return{...full,crit:'full'};const g=search(ev=>ev.good);return g?{...g,crit:'good'}:null}
const fzTxt=r=>r<0?'terrain blocks the line of sight':`${Math.round(100*r)}% of Fresnel zone clear`;
// Angle between where a radio points and where it should point, in degrees (0–180).
const offAz=(az,b)=>Math.abs(((az-b)%360+540)%360-180);
