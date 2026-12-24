import {createRequire} from 'module';import fs from 'fs';import os from 'os';import path from 'path';import {execFileSync} from 'child_process';import {webcrypto} from 'crypto';import {fileURLToPath} from 'url';
import worker from '../worker/bloom-worker.js';
const require=createRequire(import.meta.url),{JSDOM,VirtualConsole}=require('jsdom');
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export {worker};
export class KV{constructor(){this.m=new Map()}async get(k,t){const v=this.m.get(k);return v==null?null:(t==='json'?JSON.parse(v):v)}async put(k,v){this.m.set(k,v)}async delete(k){this.m.delete(k)}async list({prefix='',cursor}={}){return{keys:[...this.m.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
export const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const tick=ms=>new Promise(r=>setTimeout(r,ms));
export const inDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return d};
let built=null;
export function site(){if(!built){built=fs.mkdtempSync(path.join(os.tmpdir(),'bloom-'));execFileSync('node',[path.join(root,'build.mjs'),built],{stdio:'pipe'})}return built}
// Opens one of the built pages in a simulated browser. Options: pk (storage prefix) + offDays (due date offset), api + env (worker), url, pre(window).
export function open(page,o={}){
  const errs=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push(e.message));
  const html=fs.readFileSync(path.join(site(),page,'index.html'),'utf8'),url=o.url||`https://x.test/${page}/`;
  const dom=new JSDOM(html,{runScripts:'dangerously',url,virtualConsole:vc,beforeParse(w){
    w.scrollTo=()=>{};w.confirm=()=>true;w.prompt=(m,c)=>{x.prompted=c};
    if(!w.crypto||!w.crypto.getRandomValues)w.crypto=webcrypto;
    if(o.api){w.BLOOM_API='https://w.test';w.fetch=(u,i)=>worker.fetch(new Request(u,i),o.env)}
    if(o.pk&&o.offDays!==undefined){w.localStorage.setItem(o.pk+'-due',iso(inDays(o.offDays)));w.localStorage.setItem(o.pk+'-src',o.src||'IVF, Day 5 transfer on Jan 1, 2027');w.localStorage.setItem(o.pk+'-metau',String(Date.now()-5000));w.localStorage.setItem(o.pk+'-seen','99')}
    if(o.pre)o.pre(w)}});
  const x={w:dom.window,d:dom.window.document,errs,prompted:null,q:s=>dom.window.document.querySelector(s),qa:s=>[...dom.window.document.querySelectorAll(s)]};return x;
}
export const btn=(p,text)=>p.qa('button').find(b=>b.textContent.trim()===text);
export async function createHousehold(env,data){const r=await worker.fetch(new Request('https://w.test/h',{method:'POST',body:JSON.stringify({data})}),env);return r.json()}
export const view=async(env,tok)=>{const r=await worker.fetch(new Request('https://w.test/v/'+tok),env);return[r.status,await r.json()]};

// ---- Web Push test helpers ----
import ece from 'http_ece';
const b64u=b=>Buffer.from(b).toString('base64url');
// A fake browser push subscription with a real key pair, so sent messages can be decrypted and checked.
export async function fakeSubscription(host='web.push.apple.com'){
  const kp=await webcrypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const pub=Buffer.from(await webcrypto.subtle.exportKey('raw',kp.publicKey)),jwk=await webcrypto.subtle.exportKey('jwk',kp.privateKey),auth=webcrypto.getRandomValues(new Uint8Array(16));
  const endpoint=`https://${host}/push/${b64u(webcrypto.getRandomValues(new Uint8Array(24)))}`;
  return{endpoint,keys:{p256dh:b64u(pub),auth:b64u(auth)},jwk,decrypt(buf){
    return JSON.parse(ece.decrypt(Buffer.from(buf),{version:'aes128gcm',privateKey:fromJwk(jwk,pub),authSecret:Buffer.from(auth).toString('base64url'),keyid:undefined}).toString())}};
}
import crypto from 'crypto';
function fromJwk(jwk,pub){const e=crypto.createECDH('prime256v1');e.setPrivateKey(Buffer.from(jwk.d,'base64url'));return e}
// Captures pushes the Worker sends, answering with the given status (201 = delivered, 410 = phone unsubscribed).
export function pushCatcher(status=201){
  const sent=[],real=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{sent.push({url:String(url),headers:init.headers,body:new Uint8Array(init.body)});return new Response(null,{status:typeof status==='function'?status(String(url)):status})};
  return{sent,restore(){globalThis.fetch=real}};
}
import assert from 'node:assert/strict';
// Simulates an iPhone: installed to the Home Screen or not, with a fake push system backed by a real key pair.
export function phone({installed=true,permission='default',grant=true}={}){
  const st={sub:null,reg:null,fake:null,prompts:0,permission};
  st.pre=async w=>{};
  st.setup=w=>{
    Object.defineProperty(w.navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});
    if(installed)Object.defineProperty(w.navigator,'standalone',{value:true});
    const N={permission:st.permission,requestPermission:async()=>{st.prompts++;N.permission=st.permission=grant?'granted':'denied';return N.permission}};w.Notification=N;w.PushManager=function(){};
    const mkSub=f=>({endpoint:f.endpoint,toJSON:()=>({endpoint:f.endpoint,expirationTime:null,keys:f.keys}),unsubscribe:async()=>{st.sub=null;return true}});
    st.reg={pushManager:{subscribe:async o=>{if(N.permission!=='granted'){const p=await N.requestPermission();if(p!=='granted')throw Object.assign(new Error('denied'),{name:'NotAllowedError'})}assert.equal(o.userVisibleOnly,true);assert.equal(o.applicationServerKey.length,65);if(!st.sub)st.sub=mkSub(st.fake);return st.sub},getSubscription:async()=>st.sub}};
    Object.defineProperty(w.navigator,'serviceWorker',{value:{register:async path=>{assert.equal(path,'sw.js');return st.reg},ready:Promise.resolve(st.reg)}});
  };
  return st;
}
