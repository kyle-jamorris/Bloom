let due=null,view=0,kicks=0;

const PK='@@PK@@';
const TITLE=document.title;
// ---- Pause the app ----
// One pause quiets mom, dad and the family pages together. Each is turned back on separately, so one parent can't put a countdown back on the other's phone.
// p is when the latest pause began. m, d and f are the pause that mom, dad and family were turned back on from, so each is quiet while p is newer.
// These numbers only grow, and phones and server merge them by keeping the larger, so no order of syncing, wrong clock or older phone can undo a pause.
// The wording is in src/messages/paused.txt and loss.txt.
const ME='@@ROLE@@'[0],restMax=(a,b)=>Object.fromEntries(['p','m','d','f'].map(k=>[k,Math.max(+(a||{})[k]||0,+(b||{})[k]||0)]));
const restAt=()=>{try{return restMax(JSON.parse(store.get(PK+'-rest')||'{}'))}catch(e){return restMax()}},quiet=(who=ME)=>{const r=restAt();return r.p>r[who]},restMeta=r=>r&&r.p?{rest:restMax(r)}:{};
// A new pause also turns off this phone's weekly notices until someone turns them on again, and clears "-seen" so milestones that pass meanwhile go by without confetti.
function setRest(r){const was=restAt(),now=restMax(was,r);if(JSON.stringify(now)===JSON.stringify(was))return;store.set(PK+'-rest',JSON.stringify(now));if(now.p===was.p)return;
  store.set(PK+'-seen','');try{const n=JSON.parse(store.get(PK+'-push')||'null');if(n){n.w=n.g=n.q=0;store.set(PK+'-push',JSON.stringify(n))}}catch(e){}}
const calls=t=>t.replace(/\b1-\d{3}-\d{3}-\d{4}\b|\b(988|911)\b/g,n=>`<a href="tel:${n.replace(/\D/g,'')}">${n}</a>`).replace(/\bmend\.org\b/,'<a href="https://www.mend.org" target="_blank" rel="noopener noreferrer">mend.org</a>');
const lines=(...a)=>a.filter(Boolean).map(t=>'<p>'+calls(t)+'</p>').join(''),list=a=>'<ul>'+a.map(t=>'<li>'+calls(t)+'</li>').join('')+'</ul>';
const sheet=(id,title,body,yes,no)=>`<div class="sheet" id="${id}" role="dialog" aria-modal="true" aria-labelledby="${id}-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="${id}-t">${title}</h2><button class="link" data-close>Close</button></div><div class="qtx" style="margin-top:12px">${body}</div>${yes?`<div class="arow"><button class="btn" id="qgo">${yes}</button><button class="link" data-close>${no}</button></div>`:''}</div></div>`;
let lookBack=false;
const MOON='<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="57" fill="var(--glow)"/><path transform="translate(33 33) scale(2.25)" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="var(--soft)"/></svg>';
function setup(msg,canCancel){
  app.innerHTML=`<div class="intro"><span class="fruit">@@SETUP_EMOJI@@</span><h1>${canCancel?'Update your date':'Congratulations, @@CONGRATS@@'}</h1>
  <p class="soft" style="margin-top:8px">@@SETUP_INTRO@@</p></div>
  <div class="card" style="margin-top:22px">
  <label for="mode" style="margin-top:0">I know my…</label>
  <select id="mode"><option value="due">Due date</option><option value="ivf">IVF embryo transfer date</option><option value="lmp">First day of my last period</option></select>
  <div id="agebox" style="display:none"><label for="age">Embryo age at transfer</label><select id="age"><option value="5">Day 5 (blastocyst)</option><option value="3">Day 3</option><option value="6">Day 6</option></select></div>
  <label for="dt" id="dtl">Due date</label><p class="hint2">Tap the box to open the calendar</p><input type="date" id="dt"><p class="pv" id="pv"></p>
  <p class="err" id="err">${msg||''}</p>
  <button class="btn" id="go" style="width:100%;margin-top:6px">${canCancel?'Save date':'Start my journey'}</button>${canCancel?'<button class="link" id="cancel" style="display:block;margin:12px auto 0">Cancel</button>':''}</div>
  ${!canCancel&&window.BLOOM_API?'<div style="text-align:center;margin-top:14px"><button class="link" id="sjoin">I have a pairing code</button><div id="sjbox" style="display:none;margin-top:8px"><input type="text" id="sjc" placeholder="Paste your pairing code" autocapitalize="off" autocorrect="off"><p class="pv" id="sjerr"></p><button class="btn alt" id="sjgo" style="width:100%">Join</button></div></div>':''}<footer>Your date stays on this device unless you turn on sync.</footer>`;
  const pv=()=>{const v=$('#dt').value;if(!v){$('#pv').textContent='';return}const m=$('#mode').value,d=parse(v);if(m==='lmp')d.setDate(d.getDate()+280);if(m==='ivf')d.setDate(d.getDate()+266-(+$('#age').value));$('#pv').textContent='That makes your due date '+d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})};
  ['dt','mode','age'].forEach(i=>{$('#'+i).addEventListener('change',pv);$('#'+i).addEventListener('input',pv)});
  if($('#sjoin')){$('#sjoin').onclick=()=>{$('#sjbox').style.display='block';$('#sjc').focus()};
    $('#sjgo').onclick=async()=>{const m=$('#sjc').value.trim().match(/^BLOOM1\.([\w-]+)\.([\w-]+)$/);if(!m){$('#sjerr').textContent='That code doesn’t look right.';return}
      try{const r=await fetch(window.BLOOM_API.replace(/\/$/,'')+'/h/'+m[1],{headers:{'x-ek':m[2]}});if(!r.ok)throw 0;const d=(await r.json()).data||{},mt=d.meta||{};if(!mt.due)throw 0;
        store.set(PK+'-hh',JSON.stringify({hid:m[1],ek:m[2]}));store.set(PK+'-due',mt.due);store.set(PK+'-src',mt.src||'');store.set(PK+'-metau',mt.u||0);store.set(PK+'-appts',JSON.stringify(d.A||[]));store.set(PK+'-team',JSON.stringify({p:d.P||[],c:d.C||[]}));store.set(PK+'-inv',JSON.stringify(d.inv||[]));setRest(mt.rest);due=parse(mt.due);view=null;main()}
      catch(e){$('#sjerr').textContent='Couldn’t join with that code. Check it and your connection.'}}}
  if(canCancel){$('#dt').value=iso(due);$('#cancel').onclick=()=>main();pv()}
  $('#mode').onchange=()=>{const m=$('#mode').value;$('#agebox').style.display=m==='ivf'?'block':'none';$('#dtl').textContent=m==='ivf'?'Transfer date':m==='lmp'?'First day of last period':'Due date'};
  $('#go').onclick=()=>{
    const v=$('#dt').value;if(!v){$('#err').textContent='Pick a date to continue.';return}
    let d=parse(v);const m=$('#mode').value;if(m==='lmp')d.setDate(d.getDate()+280);if(m==='ivf')d.setDate(d.getDate()+266-(+$('#age').value));const fd=x=>x.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),e0=parse(v),srcTxt=m==='ivf'?'IVF, Day '+$('#age').value+' transfer on '+fd(e0):m==='lmp'?'Based on last period on '+fd(e0):'Due date entered';
    d=new Date(d.getFullYear(),d.getMonth(),d.getDate());
    const left=Math.round((d-today())/DAY);
    if(left<-14||left>290){$('#err').textContent='That date doesn’t look right. Check the date and try again.';return}
    store.set('@@PK@@-due',iso(d));store.set('@@PK@@-src',srcTxt);store.set('@@PK@@-metau',Date.now());due=d;view=null;main();
  };
}

