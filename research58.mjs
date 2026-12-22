// research58: zero-fee scalps. PRE-REGISTERED 2026-12-22, before any return of these rules was looked at.
// Idea: every scalp in this project died on 0.2 to 0.3% of costs. On Binance's USDC perps a regular user's limit order costs 0% and a market order 0.04% (binance.com/en/fee/futureFee, read 2026-12-22).
//  So: enter with a resting limit order, take profit with a resting limit order, pay only when stopped or timed out. A promotion: it can end.
// Against it (arXiv 2502.18625): limit orders fill mostly when price goes through them. That is counted here: a fill needs price to trade 0.02% BEYOND the order, in 1-minute candles.
// The owner's condition: every signal has a stop loss and a take profit of at least 1.6 times the risk.
// Coins: BTC ETH SOL XRP BNB DOGE, the six USDC perps that exist since January 2024. (Picked for the longest data, so not free of hindsight; all six are majors.)
// SIX SETUPS, long and mirrored short, target 1.6R and 2.5R = 12 variants. Everything is known at the close of the 15m candle (or hour) before the order is placed. A = ATR(14) of the candles named.
//  1 TREND DIP  : at each hour open, if the 4h EMA20 is above the 4h EMA50 and the last 4h close above EMA50: limit buy 1.0 A(1h) below the open, stop 1.0 A lower, order good for 60 minutes.
//  2 WICK CATCH : at each hour open, no trend rule: limit buy 2.5 A(1h) below the open, stop 1.5 A lower, good for 60 minutes. The mirror is a limit sell above. (Pays for forced selling.)
//  3 DAY SWEEP  : a 15m candle trades below the previous UTC day's low and closes back above it: limit buy at that low, stop 0.1 A(15m) below the candle's low, good for 2 hours.
//  4 NY RANGE   : the range of the first 30 minutes after the New York open (9:30 local, weekdays). First 15m close outside it within 3 hours: limit buy back at the broken edge, stop at the middle of the range, good for 1 hour, all closed at 16:00 New York.
//  5 SQUEEZE    : Bollinger width (20, 2) of 15m candles was the lowest of the last 96 within the last 8 candles, and a 15m candle closes above the highest high of the 20 before it: limit buy at that high, stop 1.5 A(15m) lower, good for 2 hours.
//  6 VWAP STRETCH: at each 15m close, price more than 2.0 standard deviations below the day's VWAP-like mean (mean and deviation of the day's 15m closes, from the 16th candle on): limit buy 0.25 A(15m) below the close, stop 1.0 A lower, good for 1 hour.
// Time limit 8 hours after the fill (4: the close). One position or order per coin and setup. Skipped if the stop is nearer than 0.20% or farther than 3.5% (it must fit 12x leverage).
// Fills: entry when a minute trades 0.02% beyond the limit; the same minute can hit the stop, never the target. The target needs a trade 0.02% beyond it. If one minute touches both, the stop counts. Stop and time exits:
//  0.04% fee + slippage. Time exits 0.02% (BTC, ETH) or 0.05% (others); stops 0.05% or 0.10%, or worse at the minute's open if it gaps. Funding 0.01% per 8 hours against the position.
// PERIODS: CHOOSE on 2021 to 2023 (USDT perps, prices as a stand-in, USDC fees applied), JUDGE on 2024-01 to 2025-06 (real USDC perps), HOLDOUT 2025-07 to 2026-11 opened once, only for a variant that passed both.
// PASS choose: 300+ trades, profit factor above 1.05, above 1 in at least 2 of the 3 years. PASS judge: 200+ trades, profit factor above 1 in both halves (split 2024-10-01), day-clustered t of 2 or more over choose and judge together,
//  mean above the 95th percentile of 200 placebos (the same orders moved to a random time of the same month and coin, distances kept in % of price). PASS holdout: profit factor above 1, 100+ trades.
// PASS late: the same orders placed 5 minutes late with the same expiry keep a profit factor above 1 in the judge period (a person on a phone is slow).
// An order is skipped if the price is already past the limit when it is placed (Post Only would reject it). A resting order blocks later ones of that setup and coin until it expires; orders placed together:
//  the first one filled counts, and if both fill in the same minute, the worse one.
// CHANGED BEFORE ANY RESULT, after a review of this file: the blocking rule, 0.02% instead of 0.01% beyond the order, dearer stops, the late check, the Post Only skip.
// Also shown, not used: the same trades at USDT fees (0.02% / 0.05%), win rate, trades a month, long and short, volatility thirds.
// If nothing passes there is no second batch. Tried before in this project: about 5,856 variants.
// Usage: node fetch58.mjs, then node --max-old-space-size=8192 research58.mjs [holdout SETUP TARGET]
import fs from 'node:fs';
import assert from 'node:assert';
import {mulberry} from './research47.mjs';
const T=d=>Date.parse(d)/1000,DAY=86400,THRU=0.0002;
export const FEES={usdc:{maker:0,taker:0.0004},usdt:{maker:0.0002,taker:0.0005}};
// candles of `n` minutes from the minute array: {o,h,l,c} typed arrays, NaN where minutes are missing
export function bars(M,n){const N=Math.floor(M.length/4/n),r={o:new Float64Array(N),h:new Float64Array(N),l:new Float64Array(N),c:new Float64Array(N)};
 for(let i=0;i<N;i++){let h=-Infinity,l=Infinity,bad=false;for(let k=i*n;k<(i+1)*n;k++){const a=M[k*4+1],b=M[k*4+2];if(!(a>0)){bad=true;break}if(a>h)h=a;if(b<l)l=b}
  r.o[i]=bad?NaN:M[i*n*4];r.h[i]=bad?NaN:h;r.l[i]=bad?NaN:l;r.c[i]=bad?NaN:M[((i+1)*n-1)*4+3]}return r}
