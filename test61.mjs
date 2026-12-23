// test61: the page's weekend rule (weekend.js) gives the same trades, prices and results as research61, through the page's own loader. Needs k61/ (node fetch61.mjs).
import assert from 'node:assert';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import './weekend.js';import {weekends,klass,LISTED,ny} from './research61.mjs';
if(!fs.existsSync('k61/meta.json')){console.log('test61 skipped: no k61 folder');process.exit(0)}
const W=globalThis.WEEKEND,M=JSON.parse(fs.readFileSync('k61/meta.json')),K={},f=path.join(os.tmpdir(),'test61.json');
execFileSync(process.execPath,['--max-old-space-size=6000','research61.mjs','after'],{env:{...process.env,DUMP:f},stdio:'ignore'});const want=JSON.parse(fs.readFileSync(f));fs.unlinkSync(f);assert.equal(want.length,225);
for(const s of W.NAMES)if(fs.existsSync(`k61/${s}.json`))K[s]=JSON.parse(fs.readFileSync(`k61/${s}.json`));
// the allow-list is the tested class, nothing else
assert.deepEqual(W.NAMES.map(s=>s.slice(0,-4)),Object.values(M.sym).map(x=>x.base).filter(b=>klass(b)==='company').sort());for(const s of['SOXL','MSTR','QQQ','NVDL','ANUU'])assert(!W.NAMES.includes(s+'USDT'));
// calendar: every tested weekend, then the coming special ones
const sample=weekends.filter(w=>w.id>='2026-05-17');for(const w of sample){const x=W.weekend(w.id);assert.equal(x.close,w.close,w.id);assert.equal(x.T,w.T,w.id)}
const utc=(d,h,m=0)=>Date.parse(d+'T00:00Z')/1000+h*3600+m*60;
{const a=W.weekend('2026-12-27');assert.equal(a.close,utc('2026-12-24',22));assert.equal(a.T,utc('2026-12-28',1));assert.deepEqual(a.days,['2026-12-24','2026-12-23','2026-12-22','2026-12-21','2026-12-18'])} // Christmas Friday, early close Thursday
{const a=W.weekend('2027-01-03');assert.equal(a.close,utc('2027-01-01',1));assert.equal(a.T,utc('2027-01-04',1))} // New Year's Friday
{const a=W.weekend('2027-01-17');assert.equal(a.close,utc('2027-01-16',1));assert.equal(a.T,utc('2027-01-19',1))} // Monday holiday
{const a=W.weekend('2027-07-04');assert.equal(a.T,utc('2027-07-06',0))} // summer time
assert.equal(W.current(utc('2026-12-23',14)).id,'2026-12-27');assert.equal(W.current(utc('2026-12-28',2,9)).id,'2026-12-27');assert.equal(W.current(utc('2026-12-28',2,10)).id,'2027-01-03');assert.equal(W.current(utc('2027-01-19',2)).id,'2027-01-17');assert.equal(W.current(utc('2028-01-05',0)),null);
{const w=W.weekend('2026-12-27'),p=m=>W.phase(w,w.T+m*60);assert.deepEqual([-181,-180,-16,-15,-5,-4,59,60,69,70].map(p),['wait','soon','soon','enter','enter','hold','hold','close','close','done'])}
// a pretend exchange that serves the saved candles, only what had happened by `now`
function exchange(w,now){let n=0;const J=async u=>{n++;const q=new URLSearchParams(u.split('?')[1]),s=q.get('symbol'),a=+q.get('startTime'),b=+q.get('endTime'),lim=+q.get('limit');if(!M.sym[s]){const e=new Error('400');e.status=400;throw e}
  if(u.startsWith('fundingRate'))return(M.fund[s]||[]).filter(x=>x[0]*1000>=a&&x[0]*1000<=b&&x[0]<=now).map(x=>({fundingTime:x[0]*1000+3,fundingRate:String(x[1])}));
  if(q.get('interval')==='1d'){const ok=M.ok[w.id].includes(s)&&(LISTED[M.sym[s].base]||'')<=w.id,o=[];for(let t=a;t<=b;t+=864e5)o.push([t,'1','1','1','1','1',t,ok?'2000001':'1999999',1,'1','1']);return o.slice(-lim)}
  const z=K[s]?.[w.id];assert(z,`${s} ${w.id} asked for without being eligible`);
  return[...z.A,...z.C].filter(k=>k[0]*1000>=a&&k[0]*1000<=b&&k[0]+60<=now).map(k=>[k[0]*1000,...k.slice(1,6).map(String),k[0]*1000+59999,String(k[6]),k[7],String(k[8]),String(k[9])]).slice(0,lim)};return{J,count:()=>n}}
let n=0;for(const w0 of sample){const w=W.weekend(w0.id),c={},x=exchange(w,w.T+5400);await W.step(w,w.T+5400,x.J,c);const mine=c.res.map(t=>[t.s,t.g]).sort(),t0=want.filter(t=>t.w===w.id);assert.deepEqual(mine,t0.map(t=>[t.s,t.g]).sort(),w.id);
 for(const t of c.res){const o=t0.find(y=>y.s===t.s);assert(Math.abs(t.e/o.e-1)<1e-12&&Math.abs(t.q/o.q-1)<1e-12&&Math.abs(t.v-o.v)<1e-12&&Math.abs(t.rel-o.rel)<1e-12,`${w.id} ${t.s}`);n++}}
