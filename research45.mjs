// research45: can a signal still be taken some hours late? (asked 2026-12-08: "rethink the way my site works for more active signals")
// PRE-REGISTERED before it ran. Nothing is changed after the results.
//  The two 1h rules the page offers to enter: wh1 (whales adding, research43) and bk1 (bounce + trend, research42), both long only.
//  Late entry: buy at market at the open k hours after the hour the rule enters, k = 1, 3, 6 (2 rules x 3 = 6 variants).
//   Only if the stop (and for bk1 the target) was not reached meanwhile, and the price is still near the rule's entry, as the page's
//   lists require: at most 0.25R above it and 0.5R below it. Same stop, same target, same exit time as the on-time trade.
//  Costs: 0.05% fee + 0.05% slippage per side (target = 0.02% maker), stops 0.1% worse, actual funding. Point-in-time top 30, delisted included.
//  PASS = profit factor above 1 on 2022-01..2025-05, AND from 2025-06 on: 200+ trades and above 1 in BOTH halves (split 2026-03-01).
//  About 5,800 configurations were tried before in this project.
// Usage: node --max-old-space-size=8192 research45.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import './books.js';
import './whales.js';
import {member,fsum} from './research35.mjs';
import {series} from './research38.mjs';
import {metrics} from './research43.mjs';
const {prep,stopFor,pick}=globalThis.BOOKS,{SIGNALS}=globalThis.WHALES,H=3600,T=d=>Date.parse(d)/1000;
const OLD0=T('2022-01-01'),NEW0=T('2025-06-01'),NEWMID=T('2026-03-01'),DELAYS=[1,3,6];

// a long bought at price e at the open of candle j: stop first, target only if traded through, else out at the open at time `end`
export function walk(R,j,e,sl,tp,end){for(let q=j;q<R.length;q++){const k=R[q];
  if(k[3]<=sl)return{q,ex:q===j?sl:Math.min(sl,k[1]),stopped:true,tx:k[0]+H/2};
  if(tp!==null&&k[2]>tp)return{q,ex:tp,maker:true,tx:k[0]+H/2};
  const next=R[q+1];if(!next)return null;if(next[0]!==k[0]+H)return{q,ex:k[4],tx:k[0]+H};
  if(next[0]>=end)return{q,ex:next[1],tx:next[0]}}
 return null}
// may the signal still be taken at the open of candle j = entry candle + k? returns the price, or null
export function late(R,i,k,e,sl,tp){const j=i+1+k;if(!R[j]||R[j][0]!==R[i][0]+(1+k)*H)return null;
 for(let q=i+1;q<j;q++)if(R[q][3]<=sl||(tp!==null&&R[q][2]>tp))return null;
 const p=R[j][1],x=(p-e)/(e-sl);return x>0.25||x<-0.5?null:p}
export const net=(s,t,e,t0)=>(t.ex/e-1)-0.001-(t.maker?0.0002:0.001)-(t.stopped?0.001:0)-fsum(s,t0,t.tx);

// self-check
{const bar=(t,o,h,l,c)=>[t*H,o,h,l,c],R=[bar(0,100,101,99,100),bar(1,100,101,99,100),bar(2,100.5,106,100,105),bar(3,105,105,104,104),bar(4,104,104,103,103)];
 assert.equal(late(R,0,1,100,90,null),100.5,'near the entry: take it');
 assert.equal(late(R,0,2,100,90,null),null,'ran ahead: leave it');
 assert.equal(late(R,0,2,100,90,104),null,'target already reached');
 assert.equal(walk(R,1,100,90,null,3*H).ex,105,'out at the open at the end time');
 assert.equal(walk(R,1,100,90,104,9*H).ex,104,'target');
 assert.equal(walk(R,1,100,99.5,null,9*H).stopped,true,'stop')}