export function atr(b,n=14){const N=b.c.length,o=new Float64Array(N).fill(NaN);let a=0,k=0;for(let i=1;i<N;i++){const tr=Math.max(b.h[i]-b.l[i],Math.abs(b.h[i]-b.c[i-1]),Math.abs(b.l[i]-b.c[i-1]));if(!(tr>=0)){k=0;a=0;continue}k++;a=k<=n?a+(tr-a)/k:(a*(n-1)+tr)/n;if(k>=n)o[i]=a}return o}
export function ema(c,n){const o=new Float64Array(c.length).fill(NaN),q=2/(n+1);let p=NaN,k=0;for(let i=0;i<c.length;i++){if(!(c[i]>0)){p=NaN;k=0;continue}p=p===p?c[i]*q+p*(1-q):c[i];if(++k>=n)o[i]=p}return o}
// New York open in UTC minutes of the day: 13:30 in summer time (second Sunday of March to first Sunday of November), else 14:30
export function nyOpen(day){const d=new Date(day*DAY*1000),y=d.getUTCFullYear(),sun=(m,n)=>{const f=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(7-f)%7+7*(n-1))/1000/DAY};return day>=sun(2,2)&&day<sun(10,1)?810:870}
// orders of all setups: {k setup, g side, at minute index of placing, L limit, S stop, good minutes, end latest exit minute or null}
export function orders(M,t0){const out=[],q=bars(M,15),h=bars(M,60),f=bars(M,240),aq=atr(q),ah=atr(h),e20=ema(f.c,20),e50=ema(f.c,50),add=(k,g,at,L,S,good,end=null)=>out.push({k,g,at,L,S,good,end});
 for(let i=20;i<h.c.length-1;i++){const at=(i+1)*60,o=M[at*4],A=ah[i],j=Math.floor((i+1)/4)-1;if(!(o>0)||!(A>0))continue;
  const up=f.c[j]>e50[j]&&e20[j]>e50[j],dn=f.c[j]<e50[j]&&e20[j]<e50[j];
  if(up)add(1,1,at,o-A,o-2*A,60);if(dn)add(1,-1,at,o+A,o+2*A,60);
  add(2,1,at,o-2.5*A,o-4*A,60);add(2,-1,at,o+2.5*A,o+4*A,60)}
 const N=q.c.length,width=new Float64Array(N).fill(NaN);for(let i=19;i<N;i++){let s=0,v=0;for(let k=i-19;k<=i;k++)s+=q.c[k];s/=20;for(let k=i-19;k<=i;k++)v+=(q.c[k]-s)**2;width[i]=4*Math.sqrt(v/20)/s}
 const tight=new Int32Array(N).fill(-99);for(let i=115,last=-99;i<N;i++){let m=true;for(let k=i-95;k<i;k++)if(!(width[k]>width[i])){m=false;break}if(m)last=i;tight[i]=last}
 for(let d=1;d*96<N;d++){const a=d*96;let lo=Infinity,hi=-Infinity;for(let k=a-96;k<a;k++){lo=Math.min(lo,q.l[k]);hi=Math.max(hi,q.h[k])}
  const day=Math.floor(t0/DAY)+d,wd=(day+4)%7,op=nyOpen(day)/15;let rh=NaN,rl=NaN,ny=wd===0||wd===6,s=0,s2=0,n=0;
  for(let k=a;k<Math.min(a+96,N);k++){const c=q.c[k],A=aq[k],at=(k+1)*15,x=k-a;if(!(c>0)||!(A>0)){ny=true;continue}
   if(q.l[k]<lo&&c>lo)add(3,1,at,lo,q.l[k]-0.1*A,120);if(q.h[k]>hi&&c<hi)add(3,-1,at,hi,q.h[k]+0.1*A,120);
   if(!ny){if(x===op+1){rh=Math.max(q.h[k-1],q.h[k]);rl=Math.min(q.l[k-1],q.l[k])}else if(x>op+1&&x<op+14&&rh>0){const g=c>rh?1:c<rl?-1:0;if(g){add(4,g,at,g>0?rh:rl,(rh+rl)/2,60,a*15+nyOpen(day)+390);ny=true}}}
   if(k>=116&&k-tight[k-1]<8){let H=-Infinity,L=Infinity;for(let z=k-20;z<k;z++){H=Math.max(H,q.h[z]);L=Math.min(L,q.l[z])}if(c>H)add(5,1,at,H,H-1.5*A,120);else if(c<L)add(5,-1,at,L,L+1.5*A,120)}
   s+=c;s2+=c*c;n++;if(n>=16){const m=s/n,sd=Math.sqrt(Math.max(0,s2/n-m*m));if(sd>0){if(c<m-2*sd)add(6,1,at,c-0.25*A,c-1.25*A,60);if(c>m+2*sd)add(6,-1,at,c+0.25*A,c+1.25*A,60)}}}}
 return out.sort((x,y)=>x.at-y.at)}
