/* RF coverage planner: search box for the user guide (Help). Searches the guide already loaded in the page, so it works offline.
   Every word typed must appear in a paragraph, list item, table row or heading (part words count, so "rebro" finds "rebros").
   Results list the section and a line of text with the words marked; matches in the guide are highlighted too. */
let gsT=0,gsIdx=[];
const gsEsc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function gsInit(){const P=$('p-help'),h1=P.querySelector('h1');if(!h1||P.querySelector('.gsbox'))return;
const box=document.createElement('div');box.className='gsbox';box.setAttribute('role','search');
box.innerHTML='<div class="gsrow"><input type="text" enterkeyhint="search" id="gsq" placeholder="Search the guide (e.g. mast, overlays, licence)" aria-label="Search the user guide" autocomplete="off"><button class="btn" id="gsx" aria-label="Clear search" hidden>×</button></div><p class="note" id="gsn" aria-live="polite"></p><ul class="gsres" id="gsres"></ul>';
h1.after(box);gsIdx=[];let sec='';
for(const el of P.querySelectorAll('h2,h3,p,li,tr')){if(el.closest('.toc,.gsbox'))continue;if(el.tagName==='LI'&&el.querySelector('li,p'))continue;if(el.tagName==='P'&&el.closest('li'))continue;
if(el.tagName==='H2')sec=el.textContent.trim();const t=el.textContent.replace(/\s+/g,' ').trim();if(t)gsIdx.push({el,t,l:t.toLowerCase(),sec,head:/^H[23]$/.test(el.tagName)})}
const q=$('gsq');q.addEventListener('input',()=>{clearTimeout(gsT);gsT=setTimeout(gsRun,150)});q.addEventListener('focus',()=>{if(q.value.trim())gsFold(false)});
q.addEventListener('keydown',e=>{if(e.key==='Escape'){gsClear();e.stopPropagation()}else if(e.key==='Enter'){const a=$('gsres').querySelector('a');if(a)a.click()}});
$('gsx').onclick=()=>{gsClear();q.focus()};
$('gsn').addEventListener('click',e=>{if(e.target.closest('[data-gsshow]'))gsFold(false)});
$('gsres').addEventListener('click',e=>{const a=e.target.closest('a[data-gs]');if(!a)return;e.preventDefault();gsFold(true);const it=gsIdx[+a.dataset.gs];if(!it)return;requestAnimationFrame(()=>it.el.scrollIntoView({behavior:'smooth',block:'center'}));it.el.classList.remove('gsflash');void it.el.offsetWidth;it.el.classList.add('gsflash')})}
function gsUnmark(){for(const m of $('p-help').querySelectorAll('mark.gsm')){const p=m.parentNode;p.replaceChild(document.createTextNode(m.textContent),m);p.normalize()}}
// Wraps each found word in an element's text in <mark>.
function gsMark(el,terms){const re=new RegExp('('+terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi'),W=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),N=[];while(W.nextNode())N.push(W.currentNode);
for(const n of N){if(!re.test(n.nodeValue)){re.lastIndex=0;continue}re.lastIndex=0;const f=document.createDocumentFragment();let last=0;n.nodeValue.replace(re,(m,_,i)=>{f.append(n.nodeValue.slice(last,i));const k=document.createElement('mark');k.className='gsm';k.textContent=m;f.append(k);last=i+m.length;return m});f.append(n.nodeValue.slice(last));n.parentNode.replaceChild(f,n)}}
function gsSnip(t,terms){const l=t.toLowerCase();let i=Math.min(...terms.map(w=>{const k=l.indexOf(w);return k<0?1e9:k}));if(i>=1e9)i=0;const a=Math.max(0,i-50),b=Math.min(t.length,i+110);let s=gsEsc((a?'…':'')+t.slice(a,b)+(b<t.length?'…':''));
for(const w of terms)s=s.replace(new RegExp(gsEsc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),m=>`<mark>${m}</mark>`);return s}
function gsRun(){const raw=$('gsq').value.trim(),terms=[...new Set(raw.toLowerCase().split(/\s+/).filter(w=>w.length>=2))];gsUnmark();$('gsx').hidden=!raw;
if(!terms.length){$('gsres').innerHTML='';$('gsn').textContent=raw?'Type at least two letters.':'';return}
const hits=gsIdx.map((it,i)=>({it,i,s:terms.every(w=>it.l.includes(w))?terms.reduce((a,w)=>a+it.l.split(w).length-1,0)+(it.head?6:0)+(terms.some(w=>it.sec.toLowerCase().includes(w))?3:0):0})).filter(h=>h.s>0).sort((a,b)=>b.s-a.s||a.i-b.i);
for(const h of hits)gsMark(h.it.el,terms);
$('gsres').hidden=false;$('gsn').dataset.t=hits.length?`${hits.length} match${hits.length===1?'':'es'}.`:'';$('gsn').textContent=hits.length?`${hits.length} match${hits.length===1?'':'es'}${hits.length>12?', best 12 shown':''}. Tap one to go to it.`:'No matches. Try fewer or shorter words.';
$('gsres').innerHTML=hits.slice(0,12).map(h=>`<li><a href="#" data-gs="${h.i}"><b>${gsEsc(h.it.head?h.it.t:h.it.sec||'User guide')}</b>${h.it.head?'':`<span>${gsSnip(h.it.t,terms)}</span>`}</a></li>`).join('')}
// After picking a result the list folds away so it does not cover the paragraph; the count line offers it back.
function gsFold(f){const r=$('gsres');if(!r.innerHTML)return;r.hidden=f;const n=$('gsn'),c=r.children.length;n.innerHTML=f?`${gsEsc(n.dataset.t||'')} <button class="linkbtn" data-gsshow>Show the list</button>`:gsEsc(n.dataset.t||'')}
function gsClear(){$('gsq').value='';gsRun()}
