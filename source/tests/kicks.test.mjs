// Mom's kick counter. The point of most of these: two hours with too few movements, including none, always ends in "Call your provider right away."
import test from 'node:test';import assert from 'node:assert/strict';import {open,tick,KV,createHousehold,iso,inDays} from './helpers.mjs';
const MIN=6e4,KEY='bloom-kickcount',LATE='Over 2 hours with fewer than 10 movements. Call your provider right away.';
// Opens mom's app with a clock that can be moved. `from` reopens it with another page's saved data, the way a closed page comes back.
const mom=(o={})=>{let ms=o.ms||0;const p=open('mom',{...(o.from?{}:{pk:'bloom',offDays:70}),...o,pre:w=>{const real=w.Date.now;w.Date.now=()=>real()+ms;if(o.from)for(const k of Object.keys(o.from.saved))w.localStorage.setItem(k,o.from.saved[k]);if(o.pre)o.pre(w)}});
  p.later=async m=>{ms=m*MIN;await tick(1100)};p.count=()=>JSON.parse(p.w.localStorage.getItem(KEY));p.kick=(n=1)=>{for(let i=0;i<n;i++)p.q('#kick').click()};
  p.close=()=>{const s={};for(const k of Object.keys(p.w.localStorage))s[k]=p.w.localStorage.getItem(k);p.w.close();return{saved:s}};return p};
const kc=p=>p.q('#kc').textContent,kn=p=>p.q('#kn').textContent,shown=(p,s)=>p.q(s).style.display!=='none';

