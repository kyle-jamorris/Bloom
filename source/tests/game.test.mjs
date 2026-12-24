// The boy-or-girl game. The point of most of these: nobody can learn the answer before they're meant to.
import test from 'node:test';import assert from 'node:assert/strict';
import {open,btn,KV,tick,worker,createHousehold,view,fakeSubscription,pushCatcher,iso,inDays} from './helpers.mjs';
const A='G'.repeat(22),B='H'.repeat(22);
const data={meta:{due:iso(inDays(151)),src:'x',u:9},A:[],P:[],C:[],inv:[{id:1,name:'Grandma Sue',role:'Grandparent',tok:A,sh:{},u:1},{id:2,name:'Aunt Jo',role:'Friend',tok:B,sh:{},u:1}]};
const make=async()=>{const env={BLOOM:new KV()},{hid,ek}=await createHousehold(env,data);
  const g=async(path,method='GET',b,key=ek)=>{const r=await worker.fetch(new Request('https://w.test/g/'+hid+path,{method,headers:{'x-ek':key},body:b?JSON.stringify(b):undefined}),env);return[r.status,await r.json()]};
  const play=async tok=>{const r=await worker.fetch(new Request('https://w.test/v/'+tok+'/answer',{method:'POST',body:'{}'}),env);return[r.status,await r.json()]};
  return{env,hid,ek,g,play}};
const leaks=o=>/girl|boy|gender|sex/i.test(JSON.stringify(o));

