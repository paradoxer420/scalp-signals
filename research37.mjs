// research37: do resting LIMIT orders (maker fee) turn a scalp rule positive, with many trades? (asked 2026-12-07: "proper functioning scalp signal, better, more trades")
// Why this and not another indicator: the best earlier rules were slightly positive before costs, and costs sank them. Nothing here was tested with limit entries.
// PRE-REGISTERED before it ran. Three variants (about 48 were tried earlier in this project, so a lone marginal pass is probably luck). Nothing is tuned afterwards.
//  L1 PULLBACK-LIMIT (1h): 1h trend (close vs EMA50, EMA20 vs EMA50, unchanged 2 candles) agrees with the daily trend: rest a limit at EMA20 for the next candle only. Stop 2 ATR (1-8%).
//                          Out at market when the 1h trend breaks.
//  L2 DIP-LIMIT      (1h): with the daily trend, rest a limit 1.5 ATR below the last close (mirror short) for the next candle only. Target = limit order at that last close. Stop 2 ATR below the fill.
//                          Out at market after 24 candles. Skipped if the target is under 0.6% away or the stop over 8%.
//  L3 DIP-LIMIT      (15m): L2 on 15m candles.
// Fills: a limit order fills only if price trades 0.02% BEYOND it (a touch does not count). The filling candle can stop the trade but never reaches the target. Stop checked before target.
// Costs: maker 0.02% on a limit fill; market exits fee 0.05% + slippage 0.05%; stops 0.1% worse still; actual funding.
// Coins: point-in-time top 30, delisted included. Periods: OLD = 2022-01 to 2025-05, NEW = 2025-06 on (15m exists from 2026-06 only).
// PASS (L1, L2) = 200+ trades in NEW, profit factor above 1 in BOTH halves of NEW and above 1 in OLD.
// L3 passing both halves would still need older 15m candles before it counts.
// Usage: node research37.mjs
import fs from 'node:fs';
import {ema,atr,member,net,gross} from './research35.mjs';
const MAKER=0.0002,TAKER=0.0005,SLIP=0.0005,THRU=0.0002,DAY=86400;
const state=c=>{const a=ema(c,20),b=ema(c,50);return{a,st:c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0)}};
// trend of the last daily candle closed by time t
export function dayTrend(k){const {st}=state(k.map(x=>x[4])),end=k.map(x=>x[0]+DAY);
 return t=>{let lo=0,hi=end.length;while(lo<hi){const m=(lo+hi)>>1;end[m]<=t?lo=m+1:hi=m}return lo?st[lo-1]:0}}
// net() charges taker + slippage on both sides; give back the difference on each side that was a limit fill
export const lnet=t=>net(t)+(TAKER+SLIP-MAKER)*(t.maker?2:1);

export function limitRun(s,R,sec,kind,trend,ok,dead){const c=R.map(k=>k[4]),{a,st}=state(c),A=atr(R),T=[];let orders=0;
 for(let i=56;i<R.length-1;i++){const g=trend(R[i][0]+sec);if(!g)continue;let lim,tp=null;
  if(kind==='PB'){if(!(st[i]===g&&st[i-1]===g&&g*(c[i]-a[i])>0))continue;lim=a[i]}else{lim=c[i]-g*1.5*A[i];tp=c[i]}
  const sl=lim-g*2*A[i],sp=Math.abs(lim-sl)/lim,j0=i+1,k=R[j0],t0=k[0];
  if(!(sp<=0.08&&(kind==='PB'?sp>=0.01:Math.abs(tp-lim)/lim>=0.006))||!ok(s,t0))continue;
  orders++;if(!(g>0?k[3]<=lim*(1-THRU):k[2]>=lim*(1+THRU)))continue;
  let x=null;
  for(let j=j0;j<R.length&&!x;j++){const b=R[j];
   if(g>0?b[3]<=sl:b[2]>=sl)x={ex:j===j0?sl:g>0?Math.min(sl,b[1]):Math.max(sl,b[1]),tx:b[0]+sec/2,j,stopped:true};
   else if(tp!=null&&j>j0&&(g>0?b[2]>=tp*(1+THRU):b[3]<=tp*(1-THRU)))x={ex:tp,tx:b[0]+sec/2,j,maker:true};
   else if(j+1<R.length){if(kind==='PB'?st[j]!==g:j-j0>=23)x={ex:R[j+1][1],tx:R[j+1][0],j}}
   else if(dead)x={ex:b[4],tx:b[0]+sec,j}}
  if(!x)break; // still open at the end of the data
  T.push({s,g,t0,e:lim,ex:x.ex,tx:x.tx,stopped:!!x.stopped,maker:!!x.maker});i=x.j}
 return{T,orders}}