test('Start begins the two hours, and feeling nothing at all still ends in the message',async()=>{
  const p=mom();assert.match(p.q('#kcard').textContent,/Count until you feel 10 movements\. If it takes over 2 hours, or movement slows or changes, call your provider right away\./,'the advice line is unchanged');
  assert.ok(shown(p,'#kstart'));assert.ok(!shown(p,'#kreset'));assert.match(kn(p),/Tap Start/);p.q('#kstart').click();assert.match(kc(p),/^0 of 10 · 0:0/);assert.ok(!shown(p,'#kstart'));assert.match(kn(p),/^Your two hours end .*at \d+:\d\d.*can’t alert you while your phone is locked/);
  await p.later(119);assert.match(kc(p),/^0 of 10 · 119:/);assert.ok(!kn(p).includes('provider'));assert.equal(p.q('#kalert'),null);
  await p.later(120);assert.equal(kn(p),LATE);assert.ok(p.q('#kalert').textContent.includes(LATE));assert.equal(p.q('#kalert').getAttribute('role'),'alert');assert.deepEqual(p.errs,[]);p.close();
});
test('the message is at the top of every tab, opens the counter, and Start over clears it',async()=>{
  const p=mom();p.q('#kstart').click();p.kick(9);await p.later(125);assert.match(kc(p),/^9 of 10 · 125:/);assert.equal(kn(p),LATE);
  for(const t of ['a','j','m']){p.q(`[data-t=${t}]`).click();assert.ok(p.q('#kalert')&&!p.q('#kalert').closest('.pg'),t)}
  p.q('[data-t=j]').click();p.q('#kopen').click();assert.ok(p.q('#pg-m').classList.contains('on'));p.q('#kreset').click();assert.equal(p.q('#kalert'),null);assert.equal(kc(p),'Ready when you are');assert.ok(shown(p,'#kstart'));assert.deepEqual(p.count(),{s:0,n:0,e:0});p.close();
});
test('closing the page mid-count keeps the start and the count',async()=>{
  const a=mom();a.q('#kstart').click();a.kick(3);const s=a.count().s,b=mom({from:a.close(),ms:50*MIN});assert.match(kc(b),/^3 of 10 · 50:/);b.kick();assert.deepEqual(b.count(),{s,n:4,e:0});
  const c=mom({from:b.close(),ms:130*MIN});assert.ok(c.q('#pg-j').classList.contains('on'));assert.ok(c.q('#kalert').textContent.includes(LATE),'seen at once, without going to More');assert.equal(kn(c),LATE);
  const d=mom({from:c.close(),pre:w=>{const x=JSON.parse(w.localStorage.getItem(KEY));x.s-=26*60*MIN;w.localStorage.setItem(KEY,JSON.stringify(x))}});assert.ok(d.q('#kalert').textContent.includes(LATE),'an unanswered count is not dropped the next day');assert.match(d.q('#kalert').textContent,/Started \w{3} at/);assert.deepEqual(d.errs,[]);d.close();
});
test('ten movements in time is done; ten after two hours still says to call',async()=>{
  const a=mom();a.q('#kstart').click();a.kick(9);await a.later(30);a.kick(3);assert.match(kc(a),/^10 movements in 30:/);assert.equal(kn(a),'Done. Every baby has a pattern, so call your provider if it changes.');assert.equal(a.count().n,10);await a.later(200);assert.match(kc(a),/^10 movements in 30:/,'the clock has stopped');assert.equal(a.q('#kalert'),null);a.close();
  const b=mom();b.q('#kstart').click();b.kick(9);await b.later(121);b.kick();assert.equal(kn(b),'That took over 2 hours. Call your provider right away.');assert.ok(b.q('#kalert').textContent.includes(kn(b)));b.close();
});
test('tapping the foot first still counts, and starts the clock',()=>{const p=mom();p.kick();assert.match(kc(p),/^1 of 10/);assert.ok(p.count().s>0);assert.ok(!shown(p,'#kstart'));p.close()});
test('yesterday’s finished count makes way for a new one, and unreadable data starts fresh',()=>{
  const y=Date.now()-864e5,set=v=>mom({pre:w=>w.localStorage.setItem(KEY,v)});assert.equal(kc(set(JSON.stringify({s:y-36e5,n:10,e:y}))),'Ready when you are');
  for(const bad of ['','null','{oops','{"s":"x"}','[]']){const p=set(bad);assert.equal(kc(p),'Ready when you are',bad);assert.deepEqual(p.errs,[])}
});
test('a sync that redraws the page keeps the count going',async()=>{
  const env={BLOOM:new KV()},h=await createHousehold(env,{meta:{due:iso(inDays(69)),src:'x',u:Date.now()+9e5},A:[],P:[],C:[],inv:[]}),a=mom({api:true,env});await tick(200);a.q('#kstart').click();a.kick(2);const s=a.close();s.saved['bloom-hh']=JSON.stringify(h);
  const q=mom({from:s,api:true,env,ms:10*MIN});await tick(400);assert.equal(q.w.localStorage.getItem('bloom-due'),iso(inDays(69)),'the date changed');assert.match(kc(q),/^2 of 10 · 10:/);q.kick();assert.equal(q.count().n,3);await q.later(121);assert.equal(kn(q),LATE);assert.equal(q.qa('#kalert').length,1);
  q.q('#chg').click();await tick(1100);assert.deepEqual(q.errs,[],'no errors while the date screen is open');q.close();
});
test('a count from before the app was paused never comes back as a warning',()=>{
  const p=mom({pre:w=>{w.localStorage.setItem(KEY,JSON.stringify({s:Date.now()-9e6,n:2,e:0}));w.localStorage.setItem('bloom-rest','0');w.localStorage.setItem('bloom-restu',String(Date.now()-1e6))}});assert.equal(p.q('#kalert'),null);assert.equal(kc(p),'Ready when you are');
});
test('nothing shows before week 24, and dad’s keepsake count is untouched',()=>{
  const e=mom({offDays:151,pre:w=>w.localStorage.setItem(KEY,JSON.stringify({s:Date.now()-9e6,n:0,e:0}))});assert.equal(e.q('#kcard').style.display,'none');assert.equal(e.q('#kalert'),null);e.close();
  const d=open('dad',{pk:'bloomdad',offDays:70});assert.equal(d.q('#kstart'),null);d.q('#kick').click();assert.equal(d.q('#kc').textContent,'1 kick today');
});
