// Notices for family and friends. The point of most of these: nobody is asked twice, told twice, or told anything while the family pages are quiet,
// and nothing here can get in the way of the parents.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'fs';import path from 'path';
import {open,btn,KV,tick,worker,createHousehold,view,phone,fakeSubscription,pushCatcher,iso,inDays,site} from './helpers.mjs';
const call=async(env,m,p,body,ek)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:ek?{'x-ek':ek}:{},body:body?JSON.stringify(body):undefined}),env);return[r.status,await r.json()]};
class Log extends KV{constructor(){super();this.puts=[];this.fail=()=>false}async put(k,v,o){if(this.fail(k))throw new Error('KV PUT failed: 429');this.puts.push(k);return super.put(k,v,o)}}
const T=n=>'person-'+String(n).padStart(3,'0')+'-abcdefghijkl',A=T(1),B=T(2),person=(n,name='Person '+n)=>({id:n,name,role:'Friend',tok:T(n),sh:{},u:1});
const dueFor=(d,w)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))+(280-7*w)*864e5).toISOString().slice(0,10);
const DUE=dueFor('2026-12-02',12); // week 12 starts on Wednesday, Dec 2, 2026
const home=(o={})=>({meta:{due:o.due||DUE,src:'IVF',u:1,...(o.rest?{rest:o.rest}:{})},A:[],P:[],C:[],inv:o.inv||[person(1,'Grandma Sue Ellery'),person(2,'Aunt Jo')]});
const make=async(o={})=>{const env={BLOOM:new Log(),TEST_NOW:String(+new Date(o.now||'2026-12-01T12:00:00-07:00'))},h=await createHousehold(env,home(o));
  const put=(tok,s,tz='America/Phoenix')=>call(env,'PUT','/v/'+tok+'/push',{sub:{endpoint:s.endpoint,keys:s.keys},tz}),save=x=>call(env,'PUT','/h/'+h.hid,{data:home({...o,...x})},h.ek);
  const kept=k=>JSON.parse(env.BLOOM.m.get(k+':'+h.hid)||'null'),subs=()=>(kept('f')||{subs:[]}).subs;
  return{env,h,put,save,subs,kept}};
// Runs the hourly job at the given moment and returns what was sent.
const runAt=async(env,when,status)=>{env.TEST_NOW=String(+new Date(when));const c=pushCatcher(status);try{await new Promise((res,rej)=>worker.scheduled({},env,{waitUntil:p=>p.then(res,rej)}))}finally{c.restore()}return c.sent};
const urls=l=>l.map(x=>x.url).sort(),HINT=/boy|girl|gender|reveal|surprise|secret|news|answer|guess|\bhe\b|\bshe\b/i;

