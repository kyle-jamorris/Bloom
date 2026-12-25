import test from 'node:test';import assert from 'node:assert/strict';import {open,btn,KV,tick,phone,fakeSubscription,pushCatcher} from './helpers.mjs';
const nst=p=>p.q('#nst').textContent,nbtns=p=>p.qa('#nb button').map(b=>b.textContent);
const subsOf=env=>{const v=[...env.BLOOM.m.entries()].find(([k])=>k.startsWith('n:'));return v?JSON.parse(v[1]).subs:[]};

test('on iPhone, notifications ask you to install the app first',async()=>{
  const ph=phone({installed:false}),p=open('mom',{pk:'bloom',offDays:151,api:true,env:{BLOOM:new KV()},pre:ph.setup});await tick(200);
  assert.match(nst(p),/add Knit Together to your Home Screen/);assert.deepEqual(nbtns(p),[]);
});

test('installed but sharing off: explains sharing comes first',async()=>{
  const ph=phone(),p=open('mom',{pk:'bloom',offDays:151,api:true,env:{BLOOM:new KV()},pre:ph.setup});await tick(200);
  assert.match(nst(p),/Turn on sharing above first/);assert.deepEqual(nbtns(p),[]);
});

test('turn on, change what you get, send a test, turn off',async()=>{
  const env={BLOOM:new KV()},ph=phone();ph.fake=await fakeSubscription();
  const p=open('mom',{pk:'bloom',offDays:151,api:true,env,pre:ph.setup});await tick(250);
  btn(p,'Turn on sharing').click();await tick(300);
  assert.deepEqual(nbtns(p),['Turn on notifications']);assert.ok(!p.q('#nopts').offsetParent&&p.q('#nopts').style.display==='none');
  btn(p,'Turn on notifications').click();await tick(400);
  assert.equal(ph.prompts,1,'asked permission once');assert.match(nst(p),/Notifications are on/);assert.deepEqual(nbtns(p),['Send a test','Turn off']);assert.equal(p.q('#nopts').style.display,'block');
  let s=subsOf(env);assert.equal(s.length,1);assert.equal(s[0].role,'mom');assert.equal(s[0].lw,18,'starts from the current week, so no instant notice');assert.deepEqual(s[0].prefs,{w:1,a:1,g:1,q:1});assert.equal(s[0].endpoint,ph.fake.endpoint);
  p.q('#nw').checked=false;p.q('#nw').dispatchEvent(new p.w.Event('change'));await tick(200);assert.deepEqual(subsOf(env)[0].prefs,{w:0,a:1,g:1,q:1});
  p.q('#nq').checked=false;p.q('#nq').dispatchEvent(new p.w.Event('change'));await tick(200);assert.deepEqual(subsOf(env)[0].prefs,{w:0,a:1,g:1,q:0});
  const c=pushCatcher();try{btn(p,'Send a test').click();await tick(300)}finally{c.restore()}
  assert.equal(c.sent.length,1);assert.equal(ph.fake.decrypt(c.sent[0].body).title,'Knit Together test 🎉');assert.match(nst(p),/Test sent/);
  btn(p,'Turn off').click();await tick(300);assert.equal(subsOf(env).length,0);assert.equal(ph.sub,null);assert.deepEqual(nbtns(p),['Turn on notifications']);assert.deepEqual(p.errs,[]);
});

test('dad’s phone registers as dad',async()=>{
  const env={BLOOM:new KV()},ph=phone();ph.fake=await fakeSubscription();
  const p=open('dad',{pk:'bloomdad',offDays:151,api:true,env,pre:ph.setup});await tick(250);btn(p,'Turn on sharing').click();await tick(300);
  btn(p,'Turn on notifications').click();await tick(400);assert.equal(subsOf(env)[0].role,'dad');
});

test('saying no shows how to fix it later',async()=>{
  const env={BLOOM:new KV()},ph=phone({grant:false});ph.fake=await fakeSubscription();
  const p=open('mom',{pk:'bloom',offDays:151,api:true,env,pre:ph.setup});await tick(250);btn(p,'Turn on sharing').click();await tick(300);
  btn(p,'Turn on notifications').click();await tick(300);assert.match(nst(p),/blocked.*remove Knit Together from your Home Screen/);assert.deepEqual(nbtns(p),[]);assert.equal(subsOf(env).length,0);
});

test('reopening the app re-registers the phone, and turning sharing off resets notifications',async()=>{
  const env={BLOOM:new KV()},ph=phone();ph.fake=await fakeSubscription();
  const p=open('mom',{pk:'bloom',offDays:151,api:true,env,pre:ph.setup});await tick(250);btn(p,'Turn on sharing').click();await tick(300);btn(p,'Turn on notifications').click();await tick(400);
  const saved=Object.fromEntries(Object.keys(p.w.localStorage).map(k=>[k,p.w.localStorage.getItem(k)]));
  for(const k of [...env.BLOOM.m.keys()])if(k.startsWith('n:'))env.BLOOM.m.delete(k);
  const ph2=phone({permission:'granted'});ph2.fake=ph.fake;ph2.sub=ph.sub;
  const p2=open('mom',{api:true,env,pre:w=>{for(const[k,v]of Object.entries(saved))w.localStorage.setItem(k,v);ph2.setup(w)}});await tick(400);
  assert.equal(subsOf(env).length,1,'server copy restored on open');assert.match(nst(p2),/Notifications are on/);
  btn(p2,'Turn off and delete shared data').click();await tick(300);assert.equal(subsOf(env).length,0);assert.match(nst(p2),/Turn on sharing above first/);assert.equal(JSON.parse(p2.w.localStorage.getItem('bloom-push')).on,0);
});