// one order on the minutes: null when not filled (or data is missing), else {fill, out, ex, why}
export function play(M,o,R,late=0){const {g,L,S}=o,tp=L+g*R*Math.abs(L-S),n=M.length/4;let i=o.at+late,e=Math.min(n,o.at+o.good);if(!(g*(M[i*4]-L)>0))return null;
 for(;i<e;i++){const p=g>0?M[i*4+2]:M[i*4+1];if(!(p>0))return null;if(g*(L-p)>L*THRU)break}
 if(i>=e)return null;const fill=i,end=Math.min(o.end??Infinity,fill+480);
 for(;i<n;i++){const op=M[i*4],hi=M[i*4+1],lo=M[i*4+2];if(!(op>0))return{fill,out:i,ex:M[(i-1)*4+3],why:'time'};
  if(i>=end)return{fill,out:i,ex:op,why:'time'};
  if(i>fill&&g*(op-S)<=0)return{fill,out:i,ex:op,why:'stop'};
  if(g>0?lo<=S:hi>=S)return{fill,out:i,ex:S,why:'stop'};
  if(i>fill&&(g>0?hi-tp:tp-lo)>tp*THRU)return{fill,out:i,ex:tp,why:'target'}}
 return null}
export const net=(o,w,slip,fee=FEES.usdc)=>o.g*(w.ex/o.L-1)-fee.maker-(w.why==='target'?fee.maker:fee.taker+(w.why==='stop'?(slip<0.0003?0.0005:0.001):slip))-0.0001*(w.out-w.fill)/480;
// all trades of one setup on one coin, one order or position at a time; list = that setup's orders in time order
export function run(M,list,R,slip,late=0){const T0=[];let busy=0;for(let i=0;i<list.length;){let j=i;while(j<list.length&&list[j].at===list[i].at)j++;const set=list.slice(i,j);i=j;if(set[0].at<busy)continue;
 let best=null;for(const o of set){const w=play(M,o,R,late);if(!w)continue;const v=net(o,w,slip);if(!best||w.fill<best.w.fill||(w.fill===best.w.fill&&v<best.v))best={o,w,v}}
 if(best){T0.push(best);busy=best.w.out+1}else busy=set[0].at+Math.max(...set.map(o=>o.good))}return T0}
{// self-check on made-up minutes
 const mk=a=>Float32Array.from(a.flat()),flat=[100,100.05,99.95,100],o={g:1,at:0,L:99,S:98,good:3,end:null};
 assert.equal(play(mk([flat,flat,flat,flat]),o,1.6),null,'never reached');
 assert.equal(play(mk([flat,[100,100,99,99.5],flat,flat]),o,1.6),null,'touched, not traded through');
 const hit=play(mk([flat,[100,103,98.9,100],[100,100.7,100,100.5],flat]),o,1.6);assert(hit.fill===1&&hit.out===2&&hit.why==='target'&&Math.abs(hit.ex-100.6)<1e-4,'the fill minute cannot reach the target');
 assert.equal(play(mk([flat,[100,103,97,100]]),o,1.6).why,'stop','stop in the fill minute');
 assert.equal(play(mk([flat,[100,100,98.9,99],[97,103,96,100]]),o,1.6).ex,97,'gap through the stop');
 assert(Math.abs(net(o,{ex:100.6,why:'target',out:10,fill:10},0.0002)-1.6/99)<1e-9,'a target costs nothing');
 assert.equal(nyOpen(Math.floor(T('2025-07-01')/DAY)),810);assert.equal(nyOpen(Math.floor(T('2025-12-01')/DAY)),870)}