// ---- the server ----
test('turning notices on needs a live link and a real push address, and at most four phones per person',async()=>{
  const{env,h,put,subs}=await make(),s=await fakeSubscription();
  assert.equal((await put(T(9),s))[0],404);assert.equal((await put(A,await fakeSubscription('evil.example.com')))[0],400);assert.equal((await call(env,'PUT','/v/'+A+'/push',{sub:{endpoint:s.endpoint,keys:{p256dh:'short',auth:'x'}}}))[0],400);assert.equal((await call(env,'PUT','/v/'+A+'/push',{}))[0],400);assert.equal(subs().length,0);
  assert.deepEqual(await put(A,s),[200,{ok:1}],'the answer gives nothing back');for(let i=0;i<3;i++)assert.equal((await put(A,await fakeSubscription()))[0],200);assert.equal((await put(A,await fakeSubscription()))[0],409);assert.equal((await put(B,await fakeSubscription()))[0],200,'someone else still can');
  assert.equal(subs().length,5);assert.ok(!env.BLOOM.m.has('n:'+h.hid),'kept apart from the parents’ phones');assert.equal((await put(A,s,'Not/AZone'))[0],200);assert.equal(subs().length,5);assert.equal(subs().find(x=>x.endpoint===s.endpoint).tz,'UTC');
  const all=JSON.stringify([(await view(env,A))[1],(await call(env,'GET','/n/'+h.hid,null,h.ek))[1],(await call(env,'GET','/h/'+h.hid,null,h.ek))[1]]);for(const x of subs())for(const secret of [x.endpoint,x.id,x.keys.p256dh,x.keys.auth])assert.ok(!all.includes(secret));
  assert.deepEqual((await call(env,'GET','/n/'+h.hid,null,h.ek))[1],{family:['1','2']},'parents learn who, and nothing else');assert.equal((await call(env,'GET','/n/'+h.hid,null,'wrong'))[0],403);
});
test('opening the page again saves nothing, and turning off removes only that phone',async()=>{
  const{env,put,subs,kept}=await make(),s=await fakeSubscription(),o=await fakeSubscription();await put(A,s);await put(B,o);env.BLOOM.puts=[];for(let i=0;i<5;i++)await put(A,s);assert.deepEqual(env.BLOOM.puts,[]);
  await call(env,'DELETE','/v/'+B+'/push',{endpoint:s.endpoint});assert.equal(subs().length,2,'one link can’t turn off another person’s phone');await call(env,'DELETE','/v/'+A+'/push',{endpoint:s.endpoint});assert.deepEqual(subs().map(x=>x.endpoint),[o.endpoint]);
  await call(env,'DELETE','/v/'+B+'/push',{endpoint:o.endpoint});assert.equal(kept('f'),null);
});
test('two people turning notices on in the same second both count',async()=>{const{env,put,subs}=await make();let n=0;env.BLOOM.fail=k=>k.startsWith('f:')&&!n++;assert.equal((await put(A,await fakeSubscription()))[0],200);assert.equal(subs().length,1)});
test('once per new week, from 9am where that phone is, in plain words with no names, dates or health',async()=>{
  const{env,put}=await make({now:'2026-11-30T12:00:00-07:00'}),az=await fakeSubscription(),au=await fakeSubscription('fcm.googleapis.com');await put(A,az);await put(B,au,'Australia/Sydney');
  assert.deepEqual(urls(await runAt(env,'2026-12-01T14:30:00-07:00')),[],'8:30 in Sydney');assert.deepEqual(urls(await runAt(env,'2026-12-01T15:00:00-07:00')),[au.endpoint],'9am in Sydney, still the day before in Phoenix');
  assert.deepEqual(await runAt(env,'2026-12-02T08:00:00-07:00'),[]);const sent=await runAt(env,'2026-12-02T09:00:00-07:00');assert.deepEqual(urls(sent),[az.endpoint]);
  const m=az.decrypt(sent[0].body);assert.deepEqual(m,{title:'Week 12 is here',body:'Baby is about the size of a lime. Tap to see what’s new.',tag:'week-12'});assert.doesNotMatch(JSON.stringify(m),/Sue|Ellery|Jo\b|2027|due|trimester|milestone/i);assert.equal(sent[0].headers.TTL,'14400');
  for(const t of ['2026-12-02T10:00:00-07:00','2026-12-02T17:00:00-07:00','2026-12-06T12:00:00-07:00','2026-12-08T10:00:00-07:00'])assert.deepEqual(await runAt(env,t),[],t);
  const next=await runAt(env,'2026-12-09T09:00:00-07:00');assert.deepEqual(urls(next),[az.endpoint]);assert.equal(az.decrypt(next[0].body).title,'Week 13 is here');assert.deepEqual(urls(await runAt(env,'2026-12-09T15:00:00-07:00')),[au.endpoint],'9am in Sydney the next day, because it missed its first morning');
});
test('no weekly notice says anything that could give news away, in any week',async()=>{
  const{env,put}=await make({now:'2026-12-01T12:00:00Z',due:dueFor('2026-12-02',3)}),s=await fakeSubscription();await put(A,s,'UTC');const titles=[];
  for(let w=0;w<44;w++)for(const x of await runAt(env,+new Date('2026-12-02T09:00:00Z')+w*6048e5)){const m=s.decrypt(x.body);titles.push(m.title);assert.doesNotMatch(m.body+m.title,HINT);assert.match(m.body,/^Baby is about the size of an? [A-Za-z ]+\. Tap to see what’s new\.$/)}
  assert.deepEqual(titles,Array.from({length:38},(_,i)=>`Week ${i+3} is here`),'weeks 3 to 40, once each, and nothing after');
});
test('someone new isn’t told about the week they’re already in, also after turning notices off and on',async()=>{
  const{env,put}=await make({now:'2026-12-02T06:00:00-07:00'}),s=await fakeSubscription();await put(A,s);assert.deepEqual(await runAt(env,'2026-12-02T09:00:00-07:00'),[]);
  await call(env,'DELETE','/v/'+A+'/push',{endpoint:s.endpoint});env.TEST_NOW=String(+new Date('2026-12-10T06:00:00-07:00'));await put(A,s);assert.deepEqual(await runAt(env,'2026-12-10T09:00:00-07:00'),[]);assert.equal((await runAt(env,'2026-12-16T09:00:00-07:00')).length,1);
});
test('never the same week twice: not when saving fails, not when an old copy of the list comes back, not when the due date moves',async()=>{
  const{env,h,put,save}=await make(),s=await fakeSubscription(),o=await fakeSubscription();await put(A,s);const old=env.BLOOM.m.get('f:'+h.hid);await put(B,o);
  env.BLOOM.fail=k=>k.startsWith('fs:');assert.deepEqual(await runAt(env,'2026-12-02T09:00:00-07:00'),[],'it can’t be remembered, so it isn’t sent');env.BLOOM.fail=()=>false;assert.equal((await runAt(env,'2026-12-02T10:00:00-07:00')).length,2);
  env.BLOOM.m.set('f:'+h.hid,old);await put(B,o);assert.deepEqual(await runAt(env,'2026-12-02T11:00:00-07:00'),[]);
  await save({due:dueFor('2026-12-04',12)});assert.deepEqual(await runAt(env,'2026-12-03T10:00:00-07:00'),[]);assert.deepEqual(await runAt(env,'2026-12-04T10:00:00-07:00'),[],'week 12 again');assert.equal((await runAt(env,'2026-12-11T10:00:00-07:00')).length,2);
});
test('one phone opened with two links in the same family gets one notice',async()=>{const{env,put}=await make(),s=await fakeSubscription();await put(A,s);await put(B,s);assert.equal((await runAt(env,'2026-12-02T09:00:00-07:00')).length,1);assert.equal((await runAt(env,'2026-12-02T10:00:00-07:00')).length,0)});
test('phones that unsubscribed are cleaned up, and a hiccup is tried again only for the phone that missed out',async()=>{
  const{env,put,subs}=await make(),[a,b,c,d]=await Promise.all([0,0,0,0].map(()=>fakeSubscription()));await put(A,a);await put(A,b);await put(B,c);await put(B,d);
  const st=u=>u===a.endpoint?410:u===b.endpoint?404:u===c.endpoint?503:201;assert.equal((await runAt(env,'2026-12-02T09:00:00-07:00',st)).length,4);assert.deepEqual(subs().map(x=>x.endpoint).sort(),[c.endpoint,d.endpoint].sort());
  assert.deepEqual(urls(await runAt(env,'2026-12-02T10:00:00-07:00')),[c.endpoint]);assert.deepEqual(await runAt(env,'2026-12-02T11:00:00-07:00'),[]);
  let n=0;for(let i=9;i<20;i++)n+=(await runAt(env,`2026-12-09T${String(i).padStart(2,'0')}:00:00-07:00`,u=>u===c.endpoint?500:201)).filter(x=>x.url===c.endpoint).length;assert.equal(n,4,'then it gives up for the week, so it can’t use up the daily limits');
  assert.equal((await runAt(env,'2026-12-16T09:00:00-07:00')).length,2,'and starts fresh the next week');
});
test('while family pages are paused nothing is sent or saved up, and turning them back on is quiet until the next new week',async()=>{
  const{env,put,save,subs}=await make(),s=await fakeSubscription(),n=await fakeSubscription();await put(A,s);
  await save({rest:{p:5,m:0,d:0,f:0}});for(const t of ['2026-12-02T09:00:00-07:00','2026-12-09T09:00:00-07:00','2026-12-16T00:00:00-07:00'])assert.deepEqual(await runAt(env,t),[],t);
  assert.deepEqual(await put(B,n),[403,{error:'not yet'}],'nobody can sign up on a resting page');assert.equal(subs().length,1);env.TEST_NOW=String(+new Date('2026-12-16T00:20:00-07:00'));
  // both parents are back, but the family pages are still quiet
  await save({rest:{p:5,m:5,d:5,f:0}});assert.deepEqual(await runAt(env,'2026-12-16T08:00:00-07:00'),[]);
  await save({rest:{p:5,m:5,d:5,f:5}});for(const t of ['2026-12-16T09:00:00-07:00','2026-12-16T12:00:00-07:00','2026-12-20T12:00:00-07:00'])assert.deepEqual(await runAt(env,t),[],t);
  const sent=await runAt(env,'2026-12-23T09:00:00-07:00');assert.equal(sent.length,1);assert.equal(s.decrypt(sent[0].body).title,'Week 15 is here');
  assert.equal((await call(env,'DELETE','/v/'+A+'/push',{endpoint:s.endpoint}))[0],200);
});
test('turning notices off works while the pages are resting',async()=>{const{env,put,save,subs}=await make(),s=await fakeSubscription();await put(A,s);await save({rest:{p:5}});assert.equal((await call(env,'DELETE','/v/'+A+'/push',{endpoint:s.endpoint}))[0],200);assert.equal(subs().length,0)});
test('from two weeks after the due date nothing more is sent',async()=>{
  const{env,put}=await make({due:'2026-12-02',now:'2026-11-20T12:00:00Z'}),s=await fakeSubscription();await put(A,s,'UTC');env.BLOOM.m.set([...env.BLOOM.m.keys()].find(k=>k.startsWith('f:')),env.BLOOM.m.get([...env.BLOOM.m.keys()].find(k=>k.startsWith('f:'))).replace('"lw":38','"lw":36'));
  assert.deepEqual(await runAt(env,'2026-12-16T09:00:00Z'),[],'even for a phone that missed some');assert.equal((await put(B,s))[0],403);
});
test('removing a person, or turning sharing off, removes their phones',async()=>{
  const{env,h,put,save,subs}=await make(),a=await fakeSubscription(),b=await fakeSubscription();await put(A,a);await put(B,b);await runAt(env,'2026-12-02T09:00:00-07:00');
  const gone={...person(1),del:true,tok:'',u:2};env.BLOOM.fail=k=>k.startsWith('f:');assert.equal((await save({inv:[gone,person(2)]}))[0],200,'saving works even if that part fails');env.BLOOM.fail=()=>false;
  assert.deepEqual(urls(await runAt(env,'2026-12-09T09:00:00-07:00')),[b.endpoint],'the removed person hears nothing');assert.deepEqual(subs().map(x=>x.iid),['2'],'and the next run clears them');
  await put(A,a);assert.equal(subs().length,1);await save({inv:[gone,{...person(2),del:true,tok:'',u:2}]});assert.ok(![...env.BLOOM.m.keys()].some(k=>/^fs?:/.test(k)),'normally it’s immediate');
  const x=await make();await x.put(A,a);await runAt(x.env,'2026-12-02T09:00:00-07:00');assert.ok(x.kept('fs'));await call(x.env,'DELETE','/h/'+x.h.hid,null,x.h.ek);assert.equal([...x.env.BLOOM.m.keys()].filter(k=>k!=='cfg:vapid').length,0);
});
test('parents come first, and nothing that goes wrong with family reaches them',async()=>{
  const{env,h,put}=await make(),mom=await fakeSubscription(),s=await fakeSubscription();await call(env,'PUT','/n/'+h.hid,{sub:{endpoint:mom.endpoint,keys:mom.keys},role:'mom',tz:'America/Phoenix',prefs:{w:1,a:1},cw:11},h.ek);await put(A,s);
  // a second household, later in the list, whose parent must not wait for the first household's family
  const h2=await createHousehold(env,home({inv:[]})),dad=await fakeSubscription();await call(env,'PUT','/n/'+h2.hid,{sub:{endpoint:dad.endpoint,keys:dad.keys},role:'dad',tz:'America/Phoenix',prefs:{w:1,a:1},cw:11},h2.ek);
  const sent=await runAt(env,'2026-12-02T09:00:00-07:00',u=>{if(u===s.endpoint)throw new Error('no answer');return 201});assert.deepEqual(sent.map(x=>x.url).slice(0,2).sort(),[mom.endpoint,dad.endpoint].sort());assert.equal(sent[2].url,s.endpoint);
  assert.match(mom.decrypt(sent.find(x=>x.url===mom.endpoint).body).title,/just unlocked/,'their own wording is unchanged');
  env.BLOOM.m.set('f:'+h.hid,'{broken');env.BLOOM.m.set('fs:'+h.hid,'{broken');assert.deepEqual(urls(await runAt(env,'2026-12-09T09:00:00-07:00')),[mom.endpoint,dad.endpoint].sort());
});
test('a big family is told over several hours, nobody twice, within Cloudflare’s limits',async()=>{
  const inv=Array.from({length:13},(_,i)=>person(i+1)),{env,h,put}=await make({inv}),all=[];for(const p of inv)for(let i=0;i<4;i++){const s=await fakeSubscription();all.push(s.endpoint);assert.equal((await put(p.tok,s))[0],200)}
  const mom=await fakeSubscription();await call(env,'PUT','/n/'+h.hid,{sub:{endpoint:mom.endpoint,keys:mom.keys},role:'mom',tz:'America/Phoenix',prefs:{w:1,a:0},cw:11},h.ek);
  env.BLOOM.puts=[];const got=[],n=[];for(const t of ['09','10','11','12','13']){const s=await runAt(env,`2026-12-02T${t}:00:00-07:00`);n.push(s.length);got.push(...s.map(x=>x.url))}
  assert.deepEqual(n,[21,20,12,0,0]);assert.equal(new Set(got).size,53);assert.deepEqual(got.filter(u=>u!==mom.endpoint).sort(),all.sort());assert.equal(env.BLOOM.puts.filter(k=>k!=='cfg:vapid').length,7,'six saves for 52 phones, one for mom');
  env.BLOOM.puts=[];for(let i=0;i<24;i++)await runAt(env,+new Date('2026-12-03T00:00:00-07:00')+i*36e5);assert.deepEqual(env.BLOOM.puts,[],'a quiet day saves nothing');
});
test('the parents’ own notices use up the hour’s outside requests first',async()=>{
  const{env,put}=await make(),s=await fakeSubscription();await put(A,s);const one=await fakeSubscription();
  for(let i=0;i<8;i++){const h=await createHousehold(env,home({inv:[]}));for(let j=0;j<6;j++)await call(env,'PUT','/n/'+h.hid,{sub:{endpoint:one.endpoint+i+j,keys:one.keys},role:'mom',tz:'America/Phoenix',prefs:{w:1,a:0},cw:11},h.ek)}
  assert.equal((await runAt(env,'2026-12-02T09:00:00-07:00')).length,48);assert.deepEqual(urls(await runAt(env,'2026-12-02T10:00:00-07:00')),[s.endpoint],'family is told in the next run');
});