assert.equal(n,225);
// live order on a Sunday evening: provisional list, final list at 19:45 that no longer changes, result later; a broken download continues where it stopped
for(const id of['2026-06-21','2026-09-06','2026-11-29']){const w=W.weekend(id),c={};let x=exchange(w,w.T-7000);await W.step(w,w.T-7000,x.J,c);assert.equal(c.final,false);assert.equal(c.at,Math.floor((w.T-7000)/60)*60);
 let calls=0;const y=exchange(w,w.T-899),bad=async u=>{if(++calls===20){const e=new Error('503');e.status=503;throw e}return y.J(u)};const before=JSON.stringify(c.list);await assert.rejects(W.step(w,w.T-899,bad,c));assert.equal(c.final,false);assert.equal(JSON.stringify(c.list),before);
 await W.step(w,w.T-899,y.J,c);assert.equal(c.final,true);const fin=JSON.stringify(c.list);x=exchange(w,w.T+4200);await W.step(w,w.T+4199,x.J,c);assert.equal(c.res,undefined);assert.equal(JSON.stringify(c.list),fin);await W.step(w,w.T+4200,x.J,c);assert.equal(JSON.stringify(c.list),fin);
 assert.deepEqual(c.res.map(t=>t.s),want.filter(t=>t.w===id).map(t=>t.s).sort());assert.equal(c.vol,undefined);const k=x.count();await W.step(w,w.T+9000,x.J,c);assert.equal(x.count(),k)}
assert.deepEqual(W.picks(Object.fromEntries(Array.from({length:9},(_,i)=>['X'+i,[1,1+i]]))),[]);
// the card and the loading plan in index.html, with a pretend clock and storage
{const h=fs.readFileSync('index.html','utf8'),clock={t:0},store={},val={acc:{value:'1000'},wkRec:{}},code=h.slice(h.indexOf('const WK0='),h.indexOf('// CME gap fade (research15'));assert(code.length>2000);
 class D extends Date{constructor(...a){a.length?super(...a):super(clock.t*1000)}static now(){return clock.t*1000}}
 const P=new Function('WEEKEND','localStorage','$','hm','usd','coin','Date',code+';return{wkJob,weekendCard,weekendPast,renderWeekend}')(W,{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},id=>val[id],t=>new Date(t*1000).toISOString().slice(11,16),v=>'$'+v.toFixed(0),s=>s.replace('USDT',''),D);
 const w=W.weekend('2026-12-27'),put=(id,c)=>{store['wk_'+id]=JSON.stringify(c)},at=m=>{clock.t=w.T+m*60;return P.weekendCard()},job=()=>{const j=P.wkJob(clock.t);return j&&[j.w.id,j.gap]};
 let c=at(-5000);assert.equal(c.p,'wait');assert(/:16.* to 00:55<.*02:00/.test(c.text),c.text);assert.equal(job(),null); // Wednesday: nothing is loaded
 c=at(-100);assert(/too early to enter/.test(c.text)&&/Loading/.test(c.text));assert.deepEqual(job(),['2026-12-27',300]);
 put(w.id,{list:[{s:'NBISUSDT',rel:0.031,g:-1},{s:'ORCLUSDT',rel:-0.018,g:1}],at:w.T-6000,final:false});c=at(-90);assert(!c.now&&/SELL.*NBIS.*3\.1% more/.test(c.text)&&/BUY.*ORCL.*1\.8% less/.test(c.text),c.text);
 c=at(-14);assert(!c.now&&/final list is loading/.test(c.text));assert.deepEqual(job(),['2026-12-27',25]); // a provisional list can never be entered
 put(w.id,{list:[{s:'NBISUSDT',rel:0.031,g:-1},{s:'ORCLUSDT',rel:-0.018,g:1}],at:w.T-900,final:true});c=at(-14);assert(c.now&&c.id&&/enter until 00:55, close all at 02:00/.test(c.text)&&/\$250 in each, 5x at most/.test(c.text)&&/paper only/.test(c.text),c.text);assert.equal(job(),null); // two trades: a quarter of the account each, not half
 assert(at(-5).now);c=at(-4);assert(!c.now&&/too late to enter/.test(c.text));assert(/close all of these now/.test(at(60).text));c=at(70);assert.equal(c.p,'wait');assert.deepEqual(job(),['2026-12-27',60]); // results still to be worked out
 P.renderWeekend();assert(/no finished weekend yet/.test(val.wkRec.innerHTML));
 put(w.id,{final:true,list:[],res:[{s:'NBISUSDT',g:-1,e:100,q:99,v:0.008},{s:'ORCLUSDT',g:1,e:50,q:49.9,v:-0.004}]});assert.equal(job(),null);P.renderWeekend();assert(/2 trades on 1 weekend, 50% won, average.*0\.20%.*profit factor 2\.00/.test(val.wkRec.innerHTML),val.wkRec.innerHTML);
 const p=P.weekendPast();assert.equal(p.length,2);assert(Math.abs(p[0].pnl-0.8)<1e-9);at(3000);assert.equal(P.weekendPast().length,0);
 put(w.id,{final:true,list:[]});c=at(-10);assert(!c.now&&/no trade this weekend/.test(c.text));
 clock.t=W.weekend('2027-01-10').T+86400;delete store['wk_'+w.id];assert.deepEqual(job(),['2026-12-27',60]);put('2026-12-27',{res:[]});assert.deepEqual(job(),['2027-01-03',60])} // page closed for weeks: every weekend is still filled in
console.log('test61 ok: 225 of 225 trades match research61, card and loading plan behave');
