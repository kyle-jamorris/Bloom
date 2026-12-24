// Weekly totals. The point of most of these: numbers only, nothing that says which family did what, and never in the way of a sync.
import test from 'node:test';import assert from 'node:assert/strict';import {open,KV,worker,tick,iso,inDays} from './helpers.mjs';
const A='A'.repeat(22),B='B'.repeat(22),C='C'.repeat(22),SECRET='pilot-secret-1';
class Log extends KV{constructor(){super();this.puts=[];this.opts={}}async put(k,v,o){this.puts.push(k);if(o)this.opts[k]=o;return super.put(k,v,o)}}
const inv=(id,tok)=>({id,name:'Grandma Sue',role:'Grandparent',tok,sh:{a:0,t:0,c:0},u:1}),hhData=(...links)=>({meta:{due:'2027-04-14',src:'IVF',u:5},A:[],P:[],C:[],inv:links});
const at=(env,when)=>{env.TEST_NOW=String(+new Date(when))},setup=(o={})=>{const env={BLOOM:new Log(),COUNTS_KEY:SECRET,...o};at(env,'2026-12-23T12:00:00Z');return env};
// Waits for the work the Worker does after answering, the way Cloudflare does.
const call=async(env,m,p,body,ek)=>{const later=[],r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:ek?{'x-ek':ek}:{},body:body?JSON.stringify(body):undefined}),env,{waitUntil:p=>later.push(p)}),j=await r.json();await Promise.all(later);return[r.status,j]};
const totals=async env=>(await call(env,'GET','/counts?key='+SECRET))[1],make=async(env,data)=>(await call(env,'POST','/h',{data}))[1];
const week=(env,i=0)=>totals(env).then(t=>{const{weekStarting,...n}=t.weeks[i];return Object.values(n)}); // [active, new, links created, links opened]

