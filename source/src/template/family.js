const FK='bloomfam',API=(window.BLOOM_API||'').replace(/\/$/,''),HERO=@@HERO_JSON@@;
@@FAMILY_BANKS@@
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sv=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>',PIN=sv('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>');
const COL=['#8FD3BC','#FFB8CB','#CDB8F0','#FFDB8E','#9CCBF2','#F6B38E'],ini=n=>n.replace(/^(dr\.?|mrs?\.?|ms\.?)\s+/i,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('')||'?';
const mq=c=>encodeURIComponent(c.name+(c.addr?', '+c.addr:'')),maps=c=>'<a class="ab2 map" href="https://maps.apple.com/?q='+mq(c)+'" target="_blank" rel="noopener">'+PIN+'Apple Maps</a><a class="ab2 map" href="https://www.google.com/maps/search/?api=1&amp;query='+mq(c)+'" target="_blank" rel="noopener">'+PIN+'Google Maps</a>';
let view=0,due=null,tok='',V=null;
const SHARE=sv('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>').replace('<svg ','<svg style="width:18px;height:18px;vertical-align:-3px" ');
// Only for iPhones that can't be offered notes. The notes card explains the Home Screen too, so nobody gets both.
function installBanner(){if(!onIOS||installed||noteState()==='add'||store.get(FK+'-nobanner'))return '';return '<div class="nudge" id="inst"><b>Keep this on your Home Screen</b><span>Tap the Share button '+SHARE+' at the bottom of Safari, then choose “Add to Home Screen.”</span><button class="ab2" id="instx">Got it</button></div>'}
// ---- Notes: weekly, and when the parents send the game. Off until someone taps, and never offered to a phone or a server that can't do it. ----
// "-push" remembers yes or no for each link opened on this phone, and "-nonote" that the card was put away.
let spot='',checked=false;const NK=FK+'-push',ios=navigator.userAgent.match(/ OS (\d+)_(\d+)/),oldIOS=onIOS&&ios&&+ios[1]+ios[2]/100<16.04;
const notes=()=>{try{return JSON.parse(store.get(NK))||{}}catch(e){return{}}},setNote=on=>store.set(NK,JSON.stringify(Object.assign(notes(),{[tok]:on})));
const NOTE={ask:'About one a week. When your phone asks, tap Allow.',
  add:'In Safari, tap Share '+SHARE+' (on newer iPhones, it’s in the menu by the web address) and choose “Add to Home Screen.” Then open Knit Together from there and tap “Turn on.”',
  again:'This icon can’t get notes yet. Remove it from your Home Screen, open the link you were sent, and add it again. If that doesn’t help, your phone may need an update.'};
function noteState(){if(!V||!V.n||oldIOS)return '';if(onIOS&&!installed)return 'add';if(!pushOK())return onIOS?'again':'';const p=Notification.permission;return p==='denied'?tok in notes()?'blocked':'':p==='granted'&&notes()[tok]?'on':'ask'}
// One card at the top until it's answered, then one quiet line at the bottom. After a tap, the answer appears where the tap was.
function rNote(say){
  const end=$('#noteb'),s=noteState(),card=NOTE[s]&&!store.get(FK+'-nonote'),n=$('#note')||document.createElement('div');n.remove();if(!end||!s)return;n.id='note';
  n.innerHTML=card?`<div class="nudge"${s==='add'?' id="inst"':''}><b>Get a note when there’s something new</b><span>${say||NOTE[s]}</span>${s==='ask'?'<button class="ab2 cal" id="non">Turn on</button><button class="link" id="nshut">Not now</button>':'<button class="ab2" id="instx">Got it</button>'}</div>`
    :'<p class="nline">'+(s==='blocked'?'Notes are blocked on this phone. You can allow them in its settings.':s==='on'?(say||'You’ll get a note when there’s something new.')+' <button class="link" id="noff">Turn off</button>':s==='ask'?(say||'Notes are off.')+' <button class="link" id="non">Turn on</button>':'You can get a note when there’s something new. <button class="link" id="nhow">Show me how</button>')+'</p>';
  (spot?spot==='top':card)?$('#gift').appendChild(n):end.appendChild(n);
  const on=(q,f)=>{const b=n.querySelector(q);if(b)b.onclick=f},shut=()=>{store.set(FK+'-nonote','1');spot='end';rNote()};
  on('#non',()=>{spot=n.parentNode===end?'end':'top';turnOn()});on('#noff',turnOff);on('#nshut',shut);on('#instx',()=>{store.set(FK+'-nobanner','1');shut()});on('#nhow',()=>{store.set(FK+'-nonote','');rNote()});
}
const reg=()=>navigator.serviceWorker.register('sw.js'),tell=(method,b)=>timed(fetch(API+'/v/'+tok+'/push',{method,headers:{'content-type':'application/json'},body:JSON.stringify(b)}),15000);
const putNote=async sub=>{let tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}return (await tell('PUT',{sub:sub.toJSON(),tz})).status};
async function turnOn(){
  const at=spot,b=$('#non');let say='';b.disabled=true;b.textContent='One moment…';
  try{
    const ok=await Notification.requestPermission();setNote(0); // asking comes first, because the phone only allows it right after a tap
    if(ok==='granted'){
      const r=await reg();await timed(navigator.serviceWorker.ready,15000);const k=await timed(fetch(API+'/k'),15000);if(!k.ok)throw k.status;
      const st=await putNote(await subscribePush(r,(await k.json()).key));
      if(st===403||st===404){load();return} // paused or removed while the page was open
      if(st===409)say='This link already sends notes to four phones. Ask for a link of your own.';else if(st===200){setNote(1);store.set(FK+'-nonote','')}else throw st;
    }
  }catch(e){console.error('Bloom notes',e);say='That didn’t work. Check your connection and try again.'}
  spot=at;rNote(say);
}
async function turnOff(){
  let ok=false;$('#noff').disabled=true;
  try{const sub=await (await reg()).pushManager.getSubscription();ok=!sub;if(sub){
    try{const r=await tell('DELETE',{endpoint:sub.endpoint});ok=r.ok||r.status===404}catch(e){}
    if(!Object.entries(notes()).some(([t,on])=>on&&t!==tok))ok=await sub.unsubscribe()||ok}} // unless another family's link on this phone still needs it
  catch(e){console.error('Bloom notes',e)}
  if(ok){setNote(0);store.set(FK+'-nonote','1')}rNote(ok?'':'That didn’t work. Try again when you’re online.');
}
// Once per visit: if the phone or the server lost track, put it right.
async function checkNote(){if(checked||noteState()!=='on')return;checked=true;
  try{const sub=await (await reg()).pushManager.getSubscription();if(!sub||await putNote(sub)===409){setNote(0);rNote()}}catch(e){}}
