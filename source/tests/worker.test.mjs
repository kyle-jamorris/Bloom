import test from 'node:test';import assert from 'node:assert/strict';import {worker,KV} from './helpers.mjs';
const env={BLOOM:new KV(),ALLOWED_ORIGIN:'https://kyle-jamorris.github.io'},O='https://kyle-jamorris.github.io';
const call=async(m,p,body,ek,raw)=>{const r=await worker.fetch(new Request('https://w.test'+p,{method:m,headers:{'content-type':'application/json',...(ek?{'x-ek':ek}:{}),Origin:O},body:raw??(body?JSON.stringify(body):undefined)}),env);return[r.status,await r.json(),r.headers.get('access-control-allow-origin')]};
const A='A'.repeat(22),B='B'.repeat(22);
const data={meta:{due:'2027-04-14',src:'IVF',u:5},A:[{id:1,n:'Anatomy scan',d:'2027-01-05',t:'10:30',p:'7',c:'9',u:1},{id:2,n:'Gone',d:'2027-01-06',del:true,u:2}],P:[{id:7,role:'OB/GYN',name:'Dr. Rivera',phone:'555-1234',c:'9',u:1}],C:[{id:9,name:'Valley Women’s Health',addr:'123 Main',u:1}],inv:[{id:100,name:'Grandma',role:'Grandparent',tok:A,sh:{a:0,t:0,c:0},u:1},{id:101,name:'Aunt Jo',role:'Aunt or uncle',tok:B,sh:{a:1,t:1,c:0},u:1}]};
let hid,ek;
test('creates a household and enforces the secret key',async()=>{
  const [s,j,o]=await call('POST','/h',{data});assert.equal(s,200);assert.ok(j.hid&&j.ek);assert.equal(o,O);({hid,ek}=j);
  assert.equal((await call('GET','/h/'+hid,null,'wrong'))[0],403);assert.equal((await call('GET','/h/'+hid))[0],403);assert.equal((await call('GET','/h/nope',null,ek))[0],404);
  assert.equal((await call('GET','/h/'+hid,null,ek))[1].data.A.length,2);
});
test('default family view shows baby development only; extras only when toggled',async()=>{
  let [s,v]=await call('GET','/v/'+A);assert.equal(s,200);assert.deepEqual(Object.keys(v).sort(),['due','n','name','role','sh']);
  [s,v]=await call('GET','/v/'+B);assert.equal(s,200);assert.equal(v.appts.length,1);assert.equal(v.appts[0].c,'');assert.equal(v.appts[0].p,'7');assert.equal(v.clinics,undefined);
  assert.ok(!JSON.stringify(v).includes('555'),'phone numbers never leave the server');assert.equal(v.team[0].c,'');
});
test('toggling, editing and revoking take effect immediately',async()=>{
  data.inv[0].sh={a:1,t:1,c:1};data.inv[1].del=true;data.inv[1].tok='';
  assert.equal((await call('PUT','/h/'+hid,{data},ek))[0],200);
  const [,v]=await call('GET','/v/'+A);assert.equal(v.clinics[0].addr,'123 Main');assert.equal(v.appts[0].c,'9');
  assert.equal((await call('GET','/v/'+B))[0],404);assert.equal((await call('GET','/v/'+'C'.repeat(22)))[0],404);
});
test('rejects hijacked tokens, bad JSON and oversized data',async()=>{
  assert.equal((await call('POST','/h',{data:{...data,inv:[{id:5,name:'x',role:'y',tok:A,sh:{}}]}}))[0],409);
  assert.equal((await call('PUT','/h/'+hid,null,ek,'{not json'))[0],400);
  assert.equal((await call('PUT','/h/'+hid,{data:{meta:{due:'2027-01-01'},A:[{n:'x'.repeat(70000)}]}},ek))[0],413);
});
test('deleting wipes the household and its links; other origins get no CORS access',async()=>{
  assert.equal((await call('DELETE','/h/'+hid,null,ek))[0],200);assert.equal((await call('GET','/v/'+A))[0],404);assert.equal((await call('GET','/h/'+hid,null,ek))[0],404);
  const r=await worker.fetch(new Request('https://w.test/h/x',{method:'OPTIONS',headers:{Origin:'https://evil.test'}}),env);assert.equal(r.headers.get('access-control-allow-origin'),O);
});