if(process.argv[1].endsWith('research45.mjs')){
 const out=[],say=v=>{out.push(v);console.log(v)},M=metrics(),H1=series(1e12),res={wh1:[[],[],[]],bk1:[[],[],[]]},seen={wh1:0,bk1:0};
 for(const [s,R] of Object.entries(H1)){if(R.length<800)continue;const x=prep(R),n=R.length;
  const take=(name,i,e,sl,tp,hold)=>{seen[name]++;const end=R[i][0]+H+hold*H;
   DELAYS.forEach((k,d)=>{const p=late(R,i,k,e,sl,tp);if(p===null)return;const t=walk(R,i+1+k,p,sl,tp,end);if(!t)return;
    res[name][d].push({v:net(s,t,p,R[i+1+k][0]),t0:R[i+1+k][0],atr:x.atr[i]/x.c[i]})})};
  // signals as the page shows them: one at a time per coin while the on-time trade runs
  if(M[s]){const w=globalThis.WHALES.prep(R.map(k=>k[0]),R.map(k=>k[4]),R.map(k=>M[s].get(k[0])));let busy=0;
   for(let i=520;i<n-1;i++){if(i<busy||SIGNALS[0].hit(w,i)!==1||R[i][0]+H<OLD0||!member(s,R[i][0]+H)||R[i+1][0]!==R[i][0]+H)continue;
    const e=R[i][4],sl=e-4*x.atr[i];take('wh1',i,e,sl,null,24);
    if(R[i+1][3]<e){const t=walk(R,i+1,e,sl,null,R[i+1][0]+24*H);busy=t?t.q+1:n}}}
  let busy=0;
  for(let i=520;i<n-1;i++){if(i<busy||pick(x,i)!=='fire'||R[i][0]+H<OLD0||!member(s,R[i][0]+H)||R[i+1][0]!==R[i][0]+H)continue;
   const e=R[i+1][1],sl=stopFor(x,i,1,e),tp=e+2*(e-sl);take('bk1',i,e,sl,tp,48);const t=walk(R,i+1,e,sl,tp,R[i+1][0]+48*H);busy=t?t.q+1:n}}
 const st=a=>{let w=0,l=0,win=0;for(const t of a){if(t.v>0){w+=t.v;win++}else l-=t.v}return{n:a.length,pf:l?w/l:a.length?99:0,s:a.length?`n=${a.length} win ${Math.round(100*win/a.length)}% net ${(100*(w-l)/a.length).toFixed(3)}% PF ${(l?w/l:99).toFixed(2)}`:'n=0'}};
 for(const name of['wh1','bk1'])DELAYS.forEach((k,d)=>{const a=res[name][d],old=st(a.filter(r=>r.t0<NEW0)),nw=a.filter(r=>r.t0>=NEW0),h1=st(nw.filter(r=>r.t0<NEWMID)),h2=st(nw.filter(r=>r.t0>=NEWMID));
  const pass=old.pf>1&&nw.length>=200&&h1.pf>1&&h2.pf>1,yr={};for(const r of a)(yr[new Date(r.t0*1000).getUTCFullYear()]??=[]).push(r);
  const av=a.map(r=>r.atr).sort((p,q)=>p-q),v1=av[av.length/3|0],v2=av[2*av.length/3|0];
  say(`\n=== ${name}, ${k}h late: ${pass?'PASS':'FAIL'} ===  still enterable: ${a.length} of ${seen[name]} signals (${Math.round(100*a.length/seen[name])}%)`);
  say(`to May 2025   ${old.s}\nunseen        ${st(nw).s}\n unseen half 1 ${h1.s}\n unseen half 2 ${h2.s}`);
  say('by year: '+Object.entries(yr).map(([y,v])=>`${y} PF ${st(v).pf.toFixed(2)} (${v.length})`).join(' | '));
  say(`coin volatility: low ${st(a.filter(r=>r.atr<v1)).s} | mid ${st(a.filter(r=>r.atr>=v1&&r.atr<v2)).s} | high ${st(a.filter(r=>r.atr>=v2)).s}`)});
 fs.writeFileSync('research45-output.txt',out.join('\n'))}
