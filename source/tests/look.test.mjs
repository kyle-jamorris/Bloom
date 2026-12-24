import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {open,root} from './helpers.mjs';
const XP=JSON.parse(fs.readFileSync(path.join(root,'src/data/explore.json'),'utf8')),at=w=>open('mom',{pk:'bloom',offDays:280-7*w});
test('look closer: opens from the baby, explains this week, and never shows a later week',()=>{
  for(const w of [2,5,9,12,20,28,40]){
    const p=at(w);p.q('#baby').click();assert.ok(p.q('#look'),'week '+w);
    const seen=()=>p.qa('#look [data-i]').map(b=>XP.find(i=>i.id===b.dataset.i).week);
    assert.ok(seen().length>0&&seen().every(x=>x<=w));
    for(let k=0;k<p.qa('#look [data-sys]').length;k++){p.qa('#look [data-sys]')[k].click();assert.ok(seen().every(x=>x<=w),'week '+w)}
    p.q('#lookx').click();assert.ok(!p.q('#look'));assert.deepEqual(p.errs,[]);
  }
});
test('look closer: everything new is named on the picture and listed below, and tapping either one opens its page and comes back',()=>{
  for(const w of [4,8,16,24,36,40]){
    const p=at(w);p.q('#baby').click();const ids=s=>p.qa('#look '+s).map(b=>b.dataset.i).sort(),on=ids('.xp-labs [data-i]');
    assert.ok(on.length,'week '+w);assert.deepEqual(on,ids('.xp-body>.xp-row'),'week '+w);
    for(const place of['.xp-labs','.xp-body>'])for(const id of on){
      p.q(`#look ${place}${place.endsWith('>')?'':' '}[data-i="${id}"]`).click();const i=XP.find(x=>x.id===id),t=p.q('#look .xp-body').textContent;
      assert.equal(p.q('#look .xp-body h3').textContent,i.title);for(const x of[i.what,i.how,i.why,'How it works','Why it matters'])assert.ok(t.includes(x),id);
      assert.equal(p.q('#look a').href,i.source);assert.equal(p.qa('#look .xp-labs button').length,0);
      assert.equal(p.q('#look [data-back]').textContent,'‹ Back to week '+w);p.q('#look [data-back]').click();assert.deepEqual(ids('.xp-labs [data-i]'),on);
    }
    assert.deepEqual(p.errs,[]);
  }
});
test('look closer: “Next” walks through everything new and returns to the start; an earlier item says when it began',()=>{
  const p=at(24);p.q('#baby').click();const n=p.qa('#look .xp-labs button').length,seen=[];p.q('#look .xp-row').click();
  for(let k=0;k<n;k++){seen.push(p.q('#look h3').textContent);if(p.q('#look .xp-next'))p.q('#look .xp-next').click()}
  assert.equal(new Set(seen).size,n);assert.equal(p.q('#look h3').textContent,seen[0]);p.q('#look [data-back]').click();
  p.q('#look [data-sys]').click();p.q('#look .xp-sys .xp-row').click();assert.match(p.q('#look .xp-meta').textContent,/since week \d+/);assert.deepEqual(p.errs,[]);
});
test('look closer: a sealed week can’t be opened',()=>{const p=at(10);p.q('#nxt').click();assert.ok(p.q('#baby').disabled);p.q('#baby').click();assert.ok(!p.q('#look'))});
test('look closer: every item is complete, links to a real https source, and never mentions the baby’s sex',()=>{
  assert.equal(new Set(XP.map(i=>i.id)).size,XP.length);
  for(const i of XP){assert.match(i.source,/^https:\/\//,i.id);assert.doesNotMatch([i.title,i.what,i.how,i.why].join(' '),/\b(boy|girl|he|she|his|her|him)\b/i,i.id);if(i.follows)assert.ok(XP.find(x=>x.id===i.follows).week<i.week,i.id)}
  for(let w=2;w<40;w++)assert.ok(XP.some(i=>i.week===w||i.week===w+1),'gap at '+w);
});
test('blanket: one square per week so far, tapping one goes there, and it’s finished at week 40',()=>{
  const p=at(16);p.q('#allb').click();assert.equal(p.qa('#bk [data-w]').length,15);assert.match(p.q('#bk h2').textContent,/so far/);
  p.q('#bk [data-w="7"]').dispatchEvent(new p.w.Event('click',{bubbles:true}));assert.ok(!p.q('#bk'));assert.equal(p.q('#wk').textContent,'Week 7');
  p.q('#sqs [data-w="9"]').dispatchEvent(new p.w.Event('click',{bubbles:true}));assert.equal(p.q('#wk').textContent,'Week 9');assert.deepEqual(p.errs,[]);
  const e=at(40);e.q('#allb').click();assert.equal(e.qa('#bk [data-w]').length,39);assert.match(e.q('#bk h2').textContent,/finished/);
});
test('the app calls itself Knit Together, and saved-data names are unchanged',()=>{
  for(const n of ['mom','dad','family']){const p=open(n,n==='family'?{}:{pk:n==='mom'?'bloom':'bloomdad',offDays:150});assert.match(p.d.title,/Knit Together/);assert.doesNotMatch(p.d.body.textContent.replace(/<script[\s\S]*/,''),/Bloom doesn|open Bloom/)}
});
test('look closer: steps back and forward a week at a time, and stops at this week',()=>{
  const p=at(12);p.q('#baby').click();const go=n=>p.q(`#look [data-go="${n}"]`),tag=()=>p.q('#look .xp-tag').textContent;
  assert.equal(tag(),'Week 12');assert.equal(go(1).style.visibility,'hidden');go(1).click();assert.equal(tag(),'Week 12');assert.match(go(-1).textContent,/Week 11/);
  go(-1).click();go(-1).click();assert.equal(tag(),'Week 10');assert.match(go(1).textContent,/Week 11/);assert.ok(p.qa('#look [data-i]').every(b=>XP.find(i=>i.id===b.dataset.i).week<=10));
  for(let i=0;i<20;i++)go(-1).click();assert.equal(tag(),'Week 2');assert.equal(go(-1).style.visibility,'hidden');for(let i=0;i<20;i++)go(1).click();assert.equal(tag(),'Week 12');
  p.q('#lookx').click();p.q('#prev').click();p.q('#prev').click();p.q('#baby').click();assert.equal(tag(),'Week 10');go(1).click();go(1).click();assert.equal(tag(),'Week 12');assert.deepEqual(p.errs,[]);
});
test('the lamb knits back and forth: each row starts where the last one ended, and it turns to face the way it’s going',()=>{
  const p=at(40),x=()=>+p.q('#lb').style.transform.match(/-?[\d.]+/)[0],left=()=>/scale\(-/.test(p.q('#lbk').innerHTML),sq=w=>+p.q(`#sqs [data-w="${w}"] rect`).getAttribute('x');
  const walk=[];for(let w=40;w>=2;w--){walk[w]=[x(),left(),sq(w)];p.q('#prev').click()}
  for(let w=2;w<=40;w++){const back=Math.floor((w-2)/5)%2===1;assert.equal(walk[w][1],back,'facing, week '+w);assert.equal(walk[w][2],(back?4-(w-2)%5:(w-2)%5)*78,'square, week '+w)}
  for(const w of [6,11,16,21,26,31,36]){assert.equal(walk[w][0],walk[w+1][0],'turns in place after week '+w);assert.notEqual(walk[w][1],walk[w+1][1])}assert.deepEqual(p.errs,[]);
});
test('no two squares that touch are the same color',()=>{
  const p=at(40);p.q('#allb').click();const c={};for(const g of p.qa('#bk [data-w]').map(q=>q.querySelector('rect')))c[g.getAttribute('x')/66+','+g.getAttribute('y')/74]=g.getAttribute('fill');assert.equal(Object.keys(c).length,39);
  for(const k of Object.keys(c)){const[x,y]=k.split(',').map(Number);for(const n of [`${x+1},${y}`,`${x},${y+1}`])if(c[n])assert.notEqual(c[k],c[n],k+' and '+n)}
});
test('the week is spread out on the page: something growing from day four, the quiet word from day six, and nothing is ever locked',()=>{
  for(const[role,pk]of[['mom','bloom'],['dad','bloomdad']])for(let d=0;d<7;d++){
    const p=open(role,{pk,offDays:280-(24*7+d)}),f=p.q('#fresh'),t=f.textContent,now=XP.find(i=>i.week===24&&i.lead),fp=p.q('#fp'),word=p.q('#refl').textContent;
    assert.equal(fp.hidden,d<3);if(d<3)assert.equal(t,'');else if(d<5){assert.match(t,/Growing this week/);assert.ok(t.includes(now.title)&&t.includes(now.what));p.q('#fresh button').click();assert.equal(p.q('#look .xp-body h3').textContent,now.title);p.q('#look [data-back]').click();assert.ok(p.q('#look .xp-labs button'));p.q('#lookx').click();assert.ok(fp.textContent.includes(now.title));fp.click();assert.equal(p.q('#look .xp-body h3').textContent,now.title);p.q('#lookx').click()}
    else{assert.match(t,/A quiet word for today/);assert.ok(word&&t.includes(word))}
    assert.equal(p.q('.rw').style.display,d>4?'none':'','the quiet word shows once, day '+d);
    p.q('#prev').click();assert.equal(p.q('#fresh').textContent,'','only on this week');assert.ok(fp.hidden);assert.equal(p.q('.rw').style.display,'');p.q('#nxt').click();p.q('#nxt').click();assert.equal(p.q('#fresh').textContent,'');assert.deepEqual(p.errs,[]);
  }
  assert.equal(open('mom',{pk:'bloom',offDays:-8}).q('#fresh').textContent,'');
});
