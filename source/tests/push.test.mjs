import test from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'crypto';import fs from 'fs';import path from 'path';
import {root,worker,KV,iso,inDays,fakeSubscription,pushCatcher} from './helpers.mjs';
const call=async(env,m,p,body,ek)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:{'content-type':'application/json',...(ek?{'x-ek':ek}:{})},body:body?JSON.stringify(body):undefined}),env);return[r.status,await r.json()]};
const household=async(env,data)=>(await call(env,'POST','/h',{data}))[1];
const base=(due,A=[])=>({meta:{due,src:'IVF',u:1},A,P:[{id:7,role:'OB/GYN',name:'Dr. Rivera',c:'9',u:1}],C:[{id:9,name:'Valley Women’s Health',addr:'123 Main',u:1}],inv:[]});
// Runs the hourly job as if it were the given moment.
const runAt=async(env,when)=>{env.TEST_NOW=String(+when);await new Promise((res,rej)=>worker.scheduled({},env,{waitUntil:p=>p.then(res,rej)}))};
// A due date that puts the phone at exactly the start of week `w` on local date `d` (YYYY-MM-DD).
const dueFor=(d,w)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))+(280-7*w)*864e5).toISOString().slice(0,10);

test('the Worker creates one notification key and keeps it',async()=>{
  const env={BLOOM:new KV()},[s1,a]=await call(env,'GET','/k'),[,b]=await call(env,'GET','/k');
  assert.equal(s1,200);assert.equal(a.key,b.key);assert.equal(Buffer.from(a.key,'base64url').length,65);assert.ok(env.BLOOM.m.has('cfg:vapid'));
});

test('subscriptions need the household key and a real push service address',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base('2027-04-14')),sub=await fakeSubscription();
  assert.equal((await call(env,'PUT','/n/'+hid,{sub},'wrong'))[0],403);
  assert.equal((await call(env,'PUT','/n/nope',{sub},ek))[0],404);
  const evil=await fakeSubscription('evil.example.com');assert.equal((await call(env,'PUT','/n/'+hid,{sub:evil},ek))[0],400,'only real push services are accepted');
  assert.equal((await call(env,'PUT','/n/'+hid,{sub:{endpoint:sub.endpoint,keys:{p256dh:'short',auth:'x'}}},ek))[0],400);
  const [s,j]=await call(env,'PUT','/n/'+hid,{sub,role:'dad',tz:'America/Phoenix',prefs:{w:1,a:0},cw:18},ek);assert.equal(s,200);assert.equal(j.devices,1);
  const saved=JSON.parse(env.BLOOM.m.get('n:'+hid)).subs[0];assert.equal(saved.role,'dad');assert.equal(saved.tz,'America/Phoenix');assert.deepEqual(saved.prefs,{w:1,a:0,g:0,q:0},'an older page turns on only what it knows');assert.equal(saved.lw,18);
  await call(env,'PUT','/n/'+hid,{sub,role:'dad',tz:'Not/AZone',prefs:{w:0,a:1},cw:30},ek);
  const again=JSON.parse(env.BLOOM.m.get('n:'+hid)).subs;assert.equal(again.length,1,'same phone updates instead of duplicating');assert.equal(again[0].tz,'UTC');assert.equal(again[0].lw,18,'re-registering keeps its notification history');
  for(let i=0;i<5;i++)await call(env,'PUT','/n/'+hid,{sub:await fakeSubscription()},ek);
  assert.equal((await call(env,'PUT','/n/'+hid,{sub:await fakeSubscription()},ek))[0],409,'at most 6 devices per household');
});

test('a test push is properly encrypted and signed, and decrypts to the right message',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base('2027-04-14')),sub=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub,role:'mom',tz:'America/Phoenix',prefs:{w:1,a:1},cw:18},ek);
  const c=pushCatcher();try{
    const [s,j]=await call(env,'POST','/n/'+hid+'/test',{endpoint:sub.endpoint},ek);assert.equal(s,200);assert.equal(j.sent,1);
    const p=c.sent[0];assert.equal(p.url,sub.endpoint);assert.equal(p.headers['Content-Encoding'],'aes128gcm');assert.ok(+p.headers.TTL>0);
    assert.deepEqual(sub.decrypt(p.body),{title:'Knit Together test 🎉',body:'Notifications are working on this phone.',tag:'test'});
    // VAPID: a valid ES256 token for this push service, signed by the key the app was given
    const m=p.headers.Authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);assert.ok(m,'vapid header shape');
    const [,h,b,sig,k]=m,{key}=(await call(env,'GET','/k'))[1];assert.equal(k,key);
    const claims=JSON.parse(Buffer.from(b,'base64url'));assert.equal(claims.aud,'https://web.push.apple.com');assert.ok(claims.exp>Date.now()/1000&&claims.exp<Date.now()/1000+86400);assert.match(claims.sub,/^https:|^mailto:/);
    const pk=await webcrypto.subtle.importKey('raw',Buffer.from(key,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    assert.ok(await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pk,Buffer.from(sig,'base64url'),new TextEncoder().encode(h+'.'+b)),'signature verifies');
  }finally{c.restore()}
});

