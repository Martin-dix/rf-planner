/* RF coverage planner: HF link tool (Analyse). One HF link in full: ground wave and skywave (NVIS) side by side, which one carries
   it, the MUF, each antenna's gain at the take-off angle and the noise, a plain reason when it fails, and a 24-hour chart of which
   frequencies work on this path. The month, hour and sunspot number can be changed in the tool itself.
   The headline uses the same engine as every other tool. The chart runs VOACAP once for this path's distance, all 24 hours and a
   spread of frequencies, and feeds each hour's figures through the same engine (both antennas' patterns, ground wave, noise). */
let NV_FIX=null; // skywave figures for one hour and frequency, used instead of the curve while the chart is worked out
{const n0=noiseD;noiseD=function(f){if(NV_FIX&&Math.abs(NV_FIX.f-f)<1e-6&&ITMO.skyOn&&(set.noise|0)&&isFinite(NV_FIX.nd))return nvDeg(Math.pow(10,(NV_FIX.nd+204)/10));return n0.apply(this,arguments)}}
// The radio as it would be on frequency f: the gain follows the antenna (a whip's efficiency changes a lot across HF).
function hlAt(e,f){if(Math.abs(e.f-f)<1e-6)return e;const x={...e,f};if(x.ha&&typeof hfAnt==='function'&&!HF_ANT[x.ha].cust){const h=hfAnt(x);if(h)x.g=Math.round(h.g*10)/10}return x}
// Ground wave, skywave and the two together for one link at the current hour, in both directions (the weaker counts).
function hlNow(a,b){const o={},sv=ITMO.hp;ITMO.hp=hfPolOf(a)===0&&hfPolOf(b)===0?0:1;try{ploss(a.x,a.y,a.h,b.x,b.y,b.h,a.f,set.k,o)}finally{ITMO.hp=sv}const m=linkM(a,b),sg=LSG,Lg=o.gw?o.gw.L:NaN,sk=o.sky||null,
mOf=L=>isFinite(L)?Math.min(dirM(a,b,L),dirM(b,a,L)):NaN,gA=sk?hfElevG(a,sk.ang,a.f):NaN,gB=sk?hfElevG(b,sk.ang,b.f):NaN;
return{m,sg,p:prob(m,a.f,sg),c:cls(m,a.f,sg),Lg,mg:mOf(Lg),sk,ms:sk?mOf(sk.L):NaN,gA,gB,nz:noiseD(a.f),d:Math.hypot(a.x-b.x,a.y-b.y)/1000}}
// 24 hours × frequencies on this path: the chance of success in each, through the engine.
function hlDay(a,b){const dkm=Math.max(1,Math.round(Math.hypot(a.x-b.x,a.y-b.y)/1000)),D=nvDay(a.f,dkm);if(!D)return null;
const keep=[ITMO.sky,NV_AT];NV_AT=null;hfAntAt(a.x,a.y,a.f);const P=[];
try{for(const h of D.h.slice().sort((x,y)=>x.hour-y.hour)){const row=[];for(let j=0;j<D.fs.length;j++){const f=D.fs[j],A=hlAt(a,f),B=hlAt(b,f);
for(const e of [A,B])NV_AT.set(Math.round(e.x)+','+Math.round(e.y)+','+(+f).toFixed(4),e);
ITMO.sky={d:[dkm],L:[isFinite(h.L[j])?h.L[j]:250],a:[isFinite(h.a[j])?h.a[j]:80],sg:[h.sg[j]],mday:[h.mday[j]],muf:[h.muf]};NV_FIX={f,nd:h.nd[j]};
const m=linkM(A,B),sg=LSG;row.push({f,m,p:prob(m,f,sg),c:cls(m,f,sg),mday:h.mday[j]})}P.push({hour:h.hour,muf:h.muf,row})}}
finally{ITMO.sky=keep[0];NV_AT=keep[1];NV_FIX=null}return{fs:D.fs,dkm,when:D.when,P}}
const hlHr=h=>String(h).padStart(2,'0')+'00Z',hlPc=p=>p>=.995?'>99%':p<.005?'<1%':Math.round(100*p)+'%';
function hlSpan(hs){if(!hs.length)return '';const r=[];let a=hs[0],p=hs[0];for(const h of hs.slice(1)){if(h===p+1){p=h;continue}r.push([a,p]);a=p=h}r.push([a,p]);
if(r.length>1&&r[0][0]===0&&r[r.length-1][1]===23){const l=r.pop();r[0][0]=l[0]}return r.map(([a,b])=>`${hlHr(a)}–${hlHr((b+1)%24)}`).join(', ')}
// Why it works or fails, in plain words, with what to try.
function hlWhy(a,b,N,Y,hour){const W=[],f=a.f,sk=N.sk,need=needG(f,N.sg),hz=nvWhenTxt(nvWhen());
const by=!sk?'ground':N.sk.L<N.Lg-3?'sky':N.Lg<N.sk.L-3?'ground':'both';
if(N.c===2)W.push(`Works: ${by==='sky'?'carried by the skywave (NVIS)':by==='ground'?'carried by the ground wave':'ground wave and skywave both help'}.`);
else{if(sk){if(sk.mday<.5)W.push(`<b>${f} MHz is above the MUF</b> (${sk.muf.toFixed(1)} MHz) on most days at ${hlHr(hour)}, so the skywave goes through the ionosphere instead of coming back.`);
else if(N.ms<need)W.push(`The skywave comes back but is ${(need-N.ms).toFixed(0)} dB short of a good link.`);
const low=[[a,N.gA],[b,N.gB]].filter(([,g])=>g<-6);for(const[e,g]of low)W.push(`${esc(e.site.name)}'s antenna has ${g.toFixed(0)} dBi at the ${sk.ang.toFixed(0)}° take-off angle: ${/^w/.test(e.ha||'')&&!e.ht?'a vertical whip sends little upwards; tie it back or use a dipole':'little goes upwards'}.`)}
else if(+set.hfSky===0)W.push('Skywave is switched off in Settings, so only the ground wave counts.');
if(isFinite(N.mg)&&N.mg<need)W.push(`The ground wave is ${(need-N.mg).toFixed(0)} dB short at ${N.d.toFixed(1)} km${[a,b].some(e=>e.ha==='dip'||e.ha==='droop')?' (dipoles give almost no ground wave)':''}.`)}
if(Y){const i=Y.P.findIndex(r=>r.hour===hour),j0=Y.fs.indexOf(+f.toFixed(2)),now=i>=0?Y.P[i].row:null;
if(now&&N.c<2){const best=now.filter(c=>c.c===2).sort((x,y)=>y.p-x.p)[0]||now.slice().sort((x,y)=>y.p-x.p)[0];if(best&&best.f!==f&&best.p>N.p+.05)W.push(`At ${hlHr(hour)}, <b>${best.f} MHz</b> would work ${hlPc(best.p)} of days.`)}
if(j0>=0){const ok=Y.P.filter(r=>r.row[j0].c===2).map(r=>r.hour);W.push(ok.length===24?`${f} MHz gives a good link at every hour.`:ok.length?`${f} MHz gives a good link ${hlSpan(ok)}.`:`${f} MHz gives no good link at any hour this month.`)}}
return{by,txt:W,hz}}
// The chart: hours across, frequencies up; each cell coloured by the chance of a link, the MUF as a line, the hour in use outlined.
function hlChart(Y,f,hour){const fs=Y.fs,nf=fs.length,cw=12,ch=15,x0=30,y0=6,W=x0+24*cw+8,H=y0+nf*ch+30,j0=fs.indexOf(+f.toFixed(2));
const yv=v=>{if(v<=fs[0])return y0+(nf-.5)*ch;if(v>=fs[nf-1])return y0+.5*ch;let j=0;while(j<nf-2&&fs[j+1]<v)j++;const t=(v-fs[j])/(fs[j+1]-fs[j]);return y0+(nf-1-j-t+.5)*ch};
const col=['#E8E6E1','#F2C14E','#4CAF6E'];let g='';
Y.P.forEach((r,i)=>r.row.forEach((c,j)=>{g+=`<rect x="${x0+i*cw}" y="${y0+(nf-1-j)*ch}" width="${cw-1}" height="${ch-1}" fill="${col[c.c]}"><title>${hlHr(r.hour)}, ${c.f} MHz: ${hlPc(c.p)}</title></rect>`}));
const mp=Y.P.map((r,i)=>`${i?'L':'M'}${x0+i*cw+cw/2} ${yv(r.muf).toFixed(1)}`).join(' ');
const hi=Y.P.findIndex(r=>r.hour===hour);
return `<svg class="hlchart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Chance of a link by hour and frequency on this path">${g}
${j0>=0?`<rect x="${x0-1}" y="${y0+(nf-1-j0)*ch-1}" width="${24*cw+1}" height="${ch+1}" fill="none" stroke="#185FA5" stroke-width="2"/>`:''}
${hi>=0?`<rect x="${x0+hi*cw-1}" y="${y0-1}" width="${cw+1}" height="${nf*ch+1}" fill="none" stroke="#16201b" stroke-width="2"/>`:''}
<path d="${mp}" fill="none" stroke="#7a1f5c" stroke-width="2" stroke-dasharray="5 3"/>
${fs.map((v,j)=>`<text x="${x0-4}" y="${y0+(nf-1-j)*ch+ch/2+4}" font-size="10" text-anchor="end" fill="currentColor"${j===j0?' font-weight="700"':''}>${v}</text>`).join('')}
${[0,6,12,18].map(h=>`<text x="${x0+h*cw+cw/2}" y="${y0+nf*ch+13}" font-size="10" text-anchor="middle" fill="currentColor">${hlHr(h)}</text>`).join('')}
<text x="${x0}" y="${H-2}" font-size="9" fill="currentColor">MHz up, hour (UT) across</text></svg>
<p class="note hlkey"><i style="background:${col[2]}"></i> Good (≥${set.pGood}%) <i style="background:${col[1]}"></i> Possible (≥${set.pMin}%) <i style="background:${col[0]}"></i> Fails · <span style="color:#7a1f5c">- - -</span> MUF · blue box: ${f} MHz · black box: the hour in use</p>`}
const HL_MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
MODES.hf={n:'HF link',
ctl(){const E=ents(e=>fr(e)&&e.f<30);if(E.length<2)return '<p class="note">Needs HF radios (below 30 MHz) at two stations. Set a radio\'s band to HF in the Stations tab.</p>';
ensureE('ha',E.find(e=>e.site.role==='hq')||E[0],e=>e.f<30);const A=byR(pick.ha);ensureE('hb',E.find(e=>e.site!==A.site&&e.net===A.net)||E.find(e=>e.site!==A.site),e=>e.f<30&&e.site!==A.site);
const w=typeof nvWhen==='function'?nvWhen():null;
return `<div class="grid2">${eSel('ha','From',E)}${eSel('hb','To',E.filter(e=>e.site!==A.site))}
<label>Month<select data-s="hfMon"><option value="0"${+set.hfMon?'':' selected'}>From the plan${w&&!(+set.hfMon)?' ('+HL_MON[w.mon-1]+')':''}</option>${HL_MON.map((m,i)=>`<option value="${i+1}"${+set.hfMon===i+1?' selected':''}>${m}</option>`).join('')}</select></label>
<label>Time of day (UT)<select data-s="hfHour"><option value="-1"${+set.hfHour>=0?'':' selected'}>From the plan${w&&!(+set.hfHour>=0)?' ('+hlHr(w.hour)+')':''}</option>${Array.from({length:24},(_,h)=>`<option value="${h}"${+set.hfHour===h?' selected':''}>${hlHr(h)}</option>`).join('')}</select></label>
${nIn('hfSSN','Sunspot number (SSN)')}</div><p class="note">These are the same as the HF settings in Settings, so changing them here changes them everywhere. Look up the predicted sunspot number for the month from a space-weather service.</p>`},
async run(g){const a=byR(pick.ha),b=byR(pick.hb);ovOn=false;ovVal=null;legend('tlink');
if(!a||!b||a.site===b.site||!(a.f<30)||!(b.f<30))return none('Pick HF radios at two different stations.');
if(+set.hfSky!==0&&!NV.mod){const ok=await nvLoad();if(!ok)showStatus('HF skywave not available: '+NV.err);nvSync()}if(g!==gen)return;
const N=hlNow(a,b);let Y=null;try{Y=ITMO.skyOn?hlDay(a,b):null}catch(e){console.warn(e)}if(g!==gen)return;
const w=nvWhen(),hour=w.hour,Wy=hlWhy(a,b,N,Y,hour),sk=N.sk;lines.push({a:[a.x,a.y],b:[b.x,b.y],c:CC[N.c],dash:N.c<2,w:3});
const fq=Math.abs(a.f-b.f)>.0005?`<p class="note bad">The two radios are on different frequencies (${a.f} and ${b.f} MHz): the figures use ${a.f} MHz.</p>`:'';
const row=(k,v)=>`<tr><th>${k}</th>${v}</tr>`,dB=v=>isFinite(v)?v.toFixed(1)+' dB':'–',mg=v=>isFinite(v)?`<span class="${v>=needG(a.f,N.sg)?'good':v>=needP(a.f,N.sg)?'warn':'bad'}">${v>=0?'+':''}${v.toFixed(1)} dB</span>`:'–';
out(`<p class="lead">${esc(a.site.name)} ↔ ${esc(b.site.name)} · ${a.f} MHz · ${N.d.toFixed(1)} km</p><div class="big ${CK[N.c]}">${['Fails','Possible','Good'][N.c]} ${hlPc(N.p)}</div><p>${esc(Wy.hz)}. ${N.c===0?'Neither the ground wave nor the skywave gets through well enough.':Wy.by==='sky'?'Carried by the skywave.':Wy.by==='ground'?'Carried by the ground wave.':'Ground wave and skywave both help.'}</p>${fq}
<ul class="hlwhy">${Wy.txt.map(t=>`<li>${t}</li>`).join('')}</ul>
<h2>Ground wave and skywave now</h2><div class="scroll"><table class="hltab"><thead><tr><th></th><th>Ground wave</th><th>Skywave (NVIS)</th></tr></thead><tbody>
${row('Path loss',`<td>${dB(N.Lg)}</td><td>${sk?dB(sk.L):'–'}</td>`)}
${row('Margin on its own',`<td>${mg(N.mg)}</td><td>${sk?mg(N.ms):'–'}</td>`)}
${row('Take-off angle','<td>Along the ground</td><td>'+(sk?sk.ang.toFixed(0)+'°':'–')+'</td>')}
${row('Antenna gain',`<td>${esc(a.site.name)} ${a.g} dBi, ${esc(b.site.name)} ${b.g} dBi</td><td>${sk?`${esc(a.site.name)} ${N.gA.toFixed(1)} dBi, ${esc(b.site.name)} ${N.gB.toFixed(1)} dBi`:'–'}</td>`)}
${row('MUF','<td>–</td><td>'+(sk?`${sk.muf.toFixed(1)} MHz; ${a.f} MHz is below it on ${Math.round(100*sk.mday)}% of days`:'–')+'</td>')}
${row('Spread used (σ)',`<td colspan="2">${N.sg>0?N.sg.toFixed(1):sigL(a.f,0).toFixed(1)} dB${Wy.by==='sky'?' (VOACAP day-to-day spread)':''}</td>`)}
${row('Noise allowance',`<td colspan="2">${N.nz.toFixed(1)} dB above the receiver's sensitivity${ITMO.skyOn?' (VOACAP noise at the receiver)':''}</td>`)}
${row('Both together',`<td colspan="2">${mg(N.m)} margin, ${hlPc(N.p)} chance</td>`)}
</tbody></table></div>
${Y?`<h2>Which frequencies work, by hour</h2>${hlChart(Y,a.f,hour)}<p class="note">For this path (${Y.dkm} km) and these antennas in ${HL_MON[Y.when.mon-1]}, sunspot number ${Y.when.ssn}. Tap a cell for its figure.</p>`:+set.hfSky===0?'<p class="note">Turn on HF skywave in Settings to see which frequencies work by hour.</p>':'<p class="note">The hourly chart needs the HF skywave model, which could not be loaded.</p>'}
<p class="note">Monthly medians from VOACAP: on a given day the ionosphere can differ a lot, and solar flares or storms can black HF out for hours. A chance of ${hlPc(N.p)} means the link should work on about that share of days this month at this hour. Ground wave assumes smooth earth: hills between the stations are not modelled for it.</p>`)}};
