// research56: a 15-minute scalp. PRE-REGISTERED 2026-12-22, before any return of these rules was looked at. Four rules, one setting each, no grid. About 5,850 variants were tried before.
// Why these: ordinary 15m patterns earn 0.005% to 0.013% a trade before costs (arXiv 2607.09426, 2608.21888) against 0.15-0.3% in costs, so only rare, large, forced moves can pay.
// The live page and the phone widget see about 100 candles per coin, so everything uses the previous 96 candles (1 day).
//  V = mean true range of the 96 candles before the signal candle, as a share of price. body = close/open - 1.
//  A TIMED BOUNCE : the page's 1h "bounce + trend" signal, but a resting limit buy one third of the way from the signal price to its stop, good for 4 hours (16 candles). Filled only if price trades
//                   0.02% beyond it. Same stop, target and 48h end as the original. Judged per SIGNAL against the original entry (an unfilled signal earns 0). Forced trader: none, it only saves cost and risk.
//  B MARKET FLUSH : coin body <= -5V and <= -1.5%, while BTC's body in the same candle is <= -3 of BTC's V. Buy. Leveraged longs are closed by force across the market; earlier hourly work hints it bounces.
//  C COIN FLUSH   : same coin candle, but BTC's body is above -1.5 of its V. Buy. Contrast to B: news about one coin should not bounce.
//  D IGNITION     : body >= +5V and >= 1.5%, quote volume >= 8x the 96-candle median, close in the top quarter of the candle and above the 96-candle high, BTC's |body| under 3V. Buy (mirror: sell). Shorts are
//                   forced to buy back and the coin enters the "top movers" lists.
//  B, C stop: the candle's low minus 2V. D stop: the middle of the candle. Skipped if the stop is under 0.5% or over 10% away. All leave at the open 32 candles (8 hours) after entry.
//  At most 5 open per rule; when several fire at once the largest |body|/V goes first. One per coin.
// Entry: the next open. DELAY CHECK: the same rule entered one full candle later must also make money (a phone widget is often 10 minutes late).
// Costs: 0.05% fee a side, slippage 0.05% (0.10% on entry for B and C, bought in a panic), stops filled 0.1% worse or at the gap, funding with removed coins included. A: 0.02% maker entry, no slippage on it.
// Universe: point-in-time monthly top 30, removed coins included. Candle files have holes (only top-30 months are kept): nothing is computed across a hole.
// PERIODS: choose on 2022-01 to 2025-05, judge on 2025-06 to 2025-11, holdout 2025-12-01 on, opened once and only for a rule that passed everything before it.
//   Not fully clean: research42 and early tests used 15m candles from mid 2026 for other rules.
// PASS (B, C, D): 200+ trades before the holdout; mean before costs >= 0.30%; profit factor above 1 in both halves of the choosing period and in the judging period; day-clustered t >= 3; still positive without
//   its best 5 days; above the 95th percentile of 200 random-time placebos (same coin, month, side, stop distance, hold); profit factor above 1 with the late entry. Then profit factor above 1 in the holdout.
// PASS (A): mean per signal above the original's with a paired day-clustered t >= 2 before the holdout, better in all three periods, then better in the holdout.
// If nothing passes there is no second batch: the result is written down as it is.
// Usage: DELISTED=1 node --max-old-space-size=8192 research56.mjs [holdout RULE]
import fs from 'node:fs';
import './books.js';
import {member} from './research35.mjs';
import {series} from './research38.mjs';
import {signals,runCoin} from './research42.mjs';
import {mulberry} from './research47.mjs';
const Q=900,DAY=86400,T=d=>Date.parse(d)/1000,START=T('2022-01-01'),MID=T('2023-09-15'),JUDGE=T('2025-06-01'),HOLD=T('2025-12-01'),N=96,LAST=32,CAP=5;
const FEE=0.0005,SLIP=0.0005,PANIC=0.001,WORSE=0.001;

