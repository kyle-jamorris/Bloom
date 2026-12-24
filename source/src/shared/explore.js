/* Look closer: tap the baby to see what's new and what came before.
   explore(el,{week,items,review}) draws it. Nothing from a later week is ever shown. */
const XSYS=['Heart and blood','Brain and nerves','Senses','Bones and muscles','Lungs','Food and waste','Skin and hair','Whole body','Home and support'];
const XORG={
  heart:'<path d="M0 9C-13 0 -11 -11 -4 -11C-1.500 -11 0 -8 0 -8C0 -8 1.500 -11 4 -11C11 -11 13 0 0 9Z" fill="#E5446B"/><path d="M-1 -10V-15M3 -10L6 -15" stroke="#E5446B" stroke-width="3" stroke-linecap="round"/>',
  brain:'<path d="M-17 5C-24 0 -21 -11 -13 -11C-10 -19 2 -19 5 -14C13 -18 22 -10 18 -2C23 5 15 12 8 9C2 14 -6 13 -8 9C-12 11 -16 9 -17 5Z" fill="#B69AE6"/><path d="M-13 -3Q-8 -8 -4 -3T5 -4M-8 5Q-2 0 4 4T14 1M0 -13Q-2 -9 1 -7" fill="none" stroke="#7E5FC0" stroke-width="2" stroke-linecap="round"/>',
  lungs:'<path d="M-3 -13C-13 -13 -17 2 -15 11C-9 13 -3 9 -3 2Z" fill="#F58FA8"/><path d="M3 -13C13 -13 17 2 15 11C9 13 3 9 3 2Z" fill="#F58FA8"/><path d="M0 -19V-8M0 -8L-7 -1M0 -8L7 -1" stroke="#C8486C" stroke-width="2.400" stroke-linecap="round" fill="none"/>',
  kidneys:'<path d="M-6 -8C-14 -9 -15 7 -7 8C-3 8 -7 2 -4 0C-7 -2 -2 -8 -6 -8Z" fill="#C2557A"/><path d="M6 -8C14 -9 15 7 7 8C3 8 7 2 4 0C7 -2 2 -8 6 -8Z" fill="#C2557A"/>',
  belly:'<path d="M-9 -11C-9 0 -17 2 -12 8C-5 13 7 9 7 -2C7 -8 1 -7 -2 -11Z" fill="#F2A65E"/><path d="M-10 14Q0 8 9 14T-4 20" fill="none" stroke="#D9803A" stroke-width="3.600" stroke-linecap="round"/>'};