function gift(v){const g=v.g;if(!g)return '';return '<div class="gift"><h2>'+(g.done?'It’s a '+g.sex+'!':'A little game for you')+'</h2><p>'+(g.done?'Now you know our news.':'Help the lamb knit a blanket for baby. It takes about a minute.')+'</p><button class="btn" id="gplay">'+(g.done?'Play it again':'Play')+'</button></div>'}
function playG(){openReveal({who:'friend',answer:async()=>{const r=await fetch(API+'/v/'+tok+'/answer',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});if(!r.ok)throw new Error(r.status);return (await r.json()).sex}},load)}
function msg(t,x){app.innerHTML='<div class="intro"><span class="fruit">🐑</span><h1>Knit Together</h1><p class="soft" style="margin-top:8px">'+t+'</p></div>'+(x||'')}
// The same plain page for every link that isn't in use, whatever the reason, so it gives nothing away. Wording is in src/messages/paused.txt.
function quiet(){closeReveal();closeLook();view=0;store.set(FK+'-seen','');app.innerHTML='<div class="intro"><h1>'+REST.restTitle+'</h1><p style="margin-top:12px">'+REST.restBody+'</p><p class="soft small" style="margin-top:28px">'+REST.restLink+'</p></div>'}
function extra(v){
  let h='';const cl=id=>(v.clinics||[]).find(x=>x.id===+id),pv=id=>(v.team||[]).find(x=>x.id===+id),dn=a=>Math.round((parse(a.d)-today())/DAY);
  if(v.appts){const up=v.appts.filter(a=>a.d&&dn(a)>=0).sort((x,y)=>(x.d+x.t).localeCompare(y.d+y.t));
    h+='<div class="ph"><h2 class="sec">Upcoming appointments</h2></div>'+(up.length?up.map(a=>{const dt=parse(a.d),c=cl(a.c),p=pv(a.p),w=[p?esc(p.name):'',c?esc(c.name):''].filter(Boolean).join(' · ');return `<div class="ai fv"><div class="dbk"><small>${dt.toLocaleDateString(undefined,{month:'short'}).toUpperCase()}</small><b>${dt.getDate()}</b></div><div class="ac"><b>${esc(a.n)}</b><span class="soft small">${dt.toLocaleDateString(undefined,{weekday:'short'})}${a.t?' at '+new Date(2000,0,1,...a.t.split(':').map(Number)).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):''}</span>${w?`<span class="soft small">${w}</span>`:''}</div></div>`}).join(''):'<p class="soft small">Nothing scheduled right now.</p>')}
  if(v.team&&v.team.length)h+='<div class="ph"><h2 class="sec">Care team</h2></div>'+v.team.map((p,i)=>{const c=cl(p.c);return `<div class="ai fv"><div class="av" style="background:${COL[i%COL.length]}">${esc(ini(p.name))}</div><div class="ac"><b>${esc(p.name)}</b><span class="soft small">${esc(p.role)}</span>${c?`<span class="soft small">${esc(c.name)}</span>`:''}</div></div>`}).join('');
  if(v.clinics&&v.clinics.length)h+='<div class="ph"><h2 class="sec">Clinics</h2></div>'+v.clinics.map(c=>`<div class="ai fv"><div class="pn">${PIN}</div><div class="ac"><b>${esc(c.name)}</b>${c.addr?`<span class="soft small">${esc(c.addr)}</span>`:''}<div class="acts" style="display:flex">${maps(c)}</div></div></div>`).join('');
  return h}