// ---- signal at the close of candle i of one gap-free series; rows are [time, open, high, low, close, quote volume]. Needs rows i-96-1 .. i. The page and the widget use this same function. ----
export function range96(R,i){let v=0;for(let j=i-N;j<i;j++)v+=Math.max(R[j][2]-R[j][3],Math.abs(R[j][2]-R[j-1][4]),Math.abs(R[j][3]-R[j-1][4]))/R[j-1][4];return v/N}
export function scalp15(R,i,btcBody,btcV){if(i<N+1)return[];const k=R[i],b=k[4]/k[1]-1;if(Math.abs(b)<0.015)return[];const V=range96(R,i),z=b/V,out=[];if(Math.abs(z)<5||!(V>0))return out;const bz=btcBody/btcV;
 if(b<0&&bz<=-3)out.push({rule:'B',g:1,z,sl:k[3]-2*V*k[4]});
 if(b<0&&bz>-1.5)out.push({rule:'C',g:1,z,sl:k[3]-2*V*k[4]});
 if(Math.abs(bz)<3){const g=Math.sign(b),prev=R.slice(i-N,i),med=prev.map(x=>x[5]).sort((x,y)=>x-y)[N/2],place=(k[4]-k[3])/(k[2]-k[3]||1);
  if(k[5]>=8*med&&(g>0?place>=0.75&&k[4]>Math.max(...prev.map(x=>x[2])):place<=0.25&&k[4]<Math.min(...prev.map(x=>x[3]))))out.push({rule:'D',g,z,sl:(k[2]+k[3])/2})}
 return out}
// walk from the open of candle j, stop first; tp only for rule A. Returns null when a hole in the file (not the end of the coin) cuts the trade.
export function walk15(R,j,g,sl,tp,end,dead,skipTp=-1){for(let q=j;q<R.length;q++){const k=R[q];
  if(q>=end)return{ex:k[1],tx:k[0],q};
  if(g*(q===j&&skipTp===j?1e12:k[1]-sl)<=0)return{ex:k[1],tx:k[0],q,stop:true};
  if(g>0?k[3]<=sl:k[2]>=sl)return{ex:sl,tx:k[0]+Q/2,q,stop:true};
  if(tp&&q!==skipTp&&(g>0?k[2]>=tp*1.0002:k[3]<=tp*0.9998))return{ex:tp,tx:k[0]+Q/2,q,maker:true}}
 return dead?{ex:R.at(-1)[4],tx:R.at(-1)[0]+Q,q:R.length-1}:null}

if(process.argv[1].endsWith('research56.mjs')){
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=2)=>(100*v).toFixed(d)+'%',mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};
const FR={...JSON.parse(fs.readFileSync('delisted-funding.json')),...JSON.parse(fs.readFileSync('funding-all.json'))},FC={};
const fsum=(s,a,b)=>{let c=FC[s];if(!c){const r=FR[s]||[];c=FC[s]={t:r.map(x=>x[0]),cum:[0]};for(const x of r)c.cum.push(c.cum.at(-1)+x[1])}const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
const tDay=(v,t)=>{const m=mean(v),g=new Map();v.forEach((x,i)=>{const d=Math.floor(t[i]/DAY);g.set(d,(g.get(d)||0)+x-m)});let s=0;for(const x of g.values())s+=x*x;return m*v.length/Math.sqrt(s)};
const hold=process.argv[2]==='holdout'?process.argv[3]:null;
// gap-free pieces; a piece that ends inside a month (not at a month end, not now) is a coin that stopped trading
const S={};let newest=0;for(const f of fs.readdirSync('k15')){const b=fs.readFileSync('k15/'+f),a=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),segs=[];let cur=null;
 for(let i=0;i<a.length;i+=6){const r=[a[i],a[i+1],a[i+2],a[i+3],a[i+4],a[i+5]];if(!hold&&r[0]>=HOLD)break;if(!cur||r[0]-cur.at(-1)[0]!==Q)segs.push(cur=[]);cur.push(r)}
 S[f.slice(0,-4)]=segs;newest=Math.max(newest,segs.at(-1)?.at(-1)[0]||0)}
