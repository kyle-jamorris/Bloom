const cw=Math.max(2,wk),sh=w=>{const x=new Date(due);x.setDate(x.getDate()-(280-7*w));return x},fd2=w=>sh(w).toLocaleDateString(undefined,{month:'short',day:'numeric'}),stg=$('#stage');
  MS.forEach(([w])=>{const d=document.createElement('i');d.dataset.w=w;d.style.left=((w-2)/38*100)+'%';$('#dots').appendChild(d)});
  const step=n=>{const v=Math.max(2,Math.min(40,view+n));if(v!==view){view=v;upd()}};
  $('#prev').onclick=()=>step(-1);$('#nxt').onclick=()=>step(1);
  let tx=null;stg.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
  stg.addEventListener('touchend',e=>{if(tx==null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(dx)>45)step(dx<0?1:-1)});
  $('#now').onclick=()=>{view=cw;upd()};
  function upd(){
    const r=R(view),e=pick(view),cur=view===cw,sealed=view>cw,tri=view<14?1:view<28?2:3;
    const px=Math.round(40+150*Math.cbrt(Math.max(r[3],.3)/3400)),pr=$('#prod');
    pr.style.width=pr.style.height=px+'px';pr.classList.toggle('sealed',sealed);
    pr.innerHTML='<svg viewBox="'+VB[view]+'">'+P[view]+'</svg>';
    $('#baby').innerHTML=baby(view);$('#baby').classList.toggle('sealed',sealed);
    $('#wk').textContent='Week '+view;
    $('#sub').textContent=sealed?'Unlocks around '+fd2(view):(cur?wk+' weeks, '+dd+(dd===1?' day':' days')+' · ':'')+'Trimester '+tri;
    $('#size').innerHTML=sealed?'A little surprise is waiting…':'About '+lead(r[1])+' <b>'+r[1]+'</b>';
    $('#meas').textContent=sealed?'Week '+view+' begins around '+fd2(view):(r[2]<0.1?'Microscopic':cm(r[2])+' ('+inch(r[2])+')')+' · '+wt(r[3]);
    $('#fn').textContent=sealed||r[2]<0.1?'':view<20?'Length measured head to rump':view===20?'Now measured head to heel, so the number jumps':'Length measured head to heel';
    $('#dev').textContent=sealed?'This week’s story stays sealed until it begins. Check back then.':e[1];
    {const t=$('#mom');if(t)t.textContent=sealed?'Coming soon.':e[2]}
    {const s=$('#safe'),n=s&&!sealed&&SAFE[view]||[];if(s){s.hidden=!n.length;$('#safet').replaceChildren(...n.map(t=>Object.assign(document.createElement('p'),{textContent:t})))}}
    $('#refl').textContent=sealed?'':RF[view-2];$('.rw').style.display=sealed?'none':'';
    $('#jf').style.width=((cw-2)/38*100)+'%';$('#vm').style.left=((view-2)/38*100)+'%';
    document.querySelectorAll('#dots i').forEach(d=>d.classList.toggle('on',+d.dataset.w<=cw));
    const lim=Math.min(view,cw),m1=MS.filter(m=>m[0]<=lim).pop(),m2=MS.find(m=>m[0]>lim);
    $('#mw').textContent=m1?'Reached around '+fd2(m1[0]):'Coming up';
    $('#mt').textContent=m1?m1[1]:'Your first milestone';
    $('#md').textContent=m1?m1[2]:'Sealed until around '+fd2(MS[0][0]);
    $('#mn').textContent=m2?(m2[0]>cw?'Next: a surprise around '+fd2(m2[0]):'Next: '+m2[1]+', around '+fd2(m2[0])):'';
    $('#prev').disabled=view<=2;$('#nxt').disabled=view>=40;
    $('#now').style.visibility=cur?'hidden':'visible';
    let t;
    if(cur){t=left>0?(left===1?'1 day to go':left+' days to go'):left===0?'Due today! 🎉':Math.abs(left)+' days past due. Any moment now 💛';}
    else t=view<cw?'A look back':'A peek ahead';
    $('#pill').textContent=t;
  }
  function burst(){if(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)return;const c=$('#conf'),k=['#FFDB8E','#FFB8CB','#8FD3BC','#FFFFFF','#CDB8F0'];for(let i=0;i<44;i++){const s=document.createElement('span');if(i%3===0){s.textContent='✦';s.style.color=k[i%5]}else s.style.background=k[i%5];s.style.left=Math.random()*100+'%';s.style.animationDuration=(2.4+Math.random()*2)+'s';s.style.animationDelay=Math.random()*.7+'s';c.appendChild(s);setTimeout(()=>s.remove(),5600)}}
  const CE=MS.concat([[14,'Welcome to trimester 2!','Many moms feel a burst of energy from here.'],[28,'Welcome to trimester 3!','The home stretch begins.'],[39,'Full term!','Baby is full term and ready for the world.']]).sort((a,b)=>a[0]-b[0]);
  const lc=CE.filter(c=>c[0]<=cw).pop(),seen=store.get('@@PK@@-seen');
  function celebrate(c){$('#celeb').innerHTML='<div class="cel"><b>'+(MS.includes(c)?'Milestone reached: ':'')+c[1]+'</b><span>'+c[2]+'</span><button class="link" id="cx">Dismiss</button></div>';$('#cx').onclick=()=>{$('#celeb').innerHTML=''};burst()}
  if(seen===null)store.set('@@PK@@-seen',lc?lc[0]:0);else if(lc&&lc[0]>+seen){store.set('@@PK@@-seen',lc[0]);celebrate(lc)}

  