// ---- the game ----
const game=async(o)=>{const x=await make(o),g=(p,b,m='POST')=>call(x.env,m,'/g/'+x.h.hid+p,{role:'dad',...b},x.h.ek);await g('',{sex:'girl'},'PUT');await g('/send',{who:'partner',known:1});return{...x,g}};
const catching=async(fn,status)=>{const c=pushCatcher(status);try{return[await fn(),c.sent]}finally{c.restore()}};
test('sending someone the game tells them, once the game is on their page, without a hint of what it is',async()=>{
  const{env,put,g}=await game(),a=await fakeSubscription(),a2=await fakeSubscription(),b=await fakeSubscription();await put(A,a);await put(A,a2);await put(B,b);
  let[r,sent]=await catching(()=>g('/tell',{ids:['1','2']}));assert.deepEqual([r,sent.length],[[200,{told:0}],0],'not before it was sent');
  await g('/send',{ids:['1']});[r,sent]=await catching(()=>g('/tell',{ids:['1','2']}));assert.deepEqual(r,[200,{told:1}],'one person, two phones');assert.deepEqual(urls(sent),[a.endpoint,a2.endpoint].sort());
  const m=a.decrypt(sent.find(x=>x.url===a.endpoint).body);assert.deepEqual(m,{title:'A little something for you',body:'Help the lamb knit a blanket. It takes about a minute.',tag:'game'});const{Authorization,...plain}=sent[0].headers;assert.doesNotMatch(JSON.stringify([m,plain]),HINT);
  assert.deepEqual((await view(env,A))[1].g,{done:0});assert.equal((await call(env,'POST','/g/'+'x'+'/tell',{ids:['1']},'k'))[0],404);
});
test('nobody is told about the game while family pages are quiet, or before the other parent has played',async()=>{
  const{put,save,g}=await game(),a=await fakeSubscription();await put(A,a);await save({rest:{p:5,m:5,d:5,f:0}});assert.equal((await g('/send',{ids:['1']}))[0],200);let[r,sent]=await catching(()=>g('/tell',{ids:['1']}));assert.deepEqual([r[1],sent.length],[{told:0},0]);
  await save({rest:{p:6,m:5,d:6,f:6}});[r,sent]=await catching(()=>g('/tell',{ids:['1']}));assert.deepEqual([r[0],sent.length],[404,0]);
  const x=await make();await x.put(A,a);const g2=(p,b,m='POST')=>call(x.env,m,'/g/'+x.h.hid+p,{role:'dad',...b},x.h.ek);await g2('',{sex:'boy'},'PUT');[r,sent]=await catching(()=>g2('/tell',{ids:['1']}));assert.deepEqual([r[1],sent.length],[{told:0},0]);
});
test('a phone that unsubscribed isn’t counted, and is cleaned up',async()=>{const{put,g,subs}=await game(),a=await fakeSubscription(),b=await fakeSubscription();await put(A,a);await put(B,b);await g('/send',{ids:['1','2']});const[r]=await catching(()=>g('/tell',{ids:['1','2']}),u=>u===a.endpoint?410:201);assert.deepEqual(r[1],{told:1});assert.deepEqual(subs().map(x=>x.iid),['2'])});