const isDead=R=>{const t=R.at(-1)[0]+Q;return new Date(t*1000).getUTCDate()!==1&&t<newest-DAY};
const btc=new Map(),B=S.BTCUSDT;for(const R of B)for(let i=N+1;i<R.length;i++)btc.set(R[i][0],[R[i][4]/R[i][1]-1,range96(R,i)]);
say(`coins ${Object.keys(S).length}, pieces ${Object.values(S).reduce((a,x)=>a+x.length,0)}, BTC candles ${btc.size}, last candle ${new Date(newest*1000).toISOString()}${hold?' HOLDOUT OPENED for '+hold:''}`);
const from=hold?HOLD:START;
// ---- signals of B, C, D ----
const SIG=[];for(const [s,segs] of Object.entries(S))for(const R of segs){const dead=isDead(R);for(let i=N+1;i<R.length-1;i++){const k=R[i];if(Math.abs(k[4]/k[1]-1)<0.015||k[0]+Q<from||!member(s,k[0]+Q))continue;const b=btc.get(k[0]);if(!b)continue;for(const x of scalp15(R,i,...b))SIG.push({...x,s,R,i,dead,t:k[0]+Q})}}
SIG.sort((a,b)=>a.t-b.t||Math.abs(b.z)-Math.abs(a.z));
const net=(s,g,e,t0,x,slip)=>g*(x.ex/e-1)-2*FEE-slip-SLIP-(x.stop?WORSE:0)-g*fsum(s,t0,x.tx);
function run(rule,delay=0){const open=new Map(),T0=[];for(const x of SIG){if(x.rule!==rule)continue;const j=x.i+1+delay,k=x.R[j];if(!k)continue;for(const [s,tx] of open)if(tx<=k[0])open.delete(s);if(open.size>=CAP||open.has(x.s))continue;
  const e=k[1],d=x.g*(e-x.sl)/e;if(!(d>=0.005&&d<=0.1))continue;const w=walk15(x.R,j,x.g,x.sl,null,j+LAST,x.dead);if(!w)continue;open.set(x.s,w.tx);
  T0.push({s:x.s,g:x.g,t:k[0],d,R:x.R,j,dead:x.dead,gross:x.g*(w.ex/e-1),v:net(x.s,x.g,e,k[0],w,rule==='D'?SLIP:PANIC),stop:!!w.stop})}return T0}
const placebo=(tr,rule,seed)=>{const r=mulberry(seed),v=[];for(const x of tr){const m=new Date(x.t*1000),a=Date.UTC(m.getUTCFullYear(),m.getUTCMonth(),1)/1000,lo=Math.max(0,Math.ceil((a-x.R[0][0])/Q)),hi=Math.min(x.R.length-LAST-1,lo+2976);if(hi<=lo){v.push(0);continue}
  const j=lo+Math.floor(r()*(hi-lo)),e=x.R[j][1],w=walk15(x.R,j,x.g,e*(1-x.g*x.d),null,j+LAST,false);v.push(w?net(x.s,x.g,e,x.R[j][0],w,rule==='D'?SLIP:PANIC):0)}return mean(v)};
const NAME={B:'B market flush, buy',C:'C coin-only flush, buy',D:'D ignition, follow'};
for(const rule of hold?[hold].filter(r=>NAME[r]):['B','C','D']){const a=run(rule),late=run(rule,1),v=a.map(x=>x.v);say(`\n${NAME[rule]}: ${a.length} trades (${SIG.filter(x=>x.rule===rule).length} signals), before costs ${pct(mean(a.map(x=>x.gross)))}, after ${pct(mean(v))}, PF ${pf(v).toFixed(2)}, wins ${pct(v.filter(x=>x>0).length/v.length,0)}, stopped ${pct(a.filter(x=>x.stop).length/a.length,0)}, day-clustered t ${tDay(v,a.map(x=>x.t)).toFixed(2)}, days ${new Set(a.map(x=>Math.floor(x.t/DAY))).size}, median stop ${pct(a.map(x=>x.d).sort((p,q)=>p-q)[a.length>>1])}`);
 const part=(n,f,b=a)=>{const w=b.filter(f).map(x=>x.v);say(`   ${n.padEnd(24)} n ${String(w.length).padStart(5)}  mean ${pct(mean(w)).padStart(7)}  PF ${pf(w).toFixed(2)}`);return pf(w)};
 const P=hold?[part('holdout',()=>true)]:[part('2022-01 to 2023-09',x=>x.t<MID),part('2023-09 to 2025-05',x=>x.t>=MID&&x.t<JUDGE),part('judge 2025-06 to 11',x=>x.t>=JUDGE)];
 const L=part('one candle late',()=>true,late);
 for(const y of hold?[2025,2026]:[2022,2023,2024,2025])part('year '+y,x=>new Date(x.t*1000).getUTCFullYear()===y);
 if(rule==='D'){part('long',x=>x.g>0);part('short',x=>x.g<0)}
 {const q=[...a].sort((p,r)=>p.d-r.d),c=q.length/3|0;part('narrow stops (calm)',x=>x.d<q[c].d);part('middle',x=>x.d>=q[c].d&&x.d<q[2*c].d);part('wide stops (wild)',x=>x.d>=q[2*c].d)}
 const days=new Map();for(const x of a){const d=Math.floor(x.t/DAY);days.set(d,(days.get(d)||0)+x.v)}const best=new Set([...days].sort((p,q)=>q[1]-p[1]).slice(0,5).map(x=>x[0])),wo=a.filter(x=>!best.has(Math.floor(x.t/DAY))).map(x=>x.v);say(`   without its best 5 days: mean ${pct(mean(wo))}, PF ${pf(wo).toFixed(2)}`);
 const pl=[];for(let i=1;i<=200;i++)pl.push(placebo(a,rule,i));pl.sort((x,y)=>x-y);say(`   random times: average ${pct(mean(pl))}, 95th percentile ${pct(pl[189])}`);
 if(!hold){const ok={trades:a.length>=200,gross:mean(a.map(x=>x.gross))>=0.003,periods:P.every(x=>x>1),t:tDay(v,a.map(x=>x.t))>=3,best5:mean(wo)>0,placebo:mean(v)>pl[189],late:L>1};say(`   ${Object.values(ok).every(Boolean)?'PASSES the pre-holdout bar':'FAILS: '+Object.keys(ok).filter(k=>!ok[k]).join(', ')}`)}}