function render(v){
  V=v;if(v.rest){quiet();return}
  due=parse(v.due);
  const left=Math.round((due-today())/DAY);if(left<=-14){quiet();return}
  const g=Math.max(0,280-left),wk=Math.min(40,Math.floor(g/7)),dd=g%7,RF=v.role==='Grandparent'?RFG:RFF;
  if(!view)view=Math.max(2,wk);
  app.innerHTML='<div id="gift">'+gift(v)+installBanner()+'</div>'+HERO+'<div id="fresh"></div><div class="card dev"><button class="bb tap" id="baby" aria-label="Look closer at baby"></button><div><h2>What’s happening</h2><p id="dev"></p></div></div><div class="card mom"><div class="rw" style="border:0;margin:0;padding:0"><small>A quiet word for you</small><p class="refl" id="refl"></p></div></div>'+extra(v)+'<div id="noteb"></div><footer>Shared with you by the baby’s parents. Knit Together is a family keepsake, not medical advice.</footer>';
  if($('#gplay'))$('#gplay').onclick=playG;
  if($('#instx'))$('#instx').onclick=()=>{store.set(FK+'-nobanner','1');$('#inst').remove()};
  $('#hi').textContent='Hello, '+v.name+' 💛';
  @@JOURNEY@@
  upd();rNote();checkNote();
}
async function load(){
  // Nothing is kept to show later: a saved week could be one the parents have since paused. Older versions saved one, so clear it.
  store.set(FK+'-cache','');spot='';hold(true);
  try{const r=await timed(fetch(API+'/v/'+tok),8000);
    if(r.status===404){store.set(FK+'-tok','');tok='';quiet()}
    else{if(!r.ok)throw 0;render(await r.json())}}
  catch(e){closeReveal();app.innerHTML='<div class="intro"><p>'+REST.noSignal+'</p></div>'}
  hold(false);
}
const parseTok=t=>{t=String(t).trim();const m=t.match(/[?&]t=([\w-]+)/);return m?m[1]:t.split('#').pop()};
function ask(){msg('Copy the invite link you were sent, then paste it here to open the baby’s page.','<div class="card" style="margin-top:20px"><input type="text" id="pl" placeholder="Paste your invite link" autocapitalize="off" autocorrect="off"><div class="arow"><button class="btn" id="pgo">Open</button></div><button class="btn alt" id="ppb" style="width:100%;margin-top:10px">Paste from clipboard</button></div>');
  $('#ppb').onclick=()=>{if(navigator.clipboard&&navigator.clipboard.readText)navigator.clipboard.readText().then(t=>{$('#pl').value=t}).catch(()=>{$('#pl').focus()});else $('#pl').focus()};
  $('#pgo').onclick=()=>{const t=parseTok($('#pl').value);if(t.length<16){$('#pl').focus();return}tok=t;store.set(FK+'-tok',t);try{history.replaceState(null,'',location.pathname+'?t='+t)}catch(e){}load()}}
const qs=new URLSearchParams(location.search),hsh=(location.hash||'').slice(1),found=qs.get('t')||(hsh.length>=16?hsh:'');
if(found.length>=16){tok=found;store.set(FK+'-tok',found);try{history.replaceState(null,'',location.pathname+'?t='+found)}catch(e){}}else tok=store.get(FK+'-tok')||'';
if(!API)msg('This page isn’t connected yet. Please try again later.');else if(!tok)ask();else load();
document.addEventListener('visibilitychange',()=>{if(!tok||!API)return;if(document.hidden)hold(true);else load()});window.addEventListener('online',()=>{if(tok&&API)load()});
