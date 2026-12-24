import test from 'node:test';import assert from 'node:assert/strict';import {open,btn,iso,inDays,tick} from './helpers.mjs';
const mom=(o={})=>open('mom',{pk:'bloom',offDays:151,...o}),dad=(o={})=>open('dad',{pk:'bloomdad',offDays:151,...o});
const swipe=(p,dx,tgt)=>{const w=p.w,a=new w.Event('touchstart',{bubbles:true}),b=new w.Event('touchend',{bubbles:true});Object.defineProperty(a,'touches',{value:[{clientX:300,clientY:300}]});Object.defineProperty(b,'changedTouches',{value:[{clientX:300+dx,clientY:305}]});(tgt||p.d.body).dispatchEvent(a);(tgt||p.d.body).dispatchEvent(b);return p.qa('.pg.on').map(x=>x.id).join()};
test('journey shows the current week, and future weeks stay sealed',()=>{
  const p=mom();assert.equal(p.q('#wk').textContent,'Week 18');assert.match(p.q('#sub').textContent,/18 weeks, 3 days/);assert.match(p.q('#size').textContent,/bell pepper/);
  for(let i=0;i<4;i++)p.q('#nxt').click();assert.equal(p.q('#wk').textContent,'Week 22');assert.match(p.q('#size').textContent,/surprise/);assert.ok(p.q('#prod').classList.contains('sealed'));assert.equal(p.q('#refl').textContent,'');
  p.q('#now').click();assert.equal(p.q('#wk').textContent,'Week 18');assert.deepEqual(p.errs,[]);
});
test('the produce picture grows steadily from week 2 to week 40',()=>{
  const p=mom({offDays:0});let last=0;p.q('#now').click();for(let i=0;i<40;i++)p.q('#prev').click();const px=[];for(let w=2;w<=40;w++){px.push(+p.q('#prod svg[viewBox]').getAttribute('width'));p.q('#nxt').click()}
  px.forEach((v,i)=>assert.ok(v>=last,`week ${i+2} got smaller`),last=px[0]);let prev=0;for(const v of px){assert.ok(v>=prev);prev=v}assert.ok(px[38]>px[0]*1.8);
});
test('kick counter is hidden until week 24 for both mom and dad',()=>{
  for(const [mk,pk] of [[mom,'bloom'],[dad,'bloomdad']]){assert.equal(mk({pk,offDays:151}).q('#kcard').style.display,'none',pk+' early');assert.equal(mk({pk,offDays:70}).q('#kcard').style.display,'',pk+' late')}
});
test('mom and dad each get their own tip and quiet word',()=>{
  const m=mom(),d=dad();assert.match(m.q('#refl').textContent,/Scans? season|Scan season/);assert.match(d.q('#refl').textContent,/scan shows/);assert.notEqual(m.q('#mom').textContent,d.q('#mom').textContent);
  assert.match(m.q('#hi').textContent,/mama/);assert.match(d.q('#hi').textContent,/dad/);assert.match(m.q('.card.mom h2').textContent,/For you, mama/);assert.match(d.q('.card.mom h2').textContent,/How you can help/);
});
test('appointments: add, expand, edit, delete, with calendar and maps buttons',()=>{
  const p=mom();p.q('#copen').click();p.q('#cn').value='Valley Women’s Health';p.q('#ca').value='123 Main St';p.q('#cadd').click();
  p.q('#popen').click();p.q('#pr').value='OB/GYN';p.q('#pn').value='Dr. Rivera';p.q('#pph').value='555-123-4567';p.q('#pc').value=p.q('#pc').options[1].value;p.q('#padd').click();
  assert.equal(p.q('#plist .av').textContent,'R');assert.match(p.q('#plist .ac').textContent,/OB\/GYN/);
  p.q('#aopen').click();assert.ok(p.q('#s-a').classList.contains('show'));p.q('#at').value='Anatomy scan';p.q('#ad').value=iso(inDays(5));p.q('#atm').value='10:30';p.q('#ap').value=p.q('#ap').options[1].value;p.q('#ap').dispatchEvent(new p.w.Event('change'));assert.ok(p.q('#ac').selectedIndex>0,'clinic fills from provider');p.q('#aadd').click();
  assert.ok(!p.q('#s-a').classList.contains('show'));const row=p.q('#alist .ai');assert.match(row.textContent,/Anatomy scan/);assert.ok(!row.classList.contains('open'));row.click();assert.ok(row.classList.contains('open'));
  assert.deepEqual(p.qa('#alist .acts .ab2').map(b=>b.className.replace('ab2','').trim()),['cal','map','map','','del']);
  const g=decodeURIComponent(p.q('#alist a.cal').href);assert.match(g,/calendar\.google\.com/);assert.match(g,/Valley Women’s Health, 123 Main St/);assert.match(g,/T103000\/\d+T113000/);assert.match(p.q('#next').textContent,/Next: Anatomy scan/);
  p.q('#alist [data-e]').click();assert.equal(p.q('#s-a-t').textContent,'Edit appointment');p.q('#at').value='Anatomy scan 2';p.q('#aadd').click();assert.match(p.q('#alist .ac b').textContent,/scan 2/);
  p.q('#alist [data-d]').click();assert.match(p.q('#alist').textContent,/Nothing scheduled/);assert.deepEqual(p.errs,[]);
});
test('swipe works anywhere on screen, but not on the fruit scene',()=>{
  const p=mom();assert.equal(swipe(p,-120,p.d.body),'pg-m');assert.equal(swipe(p,-120,p.d.documentElement),'pg-m');assert.equal(swipe(p,120),'pg-j');assert.equal(swipe(p,120),'pg-a');assert.equal(swipe(p,120),'pg-a');
  p.q('[data-t=j]').click();assert.equal(swipe(p,-120,p.q('.stage')),'pg-j');
});
test('More tab order and the share nudge',()=>{
  const p=mom({api:true,env:{BLOOM:{}}});assert.deepEqual(p.qa('#pg-m > .ph h2, #pg-m > .card > h2').map(x=>x.textContent),['Family','Sharing','Notifications','Boy or girl?','Care team','Clinics']);
  assert.ok(p.q('#nudge .nudge'));p.q('#nno').click();assert.ok(!p.q('#nudge .nudge'));
});
test('setup screen previews the due date for an IVF transfer and saves it',()=>{
  const p=open('mom'),due=inDays(161);p.q('#mode').value='ivf';p.q('#mode').dispatchEvent(new p.w.Event('change'));p.q('#dt').value=iso(inDays(-100));p.q('#dt').dispatchEvent(new p.w.Event('change'));
  assert.ok(p.q('#pv').textContent.includes(due.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})));
  p.q('#go').click();assert.equal(p.w.localStorage.getItem('bloom-due'),iso(due));assert.match(p.w.localStorage.getItem('bloom-src'),/IVF, Day 5 transfer/);assert.equal(p.q('#wk').textContent.startsWith('Week'),true);assert.deepEqual(p.errs,[]);
});
test('setup rejects an implausible due date',()=>{const p=open('mom');p.q('#dt').value=iso(inDays(600));p.q('#go').click();assert.match(p.q('#err').textContent,/doesn’t look right/);assert.equal(p.w.localStorage.getItem('bloom-due'),null)});