test('the answer never leaves the server before the game is sent and played',async()=>{
  const{env,hid,ek,g,play}=await make();
  assert.deepEqual(await g(''),[200,{set:0}]);assert.equal((await g('','PUT',{role:'dad',sex:'twins'}))[0],400);
  let[s,j]=await g('','PUT',{role:'dad',sex:'girl'});assert.equal(s,200);assert.equal(j.by,'dad');assert.ok(!leaks(j),'saving does not echo the answer');
  assert.ok(!leaks((await g(''))[1]),'checking the state does not show it');
  assert.equal((await g('/answer','POST',{role:'mom'}))[0],403,'mom cannot fetch it before it is sent');
  assert.equal((await g('','GET',null,'wrong'))[0],403);assert.equal((await g('','PUT',{role:'mom',sex:'boy'}))[0],409,'mom cannot overwrite it by accident');
  const rec=await (await worker.fetch(new Request('https://w.test/h/'+hid,{headers:{'x-ek':ek}}),env)).json();assert.ok(!leaks(rec),'it is not in the synced data');
  assert.ok(!leaks((await view(env,A))[1]));assert.equal((await play(A))[0],403);
});
test('mom plays first, then family gets it one person at a time',async()=>{
  const{env,g,play}=await make();await g('','PUT',{role:'dad',sex:'girl'});
  assert.equal((await g('/send','POST',{role:'dad',ids:[1]}))[0],409,'family cannot get it before mom');
  let[,j]=await g('/send','POST',{role:'dad',who:'partner'});assert.ok(j.sent);assert.ok(!leaks(j));
  assert.deepEqual(await g('/answer','POST',{role:'dad'}),[200,{sex:'girl'}],'dad can try the game');assert.equal((await g(''))[1].done,0,'and that does not count as mom playing');
  assert.deepEqual(await g('/answer','POST',{role:'mom',guess:'boy'}),[200,{sex:'girl'}]);
  [,j]=await g('');assert.ok(j.done);assert.equal(j.guess,'boy');assert.equal(j.sex,'girl');
  assert.ok(!('g' in (await view(env,A))[1]),'nothing on a family page until it is sent');
  await g('/send','POST',{role:'dad',ids:['1']});
  const a=(await view(env,A))[1],b=(await view(env,B))[1];assert.deepEqual(a.g,{done:0});assert.ok(!leaks(a),'the family page only knows there is a game');assert.ok(!('g' in b),'Aunt Jo still has nothing');
  assert.equal((await play(B))[0],403);const[s,r]=await play(A);assert.equal(s,200);assert.equal(r.sex,'girl');
  assert.equal((await view(env,A))[1].g.sex,'girl');[,j]=await g('');assert.ok(j.guests['1'].done);assert.ok(!j.guests['2']);
});
test('take back, start over, already knows, and strangers',async()=>{
  const{env,hid,g}=await make();await g('','PUT',{role:'dad',sex:'boy'});await g('/send','POST',{role:'dad',who:'partner'});
  await g('/unsend','POST',{role:'dad',who:'partner'});assert.equal((await g('/answer','POST',{role:'mom'}))[0],403);
  let[,j]=await g('/send','POST',{role:'dad',who:'partner',known:1});assert.ok(j.done);await g('/send','POST',{role:'dad',ids:['1','2','999']});[,j]=await g('');assert.deepEqual(Object.keys(j.guests),['1','2'],'only people who were invited');
  await g('/unsend','POST',{role:'dad',ids:['2']});assert.ok(!('g' in (await view(env,B))[1]));
  await g('','DELETE');assert.deepEqual((await g(''))[1],{set:0});assert.ok(![...env.BLOOM.m.keys()].some(k=>/^gp?:/.test(k)),'nothing left behind');
});
test('turning sharing off deletes the answer too',async()=>{const{env,hid,ek,g}=await make();await g('','PUT',{role:'mom',sex:'boy'});await worker.fetch(new Request('https://w.test/h/'+hid,{method:'DELETE',headers:{'x-ek':ek}}),env);assert.ok(![...env.BLOOM.m.keys()].some(k=>/^gp?:/.test(k)))});
test('only the other parent is notified, and the notification keeps the secret',async()=>{
  const{env,hid,ek,g}=await make(),mom=await fakeSubscription(),dad=await fakeSubscription();
  for(const[x,role]of[[mom,'mom'],[dad,'dad']])await worker.fetch(new Request('https://w.test/n/'+hid,{method:'PUT',headers:{'x-ek':ek},body:JSON.stringify({sub:{endpoint:x.endpoint,keys:x.keys},role,tz:'America/Phoenix',prefs:{w:1,a:1},cw:18})}),env);
  await g('','PUT',{role:'dad',sex:'girl'});const c=pushCatcher();try{const[,j]=await g('/send','POST',{role:'dad',who:'partner'});assert.equal(j.push,1)}finally{c.restore()}
  assert.equal(c.sent.length,1);assert.equal(c.sent[0].url,mom.endpoint);const m=mom.decrypt(c.sent[0].body);assert.match(m.title,/surprise/);assert.ok(!leaks(m));
});
// ---- the pages (the drawing itself needs a real browser, so the game is swapped for a stand-in that finishes at once) ----
const stub=(p,log)=>{p.w.revealGame=(el,o)=>{log.push(o);return{stop(){}}}};
const parent=(who,env,h)=>open(who,{pk:who==='mom'?'bloom':'bloomdad',offDays:151,api:true,env,pre:w=>w.localStorage.setItem((who==='mom'?'bloom':'bloomdad')+'-hh',JSON.stringify(h))});
test('dad sets it, mom sees nothing until he sends it, then she gets the game',async()=>{
  const{env,hid,ek}=await make(),h={hid,ek},log=[],d=parent('dad',env,h);stub(d,log);await tick(500);
  const before=parent('mom',env,h);await tick(500);assert.equal(before.q('#gcard').style.display,'none','no sign on her phone that a game exists');
  assert.equal(d.q('#gcard').style.display,'');btn(d,'Set it up').click();d.q('#gsave').click();assert.match(d.q('#gerr').textContent,/Pick boy or girl/);
  d.q('[data-gs=girl]').click();assert.equal(d.q('#gsave').textContent,'Yes, it’s a girl');d.q('#gsave').click();await tick(200);
  assert.match(d.q('#gst').textContent,/Saved and hidden/);assert.ok(!/girl/i.test(d.q('#gst').textContent+d.q('#gb').textContent),'his screen does not give it away');assert.equal(d.qa('[data-gs][aria-pressed=true]').length,0,'and neither does the form');
  let m=parent('mom',env,h);await tick(500);assert.equal(m.q('#gift').textContent,'');assert.equal(m.q('#gcard').style.display,'none');assert.ok(!/girl/.test(JSON.stringify({...m.w.localStorage})));
  btn(d,'Send it to mom').click();await tick(300);assert.match(d.q('#gst').textContent,/Sent/);
  m=parent('mom',env,h);const ml=[];stub(m,ml);await tick(500);assert.match(m.q('#gift').textContent,/You have a surprise/);m.q('#gplay').click();assert.equal(ml[0].who,'mom');assert.equal(await ml[0].answer('boy'),'girl');ml[0].onClose();await tick(300);
  assert.ok(!m.q('#rvbox'));assert.equal(m.q('#gift').textContent,'');assert.match(m.q('#gst').textContent,/It’s a girl! You guessed boy/);assert.deepEqual(m.errs,[]);assert.deepEqual(d.errs,[]);
});
test('after mom plays, dad sends it to one person or everyone; friends only see a little game',async()=>{
  const{env,hid,ek,g}=await make(),h={hid,ek};await g('','PUT',{role:'dad',sex:'boy'});await g('/send','POST',{role:'dad',who:'partner'});
  let f=open('family',{api:true,env,url:'https://x.test/family/?t='+A});await tick(300);assert.ok(!f.q('.gift'));
  await g('/answer','POST',{role:'mom',guess:'boy'});
  const d=parent('dad',env,h);d.w.localStorage.setItem('x','1');await tick(500);d.w.localStorage.setItem('bloomdad-inv',JSON.stringify(data.inv));
  assert.match(d.q('#gst').textContent,/It’s a boy! She guessed boy/);assert.equal(d.qa('[data-ig]').length,2);d.q('[data-ig="1"]').click();await tick(300);assert.match(d.q('#gst').textContent,/a little game/);assert.equal(d.qa('[data-ig]').length,1);assert.match(d.q('#ilist').textContent,/Game: sent, not played yet/);
  f=open('family',{api:true,env,url:'https://x.test/family/?t='+A});const log=[];stub(f,log);await tick(300);const gift=f.q('.gift').textContent;assert.match(gift,/A little game for you/);assert.ok(!/boy|girl|gender|surprise|secret|news/i.test(gift),'no hint: '+gift);
  f.q('#gplay').click();assert.equal(log[0].who,'friend');assert.equal(await log[0].answer(),'boy');log[0].onClose();await tick(300);assert.match(f.q('.gift').textContent,/It’s a boy!/);assert.deepEqual(f.errs,[]);
});
test('an older server without the game leaves the app unchanged',async()=>{const env={BLOOM:new KV()},{hid,ek}=await createHousehold(env,data),p=open('mom',{pk:'bloom',offDays:151,api:true,env,pre:w=>{w.localStorage.setItem('bloom-hh',JSON.stringify({hid,ek}));const real=w.fetch;w.fetch=(u,i)=>/\/g\//.test(u)?Promise.resolve(new Response('{"error":"not found"}',{status:404})):real(u,i)}});await tick(500);assert.equal(p.q('#gcard').style.display,'none');assert.deepEqual(p.errs,[])});
