/* RF coverage planner: Shared constants, band and role definitions, propagation-model descriptions and default settings. */
const T=1000,R=250;let AREA=50000,CS=50,STEP=100,RCS=200;
const elev=new Float32Array(T*T),clut=new Uint8Array(T*T);
const buf=new Float64Array(8192);let MSET='auto';
const cellSl=new Float32Array(R*R),cellCl=new Uint8Array(R*R);
let emin=0,emax=1,tver=0,gen=0;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dBm=w=>10*Math.log10(Math.max(1e-6,w)*1000);
const f1=x=>(x>=0?'+':'')+x.toFixed(1);
const BANDS={vhf:{n:'VHF CNR',f:50,lo:30,hi:87.975,p:50,g:0,s:-116,h:4},hcdr:{n:'HCDR',f:300,lo:225,hi:450,p:20,g:3,s:-100,h:6},tb1:{n:'Trunk Band I',f:300,lo:225,hi:400,p:10,g:13,s:-95,h:15,bw:30},tb3:{n:'Trunk Band III',f:2000,lo:1350,hi:2690,p:5,g:18,s:-90,h:15,bw:20},tb4:{n:'Trunk Band IV',f:4700,lo:4400,hi:5000,p:1,g:20,s:-85,h:15,bw:20}};
// Trunk bands: radios on these work in pairs (one link each) with a Tx and an Rx frequency.
const TRB=['tb1','tb3','tb4'],isTr=b=>TRB.includes(b);
// Older plans had one 'Trunk (SHF)' band: map it to the band its frequency falls in.
const trBand=f=>f>=225&&f<=400?'tb1':f>=1350&&f<=2690?'tb3':'tb4';
const ROLES={hq:{n:'HQ',e:0},unit:{n:'Sub-unit',e:0},trunk:{n:'Trunk node',e:0},rebro:{n:'Rebro',e:0},df:{n:'Enemy DF',e:1},jam:{n:'Enemy jammer',e:1}};
const CLN=['open ground','woods','built-up','water','shrubland'];
const MODELS={auto:{n:'Automatic (by frequency)',f:'All bands',use:'Mixed networks: VHF/UHF nets and SHF trunk links together',why:'Uses Standard terrain below 1 GHz and Line-of-sight link from 1 GHz, so each band gets a suitable model.',lim:'Same limits as the two models it chooses.',how:'Standard terrain below 1 GHz; line-of-sight link (free space + Deygout) from 1 GHz.'},
std:{n:'Standard terrain (plane earth + Bullington)',f:'30 MHz – 3 GHz',use:'VHF and UHF ground nets: CNR, HCDR, vehicle and manpack',why:'Uses the real terrain profile and earth curvature, credits hilltop sites, and is fast.',lim:'Treats all obstructions as one equivalent knife-edge, so it can be optimistic behind several ridges in a row.',how:'The larger of free-space and plane-earth loss, plus Bullington equivalent knife-edge diffraction (ITU-R P.526) over the profile with earth curvature, plus land-cover clutter at each end.'},
dey:{n:'Multi-ridge (plane earth + Deygout)',f:'30 MHz – 3 GHz',use:'Hilly or broken ground with several crests between stations',why:'Adds the loss of up to three separate ridges (the main edge and the worst either side), so it is more cautious and often more realistic in rolling country.',lim:'Can over-predict loss where ridges are very close together.',how:'The larger of free-space and plane-earth loss, plus Deygout multiple knife-edge diffraction (up to three edges) over the profile with earth curvature, plus land-cover clutter at each end.'},
los:{n:'Line-of-sight link (free space + Deygout)',f:'1 – 15 GHz; lower bands only with high masts',use:'SHF trunk and radio-relay links between masts',why:'Free-space loss plus diffraction on obstructions: the usual way to check a point-to-point link and its Fresnel clearance.',lim:'Optimistic for low antennas at VHF/UHF, where reflection off the ground adds loss.',how:'Free-space loss plus Deygout multiple knife-edge diffraction (up to three edges) over the profile with earth curvature, plus land-cover clutter at each end.'},
hata:{n:'Okumura-Hata / COST-231 (empirical)',f:'150 – 2000 MHz (extended form used 30 MHz – 3 GHz)',use:'Vehicle and handheld comms in and around towns',why:'Built from large measurement campaigns; picks urban, suburban or open loss from the land cover at the lower antenna.',lim:'Ignores the actual terrain profile. Calibrated for one antenna 30–200 m high and the other 1–10 m, over 1–20 km.',how:'Extended Okumura-Hata empirical median loss (COST-231 form above 1.5 GHz), urban, suburban or open according to the land cover at the lower antenna. The terrain profile is not used.'},
egli:{n:'Egli (empirical)',f:'40 MHz upwards, VHF and UHF',use:'Quick cross-check over gently rolling ground',why:'Very simple and based on measurements over irregular terrain.',lim:'Ignores the actual terrain profile; tuned to gently rolling ground with hills of about 15 m.',how:'Egli empirical median loss for irregular terrain, plus land-cover clutter at each end. The terrain profile is not used.'}};
const modelDesc=k=>{const m=MODELS[k]||MODELS.auto;return `<dl><dt>Used for</dt><dd>${m.use}</dd><dt>Frequencies</dt><dd>${m.f}</dd><dt>Benefits</dt><dd>${m.why}</dd><dt>Limits</dt><dd>${m.lim}</dd></dl>`};
const S0={k:1.333,sys:3,pGood:90,pMin:50,sig:0,rxh:2,esens:-120,noise:2,js:0,wL:60,wS:30,wC:10,areaKm:50,rbMast:10,netView:'all',model:'auto',steps:'0.25, 0.5, 1, 2, 5, 10, 20, 50',reach:'chain',layer:'topo',grid:'auto',clut:-1,hqSep:3,dfSig:2,refP:50,coSep:5,chW:25,tMax:18};
