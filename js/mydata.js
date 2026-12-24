/* RF coverage planner: "Use only my data" (Data › Your own map data), and ground with no height data.
   With the switch on, the planner asks for nothing outside its own site. Each online feature checks MYDATA and says it is off,
   and as a backstop a Content-Security-Policy makes the browser itself refuse any request that leaves the site: index.html
   adds it before anything loads, and myDataSet adds it when the switch is turned on. The switch is kept on this device, not in plans. */
const MYDATA_KEY='rfplanner.mydata';
let MYDATA=(()=>{try{return localStorage.getItem(MYDATA_KEY)==='1'}catch(e){return false}})();
function myDataSet(on){try{on?localStorage.setItem(MYDATA_KEY,'1'):localStorage.removeItem(MYDATA_KEY)}catch(e){}if(!on)return;MYDATA=true;
const m=document.createElement('meta');m.httpEquiv='Content-Security-Policy';m.content="default-src 'self' blob: data: 'unsafe-inline' 'wasm-unsafe-eval'";document.head.appendChild(m)}
// Can this base map be used? Online ones can't be while the switch is on.
const layerOk=k=>!MYDATA||k==='imp'||k==='shade'||k==='lc';

/* ---------- ground with no height data ---------- */
// 1 for each terrain grid point with no height, or null when there are none. Those points hold the nearest known height.
let elevMiss=null,missC=null;
const missAt=(x,y)=>!!elevMiss&&elevMiss[Math.min(T-1,Math.max(0,y/CS|0))*T+Math.min(T-1,Math.max(0,x/CS|0))]===1;
const missCell=i=>!!elevMiss&&missAt((i%R+.5)*RCS,((i/R|0)+.5)*RCS);
function missFrac(){if(!elevMiss)return 0;let n=0;for(let k=0;k<elevMiss.length;k++)n+=elevMiss[k];return n/elevMiss.length}
const missPc=()=>{const v=100*missFrac();return v<1?'under 1%':Math.round(v)+'%'};
// The hatching, made once each time the terrain changes.
function missMake(){missC=null;if(!elevMiss)return;const c=document.createElement('canvas');c.width=c.height=T;const g=c.getContext('2d'),im=g.createImageData(T,T),d=im.data;
for(let k=0;k<T*T;k++)if(elevMiss[k]){const s=(k%T+(k/T|0))%14<4;d[k*4]=d[k*4+1]=d[k*4+2]=s?60:190;d[k*4+3]=s?210:150}g.putImageData(im,0,0);missC=c}
function missDraw(){if(missC)cx.drawImage(missC,VX/CS,VY/CS,W/VS/CS,H/VS/CS,0,0,W,H)}
const missWarn=()=>elevMiss?`<p class="note warn">No height data for ${missPc()} of the area (hatched on the map). Coverage is left blank there, and links that cross it are not reliable.</p>`:'';
// How much of a path crosses ground with no height data.
function missPath(c){if(!elevMiss)return'';const n=c.pts.filter(p=>missAt(p.x,p.y)).length;return n?`<p class="note warn">${Math.max(1,Math.round(100*n/c.pts.length))}% of this path has no height data. The profile there uses the nearest known height, so don't rely on this result.</p>`:''}
// Where the heights and land cover came from, for the path report and plan summary.
function elevSrcTxt(){const aws='AWS Terrain Tiles (mostly SRTM-derived)',u=typeof impUsed==='object'?impUsed.dem:0;return!u?aws:elevMiss?`your own elevation data (none for ${missPc()} of the area)`:u<.999&&!MYDATA?`your own elevation data for ${Math.round(100*u)}% of the area and ${aws} for the rest`:'your own elevation data'}
const lcSrcTxt=()=>/your data/.test(lcSrc)?lcSrc.replace('your data','your own clutter data'):lcSrc||'ESA WorldCover 2021';