test('weekly notice: once per new week, not before 9am local time, worded for mom or dad',async()=>{
  const env={BLOOM:new KV()},d='2026-12-02',{hid,ek}=await household(env,base(dueFor(d,20)));
  const mom=await fakeSubscription(),dad=await fakeSubscription('fcm.googleapis.com');
  await call(env,'PUT','/n/'+hid,{sub:mom,role:'mom',tz:'America/Phoenix',prefs:{w:1,a:1},cw:19},ek);
  await call(env,'PUT','/n/'+hid,{sub:dad,role:'dad',tz:'America/Phoenix',prefs:{w:1,a:1},cw:19},ek);
  const c=pushCatcher();try{
    await runAt(env,new Date('2026-12-02T08:30:00-07:00'));assert.equal(c.sent.length,0,'too early in Phoenix');
    await runAt(env,new Date('2026-12-02T09:05:00-07:00'));assert.equal(c.sent.length,2);
    const m=mom.decrypt(c.sent.find(x=>x.url===mom.endpoint).body),dd=dad.decrypt(c.sent.find(x=>x.url===dad.endpoint).body);
    assert.equal(m.title,'Week 20 just unlocked 🌸');assert.match(m.body,/size of a cucumber\. Milestone: Halfway! Tap/);assert.equal(dd.title,'Week 20 is here 💙');assert.match(dd.body,/how you can help/);
    await runAt(env,new Date('2026-12-02T10:05:00-07:00'));await runAt(env,new Date('2026-12-05T10:05:00-07:00'));assert.equal(c.sent.length,2,'no repeats within the week');
    await runAt(env,new Date('2026-12-09T09:30:00-07:00'));assert.equal(c.sent.length,4);assert.equal(mom.decrypt(c.sent[2].body).title.startsWith('Week 21'),true);
  }finally{c.restore()}
});

test('no notice for the week you were already in when you turned them on, and the weekly switch is respected',async()=>{
  const env={BLOOM:new KV()},d='2026-12-02',{hid,ek}=await household(env,base(dueFor(d,20)));
  const a=await fakeSubscription(),b=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:a,tz:'America/Phoenix',prefs:{w:1,a:1},cw:20},ek);await call(env,'PUT','/n/'+hid,{sub:b,tz:'America/Phoenix',prefs:{w:0,a:1},cw:19},ek);
  const c=pushCatcher();try{await runAt(env,new Date('2026-12-02T12:00:00-07:00'));assert.equal(c.sent.length,0)}finally{c.restore()}
});

test('appointment reminder: the evening before, once, with time, provider and clinic; skips deleted ones',async()=>{
  const env={BLOOM:new KV()},A=[{id:1,n:'Anatomy scan',d:'2026-12-03',t:'14:30',p:'7',c:'9',u:1},{id:2,n:'Cancelled',d:'2026-12-03',t:'09:00',del:true,u:2},{id:3,n:'Glucose test',d:'2026-12-10',u:1}];
  const {hid,ek}=await household(env,base(dueFor('2026-12-02',20),A)),s=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:s,tz:'America/Phoenix',prefs:{w:0,a:1},cw:20},ek);
  const c=pushCatcher();try{
    await runAt(env,new Date('2026-12-02T16:30:00-07:00'));assert.equal(c.sent.length,0,'before 5pm');
    await runAt(env,new Date('2026-12-02T17:10:00-07:00'));assert.equal(c.sent.length,1);
    assert.deepEqual(s.decrypt(c.sent[0].body),{title:'Tomorrow: Anatomy scan',body:'2:30 PM with Dr. Rivera at Valley Women’s Health',tag:'appt-1'});
    await runAt(env,new Date('2026-12-02T18:10:00-07:00'));assert.equal(c.sent.length,1,'only once');
  }finally{c.restore()}
});