function main(){
  const left=Math.round((due-today())/DAY),g=Math.max(0,280-left),wk=Math.min(40,Math.floor(g/7)),dd=g%7,cw=Math.max(2,wk),rest=quiet(),mine=+store.get(PK+'-restby')===restAt().p,late=left<=-14&&!rest,scene=!rest&&!(late&&!lookBack);
  if(rest)closeReveal();
  if(rest)closeLook();document.title=rest?'Knit Together':TITLE;
  if(view===null)view=Math.max(2,wk);
  const dueTxt=due.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  const C=2*Math.PI*112;
  // These sheets sit outside the tabs, because they open from more than one of them.
  const sheets=!rest?sheet('s-q',REST.ask,'',REST.yes,REST.no):`${sheet('s-l',LOSS.sorry,lines(LOSS.nothing,LOSS.noRight,LOSS.own)+(LOSS.verseLink&&LOSS.verse?`<details class="add"><summary>${LOSS.verseLink}</summary>${lines(LOSS.verse,LOSS.verseWhy)}</details>`:'')+`<h3>${LOSS.people}</h3>`+list(LOSS.person)+lines(LOSS.crisis,LOSS.private))}
    ${sheet('s-w',LOSS.callTitle,lines(LOSS.emergency,LOSS.pregnant)+(LOSS.sign.length?lines(LOSS.callLead)+list(LOSS.sign):lines(LOSS.cdcLead)+`<div class="acts" style="display:flex"><a class="ab2 cal" href="https://www.cdc.gov/hearher/maternal-warning-signs/index.html" target="_blank" rel="noopener">${LOSS.cdcLink}</a></div>`)+lines(LOSS.mood,LOSS.tell,LOSS.unsure))}
    ${sheet('s-q',REST.backAsk,'',REST.backYes,REST.backNo)}`;
  app.innerHTML=`<div class="pg on" id="pg-j">${rest?`<h1 class="gr">${REST.title}</h1><div class="card quiet"><p id="qst"></p>${mine?lines(REST.nothing):lines(REST.other,REST.checkIn)}</div>
  <div class="qlinks"><button class="ab2" data-q="s-l">${LOSS.lossLink}</button><button class="ab2" data-q="s-w">${LOSS.callTitle}</button><button class="ab2" data-q="s-q">${REST.back}</button></div>`:!scene?`<h1 class="gr">${REST.lateTitle}</h1><div id="gift"></div><div id="next"></div><div class="card"><p>${REST.late}</p></div><button class="link" id="lookb">${REST.lookBack}</button>`:`<div id="gift"></div>
  @@HERO@@<div id="fresh"></div><div id="nudge"></div>
  
<div class="card dev"><button class="bb tap" id="baby" aria-label="Look closer at baby"></button><div><h2>What’s happening</h2><p id="dev"></p></div></div>
  <div class="card mom"><h2>@@PRACTICAL_TITLE@@</h2><p id="mom"></p><div class="gtk" id="safe" role="note" aria-labelledby="safeh" hidden><h3 id="safeh">Good to know${'@@ROLE@@'==='dad'?' for her':''}</h3><div id="safet"></div></div><div class="rw"><small>A quiet word</small><p class="refl" id="refl"></p></div></div>`}
  </div><div class="pg" id="pg-a"><div class="ph"><h1 class="gr">Appointments</h1><button class="btn sm" id="aopen">+ Add</button></div>
  <div id="alist"></div>
  <p class="soft small" id="aline" style="margin-top:6px">Reminders appear here when you open Knit Together. Use Add to Google Calendar for phone alerts.</p>
  <div class="sheet" id="s-a" role="dialog" aria-modal="true" aria-labelledby="s-a-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-a-t">New appointment</h2><button class="link" data-close>Close</button></div>${rest?'':'<p class="soft small" style="margin-top:10px">Quick add</p><div class="chips" id="chips"></div>'}<label class="fl" for="at">What</label><input type="text" id="at" placeholder="Appointment${rest?'':' (e.g. @@APPT_PLACEHOLDER@@)'}"><label class="fl" for="ad">Date</label><input type="date" id="ad"><label class="fl" for="atm">Time (optional)</label><input type="time" id="atm"><label class="fl" for="ap">Provider (optional)</label><select id="ap"></select><label class="fl" for="ac">Clinic (optional)</label><select id="ac"></select><p class="hint2" id="ahint"></p><div class="arow"><button class="btn" id="aadd">Add appointment</button></div></div></div>
  </div><div class="pg" id="pg-m"><h1 class="gr">More</h1>
  ${rest?`<div class="card due"><b>${REST.title}</b><button class="link" data-q="s-q">${REST.back}</button></div>`:`<div class="card due"><div><b id="dueline"></b><span class="soft small" id="srcline"></span></div><button class="link" id="chg">Change</button></div>
  <button class="link" id="qopen" data-q="s-q" style="color:var(--soft);margin:-10px 0 0 8px">${REST.link}</button>`}
  <div class="ph"><h2 class="sec">Family</h2><button class="btn sm" id="iopen">+ Invite</button></div><p class="soft small" id="ihint" style="margin:-4px 0 10px"></p><div class="acts" id="fsw" style="margin:0 0 12px"></div><button class="ai fold" id="ifold" type="button" aria-expanded="false" aria-controls="ilist"></button><div id="ilist"></div>
  <div class="card" id="syncc" style="margin-top:14px"><h2>Sharing</h2><p class="soft small" id="syncst"></p><div class="acts" style="display:flex" id="syncb"></div></div>
  <div class="card" id="ncard" style="margin-top:14px"><h2>Notifications</h2><p class="soft small" id="nst"></p><div id="nopts" style="display:none">${rest?'':'<label class="ck"><input type="checkbox" id="nw">When a new week unlocks</label><label class="ck"><input type="checkbox" id="ng">Something new growing, midweek</label><label class="ck"><input type="checkbox" id="nq">A quiet word, later in the week</label>'}<label class="ck"><input type="checkbox" id="na">The evening before an appointment</label></div><div class="acts" style="display:flex" id="nb"></div></div>
  ${rest?'':`<div class="card" id="gcard" style="margin-top:14px;display:none"><h2>Boy or girl?</h2><p class="soft small" id="gst"></p><div class="acts" style="display:flex" id="gb"></div></div>
  <div class="sheet" id="s-g" role="dialog" aria-modal="true" aria-labelledby="s-g-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-g-t">Boy or girl?</h2><button class="link" data-close>Close</button></div><p style="margin-top:12px">Pick the answer. It stays hidden on the server, and nobody sees it until they play the game.</p><div class="gpick"><button class="g" data-gs="girl" aria-pressed="false">Girl</button><button class="b" data-gs="boy" aria-pressed="false">Boy</button></div><p class="err" id="gerr"></p><div class="arow"><button class="btn" id="gsave">Save it</button></div></div></div>`}
  <div class="ph"><h2 class="sec">Care team</h2><button class="btn sm" id="popen">+ Add</button></div><div id="plist"></div>
  <div class="ph"><h2 class="sec">Clinics</h2><button class="btn sm" id="copen">+ Add</button></div><div id="clist"></div>
  <div class="sheet" id="s-i" role="dialog" aria-modal="true" aria-labelledby="s-i-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-i-t">Invite someone</h2><button class="link" data-close>Close</button></div><div id="iform"><label class="fl" for="in">Name</label><input type="text" id="in" placeholder="e.g. Grandma Sue"><label class="fl" for="ir">Who are they?</label><select id="ir"></select><p class="soft small" style="margin-top:14px">${rest?REST.inviteHint:'<b>Baby development is always shared.</b> Choose anything extra:'}</p><label class="ck"><input type="checkbox" id="ia">Upcoming appointments</label><label class="ck"><input type="checkbox" id="it">Care team (names and roles)</label><label class="ck"><input type="checkbox" id="ic">Clinics and addresses</label><p class="soft small">Phone numbers are never shared.</p><div class="arow"><button class="btn" id="iadd">Create link</button></div></div>
  <div id="ires" style="display:none"><p style="margin-top:12px">Send this link to <b id="irn"></b>. Anyone who has it can see what you chose to share. When they open it on an iPhone, the page shows how to add it to their Home Screen.</p><input type="text" id="ilk" readonly style="margin-top:10px"><div class="arow"><button class="btn" id="icp">Copy link</button><button class="btn alt" id="ish">Share</button></div><button class="link" id="idone" style="display:block;margin:10px auto 0">Done</button></div></div></div>
  <div class="sheet" id="s-j" role="dialog" aria-modal="true" aria-labelledby="s-j-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-j-t">Join with a code</h2><button class="link" data-close>Close</button></div><label class="fl" for="jc">Pairing code from your partner</label><input type="text" id="jc" placeholder="BLOOM1.…" autocapitalize="off" autocorrect="off"><p class="pv" id="jerr"></p><div class="arow"><button class="btn" id="jadd">Join</button></div></div></div>
  <div class="sheet" id="s-p" role="dialog" aria-modal="true" aria-labelledby="s-p-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-p-t">New provider</h2><button class="link" data-close>Close</button></div><div class="chips" id="rchips"></div><label class="fl" for="pr">Role</label><select id="pr"></select><label class="fl" for="pn">Name</label><input type="text" id="pn" placeholder="e.g. Dr. Rivera"><label class="fl" for="pph">Phone (optional)</label><input type="tel" id="pph" placeholder="(555) 555-5555"><label class="fl" for="pc">Clinic (optional)</label><select id="pc"></select><div class="arow"><button class="btn" id="padd">Add provider</button></div></div></div>
  <div class="sheet" id="s-c" role="dialog" aria-modal="true" aria-labelledby="s-c-t"><div class="sh-bg" data-close></div><div class="sh-box"><div class="sh-h"><h2 id="s-c-t">New clinic</h2><button class="link" data-close>Close</button></div><label class="fl" for="cn">Clinic name</label><input type="text" id="cn" placeholder="e.g. Valley Women’s Health"><label class="fl" for="ca">Address</label><input type="text" id="ca" placeholder="Street, city, state"><div class="arow"><button class="btn" id="cadd">Add clinic</button></div></div></div>
  ${rest?`<div class="qlinks" style="margin-top:18px"><button class="ab2" data-q="s-w">${LOSS.callTitle}</button></div>`:`@@KICK_HTML@@`}</div><nav class="tabs" aria-label="Main"><button data-t="a" aria-label="Appointments"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg><span>Appointments</span></button><button class="home on" data-t="j" aria-label="Journey" aria-current="page"><i class="ic" id="ticon"></i><span>Journey</span></button><button data-t="m" aria-label="More"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg><span>More</span></button></nav>${sheets}`;
  if(!rest){$('#dueline').textContent='Due '+dueTxt;$('#srcline').textContent=store.get('@@PK@@-src')||'';$('#chg').onclick=()=>{setup('',true)}}
  if($('#lookb'))$('#lookb').onclick=()=>{lookBack=true;store.set(PK+'-seen','');view=null;main()};
  if(scene)(()=>{$('#hi').textContent='@@GREETING@@';
  @@JOURNEY@@upd();if(wk<2)$('#pill').textContent='Very early days. Your journey begins here.'})();
  const TO=['a','j','m'],tabs=document.querySelectorAll('.tabs button');let curT='j';
  const go=(t,dir)=>{if(dir===undefined)dir=Math.sign(TO.indexOf(t)-TO.indexOf(curT));curT=t;document.querySelectorAll('.pg').forEach(p=>{const on=p.id==='pg-'+t;p.classList.toggle('on',on);p.classList.remove('fl','fr');if(on&&dir)p.classList.add(dir>0?'fr':'fl')});tabs.forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});window.scrollTo(0,0);if(t==='m')showNF()};
  tabs.forEach(b=>b.onclick=()=>go(b.dataset.t));if(!rest)$('#next').onclick=e=>{if(!e.target.closest('a'))go('a')};$('#ticon').innerHTML=rest?MOON:'<svg viewBox="-34 -60 80 74" aria-hidden="true">'+lamb(0,0,1)+'</svg>';
  window.__bloomGo=d=>{const i=TO.indexOf(curT)+d;if(i>=0&&i<TO.length)go(TO[i],d)};
  if(!window.__bloomSw){window.__bloomSw=1;let sx=0,sy=0,sk=false;document.addEventListener('touchstart',e=>{sk=!!e.target.closest('.stage,input,select,textarea,.sheet,.chips,.tabs,#rvbox');sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});document.addEventListener('touchend',e=>{if(sk||!window.__bloomGo||!document.querySelector('.pg'))return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.8)return;window.__bloomGo(dx<0?1:-1)})}
  // What the sheet says depends on whether sharing is on and anyone has a link, so it's filled in when it opens.
  document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const kin=hh&&live(INV).length;$('#s-q .qtx').innerHTML=rest?lines(hh&&REST.backOnly,REST.backWeek,REST.backNotices):lines(REST.any,hh?REST.both:REST.alone,REST.stops,kin&&REST.links,REST.silent,REST.kept);openSh(b.dataset.q)});
  $('#qgo').onclick=()=>{const p=restAt().p;if(rest)setRest({[ME]:p});else{const t=Math.max(Date.now(),p+1);store.set(PK+'-restby',t);setRest({p:t})}view=null;main();window.scrollTo(0,0)};

  if(!rest){if(wk<24)$('#kcard').style.display='none';
  @@KICK_JS@@}
  const KT='@@PK@@-team',ROLES=['Reproductive endocrinologist (REI)','OB/GYN','Midwife','Nurse practitioner (NP)','Doula','Pediatrician','Lactation consultant','Other'],COL=['#8FD3BC','#FFB8CB','#CDB8F0','#FFDB8E','#9CCBF2','#F6B38E'];
  let T={p:[],c:[]};try{T=JSON.parse(store.get(KT)||'')||T}catch(e){}
  T.p=T.p||[];T.c=T.c||[];
  const saveT=()=>{store.set(KT,JSON.stringify(T));syncSoon()},enc=encodeURIComponent,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ivf=(store.get('@@PK@@-src')||'').indexOf('IVF')===0,live=a=>a.filter(x=>!x.del),cl=id=>T.c.find(x=>x.id===+id&&!x.del),pv2=id=>T.p.find(x=>x.id===+id&&!x.del);
  const loc=c=>c.name+(c.addr?', '+c.addr:''),mq=c=>enc(loc(c));
  const sv=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>',I={call:sv('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),edit:sv('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),del:sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),pin:sv('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),cal:sv('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M12 13v5M9.5 15.5h5"/>')};
  const maps=c=>'<a class="ab2 map" href="https://maps.apple.com/?q='+mq(c)+'" target="_blank" rel="noopener">'+I.pin+'Apple Maps</a><a class="ab2 map" href="https://www.google.com/maps/search/?api=1&amp;query='+mq(c)+'" target="_blank" rel="noopener">'+I.pin+'Google Maps</a>';
  const setv=(el,v)=>{el.value=v;if(el.selectedIndex<0)el.selectedIndex=0};
  const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){return ''}})(),p2=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate()),ts=d=>ds(d)+'T'+p2(d.getHours())+p2(d.getMinutes())+'00';
  function gcal(a){
    const c=cl(a.c),pr=pv2(a.p),s=parse(a.d);let dates;
    if(a.t){const[h,m]=a.t.split(':').map(Number);s.setHours(h,m);const e=new Date(s.getTime()+36e5);dates=ts(s)+'/'+ts(e)}
    else{const e=new Date(s);e.setDate(e.getDate()+1);dates=ds(s)+'/'+ds(e)}
    const det=[pr?'With '+pr.name+(pr.role?' ('+pr.role+')':''):'',pr&&pr.phone?'Phone: '+pr.phone:'','Added from Knit Together'].filter(Boolean).join('\n');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text='+enc(a.n)+'&amp;dates='+dates+(tz?'&amp;ctz='+enc(tz):'')+'&amp;details='+enc(det)+(c?'&amp;location='+enc(loc(c)):'');
  }
  const ini=n=>n.replace(/^(dr\.?|mrs?\.?|ms\.?)\s+/i,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('')||'?';
  const PIN='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const openSh=id=>$('#'+id).classList.add('show'),closeSh=id=>$('#'+id).classList.remove('show');
  let edP=null,edC=null,A=[],ed=null;try{A=JSON.parse(store.get('@@PK@@-appts')||'[]')}catch(e){}
  const save=()=>{store.set('@@PK@@-appts',JSON.stringify(A));syncSoon()};
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{const id=b.closest('.sheet').id;(({'s-a':reset,'s-p':rstP,'s-c':rstC,'s-i':rstI,'s-g':rstG})[id]||(()=>closeSh(id)))()});
  ['plist','clist','alist','ilist'].forEach(id=>{const el=$('#'+id),tg=e=>{const r=e.target.closest('.ai');if(!r||e.target.closest('a,button'))return;r.classList.toggle('open');r.setAttribute('aria-expanded',r.classList.contains('open'))};el.addEventListener('click',tg);el.addEventListener('keydown',e=>{if(e.target.closest('a,button')||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();tg(e)})});
  $('#pr').innerHTML=ROLES.map(r=>'<option>'+r+'</option>').join('');
  const sg=ivf?[ROLES[0],ROLES[1]]:[ROLES[1],ROLES[2]];
  sg.forEach(r=>{const b=document.createElement('button');b.className='chip';b.textContent=r;b.onclick=()=>{$('#pr').value=r;$('#pn').focus()};$('#rchips').appendChild(b)});
  function fillSel(){
    const pc=$('#pc'),ap=$('#ap'),ac=$('#ac'),v=[pc.value,ap.value,ac.value],co='<option value="">None</option>'+live(T.c).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
    pc.innerHTML=co;ac.innerHTML=co;ap.innerHTML='<option value="">None</option>'+live(T.p).map(p=>`<option value="${p.id}">${esc(p.name)} (${esc(p.role)})</option>`).join('');
    setv(pc,v[0]);setv(ap,v[1]);setv(ac,v[2]);
    $('#ahint').textContent=live(T.p).length||live(T.c).length?'':'Add providers and clinics under More to pick them here.';
  }
  function rstP(){edP=null;['pn','pph'].forEach(i=>$('#'+i).value='');setv($('#pc'),'');$('#padd').textContent='Add provider';$('#s-p-t').textContent='New provider';closeSh('s-p')}
  function rstC(){edC=null;['cn','ca'].forEach(i=>$('#'+i).value='');$('#cadd').textContent='Add clinic';$('#s-c-t').textContent='New clinic';closeSh('s-c')}
  function reset(){ed=null;$('#at').value='';$('#ad').value='';$('#atm').value='';setv($('#ap'),'');setv($('#ac'),'');$('#aadd').textContent='Add appointment';$('#s-a-t').textContent='New appointment';closeSh('s-a')}
  function rT(){
    $('#plist').innerHTML=live(T.p).length?live(T.p).map(p=>{const c=cl(p.c),i=Math.max(0,ROLES.indexOf(p.role));return `<div class="ai" tabindex="0" role="button" aria-expanded="false"><div class="av" style="background:${COL[i%COL.length]}">${esc(ini(p.name))}</div><div class="ac"><b>${esc(p.name)}</b><span class="soft small">${esc(p.role)}</span>${c?`<span class="soft small">${esc(c.name)}</span>`:''}<div class="acts">${p.phone?`<a class="ab2 call" href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}">${I.call}Call</a>`:''}<button class="ab2" data-pe="${p.id}">${I.edit}Edit</button><button class="ab2 del" data-pd="${p.id}" aria-label="Delete ${esc(p.name)}">${I.del}Delete</button></div></div><i class="chev">›</i></div>`}).join(''):'<p class="soft small">No providers yet. Tap + Add.</p>';
    $('#clist').innerHTML=live(T.c).length?live(T.c).map(c=>`<div class="ai" tabindex="0" role="button" aria-expanded="false"><div class="pn">${PIN}</div><div class="ac"><b>${esc(c.name)}</b>${c.addr?`<span class="soft small">${esc(c.addr)}</span>`:''}<div class="acts">${maps(c)}<button class="ab2" data-ce="${c.id}">${I.edit}Edit</button><button class="ab2 del" data-cd="${c.id}" aria-label="Delete ${esc(c.name)}">${I.del}Delete</button></div></div><i class="chev">›</i></div>`).join(''):'<p class="soft small">No clinics yet. Tap + Add.</p>';
    $('#plist').querySelectorAll('[data-pd]').forEach(b=>b.onclick=()=>{if(!confirm('Remove this provider?'))return;{const x=T.p.find(y=>y.id===+b.dataset.pd);x.del=true;x.u=Date.now()}saveT();rT();rA()});
    $('#plist').querySelectorAll('[data-pe]').forEach(b=>b.onclick=()=>{const p=pv2(b.dataset.pe);edP=p.id;$('#pr').value=p.role;$('#pn').value=p.name;$('#pph').value=p.phone||'';setv($('#pc'),p.c||'');$('#padd').textContent='Save changes';$('#s-p-t').textContent='Edit provider';openSh('s-p')});
    $('#clist').querySelectorAll('[data-cd]').forEach(b=>b.onclick=()=>{if(!confirm('Remove this clinic?'))return;{const x=T.c.find(y=>y.id===+b.dataset.cd);x.del=true;x.u=Date.now()}saveT();rT();rA()});
    $('#clist').querySelectorAll('[data-ce]').forEach(b=>b.onclick=()=>{const c=cl(b.dataset.ce);edC=c.id;$('#cn').value=c.name;$('#ca').value=c.addr||'';$('#cadd').textContent='Save changes';$('#s-c-t').textContent='Edit clinic';openSh('s-c')});
    fillSel();
  }
  $('#popen').onclick=()=>{rstP();openSh('s-p')};$('#copen').onclick=()=>{rstC();openSh('s-c')};$('#aopen').onclick=()=>{reset();openSh('s-a')};
  $('#padd').onclick=()=>{const n=$('#pn').value.trim();if(!n){$('#pn').focus();return}const o={role:$('#pr').value,name:n.slice(0,60),phone:$('#pph').value.trim().slice(0,30),c:$('#pc').value};if(edP)Object.assign(pv2(edP),o,{u:Date.now()});else T.p.push(Object.assign({id:Date.now(),u:Date.now()},o));saveT();rstP();rT();rA()};
  $('#cadd').onclick=()=>{const n=$('#cn').value.trim();if(!n){$('#cn').focus();return}const o={name:n.slice(0,80),addr:$('#ca').value.trim().slice(0,160)};if(edC)Object.assign(cl(edC),o,{u:Date.now()});else T.c.push(Object.assign({id:Date.now(),u:Date.now()},o));saveT();rstC();rT();rA()};
  $('#ap').onchange=()=>{const p=pv2($('#ap').value);if(p&&p.c)setv($('#ac'),p.c)};
  const when=a=>parse(a.d).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+(a.t?' at '+new Date(2000,0,1,...a.t.split(':').map(Number)).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'');
  const days=a=>Math.round((parse(a.d)-today())/DAY),rel=a=>{const n=days(a);return n===0?'today':n===1?'tomorrow':'in '+n+' days'};
  function rA(){
    A.sort((x,y)=>(x.d+(x.t||'')).localeCompare(y.d+(y.t||'')));
    const up=A.filter(a=>!a.del&&days(a)>=0),n=up[0],gc=a=>`<a class="ab2 cal" href="${gcal(a)}" target="_blank" rel="noopener">${I.cal}Add to Google Calendar</a>`;
    $('#alist').innerHTML=up.length?up.map(a=>{const c=cl(a.c),pr=pv2(a.p),dt=parse(a.d),w=[pr?esc(pr.name):'',c?esc(c.name):''].filter(Boolean).join(' · ');return `<div class="ai" tabindex="0" role="button" aria-expanded="false"><div class="dbk"><small>${dt.toLocaleDateString(undefined,{month:'short'}).toUpperCase()}</small><b>${dt.getDate()}</b></div><div class="ac"><b>${esc(a.n)}</b><span class="soft small">${when(a).replace(/^\w+, \w+ \d+/,dt.toLocaleDateString(undefined,{weekday:'short'}))} · ${rel(a)}</span>${w?`<span class="soft small">${w}</span>`:''}<div class="acts">${gc(a)}${c?maps(c):''}<button class="ab2" data-e="${a.id}">${I.edit}Edit</button><button class="ab2 del" data-d="${a.id}" aria-label="Delete ${esc(a.n)}">${I.del}Delete</button></div></div><i class="chev">›</i></div>`}).join(''):'<p class="soft small">Nothing scheduled yet. Tap + Add.</p>';
    if($('#next'))$('#next').innerHTML=n?`<div class="nextb${days(n)<=3?' soon':''}"><b>Next: ${esc(n.n)}</b><br>${when(n)} (${rel(n)})${cl(n.c)?'<br>At '+esc(cl(n.c).name):''}<br>${gc(n)}</div>`:'';
    $('#alist').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this appointment?'))return;{const x=A.find(y=>y.id===+b.dataset.d);x.del=true;x.u=Date.now()}save();rA()});
    $('#alist').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const a=A.find(x=>x.id===+b.dataset.e);ed=a.id;$('#at').value=a.n;$('#ad').value=a.d;$('#atm').value=a.t||'';setv($('#ap'),a.p||'');setv($('#ac'),a.c||'');$('#aadd').textContent='Save changes';$('#s-a-t').textContent='Edit appointment';openSh('s-a')});
  }
  if(!rest)[['OB checkup',0],['Anatomy scan',20],['Glucose test',26],['Group B strep test',36]].forEach(([t,w])=>{const b=document.createElement('button');b.className='chip';b.textContent=t;b.onclick=()=>{$('#at').value=t;if(w){const x=new Date(due);x.setDate(x.getDate()-(280-7*w));$('#ad').value=iso(x)}$('#ad').focus()};$('#chips').appendChild(b)});
  $('#aadd').onclick=()=>{const n=$('#at').value.trim(),d=$('#ad').value;if(!n){$('#at').focus();return}if(!d){$('#ad').focus();return}const o={n:n.slice(0,60),d,t:$('#atm').value,p:$('#ap').value,c:$('#ac').value};if(ed)Object.assign(A.find(x=>x.id===ed),o,{u:Date.now()});else A.push(Object.assign({id:Date.now(),u:Date.now()},o));save();reset();rA()};
  rT();rA();
  let hh=null,INV=[],syncT=null,syncing=false,GM=null,gp='';
  const API=(window.BLOOM_API||'').replace(/\/$/,'');
  try{hh=JSON.parse(store.get(PK+'-hh')||'null')}catch(e){}
  try{INV=JSON.parse(store.get(PK+'-inv')||'[]')}catch(e){}
  const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0,cj=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((r,x)=>(r[x]=v[x],r),{}):v);
  const mrg=(a,b)=>{const m=new Map();a.concat(b).forEach(x=>{const o=m.get(x.id);if(!o||(x.u||0)>(o.u||0))m.set(x.id,x)});return[...m.values()].sort(byId)};
  const setSt=t=>{const e=$('#syncst');if(e)e.textContent=t};
  const snap=()=>({meta:{due:store.get(PK+'-due')||'',src:store.get(PK+'-src')||'',u:+store.get(PK+'-metau')||0,...restMeta(restAt())},A:A.slice().sort(byId),P:T.p.slice().sort(byId),C:T.c.slice().sort(byId),inv:INV.slice().sort(byId)});
  const persist=()=>{store.set(KT,JSON.stringify(T));store.set(PK+'-appts',JSON.stringify(A));store.set(PK+'-inv',JSON.stringify(INV))};
  const syncSoon=()=>{if(!API||!hh)return;clearTimeout(syncT);syncT=setTimeout(sync,900)};
  async function sync(){
    if(!API||!hh||syncing)return;syncing=true;setSt('Syncing…');let reload=false;const wait=held();
    try{
      const got=fetch(API+'/h/'+hh.hid,{headers:{'x-ek':hh.ek}}),r=await(wait?timed(got,4000):got);
      if(r.status===403||r.status===404){store.set(PK+'-restok',restAt().p);rQ();setSt('Sharing for this code has ended. Turn sharing off, then on again.');return}
      if(!r.ok)throw new Error('the server answered '+r.status);
      const rd=(await r.json()).data||{},rm=rd.meta||{};
      A=mrg(A,rd.A||[]);T.p=mrg(T.p,rd.P||[]);T.c=mrg(T.c,rd.C||[]);INV=mrg(INV,rd.inv||[]);
      if((rm.u||0)>(+store.get(PK+'-metau')||0)&&rm.due){reload=rm.due!==store.get(PK+'-due');store.set(PK+'-due',rm.due);store.set(PK+'-src',rm.src||'');store.set(PK+'-metau',rm.u)}
      const p0=restAt().p,q0=quiet();setRest(rm.rest);if(restAt().p!==p0||quiet()!==q0)reload=true;
      if(!reload)hold(false);
      persist();
      const mine=snap(),theirs={meta:{due:rm.due||'',src:rm.src||'',u:rm.u||0,...restMeta(rm.rest)},A:(rd.A||[]).slice().sort(byId),P:(rd.P||[]).slice().sort(byId),C:(rd.C||[]).slice().sort(byId),inv:(rd.inv||[]).slice().sort(byId)};
      let p=rm.rest&&rm.rest.p;if(cj(mine)!==cj(theirs)){const w=await fetch(API+'/h/'+hh.hid,{method:'PUT',headers:{'x-ek':hh.ek,'content-type':'application/json'},body:JSON.stringify({data:mine})});if(!w.ok)throw new Error('saving failed: '+w.status);p=(await w.json()).p}
      if(p)store.set(PK+'-restok',p);rQ(!p);setSt('Synced just now');
    }catch(e){rQ(true);if(wait)syncSoon();console.error('Bloom sync',e);setSt('Couldn’t sync: '+(e&&e.message?e.message:String(e)))}
    finally{syncing=false;if(!reload)hold(false)}
    if(reload){due=parse(store.get(PK+'-due'));view=null;main();hold(false);return}
    rT();rA();rI();loadG();
  }
  // What the pause covers so far. Until the server has it, the other phone, notices and family pages carry on, so it says so.
  let slow=false;function rQ(failed){const e=$('#qst'),p=restAt().p;if(!e)return;
    if(hh&&+store.get(PK+'-restok')<p){if(failed){slow=true;e.textContent=REST.offline}return}
    e.textContent=slow?REST.offlineDone:[REST.status,hh&&live(INV).length&&quiet('f')?REST.statusFamily:'',NP.on&&Date.now()-p<4*36e5?REST.inflight:''].filter(Boolean).join(' ')}
  const copyTxt=t=>{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).catch(()=>prompt('Copy this:',t));prompt('Copy this:',t)};
  function rS(){
    const b=$('#syncb');b.innerHTML='';
    const mk=(t,cls,fn)=>{const x=document.createElement('button');x.className='ab2'+(cls?' '+cls:'');x.textContent=t;x.onclick=fn;b.appendChild(x)};
    if(!API)setSt('Sharing isn’t set up yet.');
    else if(!hh){setSt('Sharing is off. Turn it on to sync with your partner and invite family.');mk('Turn on sharing','cal',startSync);mk('I have a code','',()=>{$('#jc').value='';$('#jerr').textContent='';openSh('s-j')})}
    else{if(!$('#syncst').textContent)setSt('Sharing is on.');mk('Send partner code','cal',shareCode);mk('Sync now','',sync);mk('Turn off and delete shared data','del',stopSync)}
    rF();rP();
  }
  function rF(){
    // Family pages have their own switch. Two weeks after the due date they rest for good, so there's nothing to switch.
    const fq=hh&&live(INV).length&&(quiet('f')||left<=-14),fs=$('#fsw');fs.innerHTML='';fs.style.display=fq&&left>-14?'flex':'none';
    if(fq&&left>-14){const x=document.createElement('button');x.className='ab2';x.textContent=REST.familyOn;x.onclick=()=>{if(!confirm(REST.familyAsk))return;setRest({f:restAt().p});rI();rQ();sync()};fs.appendChild(x)}
    $('#ihint').textContent=fq?REST.familyState:hh?'Each person gets their own link and sees only what you choose.':'Turn on sharing below to invite family.';
  }
  async function startSync(){
    try{setSt('Starting…');if(!(+store.get(PK+'-metau')))store.set(PK+'-metau',Date.now());
      const r=await fetch(API+'/h',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({data:snap()})});if(!r.ok)throw new Error('the server answered '+r.status+' '+(await r.text()).slice(0,80));
      const j=await r.json();hh={hid:j.hid,ek:j.ek};store.set(PK+'-hh',JSON.stringify(hh));rS();loadG();setSt('Sharing is on. Tap “Send partner code” to connect your partner’s phone.')}
    catch(e){console.error('Bloom sync',e);setSt('Couldn’t start syncing. Details: '+(e&&e.message?e.message:String(e))+' (talking to '+API+')')}
  }
  function shareCode(){const code='BLOOM1.'+hh.hid+'.'+hh.ek;if(navigator.share)navigator.share({text:code}).catch(()=>{});else{copyTxt(code);setSt('Pairing code copied.')}}
  async function stopSync(){
    if(!confirm('Turn off sharing and delete the shared copy from the server? Your data stays on this phone, and family links stop working.'))return;
    // Only this phone's key can delete the shared copy, so keep it until the server says the copy is gone.
    // A code this server never accepted (a typo when pairing) has nothing to delete, so that phone can simply leave.
    let ok=false,bad=false;setSt('Deleting the shared copy…');
    try{const r=await fetch(API+'/h/'+hh.hid,{method:'DELETE',headers:{'x-ek':hh.ek}});ok=r.ok||r.status===404;if(r.status===403)ok=bad=(await r.json()).error==='key'}catch(e){console.error('Bloom sync',e)}
    if(!ok){setSt('That didn’t work, so sharing is still on and the shared copy is still on the server. Try again when you’re online.');return}
    hh=null;INV=[];GM=null;store.set(PK+'-hh','');store.set(PK+'-inv','[]');rS();rI();rG();setSt(bad?'Sharing is off on this phone. Its code didn’t match a shared copy, so there was nothing to delete.':'Sharing is off.');
  }
  $('#jadd').onclick=()=>{const m=$('#jc').value.trim().match(/^BLOOM1\.([\w-]+)\.([\w-]+)$/);if(!m){$('#jerr').textContent='That code doesn’t look right.';return}hh={hid:m[1],ek:m[2]};store.set(PK+'-hh',JSON.stringify(hh));store.set(PK+'-metau',0);closeSh('s-j');rS();sync()};
  const FR=['Grandparent','Aunt or uncle','Friend','Other family'],fam=()=>location.origin+location.pathname.replace(/\/(mom|dad)\/(index\.html)?$/,'/family/');
  const rndT=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const saveI=()=>{store.set(PK+'-inv',JSON.stringify(INV));syncSoon()};
  I.copy=sv('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>');
  let edI=null;
  $('#ir').innerHTML=FR.map(r=>'<option>'+r+'</option>').join('');
  const shSum=i=>['baby development'].concat(i.sh&&i.sh.a?['appointments']:[],i.sh&&i.sh.t?['care team']:[],i.sh&&i.sh.c?['clinics']:[]).join(', ');
  function rstI(){edI=null;$('#in').value='';setv($('#ir'),FR[0]);['ia','it','ic'].forEach(x=>$('#'+x).checked=false);$('#iadd').textContent='Create link';$('#s-i-t').textContent='Invite someone';$('#iform').style.display='';$('#ires').style.display='none';closeSh('s-i')}
  let foldI=true;
  const names=L=>L.length<4?L.map(i=>i.name).join(', ').replace(/, ([^,]*)$/,' and $1'):L.slice(0,2).map(i=>i.name).join(', ')+' and '+(L.length-2)+' more';
  function rFold(L){const b=$('#ifold'),on=L.length>2;b.style.display=on?'':'none';$('#ilist').hidden=on&&foldI;b.classList.toggle('open',!foldI);b.setAttribute('aria-expanded',String(!foldI));
    b.innerHTML=on?`<span class="avs">${L.slice(0,3).map(i=>`<span class="av" style="background:${COL[(FR.indexOf(i.role)+1)%COL.length]}">${esc(ini(i.name))}</span>`).join('')}</span><span class="ac"><b>${L.length} people</b><span class="soft small">${foldI?esc(names(L)):'Tap to hide the list'}</span></span><i class="chev">›</i>`:'';
    b.onclick=()=>{foldI=!foldI;rFold(live(INV))}}
  // Who in the family gets notices. It's asked for when someone opens More, not during a sync, so it can't slow one down. An older server doesn't know, and then nothing shows.
  let NF=new Set(),nfAt=0;const famRest=()=>quiet('f')||left<=-14;
  const getNF=async()=>{const r=await timed(fetch(API+'/n/'+hh.hid,{headers:{'x-ek':hh.ek}}),8000);if(!r.ok)throw new Error('the server answered '+r.status);return NF=new Set((await r.json()).family||[])};
  function showNF(){if(!API||!hh||quiet()||famRest()||!live(INV).length||Date.now()-nfAt<6e4)return;nfAt=Date.now();const was=[...NF].join();getNF().then(()=>{if([...NF].join()!==was)rI()}).catch(()=>{})}
  function rI(){
    const L=live(INV);rFold(L);
    $('#ilist').innerHTML=L.length?L.map(i=>`<div class="ai" tabindex="0" role="button" aria-expanded="false"><div class="av" style="background:${COL[(FR.indexOf(i.role)+1)%COL.length]}">${esc(ini(i.name))}</div><div class="ac"><b>${esc(i.name)}</b><span class="soft small">${esc(i.role)}</span><span class="soft small">${quiet('f')?REST.sees:quiet()?REST.seesOn:'Sees: '+shSum(i)}</span>${quiet()||famRest()||!NF.has(String(i.id))?'':'<span class="soft small">Gets notices</span>'}${quiet()?'':gLine(i)}<div class="acts">${quiet()?'':gSend(i)}<button class="ab2 cal" data-ic="${i.id}">${I.copy}Copy link</button>${navigator.share?`<button class="ab2" data-is="${i.id}">Share</button>`:''}<button class="ab2" data-ie="${i.id}">${I.edit}Edit</button><button class="ab2 del" data-ix="${i.id}" aria-label="Remove ${esc(i.name)}">${I.del}Remove</button></div></div><i class="chev">›</i></div>`).join(''):'<p class="soft small">No one invited yet.</p>';
    const g=id=>INV.find(x=>x.id===+id);
    $('#ilist').querySelectorAll('[data-ig]').forEach(b=>b.onclick=()=>sendG([b.dataset.ig]));
    $('#ilist').querySelectorAll('[data-ic]').forEach(b=>b.onclick=()=>{copyTxt(fam()+'?t='+g(b.dataset.ic).tok);b.lastChild.textContent='Copied'});
    $('#ilist').querySelectorAll('[data-is]').forEach(b=>b.onclick=()=>navigator.share({title:'Knit Together',text:quiet()||quiet('f')?undefined:gWait(b.dataset.is)?'There’s a little game in our baby app now. See if you can finish the blanket!':'Follow our baby’s journey. When it opens, tap Share, then Add to Home Screen to keep it handy.',url:fam()+'?t='+g(b.dataset.is).tok}).catch(()=>{}));
    $('#ilist').querySelectorAll('[data-ie]').forEach(b=>b.onclick=()=>{const i=g(b.dataset.ie);edI=i.id;$('#in').value=i.name;setv($('#ir'),i.role);$('#ia').checked=!!(i.sh&&i.sh.a);$('#it').checked=!!(i.sh&&i.sh.t);$('#ic').checked=!!(i.sh&&i.sh.c);$('#iadd').textContent='Save changes';$('#s-i-t').textContent='Edit invite';openSh('s-i')});
    $('#ilist').querySelectorAll('[data-ix]').forEach(b=>b.onclick=()=>{if(!confirm('Remove this person? Their link will stop working.'))return;const i=g(b.dataset.ix);i.del=true;i.tok='';i.u=Date.now();saveI();rI();sync()});
    rF();rN();
  }
  function showLink(inv){const u=fam()+'?t='+inv.tok;$('#irn').textContent=inv.name;$('#ilk').value=u;$('#iform').style.display='none';$('#ires').style.display='block';$('#s-i-t').textContent='Link ready';$('#icp').textContent='Copy link';$('#ish').style.display=navigator.share?'':'none';$('#icp').onclick=()=>{copyTxt(u);$('#icp').textContent='Copied'};$('#ish').onclick=()=>navigator.share({title:'Knit Together',text:quiet()||quiet('f')?undefined:'Follow our baby’s journey. When it opens, tap Share, then Add to Home Screen to keep it handy.',url:u}).catch(()=>{});$('#idone').onclick=rstI;rI()}
  $('#iopen').onclick=()=>{if(!hh){setSt('Turn on sharing first, then you can invite family.');const c=$('#syncc');if(c&&c.scrollIntoView)c.scrollIntoView({behavior:'smooth',block:'center'});return}rstI();openSh('s-i')};
  $('#iadd').onclick=()=>{const n=$('#in').value.trim();if(!n){$('#in').focus();return}const sh={a:+$('#ia').checked,t:+$('#it').checked,c:+$('#ic').checked},o={name:n.slice(0,60),role:$('#ir').value,sh,u:Date.now()};if(edI){Object.assign(INV.find(x=>x.id===edI),o);saveI();rstI();rI();return}const inv=Object.assign({id:Date.now(),tok:rndT()},o);INV.push(inv);saveI();clearTimeout(syncT);sync();showLink(inv)};
  function rN(){const e=$('#nudge');if(!e)return;if(!API||live(INV).length||store.get(PK+'-nudge')){e.innerHTML='';return}e.innerHTML='<div class="nudge"><b>Share the journey</b><span>Invite grandparents and friends to follow along. You choose what each person sees.</span><div class="acts" style="display:flex"><button class="ab2 cal" id="ngo">Set up sharing</button><button class="ab2" id="nno">Not now</button></div></div>';$('#ngo').onclick=()=>{go('m');const t=$('#syncc');if(t&&t.scrollIntoView)t.scrollIntoView({behavior:'smooth',block:'start'})};$('#nno').onclick=()=>{store.set(PK+'-nudge','1');rN()}}
  // ---- Notifications (installed Home Screen app only on iPhone) ----
  const ROLE='@@ROLE@@',NK=PK+'-push';
  let NP={on:0,w:1,a:1,g:1,q:1},REG=null,VKEY=store.get(PK+'-vkey')||'';
  try{const s=JSON.parse(store.get(NK)||'{}');NP=Object.assign(NP,s);if('w' in s&&!('g' in s))NP.g=NP.q=+!!s.w}catch(e){} // someone who had weekly notices off keeps the new ones off too
  const saveNP=()=>store.set(NK,JSON.stringify(NP)),nSt=t=>{$('#nst').textContent=t};
  const errTxt=e=>e&&e.name==='NotAllowedError'?'notifications weren’t allowed':(e&&e.message?e.message:String(e));
  async function getKey(){const r=await fetch(API+'/k');if(!r.ok)throw new Error('couldn’t get the notification key ('+r.status+')');const k=(await r.json()).key;VKEY=k;store.set(PK+'-vkey',k);return k}
  async function putSub(sub){
    const r=await fetch(API+'/n/'+hh.hid,{method:'PUT',headers:{'x-ek':hh.ek,'content-type':'application/json'},body:JSON.stringify({sub:sub.toJSON(),role:ROLE,tz,prefs:{w:NP.w,a:NP.a,g:NP.g,q:NP.q},cw})});
    if(!r.ok)throw new Error('the server answered '+r.status+' '+(await r.text()).slice(0,60));
  }
  function canPush(){return API&&hh&&pushOK()&&!(onIOS&&!installed)&&Notification.permission!=='denied'}
  function rP(msg){
    const b=$('#nb');if(!b)return;b.innerHTML='';$('#nopts').style.display='none';
    const mk=(t,cls,fn)=>{const x=document.createElement('button');x.className='ab2'+(cls?' '+cls:'');x.textContent=t;x.onclick=fn;b.appendChild(x)};
    if(!hh&&NP.on){NP.on=0;saveNP()}
    if(!API)nSt('Notifications need sharing to be set up.');
    else if(onIOS&&!installed)nSt('To get notifications on iPhone, add Knit Together to your Home Screen, open it from the icon, then come back here.');
    else if(!pushOK())nSt('This browser can’t receive notifications.');
    else if(!hh)nSt('Turn on sharing above first. Notifications come from the same server.');
    else if(Notification.permission==='denied')nSt('Notifications are blocked for Knit Together. On iPhone, remove Knit Together from your Home Screen and add it again to be asked again.');
    else if(NP.on&&Notification.permission==='granted'){for(const k of['w','g','q','a'])if($('#n'+k))$('#n'+k).checked=!!NP[k];$('#nopts').style.display='block';nSt(msg||(quiet()?REST.appts:'Notifications are on for this phone.'));mk('Send a test','cal',testPush);mk('Turn off','',offPush)}
    else{nSt(msg||quiet()&&REST.appts||'Up to three a week, plus the evening before an appointment. You choose which ones.');mk('Turn on notifications','cal',onPush)}
  }
  async function onPush(){
    try{
      if(!REG||!VKEY){const perm=await Notification.requestPermission();if(perm!=='granted')throw Object.assign(new Error(''),{name:'NotAllowedError'});REG=REG||await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;if(!VKEY)await getKey()}
      nSt('Turning on…');if(quiet())NP.w=NP.g=NP.q=0;const sub=await subscribePush(REG,VKEY);await putSub(sub);NP.on=1;saveNP();rP('Notifications are on. Tap “Send a test” to check.');
    }catch(e){console.error('Bloom notifications',e);rP('Couldn’t turn on notifications: '+errTxt(e))}
  }
  async function offPush(){
    try{const sub=REG&&await REG.pushManager.getSubscription();if(sub){await fetch(API+'/n/'+hh.hid,{method:'DELETE',headers:{'x-ek':hh.ek,'content-type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});await sub.unsubscribe()}}catch(e){}
    NP.on=0;saveNP();rP('Notifications are off for this phone.');
  }
  async function testPush(){
    try{nSt('Sending…');const sub=REG&&await REG.pushManager.getSubscription();if(!sub)throw new Error('this phone isn’t subscribed anymore. Turn notifications off and on again');
      const r=await fetch(API+'/n/'+hh.hid+'/test',{method:'POST',headers:{'x-ek':hh.ek,'content-type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});if(!r.ok)throw new Error('the server answered '+r.status);
      const j=await r.json();rP(j.sent?'Test sent. It should arrive within a few seconds.':'The test didn’t go through'+(j.results&&j.results.length?' (push service answered '+j.results.join(', ')+')':'')+'. Try turning notifications off and on again.')}
    catch(e){rP('Couldn’t send a test: '+errTxt(e))}
  }
  ['nw','ng','nq','na'].filter(id=>$('#'+id)).forEach(id=>$('#'+id).onchange=async()=>{NP[id[1]]=+$('#'+id).checked;saveNP();try{const sub=REG&&await REG.pushManager.getSubscription();if(sub)await putSub(sub)}catch(e){rP('Couldn’t save that change: '+errTxt(e))}});
  if(canPush()){
    navigator.serviceWorker.register('sw.js').then(async r=>{REG=r;rP();
      try{await getKey()}catch(e){}
      if(NP.on&&Notification.permission==='granted'){const sub=await r.pushManager.getSubscription();if(sub){try{await putSub(sub)}catch(e){}}else{NP.on=0;saveNP();rP()}}
    }).catch(()=>{});
  }
  // ---- Boy or girl: the reveal game. The answer stays on the server and is never part of the synced data. ----
  const THEM=ROLE==='dad'?'mom':'dad',SHE=ROLE==='dad'?'She':'He',HER=ROLE==='dad'?'her':'him';
  async function gapi(path,method,b){const r=await fetch(API+'/g/'+hh.hid+path,{method:method||'GET',headers:{'x-ek':hh.ek,'content-type':'application/json'},body:b?JSON.stringify(Object.assign({role:ROLE},b)):undefined});if(!r.ok)throw Object.assign(new Error('the server answered '+r.status),{status:r.status});return r.json()}
  async function loadG(){if(!API||!hh||quiet()){GM=null;rG();return}try{GM=await gapi('')}catch(e){}rG();rI()}
  const act=async(fn,msg)=>{try{const r=await fn();if(r&&'set' in r)GM=r;rG(typeof msg==='function'?msg(r):msg);rI()}catch(e){console.error('Bloom game',e);rG('That didn’t work: '+errTxt(e)+'. Check your connection and try again.')}};
  const playG=()=>openReveal({who:ROLE,answer:async guess=>(await gapi('/answer','POST',{guess})).sex},loadG);
  // Sending comes first and stands on its own. Then the people who get notices are told, a few at a time. If that fails, they're counted as needing a text.
  async function tellG(ids){
    if(famRest())return 'It’s saved for their page. Family pages are quiet right now, so nobody got a notice.';
    let n=0,who;try{const has=await getNF();who=ids.filter(id=>has.has(id))}catch(e){return 'Sent. It’s on their page now, and it only says “a little game.” Text them so they open it.'}
    for(let i=0;i<who.length;i+=5)try{n+=(await timed(gapi('/tell','POST',{ids:who.slice(i,i+5)}),15000)).told||0}catch(e){}
    const one=ids.length===1&&INV.find(i=>String(i.id)===ids[0]);
    return 'Sent. It’s on their page now, and it only says “a little game.” '+(one?one.name+(n?' got a notice.':' didn’t get a notice, so send a text.'):n===ids.length?'All '+n+' people got a notice.':n?n+(n===1?' person':' people')+' got a notice, and everyone else needs a text.':'Nobody got a notice, so everyone needs a text.');
  }
  let sending=false;
  const sendG=async ids=>{if(sending)return;sending=true;let say='';await act(async()=>{const r=await gapi('/send','POST',{ids});const e=$('#gst');if(e)e.textContent='Sent. Letting people know…';say=await tellG(ids);return r},()=>say);sending=false};
  const gOf=i=>GM&&GM.guests&&GM.guests[i.id],gWait=id=>{const x=GM&&GM.guests&&GM.guests[id];return !!(x&&!x.done)};
  function gLine(i){const x=gOf(i);return x?`<span class="soft small">Game: ${x.done?'played'+(x.guess?', guessed '+x.guess:''):'sent, not played yet'}</span>`:''}
  function gSend(i){return GM&&GM.done&&!gOf(i)?`<button class="ab2 cal" data-ig="${i.id}">Send the game</button>`:''}
  function rstG(){gp='';$('#gerr').textContent='';$('#gsave').textContent='Save it';document.querySelectorAll('[data-gs]').forEach(b=>b.setAttribute('aria-pressed','false'));closeSh('s-g')}
  function rG(msg){
    const c=$('#gcard'),b=$('#gb'),gift=$('#gift'),st=t=>{$('#gst').textContent=msg||t};if(!c)return;b.innerHTML='';gift.innerHTML='';
    const mk=(t,cls,fn)=>{const x=document.createElement('button');x.className='ab2'+(cls?' '+cls:'');x.textContent=t;x.onclick=fn;b.appendChild(x)};
    const mine=GM&&GM.set&&GM.by===ROLE,over=()=>{if(confirm(GM.done?'Start over? The answer, the guesses and every game you’ve sent will be cleared.':'Clear the answer and start over?'))act(()=>gapi('','DELETE').then(()=>({set:0})))};
    // For now only dad's app can set the game up, so mom's app gives no sign that he's making one.
    c.style.display=!GM||(!GM.set&&ROLE==='mom')||(GM.set&&!mine&&!GM.done)?'none':'';
    if(!GM)return;
    if(GM.set&&!mine&&!GM.done){if(GM.sent){gift.innerHTML='<div class="gift"><h2>You have a surprise</h2><p>Somebody who loves you made you a little game.</p><button class="btn" id="gplay">Open it</button></div>';$('#gplay').onclick=playG}return}
    if(!GM.set){st('When you find out, turn the news into a little game. '+(ROLE==='dad'?'Mom':'Dad')+' plays first. Then you choose when each person in the family gets it.');mk('Set it up','cal',()=>{rstG();openSh('s-g')});return}
    if(GM.done){
      const left=live(INV).filter(i=>!gOf(i));
      st('It’s a '+GM.sex+'!'+(GM.guess?(mine?' '+SHE+' guessed ':' You guessed ')+GM.guess+'.':'')+(live(INV).length?left.length?' Send the game to everyone, or open a person under Family to send it just to them.':' Everyone in the family has the game.':' Invite family above, then send them the game.'));
      if(left.length)mk(left.length===1?'Send to '+left[0].name:'Send to all '+left.length,'cal',()=>{if(confirm('Send the game to '+(left.length===1?left[0].name:'everyone you’ve invited')+'?'))sendG(left.map(i=>String(i.id)))});
      mk('Play it again','',playG);if(mine)mk('Start over','del',over);return}
    if(GM.sent){st('Sent. Waiting for '+HER+' to play.');mk('Take it back','',()=>act(()=>gapi('/unsend','POST',{who:'partner'})));mk('Try the game','',playG);return}
    st('Saved and hidden. Nothing here gives it away, and '+THEM+'’s phone can’t see it.');
    mk('Send it to '+THEM,'cal',()=>{if(confirm('Send the game to '+THEM+' now?'))act(()=>gapi('/send','POST',{who:'partner'}),r=>r.push?'Sent. '+SHE+' just got a notification.':'Sent. '+SHE+' has no notifications turned on, so tell '+HER+' to open the app.')});
    mk('Try the game','',playG);mk((ROLE==='dad'?'Mom':'Dad')+' already knows','',()=>{if(confirm('Skip '+HER+' and go straight to sending the game to family?'))act(()=>gapi('/send','POST',{who:'partner',known:1}))});mk('Start over','del',over);
  }
  document.querySelectorAll('[data-gs]').forEach(b=>b.onclick=()=>{gp=b.dataset.gs;document.querySelectorAll('[data-gs]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('#gsave').textContent='Yes, it’s a '+gp;$('#gerr').textContent=''});
  if(!rest)$('#gsave').onclick=async()=>{if(!gp){$('#gerr').textContent='Pick boy or girl first.';return}try{GM=await gapi('','PUT',{sex:gp});rstG();rG();rI()}catch(e){$('#gerr').textContent=e.status===409?'This is already set on the other phone.':'Couldn’t save it: '+errTxt(e)}};
  rS();rI();rN();rG();rQ();if(rest&&NP.on)$('#aline').textContent=REST.appts;sync();window.__bloomSync=sync;window.__bloomHold=()=>{if(API&&hh&&!quiet())hold(true)};
  if(!window.__bloomVisL){window.__bloomVisL=1;document.addEventListener('visibilitychange',()=>{if(!window.__bloomSync)return;window.__bloomHold();if(!document.hidden)window.__bloomSync()});window.addEventListener('online',()=>{if(window.__bloomSync)window.__bloomSync()})}
}

const saved=store.get('@@PK@@-due');
if(saved){due=parse(saved);view=null;if(window.BLOOM_API&&store.get(PK+'-hh')&&!quiet())hold(true);main()}else setup();
