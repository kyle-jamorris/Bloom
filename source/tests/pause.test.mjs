// Pause the app. The point of most of these: once it's on, nothing about weeks or baby reaches anyone in the household, nobody is told why,
// and each person comes back only when they choose to.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'fs';import path from 'path';
import {open,btn,KV,worker,tick,createHousehold,view,fakeSubscription,pushCatcher,iso,inDays,root,site} from './helpers.mjs';
const read=f=>fs.readFileSync(path.join(root,'src/messages',f),'utf8'),rows=f=>read(f).split('\n').filter(l=>l.trim()&&!l.startsWith('#')).map(l=>l.split(' | ')),REST=Object.fromEntries(rows('paused.txt')),L=rows('loss.txt'),LOSS=Object.fromEntries(L);
const T1='G'.repeat(22),T2='H'.repeat(22),data=(rest)=>({meta:{due:iso(inDays(151)),src:'IVF, Day 5 transfer on Jan 1, 2027',u:9,...(rest?{rest}:{})},A:[{id:1,n:'Follow-up',d:iso(inDays(2)),t:'10:30',u:1}],P:[{id:7,role:'OB/GYN',name:'Dr. Rivera',u:1}],C:[{id:9,name:'Valley Women’s Health',u:1}],inv:[{id:1,name:'Grandma Sue',role:'Grandparent',tok:T1,sh:{a:1,t:1,c:1},u:1},{id:2,name:'Aunt Jo',role:'Friend',tok:T2,sh:{},u:1}]});
const pks={mom:'bloom',dad:'bloomdad'},phone=(who,env,h,o={})=>open(who,{pk:pks[who],offDays:151,api:true,env,...o,pre:w=>{if(h)w.localStorage.setItem(pks[who]+'-hh',JSON.stringify(h));if(o.pre)o.pre(w)}});
const api=async(env,m,p,body,ek)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:ek?{'x-ek':ek}:{},body:body?JSON.stringify(body):undefined}),env);return[r.status,await r.json()]};
const paused=p=>(p.q('#pg-j h1')||{}).textContent===REST.title,sync=async p=>{btn(p,'Sync now').click();await tick(500)},stored=(env,h)=>JSON.parse(env.BLOOM.m.get('h:'+h.hid));
// Taps the pause link (or "Turn my app back on"), then the sheet's button.
const flip=p=>{p.q('[data-q=s-q]').click();p.q('#qgo').click()};
const show=p=>p.d.dispatchEvent(new p.w.Event('visibilitychange')),visible=w=>{let h=false;Object.defineProperty(w.document,'hidden',{get:()=>h});w.setHidden=v=>{h=v}};
const WORDS=/week \d|trimester|milestone|fruit|size of|kick|baby|mama|\bdad\b|boy|girl|due |to go\b|congrat|surprise!|ultrasound|anatomy|moment now/i,EMOJI=/\p{Extended_Pictographic}/u;
const words=p=>{const c=p.d.body.cloneNode(true);c.querySelectorAll('script,style,#s-l,#s-w').forEach(x=>x.remove());c.querySelectorAll('[placeholder],[aria-label]').forEach(x=>c.append(' '+(x.getAttribute('placeholder')||'')+' '+(x.getAttribute('aria-label')||'')));return c.textContent};

