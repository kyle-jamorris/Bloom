import test from 'node:test';import assert from 'node:assert/strict';import fs from 'fs';import os from 'os';import path from 'path';import {spawnSync} from 'child_process';
import {open,site,root,KV,createHousehold,iso,inDays,tick} from './helpers.mjs';
const lines=f=>fs.readFileSync(path.join(root,'src',f),'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#')).map(l=>l.split(' | ').map(x=>x.trim()));
const page=n=>fs.readFileSync(path.join(site(),n,'index.html'),'utf8'),weekOf=w=>280-7*w,all=Array.from({length:39},(_,i)=>i+2);
const parents=[['mom','bloom'],['dad','bloomdad']],at=(name,pk,w,seen)=>open(name,{pk,offDays:weekOf(w),pre:win=>{if(seen!==undefined)win.localStorage.setItem(pk+'-seen',String(seen))}});
// Opens a page at week 40 and calls look(week) on every week from 2 to 40.
const walk=(p,look)=>{for(let i=0;i<38;i++)p.q('#prev').click();for(const w of all){assert.equal(p.q('#wk').textContent,'Week '+w);look(w);if(w<40)p.q('#nxt').click()}};
const SAFE={},STILL=[];for(const[r,t]of lines('data/safety.txt')){const[w,e]=r.split('-').map(Number);(SAFE[w]=SAFE[w]||[]).push(t);if(e)STILL.push([w,e,t])}

