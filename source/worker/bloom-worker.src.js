// Bloom household sync + notifications: one Cloudflare Worker and one KV namespace bound as BLOOM.
// Optional variable ALLOWED_ORIGIN, e.g. https://kyle-jamorris.github.io
// For notifications, add a Cron Trigger that runs every hour:  0 * * * *
// For weekly totals, add a secret called COUNTS_KEY (see "Weekly totals" below). Without it nothing is counted.
// The Worker creates its own notification keys on first use and keeps them in KV (key "cfg:vapid").
const enc=new TextEncoder(),MAX=64000;
const b64u=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const rnd=n=>b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha=async s=>b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const arr=(a,n)=>Array.isArray(a)?a.slice(0,n):[];
const str=(s,n)=>typeof s==='string'?s.slice(0,n):'';
// Pause the app: p is when the latest pause began. m, d and f are the pause that mom, dad and family were turned back on from. Quiet means p is newer.
// Merging keeps the larger number of each, so nothing that arrives late, or from an older phone that leaves this out, can undo a pause.
const restMax=(a,b)=>Object.fromEntries(['p','m','d','f'].map(k=>[k,Math.max(+(a||{})[k]||0,+(b||{})[k]||0)]));
const quiet=(d,who)=>{const r=restMax(d.meta&&d.meta.rest);return r.p>r[who]};
function clean(d){
  d=d&&typeof d==='object'?d:{};const m=d.meta||{};
  const rest=restMax(m.rest);return{meta:{due:/^\d{4}-\d{2}-\d{2}$/.test(m.due)?m.due:'',src:str(m.src,120),u:+m.u||0,...(rest.p?{rest}:{})},A:arr(d.A,300),P:arr(d.P,60),C:arr(d.C,60),inv:arr(d.inv,150)};
}
const live=d=>d.inv.filter(i=>i&&!i.del&&typeof i.tok==='string'&&i.tok.length>=16).map(i=>[i.tok,i.id]);

// ---------- Notification wording (generated from src/data by build.mjs) ----------
/*@@NOTIFY_TABLES@@*/
const art=n=>lead(n)+' '+n;
function weekMsg(role,w){
  const n=NAMES[w]||'little one',m=MSN[w],ms=m?` Milestone: ${m}${/[.!?]$/.test(m)?'':'.'}`:'';
  return role==='dad'
    ?{title:`Week ${w} is here 💙`,body:`Baby is about the size of ${art(n)}.${ms} Tap to see how you can help this week.`,tag:'week-'+w}
    :{title:`Week ${w} just unlocked 🌸`,body:`Baby is about the size of ${art(n)}.${ms} Tap to see what’s new.`,tag:'week-'+w};
}
// Later in the week: something new growing from the fourth day, a quiet word from the sixth. The page highlights the same thing on the same days (partOf in lib.js).
const growMsg=w=>({title:`New this week: ${GROW[w]}`,body:'Tap to look closer at baby.',tag:'grow-'+w}),wordMsg=w=>({title:'A quiet word for you',body:'Something short to carry into your day. Tap to read.',tag:'word-'+w});
const time12=t=>{if(!/^\d\d:\d\d$/.test(t||''))return '';const h=+t.slice(0,2);return `${h%12||12}:${t.slice(3)} ${h<12?'AM':'PM'}`};
function apptMsg(a,d){
  const p=d.P.find(x=>x&&!x.del&&String(x.id)===String(a.p)),c=d.C.find(x=>x&&!x.del&&String(x.id)===String(a.c));
  const bits=[time12(a.t),p&&('with '+str(p.name,60)),c&&('at '+str(c.name,80))].filter(Boolean).join(' ');
  return{title:'Tomorrow: '+str(a.n,60),body:bits||'Tap to open Knit Together.',tag:'appt-'+a.id};
}

// ---------- Dates in each phone's own time zone ----------
const nowMs=env=>+env.TEST_NOW||Date.now();
const goodTz=t=>{try{new Intl.DateTimeFormat('en',{timeZone:t});return t}catch(e){return 'UTC'}};
function localNow(env,tz){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(nowMs(env))).map(x=>[x.type,x.value]));
  return{date:`${p.year}-${p.month}-${p.day}`,hour:+p.hour};
}
const dayNum=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5;
// Which part of which week it is, as one number that only goes up: week 24 is 240, then 243 once something is growing, then 245 for the quiet word.
const partOn=(due,date)=>{const g=Math.max(0,280-(dayNum(due)-dayNum(date))),d=g%7;return g>286?0:Math.floor(g/7)*10+(d>4?5:d>2?3:0)};
const weekOn=(due,date)=>Math.min(40,Math.floor(Math.max(0,280-(dayNum(due)-dayNum(date)))/7));
const addDay=(s,n)=>new Date((dayNum(s)+n)*864e5).toISOString().slice(0,10);

