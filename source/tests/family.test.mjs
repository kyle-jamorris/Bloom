import test from 'node:test';import assert from 'node:assert/strict';import {open,KV,createHousehold,iso,inDays,tick} from './helpers.mjs';
const env={BLOOM:new KV()},A='G'.repeat(22),B='H'.repeat(22),IOS=w=>Object.defineProperty(w.navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'});
const data={meta:{due:iso(inDays(151)),src:'x',u:9},A:[{id:1,n:'Anatomy scan',d:iso(inDays(4)),t:'10:30',p:'7',c:'9',u:1}],P:[{id:7,role:'OB/GYN',name:'Dr. Rivera',phone:'555',c:'9',u:1}],C:[{id:9,name:'Valley Women’s Health',addr:'123 Main St',u:1}],inv:[{id:1,name:'Grandma Sue',role:'Grandparent',tok:A,sh:{a:0,t:0,c:0},u:1},{id:2,name:'Aunt Jo',role:'Aunt or uncle',tok:B,sh:{a:1,t:1,c:1},u:1}]};
await createHousehold(env,data);
const fam=(q,pre)=>open('family',{api:true,env,url:'https://x.test/family/'+q,pre});
test('each family member sees only what their link allows',async()=>{
  const g=fam('?t='+A);await tick(300);assert.equal(g.q('#hi').textContent,'Hello, Grandma Sue 💛');assert.equal(g.q('#wk').textContent,'Week 18');assert.equal(g.qa('.ai').length,0);assert.match(g.q('#refl').textContent,/text before a scan is a gift/);assert.deepEqual(g.errs,[]);
  const a=fam('?t='+B);await tick(300);assert.deepEqual(a.qa('h2.sec').map(x=>x.textContent),['Upcoming appointments','Care team','Clinics']);assert.equal(a.qa('.ab2.map').length,2);assert.ok(!a.d.body.textContent.includes('555'));assert.match(a.q('#refl').textContent,/Scan season/);
});
test('future weeks are sealed for family too',async()=>{const g=fam('?t='+A);await tick(300);for(let i=0;i<4;i++)g.q('#nxt').click();assert.match(g.q('#size').textContent,/surprise/);assert.equal(g.q('#refl').textContent,'')});
test('old # links keep working and are rewritten to ?t= so Add to Home Screen keeps them',async()=>{
  const g=fam('#'+A,IOS);await tick(300);assert.equal(g.q('#hi').textContent,'Hello, Grandma Sue 💛');assert.ok(g.w.location.search.includes('t='));assert.equal(g.w.location.hash,'');
});
test('iPhone install tip shows once in Safari, never in the installed app',async()=>{
  const g=fam('?t='+A,IOS);await tick(300);assert.ok(g.q('#inst'));g.q('#instx').click();assert.ok(!g.q('#inst'));assert.equal(g.w.localStorage.getItem('bloomfam-nobanner'),'1');
  const s=fam('?t='+A,w=>{IOS(w);Object.defineProperty(w.navigator,'standalone',{value:true})});await tick(300);assert.ok(!s.q('#inst'));
});
test('paste screen opens a link from the clipboard; removed links explain themselves',async()=>{
  const p=fam('',w=>Object.defineProperty(w.navigator,'clipboard',{value:{readText:()=>Promise.resolve('https://x.test/family/?t='+A)}}));await tick(200);assert.ok(p.q('#pl'));p.q('#ppb').click();await tick(50);p.q('#pgo').click();await tick(300);assert.equal(p.q('#hi').textContent,'Hello, Grandma Sue 💛');
  const bad=fam('?t='+'Z'.repeat(22));await tick(300);assert.match(bad.q('.intro').textContent,/^This page is resting\.There’s nothing you need to do\./);assert.equal(bad.w.localStorage.getItem('bloomfam-tok'),'');
});
test('with no signal a relative sees a plain page, never a saved week, and it loads once the signal is back',async()=>{
  let real;const o=fam('',w=>{w.localStorage.setItem('bloomfam-tok',A);w.localStorage.setItem('bloomfam-cache',JSON.stringify({name:'Cached',role:'Friend',due:iso(inDays(151)),sh:{}}));real=w.fetch;w.fetch=()=>Promise.reject(new Error('offline'))});assert.equal(o.q('#app').textContent,'');await tick(200);
  assert.equal(o.q('#app').textContent,'We can’t load this page right now.');assert.equal(o.w.localStorage.getItem('bloomfam-cache'),'','the copy an older version saved is cleared');
  o.w.fetch=real;o.w.dispatchEvent(new o.w.Event('online'));await tick(300);assert.equal(o.q('#hi').textContent,'Hello, Grandma Sue 💛');assert.equal(o.w.localStorage.getItem('bloomfam-cache'),'');assert.deepEqual(o.errs,[]);
});