if(process.argv[1].endsWith('research58.mjs')){
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=3)=>(100*v).toFixed(d)+'%',mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:a.length?99:0};
const NAME=['','1 trend dip','2 wick catch','3 day sweep','4 NY range','5 squeeze','6 VWAP stretch'],COINS=['BTC','ETH','SOL','XRP','BNB','DOGE'],JUDGE=T('2024-01-01'),HOLD=T('2025-07-01'),hold=process.argv[2]==='holdout',ix=JSON.parse(fs.readFileSync('k1m/index.json'));
const tDay=a=>{const m=mean(a.map(x=>x.v)),g=new Map();for(const x of a){const d=Math.floor(x.t/DAY);g.set(d,(g.get(d)||0)+x.v-m)}let s=0;for(const x of g.values())s+=x*x;return m*a.length/Math.sqrt(s)};
const res={},LATE={},F={};for(let k=1;k<=6;k++)for(const R of[1.6,2.5])res[k+'/'+R]=[],LATE[k+'/'+R]=[];
for(const c of COINS)for(const q of['USDT','USDC']){if(hold&&q==='USDT')continue;const s=c+q,b=fs.readFileSync(`k1m/${s}.bin`);let M=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));const t0=ix[s].t0;if(!hold&&q==='USDC')M=M.slice(0,(HOLD-t0)/60*4); // the holdout is not even loaded into the rules
 F[s]={M,t0};const slip=c==='BTC'||c==='ETH'?0.0002:0.0005,O=orders(M,t0);
 for(const key of Object.keys(res)){const [k,R]=key.split('/').map(Number);if(hold&&(k!==+process.argv[3]||R!==+process.argv[4]))continue;const list=O.filter(o=>{const d=Math.abs(o.L-o.S)/o.L;return o.k===k&&d>=0.002&&d<=0.035&&(!hold||t0+o.at*60>=HOLD)}),row=({o,w,v})=>({s,c,g:o.g,t:t0+o.at*60,d:Math.abs(o.L-o.S)/o.L,o,w,slip,v,usdt:net(o,w,slip,FEES.usdt),win:w.why==='target'});
  res[key].push(...run(M,list,R,slip).map(row));LATE[key].push(...run(M,list,R,slip,5).map(row))}
 console.error(s,'orders',O.length)}