// ---- A: the 1h bounce signal entered at the next open (original) or by a limit one third of the way to its stop ----
if(!hold||hold==='A'){const {prep,stopFor}=globalThis.BOOKS,H1=series(1e12),cfg={i:0,tf:'1h',key:'bbrsi+aroon',filter:'trend',exit:'2R',dir:'long'},A=[];
 for(const [s,R1] of Object.entries(H1)){if(R1.length<800||!S[s])continue;const x=prep(R1),all=signals(x,false);if(!all)continue;const at=new Map(R1.map((k,i)=>[k[0],i]));
  runCoin(s,R1,x,all,()=>0,3600,[cfg],(_,t0,r,g)=>{if(t0<from||(!hold&&t0>=HOLD))return;const h=at.get(t0),sl=stopFor(x,h-1,g,R1[h][1]),R=S[s].find(q=>q[0][0]<=t0&&q.at(-1)[0]>=t0);if(!R)return;const j=(t0-R[0][0])/Q,e=R[j][1],tp=e+2*(e-sl),dead=isDead(R),end=j+192;if(!(e>sl))return;
   const o=walk15(R,j,1,sl,tp,end,dead);if(!o)return;const cost=(w,e,maker)=>(w.ex/e-1)-(maker?0.0002:FEE+SLIP)-(w.maker?0.0002:FEE+SLIP)-(w.stop?WORSE:0);
   const base=cost(o,e,false)-fsum(s,t0,o.tx),lim=e-(e-sl)/3;let q=j;while(q<j+16&&q<R.length&&!(R[q][3]<=lim*0.9998))q++;let v=0,fill=false;
   if(q<j+16&&q<R.length){const w=walk15(R,q,1,sl,tp,end,dead,q);if(!w)return;fill=true;v=cost(w,lim,true)-fsum(s,R[q][0],w.tx)}
   A.push({t:t0,base,v,fill})},from)}
 const d=A.map(x=>x.v-x.base);say(`\nA timed bounce: ${A.length} signals, original mean ${pct(mean(A.map(x=>x.base)))} PF ${pf(A.map(x=>x.base)).toFixed(2)}; limit filled ${pct(A.filter(x=>x.fill).length/A.length,0)}, per signal ${pct(mean(A.map(x=>x.v)))}, per fill ${pct(mean(A.filter(x=>x.fill).map(x=>x.v)))} PF ${pf(A.filter(x=>x.fill).map(x=>x.v)).toFixed(2)}; difference ${pct(mean(d))} t ${tDay(d,A.map(x=>x.t)).toFixed(2)}`);
 for(const [n,f] of hold?[['holdout',()=>true]]:[['2022-01 to 2023-09',x=>x.t<MID],['2023-09 to 2025-05',x=>x.t>=MID&&x.t<JUDGE],['judge 2025-06 to 11',x=>x.t>=JUDGE]]){const b=A.filter(f);say(`   ${n.padEnd(24)} n ${b.length}  original ${pct(mean(b.map(x=>x.base)))}  limit ${pct(mean(b.map(x=>x.v)))}`)}}
fs.writeFileSync(hold?`research56-holdout-${hold}-output.txt`:'research56-output.txt',out.join('\n')+'\n');
}
