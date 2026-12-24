// Pause Bloom. The point of most of these: once it's on, nothing about weeks or baby reaches anyone in the household, and nobody is told why.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'fs';import path from 'path';
import {open,btn,KV,worker,tick,createHousehold,view,fakeSubscription,pushCatcher,iso,inDays,root,site} from './helpers.mjs';
const REST=Object.fromEntries(fs.readFileSync(path.join(root,'src/messages/paused.txt'),'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#')).map(l=>l.split(' | ')));
const T1='G'.repeat(22),T2='H'.repeat(22),data=()=>({meta:{due:iso(inDays(151)),src:'IVF, Day 5 transfer on Jan 1, 2027',u:9},A:[{id:1,n:'Follow-up',d:iso(inDays(2)),t:'10:30',u:1}],P:[{id:7,role:'OB/GYN',name:'Dr. Rivera',u:1}],C:[{id:9,name:'Valley Women’s Health',u:1}],inv:[{id:1,name:'Grandma Sue',role:'Grandparent',tok:T1,sh:{a:1,t:1,c:1},u:1},{id:2,name:'Aunt Jo',role:'Friend',tok:T2,sh:{},u:1}]});
const pks={mom:'bloom',dad:'bloomdad'},phone=(who,env,h,o={})=>open(who,{pk:pks[who],offDays:151,api:true,env,...o,pre:w=>{if(h)w.localStorage.setItem(pks[who]+'-hh',JSON.stringify(h));if(o.pre)o.pre(w)}});
const api=async(env,m,p,body,ek)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:ek?{'x-ek':ek}:{},body:body?JSON.stringify(body):undefined}),env);return[r.status,await r.json()]};
const pause=p=>{p.q('#qopen').click();p.q('#qgo').click()},paused=p=>p.q('#pg-j h1').textContent===REST.noteTitle;
const WORDS=/week|trimester|milestone|fruit|size of|kick|baby|mama|\bdad\b|boy|girl|due |to go\b|congrat|surprise|ultrasound|anatomy/i,EMOJI=/\p{Extended_Pictographic}/u;
const words=p=>{const c=p.d.body.cloneNode(true);c.querySelectorAll('script,style').forEach(x=>x.remove());c.querySelectorAll('[placeholder],[aria-label]').forEach(x=>c.append(' '+(x.getAttribute('placeholder')||'')+' '+(x.getAttribute('aria-label')||'')));return c.textContent};

