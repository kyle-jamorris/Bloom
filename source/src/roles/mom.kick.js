// The two hours start when she taps Start (or at the first movement, if she taps the foot first), so feeling nothing at all still gets the message.
  // The start, count and finish are saved, and the time always comes from the clock, so locking the phone or closing the page loses nothing.
  const KK='@@PK@@-kickcount',ZERO={s:0,n:0,e:0},WARN='Call your provider right away.';let k={...ZERO};
  try{const o=JSON.parse(store.get(KK)||'{}');for(const x in k)k[x]=+o[x]||0}catch(e){}
  // An unfinished count stays until she taps Start over. A finished one clears the next day, and any count clears if the app was paused after it began.
  if(k.e&&iso(new Date(k.e))!==iso(today())||k.s<(+store.get('@@PK@@-restu')||0))k={...ZERO};
  const mm=t=>{const s=Math.floor(t/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')},put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
  const at=t=>{const d=new Date(t);return(iso(d)===iso(today())?'':d.toLocaleDateString(undefined,{weekday:'short'})+' ')+'at '+d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})};
  const kr=()=>{if(!$('#kc')||wk<24)return;
    const el=Math.max(0,(k.e||Date.now())-k.s),over=!!k.s&&el>=72e5;
    put($('#kc'),!k.s?'Ready when you are':k.n>=10?'10 movements in '+mm(el):k.n+' of 10 · '+mm(el));
    const msg=!k.s?'Tap Start, then tap the foot each time you feel a movement.':k.n>=10?(over?'That took over 2 hours. '+WARN:'Done. Every baby has a pattern, so call your provider if it changes.'):over?'Over 2 hours with fewer than 10 movements. '+WARN:'Your two hours end '+at(k.s+72e5)+'. Bloom can’t alert you while your phone is locked, so check back then.';
    put($('#kn'),msg);$('#kn').classList.toggle('soft',!over);$('#kstart').style.display=k.s?'none':'';$('#kreset').style.display=k.s?'':'none';
    // The counter sits at the bottom of More, so the message also shows at the top of every tab.
    let b=$('#kalert');if(!over){if(b)b.remove();return}
    if(!b){b=document.createElement('div');b.id='kalert';b.className='nudge';b.setAttribute('role','alert');b.innerHTML='<b>Kick counter</b><span style="color:var(--ink)"></span><button class="ab2" id="kopen">Open the kick counter</button>';app.prepend(b);$('#kopen').onclick=()=>{go('m');const c=$('#kcard');if(c.scrollIntoView)c.scrollIntoView({block:'center'})}}
    put(b.querySelector('span'),'Started '+at(k.s)+'. '+msg)};
  const kset=n=>{k=n;store.set(KK,JSON.stringify(k));kgo()},kgo=()=>{clearInterval(window.__bloomKick);if(k.s&&!k.e)window.__bloomKick=setInterval(kr,1000);kr()};
  $('#kstart').onclick=()=>kset({s:Date.now(),n:0,e:0});
  $('#kick').onclick=()=>{if(k.n>=10)return;const t=Date.now(),n=k.n+1;kset({s:k.s||t,n,e:n>=10?t:0})};
  $('#kreset').onclick=()=>kset({...ZERO});kgo();
