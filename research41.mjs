// research41: two patterns from Thomas Bulkowski's "Trading Classic Chart Patterns", on DAILY candles as in the book. (asked 2026-12-07: "study this too")
// His figures are from stocks, measured to the best later price with no costs, so they are not trade results. This measures trades.
// PRE-REGISTERED before it ran. Two variants (about 128 things were tried earlier in this project). His scoring filters are left out.
//  Pivot = highest high / lowest low of the 5 days each side (usable 5 days later).
//  K1 DOUBLE BOTTOM (mirror: double top): two pivot lows 10-60 days apart within 1 ATR, nothing lower between, middle peak 3+ ATR above them;
//     first close above that peak within 30 days of the second low -> buy next open. Stop under the lower low. Target = peak + pattern height ("measure rule").
//  K2 RECTANGLE: in the last 60 days 2+ pivot highs within 0.75 ATR of the top and 2+ pivot lows within 0.75 ATR of the bottom, 3+ ATR apart, 15+ days old, no close outside;
//     first close outside -> trade that way next open. Stop at the other side. Target = measure rule. (A plain 20-day channel breakout was already tested in research17.)
//  Out after 60 days. Skipped if the stop is over 30% away or the open is already past the target or stop. One trade per coin per pattern.
// Coins: point-in-time top 50 by 30-day volume, delisted included. Costs: fee 0.05% + slippage 0.1% per side, limit target 0.02%, stops 0.3% worse, actual funding.
// PASS = 200+ trades and profit factor above 1 in BOTH halves, trades crossing the cut dropped and 20 days left out after it.
// Usage: node research41.mjs
import fs from 'node:fs';
import './rectangle.js';
import {fsum} from './research35.mjs';
const DAY=86400,K=5,TICK=0.0002;
const D=JSON.parse(fs.readFileSync('klines-1d-all.json'));
// point-in-time top 50
const by=new Map();for(const [s,v] of Object.entries(D)){let sum=0;v.k.forEach((k,i)=>{sum+=k[5];if(i>=30)sum-=v.k[i-30][5];if(i>=59){let a=by.get(k[0]);if(!a)by.set(k[0],a=[]);a.push([sum,s])}})}
const top=new Map();for(const [t,a] of by)top.set(t,new Set(a.sort((x,y)=>y[0]-x[0]).slice(0,50).map(x=>x[1])));

const {prep,walk}=globalThis.RECT;

// setups read at the close of day i: {g, level (the breakout price), sl, tp} or null
export function double(R,i,g,x){const A=x.atr[i],piv=(g>0?x.lo:x.hi),v=j=>g>0?R[j][3]:-R[j][2],top=j=>g>0?R[j][2]:-R[j][3],close=j=>g*R[j][4];
 const known=piv.filter(p=>p<=i-K&&p>=i-90),b=known.at(-1);if(b===undefined||i-b>30)return null;
 for(const a of known){const gap=b-a;if(gap<10||gap>60||Math.abs(v(a)-v(b))>x.atr[b])continue;
  const base=Math.min(v(a),v(b));let peak=-Infinity,ok=true;for(let j=a+1;j<b;j++){peak=Math.max(peak,top(j));if(v(j)<base)ok=false}
  for(let j=b+1;j<=i;j++){if(v(j)<base)ok=false;if(j<i&&close(j)>peak)ok=false}
  if(!ok||peak-base<3*A||!(close(i)>peak))continue;
  return{g,level:g*peak,sl:g*base*(1-g*TICK),tp:g*(peak+(peak-base))}}
 return null}
export const {rectangle}=globalThis.RECT;

export function run(s,R,find,dead){const x=prep(R),T=[];
 for(let i=60;i<R.length-1;i++){if(!top.get(R[i][0])?.has(s))continue;const q=find(R,i,x);if(!q)continue;
  const w=walk(R,i,q);if(w.state==='skip')continue;
  const g=q.g,e=w.entry,k=R[w.j];let t={ex:w.ex,tx:w.state==='time'?R[w.j+1][0]:k[0]+DAY/2,j:w.j,stopped:w.state==='sl',maker:w.state==='tp'};
  if(w.state==='open'){if(!dead)break;t={ex:k[4],tx:k[0]+DAY,j:w.j}}
  const after=n=>R[i+n]?g*(R[i+n][4]-q.level)<0:null;
  T.push({s,g,t0:R[i+1][0],e,...t,w1:after(7),m1:after(30)});i=t.j}
 return T}
