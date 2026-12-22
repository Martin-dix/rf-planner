/* RF coverage planner: Geography: area projection, OS National Grid, UTM/MGRS, grid references, base-map tiles and grid lines. */
/* ---------- geography: area, projections, grids ---------- */
const DEG=Math.PI/180;
let AO={lat:51.22,lon:-1.85,name:'Salisbury Plain'},terrainReady=false,terrErr='';
const mLat=p=>111132.954-559.822*Math.cos(2*p*DEG)+1.175*Math.cos(4*p*DEG),mLon=p=>111412.84*Math.cos(p*DEG)-93.5*Math.cos(3*p*DEG);
function ll2xy(lat,lon){return[(lon-AO.lon)*mLon(lat)+AREA/2,(AO.lat-lat)*mLat(AO.lat)+AREA/2]}
function xy2ll(x,y){const lat=AO.lat-(y-AREA/2)/mLat(AO.lat);return[lat,AO.lon+(x-AREA/2)/mLon(lat)]}
const t2lon=(x,z)=>x/2**z*360-180,t2lat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))/DEG;
const lon2t=(lon,z)=>(lon+180)/360*2**z,lat2t=(lat,z)=>(1-Math.log(Math.tan(lat*DEG)+1/Math.cos(lat*DEG))/Math.PI)/2*2**z;
/* OS National Grid (OSGB36) via Helmert, ~5 m */
function ell2cart(lat,lon,a,b){const e2=1-b*b/(a*a),p=lat*DEG,l=lon*DEG,s=Math.sin(p),nu=a/Math.sqrt(1-e2*s*s);return[nu*Math.cos(p)*Math.cos(l),nu*Math.cos(p)*Math.sin(l),nu*(1-e2)*s]}
function cart2ell(x,y,z,a,b){const e2=1-b*b/(a*a),p=Math.hypot(x,y);let f=Math.atan2(z,p*(1-e2));for(let i=0;i<8;i++){const s=Math.sin(f),nu=a/Math.sqrt(1-e2*s*s);f=Math.atan2(z+e2*nu*s,p)}return[f/DEG,Math.atan2(y,x)/DEG]}
function helm(c,k){const tx=-446.448*k,ty=125.157*k,tz=-542.060*k,s=20.4894e-6*k,rx=-.1502/3600*DEG*k,ry=-.2470/3600*DEG*k,rz=-.8421/3600*DEG*k,[x,y,z]=c;return[tx+(1+s)*x-rz*y+ry*z,ty+rz*x+(1+s)*y-rx*z,tz-ry*x+rx*y+(1+s)*z]}
const AIRY=[6377563.396,6356256.909],WGS=[6378137,6356752.3142],F0=.9996012717,P0=49*DEG,L0=-2*DEG,E0=4e5,N0=-1e5;
function merid(p){const[a,b]=AIRY,n=(a-b)/(a+b),n2=n*n,n3=n2*n,d=p-P0,s=p+P0;return b*F0*((1+n+1.25*n2+1.25*n3)*d-(3*n+3*n2+2.625*n3)*Math.sin(d)*Math.cos(s)+(1.875*n2+1.875*n3)*Math.sin(2*d)*Math.cos(2*s)-35/24*n3*Math.sin(3*d)*Math.cos(3*s))}
function wgs2bng(lat,lon){const[la,lo]=cart2ell(...helm(ell2cart(lat,lon,...WGS),1),...AIRY),[a,b]=AIRY,e2=1-b*b/(a*a),p=la*DEG,l=lo*DEG,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),nu=a*F0/Math.sqrt(1-e2*s*s),rho=a*F0*(1-e2)/Math.pow(1-e2*s*s,1.5),et=nu/rho-1,dl=l-L0;
const I=merid(p)+N0,II=nu/2*s*c,III=nu/24*s*c**3*(5-t*t+9*et),IIIA=nu/720*s*c**5*(61-58*t*t+t**4),IV=nu*c,V=nu/6*c**3*(nu/rho-t*t),VI=nu/120*c**5*(5-18*t*t+t**4+14*et-58*t*t*et);
return[E0+IV*dl+V*dl**3+VI*dl**5,I+II*dl**2+III*dl**4+IIIA*dl**6]}
function bng2wgs(E,N){const[a,b]=AIRY,e2=1-b*b/(a*a);let p=P0,M=0;do{p=(N-N0-M)/(a*F0)+p;M=merid(p)}while(Math.abs(N-N0-M)>1e-5);
const s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),nu=a*F0/Math.sqrt(1-e2*s*s),rho=a*F0*(1-e2)/Math.pow(1-e2*s*s,1.5),et=nu/rho-1,sc=1/c,dE=E-E0;
const VII=t/(2*rho*nu),VIII=t/(24*rho*nu**3)*(5+3*t*t+et-9*t*t*et),IX=t/(720*rho*nu**5)*(61+90*t*t+45*t**4),X=sc/nu,XI=sc/(6*nu**3)*(nu/rho+2*t*t),XII=sc/(120*nu**5)*(5+28*t*t+24*t**4),XIIA=sc/(5040*nu**7)*(61+662*t*t+1320*t**4+720*t**6);
const la=(p-VII*dE**2+VIII*dE**4-IX*dE**6)/DEG,lo=(L0+X*dE-XI*dE**3+XII*dE**5-XIIA*dE**7)/DEG;return cart2ell(...helm(ell2cart(la,lo,...AIRY),-1),...WGS)}
function bngRef(E,N,dig=5){const e=Math.floor(E/1e5),n=Math.floor(N/1e5);if(e<0||e>6||n<0||n>12)return null;let l1=(19-n)-(19-n)%5+Math.floor((e+10)/5),l2=(19-n)*5%25+e%5;if(l1>7)l1++;if(l2>7)l2++;const d=10**(5-dig),f=v=>String(Math.floor((v%1e5)/d)).padStart(dig,'0');return String.fromCharCode(65+l1,65+l2)+' '+f(E)+' '+f(N)}
function parseBNG(s){const m=s.toUpperCase().replace(/\s+/g,' ').trim().match(/^([HNOST][A-HJ-Z])\s?(\d+)(?:\s(\d+))?$/);if(!m)return null;let d=m[3]!==undefined?[m[2],m[3]]:[m[2].slice(0,m[2].length/2),m[2].slice(m[2].length/2)];if(d[0].length!==d[1].length||!d[0].length||d[0].length>5)return null;
let l1=m[1].charCodeAt(0)-65,l2=m[1].charCodeAt(1)-65;if(l1>7)l1--;if(l2>7)l2--;const e100=((l1-2)%5)*5+l2%5,n100=(19-Math.floor(l1/5)*5)-Math.floor(l2/5),k=10**(5-d[0].length);return bng2wgs(e100*1e5+(+d[0]+.5)*k,n100*1e5+(+d[1]+.5)*k)}
/* UTM / MGRS (WGS84) */
const UA=6378137,UF=1/298.257223563,UE2=UF*(2-UF),UEP=UE2/(1-UE2),K0=.9996;
function ll2utm(lat,lon,zone){zone=zone||Math.floor((lon+180)/6)+1;const l0=((zone-1)*6-177)*DEG,p=lat*DEG,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),N=UA/Math.sqrt(1-UE2*s*s),T=t*t,C=UEP*c*c,A=c*(lon*DEG-l0),e=UE2;
const M=UA*((1-e/4-3*e*e/64-5*e**3/256)*p-(3*e/8+3*e*e/32+45*e**3/1024)*Math.sin(2*p)+(15*e*e/256+45*e**3/1024)*Math.sin(4*p)-35*e**3/3072*Math.sin(6*p));
const E=K0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*UEP)*A**5/120)+5e5;let Nn=K0*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*UEP)*A**6/720));if(lat<0)Nn+=1e7;return{zone,E,N:Nn}}
function utm2ll(zone,E,N,south){const x=E-5e5,y=south?N-1e7:N,e=UE2,mu=y/K0/(UA*(1-e/4-3*e*e/64-5*e**3/256)),e1=(1-Math.sqrt(1-e))/(1+Math.sqrt(1-e));
const p1=mu+(1.5*e1-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+151*e1**3/96*Math.sin(6*mu)+1097*e1**4/512*Math.sin(8*mu),s=Math.sin(p1),c=Math.cos(p1),t=Math.tan(p1);
const N1=UA/Math.sqrt(1-e*s*s),T1=t*t,C1=UEP*c*c,R1=UA*(1-e)/Math.pow(1-e*s*s,1.5),D=x/(N1*K0);
const lat=p1-(N1*t/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*UEP)*D**4/24+(61+90*T1+298*C1+45*T1*T1-252*UEP-3*C1*C1)*D**6/720),lon=((zone-1)*6-177)*DEG+(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1*C1+8*UEP+24*T1*T1)*D**5/120)/c;return[lat/DEG,lon/DEG]}
const BANDL='CDEFGHJKLMNPQRSTUVWX',COLS=['ABCDEFGH','JKLMNPQR','STUVWXYZ'],ROWS='ABCDEFGHJKLMNPQRSTUV';
function mgrs(lat,lon){const u=ll2utm(lat,lon),b=BANDL[Math.max(0,Math.min(19,Math.floor((lat+80)/8)))],c=COLS[(u.zone-1)%3][Math.floor(u.E/1e5)-1],r=ROWS[(Math.floor(u.N/1e5)+(u.zone%2?0:5))%20],f=v=>String(Math.floor(v%1e5)).padStart(5,'0');return `${u.zone}${b} ${c}${r} ${f(u.E)} ${f(u.N)}`}
function parseMGRS(s){const m=s.toUpperCase().replace(/\s+/g,'').match(/^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/);if(!m||m[5].length%2)return null;const z=+m[1],h=m[5].length/2,k=h?10**(5-h):1e5;
const e100=COLS[(z-1)%3].indexOf(m[3])+1,n100=(ROWS.indexOf(m[4])-(z%2?0:5)+20)%20;if(e100<1)return null;const E=e100*1e5+(h?(+m[5].slice(0,h)+.5)*k:5e4),south=m[2]<'N',bl=-80+8*BANDL.indexOf(m[2]);
const nb=ll2utm(bl,(z-1)*6-177,z).N;let N=n100*1e5+(h?(+m[5].slice(h)+.5)*k:5e4);while(N<nb-1e5)N+=2e6;return utm2ll(z,E,N,south)}
function parseLL(s){const m=s.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);if(!m)return null;const a=+m[1],b=+m[2];return Math.abs(a)<=90&&Math.abs(b)<=180?[a,b]:null}
const parseAny=s=>parseLL(s)||parseBNG(s)||parseMGRS(s);
const inGB=(lat,lon)=>lat>49.8&&lat<61&&lon>-8.7&&lon<2.1;
function gridSys(){const m=set.grid==='auto'?(inGB(AO.lat,AO.lon)?'bng':'mgrs'):set.grid;return m}
function gr(x,y){const[lat,lon]=xy2ll(x,y),g=gridSys();if(g==='bng'&&inGB(lat,lon)){const[E,N]=wgs2bng(lat,lon),r=bngRef(E,N);if(r)return r}if(g==='ll')return lat.toFixed(5)+', '+lon.toFixed(5);return mgrs(lat,lon)}
const llTxt=(x,y)=>{const[a,b]=xy2ll(x,y);return a.toFixed(5)+', '+b.toFixed(5)};
/* base maps */
const LAYERS={topo:{n:'Topographic (OpenTopoMap)',url:(z,x,y)=>`https://${'abc'[(x+y)%3]}.tile.opentopomap.org/${z}/${x}/${y}.png`,max:17,att:'Map data © OpenStreetMap contributors, SRTM · Style © OpenTopoMap (CC-BY-SA)'},
osm:{n:'Street (OpenStreetMap)',url:(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`,max:19,att:'© OpenStreetMap contributors'},
sat:{n:'Satellite (Sentinel-2 2016)',url:(z,x,y)=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`,max:15,att:'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)'},
sat24:{n:'Satellite (Sentinel-2 2024, non-commercial use)',url:(z,x,y)=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${z}/${y}/${x}.jpg`,max:15,att:'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)'},
shade:{n:'Terrain shading only',att:''},lc:{n:'Land cover (what the planner uses)',att:''}};
const tiles=new Map();let tileRAF=0;
function tileImg(url){if(url.startsWith('imp:'))return impTile(url);let t=tiles.get(url);if(!t){t={img:new Image(),ok:false,bad:false};t.img.crossOrigin='anonymous';t.img.onload=()=>{t.ok=true;if(!tileRAF)tileRAF=requestAnimationFrame(()=>{tileRAF=0;draw()})};t.img.onerror=()=>{t.bad=true};t.img.src=url;tiles.set(url,t);if(tiles.size>1500)tiles.delete(tiles.keys().next().value)}return t}
function tileSet(z){const L=LAYERS[set.layer];if(!L||!L.url||!layerOk(set.layer))return[];const vw=W/VS,vh=H/VS,c=[[VX,VY],[VX+vw,VY],[VX,VY+vh],[VX+vw,VY+vh]].map(p=>xy2ll(...p)),la=c.map(p=>p[0]),lo=c.map(p=>p[1]);
const x0=Math.floor(lon2t(Math.min(...lo),z)),x1=Math.floor(lon2t(Math.max(...lo),z)),y0=Math.floor(lat2t(Math.max(...la),z)),y1=Math.floor(lat2t(Math.min(...la),z)),o=[];if((x1-x0+1)*(y1-y0+1)>400)return o;for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)o.push({x,y,z,url:L.url(z,x,y)});return o}
function tileZoom(){const L=LAYERS[set.layer],css=VS/(ZO||W/cv.clientWidth);return Math.max(8,Math.min(L.max||17,Math.round(Math.log2(156543.03*Math.cos(AO.lat*DEG)*css))))}
function drawTiles(){const L=LAYERS[set.layer];if(!L||!L.url)return;const z=tileZoom();for(const t of tileSet(z)){const T0=tileImg(t.url);if(!T0.ok)continue;const la0=t2lat(t.y,z),la1=t2lat(t.y+1,z),lo0=t2lon(t.x,z),lo1=t2lon(t.x+1,z),lm=(la0+la1)/2,a=ll2xy(lm,lo0),b=ll2xy(lm,lo1),ya=ll2xy(la0,lo0)[1],yb=ll2xy(la1,lo0)[1];cx.drawImage(T0.img,mx(a[0]),my(ya),(b[0]-a[0])*VS+.6,(yb-ya)*VS+.6)}}
async function preloadTiles(){const z=tileZoom(),ts=tileSet(z).map(t=>tileImg(t.url));const t0=Date.now();while(ts.some(t=>!t.ok&&!t.bad)&&Date.now()-t0<6000)await new Promise(r=>setTimeout(r,150))}
// The grid in use: forward (lat, lon to easting, northing) and inverse, shared by the map grid and the print map's margin figures.
function gridFns(){const g=gridSys();let fwd,inv;
if(g==='bng'&&inGB(AO.lat,AO.lon)){fwd=(a,b)=>wgs2bng(a,b);inv=(E,N)=>bng2wgs(E,N)}else if(g==='ll'){fwd=(a,b)=>[b,a];inv=(E,N)=>[N,E]}else{const zone=Math.floor((AO.lon+180)/6)+1,south=AO.lat<0;fwd=(a,b)=>{const u=ll2utm(a,b,zone);return[u.E,u.N]};inv=(E,N)=>utm2ll(zone,E,N,south)}return{g,fwd,inv}}
function drawGrid(z){const vw=W/VS,vh=H/VS,corn=[[VX,VY],[VX+vw,VY],[VX,VY+vh],[VX+vw,VY+vh]].map(p=>xy2ll(...p)),{g,fwd,inv}=gridFns();
const P=corn.map(c=>fwd(...c)),Es=P.map(p=>p[0]),Ns=P.map(p=>p[1]),e0=Math.min(...Es),e1=Math.max(...Es),n0=Math.min(...Ns),n1=Math.max(...Ns),span=Math.max(e1-e0,n1-n0);
const step=PM_STEP&&g!=='ll'?PM_STEP:g==='ll'?([.01,.02,.05,.1,.2,.5].find(s=>span/s<=12)||1):([1000,2000,5000,10000,20000].find(s=>span/s<=12)||50000),lab=v=>g==='ll'?v.toFixed(2):String(Math.floor(v/1000)%100).padStart(2,'0');
cx.lineWidth=1*z;cx.strokeStyle='rgba(30,60,200,.45)';cx.font=`700 ${10*z}px Barlow,sans-serif`;
for(let E=Math.ceil(e0/step)*step;E<=e1;E+=step){cx.beginPath();for(let k=0;k<=12;k++){const[a,b]=inv(E,n0+(n1-n0)*k/12),[x,y]=ll2xy(a,b);k?cx.lineTo(mx(x),my(y)):cx.moveTo(mx(x),my(y))}cx.stroke();const[a,b]=inv(E,n1),[x]=ll2xy(a,b);if(!PRINTING&&mx(x)>14*z&&mx(x)<W-40*z)halo(lab(E),mx(x)+2*z,11*z,z)}
for(let N=Math.ceil(n0/step)*step;N<=n1;N+=step){cx.beginPath();for(let k=0;k<=12;k++){const[a,b]=inv(e0+(e1-e0)*k/12,N),[x,y]=ll2xy(a,b);k?cx.lineTo(mx(x),my(y)):cx.moveTo(mx(x),my(y))}cx.stroke();const[a,b]=inv(e0,N),[,y]=ll2xy(a,b);if(!PRINTING&&my(y)>18*z&&my(y)<H-30*z)halo(lab(N),2*z,my(y)-3*z,z)}}
function halo(t,x,y,z){cx.save();cx.lineWidth=3*z;cx.strokeStyle='rgba(255,255,255,.85)';cx.strokeText(t,x,y);cx.fillStyle='rgba(20,40,160,.95)';cx.fillText(t,x,y);cx.restore()}