test('the wording gives no reason, and has no exclamation marks, emoji, verses or em dashes',()=>{
  const all=Object.values(REST).join(' ');assert.doesNotMatch(all,/loss|miscarr|sorry|grie|heaven|angel|\d+:\d+|[!—]/i);assert.doesNotMatch(all,EMOJI);assert.equal(REST.family,'This page is resting for now.');
  assert.ok(REST.sheet.split('. ').length<=3,'two or three sentences');assert.doesNotMatch(REST.sheet+REST.link,/\?/,'asks nothing');
  const src=fs.readFileSync(path.join(root,'src/messages/paused.txt'),'utf8');assert.match(src,/pastor and the founder should both approve/);
  for(const p of ['mom','dad','family'])assert.doesNotMatch(fs.readFileSync(path.join(site(),p,'index.html'),'utf8'),/loss mode|gentle mode/i);
});
for(const who of ['mom','dad'])test(`${who}: a quiet link by the due date opens a short sheet with one button and a way back`,()=>{
  const p=open(who,{pk:pks[who],offDays:151});assert.equal(p.q('.card.due').nextElementSibling.id,'qopen');assert.equal(p.q('#qopen').textContent,'Pause Bloom');assert.ok(!p.q('#s-q').classList.contains('show'));
  p.q('#qopen').click();assert.ok(p.q('#s-q').classList.contains('show'));assert.ok(p.q('#s-q').textContent.includes(REST.sheet));assert.equal(p.qa('#s-q .btn').length,1);assert.equal(p.qa('#s-q input,#s-q select').length,0);
  p.q('#s-q .link[data-close]').click();assert.ok(!p.q('#s-q').classList.contains('show'));assert.ok(!paused(p));assert.equal(p.q('#wk').textContent,'Week 18');assert.equal(p.w.localStorage.getItem(pks[who]+'-rest'),null,'looking changes nothing');
});
for(const who of ['mom','dad'])test(`${who}: while paused nothing about weeks or baby is on the page, and the practical parts still work`,async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),p=phone(who,env,h,{offDays:70});await tick(400);assert.ok(p.q('#kcard'));pause(p);await tick(400);
  assert.ok(paused(p));for(const s of ['.hero','#stage','#prod','#baby','#dev','#mom','#refl','#pill','#celeb','#nudge','#gift','#gcard','#s-g','#kcard','#kick','#nw','#chips','#dueline','#chg','#next'])assert.equal(p.q(s),null,s);
  const t=words(p);assert.doesNotMatch(t,WORDS,'found '+(t.match(WORDS)||[])[0]);assert.doesNotMatch(t,EMOJI);assert.equal(p.d.title,'Bloom');assert.doesNotMatch(p.q('#ticon').innerHTML,/bgr/,'no baby on the tab');
  assert.match(p.q('#alist').textContent,/Follow-up/);assert.match(p.q('#plist').textContent,/Dr\. Rivera/);assert.match(p.q('#clist').textContent,/Valley Women/);assert.deepEqual(p.qa('#syncb button').map(b=>b.textContent),['Send partner code','Sync now','Turn off and delete shared data']);assert.equal(p.qa('#ilist .ai').length,2);assert.ok(p.q('#ilist').textContent.includes(REST.sees));
  p.q('#aopen').click();p.q('#at').value='Call back';p.q('#ad').value=iso(inDays(9));p.q('#aadd').click();assert.match(p.q('#alist').textContent,/Call back/);p.q('[data-t=m]').click();p.q('[data-t=a]').click();assert.deepEqual(p.errs,[]);
});
test('it reaches the other phone, and either parent can turn it back on without any fuss',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);pause(m);await tick(400);assert.equal(m.q('#qst').textContent,'','the server has it');
  assert.ok(!paused(d));btn(d,'Sync now').click();await tick(500);assert.ok(paused(d));
  const again=open('dad',{api:true,env,pre:w=>{for(const k of Object.keys(d.w.localStorage))w.localStorage.setItem(k,d.w.localStorage.getItem(k))}});assert.ok(paused(again),'and stays that way when reopened, before any sync');
  // milestones passed in the meantime don't set off a celebration
  d.w.localStorage.setItem('bloomdad-due',iso(inDays(83)));d.w.localStorage.setItem('bloomdad-metau',String(Date.now()));
  assert.equal(d.q('#qopen').textContent,'Turn Bloom back on');d.q('#qopen').click();assert.ok(d.q('#s-q').textContent.includes(REST.backSheet));d.q('#qgo').click();await tick(400);
  assert.ok(!paused(d));assert.match(d.q('#wk').textContent,/^Week/);assert.equal(d.q('#celeb').textContent,'');assert.equal(d.qa('#conf span').length,0);
  btn(m,'Sync now').click();await tick(500);assert.ok(!paused(m));assert.equal(m.q('#celeb').textContent,'');assert.match(m.d.title,/pregnancy journey/);assert.deepEqual(m.errs,[]);assert.deepEqual(d.errs,[]);
});
test('a new due date from the other phone cannot undo a pause, and the last switch wins even if a clock is wrong',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);pause(m);await tick(400);
  d.w.localStorage.setItem('bloomdad-due',iso(inDays(150)));d.w.localStorage.setItem('bloomdad-metau',String(Date.now()+5000));btn(d,'Sync now').click();await tick(500);assert.ok(paused(d));btn(m,'Sync now').click();await tick(500);assert.ok(paused(m));assert.equal(m.w.localStorage.getItem('bloom-due'),iso(inDays(150)));
  const rec=JSON.parse(env.BLOOM.m.get('h:'+h.hid));rec.data.meta.ru=Date.now()+36e5;env.BLOOM.m.set('h:'+h.hid,JSON.stringify(rec));btn(d,'Sync now').click();await tick(400);
  pause(d);await tick(400);assert.ok(!paused(d));btn(m,'Sync now').click();await tick(500);assert.ok(!paused(m),'mom’s clock was an hour ahead');
});
test('joining a paused household starts paused',async()=>{
  const env={BLOOM:new KV()},x=data();x.meta.rest=1;x.meta.ru=5;const h=await createHousehold(env,x),d=open('dad',{api:true,env});await tick(100);d.q('#sjoin').click();d.q('#sjc').value=`BLOOM1.${h.hid}.${h.ek}`;d.q('#sjgo').click();await tick(400);assert.ok(paused(d));assert.deepEqual(d.errs,[]);
});
test('with no signal it pauses this phone at once, says the rest is still to come, and finishes when the signal is back',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h);await tick(400);const real=m.w.fetch;m.w.fetch=()=>Promise.reject(new Error('offline'));pause(m);await tick(300);
  assert.ok(paused(m));assert.equal(m.q('#qst').textContent,REST.waiting);m.w.fetch=real;m.w.dispatchEvent(new m.w.Event('online'));await tick(400);assert.equal(m.q('#qst').textContent,'');assert.deepEqual((await view(env,T1))[1],{rest:1});
  const alone=open('mom',{pk:'bloom',offDays:151,api:true,env});await tick(200);pause(alone);await tick(200);assert.ok(paused(alone));assert.equal(alone.q('#qst').textContent,'','nothing to wait for when sharing is off');assert.deepEqual(alone.errs,[]);
});
test('family links get a page that is only resting: no reason, no name, no weeks, no game',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data());await api(env,'PUT','/g/'+h.hid,{role:'dad',sex:'girl'},h.ek);await api(env,'POST','/g/'+h.hid+'/send',{role:'dad',who:'partner',known:1},h.ek);await api(env,'POST','/g/'+h.hid+'/send',{role:'dad',ids:['1']},h.ek);
  const f=open('family',{api:true,env,url:'https://x.test/family/?t='+T1,pre:w=>Object.defineProperty(w.document,'hidden',{value:false})});await tick(300);assert.ok(f.q('.gift'));assert.equal(f.q('#wk').textContent,'Week 18');
  const x=data();x.meta.rest=1;x.meta.ru=20;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);assert.deepEqual(await view(env,T1),[200,{rest:1}],'the server sends nothing else');assert.equal((await api(env,'POST','/v/'+T1+'/answer',{}))[0],403,'and no answer to a game left open');
  f.d.dispatchEvent(new f.w.Event('visibilitychange'));await tick(300);assert.equal(f.q('#app').textContent,'Bloom'+REST.family);assert.equal(f.q('#stage'),null);assert.deepEqual(JSON.parse(f.w.localStorage.getItem('bloomfam-cache')),{rest:1},'the saved copy with weeks in it is gone');assert.equal(f.w.localStorage.getItem('bloomfam-tok'),T1,'the link still works later');
  const off=open('family',{api:true,env,url:'https://x.test/family/?t='+T1,pre:w=>{w.localStorage.setItem('bloomfam-cache','{"rest":1}');w.fetch=()=>Promise.reject(new Error('offline'))}});await tick(200);assert.equal(off.q('#app').textContent,'Bloom'+REST.family);
  x.meta.rest=0;x.meta.ru=30;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);f.d.dispatchEvent(new f.w.Event('visibilitychange'));await tick(300);assert.equal(f.q('#wk').textContent,'Week 18');assert.equal(f.q('#celeb').textContent,'');assert.deepEqual(f.errs,[]);assert.deepEqual(off.errs,[]);
});
test('a closed link asks nothing of the parents',async()=>{
  const env={BLOOM:new KV()},f=open('family',{api:true,env,url:'https://x.test/family/?t='+'Z'.repeat(22)});await tick(300);assert.equal(f.q('#app').textContent,'Bloom'+REST.closed);assert.doesNotMatch(f.q('#app').textContent,/ask|parents|baby/i);
  assert.doesNotMatch(fs.readFileSync(path.join(site(),'family/index.html'),'utf8'),/ask the baby/);
});
test('no weekly notices for either parent while paused, none saved up for later, and appointment reminders carry on',async()=>{
  const env={BLOOM:new KV()},x=data();x.meta={due:'2027-04-21',src:'',u:1,rest:1,ru:5};x.A=[{id:1,n:'Follow-up',d:'2026-12-03',t:'14:30',u:1}];const h=await createHousehold(env,x),subs=[await fakeSubscription(),await fakeSubscription()]; // week 20 starts on Dec 2, 2026
  for(const[i,role]of['mom','dad'].entries())await api(env,'PUT','/n/'+h.hid,{sub:{endpoint:subs[i].endpoint,keys:subs[i].keys},role,tz:'America/Phoenix',prefs:{w:1,a:1},cw:18},h.ek);
  const at=async when=>{env.TEST_NOW=String(+new Date(when));const c=pushCatcher();try{await new Promise((res,rej)=>worker.scheduled({},env,{waitUntil:p=>p.then(res,rej)}))}finally{c.restore()}return c.sent.map(s=>subs.find(f=>f.endpoint===s.url).decrypt(s.body).title)};
  assert.deepEqual(await at('2026-12-02T10:00:00-07:00'),[]);assert.deepEqual(await at('2026-12-02T17:10:00-07:00'),['Tomorrow: Follow-up','Tomorrow: Follow-up']);
  const c=pushCatcher();try{await api(env,'POST','/n/'+h.hid+'/test',{endpoint:subs[0].endpoint},h.ek)}finally{c.restore()}assert.doesNotMatch(subs[0].decrypt(c.sent[0].body).title,EMOJI);
  x.meta.rest=0;x.meta.ru=6;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);assert.deepEqual(await at('2026-12-03T10:00:00-07:00'),[],'turning it back on does not set off a notice');assert.equal((await at('2026-12-09T10:00:00-07:00')).length,2,'the next new week does');
});
test('the game is out of reach while paused, on older phones too, and comes back untouched',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data());await api(env,'PUT','/g/'+h.hid,{role:'dad',sex:'girl'},h.ek);const x=data();x.meta.rest=1;x.meta.ru=5;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);
  assert.equal((await api(env,'GET','/g/'+h.hid,null,h.ek))[0],404);assert.equal((await api(env,'POST','/g/'+h.hid+'/send',{role:'dad',who:'partner'},h.ek))[0],404);x.meta.rest=0;x.meta.ru=6;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);assert.equal((await api(env,'GET','/g/'+h.hid,null,h.ek))[1].set,1);
});
test('an older phone that does not know about pausing cannot switch it off, and households that never pause are stored as before',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data());let j=(await api(env,'PUT','/h/'+h.hid,{data:data()},h.ek))[1];assert.deepEqual(j,{rev:2});assert.deepEqual(Object.keys(JSON.parse(env.BLOOM.m.get('h:'+h.hid)).data.meta),['due','src','u']);
  const x=data();x.meta.rest=1;x.meta.ru=5;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);const old=data();old.meta.u=99;old.A.push({id:3,n:'Added on the old phone',d:iso(inDays(3)),u:1});await api(env,'PUT','/h/'+h.hid,{data:old},h.ek);
  j=(await api(env,'GET','/h/'+h.hid,null,h.ek))[1].data;assert.deepEqual([j.meta.rest,j.meta.ru,j.meta.u,j.A.length],[1,5,99,2]);
  const m=phone('mom',env,h);await tick(500);assert.ok(paused(m));const rev=JSON.parse(env.BLOOM.m.get('h:'+h.hid)).rev;btn(m,'Sync now').click();await tick(300);assert.equal(JSON.parse(env.BLOOM.m.get('h:'+h.hid)).rev,rev,'nothing left to save, so it settles');
});
test('with an older server the phone still pauses, says the others have not, and nothing breaks',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),strip=w=>{const real=w.fetch;w.fetch=async(u,i)=>{if(i&&i.method==='PUT'&&/\/h\//.test(u)){const b=JSON.parse(i.body);delete b.data.meta.rest;delete b.data.meta.ru;i={...i,body:JSON.stringify(b)}}return real(u,i)}};
  const m=phone('mom',env,h,{pre:strip});await tick(400);pause(m);await tick(400);assert.ok(paused(m));btn(m,'Sync now').click();await tick(400);assert.ok(paused(m));assert.equal(m.q('#qst').textContent,REST.waiting);assert.deepEqual(m.errs,[]);
});
test('deleting the shared copy while paused leaves this phone paused and closes the links',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,data()),m=phone('mom',env,h),d=phone('dad',env,h);await tick(400);pause(m);await tick(400);btn(m,'Turn off and delete shared data').click();await tick(300);assert.ok(paused(m));assert.equal(env.BLOOM.m.size,0);assert.equal((await view(env,T1))[0],404);
  btn(d,'Sync now').click();await tick(300);assert.match(d.q('#syncst').textContent,/has ended/);assert.deepEqual(m.errs,[]);assert.deepEqual(d.errs,[]);
});
test('paused households are left out of the active family link totals',async()=>{
  const env={BLOOM:new KV(),COUNTS_KEY:'k'},h=await createHousehold(env,data()),now=async()=>Object.values((await api(env,'GET','/counts?key=k'))[1].rightNow);assert.deepEqual(await now(),[2,1]);const x=data();x.meta.rest=1;x.meta.ru=5;await api(env,'PUT','/h/'+h.hid,{data:x},h.ek);assert.deepEqual(await now(),[0,0]);
});