// ---- mom's and dad's app ----
const D={meta:{due:iso(inDays(151)),src:'x',u:9},A:[],P:[],C:[],inv:[person(1,'Grandma Sue'),person(2,'Aunt Jo'),person(3,'Ben'),person(4,'Cora')]};
const parentSetup=async(on=[],log=[],status)=>{const env={BLOOM:new KV()},h=await createHousehold(env,D),g=(p,b,m='POST')=>call(env,m,'/g/'+h.hid+p,{role:'dad',...b},h.ek);await g('',{sex:'boy'},'PUT');await g('/send',{who:'partner',known:1});
  for(const n of on){const s=await fakeSubscription();await call(env,'PUT','/v/'+T(n)+'/push',{sub:{endpoint:s.endpoint,keys:s.keys},tz:'UTC'})}
  const app=(o={})=>open('dad',{pk:'bloomdad',offDays:151,api:true,env,pre:w=>{w.localStorage.setItem('bloomdad-hh',JSON.stringify(h));const real=w.fetch;w.fetch=(u,i)=>{log.push((i&&i.method||'GET')+' '+u.replace('https://w.test',''));return o.fetch?o.fetch(u,i,real):real(u,i)}}});return{env,h,app}};
const said=p=>p.q('#gst').textContent,click=async(p,t,ms=500)=>{(typeof t==='string'?btn(p,t):t).click();await tick(ms)};
test('after sending, dad reads how many people got a notice and that everyone else needs a text',async()=>{
  const GAME='Sent. It’s on their page now, and it only says “a little game.” ';
  for(const[on,ids,want]of[[[1,2],4,'2 people got a notice, and everyone else needs a text.'],[[3],4,'1 person got a notice, and everyone else needs a text.'],[[],4,'Nobody got a notice, so everyone needs a text.'],[[1,2,3,4],4,'All 4 people got a notice.'],[[1],1,'Grandma Sue got a notice.'],[[2],1,'Grandma Sue didn’t get a notice, so send a text.']]){
    const{app}=await parentSetup(on),p=app();await tick(500);const c=pushCatcher();try{await click(p,ids===4?'Send to all 4':p.q('[data-ig="1"]'))}finally{c.restore()}assert.equal(said(p),GAME+want);assert.equal(c.sent.length,ids===4?on.length:on.includes(1)?1:0);assert.deepEqual(p.errs,[]);}
});
test('the game is sent even when no notice can be, and the message stays true',async()=>{
  const{env,app}=await parentSetup([1,2]),p=app();await tick(500);let c=pushCatcher(500);try{await click(p,p.q('[data-ig="1"]'))}finally{c.restore()}assert.match(said(p),/Grandma Sue didn’t get a notice, so send a text\.$/);assert.deepEqual((await view(env,A))[1].g,{done:0});
  const q=app({fetch:(u,i,real)=>/\/tell$/.test(u)?Promise.reject(new Error('offline')):real(u,i)});await tick(500);await click(q,'Send to all 3');assert.match(said(q),/Nobody got a notice, so everyone needs a text\.$/);assert.deepEqual((await view(env,B))[1].g,{done:0});assert.equal(q.qa('[data-ig]').length,0);
});
test('with an older server the game is sent as before, and nothing about notices shows',async()=>{
  const{env,app}=await parentSetup([1]),p=app({fetch:(u,i,real)=>/\/tell$/.test(u)||/\/n\/[\w-]+$/.test(u)&&!(i&&i.method)?Promise.resolve(new Response('{"error":"not found"}',{status:404})):real(u,i)});await tick(500);await click(p,p.q('[data-t=m]'));assert.doesNotMatch(p.q('#ilist').textContent,/Gets notices/);
  await click(p,'Send to all 4');assert.match(said(p),/Text them so they open it\.$/);assert.deepEqual((await view(env,A))[1].g,{done:0});assert.deepEqual(p.errs,[]);
});
test('while family pages are quiet, dad is told nobody got a notice',async()=>{
  const{env,h,app}=await parentSetup([1]);await call(env,'PUT','/h/'+h.hid,{data:{...D,meta:{...D.meta,rest:{p:5,m:5,d:5,f:0}}}},h.ek);const p=app();await tick(600);const c=pushCatcher();try{await click(p,p.q('[data-ig="1"]'))}finally{c.restore()}assert.equal(c.sent.length,0);assert.equal(said(p),'It’s saved for their page. Family pages are quiet right now, so nobody got a notice.');await click(p,p.q('[data-t=m]'));assert.doesNotMatch(p.q('#ilist').textContent,/Gets notices/);
});
test('the family list shows who gets notices, asked for when More is opened and never during a sync',async()=>{
  const log=[],{app}=await parentSetup([1,3],log),p=app(),asks=()=>log.filter(x=>/^GET \/n\//.test(x)).length;await tick(500);await click(p,'Sync now');assert.equal(asks(),0,'syncing asks for nothing extra');assert.doesNotMatch(p.q('#ilist').textContent,/Gets notices/);
  await click(p,p.q('[data-t=m]'));assert.equal(asks(),1);assert.deepEqual(p.qa('#ilist .ai').map(x=>/Gets notices/.test(x.textContent)),[true,false,true,false]);await click(p,p.q('[data-t=j]'),50);await click(p,p.q('[data-t=m]'));assert.equal(asks(),1,'at most once a minute');await click(p,'Sync now');assert.equal(p.qa('#ilist .ai').filter(x=>/Gets notices/.test(x.textContent)).length,2);assert.deepEqual(p.errs,[]);
});

// ---- the family page ----
const ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8)',IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
const famSetup=async(o={})=>{const env={BLOOM:new KV()},h=await createHousehold(env,o.data||D),ph=phone(o);ph.fake=await fakeSubscription();ph.sub=o.sub||null;
  const page=(q={})=>open('family',{api:true,env,url:'https://x.test/family/?t='+(q.tok||A),pre:w=>{for(const[k,v]of Object.entries(q.saved||{}))w.localStorage.setItem(k,v);if(!q.plain)ph.setup(w);if(q.ua||o.ua)Object.defineProperty(w.navigator,'userAgent',{value:q.ua||o.ua});if(q.noPush)delete w.PushManager;if(q.pre)q.pre(w)}});
  return{env,h,ph,page,saved:p=>Object.fromEntries(Object.keys(p.w.localStorage).map(k=>[k,p.w.localStorage.getItem(k)])),subs:()=>JSON.parse(env.BLOOM.m.get('f:'+h.hid)||'{"subs":[]}').subs}};
