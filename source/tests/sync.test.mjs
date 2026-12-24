import test from 'node:test';import assert from 'node:assert/strict';import {open,btn,KV,iso,inDays,tick,view} from './helpers.mjs';
test('partner pairing, two-way sync, deletes, invites and turning sharing off',async()=>{
  const env={BLOOM:new KV()},mom=open('mom',{pk:'bloom',offDays:151,api:true,env});await tick(250);
  mom.q('#copen').click();mom.q('#cn').value='Valley Women’s Health';mom.q('#ca').value='123 Main St';mom.q('#cadd').click();
  mom.q('#aopen').click();mom.q('#at').value='Anatomy scan';mom.q('#ad').value=iso(inDays(5));mom.q('#atm').value='10:30';mom.q('#aadd').click();
  assert.deepEqual(mom.qa('#syncb button').map(b=>b.textContent),['Turn on sharing','I have a code']);
  btn(mom,'Turn on sharing').click();await tick(300);assert.ok(mom.w.localStorage.getItem('bloom-hh'));assert.deepEqual(mom.qa('#syncb button').map(b=>b.textContent),['Send partner code','Sync now','Turn off and delete shared data']);
  btn(mom,'Send partner code').click();assert.match(mom.prompted,/^BLOOM1\./);
  // dad's phone joins from his setup screen
  const dad=open('dad',{api:true,env});await tick(150);assert.ok(dad.q('#sjoin'));dad.q('#sjoin').click();dad.q('#sjc').value=mom.prompted;dad.q('#sjgo').click();await tick(400);
  assert.equal(dad.q('#wk').textContent,'Week 18');assert.match(dad.q('#alist').textContent,/Anatomy scan/);assert.match(dad.q('#clist').textContent,/Valley Women/);assert.match(dad.q('#srcline').textContent,/IVF/);
  // dad adds a provider; mom receives it
  dad.q('#popen').click();dad.q('#pr').value='OB/GYN';dad.q('#pn').value='Dr. Rivera';dad.q('#padd').click();await tick(1400);btn(mom,'Sync now').click();await tick(400);assert.match(mom.q('#plist').textContent,/Dr\. Rivera/);
  // invites sync both ways; deleting an appointment propagates
  mom.q('#iopen').click();mom.q('#in').value='Grandma Sue';mom.q('#ir').value='Grandparent';mom.q('#iadd').click();await tick(500);
  const tok=mom.q('#ilk').value.split('?t=')[1];assert.equal((await view(env,tok))[0],200);btn(dad,'Sync now').click();await tick(400);assert.equal(dad.qa('#ilist .ai').length,1);
  mom.q('#alist [data-d]').click();await tick(1400);btn(dad,'Sync now').click();await tick(400);assert.match(dad.q('#alist').textContent,/Nothing scheduled/);
  btn(mom,'Turn off and delete shared data').click();await tick(300);assert.equal(mom.q('#syncst').textContent,'Sharing is off.');assert.equal(env.BLOOM.m.size,0);assert.equal((await view(env,tok))[0],404);
  assert.deepEqual(mom.errs,[]);assert.deepEqual(dad.errs,[]);
});
test('sync errors show the real cause instead of a vague message',async()=>{
  const env={BLOOM:new KV()},p=open('mom',{pk:'bloom',offDays:151,api:true,env,pre:w=>{w.fetch=()=>Promise.reject(new Error('Load failed'))}});await tick(250);
  btn(p,'Turn on sharing').click();await tick(200);assert.match(p.q('#syncst').textContent,/Load failed/);
});