test('without the secret, or with the wrong one, the totals page does not exist',async()=>{
  const off=setup({COUNTS_KEY:undefined}),{hid,ek}=await make(off,hhData(inv(1,A)));await call(off,'GET','/h/'+hid,null,ek);await call(off,'GET','/v/'+A);
  const nothing=await call(off,'GET','/no-such-page');assert.deepEqual(nothing,[404,{error:'not found'}]);
  for(const p of ['/counts','/counts?key=','/counts?key=undefined'])assert.deepEqual(await call(off,'GET',p),nothing,p);
  assert.deepEqual([...off.BLOOM.m.keys()].map(k=>k.split(':')[0]).sort(),['h','v'],'and nothing is counted');
  const on=setup();for(const p of ['/counts','/counts?key=','/counts?key=wrong','/counts/x?key='+SECRET])assert.deepEqual(await call(on,'GET',p),nothing,p);assert.deepEqual(await call(on,'POST','/counts?key='+SECRET,{}),nothing);
  assert.equal((await call(on,'GET','/counts?key='+SECRET))[0],200);
});
test('each household and each family link counts once a week, and repeat visits write nothing',async()=>{
  const env=setup(),a=await make(env,hhData()),b=await make(env,hhData(inv(1,A)));assert.deepEqual(await week(env),[2,2,1,0]);
  env.BLOOM.puts=[];for(let i=0;i<5;i++)await call(env,'GET','/h/'+a.hid,null,a.ek);assert.deepEqual(env.BLOOM.puts,[],'already counted when it was created');
  for(let i=0;i<5;i++)await call(env,'GET','/v/'+A);assert.equal(env.BLOOM.puts.length,2,'one mark and one total');assert.deepEqual(await week(env),[2,2,1,1]);
  await call(env,'PUT','/h/'+a.hid,{data:hhData(inv(1,B),inv(2,C))},a.ek);await call(env,'PUT','/h/'+a.hid,{data:hhData(inv(1,B),inv(2,C))},a.ek);assert.deepEqual(await week(env),[2,2,3,1],'two new links, counted once');
  at(env,'2026-12-28T00:00:01Z');assert.deepEqual(await week(env),[0,0,0,0],'a new week starts on Monday');
  await call(env,'GET','/h/'+b.hid,null,b.ek);await call(env,'GET','/h/'+b.hid,null,b.ek);await call(env,'GET','/v/'+B);assert.deepEqual(await week(env),[1,0,0,1]);assert.deepEqual(await week(env,1),[2,2,3,1],'last week is kept');
});
test('wrong keys and dead links are not counted',async()=>{
  const env=setup(),{hid}=await make(env,hhData());at(env,'2026-12-30T12:00:00Z');await call(env,'GET','/h/'+hid,null,'wrong');await call(env,'GET','/h/nope',null,'x');await call(env,'GET','/v/'+A);assert.deepEqual(await week(env),[0,0,0,0]);
});
test('weeks run Monday to Sunday, including over New Year',async()=>{
  for(const[when,id,mon]of[['2026-12-27T23:59:59Z','2026-W52','2026-12-21'],['2026-12-28T00:00:00Z','2026-W53','2026-12-28'],['2027-01-03T23:59:59Z','2026-W53','2026-12-28'],['2027-01-04T00:00:00Z','2027-W01','2027-01-04'],['2029-12-31T12:00:00Z','2030-W01','2029-12-31']]){
    const env=setup();at(env,when);await make(env,hhData());assert.ok(env.BLOOM.m.has('counts:'+id),when+' is '+id);assert.equal((await totals(env)).weeks[0].weekStarting,mon);}
});
test('the totals hold numbers only, and the household record and what phones receive are unchanged',async()=>{
  const env=setup(),{hid,ek}=await make(env,hhData(inv(1,A)));await call(env,'GET','/v/'+A);
  const[,j]=await call(env,'GET','/h/'+hid,null,ek);assert.deepEqual(Object.keys(j).sort(),['data','rev']);assert.deepEqual(Object.keys(j.data.meta).sort(),['due','src','u']);assert.equal(j.rev,1,'being counted is not a change');
  assert.deepEqual(Object.keys(JSON.parse(env.BLOOM.m.get('h:'+hid))).sort(),['data','ekh','rev']);assert.deepEqual(JSON.parse(env.BLOOM.m.get('v:'+A)),{hid,iid:1});
  const kept=JSON.parse(env.BLOOM.m.get('counts:2026-W52'));assert.deepEqual(kept,{active:1,new:1,made:1,opened:1});
  const t=JSON.stringify(await totals(env));for(const x of [hid,ek,A,'Grandma','2027-04-14'])assert.ok(!t.includes(x),x);
  for(const k of env.BLOOM.m.keys())assert.match(k,/^(h|v|seen:h|seen:v|counts):[\w-]+$/);
});
test('the "already counted" marks erase themselves when the week ends, and go with the household or link',async()=>{
  const env=setup(),{hid,ek}=await make(env,hhData(inv(1,A),inv(2,B)));await call(env,'GET','/v/'+A);await call(env,'GET','/v/'+B);
  for(const k of ['seen:h:'+hid,'seen:v:'+A])assert.equal(env.BLOOM.opts[k].expiration,Date.UTC(2026,11,28,1)/1000,k);
  await call(env,'PUT','/h/'+hid,{data:hhData(inv(2,B))},ek);assert.ok(!env.BLOOM.m.has('seen:v:'+A),'removed link');
  await call(env,'DELETE','/h/'+hid,null,ek);assert.deepEqual([...env.BLOOM.m.keys()],['counts:2026-W52'],'only the totals are left');
  at(env,'2026-12-27T23:59:58Z');const late=await make(env,hhData());assert.ok(env.BLOOM.opts['seen:h:'+late.hid].expiration*1000-env.TEST_NOW>6e4,'Cloudflare refuses anything under a minute');
});
test('totals right now: active links and households with at least one, worked out only when asked',async()=>{
  const env=setup(),a=await make(env,hhData(inv(1,A),inv(2,B)));await make(env,hhData(inv(1,C)));await make(env,hhData());
  assert.deepEqual((await totals(env)).rightNow,{activeFamilyLinks:3,householdsWithAFamilyLink:2});
  await call(env,'PUT','/h/'+a.hid,{data:hhData({...inv(1,''),del:true},inv(2,B))},a.ek);assert.deepEqual((await totals(env)).rightNow,{activeFamilyLinks:2,householdsWithAFamilyLink:2});
  await call(env,'DELETE','/h/'+a.hid,null,a.ek);assert.deepEqual((await totals(env)).rightNow,{activeFamilyLinks:1,householdsWithAFamilyLink:1});
  let lists=0;const real=env.BLOOM.list;env.BLOOM.list=function(o){lists++;return real.call(this,o)};await call(env,'GET','/v/'+C);assert.equal(lists,0);await totals(env);assert.equal(lists,1);
  env.BLOOM.list=async()=>{throw new Error('limit')};const t=await totals(env);assert.deepEqual(t.rightNow,{activeFamilyLinks:null,householdsWithAFamilyLink:null});assert.equal(t.weeks[0].householdsActive,3,'the weekly numbers still show');
});
test('if counting breaks or hangs, requests carry on as normal',async()=>{
  for(const bad of [()=>Promise.reject(new Error('429')),()=>new Promise(()=>{})]){
    const env=setup(),K=env.BLOOM;for(const f of ['get','put','delete']){const real=K[f].bind(K);K[f]=(k,...a)=>/^(seen|counts):/.test(k)?bad():real(k,...a)}
    const go=async(m,p,b,ek)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:ek?{'x-ek':ek}:{},body:b?JSON.stringify(b):undefined}),env,{waitUntil(){}});return[r.status,await r.json()]};
    const[s,{hid,ek}]=await go('POST','/h',{data:hhData(inv(1,A))});assert.equal(s,200);assert.equal((await go('GET','/h/'+hid,null,ek))[0],200);assert.equal((await go('GET','/v/'+A))[0],200);assert.equal((await go('PUT','/h/'+hid,{data:hhData()},ek))[1].rev,2);assert.equal((await go('DELETE','/h/'+hid,null,ek))[0],200);}
});
test('a total that hits the one-save-a-second limit is tried once more',async()=>{
  const env=setup(),K=env.BLOOM,real=K.put.bind(K);let n=0;K.put=async(k,...a)=>{if(/^counts:/.test(k)&&!n++)throw new Error('429');return real(k,...a)};await make(env,hhData());assert.deepEqual(await week(env),[1,1,0,0]);
});
test('opening the app on both phones is one active household and saves nothing extra',async()=>{
  const env=setup(),d=hhData();d.meta={due:iso(inDays(151)),src:'IVF',u:5};delete env.TEST_NOW;const h=await make(env,d),pre=pk=>w=>{w.localStorage.setItem(pk+'-hh',JSON.stringify(h));w.localStorage.setItem(pk+'-metau','5');w.localStorage.setItem(pk+'-src','IVF')};
  const m=open('mom',{pk:'bloom',offDays:151,src:'IVF',api:true,env,pre:pre('bloom')}),f=open('dad',{pk:'bloomdad',offDays:151,src:'IVF',api:true,env,pre:pre('bloomdad')});await tick(500);
  assert.equal(m.q('#syncst').textContent,'Synced just now');assert.equal(f.q('#syncst').textContent,'Synced just now');assert.equal(JSON.parse(env.BLOOM.m.get('h:'+h.hid)).rev,1);assert.equal((await week(env))[0],1);assert.deepEqual(m.errs,[]);
});