export const net=t=>t.g*(t.ex/t.e-1)-0.0015-(t.maker?0.0002:0.0015)-(t.stopped?0.003:0)-t.g*fsum(t.s,t.t0,t.tx);

if(process.argv[1].endsWith('research41.mjs')){
 const end=Math.max(...Object.values(D).map(v=>v.k.at(-1)[0])),R={K1:[],K2:[]};
 for(const [s,v] of Object.entries(D)){if(v.k.length<120)continue;const dead=v.k.at(-1)[0]<end-3*DAY;
  R.K1.push(...run(s,v.k,(C,i,x)=>double(C,i,1,x)||double(C,i,-1,x),dead));R.K2.push(...run(s,v.k,rectangle,dead))}
 const out=[],say=v=>{out.push(v);console.log(v)};
 const pf=a=>{let w=0,l=0;for(const t of a){const v=net(t);v>0?w+=v:l-=v}return l?w/l:a.length?99:0};
 const share=(a,f)=>a.length?Math.round(100*a.filter(f).length/a.length):0;
 const stat=a=>a.length?`n=${a.length} win ${share(a,t=>net(t)>0)}% net ${(100*a.reduce((x,t)=>x+net(t),0)/a.length).toFixed(2)}% PF ${pf(a).toFixed(2)}`:'n=0';
 const btc=D.BTCUSDT.k,volAt=new Map();for(let i=31;i<btc.length;i++){const r=[];for(let q=i-30;q<i;q++)r.push(Math.log(btc[q][4]/btc[q-1][4]));const m=r.reduce((a,v)=>a+v,0)/30;volAt.set(btc[i][0],Math.sqrt(r.reduce((a,v)=>a+(v-m)**2,0)/30))}
 const vs=[...volAt.values()].sort((a,b)=>a-b),v1=vs[vs.length/3|0],v2=vs[2*vs.length/3|0],passed=[];
 for(const [id,a] of Object.entries(R)){a.sort((x,y)=>x.t0-y.t0);const cut=(a[0].t0+a.at(-1).t0)/2,o=a.filter(t=>t.tx<cut),n=a.filter(t=>t.t0>=cut+20*DAY),pass=a.length>=200&&pf(o)>1&&pf(n)>1;if(pass)passed.push(id);
  say(`\n=== ${id==='K1'?'K1 DOUBLE BOTTOM / TOP':'K2 RECTANGLE breakout'} (daily): ${pass?'PASS':'FAIL'} ===`);
  say(`all   ${stat(a)}\nolder ${stat(o)}  (to ${new Date(cut*1000).toISOString().slice(0,10)})\nnewer ${stat(n)}\nsince June 2025 ${stat(a.filter(t=>t.t0>=Date.parse('2025-06-01')/1000))}`);
  say(`long  ${stat(a.filter(t=>t.g>0))} | short ${stat(a.filter(t=>t.g<0))}`);
  const yr={};for(const t of a)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);say('by year: '+Object.entries(yr).map(([y,v])=>`${y} PF ${pf(v).toFixed(2)} (${v.length})`).join(' | '));
  const vol=t=>volAt.get(t.t0-DAY);say(`BTC volatility: low PF ${pf(a.filter(t=>vol(t)<v1)).toFixed(2)} | mid ${pf(a.filter(t=>vol(t)>=v1&&vol(t)<v2)).toFixed(2)} | high ${pf(a.filter(t=>vol(t)>=v2)).toFixed(2)}`);
  say(`measure rule: target reached before the stop ${share(a,t=>t.maker)}%, stopped first ${share(a,t=>t.stopped)}%, neither in 60 days ${share(a,t=>!t.maker&&!t.stopped)}%`);
  say(`price back on the wrong side of the breakout: after 1 week ${share(a.filter(t=>t.w1!==null),t=>t.w1)}%, after 1 month ${share(a.filter(t=>t.m1!==null),t=>t.m1)}%`)}
 say(`\nPASSED: ${passed.join(', ')||'nothing'}`);
 fs.writeFileSync('research41-output.txt',out.join('\n'))}