test('full term is celebrated at week 39, not week 37',()=>{
  for(const[name,pk]of parents){
    for(const w of [37,38])assert.equal(at(name,pk,w,36).q('#celeb').textContent,'',`${name} week ${w}`);
    for(const seen of [36,37]){const p=at(name,pk,39,seen);assert.match(p.q('#celeb').textContent,/^Full term!Baby is full term and ready for the world\./,`${name}, last celebrated week ${seen}`);assert.equal(p.w.localStorage.getItem(pk+'-seen'),'39')}
  }
  for(const f of ['data/weekly.txt','data/milestones.txt','data/safety.txt','messages/mom.txt','messages/dad.txt','messages/grandparent.txt','messages/friends.txt'])for(const r of lines(f))if(parseInt(r[0])<39)assert.doesNotMatch(r.join(' '),/full[- ]term/i,`${f} week ${r[0]}`);
});
test('baby never gets shorter or lighter from one week to the next',()=>{
  const r=lines('data/produce.txt').map(x=>[+x[0],+x[2],+x[3]]);assert.equal(r.length,39);
  for(let i=1;i<r.length;i++){const[w,cm,g]=r[i],[,c0,g0]=r[i-1];assert.ok(cm>=c0&&g>=g0,`week ${w} got smaller`);if(w>=4)assert.ok(cm>c0,`week ${w} did not get longer`);if(w>=7)assert.ok(g>g0,`week ${w} did not get heavier`);if(w>=21)assert.ok(cm-c0<2,`week ${w} jumps ${cm-c0} cm`)}
  assert.deepEqual([20,24,25,40].map(w=>r[w-2].slice(1)),[[25.6,331],[32.2,670],[33.7,785],[51.2,3619]]);
});
test('the switch from head-to-rump to head-to-heel is explained where it happens',()=>{
  const p=at('mom','bloom',21);p.q('#prev').click();assert.match(p.q('#fn').textContent,/Now measured head to heel/);p.q('#prev').click();assert.match(p.q('#fn').textContent,/head to rump$/);p.q('#now').click();assert.equal(p.q('#fn').textContent,'Length measured head to heel');
});
test('every week has its own text for everyone, and mom and dad see it',()=>{
  const rows=lines('data/weekly.txt');assert.deepEqual(rows.map(r=>+r[0]),all);
  for(const c of [1,2,3]){assert.ok(rows.every(r=>r[c]),'an empty part');assert.equal(new Set(rows.map(r=>r[c])).size,39,`part ${c} repeats a week`)}
  for(const[i,[name,pk]]of parents.entries()){const p=at(name,pk,40);walk(p,w=>{assert.equal(p.q('#dev').textContent,rows[w-2][1]);assert.equal(p.q('#mom').textContent,rows[w-2][2+i])});assert.deepEqual(p.errs,[])}
});
test('every week has its own drawing, and the size line names it properly',()=>{
  const ic=JSON.parse(fs.readFileSync(path.join(root,'src/data/icons.json'),'utf8')),names=lines('data/produce.txt').map(r=>r[1]);
  assert.equal(new Set(names).size,38,'only weeks 2 and 3 share a name');assert.equal(new Set(all.map(w=>ic.P[w])).size,38,'only weeks 2 and 3 share a drawing');
  for(const w of all){const v=ic.VB[w].split(' ').map(Number);assert.ok(v.length===4&&v.every(Number.isFinite)&&v[2]===v[3],'week '+w)}
  const p=at('mom','bloom',40),said={};walk(p,w=>{said[w]=p.q('#size').textContent;assert.equal(p.q('#size b').textContent,names[w-2]);assert.match(said[w],/^Baby is about the size of (an?|a head of) \S/)});
  assert.deepEqual([5,16,21,22,27,39].map(w=>said[w]),['Baby is about the size of a sesame seed','Baby is about the size of an avocado','Baby is about the size of an ear of corn','Baby is about the size of a head of romaine lettuce','Baby is about the size of a bunch of bananas','Baby is about the size of a Hubbard squash']);
});
test('safety notes show in their own week for mom and dad, and stay sealed until then',()=>{
  assert.equal(Object.values(SAFE).flat().length,19);
  for(const[name,pk]of parents){
    const p=at(name,pk,40),box=p.q('#safe');walk(p,w=>{const k=STILL.filter(x=>x[0]<w&&x[1]>=w).map(x=>x[2]);assert.equal(box.hidden,!SAFE[w]&&!k.length,`${name} week ${w}`);assert.deepEqual(p.qa('#safe li').map(x=>x.textContent),k,`${name} week ${w}`);assert.deepEqual(p.qa('#safe p').map(x=>x.textContent),SAFE[w]||[],`${name} week ${w}`)});
    assert.equal(p.q('#safe h3').textContent,name==='dad'?'Good to know for her':'Good to know');assert.equal(STILL.length,8);assert.deepEqual(p.errs,[]);
    const q=at(name,pk,27);assert.equal(q.q('#safe').hidden,false);q.q('#nxt').click();assert.equal(q.q('#safe').hidden,true,'week 28 is sealed in week 27');assert.equal(q.q('#safe p'),null);
  }
});
test('safety notes never reach family pages',async()=>{
  const html=page('family');assert.doesNotMatch(html,/Good to know/);for(const t of Object.values(SAFE).flat())assert.ok(!html.includes(t),t);
  const env={BLOOM:new KV()},tok='S'.repeat(22);await createHousehold(env,{meta:{due:iso(inDays(weekOf(28))),src:'x',u:9},A:[],P:[],C:[],inv:[{id:1,name:'Grandma Sue',role:'Grandparent',tok,sh:{},u:1}]});
  const g=open('family',{api:true,env,url:'https://x.test/family/?t='+tok});await tick(300);assert.equal(g.q('#wk').textContent,'Week 28');assert.equal(g.q('#safe'),null);assert.deepEqual(g.errs,[]);
});
test('the build stops with a clear message when a line is malformed',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bloom-bad-'));for(const f of ['build.mjs','src','worker'])fs.cpSync(path.join(root,f),path.join(dir,f),{recursive:true});
  const tryWith=(file,change)=>{const p=path.join(dir,'src/data',file),was=fs.readFileSync(p,'utf8');fs.writeFileSync(p,change(was));const r=spawnSync('node',[path.join(dir,'build.mjs')],{encoding:'utf8'});fs.writeFileSync(p,was);return r};
  assert.equal(tryWith('safety.txt',s=>s).status,0);
  for(const[line,msg]of [['40: call your provider.',/needs a week/],['40 | ',/needs a week/],['40 | Call | today.',/needs a week/],['41 | Call.',/"41" is not a week from 2 to 40/],['forty | Call.',/"forty" is not a week/],['12 | Call.',/week 12 comes after week 40/],['40 | A third note.',/week 40 has more than two notes/]]){
    const r=tryWith('safety.txt',s=>s.trimEnd()+'\n'+line+'\n');assert.notEqual(r.status,0,line);assert.match(r.stderr,/safety\.txt: /);assert.match(r.stderr,msg);assert.ok(r.stderr.includes('Line: '+line.trim().replace(/ \|$/,'')),r.stderr.slice(0,400))}
  assert.match(tryWith('weekly.txt',s=>s.replace(/^23 .*\n/m,'')).stderr,/weekly\.txt: expected 39 lines, one for each week from 2 to 40, but found 38/);
  fs.rmSync(dir,{recursive:true});
});
