// research57: is the 1h "bounce + trend" rule (books.js pick, unchanged) real? PRE-REGISTERED 2026-12-22, before any of these numbers was looked at. No setting is changed or searched.
// It was picked out of 5,292 combinations on the 30 busiest coins from 2022 on, so only data it has never seen says anything new.
//  G GUARD (known data, description only): the page and the widget put an entry under Enter now only if its stop is within half the liquidation distance, d <= (1/L - m)/2, m = 1% (BTC, ETH 0.5%).
//    Top-30 trades from 2022 on, split by that guard at 10x, 12x and 15x. If the side it keeps has a profit factor of 1 or less, the page and the widget must stop hiding wide-stop entries
//    and show each entry's own highest leverage, 1/(2d + m), instead.
//  C UNSEEN COINS: monthly ranks 31 to 100 by the last 30 days' volume, 2022-01 to 2026-11, removed coins included. Ranks 31 to 50 also alone (the page loads 50 coins). Slippage 0.10% a side.
//    Weak spot: other coins in the same weeks move together, so this alone is not independent.
//  T UNSEEN TIME: the top 30 of each month from 2020-06 to 2021-12. Slippage 0.05% a side as in the first test (0.10% also shown).
// Trades: buy the next open, stop and 2R target from books.js, out after 48 hours, one per coin. Costs: 0.05% fee a side, target is a limit (0.02%, no slippage), stop filled 0.1% worse, funding
//  (0.01% per 8 hours where no record exists). A coin that stops trading closes at its last price.
// PASS, each of C and T: 200+ trades; profit factor above 1 in both halves (C split 2024-07-01, T split 2021-04-01); mean above the 95th percentile of 200 random-time placebos
//  (same coin, month, stop distance, target and time limit: the rule only buys, and 2021 went up). The day-clustered t is reported.
// USE: both pass = the Scalp tab scans 50 coins and ranks 31 to 50 get their own line in the paper log. Anything else = it stays at 30. Either way it stays UNPROVEN, paper only.
// Tried in this project before: about 5,854 variants. This adds 2.
// ADDED after G and before C and T were run (G: the guard kept the losing side, profit factor 0.94 at 12x against 1.45 for what it hid): the page stops hiding wide-stop entries. If in BOTH C and T the
//  entries that fit 12x have a profit factor of 1 or less, or a lower one than the rest, the page marks narrow-stop entries as the kind that lost and lists them under Watch, not Enter now.
// Usage: DELISTED=1 node research57.mjs guard   |   node fetch57.mjs   |   DELISTED=1 node --max-old-space-size=8192 research57.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import './books.js';
import {mulberry} from './research47.mjs';
const {prep,pick,stopFor,trade}=globalThis.BOOKS,H=3600,DAY=86400,T=d=>Date.parse(d)/1000,mi=t=>{const d=new Date(t*1000);return d.getUTCFullYear()*12+d.getUTCMonth()};
// rank by the 30 days before each month's first day; month index -> Map(symbol -> 1, 2, ...)
export function ranks(from='2020-06-01'){const D={...JSON.parse(fs.readFileSync('delisted-1d.json')),...JSON.parse(fs.readFileSync('klines-1d-all.json'))},out=new Map();delete D.USDCUSDT;
 for(let m=mi(T(from));m<=mi(T('2026-11-01'));m++){const t=Date.UTC(m/12|0,m%12,1)/1000,a=[];
  for(const [s,{k}] of Object.entries(D)){let lo=0,hi=k.length;while(lo<hi){const x=(lo+hi)>>1;k[x][0]<t?lo=x+1:hi=x}if(lo<60||k[lo-1][0]<t-3*DAY)continue;let q=0;for(let i=lo-30;i<lo;i++)q+=k[i][5];a.push([q,s])}
  out.set(m,new Map(a.sort((x,y)=>y[0]-x[0]).map((x,i)=>[x[1],i+1])))}
 return out}
