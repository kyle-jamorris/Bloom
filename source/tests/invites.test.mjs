import test from 'node:test';import assert from 'node:assert/strict';import {open,btn,KV,tick,view,createHousehold} from './helpers.mjs';
test('invites: link ready screen, expandable cards, edit, copy and remove',async()=>{
  const env={BLOOM:new KV()},p=open('mom',{pk:'bloom',offDays:151,api:true,env});await tick(250);let copied=null;
  Object.defineProperty(p.w.navigator,'clipboard',{value:{writeText:t=>{copied=t;return Promise.resolve()}}});
  p.q('#iopen').click();assert.ok(!p.q('#s-i').classList.contains('show'));assert.match(p.q('#syncst').textContent,/Turn on sharing first/);
  btn(p,'Turn on sharing').click();await tick(400);
  p.q('#iopen').click();p.q('#in').value='Grandma Sue';p.q('#ir').value='Grandparent';p.q('#iadd').click();await tick(500);
  assert.equal(p.q('#s-i-t').textContent,'Link ready');const link=p.q('#ilk').value;assert.match(link,/\/family\/\?t=[\w-]{20,}/);assert.ok(!link.includes('#'));
  const tok=link.split('?t=')[1];p.q('#icp').click();assert.equal(copied,link);assert.equal((await view(env,tok))[0],200);p.q('#idone').click();assert.ok(!p.q('#s-i').classList.contains('show'));
  const card=p.q('#ilist .ai');assert.ok(!card.classList.contains('open'));card.click();assert.ok(card.classList.contains('open'));assert.deepEqual(p.qa('#ilist .acts .ab2').map(b=>b.textContent.trim()),['Copy link','Edit','Remove']);
  p.q('[data-ie]').click();assert.equal(p.q('#in').value,'Grandma Sue');p.q('#in').value='Grandma Susan';p.q('#ia').checked=true;p.q('#iadd').click();await tick(1300);
  assert.equal(p.q('#ilist .ac b').textContent,'Grandma Susan');assert.match(p.q('#ilist .ac').textContent,/appointments/);const v=await view(env,tok);assert.equal(v[1].name,'Grandma Susan');assert.ok('appts' in v[1]);
  p.q('#ilist .ai').click();p.q('[data-ix]').click();await tick(1300);assert.match(p.q('#ilist').textContent,/No one invited yet/);assert.equal((await view(env,tok))[0],404);assert.deepEqual(p.errs,[]);
});
test('invites: a long family list folds into one row that opens with a tap',async()=>{
  const env={BLOOM:new KV()},p=open('dad',{pk:'bloomdad',offDays:151,api:true,env});await tick(250);btn(p,'Turn on sharing').click();await tick(400);
  const add=async n=>{p.q('#iopen').click();p.q('#in').value=n;p.q('#iadd').click();await tick(60);p.q('#idone').click()};
  await add('Ann');await add('Ben');assert.equal(p.q('#ifold').style.display,'none');assert.ok(!p.q('#ilist').hidden);
  await add('Cora');await add('Dan <b>');const f=p.q('#ifold');assert.notEqual(f.style.display,'none');assert.ok(p.q('#ilist').hidden);assert.match(f.textContent,/4 people/);assert.match(f.textContent,/Ann, Ben and 2 more/);
  f.click();assert.ok(!p.q('#ilist').hidden);assert.equal(f.getAttribute('aria-expanded'),'true');assert.equal(p.qa('#ilist .ai').length,4);assert.match(p.q('#ilist').textContent,/Dan <b>/);
  p.q('#ilist .ai').click();assert.ok(p.q('#ilist .ai').classList.contains('open'));f.click();assert.ok(p.q('#ilist').hidden);assert.deepEqual(p.errs,[]);
});
test('server: more than 40 invited people keep working links',async()=>{
  const env={BLOOM:new KV()},inv=Array.from({length:90},(_,i)=>({id:i+1,tok:'person-'+String(i+1).padStart(3,'0')+'-abcdefghijkl',name:'P'+(i+1),role:'Friend',sh:{a:0,t:0,c:0},u:1}));
  await createHousehold(env,{meta:{due:'2027-08-01',src:'x',u:1},A:[],P:[],C:[],inv});
  assert.equal((await view(env,inv[0].tok))[0],200);assert.equal((await view(env,inv[89].tok))[0],200);
});