// ---------- Web Push: RFC 8291 message encryption + RFC 8292 VAPID signing, WebCrypto only ----------
const u8=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const cat=(...a)=>{const o=new Uint8Array(a.reduce((t,x)=>t+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
async function hkdf(salt,ikm,info,len){const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,len*8))}
async function encryptPush(sub,text){
  const ua=u8(sub.keys.p256dh),auth=u8(sub.keys.auth);
  const eph=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const asPub=new Uint8Array(await crypto.subtle.exportKey('raw',eph.publicKey));
  const uaKey=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:uaKey},eph.privateKey,256));
  const ikm=await hkdf(auth,secret,cat(enc.encode('WebPush: info\0'),ua,asPub),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(salt,ikm,enc.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(salt,ikm,enc.encode('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,cat(enc.encode(text),Uint8Array.of(2))));
  return cat(salt,Uint8Array.of(0,0,16,0,65),asPub,ct);
}
async function vapidKeys(env){
  if(env.VAPID_PUBLIC&&env.VAPID_PRIVATE)return{pub:env.VAPID_PUBLIC,d:env.VAPID_PRIVATE};
  const K=env.BLOOM,have=await K.get('cfg:vapid','json');if(have&&have.pub&&have.d)return have;
  const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const v={pub:b64u(new Uint8Array(await crypto.subtle.exportKey('raw',kp.publicKey))),d:(await crypto.subtle.exportKey('jwk',kp.privateKey)).d};
  await K.put('cfg:vapid',JSON.stringify(v));
  return (await K.get('cfg:vapid','json'))||v;
}
async function vapidAuth(env,endpoint){
  const v=await vapidKeys(env),pub=u8(v.pub);
  const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64u(pub.slice(1,33)),y:b64u(pub.slice(33,65)),d:v.d},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const h=b64u(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})));
  const b=b64u(enc.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(nowMs(env)/1000)+43200,sub:env.VAPID_SUBJECT||'https://kyle-jamorris.github.io'})));
  const sig=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(h+'.'+b)));
  return 'vapid t='+h+'.'+b+'.'+b64u(sig)+', k='+v.pub;
}
async function sendPush(env,sub,msg,auth,ms){
  const r=await fetch(sub.endpoint,{method:'POST',headers:{Authorization:await(auth?auth(sub.endpoint):vapidAuth(env,sub.endpoint)),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'14400',Urgency:'normal'},body:await encryptPush(sub,JSON.stringify(msg)),...(ms?{signal:AbortSignal.timeout(ms)}:{})});
  return r.status;
}
const PUSH_HOST=/(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
function okSub(s){
  try{const u=new URL(s.endpoint);return u.protocol==='https:'&&s.endpoint.length<800&&PUSH_HOST.test(u.hostname)&&/^[\w-]{40,200}$/.test(s.keys.p256dh)&&/^[\w-]{10,64}$/.test(s.keys.auth)}catch(e){return false}
}
async function saveSubs(K,hid,subs){if(subs.length)await K.put('n:'+hid,JSON.stringify({subs}));else await K.delete('n:'+hid)}

// ---------- Hourly job: new-week and day-before-appointment notifications ----------
async function runNotify(env){
  let cursor;const run={sent:0};
  try{do{const l=await env.BLOOM.list({prefix:'n:',cursor});for(const k of l.keys){try{await notifyHousehold(env,k.name.slice(2),run)}catch(e){}}cursor=l.list_complete?undefined:l.cursor}while(cursor)}
  finally{await runFamily(env,run)} // only after every parent has been taken care of
}
async function notifyHousehold(env,hid,run){
  const K=env.BLOOM,rec=await K.get('h:'+hid,'json'),ns=await K.get('n:'+hid,'json');
  if(!ns)return;if(!rec){await K.delete('n:'+hid);return}
  const d=rec.data,due=d.meta&&d.meta.due;if(!due)return;
  let dirty=false;const keep=[];
  for(const s of ns.subs){
    let dead=false;const L=localNow(env,s.tz);
    const send=async m=>{let st=0;run.sent++;try{st=await sendPush(env,s,m)}catch(e){}if(st===404||st===410){dead=true;return false}return st>=200&&st<300};
    const cw=weekOn(due,L.date);
    // Paused: no weekly notices, none saved up for later, and they stay off afterwards until this parent turns them on again.
    const q=quiet(d,s.role==='dad'?'d':'m');const at=partOn(due,L.date);if(q){if(cw>s.lw||s.prefs.w||s.prefs.g||s.prefs.q){s.lw=Math.max(s.lw,cw);s.md=Math.max(s.md||0,at);s.prefs.w=s.prefs.g=s.prefs.q=0;dirty=true}}
    else if(s.prefs.w&&cw>=3&&cw>s.lw&&L.hour>=9&&await send(weekMsg(s.role,cw))){s.lw=cw;s.md=Math.max(s.md||0,at);dirty=true} // a late one takes the place of that day's other notice
    else if(!dead&&at>=30&&at%10&&at>(s.md||0)&&L.hour>=9&&s.prefs[at%10===3?'g':'q']&&await send(at%10===3?growMsg(cw):wordMsg(cw))){s.md=at;dirty=true}
    if(!dead&&s.prefs.a&&L.hour>=17){
      const tm=addDay(L.date,1);
      for(const a of d.A){if(!a||a.del||a.d!==tm||q&&!(a.u>d.meta.rest.p))continue; // while paused, only what was added or changed since
        const key=a.id+':'+a.d;if((s.ra||[]).includes(key))continue;if(await send(apptMsg(a,d))){s.ra=(s.ra||[]).concat(key).slice(-40);dirty=true}if(dead)break}
    }
    if(dead)dirty=true;else keep.push(s);
  }
  if(dirty)await saveSubs(K,hid,keep);
}

// ---------- Family and friends: optional notices ----------
// f:<household> holds their phones, apart from the parents'. lw is the week a phone was in when it turned notices on, so it isn't told about that one.
// fs:<household> is the hourly job's own memory, and nothing else writes it: s is the last week each phone was told about, q is the last week that began
// while the family pages were quiet, and t counts failed tries. It's saved BEFORE a notice goes out. If anything breaks in between, a phone misses a week
// rather than getting it twice, and someone signing up at that moment can't bring an old copy back.
const wait=ms=>new Promise(r=>setTimeout(r,ms)),twice=async fn=>{try{return await fn()}catch(e){await wait(1100);return fn()}}; // KV refuses two saves to one key in the same second
const famOf=async(K,hid)=>((await K.get('f:'+hid,'json'))||{subs:[]}).subs;
const dropFam=async(K,hid)=>{await K.delete('f:'+hid);await K.delete('fs:'+hid)};
// Changes the list with fn, and saves only if something changed.
const editFam=(K,hid,fn)=>twice(async()=>{const was=await famOf(K,hid),now=fn(was);if(now.length===was.length&&now.every(s=>was.includes(s)))return;if(now.length)await K.put('f:'+hid,JSON.stringify({subs:now}));else await dropFam(K,hid)});
// Family pages rest while they're paused, and for good from two weeks past the due date. No notices then either.
const resting=(env,d)=>quiet(d,'f')||dayNum(d.meta.due)+14<=Math.floor(nowMs(env)/864e5);
const famMsg=w=>({title:`Week ${w} is here`,body:`Baby is about the size of ${art(NAMES[w])}. Tap to see what’s new.`,tag:'week-'+w});
const GAME_MSG={title:'A little something for you',body:'Help the lamb knit a blanket. It takes about a minute.',tag:'game'};
// One signature per push service is enough for a whole run.
const authFor=env=>{const m={};return e=>{const o=new URL(e).origin;return m[o]=m[o]||vapidAuth(env,e)}};
// Answers for each phone: ok, gone (it unsubscribed), later (worth another try) or no. After eight seconds without an answer it may have arrived, so that's a no.
const tellPhones=(env,subs,msg,auth)=>Promise.all(subs.map(async s=>{
  try{const st=await sendPush(env,s,msg(s),auth,8000);return st===404||st===410?'gone':st>=200&&st<300?'ok':st===429||st>=500?'later':'no'}catch(e){return e&&e.name==='TimeoutError'?'no':'later'}}));
// Cloudflare's free plan allows 50 outside requests and about 10 ms of work per run, so family gets at most 20 notices an hour. Whoever is left is told in the next run.
async function runFamily(env,run){
  const ids=[],auth=authFor(env);let cursor;run.left=Math.min(20,45-run.sent);
  do{const l=await env.BLOOM.list({prefix:'f:',cursor});for(const k of l.keys)ids.push(k.name.slice(2));cursor=l.list_complete?undefined:l.cursor}while(cursor);
  const o=Math.floor(nowMs(env)/36e5)%(ids.length||1); // a different household goes first each hour
  for(const hid of ids.slice(o).concat(ids.slice(0,o)))try{await notifyFamily(env,hid,run,auth)}catch(e){}
}
async function notifyFamily(env,hid,run,auth){
  const K=env.BLOOM,rec=await K.get('h:'+hid,'json');if(!rec){await dropFam(K,hid);return}
  const d=rec.data,due=d.meta&&d.meta.due;if(!due)return;
  const ok=new Set(live(d).map(x=>String(x[1]))),all=await famOf(K,hid),subs=all.filter(s=>ok.has(s.iid)),m={q:0,s:{},t:{},...(await K.get('fs:'+hid,'json'))};
  const clock={},at=s=>clock[s.tz]=clock[s.tz]||localNow(env,s.tz),wk=s=>weekOn(due,at(s).date),gone=new Set(),seen=new Set();let last=0;
  const mine=o=>Object.fromEntries(subs.filter(s=>o[s.id]).map(s=>[s.id,o[s.id]]));
  const save=async()=>{const w=last+1100-Date.now();if(w>0)await wait(w);last=Date.now();await K.put('fs:'+hid,JSON.stringify({q:m.q,s:mine(m.s),t:mine(m.t)}))};
  if(resting(env,d)){const q=Math.max(m.q,...subs.map(wk));if(q>m.q){m.q=q;await save()}} // nothing goes out, and these weeks aren't caught up on later
  else{
    const todo=subs.filter(s=>{const w=wk(s);return w>=3&&at(s).hour>=9&&w>Math.max(s.lw,m.q,m.s[s.id]||0)&&!seen.has(s.id)&&seen.add(s.id)});let fix=false;
    while(todo.length&&run.left>0){
      const part=todo.splice(0,Math.min(10,run.left)),was=part.map(s=>m.s[s.id]);run.left-=part.length;
      for(const s of part)m.s[s.id]=wk(s);
      await save();fix=false;
      (await tellPhones(env,part,s=>famMsg(wk(s)),auth)).forEach((r,i)=>{const id=part[i].id;
        if(r==='gone')gone.add(id);
        else if(r==='later'&&(m.t[id]=(m.t[id]||0)+1)<4){m.s[id]=was[i];fix=true} // a hiccup: try again next hour, three more times at most
        else if(m.t[id]){delete m.t[id];fix=true}});
    }
    if(fix)await save();
  }
  if(gone.size||subs.length<all.length)await editFam(K,hid,l=>l.filter(s=>ok.has(s.iid)&&!gone.has(s.id)));
}

// ---------- Boy or girl: the reveal game ----------
// g:<household> holds the answer and who it has been sent to. gp:<household>:<person> holds one person's guess and finish time.
// The answer leaves the server only for someone the game was sent to, at the moment they knit the last row.
const SEX=s=>s==='girl'||s==='boy'?s:'',GUESS=s=>SEX(s)||'';
async function plays(K,hid){
  const out={};let cursor;
  do{const l=await K.list({prefix:'gp:'+hid+':',cursor});for(const k of l.keys){const v=await K.get(k.name,'json');if(v)out[k.name.slice(hid.length+4)]=v}cursor=l.list_complete?undefined:l.cursor}while(cursor);
  return out;
}
async function clearGame(K,hid){for(const id of Object.keys(await plays(K,hid)))await K.delete('gp:'+hid+':'+id);await K.delete('g:'+hid)}
const tally=p=>Object.values(p).reduce((t,v)=>{if(v.guess)t[v.guess]++;return t},{girl:0,boy:0});
async function gameState(K,hid){
  const g=await K.get('g:'+hid,'json');if(!g)return{set:0};
  const p=await plays(K,hid),me=p.partner,guests={};
  for(const[id,at]of Object.entries(g.guests||{}))guests[id]={sent:at,done:p[id]?p[id].done:0,guess:p[id]?p[id].guess:''};
  return{set:1,by:g.by,sent:g.sent||0,done:me?me.done:0,guess:me?me.guess:'',sex:me?g.sex:undefined,guests,tally:me?tally(p):undefined};
}

// ---------- Weekly totals: how many, never who ----------
// Off unless the secret COUNTS_KEY is set. counts:<week> holds four numbers and nothing else.
// seen:h:<household> and seen:v:<link> only mean "already counted this week". Cloudflare erases them when the week ends, so no history builds up.
// They sit beside the household's record, not inside it, because saving that record on every visit could undo what the other parent
// just saved: KV can be up to a minute behind, and it refuses two saves to one key in the same second.
const isoWeek=ms=>{const d=new Date(ms),thu=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+3-(d.getUTCDay()+6)%7),y=new Date(thu).getUTCFullYear();
  return{id:y+'-W'+String(Math.floor((thu-Date.UTC(y,0,1))/6048e5)+1).padStart(2,'0'),mon:thu-3*864e5}};