export const maxLev=(s,d)=>1/(2*d+(s==='BTCUSDT'||s==='ETHUSDT'?0.005:0.01));
// every trade of the rule in one gap-free piece; want(t0) says whether an entry at that time counts
export function bounce(s,R,want){const out=[];if(R.length<560)return out;const x=prep(R);let busy=0;
 for(let i=520;i<R.length-1;i++){if(i<busy||pick(x,i)!=='fire')continue;const e=R[i+1][1],sl=stopFor(x,i,1,e),w=trade(R,x,i+1,1,e,sl,'2R',null,H);if(!w)break;busy=w.q+1;
  if(want(R[i+1][0]))out.push({s,t:R[i+1][0],e,d:(e-sl)/e,w,R,j:i+1,atr:x.atr[i]/x.c[i]})}
 return out}
{const a=maxLev('SOLUSDT',(1/12-0.01)/2);assert(Math.abs(a-12)<1e-9)}

if(process.argv[1].endsWith('research57.mjs')){
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=2)=>(100*v).toFixed(d)+'%',mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};
const FR={...JSON.parse(fs.readFileSync('delisted-funding.json')),...JSON.parse(fs.readFileSync('funding-all.json'))},FC={};let noFund=0;
const fsum=(s,a,b)=>{const c=FC[s]??=(()=>{const r=FR[s]||[],o={t:r.map(x=>+x[0]),cum:[0]};for(const x of r)o.cum.push(o.cum.at(-1)+ +x[1]);return o})();if(!c.t.length||a<c.t[0]-DAY||a>c.t.at(-1)+DAY){noFund++;return(b-a)/(8*H)*0.0001}
 const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
const net=(s,e,t0,w,slip)=>w.ex/e-1-0.0005-slip-(w.maker?0.0002:0.0005+slip)-(w.stopped?0.001:0)-fsum(s,t0,w.tx);
const tDay=a=>{const m=mean(a.map(x=>x.v)),g=new Map();for(const x of a){const d=Math.floor(x.t/DAY);g.set(d,(g.get(d)||0)+x.v-m)}let s=0;for(const x of g.values())s+=x*x;return m*a.length/Math.sqrt(s)};
const line=(n,a)=>{const v=a.map(x=>x.v);say(`   ${n.padEnd(30)} n ${String(a.length).padStart(5)}  win ${pct(v.filter(x=>x>0).length/(v.length||1),0).padStart(4)}  mean ${pct(mean(v)).padStart(7)}  PF ${pf(v).toFixed(2)}`);return pf(v)};
const RK=ranks();
if(process.argv[2]==='guard'){const {member}=await import('./research35.mjs'),{series}=await import('./research38.mjs');assert(process.env.DELISTED,'run with DELISTED=1');
 const a=[];for(const [s,R] of Object.entries(series(1e12)))for(const x of bounce(s,R,t=>t>=T('2022-01-01')&&member(s,t))){x.v=net(s,x.e,x.t,x.w,0.0005);a.push(x)}
 say('G GUARD, top 30, 2022 on');line('all',a);line('from June 2025',a.filter(x=>x.t>=T('2025-06-01')));
 for(const L of [10,12,15]){const ok=x=>maxLev(x.s,x.d)>=L;line(`${L}x: shown (narrow stop)`,a.filter(ok));line(`${L}x: hidden (wide stop)`,a.filter(x=>!ok(x)));line(`${L}x: shown, from June 2025`,a.filter(x=>ok(x)&&x.t>=T('2025-06-01')))}
 const b=[...a].sort((p,q)=>p.d-q.d),c=b.length/5|0;for(let i=0;i<5;i++){const z=b.slice(i*c,i===4?b.length:(i+1)*c);line(`stop ${pct(z[0].d,1)} to ${pct(z.at(-1).d,1)}`,z)}
 say(`   in risk units (R): shown at 12x ${mean(a.filter(x=>maxLev(x.s,x.d)>=12).map(x=>x.v/x.d)).toFixed(3)}R, hidden ${mean(a.filter(x=>maxLev(x.s,x.d)<12).map(x=>x.v/x.d)).toFixed(3)}R; trades without a funding record ${noFund}`);
 fs.writeFileSync('research57-guard-output.txt',out.join('\n')+'\n')}
else{const S={};for(const f of fs.readdirSync('k1h')){const b=fs.readFileSync('k1h/'+f),a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),segs=[];let cur=null;for(let i=0;i<a.length;i+=6){const r=Array.from(a.subarray(i,i+6));if(!cur||r[0]-cur.at(-1)[0]!==H)segs.push(cur=[]);cur.push(r)}S[f.slice(0,-4)]=segs}
 const collect=(ok,from,to)=>{const a=[];for(const [s,segs] of Object.entries(S))for(const R of segs)a.push(...bounce(s,R,t=>t>=T(from)&&t<T(to)&&ok(RK.get(mi(t))?.get(s)||999)));return a};
 const sample=(name,a,split,slip,years)=>{noFund=0;for(const x of a)x.v=net(x.s,x.e,x.t,x.w,slip);
  say(`\n${name}: slippage ${pct(slip)} a side, day-clustered t ${tDay(a).toFixed(2)}, ${new Set(a.map(x=>x.s)).size} coins, ${new Set(a.map(x=>Math.floor(x.t/DAY))).size} days, ${noFund} trades without a funding record`);
  line('all',a);const h1=line('older half',a.filter(x=>x.t<T(split))),h2=line('newer half',a.filter(x=>x.t>=T(split)));for(const y of years)line('year '+y,a.filter(x=>new Date(x.t*1000).getUTCFullYear()===y));
  const q=a.map(x=>x.atr).sort((p,r)=>p-r),v1=q[q.length/3|0],v2=q[2*q.length/3|0];line('calm coins',a.filter(x=>x.atr<v1));line('middle',a.filter(x=>x.atr>=v1&&x.atr<v2));line('jumpy coins',a.filter(x=>x.atr>=v2));
  line('stop fits 12x',a.filter(x=>maxLev(x.s,x.d)>=12));line('stop too wide for 12x',a.filter(x=>maxLev(x.s,x.d)<12));
  const pl=[];for(let k=1;k<=200;k++){const r=mulberry(k),v=[];for(const x of a){const m=mi(x.t),t0=Date.UTC(m/12|0,m%12,1)/1000,lo=Math.max(1,Math.ceil((t0-x.R[0][0])/H)),hi=Math.min(x.R.length-49,lo+744);if(hi<=lo)continue;const j=lo+Math.floor(r()*(hi-lo)),e=x.R[j][1],w=trade(x.R,null,j,1,e,e*(1-x.d),'2R',null,H);if(w)v.push(net(x.s,e,x.R[j][0],w,slip))}pl.push(mean(v))}
  pl.sort((x,y)=>x-y);const m=mean(a.map(x=>x.v));say(`   random times: average ${pct(mean(pl))}, 95th percentile ${pct(pl[189])}`);
  const ok={trades:a.length>=200,halves:h1>1&&h2>1,placebo:m>pl[189]};say(`   ${Object.values(ok).every(Boolean)?'PASSES':'FAILS: '+Object.keys(ok).filter(k=>!ok[k]).join(', ')}`)};
 const C=collect(r=>r>30&&r<=100,'2022-01-01','2026-11-28');sample('C unseen coins, ranks 31 to 100',C,'2024-07-01',0.001,[2022,2023,2024,2025,2026]);
 sample('  ranks 31 to 50 alone',C.filter(x=>RK.get(mi(x.t)).get(x.s)<=50),'2024-07-01',0.001,[2022,2023,2024,2025,2026]);
 const U=collect(r=>r<=30,'2020-06-01','2022-01-01');sample('T unseen time, top 30, June 2020 to 2021',U,'2021-04-01',0.0005,[2020,2021]);sample('  same with 0.10% slippage',U,'2021-04-01',0.001,[]);
 fs.writeFileSync('research57-output.txt',out.join('\n')+'\n')}
}