const TITLE='Get a note when there’s something new',ON='You’ll get a note when there’s something new. Turn off',cards=p=>p.qa('.nudge').map(x=>x.querySelector('b').textContent),line=p=>(p.q('.nline')||{}).textContent;
for(const[name,o]of[['an installed iPhone',{}],['an Android phone in the browser',{ua:ANDROID,installed:false}]])test('on '+name+': a small card asks nothing until it’s tapped, then one quiet line with a way off',async()=>{
  const{page,ph,subs,saved}=await famSetup(o),p=page();await tick(300);assert.deepEqual(cards(p),[TITLE]);assert.equal(ph.prompts,0,'no question without a tap');assert.equal(p.qa('.nudge .ab2').length,1,'one button');assert.equal(p.q('.nudge').parentNode.parentNode.id,'gift','at the top');
  await click(p,p.q('#non'));assert.equal(ph.prompts,1);assert.deepEqual(cards(p),[]);assert.equal(line(p),ON);assert.equal(p.q('.nline').parentNode.parentNode.id,'gift','the answer is where the tap was');const s=subs();assert.equal(s.length,1);assert.equal(s[0].iid,'1');assert.equal(s[0].endpoint,ph.fake.endpoint);assert.equal(s[0].lw,18);
  // next visit: the same line, out of the way at the bottom, and the server's copy is put back if it was lost
  const q=page({saved:saved(p)});await tick(300);assert.deepEqual(cards(q),[]);assert.equal(line(q),ON);assert.equal(q.q('.nline').parentNode.parentNode.id,'noteb');assert.equal(ph.prompts,1);
  await click(q,'Turn off');assert.equal(subs().length,0);assert.equal(ph.sub,null);assert.equal(line(q),'Notes are off. Turn on');assert.deepEqual(cards(q),[]);await click(q,'Turn on');assert.equal(line(q),ON);assert.equal(subs().length,1);assert.deepEqual([...p.errs,...q.errs],[]);
});
test('if the server lost a phone it’s put back, and if the phone lost its side the card comes back',async()=>{
  const{env,h,page,ph,subs,saved}=await famSetup(),p=page();await tick(300);await click(p,p.q('#non'));env.BLOOM.m.delete('f:'+h.hid);const q=page({saved:saved(p)});await tick(300);assert.equal(subs().length,1);assert.equal(line(q),ON);ph.sub=null;const r=page({saved:saved(q)});await tick(300);assert.deepEqual(cards(r),[TITLE]);
});
test('“Not now” puts the card away for good, and leaves one line to change your mind',async()=>{
  const{page,ph,saved}=await famSetup(),p=page();await tick(300);await click(p,'Not now',20);assert.deepEqual(cards(p),[]);assert.equal(line(p),'Notes are off. Turn on');const q=page({saved:saved(p)});await tick(300);assert.deepEqual(cards(q),[]);assert.equal(q.q('.nline').parentNode.parentNode.id,'noteb');assert.equal(ph.prompts,0);
});
test('saying no is respected: no card, one line that says how to change it, and nothing on phones that block everything',async()=>{
  const{page,subs,saved}=await famSetup({grant:false}),p=page();await tick(300);await click(p,p.q('#non'));assert.deepEqual(cards(p),[]);assert.equal(line(p),'Notes are blocked on this phone. You can allow them in its settings.');assert.equal(subs().length,0);assert.deepEqual(p.errs,[]);
  const b=await famSetup({permission:'denied'}),q=b.page();await tick(300);assert.deepEqual(cards(q),[]);assert.equal(line(q),undefined);
});
test('an iPhone in Safari gets one card with the steps, never two about the Home Screen',async()=>{
  const{page,ph,saved}=await famSetup({installed:false}),p=page({noPush:1});await tick(300);assert.deepEqual(cards(p),[TITLE]);assert.match(p.q('.nudge span').textContent,/^In Safari, tap Share .*choose “Add to Home Screen\.” Then open Knit Together from there and tap “Turn on\.”$/);assert.equal(p.qa('.nudge button').length,1);assert.equal(ph.prompts,0);
  await click(p,'Got it',20);assert.deepEqual(cards(p),[]);assert.equal(line(p),'You can get a note when there’s something new. Show me how');const q=page({noPush:1,saved:saved(p)});await tick(300);assert.deepEqual(cards(q),[],'and not the old card instead');await click(q,'Show me how',20);assert.deepEqual(cards(q),[TITLE]);
  const old=page({noPush:1,saved:{'bloomfam-nobanner':'1'}});await tick(300);assert.deepEqual(cards(old),[TITLE],'someone who put the old card away still hears that this is possible, once');
});
test('an iPhone too old for notifications sees only the Home Screen card, and nothing once installed',async()=>{
  for(const v of ['16_3','15_8_2','12_5']){const ua=IPHONE.replace('18_0',v),{page}=await famSetup({installed:false}),p=page({ua,noPush:1});await tick(250);assert.deepEqual(cards(p),['Keep this on your Home Screen'],v);assert.equal(line(p),undefined);const i=(await famSetup()).page({ua,noPush:1});await tick(250);assert.deepEqual(cards(i),[],v)}
  for(const v of ['16_4','17_2_1','26_0']){const p=(await famSetup({installed:false})).page({ua:IPHONE.replace('18_0',v),noPush:1});await tick(250);assert.deepEqual(cards(p),[TITLE],v)}
});
test('a Home Screen icon that can’t get notices says to remove it and add it again from the link',async()=>{const p=(await famSetup()).page({noPush:1});await tick(300);assert.deepEqual(cards(p),[TITLE]);assert.match(p.q('.nudge span').textContent,/Remove it from your Home Screen, open the link you were sent, and add it again/);await click(p,'Got it',20);assert.deepEqual(cards(p),[])});
test('a browser that can’t do notifications shows nothing about them',async()=>{const p=(await famSetup({installed:false})).page({ua:'Mozilla/5.0 (X11; Linux x86_64)',noPush:1});await tick(300);assert.deepEqual(cards(p),[]);assert.equal(line(p),undefined);assert.equal(p.q('#gift').childNodes.length,0,'and leaves no gap')});
test('a resting page never shows the card or the line, and tapping on one that began resting shows the resting page',async()=>{
  const{env,h,page,subs}=await famSetup(),p=page();await tick(300);const rest=n=>call(env,'PUT','/h/'+h.hid,{data:{...D,meta:{...D.meta,rest:{p:5,m:0,d:0,f:n}}}},h.ek);await rest(0);await click(p,p.q('#non'));assert.match(p.q('#app').textContent,/^This page is resting\./);assert.equal(p.q('.nudge'),null);assert.equal(subs().length,0);
  const q=page();await tick(300);assert.equal(q.q('.nudge'),null);assert.equal(q.q('.nline'),null);assert.deepEqual([...p.errs,...q.errs],[]);
});
test('with an older server the page is as it was: the Home Screen card and nothing about notices',async()=>{
  const strip=w=>{const real=w.fetch;w.fetch=async(u,i)=>{const r=await real(u,i),j=await r.json();delete j.n;return new Response(JSON.stringify(j),{status:r.status})}};
  const p=(await famSetup({installed:false})).page({noPush:1,pre:strip});await tick(300);assert.deepEqual(cards(p),['Keep this on your Home Screen']);assert.match(p.q('#inst').textContent,/at the bottom of Safari/);const q=(await famSetup()).page({pre:strip});await tick(300);assert.deepEqual(cards(q),[]);assert.equal(line(q),undefined);assert.equal(q.q('#wk').textContent,'Week 18');
});
test('trouble is explained in place: no signal, or a fifth phone on one link',async()=>{
  const{env,page,subs}=await famSetup(),p=page();await tick(300);const real=p.w.fetch;p.w.fetch=()=>Promise.reject(new Error('offline'));await click(p,p.q('#non'));assert.match(p.q('.nudge').textContent,/That didn’t work\. Check your connection and try again\./);assert.equal(subs().length,0);p.w.fetch=real;
  for(let i=0;i<4;i++){const s=await fakeSubscription();await call(env,'PUT','/v/'+A+'/push',{sub:{endpoint:s.endpoint,keys:s.keys},tz:'UTC'})}await click(p,p.q('#non'));assert.match(p.q('.nudge').textContent,/already sends notes to four phones\. Ask for a link of your own\./);assert.equal(subs().length,4);
});
test('turning off with no signal still works, unless another link on the phone needs it, and then it says so',async()=>{
  const{page,ph,saved}=await famSetup(),p=page();await tick(300);await click(p,p.q('#non'));const off=()=>Promise.reject(new Error('offline')),keep=saved(p);p.w.fetch=off;await click(p,'Turn off');assert.equal(line(p),'Notes are off. Turn on');assert.equal(ph.sub,null);
  const q=page({saved:keep});ph.sub={endpoint:ph.fake.endpoint,toJSON:()=>({endpoint:ph.fake.endpoint,keys:ph.fake.keys}),unsubscribe:async()=>{ph.sub=null;return true}};q.w.localStorage.setItem('bloomfam-push',JSON.stringify({[A]:1,[B]:1}));await tick(300);q.w.fetch=off;await click(q,'Turn off');assert.match(line(q),/That didn’t work/);assert.ok(ph.sub);
});
test('nothing in the family page or its background script hints at the game’s answer in the words about notes',()=>{const f=fs.readFileSync(path.join(site(),'family/index.html'),'utf8'),a=f.indexOf('const NOTE='),b=f.indexOf('const reg=');assert.ok(a>0&&b>a);assert.doesNotMatch(f.slice(a,b),/boy|girl|reveal|surprise|baby is/i)});