async function firstThisWeek(env,who){
  const w=isoWeek(nowMs(env)),key='seen:'+who;if(await env.BLOOM.get(key)===w.id)return false;
  await env.BLOOM.put(key,w.id,{expiration:Math.floor(w.mon/1000)+7*86400+3600});return true;
}
async function addUp(env,add){
  const key='counts:'+isoWeek(nowMs(env)).id;
  for(let tries=0;tries<2;tries++)try{
    const t={active:0,new:0,made:0,opened:0,...(await env.BLOOM.get(key,'json'))};for(const k in add)t[k]+=add[k];
    await env.BLOOM.put(key,JSON.stringify(t));return;
  }catch(e){if(!tries)await new Promise(r=>setTimeout(r,1100))}
}
// Runs after the answer has gone out. If it fails, a count is missed and nobody notices.
const later=(ctx,p)=>{p=p.catch(()=>{});if(ctx&&ctx.waitUntil)ctx.waitUntil(p)};
const count=(env,ctx,fn)=>{if(env.COUNTS_KEY)later(ctx,fn())};
const forget=(K,who)=>Promise.all(who.map(async x=>K.delete('seen:'+x)));
const openLinks=d=>quiet(d,'f')?0:live(d).length; // links that are paused are left out
async function readTotals(env){
  const K=env.BLOOM,mon=isoWeek(nowMs(env)).mon,weeks=[];
  for(let i=0;i<12;i++){const w=isoWeek(mon-i*6048e5),t=await K.get('counts:'+w.id,'json');
    if(t||!i)weeks.push({weekStarting:new Date(w.mon).toISOString().slice(0,10),householdsActive:t?t.active:0,newHouseholds:t?t.new:0,familyLinksCreated:t?t.made:0,familyLinksOpened:t?t.opened:0})}
  // Worked out only here. It reads each household once, which is fine up to about 900 of them.
  let links=0,homes=0,cursor;
  try{do{const l=await K.list({prefix:'h:',cursor});for(const k of l.keys){const rec=await K.get(k.name,'json'),n=rec?openLinks(rec.data):0;links+=n;homes+=+!!n}cursor=l.list_complete?undefined:l.cursor}while(cursor)}catch(e){links=homes=null}
  return{rightNow:{activeFamilyLinks:links,householdsWithAFamilyLink:homes},weeks};
}

