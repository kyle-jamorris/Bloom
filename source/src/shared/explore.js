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
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),items=o.items||[],by=Object.fromEntries(items.map(i=>[i.id,i])),max=Math.min(40,o.max||o.week);
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
  let w=o.week,sel=null,sys='',box=null,raf=0;
  const upTo=()=>items.filter(i=>i.week<=w),newest=()=>{const u=upTo(),m=Math.max(0,...u.map(i=>i.week));return u.filter(i=>i.week===m)};
  const earlier=()=>{const n=newest();return upTo().filter(i=>!n.includes(i)).sort((a,b)=>b.week-a.week)};
  const chain=i=>{const c=[];let p=i;while(p&&p.follows&&by[p.follows]&&c.length<9){p=by[p.follows];c.push(p)}return c};
  el.classList.add('xp');
  el.innerHTML='<div class="xp-top"><button type="button" class="xp-back" data-back></button></div><div class="xp-wk"><button type="button" data-go="-1"></button><b class="xp-tag" aria-live="polite"></b><button type="button" data-go="1"></button></div><div class="xp-pic"><div class="xp-art"></div><svg class="xp-lines" viewBox="0 0 100 100" aria-hidden="true"></svg><div class="xp-labs"></div></div><div class="xp-body"></div>';
  const $=s=>el.querySelector(s),art=$('.xp-art'),labs=$('.xp-labs'),lines=$('.xp-lines'),body=$('.xp-body');
  const full=()=>{const S=w<5?200:Math.min(236,240*Math.min(1,FILL(w)*1.1));return[120-S/2,120-S/2,S]};
  const setBox=b=>{box=b;const v=art.querySelector('svg');if(v)v.setAttribute('viewBox',`${b[0]} ${b[1]} ${b[2]} ${b[2]}`)};
  function glide(to){if(raf)cancelAnimationFrame(raf);const from=box;if(!from||calm||!window.requestAnimationFrame||document.hidden)return setBox(to);const t0=performance.now(),step=t=>{const k=Math.max(0,Math.min(1,(t-t0)/420)),e=1-Math.pow(1-k,3);setBox(from.map((v,i)=>v+(to[i]-v)*e));if(k<1)raf=requestAnimationFrame(step)};raf=requestAnimationFrame(step)}
  /* the picture: a name on everything new, or a close-up of the one you tapped */
  function pic(jump){
    const F=full(),P=(babySpots(w),{...SPOT});let g=baby2(w),to=F;
    if(sel){const p=P[sel.spot]||P.whole||[120,120],S=F[2]*.56,m=F[2]/2,dx=p[0]-F[0]-m,dy=p[1]-F[1]-m,far=Math.min(1,(m-S/2)/(Math.hypot(dx,dy)||1));to=[F[0]+m+dx*far-S/2,F[1]+m+dy*far-S/2,S];
      g=g.replace(/<\/svg>$/,XORG[sel.spot]&&w>5?`<g class="xp-org" transform="translate(${p[0]} ${p[1]}) rotate(${P.deg||0}) scale(${(P.z||1)*(w<8?.8:1.05)})"><circle r="25" fill="#FFFDF8" opacity=".82"/>${XORG[sel.spot]}</g></svg>`:`<circle class="xp-ring" cx="${p[0]}" cy="${p[1]}" r="${F[2]*.075}" fill="none" stroke="#B8336A" stroke-width="2.600"/></svg>`)}
    art.innerHTML=g;if(jump||!box)setBox(to);else{setBox(box);glide(to)}
    if(sel){lines.innerHTML='';labs.innerHTML='';return}
    const at=k=>{const p=P[k]||P.whole||[120,120];return[(p[0]-F[0])/F[2]*100,(p[1]-F[1])/F[2]*100]},L=newest().map(i=>({i,at:at(i.spot)}));
    labs.innerHTML=L.map(d=>`<button type="button" data-i="${esc(d.i.id)}">${esc(d.i.title)}</button>`).join('');
    const W=labs.offsetWidth||366,E=2;L.forEach((d,n)=>{const b=labs.children[n];d.w=(b.offsetWidth||130)/W*100;d.h=(b.offsetHeight||46)/W*100;d.b=b});
    place(L,['eye','mouth','ear','nose'].filter(k=>P[k]).map(at),E);
    lines.innerHTML=L.map(d=>`<path d="M${d.at[0]} ${d.at[1]}L${d.x} ${d.y}"/><circle cx="${d.at[0]}" cy="${d.at[1]}" r="2"/>`).join('');
    L.forEach(d=>{d.b.className=d.left?'l':'r';d.b.style.top=d.y+'%'});
  }
  /* gives each name the clearest free place at the side: never over a marker or another name, off the face if it can be */
  function place(L,face,E){
    const over=(b,p,m)=>p[0]>b[0]-m&&p[0]<b[2]+m&&p[1]>b[1]-m&&p[1]<b[3]+m,hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]+2&&b[1]<a[3]+2;
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),cross=(a,b,c,d)=>turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0;
    for(const d of L){d.o=[];for(const left of[true,false])for(let y=9;y<=91;y+=2){
      const x0=left?-E:100+E-d.w,b=[x0,y-d.h/2,x0+d.w,y+d.h/2],x=left?Math.min(b[2]-6,Math.max(6,d.at[0])):Math.max(b[0]+6,Math.min(94,d.at[0]));
      d.o.push({left,y,x,b,c:Math.hypot(x-d.at[0],y-d.at[1])+(d.at[0]<50===left?0:9)+L.reduce((t,q)=>t+(over(b,q.at,3.5)?900:0),0)+face.reduce((t,q)=>t+(over(b,q,2)?45:0),0)})}
      d.o.sort((a,b)=>a.c-b.c)}
    let best=null;const go=(n,got,c)=>{if(best&&c>=best.c)return;if(n===L.length){best={c,got};return}
      for(const o of L[n].o){if(best&&c+o.c>=best.c)break;let k=o.c;got.forEach((q,m)=>{if(hit(o.b,q.b))k+=900;if(cross(L[n].at,[o.x,o.y],L[m].at,[q.x,q.y]))k+=120});go(n+1,got.concat(o),c+k)}};
    go(0,[],0);if(best)L.forEach((d,n)=>Object.assign(d,{left:best.got[n].left,x:best.got[n].x,y:best.got[n].y}));
  }
  const row=(i,wk)=>`<button type="button" class="xp-row" data-i="${esc(i.id)}"><span><b>${esc(i.title)}</b><small>${wk?'Week '+i.week:esc(i.what)}</small></span><i aria-hidden="true">›</i></button>`;
  function words(){
    if(sel){
      const N=newest(),pool=N.includes(sel)?N:earlier().filter(i=>i.system===sel.system),nx=pool[(pool.indexOf(sel)+1)%pool.length],c=chain(sel);
      body.innerHTML=`<h3 tabindex="-1">${esc(sel.title)}</h3><p class="xp-meta">${esc(sel.system)}${sel.week!==w?' · since week '+sel.week:' · new this week'}${o.review&&sel.confidence!=='sourced'?' · <b>Nurse to confirm</b>':''}</p><p class="xp-what">${esc(sel.what)}</p><h4>How it works</h4><p>${esc(sel.how)}</p><h4>Why it matters</h4><p>${esc(sel.why)}</p>${c.length?`<h4>How it got here</h4><ol class="xp-tl">${c.slice().reverse().map(p=>`<li><b>Week ${p.week}</b> ${esc(p.what)}</li>`).join('')}</ol>`:''}<div class="xp-go">${nx&&nx!==sel?`<button type="button" class="xp-next" data-i="${esc(nx.id)}">Next: ${esc(nx.title)} ›</button>`:''}${/^https:\/\//.test(sel.source||'')?`<a href="${esc(sel.source)}" target="_blank" rel="noopener">Where this comes from</a>`:''}</div>`;return}
    const N=newest(),E=earlier(),nw=N[0]?N[0].week:w,S=XSYS.map(s=>[s,E.filter(i=>i.system===s)]).filter(x=>x[1].length);
    body.innerHTML=`<h3>${nw===w?'New this week':'New since week '+nw}</h3><p class="xp-hint">Tap a name to zoom in and see how it works.</p>${N.map(i=>row(i)).join('')}${S.length?`<h3 class="xp-sec">Already growing</h3><p class="xp-hint">What started in earlier weeks.</p>${S.map(([s,l])=>`<div class="xp-sys"><button type="button" data-sys="${s}" aria-expanded="${s===sys}"><b>${s}</b><small>${l.length}</small><i aria-hidden="true">›</i></button>${s===sys?l.map(i=>row(i,1)).join(''):''}</div>`).join('')}`:''}`;
  }
  function nav(){el.classList.toggle('one',!!sel);$('.xp-back').textContent='‹ Back to week '+w;$('.xp-tag').textContent='Week '+w;const[a,b]=el.querySelectorAll('[data-go]');a.textContent='‹ Week '+(w-1);b.textContent='Week '+(w+1)+' ›';a.style.visibility=w>2?'':'hidden';b.style.visibility=w<max?'':'hidden'}
  function draw(jump){nav();words();pic(jump)}
  const top=()=>{if(el.getBoundingClientRect().top<0&&el.scrollIntoView)el.scrollIntoView({block:'start'})};
  const turn=n=>{const v=w+n;if(v<2||v>max)return;w=v;sel=null;sys='';box=null;draw(1);if(o.onWeek)o.onWeek(w)};
  let tx=null;const pc=$('.xp-pic');pc.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});pc.addEventListener('touchend',e=>{if(tx==null)return;const d=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(d)>45)turn(d<0?1:-1)});
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;
    if(b.dataset.go)turn(+b.dataset.go);
    else if('back'in b.dataset){const id=sel&&sel.id;sel=null;draw();const r=body.querySelector(`[data-i="${id}"]`);if(r)r.focus({preventScroll:true})}
    else if(b.dataset.sys){sys=sys===b.dataset.sys?'':b.dataset.sys;words();const r=body.querySelector(`[data-sys="${b.dataset.sys}"]`);if(r)r.focus({preventScroll:true})}
    else if(b.dataset.i){sel=by[b.dataset.i];draw();top();const h=body.querySelector('h3');if(h)h.focus({preventScroll:true})}});
  if(o.open&&by[o.open])sel=by[o.open];draw(1);
  return{week(n){w=n;sel=null;sys='';box=null;draw(1)}};
}
const closeLook=()=>{document.querySelectorAll('#look,#bk').forEach(x=>x.remove());document.body.style.overflow=''};
/* the full-screen version the app opens */
function openLook(w,max,id){
  const box=document.createElement('div');box.className='look';box.id='look';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Look closer at week '+w);
  box.innerHTML='<div class="look-in"><div class="look-h"><h2>Look closer</h2><button class="link" id="lookx">Close</button></div><div id="lookb"></div><p class="soft small look-f">Drawings are illustrations, and every baby grows at their own pace. This isn’t medical advice.</p></div>';
  const back=document.activeElement,shut=()=>{box.remove();document.removeEventListener('keydown',esc);document.body.style.overflow='';if(back&&back.focus)back.focus()},esc=e=>{if(e.key==='Escape')shut()};
  document.body.appendChild(box);document.body.style.overflow='hidden';explore(box.querySelector('#lookb'),{week:w,max,items:XP,open:id});box.querySelector('#lookx').onclick=shut;box.querySelector('#lookx').focus();document.addEventListener('keydown',esc)}
