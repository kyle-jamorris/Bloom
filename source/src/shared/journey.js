const cw=Math.max(2,wk),sh=w=>{const x=new Date(due);x.setDate(x.getDate()-(280-7*w));return x},fd2=w=>sh(w).toLocaleDateString(undefined,{month:'short',day:'numeric'}),stg=$('#stage');
  MS.forEach(([w])=>{const d=document.createElement('i');d.dataset.w=w;d.style.left=((w-2)/38*100)+'%';$('#dots').appendChild(d)});
  const step=n=>{const v=Math.max(2,Math.min(40,view+n));if(v!==view){view=v;upd()}};
  $('#prev').onclick=()=>step(-1);$('#nxt').onclick=()=>step(1);
  let tx=null;stg.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
  stg.addEventListener('touchend',e=>{if(tx==null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(dx)>45)step(dx<0?1:-1)});
  $('#now').onclick=()=>{view=cw;upd()};
  $('#sdefs').innerHTML=pats('k',1);$('#lbf').innerHTML=basket(-6,113,1.56);
  $('#sqs').onclick=e=>{const s=e.target.closest('[data-w]');if(s){view=+s.dataset.w;upd()}};
  $('#allb').onclick=()=>openBlanket(cw,w=>{view=w;upd()});
  $('#baby').onclick=()=>{if(view<=cw)openLook(view,cw)};
  function upd(){
    const r=R(view),e=pick(view),cur=view===cw&&left>-14,sealed=view>cw,tri=view<14?1:view<28?2:3;
    const px=Math.round(44+44*Math.cbrt(Math.max(r[3],.3)/3400)),pr=$('#prod'),row=Math.floor((view-2)/5),turn=kback(row),col=kcolx(row,(view-2)%5);
    $('#lbk').innerHTML=lamb(0,190,1.7,turn);['#prod','#lbf'].forEach(q=>$(q).setAttribute('transform',turn?'translate(12)':'translate(0)'));
    pr.classList.toggle('sealed',sealed);
    pr.innerHTML=yball(-36,72,16,'#CDB8F0','#A48BD0')+(sealed?yball(-6,62,30,'#FFF6E6','#E9D7BC')+'<text x="-6" y="74" text-anchor="middle" font-size="34" font-weight="800" fill="#5B4F9C" font-family="ui-serif,Georgia,serif">?</text>':`<svg x="${-6-px/2}" y="${88-px}" width="${px}" height="${px}" viewBox="${VB[view]}">${P[view]}</svg>`)+yball(26,74,13,'#8FD3BC','#62B79B');
    $('#lb').style.transform='translateX('+Math.max(84,Math.min(316,col*78+39))+'px)';
    $('#cld').innerHTML=row?'':YC([[20,352,34],[78,360,42],[146,350,38],[214,362,44],[286,350,40],[350,360,42]],'');
    $('#sqs').innerHTML=krow(row,199,78,view,cw,'k')+(row>0?krow(row-1,277,86,view,cw,'k'):'');
    $('#baby').innerHTML=baby(view);$('#baby').classList.toggle('sealed',sealed);
    $('#wk').textContent='Week '+view;
    $('#baby').disabled=sealed;$('#sub').textContent=sealed?'Unlocks around '+fd2(view):(cur?wk+' weeks, '+dd+(dd===1?' day':' days')+' · ':'')+'Trimester '+tri;
    $('#size').innerHTML=sealed?'A little surprise is waiting…':'Baby is about the size of '+lead(r[1])+' <b>'+r[1]+'</b>';
    $('#meas').textContent=sealed?'Week '+view+' begins around '+fd2(view):(r[2]<0.1?'Microscopic':cm(r[2])+' ('+inch(r[2])+')')+' · '+wt(r[3]);
    $('#fn').textContent=sealed||r[2]<0.1?'':view<20?'Length measured head to rump':view===20?'Now measured head to heel, so the number jumps':'Length measured head to heel';
    $('#dev').textContent=sealed?'This week’s story stays sealed until it begins. Check back then.':e[1];
    {const t=$('#mom');if(t)t.textContent=sealed?'Coming soon.':e[2]}
    {const s=$('#safe'),n=s&&!sealed&&SAFE[view]||[];if(s){const k=sealed?[]:STILL.filter(x=>x[0]<view&&x[1]>=view),el=(t,x)=>Object.assign(document.createElement(t),x),was=!!$('#safet details[open]');s.hidden=!n.length&&!k.length;$('#safet').replaceChildren(...n.map(t=>el('p',{textContent:t})));if(k.length){const d=el('details',{open:was}),u=el('ul');d.append(el('summary',{textContent:'When to call'}),u);u.append(...k.map(x=>el('li',{textContent:x[2]})));$('#safet').append(d)}}}
    $('#refl').textContent=sealed?'':RF[view-2];
    {const p=cur?partOf(g):'',f=$('#fresh'),n=p==='g'&&leadOf(view),fp=$('#fp'),rw=$('.rw'),el=(t,x)=>Object.assign(document.createElement(t),x);f.replaceChildren();
      if(n){const c=el('div',{className:'card fresh'}),b=el('button',{className:'ab2 cal',textContent:'Look closer'});fp.onclick=b.onclick=()=>openLook(view,cw,n.id);fp.textContent='New: '+n.title+' ›';c.append(el('small',{textContent:'Growing this week'}),el('h2',{textContent:n.title}),el('p',{textContent:n.what}),b);f.append(c)}
      if(p==='q'){const c=el('div',{className:'card fresh'});c.append(el('small',{textContent:'A quiet word for today'}),el('p',{className:'refl',textContent:RF[view-2]}));f.append(c);fp.textContent='A quiet word for today ›';fp.onclick=()=>f.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
      fp.hidden=!f.firstChild;
      (rw.parentElement.children.length===1?rw.parentElement:rw).style.display=sealed||p==='q'?'none':''}
    $('#jf').style.width=((cw-2)/38*100)+'%';$('#vm').style.left=((view-2)/38*100)+'%';
    document.querySelectorAll('#dots i').forEach(d=>d.classList.toggle('on',+d.dataset.w<=cw));
    const lim=Math.min(view,cw),m1=MS.filter(m=>m[0]<=lim).pop(),m2=MS.find(m=>m[0]>lim);
    $('#mw').textContent=m1?'Reached around '+fd2(m1[0]):'Coming up';
    $('#mt').textContent=m1?m1[1]:'Your first milestone';
    $('#md').textContent=m1?m1[2]:'Sealed until around '+fd2(MS[0][0]);
    $('#mn').textContent=m2?(m2[0]>cw?'Next: a surprise around '+fd2(m2[0]):'Next: '+m2[1]+', around '+fd2(m2[0])):'';
    $('#prev').disabled=view<=2;$('#nxt').disabled=view>=40;
    $('#now').style.visibility=cur||left<=-14?'hidden':'visible';
    let t;
    if(cur){t=left>0?(left===1?'1 day to go':left+' days to go'):left===0?'Due today! 🎉':Math.abs(left)+' days past due. Any moment now 💛';}
    else t=view<=cw?'A look back':'A peek ahead';
    $('#pill').textContent=t;
  }
  function openBlanket(cw,go){
    const b=document.createElement('div');b.className='look bk';b.id='bk';b.setAttribute('role','dialog');b.setAttribute('aria-modal','true');b.setAttribute('aria-label','The whole blanket');
    b.innerHTML='<div class="look-in"><div class="look-h"><h2>'+(cw>=40?'The blanket is finished':'The blanket so far')+'</h2><button class="link" id="bkx">Close</button></div><p class="bkp">One square for every week. Tap one to go back to it.</p>'+blanket(cw,'b')+'</div>';
    const shut=()=>{b.remove();document.body.style.overflow='';$('#allb').focus()};document.body.appendChild(b);document.body.style.overflow='hidden';$('#bkx').onclick=shut;$('#bkx').focus();
    const pickSq=e=>{const s=e.target.closest('[data-w]');if(!s)return;shut();go(+s.dataset.w);scrollTo(0,0)};b.querySelector('.kbl').onclick=pickSq;
    b.addEventListener('keydown',e=>{if(e.key==='Escape')shut();else if((e.key==='Enter'||e.key===' ')&&e.target.closest('[data-w]')){e.preventDefault();pickSq(e)}});
  }
  function burst(){if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;const c=$('#conf'),k=['#FFDB8E','#FFB8CB','#8FD3BC','#FFFFFF','#CDB8F0'];for(let i=0;i<44;i++){const s=document.createElement('span');if(i%3===0){s.textContent='✦';s.style.color=k[i%5]}else s.style.background=k[i%5];s.style.left=Math.random()*100+'%';s.style.animationDuration=(2.4+Math.random()*2)+'s';s.style.animationDelay=Math.random()*.7+'s';c.appendChild(s);setTimeout(()=>s.remove(),5600)}}
  const CE=MS.concat([[14,'Welcome to trimester 2!','Many moms feel a burst of energy from here.'],[28,'Welcome to trimester 3!','The home stretch begins.'],[39,'Full term!','Baby is full term and ready for the world.']]).sort((a,b)=>a[0]-b[0]);
  const lc=CE.filter(c=>c[0]<=cw).pop(),seen=store.get('@@PK@@-seen');
  function celebrate(c){$('#celeb').innerHTML='<div class="cel"><b>'+(MS.includes(c)?'Milestone reached: ':'')+c[1]+'</b><span>'+c[2]+'</span><button class="link" id="cx">Dismiss</button></div>';$('#cx').onclick=()=>{$('#celeb').innerHTML=''};burst()}
  if(!seen)store.set('@@PK@@-seen',lc?lc[0]:0);else if(lc&&lc[0]>+seen){store.set('@@PK@@-seen',lc[0]);celebrate(lc)}

  