test('the wording gives no reason and promises nothing, and both files are marked as waiting for approval',()=>{
  const all=Object.values(REST).join(' ');assert.doesNotMatch(all,/loss|miscarr|sorry|grie|heaven|angel|\bGod\b|\d+:\d+|[!—]|Bloom|Knit/i);assert.doesNotMatch(all+L.join(' '),EMOJI);assert.doesNotMatch(L.join(' '),/[!—]|Bloom|at least|heaven|angel|try again|failed/i);
  assert.equal(REST.restTitle+' '+REST.restBody,'This page is resting. There’s nothing you need to do.');assert.doesNotMatch(REST.restTitle+REST.restBody,/for now|soon|back/);
  assert.match(read('paused.txt'),/TO APPROVE BEFORE THE PILOT/);assert.match(read('loss.txt'),/^# AWAITING APPROVAL.*the founder, a pastor and a nurse/);
  for(const p of ['mom','dad','family'])assert.doesNotMatch(fs.readFileSync(path.join(site(),p,'index.html'),'utf8'),/loss mode|gentle mode/i);
  const f=fs.readFileSync(path.join(site(),'family/index.html'),'utf8');assert.doesNotMatch(f,/so sorry|been a loss|ask the baby/,'the family page carries no loss wording');
});
for(const who of ['mom','dad'])test(`${who}: a small link by the due date asks nothing, says what will happen, and has a way back`,async()=>{
  const env={BLOOM:new KV()},alone=phone(who,env);await tick(200);assert.equal(alone.q('.card.due').nextElementSibling.id,'qopen');assert.equal(alone.q('#qopen').textContent,'Pause the app');alone.q('#qopen').click();let t=alone.q('#s-q').textContent;
  assert.ok(alone.q('#s-q').classList.contains('show'));assert.ok(t.includes(REST.alone));for(const k of ['both','links'])assert.ok(!t.includes(REST[k]),'sharing is off, so it does not claim to reach anyone else: '+k);
  const h=await createHousehold(env,data()),p=phone(who,env,h);await tick(400);p.q('#qopen').click();t=p.q('#s-q').textContent;for(const k of ['ask','any','both','stops','links','silent','kept'])assert.ok(t.includes(REST[k]),k);assert.ok(!t.includes(REST.alone));
  assert.equal(p.qa('#s-q .btn').length,1);assert.equal(p.qa('#s-q input,#s-q select').length,0);btn(p,'Not now').click();assert.ok(!p.q('#s-q').classList.contains('show'));assert.ok(!paused(p));assert.equal(p.q('#wk').textContent,'Week 18');assert.ok(!('rest' in stored(env,h).data.meta),'looking changes nothing');
});
for(const who of ['mom','dad'])test(`${who}: while paused nothing about weeks or baby is on the page, and the practical parts still work`,async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),p=phone(who,env,h,{offDays:70});await tick(400);assert.ok(p.q('#kcard'));flip(p);await tick(400);
  assert.ok(paused(p));for(const s of ['.hero','#stage','#prod','#baby','#dev','#mom','#refl','#pill','#celeb','#nudge','#gift','#gcard','#s-g','#kcard','#kick','#nw','#chips','#dueline','#chg','#next'])assert.equal(p.q(s),null,s);
  const t=words(p);assert.doesNotMatch(t,WORDS,'found '+(t.match(WORDS)||[])[0]);assert.doesNotMatch(t,EMOJI);assert.equal(p.d.title,'Knit Together');assert.doesNotMatch(p.q('#ticon').innerHTML,/bgr/,'no baby on the tab');
  assert.equal(p.q('#pg-j .card').textContent,REST.status+' '+REST.statusFamily+REST.nothing,'the note ends there');
  assert.match(p.q('#alist').textContent,/Follow-up/);assert.match(p.q('#plist').textContent,/Dr\. Rivera/);assert.match(p.q('#clist').textContent,/Valley Women/);assert.deepEqual(p.qa('#syncb button').map(b=>b.textContent),['Send partner code','Sync now','Turn off and delete shared data']);assert.equal(p.qa('#ilist .ai').length,2);assert.ok(p.q('#ilist').textContent.includes(REST.sees));
  p.q('#aopen').click();p.q('#at').value='Call back';p.q('#ad').value=iso(inDays(9));p.q('#aadd').click();assert.match(p.q('#alist').textContent,/Call back/);p.q('[data-t=m]').click();p.q('[data-t=a]').click();assert.deepEqual(p.errs,[]);
});
test('two short pages open from the pause screen, on either tab, worded for each parent, and opening them is not recorded',async()=>{
  const env={BLOOM:new KV(),COUNTS_KEY:'k'},h=await createHousehold(env,data());
  for(const who of ['mom','dad']){const p=phone(who,env,h);await tick(400);if(!paused(p))flip(p);await tick(400);
    let calls=0;const real=p.w.fetch,before=JSON.stringify({...p.w.localStorage}),kv=JSON.stringify([...env.BLOOM.m]);p.w.fetch=(...a)=>{calls++;return real(...a)};
    btn(p,LOSS.lossLink).click();const l=p.q('#s-l');assert.ok(l.classList.contains('show'));assert.equal(l.querySelector('h2').textContent,'We’re so sorry.');const own=Object.fromEntries(['mom','dad'].map(w=>[w,LOSS['own.'+w]]));assert.ok(l.textContent.includes(own[who]));assert.ok(!l.textContent.includes(own[who==='mom'?'dad':'mom']));
    assert.equal(l.querySelector('details').open,false,'the verse waits to be asked for');assert.match(l.querySelector('details').textContent,/Jesus wept.*John 11:35.*His friend had died/);
    assert.match(l.textContent,/M\.E\.N\.D\. A Christian group for families after miscarriage, stillbirth or infant death\. mend\.org/);assert.deepEqual([...l.querySelectorAll('a')].map(a=>a.getAttribute('href')),['tel:18008216819','tel:18009444773','https://www.mend.org','tel:18338526262','tel:988','tel:911']);
    l.querySelector('.link[data-close]').click();assert.ok(!l.classList.contains('show'));
    p.q('[data-t=m]').click();p.q('#pg-m [data-q=s-w]').click();const c=p.q('#s-w');assert.ok(c.classList.contains('show'));assert.ok(!c.closest('.pg'),'not inside a tab that may be hidden');assert.equal(c.querySelector('h2').textContent,who==='mom'?'When to call your provider':'When to call her provider');
    const ps=[...c.querySelectorAll('p')].map(x=>x.textContent);assert.equal(ps[0],'Call 911 for chest pain, trouble breathing, fainting, or bleeding you can’t slow. In early pregnancy, also get emergency help for severe belly or shoulder pain.','emergencies come first');
    assert.match(ps[1],/^Still pregnant\?.*any bleeding, leaking fluid, or if the baby moves less\.$/);assert.equal(c.querySelectorAll('li').length,0,'our own list waits for the nurse');const cdc=c.querySelector('a[target=_blank]');assert.equal(cdc.href,'https://www.cdc.gov/hearher/maternal-warning-signs/index.html');assert.match(ps[2],who==='mom'?/call your doctor/:/call her doctor/);
    assert.equal(calls,0);assert.equal(JSON.stringify({...p.w.localStorage}),before);assert.equal(JSON.stringify([...env.BLOOM.m]),kv);assert.deepEqual(p.errs,[]);}
});
test('one tap quiets both parents and every family page; each parent then wakes only their own phone',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);flip(m);await tick(400);
  assert.deepEqual((await view(env,T1))[1],{rest:1});assert.deepEqual((await view(env,T2))[1],{rest:1});assert.ok(!paused(d));await sync(d);assert.ok(paused(d));
  assert.ok(d.q('#pg-j').textContent.includes(REST.other+REST.checkIn),'the other phone says one of you did this');assert.ok(!m.q('#pg-j').textContent.includes(REST.other));
  // milestones passed in the meantime don't set off a celebration
  d.w.localStorage.setItem('bloomdad-due',iso(inDays(83)));d.w.localStorage.setItem('bloomdad-metau',String(Date.now()));
  btn(d,REST.back).click();const t=d.q('#s-q').textContent;for(const k of ['backAsk','backOnly','backWeek','backNotices'])assert.ok(t.includes(REST[k]),k);btn(d,'Turn mine on').click();await tick(400);
  assert.ok(!paused(d));assert.match(d.q('#wk').textContent,/^Week/);assert.equal(d.q('#celeb').textContent,'');assert.equal(d.qa('#conf span').length,0);
  await sync(m);assert.ok(paused(m),'mom’s phone is still quiet');assert.deepEqual((await view(env,T1))[1],{rest:1},'and so are the family pages');
  assert.equal(d.q('#ihint').textContent,REST.familyState);let asked='';d.w.confirm=q=>{asked=q;return false};btn(d,REST.familyOn).click();await tick(200);assert.equal(asked,REST.familyAsk);assert.deepEqual((await view(env,T1))[1],{rest:1},'saying no changes nothing');
  d.w.confirm=()=>true;btn(d,REST.familyOn).click();await tick(400);assert.equal((await view(env,T1))[1].name,'Grandma Sue');assert.equal(btn(d,REST.familyOn),undefined);await sync(m);assert.ok(paused(m),'turning family pages on does not wake mom');assert.ok(m.q('#ilist').textContent.includes(REST.seesOn));assert.doesNotMatch(words(m),WORDS);
  flip(m);await tick(400);assert.ok(!paused(m));await sync(d);assert.ok(!paused(d));
  flip(d);await tick(400);await sync(m);assert.ok(paused(m)&&paused(d),'pausing again quiets everyone again');assert.deepEqual((await view(env,T1))[1],{rest:1});assert.deepEqual(m.errs,[]);assert.deepEqual(d.errs,[]);
});
test('nothing that arrives late can undo a pause: a new due date, a wrong clock, or a change made at the same moment',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h,{pre:w=>{const r=w.Date.now;w.Date.now=()=>r()+36e5}});await tick(400);flip(d);await tick(400);await sync(m);assert.ok(paused(m));flip(m);await tick(400);assert.ok(!paused(m),'dad’s clock is an hour ahead, and mom can still turn hers on');
  flip(m);await tick(400);await sync(d);assert.ok(paused(d)&&paused(m),'and pause again');
  d.w.localStorage.setItem('bloomdad-due',iso(inDays(150)));d.w.localStorage.setItem('bloomdad-metau',String(Date.now()+5000));await sync(d);await sync(m);assert.ok(paused(m)&&paused(d));assert.equal(m.w.localStorage.getItem('bloom-due'),iso(inDays(150)));
  const p=stored(env,h).data.meta.rest.p,x=data({p,m:p,d:0,f:0}),y=data({p,m:0,d:p,f:0});await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);await api(env,'PUT','/h/'+h.hid,{data:y},h.ek);assert.deepEqual(stored(env,h).data.meta.rest,{p,m:p,d:p,f:0},'two people turning theirs on at once both count');
});
test('a week is never shown on a parent’s phone until the pause has been checked',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data({p:5,m:0,d:0,f:0}));let release;const gate=new Promise(r=>release=r);
  const slow=w=>{visible(w);const real=w.fetch;w.fetch=async(u,i)=>{if(/\/h\//.test(u)&&!(i&&i.method))await gate;return real(u,i)}},p=phone('mom',env,h,{pre:slow}),held=x=>x.d.body.classList.contains('hold');
  await tick(300);assert.ok(held(p),'covered while checking');assert.equal(p.q('#app').getAttribute('aria-hidden'),'true');assert.equal(p.d.body.dataset.wait,REST.wait);release();await tick(400);assert.ok(!held(p));assert.ok(paused(p),'and what appears is the pause screen');assert.equal(p.q('#app').getAttribute('aria-hidden'),null);
  const css=fs.readFileSync(path.join(site(),'mom/index.html'),'utf8');assert.match(css,/\.hold #app,\.hold #rvbox\{opacity:0/);
  // coming back to an app that was left open
  const h2=await createHousehold(env,{...data(),inv:[]}),q=phone('mom',env,h2,{pre:visible});await tick(400);assert.ok(!held(q));q.w.setHidden(true);show(q);assert.ok(held(q));await api(env,'PUT','/h/'+h2.hid,{data:{...data({p:7,m:0,d:0,f:0}),inv:[]}},h2.ek);q.w.hold(false);q.w.setHidden(false);show(q);assert.ok(held(q),'covered again on return, even after a long time away');await tick(400);assert.ok(paused(q)&&!held(q));
  // no sharing, nothing to check
  const solo=phone('mom',env);assert.ok(!held(solo));assert.deepEqual([...p.errs,...q.errs],[]);
});
test('with no signal, a phone that was paused stays paused, and one that wasn’t opens as usual',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),off=w=>{w.fetch=()=>Promise.reject(new Error('offline'))},was=phone('mom',env,h,{pre:w=>{off(w);w.localStorage.setItem('bloom-rest','{"p":5,"m":0,"d":0,"f":0}')}});assert.ok(paused(was));await tick(300);assert.ok(paused(was));
  const on=phone('mom',env,h,{pre:off});assert.ok(on.d.body.classList.contains('hold'));await tick(300);assert.ok(!on.d.body.classList.contains('hold'));assert.equal(on.q('#wk').textContent,'Week 18');
  const stuck=phone('mom',env,h,{pre:w=>{const real=w.fetch;let n=0;w.fetch=(u,i)=>n++?real(u,i):new Promise(()=>{})}});await tick(4300);assert.ok(!stuck.d.body.classList.contains('hold'),'it stops waiting after four seconds');await tick(1500);assert.equal(stuck.q('#syncst').textContent,'Synced just now','and tries again by itself');
  for(const bad of ['1','null','{oops','"x"']){const p=phone('dad',env,null,{pre:w=>w.localStorage.setItem('bloomdad-rest',bad)});assert.ok(!paused(p),bad);assert.deepEqual(p.errs,[])}
});
test('joining a paused household starts paused',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data({p:5,m:5,d:0,f:0})),d=open('dad',{api:true,env});await tick(100);d.q('#sjoin').click();d.q('#sjc').value=`BLOOM1.${h.hid}.${h.ek}`;d.q('#sjgo').click();await tick(400);assert.ok(paused(d));assert.deepEqual(d.errs,[]);
});
test('pausing with no signal quiets this phone at once, says what may still be on, and finishes when the signal is back',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h);await tick(400);const real=m.w.fetch;m.w.fetch=()=>Promise.reject(new Error('offline'));flip(m);await tick(300);
  assert.ok(paused(m));assert.equal(m.q('#qst').textContent,REST.offline);m.w.fetch=real;m.w.dispatchEvent(new m.w.Event('online'));await tick(400);assert.equal(m.q('#qst').textContent,REST.offlineDone);assert.deepEqual((await view(env,T1))[1],{rest:1});
  const alone=phone('mom',env);await tick(200);flip(alone);await tick(200);assert.ok(paused(alone));assert.equal(alone.q('#qst').textContent,REST.status);assert.deepEqual(alone.errs,[]);
});
test('paused, removed and deleted family links all show the same page: no reason, no name, no weeks, no game',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data());await api(env,'PUT','/g/'+h.hid,{role:'dad',sex:'girl'},h.ek);await api(env,'POST','/g/'+h.hid+'/send',{role:'dad',who:'partner',known:1},h.ek);await api(env,'POST','/g/'+h.hid+'/send',{role:'dad',ids:['1']},h.ek);
  const fam=(t,pre)=>open('family',{api:true,env,url:'https://x.test/family/?t='+t,pre:w=>{visible(w);if(pre)pre(w)}}),page=f=>f.q('#app').innerHTML,f=fam(T1);await tick(300);assert.ok(f.q('.gift'));assert.equal(f.q('#wk').textContent,'Week 18');
  await api(env,'PUT','/h/'+h.hid,{data:data({p:20,m:0,d:0,f:0})},h.ek);assert.deepEqual(await view(env,T1),[200,{rest:1}],'the server sends nothing else');assert.equal((await api(env,'POST','/v/'+T1+'/answer',{}))[0],403,'and no answer to a game left open');
  f.w.setHidden(true);show(f);assert.ok(f.d.body.classList.contains('hold'),'covered while it’s in the background');f.w.setHidden(false);show(f);await tick(300);assert.ok(!f.d.body.classList.contains('hold'));assert.equal(f.q('#app').textContent,REST.restTitle+REST.restBody+REST.restLink);assert.equal(f.w.localStorage.getItem('bloomfam-tok'),T1,'the link still works later');assert.ok(!JSON.stringify({...f.w.localStorage}).includes(iso(inDays(151))));
  const gone=fam('Z'.repeat(22));await tick(300);assert.equal(page(gone),page(f));
  await api(env,'PUT','/h/'+h.hid,{data:data({p:20,m:0,d:0,f:20})},h.ek);show(f);await tick(300);assert.equal(f.q('#wk').textContent,'Week 18');assert.equal(f.q('#celeb').textContent,'');assert.deepEqual([...f.errs,...gone.errs],[]);
});
test('no weekly notices for whoever is paused, none saved up, and reminders only for appointments added or changed since',async()=>{
  const env={BLOOM:new KV()},P=1000,x=data({p:P,m:0,d:0,f:0});x.meta.due='2027-04-21';x.A=[{id:1,n:'Anatomy scan',d:'2026-12-03',t:'14:30',u:P-1},{id:2,n:'Follow-up',d:'2026-12-03',t:'09:00',u:P+1}];const h=await createHousehold(env,x),subs=[await fakeSubscription(),await fakeSubscription()]; // week 20 starts on Dec 2, 2026
  for(const[i,role]of['mom','dad'].entries())await api(env,'PUT','/n/'+h.hid,{sub:{endpoint:subs[i].endpoint,keys:subs[i].keys},role,tz:'America/Phoenix',prefs:{w:1,a:1,g:1,q:1},cw:18},h.ek);
  let last;const at=async when=>{env.TEST_NOW=String(+new Date(when));const c=pushCatcher();try{await new Promise((res,rej)=>worker.scheduled({},env,{waitUntil:p=>p.then(res,rej)}))}finally{c.restore()}last=c.sent;return c.sent.map(s=>(s.url===subs[0].endpoint?'mom: ':'dad: ')+subs.find(f=>f.endpoint===s.url).decrypt(s.body).title)};
  assert.deepEqual(await at('2026-12-02T10:00:00-07:00'),[]);assert.deepEqual(await at('2026-12-02T17:10:00-07:00'),['mom: Tomorrow: Follow-up','dad: Tomorrow: Follow-up'],'not the one from before');assert.equal(last[0].headers.TTL,'14400','a notice waits four hours at most');
  const c=pushCatcher();try{await api(env,'POST','/n/'+h.hid+'/test',{endpoint:subs[0].endpoint},h.ek)}finally{c.restore()}assert.doesNotMatch(subs[0].decrypt(c.sent[0].body).title,EMOJI);
  // dad comes back: his weekly notices stay off until he turns them on, and mom still gets nothing
  await api(env,'PUT','/h/'+h.hid,{data:{...x,meta:{...x.meta,rest:{p:P,m:0,d:P,f:0}}}},h.ek);assert.deepEqual(await at('2026-12-05T10:00:00-07:00'),[]);assert.deepEqual(await at('2026-12-07T10:00:00-07:00'),[],'nor the ones later in the week');assert.deepEqual(await at('2026-12-09T10:00:00-07:00'),[]);
  for(const[i,role]of['mom','dad'].entries())await api(env,'PUT','/n/'+h.hid,{sub:{endpoint:subs[i].endpoint,keys:subs[i].keys},role,tz:'America/Phoenix',prefs:{w:1,a:1},cw:21},h.ek);
  assert.deepEqual(await at('2026-12-09T11:00:00-07:00'),[],'no notice for a week he already opened');assert.deepEqual(await at('2026-12-16T10:00:00-07:00'),['dad: Week 22 is here 💙']);
});
test('weekly notices are switched off on the phone by a pause and stay off when it comes back',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),pre=w=>w.localStorage.setItem('bloom-push','{"on":1,"w":1,"a":1,"g":1,"q":1}'),m=phone('mom',env,h,{pre});await tick(400);flip(m);await tick(300);const n=()=>JSON.parse(m.w.localStorage.getItem('bloom-push'));assert.deepEqual(n(),{on:1,w:0,a:1,g:0,q:0});
  assert.ok(m.q('#qst').textContent.endsWith(REST.inflight),'a notice may already be on its way');assert.equal(m.q('#aline').textContent,REST.appts);flip(m);await tick(300);assert.ok(!paused(m));assert.deepEqual(n(),{on:1,w:0,a:1,g:0,q:0});assert.ok(m.q('#nw'),'and there is a box to turn them back on');
});
test('the game is out of reach while either parent is paused, on older phones too, and comes back untouched',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),g=(m,p,b)=>api(env,m,'/g/'+h.hid+p,b,h.ek),put=r=>api(env,'PUT','/h/'+h.hid,{data:data(r)},h.ek);await g('PUT','',{role:'dad',sex:'girl'});await put({p:5});assert.equal((await g('GET',''))[0],404);assert.equal((await g('POST','/send',{role:'dad',who:'partner'}))[0],404);
  await put({p:5,d:5});assert.equal((await g('POST','/send',{role:'dad',who:'partner'}))[0],404,'mom is still paused, so nothing is sent to her');await put({p:5,m:5,d:5});assert.equal((await g('GET',''))[1].set,1);
});
test('an older phone that does not know about pausing cannot switch it off, and households that never pause are stored as before',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data());let j=(await api(env,'PUT','/h/'+h.hid,{data:data()},h.ek))[1];assert.deepEqual(j,{rev:2});assert.deepEqual(Object.keys(stored(env,h).data.meta),['due','src','u']);
  await api(env,'PUT','/h/'+h.hid,{data:data({p:5})},h.ek);const old=data();old.meta.u=99;old.A.push({id:3,n:'Added on the old phone',d:iso(inDays(3)),u:1});await api(env,'PUT','/h/'+h.hid,{data:old},h.ek);j=(await api(env,'GET','/h/'+h.hid,null,h.ek))[1].data;assert.deepEqual([j.meta.rest,j.meta.u,j.A.length],[{p:5,m:0,d:0,f:0},99,2]);
  const m=phone('mom',env,h);await tick(500);assert.ok(paused(m));const rev=stored(env,h).rev;await sync(m);assert.equal(stored(env,h).rev,rev,'nothing left to save, so it settles');
  for(const bad of [1,'x',null,{p:'no'},{p:-4}]){const b=data();b.meta.rest=bad;const k=await createHousehold(env,{...b,inv:[]});assert.ok(k.hid);assert.ok(!('rest' in stored(env,k).data.meta))}
});
test('with an older server the phone still pauses, says the rest may still be on, and nothing breaks',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),strip=w=>{const real=w.fetch;w.fetch=async(u,i)=>{if(i&&i.method==='PUT'&&/\/h\//.test(u)){const b=JSON.parse(i.body);delete b.data.meta.rest;i={...i,body:JSON.stringify(b)}}return real(u,i)}};
  const m=phone('mom',env,h,{pre:strip});await tick(400);flip(m);await tick(400);assert.ok(paused(m));await sync(m);assert.ok(paused(m));assert.equal(m.q('#qst').textContent,REST.offline);assert.deepEqual(m.errs,[]);
});
test('deleting the shared copy while paused leaves this phone paused and closes the links',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);flip(m);await tick(400);btn(m,'Turn off and delete shared data').click();await tick(300);assert.ok(paused(m));assert.equal(env.BLOOM.m.size,0);assert.equal((await view(env,T1))[0],404);
  await sync(d);assert.match(d.q('#syncst').textContent,/has ended/);assert.deepEqual(m.errs,[]);assert.deepEqual(d.errs,[]);
});
test('households whose family pages are paused are left out of the active link totals',async()=>{
  const env={BLOOM:new KV(),COUNTS_KEY:'k'},h=await createHousehold(env,data()),now=async()=>Object.values((await api(env,'GET','/counts?key=k'))[1].rightNow),put=r=>api(env,'PUT','/h/'+h.hid,{data:data(r)},h.ek);assert.deepEqual(await now(),[2,1]);await put({p:5,m:5,d:5});assert.deepEqual(await now(),[0,0]);await put({p:5,f:5});assert.deepEqual(await now(),[2,1]);
});
test('two weeks after the due date the countdown ends quietly, for parents and family, even if nobody pressed anything',async()=>{
  const late=(who,n,o)=>open(who,{pk:pks[who],offDays:n,...o});for(const who of ['mom','dad']){
    const soon=late(who,-13);assert.match(soon.q('#pill').textContent,/13 days past due/);const p=late(who,-14,{pre:w=>w.localStorage.setItem(pks[who]+'-seen','20')});assert.equal(p.q('#pg-j h1').textContent,REST.lateTitle);assert.equal(p.q('#pill'),null);assert.ok(p.q('#pg-j').textContent.includes(REST.late));assert.doesNotMatch(p.q('#pg-j').textContent,/moment now|past due|to go\b/);assert.ok(p.q('#qopen'),'pausing still works');
    btn(p,REST.lookBack).click();assert.equal(p.q('#wk').textContent,'Week 40');assert.equal(p.q('#pill').textContent,'A look back');assert.equal(p.q('#sub').textContent,'Trimester 3');assert.equal(p.q('#celeb').textContent,'','no confetti');p.q('#prev').click();assert.equal(p.q('#wk').textContent,'Week 39');assert.deepEqual(p.errs,[]);}
  const env={BLOOM:new KV()},x=data();x.meta.due=iso(inDays(-16));const h=await createHousehold(env,x);assert.deepEqual(await view(env,T1),[200,{rest:1}]);const m=phone('mom',env,h,{offDays:-16});await tick(400);assert.equal(m.q('#ihint').textContent,REST.familyState);assert.equal(btn(m,REST.familyOn),undefined);
  const old=open('family',{api:true,env,url:'https://x.test/family/?t='+T1,pre:w=>{w.fetch=async()=>new Response(JSON.stringify({name:'Sue',role:'Friend',due:iso(inDays(-14)),sh:{}}))}});await tick(200);assert.ok(old.q('#app').textContent.startsWith(REST.restTitle),'also with a server that still sends the date');
});
test('a pause that arrives while the baby or the blanket is open closes it',async()=>{
  for(const [open1,box] of [['#baby','#look'],['#allb','#bk']]){
    const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);
    d.q(open1).click();assert.ok(d.q(box));flip(m);await tick(400);await sync(d);assert.ok(paused(d));assert.equal(d.q(box),null);assert.equal(d.w.document.body.style.overflow,'');assert.deepEqual(d.errs,[]);
  }
});