test('time zones: the same moment is morning in Phoenix but already the next day in Sydney',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base(dueFor('2026-12-02',20))),az=await fakeSubscription(),au=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:az,tz:'America/Phoenix',prefs:{w:1,a:0},cw:19},ek);await call(env,'PUT','/n/'+hid,{sub:au,tz:'Australia/Sydney',prefs:{w:1,a:0},cw:19},ek);
  const c=pushCatcher();try{
    await runAt(env,new Date('2026-12-01T16:00:00-07:00'));assert.deepEqual(c.sent.map(x=>x.url),[au.endpoint],'Sydney is already Dec 2, 10am');
    await runAt(env,new Date('2026-12-02T09:00:00-07:00'));assert.equal(c.sent.length,2);assert.equal(c.sent[1].url,az.endpoint);
  }finally{c.restore()}
});

test('phones that unsubscribed are cleaned up; turning sharing off removes notifications too',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base(dueFor('2026-12-02',20))),gone=await fakeSubscription(),ok=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:gone,tz:'UTC',prefs:{w:1,a:1},cw:19},ek);await call(env,'PUT','/n/'+hid,{sub:ok,tz:'UTC',prefs:{w:1,a:1},cw:19},ek);
  const c=pushCatcher(u=>u===gone.endpoint?410:201);try{await runAt(env,new Date('2026-12-02T12:00:00Z'))}finally{c.restore()}
  assert.deepEqual(JSON.parse(env.BLOOM.m.get('n:'+hid)).subs.map(s=>s.endpoint),[ok.endpoint]);
  assert.equal((await call(env,'DELETE','/n/'+hid,{endpoint:ok.endpoint},ek))[0],200);assert.ok(!env.BLOOM.m.has('n:'+hid),'last phone removed');
  await call(env,'PUT','/n/'+hid,{sub:ok,tz:'UTC'},ek);assert.equal((await call(env,'DELETE','/h/'+hid,null,ek))[0],200);assert.ok(!env.BLOOM.m.has('n:'+hid),'household delete wipes notifications');
});

test('a push service hiccup does not stop other phones or lose the week',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base(dueFor('2026-12-02',20))),flaky=await fakeSubscription(),ok=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:flaky,tz:'UTC',prefs:{w:1,a:0},cw:19},ek);await call(env,'PUT','/n/'+hid,{sub:ok,tz:'UTC',prefs:{w:1,a:0},cw:19},ek);
  let c=pushCatcher(u=>u===flaky.endpoint?503:201);try{await runAt(env,new Date('2026-12-02T12:00:00Z'))}finally{c.restore()}
  assert.equal(c.sent.length,2);c=pushCatcher();try{await runAt(env,new Date('2026-12-02T13:00:00Z'))}finally{c.restore()}
  assert.deepEqual(c.sent.map(x=>x.url),[flaky.endpoint],'retried next hour, and only for the phone that missed it');
});

test('the weekly notice reads as good English in every week, for mom and dad',async()=>{
  const lines=f=>fs.readFileSync(path.join(root,'src/data',f),'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#')).map(l=>l.split(' | '));
  const fruit=Object.fromEntries(lines('produce.txt').map(r=>[r[0],r])),ms=Object.fromEntries(lines('milestones.txt').map(r=>[r[0],r[1]]));
  const env={BLOOM:new KV()},start='2026-06-03',{hid,ek}=await household(env,base(dueFor(start,3))),mom=await fakeSubscription(),dad=await fakeSubscription();
  await call(env,'PUT','/n/'+hid,{sub:mom,role:'mom',tz:'America/Phoenix',prefs:{w:1,a:0},cw:2},ek);await call(env,'PUT','/n/'+hid,{sub:dad,role:'dad',tz:'America/Phoenix',prefs:{w:1,a:0},cw:2},ek);
  const c=pushCatcher(),said={};try{for(let w=3;w<=40;w++){c.sent.length=0;await runAt(env,new Date(+new Date(start+'T10:00:00-07:00')+(w-3)*6048e5));
    assert.equal(c.sent.length,2,'week '+w);
    for(const[sub,title,end]of[[mom,`Week ${w} just unlocked 🌸`,'Tap to see what’s new.'],[dad,`Week ${w} is here 💙`,'Tap to see how you can help this week.']]){
      const m=sub.decrypt(c.sent.find(x=>x.url===sub.endpoint).body),name=fruit[w][1];assert.equal(m.title,title);
      const phrase=m.body.match(/^Baby is about the size of ((an?|a head of) [\w ]+)\. (Milestone: ([^.!]+)([.!]) )?(Tap .+)$/);assert.ok(phrase,m.body);
      assert.ok(phrase[1].endsWith(' '+name),m.body);assert.equal(phrase[2]==='an',/^[aeiou]/i.test(name),m.body);assert.equal(phrase[6],end);
      assert.equal(phrase[4]?phrase[4]+phrase[5].replace('.',''):undefined,ms[w],m.body);assert.doesNotMatch(m.body,/undefined|\ba an?\b|[.!?]{2}|  /);said[w]=phrase[1]}
  }}finally{c.restore()}
  assert.deepEqual([15,16,21,22,23,24,27,39].map(w=>said[w]),['an apple','an avocado','an ear of corn','a head of romaine lettuce','an eggplant','a bunch of broccoli','a bunch of bananas','a Hubbard squash']);
});