function explore(el,o){
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),items=o.items||[],by=Object.fromEntries(items.map(i=>[i.id,i]));
  const max=Math.min(40,o.max||o.week);let w=o.week,mode='new',sys='',sel=null,before=false;
  const upTo=()=>items.filter(i=>i.week<=w),newest=()=>{const u=upTo();if(!u.length)return[];const m=Math.max(...u.map(i=>i.week));return u.filter(i=>i.week===m)};
  const latest=l=>{const m={};l.slice().sort((a,b)=>a.week-b.week).forEach(i=>m[i.spot]=i);return Object.values(m)};
  const systems=()=>XSYS.filter(s=>upTo().some(i=>i.system===s));
  const list=()=>mode==='new'?newest():latest(upTo().filter(i=>i.system===sys)).sort((a,b)=>b.week-a.week);
  const chain=i=>{const c=[];let p=i;while(p&&p.follows&&by[p.follows]&&c.length<9){p=by[p.follows];c.push(p)}return c};
  const prevStage=()=>{let q=w-1;while(q>2&&STAGE(q)===STAGE(w))q--;return q>=2?q:null};
  el.classList.add('xp');
  el.innerHTML='<div class="xp-pic"><div class="xp-art"></div><svg class="xp-lines" viewBox="0 0 100 100" aria-hidden="true"></svg><div class="xp-dots"></div></div><div class="xp-wk"><button type="button" data-go="-1"></button><b class="xp-tag" aria-live="polite"></b><button type="button" data-go="1"></button></div><div class="xp-tabs" role="group" aria-label="What to show"><button type="button" data-m="new"></button><button type="button" data-m="all"></button><button type="button" data-m="before"></button></div><div class="xp-sys"></div><div class="xp-card" aria-live="polite"></div>';
  const $=s=>el.querySelector(s),art=$('.xp-art'),dots=$('.xp-dots'),lines=$('.xp-lines'),card=$('.xp-card'),tag=$('.xp-tag');
  const view=q=>q<5?200:Math.min(236,240*Math.min(1,FILL(q)*1.1));
  function pic(){
    const q=before?prevStage():w,S=view(q),k=100/S,off=120-S/2;let g=baby2(q).replace('viewBox="0 0 240 240"',`viewBox="${off} ${off} ${S} ${S}"`);
    const P={...babySpots(q)},L=before?[]:list();
    if(!before&&sel&&XORG[sel.spot]&&P[sel.spot]&&w>5){const[x,y]=P[sel.spot];g=g.replace(/<\/svg>$/,`<g class="xp-org" transform="translate(${x} ${y}) rotate(${P.deg||0}) scale(${(P.z||1)*(w<8?.8:1.05)})"><circle r="25" fill="#FFFDF8" opacity=".78"/>${XORG[sel.spot]}</g></svg>`)}
    art.innerHTML=g;
    /* place the dots, then nudge apart any that would overlap */
    const at=L.map(i=>{const p=P[i.spot]||P.whole||[120,120];return{i,ax:(p[0]-off)*k,ay:(p[1]-off)*k}}).map(d=>({...d,x:d.ax,y:d.ay})),gap=13.5;
    for(let n=0;n<60;n++)for(let a=0;a<at.length;a++)for(let b=a+1;b<at.length;b++){let dx=at[b].x-at[a].x,dy=at[b].y-at[a].y,d=Math.hypot(dx,dy);if(d<gap){if(d<.1){dx=.6;dy=b%2?1:-1;d=1.17}const m=(gap-d)/2/d;at[a].x-=dx*m;at[a].y-=dy*m;at[b].x+=dx*m;at[b].y+=dy*m}}
    at.forEach(d=>{const r=Math.hypot(d.x-50,d.y-50);if(r>43){d.x=50+(d.x-50)*43/r;d.y=50+(d.y-50)*43/r}});
    lines.innerHTML=at.filter(d=>Math.hypot(d.x-d.ax,d.y-d.ay)>3).map(d=>`<path d="M${d.x} ${d.y}L${d.ax} ${d.ay}"/><circle cx="${d.ax}" cy="${d.ay}" r="1"/>`).join('');
    dots.innerHTML=at.map(d=>`<button type="button" class="${mode==='new'?'n':'o'}" data-i="${esc(d.i.id)}" aria-pressed="${sel===d.i}" aria-label="${esc(d.i.title)}" style="left:${d.x}%;top:${d.y}%"><span></span></button>`).join('');
    tag.textContent='Week '+q;const[b1,b2]=el.querySelectorAll('[data-go]');b1.textContent='‹ Week '+(w-1);b2.textContent='Week '+(w+1)+' ›';b1.style.visibility=w>2?'':'hidden';b2.style.visibility=w<max?'':'hidden';
  }
  function controls(){
    const n=newest(),nw=n[0]?n[0].week:w,tb=[...el.querySelectorAll('[data-m]')];
    tb[0].textContent=nw===w?'New this week':'New in week '+nw;tb[1].textContent='So far';tb[2].textContent='Compare';tb[2].hidden=!prevStage();
    tb.forEach(b=>b.setAttribute('aria-pressed',String(before?b.dataset.m==='before':b.dataset.m===mode)));
    $('.xp-sys').innerHTML=mode==='all'&&!before?systems().map(s=>`<button type="button" data-sys="${s}" aria-pressed="${s===sys}">${s}</button>`).join(''):'';
  }
  function words(){
    if(before){const q=prevStage();card.innerHTML=`<h3>This was week ${q}</h3><p>Switch back and forth to see what changed.</p><div class="xp-go"><button type="button" data-m="new">Back to week ${w}</button></div>`;return}
    const L=list();if(!sel||!L.includes(sel))sel=L[0]||null;
    if(!sel){card.innerHTML='<p>Nothing to show yet.</p>';return}
    const c=chain(sel),n=L.indexOf(sel);
    card.innerHTML=`<h3>${esc(sel.title)}</h3><p class="xp-meta">${esc(sel.system)}${mode==='all'||sel.week!==w?' · since week '+sel.week:''}${o.review&&sel.confidence!=='sourced'?' · <b>Nurse to confirm</b>':''}</p><p class="xp-what">${esc(sel.what)}</p><p>${esc(sel.how)}</p><p>${esc(sel.why)}</p>${c.length?`<details><summary>How it got here</summary>${c.map(p=>`<p><b>Week ${p.week}. ${esc(p.title)}</b><br>${esc(p.what)}</p>`).join('')}</details>`:''}<div class="xp-go">${L.length>1?`<button type="button" data-step="-1" aria-label="Previous">‹</button><span>${n+1} of ${L.length}</span><button type="button" data-step="1" aria-label="Next">›</button>`:''}${/^https:\/\//.test(sel.source||'')?`<a href="${esc(sel.source)}" target="_blank" rel="noopener">Where this comes from</a>`:''}</div>`;
  }
  function draw(){controls();words();pic()}
  const turn=n=>{const v=w+n;if(v<2||v>max)return;w=v;before=false;sel=null;draw();if(o.onWeek)o.onWeek(w)};
  let tx=null;$('.xp-pic').addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});$('.xp-pic').addEventListener('touchend',e=>{if(tx==null)return;const d=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(d)>45)turn(d<0?1:-1)});
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;
    if(b.dataset.go)turn(+b.dataset.go);
    else if(b.dataset.m){if(b.dataset.m==='before')before=!before;else{before=false;mode=b.dataset.m;if(mode==='all'){const s=systems();if(!s.includes(sys))sys=sel&&s.includes(sel.system)?sel.system:s[0]}sel=null}draw()}
    else if(b.dataset.sys){sys=b.dataset.sys;sel=null;draw()}
    else if(b.dataset.i){sel=by[b.dataset.i];draw();const f=dots.querySelector('[aria-pressed="true"]');if(f)f.focus({preventScroll:true})}
    else if(b.dataset.step){const L=list();sel=L[(L.indexOf(sel)+ +b.dataset.step+L.length)%L.length];draw()}});
  draw();
  return{week(n){w=n;before=false;sel=null;mode='new';draw()}};
}
const closeLook=()=>{document.querySelectorAll('#look,#bk').forEach(x=>x.remove());document.body.style.overflow=''};
/* the full-screen version the app opens */
function openLook(w,max){
  const box=document.createElement('div');box.className='look';box.id='look';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Look closer at week '+w);
  box.innerHTML='<div class="look-in"><div class="look-h"><h2>Look closer</h2><button class="link" id="lookx">Close</button></div><div id="lookb"></div><p class="soft small look-f">Drawings are illustrations, and every baby grows at their own pace. This isn’t medical advice.</p></div>';
  const back=document.activeElement,shut=()=>{box.remove();document.removeEventListener('keydown',esc);document.body.style.overflow='';if(back&&back.focus)back.focus()},esc=e=>{if(e.key==='Escape')shut()};
  document.body.appendChild(box);document.body.style.overflow='hidden';explore(box.querySelector('#lookb'),{week:w,max,items:XP});box.querySelector('#lookx').onclick=shut;box.querySelector('#lookx').focus();document.addEventListener('keydown',esc)}