const line=(n,a,v=a.map(x=>x.v))=>{say(`   ${n.padEnd(26)} n ${String(a.length).padStart(6)}  win ${pct(v.filter(x=>x>0).length/(v.length||1),0).padStart(4)}  mean ${pct(mean(v)).padStart(8)}  PF ${pf(v).toFixed(2)}`);return pf(v)};
const placebo=(a,R,seed)=>{const r=mulberry(seed),v=[];for(const x of a){const {M,t0}=F[x.s],dt=new Date(x.t*1000),m0=(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),1)/1000-t0)/60,at=Math.max(0,Math.floor(m0+r()*43000)),o=M[at*4],ref=M[x.o.at*4];if(!(o>0))continue;const off=x.o.L/ref,p={...x.o,at,L:o*off,S:o*off*(x.o.S/x.o.L),end:x.o.end?at+x.o.end-x.o.at:null},w=play(M,p,R);if(w)v.push(net(p,w,x.slip))}return mean(v)};
const pass=[];for(const [key,a] of Object.entries(res)){if(!a.length)continue;const [k,R]=key.split('/').map(Number),C=a.filter(x=>x.t<JUDGE),J=a.filter(x=>x.t>=JUDGE);say(`\n${NAME[k]}, target ${R}R: ${(a.length/(hold?17:54)).toFixed(0)} trades a month, median stop ${pct(a.map(x=>x.d).sort((p,q)=>p-q)[a.length>>1],2)}, targets hit ${pct(a.filter(x=>x.win).length/a.length,0)}, t ${tDay(a).toFixed(2)}`);
 if(hold){const p=line('HOLDOUT 2025-07 on',a);line('5 minutes late',LATE[key]);line('at USDT fees',a,a.map(x=>x.usdt));for(const c of COINS)line(c,a.filter(x=>x.c===c));say(p>1&&a.length>=100?'   PASSES the holdout':'   FAILS the holdout');continue}
 const pc=line('choose 2021 to 2023',C),yr=[2021,2022,2023].map(y=>line('  '+y,C.filter(x=>new Date(x.t*1000).getUTCFullYear()===y)));line('judge 2024-01 to 2025-06',J);const j1=line('  first half',J.filter(x=>x.t<T('2024-10-01'))),j2=line('  second half',J.filter(x=>x.t>=T('2024-10-01')));
 const lt=line('judge, 5 minutes late',LATE[key].filter(x=>x.t>=JUDGE));
 line('long',a.filter(x=>x.g>0));line('short',a.filter(x=>x.g<0));const z=[...a].sort((p,q)=>p.d-q.d),n3=z.length/3|0;line('calm (narrow stops)',z.slice(0,n3));line('middle',z.slice(n3,2*n3));line('wild (wide stops)',z.slice(2*n3));line('at USDT fees',a,a.map(x=>x.usdt));
 const ok={choose:C.length>=300&&pc>1.05&&yr.filter(x=>x>1).length>=2,judge:J.length>=200&&j1>1&&j2>1,t:tDay(a)>=2,late:lt>1};
 if(ok.choose&&ok.judge&&ok.t){const p=[];for(let i=1;i<=200;i++)p.push(placebo(a,R,i));p.sort((x,y)=>x-y);say(`   random times: average ${pct(mean(p))}, 95th percentile ${pct(p[189])}`);ok.placebo=mean(a.map(x=>x.v))>p[189]}
 const bad=Object.keys(ok).filter(q=>!ok[q]);say(bad.length?'   FAILS: '+bad.join(', '):'   PASSES: open the holdout');if(!bad.length)pass.push(key)}
say('\nPASSED before the holdout: '+(pass.join(', ')||'nothing'));
fs.writeFileSync(hold?`research58-holdout-${process.argv[3]}-${process.argv[4]}-output.txt`:'research58-output.txt',out.join('\n')+'\n')}