test('the week is spread out: the new week, something growing on day four, a quiet word on day six, each once and only if wanted',async()=>{
  const XP=JSON.parse(fs.readFileSync(path.join(root,'src/data/explore.json'),'utf8')),env={BLOOM:new KV()},{hid,ek}=await household(env,base(dueFor('2026-12-02',20))),P=[];
  for(const[role,prefs]of[['mom',{w:1,a:1,g:1,q:1}],['dad',{w:0,a:1,g:0,q:1}],['mom',{w:1,a:1}]]){const s=await fakeSubscription();P.push(s);env.TEST_NOW=String(+new Date('2026-12-01T12:00:00-07:00'));await call(env,'PUT','/n/'+hid,{sub:s,role,tz:'America/Phoenix',prefs,cw:19},ek)}
  const seen=[[],[],[]],c=pushCatcher();try{for(let h=0;h<24*14;h++){const t=new Date(+new Date('2026-12-01T12:05:00-07:00')+h*36e5),n=c.sent.length;await runAt(env,t);for(const x of c.sent.slice(n)){const i=P.findIndex(s=>s.endpoint===x.url),m=P[i].decrypt(x.body);seen[i].push(new Date(+t-7*36e5).toISOString().slice(5,13)+' '+m.title);assert.doesNotMatch(JSON.stringify(m),/\b(boy|girl|he|she|his|her)\b/i)}}}finally{c.restore()}
  const g=w=>(XP.find(i=>i.week===w&&i.lead)||XP.find(i=>i.week===w)).title;
  assert.deepEqual(seen[0],['12-02T09 Week 20 just unlocked 🌸','12-05T09 New this week: '+g(20),'12-07T09 A quiet word for you','12-09T09 Week 21 just unlocked 🌸','12-12T09 New this week: '+g(21),'12-14T09 A quiet word for you']);
  assert.deepEqual(seen[1],['12-07T09 A quiet word for you','12-14T09 A quiet word for you']);assert.deepEqual(seen[2],['12-02T09 Week 20 just unlocked 🌸','12-09T09 Week 21 just unlocked 🌸']);
});
test('spread-out notices: none for a part that already began when they’re turned on, and none past the end of week 40',async()=>{
  const env={BLOOM:new KV()},{hid,ek}=await household(env,base(dueFor('2026-12-02',20))),s=await fakeSubscription(),put=(prefs,when)=>{env.TEST_NOW=String(+new Date(when));return call(env,'PUT','/n/'+hid,{sub:s,role:'mom',tz:'America/Phoenix',prefs,cw:20},ek)};
  const days=async(from,n)=>{const c=pushCatcher(),out=[];try{for(let d=0;d<n;d++)await runAt(env,new Date(+new Date(from)+d*864e5));for(const x of c.sent)out.push(s.decrypt(x.body).tag)}finally{c.restore()}return out};
  await put({w:1,a:1,g:1,q:1},'2026-12-05T08:00:00-07:00');assert.deepEqual(await days('2026-12-05T10:00:00-07:00',1),[],'day four had begun');await put({w:1,a:1,g:0,q:0},'2026-12-05T11:00:00-07:00');
  assert.deepEqual(await days('2026-12-07T10:00:00-07:00',1),[]);await put({w:1,a:1,g:1,q:1},'2026-12-07T11:00:00-07:00');assert.deepEqual(await days('2026-12-07T12:00:00-07:00',3),['week-21']);
  const late=await days('2027-04-21T10:00:00-07:00',14);assert.deepEqual(late,['week-40','grow-40','word-40']);
});