if(process.argv[1].endsWith('research37.mjs')){
 const D=JSON.parse(fs.readFileSync('klines-1d-all.json')),OLD0=Date.parse('2022-01-01')/1000,NEW0=Date.parse('2025-06-01')/1000,trends={};
 const run=(file,sec,kind,a,b)=>{const H=JSON.parse(fs.readFileSync(file)),end=Math.max(...Object.values(H).map(r=>r.length?r.at(-1)[0]:0)),T=[];let orders=0;
  for(const [s,R] of Object.entries(H)){if(R.length<400||!D[s])continue;const x=limitRun(s,R,sec,kind,trends[s]??=dayTrend(D[s].k),(s,t)=>t>=a&&t<b&&member(s,t),R.at(-1)[0]<end-2*DAY);T.push(...x.T);orders+=x.orders}
  T.sort((x,y)=>x.t0-y.t0);return{T,orders}};
 const out=[],P=x=>{out.push(x);console.log(x)};
 const pf=a=>{let w=0,l=0;for(const t of a){const v=lnet(t);v>0?w+=v:l-=v}return l?w/l:a.length?99:0};
 const avg=(a,f)=>(100*a.reduce((x,t)=>x+f(t),0)/a.length).toFixed(3);
 const stat=a=>a.length?`n=${a.length} win ${(100*a.filter(t=>lnet(t)>0).length/a.length).toFixed(0)}% gross ${avg(a,gross)}% net ${avg(a,lnet)}% PF ${pf(a).toFixed(2)}`:'n=0';
 const half=a=>{if(!a.length)return[[],[]];const c=(a[0].t0+a.at(-1).t0)/2;return[a.filter(t=>t.t0<c),a.filter(t=>t.t0>=c)]};
 const btcK=D.BTCUSDT.k,volAt=new Map();for(let i=31;i<btcK.length;i++){const r=[];for(let q=i-30;q<i;q++)r.push(Math.log(btcK[q][4]/btcK[q-1][4]));const m=r.reduce((a,v)=>a+v,0)/30;volAt.set(btcK[i][0],Math.sqrt(r.reduce((a,v)=>a+(v-m)**2,0)/30))}
 const vs=[...volAt].filter(([t])=>t>=OLD0).map(x=>x[1]).sort((a,b)=>a-b),v1=vs[vs.length/3|0],v2=vs[2*vs.length/3|0],vol=t=>volAt.get(t.t0-t.t0%DAY),passed=[];
 for(const [id,name,kind,sec,sets] of[
  ['L1','L1 PULLBACK-LIMIT 1h','PB',3600,[['OLD','klines-1h-old.json',OLD0,NEW0],['NEW','klines-1h-long.json',NEW0,4e9]]],
  ['L2','L2 DIP-LIMIT 1h','DIP',3600,[['OLD','klines-1h-old.json',OLD0,NEW0],['NEW','klines-1h-long.json',NEW0,4e9]]],
  ['L3','L3 DIP-LIMIT 15m','DIP',900,[['NEW','klines-15m-long.json',Date.parse('2026-06-01')/1000,4e9]]]]){
  const r={},fills={};for(const [per,file,a,b] of sets){const x=run(file,sec,kind,a,b);r[per]=x.T;fills[per]=x.T.length/x.orders}
  const all=[...(r.OLD||[]),...r.NEW],[n1,n2]=half(r.NEW),pass=r.NEW.length>=200&&pf(n1)>1&&pf(n2)>1&&(!r.OLD||pf(r.OLD)>1);if(pass)passed.push(id);
  P(`\n=== ${name}: ${pass?(r.OLD?'PASS':'PASSES halves, older candles still needed'):'FAIL'} ===`);
  for(const per of Object.keys(r)){const[h1,h2]=half(r[per]);P(`${per}   ${stat(r[per])}  (halves PF ${pf(h1).toFixed(2)} / ${pf(h2).toFixed(2)}) fill rate ${(100*fills[per]).toFixed(0)}%`)}
  P(`long  ${stat(all.filter(t=>t.g>0))} | short ${stat(all.filter(t=>t.g<0))}`);
  P(`exits: target ${(100*all.filter(t=>t.maker).length/all.length).toFixed(0)}% stop ${(100*all.filter(t=>t.stopped).length/all.length).toFixed(0)}% market ${(100*all.filter(t=>!t.maker&&!t.stopped).length/all.length).toFixed(0)}%`);
  const yr={};for(const t of all)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);P('by year: '+Object.entries(yr).map(([y,a])=>`${y} PF ${pf(a).toFixed(2)} (${a.length})`).join(' | '));
  P(`BTC volatility: low PF ${pf(all.filter(t=>vol(t)<v1)).toFixed(2)} | mid ${pf(all.filter(t=>vol(t)>=v1&&vol(t)<v2)).toFixed(2)} | high ${pf(all.filter(t=>vol(t)>=v2)).toFixed(2)}`)}
 P(`\nPASSED: ${passed.join(', ')||'nothing'}`);
 fs.writeFileSync('research37-output.txt',out.join('\n'))}