export default{
async scheduled(ev,env,ctx){ctx.waitUntil(runNotify(env))},
async fetch(req,env,ctx){
  const url=new URL(req.url),p=url.pathname.split('/').filter(Boolean),o=req.headers.get('Origin')||'';
  const al=(env.ALLOWED_ORIGIN||'*').split(',').map(s=>s.trim());
  const cors={'Access-Control-Allow-Origin':al.includes('*')?'*':(al.includes(o)?o:al[0]),'Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'content-type,x-ek','Vary':'Origin'};
  const J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,'content-type':'application/json','cache-control':'no-store'}});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const K=env.BLOOM,body=async()=>{const t=await req.text();if(t.length>MAX)throw 413;try{return JSON.parse(t)}catch(e){throw 400}};
  try{
    if(p[0]==='h'&&!p[1]&&req.method==='POST'){
      const b=await body(),data=clean(b.data),hid=rnd(9),ek=rnd(16);
      for(const[t,id]of live(data)){if(await K.get('v:'+t))return J({error:'token'},409);await K.put('v:'+t,JSON.stringify({hid,iid:id}))}
      await K.put('h:'+hid,JSON.stringify({ekh:await sha(ek),data,rev:1}));
      count(env,ctx,async()=>{await firstThisWeek(env,'h:'+hid);await addUp(env,{active:1,new:1,made:live(data).length})});return J({hid,ek,rev:1});
    }
    if(p[0]==='h'&&p[1]){
      const hid=p[1],rec=await K.get('h:'+hid,'json');
      if(!rec)return J({error:'none'},404);
      if(await sha(req.headers.get('x-ek')||'')!==rec.ekh)return J({error:'key'},403);
      if(req.method==='GET'){count(env,ctx,async()=>{if(await firstThisWeek(env,'h:'+hid))await addUp(env,{active:1})});return J({data:rec.data,rev:rec.rev})}
      if(req.method==='PUT'){
        const data=clean((await body()).data),old=new Map(live(rec.data)),nw=new Map(live(data));let made=0;
        const rest=restMax(rec.data.meta&&rec.data.meta.rest,data.meta.rest);if(rest.p)data.meta.rest=rest;
        for(const[t,id]of nw)if(!old.has(t)){const ex=await K.get('v:'+t,'json');if(ex&&ex.hid!==hid)return J({error:'token'},409);await K.put('v:'+t,JSON.stringify({hid,iid:id}));if(!ex)made++}
        const gone=[...old.keys()].filter(t=>!nw.has(t));for(const t of gone)await K.delete('v:'+t);
        await K.put('h:'+hid,JSON.stringify({ekh:rec.ekh,data,rev:rec.rev+1}));
        if(gone.length)try{const out=new Set(gone.map(t=>String(old.get(t))));await editFam(K,hid,l=>l.filter(s=>!out.has(s.iid)))}catch(e){} // their notices go too. If this fails, the hourly job does it
        count(env,ctx,async()=>{if(made)await addUp(env,{made});await forget(K,gone.map(t=>'v:'+t))});return J({rev:rec.rev+1,...(rest.p?{p:rest.p}:{})});
      }
      if(req.method==='DELETE'){const toks=live(rec.data).map(x=>x[0]);for(const t of toks)await K.delete('v:'+t);await K.delete('h:'+hid);await K.delete('n:'+hid);await dropFam(K,hid);await clearGame(K,hid);later(ctx,forget(K,['h:'+hid].concat(toks.map(t=>'v:'+t))));return J({ok:1})}
    }
    if(p[0]==='g'&&p[1]){
      const hid=p[1],rec=await K.get('h:'+hid,'json');
      if(!rec)return J({error:'none'},404);
      if(await sha(req.headers.get('x-ek')||'')!==rec.ekh)return J({error:'key'},403);
      if(quiet(rec.data,'m')||quiet(rec.data,'d'))return J({error:'none'},404); // no game while either parent is paused, on older phones too
      if(req.method==='GET'&&!p[2])return J(await gameState(K,hid));
      const b=req.method==='DELETE'?{}:await body(),role=b.role==='dad'?'dad':'mom',g=await K.get('g:'+hid,'json');
      if(req.method==='PUT'&&!p[2]){
        if(!SEX(b.sex))return J({error:'pick boy or girl'},400);
        if(g&&g.by!==role&&!(await K.get('gp:'+hid+':partner','json')))return J({error:'taken'},409);
        await clearGame(K,hid);await K.put('g:'+hid,JSON.stringify({sex:b.sex,by:role,sent:0,guests:{}}));return J(await gameState(K,hid));
      }
      if(!g)return J({error:'none'},404);
      if(req.method==='DELETE'){await clearGame(K,hid);return J({ok:1})}
      const played=await K.get('gp:'+hid+':partner','json');
      if(req.method==='POST'&&p[2]==='send'){
        let push=0;
        if(b.who==='partner'){
          if(b.known){await K.put('gp:'+hid+':partner',JSON.stringify({done:nowMs(env),guess:''}));g.sent=g.sent||nowMs(env)}
          else{
            g.sent=nowMs(env);
            const subs=((await K.get('n:'+hid,'json'))||{subs:[]}).subs.filter(s=>s.role!==g.by);
            for(const s of subs){try{const st=await sendPush(env,s,{title:'You have a surprise 🎁',body:'Open Knit Together. Somebody made you a little game.',tag:'reveal'});if(st>=200&&st<300)push++}catch(e){}}
          }
        }else{
          if(!played)return J({error:'partner first'},409);
          const ok=new Set(live(rec.data).map(x=>String(x[1])));g.guests=g.guests||{};
          for(const id of arr(b.ids,150).map(String))if(ok.has(id)&&!g.guests[id])g.guests[id]=nowMs(env);
        }
        await K.put('g:'+hid,JSON.stringify(g));return J({...(await gameState(K,hid)),push});
      }
      // Tells people the game is on their page. It's a separate step, so a notice that fails can't stop the game from being sent.
      if(req.method==='POST'&&p[2]==='tell'){
        const ids=new Set(arr(b.ids,10).map(String).filter(i=>(g.guests||{})[i])),ok=new Set(live(rec.data).map(x=>String(x[1])));if(!played||resting(env,rec.data))return J({told:0});
        const subs=(await famOf(K,hid)).filter(s=>ids.has(s.iid)&&ok.has(s.iid)),res=await tellPhones(env,subs,()=>GAME_MSG,authFor(env)),gone=new Set(subs.filter((s,i)=>res[i]==='gone').map(s=>s.id));
        if(gone.size)try{await editFam(K,hid,l=>l.filter(s=>!gone.has(s.id)))}catch(e){}
        return J({told:new Set(subs.filter((s,i)=>res[i]==='ok').map(s=>s.iid)).size});
      }
      if(req.method==='POST'&&p[2]==='unsend'){
        if(b.who==='partner'){if(!played)g.sent=0}
        else for(const id of arr(b.ids,150).map(String))if(!(await K.get('gp:'+hid+':'+id,'json')))delete(g.guests||{})[id];
        await K.put('g:'+hid,JSON.stringify(g));return J(await gameState(K,hid));
      }
      if(req.method==='POST'&&p[2]==='answer'){
        if(role!==g.by&&!g.sent)return J({error:'not yet'},403);
        if(role!==g.by&&!played)await K.put('gp:'+hid+':partner',JSON.stringify({done:nowMs(env),guess:GUESS(b.guess)}));
        return J({sex:g.sex});
      }
    }
    if(p[0]==='k'&&!p[1]&&req.method==='GET')return J({key:(await vapidKeys(env)).pub});
    if(p[0]==='n'&&p[1]){
      const hid=p[1],rec=await K.get('h:'+hid,'json');
      if(!rec)return J({error:'none'},404);
      if(await sha(req.headers.get('x-ek')||'')!==rec.ekh)return J({error:'key'},403);
      // Which people in the family get notices. Only who, never anything about their phones.
      if(req.method==='GET'&&!p[2]){const ok=new Set(live(rec.data).map(x=>String(x[1])));return J({family:[...new Set((await famOf(K,hid)).map(s=>s.iid))].filter(i=>ok.has(i))})}
      const subs=((await K.get('n:'+hid,'json'))||{subs:[]}).subs;
      if(req.method==='PUT'&&!p[2]){
        const b=await body();if(!b.sub||!okSub(b.sub))return J({error:'bad subscription'},400);
        const id=(await sha(b.sub.endpoint)).slice(0,16),cur=subs.find(s=>s.id===id),rest=subs.filter(s=>s.id!==id);
        if(!cur&&rest.length>=6)return J({error:'too many devices'},409);
        const pr=b.prefs||{},cw=Math.max(0,Math.min(40,+b.cw||0)); // weekly notices start from the week the phone is in, also when switched back on
        rest.push({id,endpoint:b.sub.endpoint,keys:{p256dh:b.sub.keys.p256dh,auth:b.sub.keys.auth},role:b.role==='dad'?'dad':'mom',tz:goodTz(str(b.tz,60)),prefs:{w:+!!pr.w,a:+!!pr.a,g:+!!pr.g,q:+!!pr.q},md:cur&&cur.md!=null&&!(pr.g&&!cur.prefs.g||pr.q&&!cur.prefs.q)?cur.md:Math.max(cur&&cur.md||0,rec.data.meta.due?partOn(rec.data.meta.due,localNow(env,goodTz(str(b.tz,60))).date):0),lw:!cur?cw:pr.w&&!cur.prefs.w?Math.max(cur.lw,cw):cur.lw,ra:cur?cur.ra:[],ts:nowMs(env)});
        await saveSubs(K,hid,rest);return J({ok:1,devices:rest.length});
      }
      if(req.method==='DELETE'){
        const b=await body(),id=(await sha(str(b.endpoint,800))).slice(0,16);
        await saveSubs(K,hid,subs.filter(s=>s.id!==id));return J({ok:1});
      }
      if(req.method==='POST'&&p[2]==='test'){
        const b=await body(),id=b.endpoint?(await sha(str(b.endpoint,800))).slice(0,16):null,keep=[],results=[];
        for(const s of subs){
          if(id&&s.id!==id){keep.push(s);continue}
          let st=0;try{st=await sendPush(env,s,{title:quiet(rec.data,s.role==='dad'?'d':'m')?'Knit Together test':'Knit Together test 🎉',body:'Notifications are working on this phone.',tag:'test'})}catch(e){}
          results.push(st);if(st!==404&&st!==410)keep.push(s);
        }
        if(keep.length!==subs.length)await saveSubs(K,hid,keep);
        return J({results,sent:results.filter(s=>s>=200&&s<300).length});
      }
    }
    if(p[0]==='v'&&p[1]&&(req.method==='GET'&&!p[2]||req.method==='POST'&&p[2]==='answer'||(req.method==='PUT'||req.method==='DELETE')&&p[2]==='push')){
      const ix=await K.get('v:'+p[1],'json');if(!ix)return J({error:'none'},404);
      const rec=await K.get('h:'+ix.hid,'json');if(!rec)return J({error:'none'},404);
      const inv=rec.data.inv.find(i=>i&&i.id===ix.iid&&!i.del&&i.tok===p[1]);if(!inv)return J({error:'none'},404);
      if(req.method==='GET')count(env,ctx,async()=>{if(await firstThisWeek(env,'v:'+p[1]))await addUp(env,{opened:1})});
      if(p[2]==='push'){
        const b=(await body())||{},iid=String(ix.iid),id=(await sha(str(((b.sub||b).endpoint),800))).slice(0,16);
        if(req.method==='DELETE'){await editFam(K,ix.hid,l=>l.filter(s=>s.iid!==iid||s.id!==id));return J({ok:1})}
        if(resting(env,rec.data))return J({error:'not yet'},403);
        if(!okSub(b.sub))return J({error:'bad subscription'},400);
        const tz=goodTz(str(b.tz,60)),lw=weekOn(rec.data.meta.due,localNow(env,tz).date);let full=false;
        // The page sends this again each time it's opened, in case the server lost it. Nothing is saved when nothing changed.
        await editFam(K,ix.hid,l=>{
          const mine=l.filter(s=>s.iid===iid),cur=mine.find(s=>s.id===id);full=!cur&&mine.length>=4;if(full)return l;
          const s={id,iid,endpoint:b.sub.endpoint,keys:{p256dh:b.sub.keys.p256dh,auth:b.sub.keys.auth},tz,lw:cur?cur.lw:lw};
          return JSON.stringify(cur)===JSON.stringify(s)?l:l.filter(x=>x!==cur).concat(s)});
        return full?J({error:'too many devices'},409):J({ok:1});
      }
      // Paused, or two weeks past the due date: the page only learns that it's resting.
      if(resting(env,rec.data))return req.method==='GET'?J({rest:1}):J({error:'not yet'},403);
      const sh=inv.sh||{},d=rec.data,out={name:str(inv.name,60),role:str(inv.role,30),due:d.meta.due,sh:{a:+!!sh.a,t:+!!sh.t,c:+!!sh.c},n:1}; // n: this server can send notices
      const g=await K.get('g:'+ix.hid,'json'),sent=g&&g.guests&&g.guests[ix.iid];
      if(req.method==='POST'){
        if(!sent)return J({error:'not yet'},403);
        const key='gp:'+ix.hid+':'+ix.iid,b=await body();if(!(await K.get(key)))await K.put(key,JSON.stringify({done:nowMs(env),guess:GUESS(b.guess)}));
        return J({sex:g.sex,tally:tally(await plays(K,ix.hid))});
      }
      if(sent){const me=await K.get('gp:'+ix.hid+':'+ix.iid,'json');out.g=me?{done:1,guess:me.guess,sex:g.sex}:{done:0}}
      if(sh.a)out.appts=d.A.filter(a=>a&&!a.del).map(a=>({id:a.id,n:str(a.n,60),d:str(a.d,10),t:str(a.t,5),p:sh.t?a.p:'',c:sh.c?a.c:''}));
      if(sh.t)out.team=d.P.filter(x=>x&&!x.del).map(x=>({id:x.id,role:str(x.role,40),name:str(x.name,60),c:sh.c?x.c:''}));
      if(sh.c)out.clinics=d.C.filter(x=>x&&!x.del).map(x=>({id:x.id,name:str(x.name,80),addr:str(x.addr,160)}));
      return J(out);
    }
    if(p[0]==='counts'&&!p[1]&&req.method==='GET'&&env.COUNTS_KEY&&await sha(url.searchParams.get('key')||'')===await sha(env.COUNTS_KEY))
      return new Response(JSON.stringify(await readTotals(env),null,2),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer'}});
    return J({error:'not found'},404);
  }catch(e){return J({error:typeof e==='number'?'bad request':'server'},typeof e==='number'?e:500)}
}};
