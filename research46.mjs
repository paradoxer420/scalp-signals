// research46: do the biggest traders' positions rank coins? Asked 2026-12-09 ("Run the test") after the research in research46-notes.md.
// PRE-REGISTERED before it ran. Nothing is changed after the results.
//  Signal: top-trader long/short POSITION ratio (metrics-1h.jsonl, 256 coins, hourly from 2021-12-12). At 00:00 UTC of day t use only hourly readings before t:
//   raw = mean of the last 24 hours (need 18); rel = raw / mean of the 720 hours before those 24 (need 500).
//  Universe: each month, the 30 coins with the highest median 30-day dollar volume (>= $2M, listed 90+ days, with metrics data), delisted coins included, point in time.
//  Trade: rank the coins that day; a fifth of them per leg (at least 4, need 20+ coins); equal weight; dollar neutral (1 long unit, 1 short unit).
//   Enter at the OPEN of day t, exit at the open of day t+H. A new cohort every day, each held H days, so the book is H overlapping cohorts (each cohort's result is spread over its H days).
//  Costs: 0.05% fee + 0.05% slippage per trade, 4 trades per cohort (in and out, both legs) = 0.40%. Funding paid on longs, received on shorts, from the real funding history.
//  VARIANTS (6): A follow the top traders (long the most long-positioned), rel, H=3 [primary, the direction the source repo found]; B same, H=1; C same, H=5;
//   D follow, raw level, H=3; E contrarian (long the least long-positioned), rel, H=3; F contrarian, raw, H=3.
//  Note: the first description given to the user (long the least crowded) is variant E; the repo's positive IC points to A. Both are in.
//  PASS (every one must hold, per variant) = net of costs and funding: positive in BOTH halves (split at the midpoint of the cohort dates) AND positive from 2025-03-20 on
//   AND positive with costs doubled (0.80%) AND t-statistic >= 2.0 on non-overlapping cohorts AND 200+ position-opens (cohorts x legs) in each half.
//  Also reported (project rule 3): by year, by BTC 30-day volatility tercile, long leg vs short leg. About 5,800 configurations were tried before; 6 more here.
//  A passing variant is judged more strictly if it is not A or E (post-hoc ideas are not allowed to rescue it).
// Usage: node --max-old-space-size=8192 research46.mjs
import fs from 'node:fs';
import readline from 'node:readline';
import assert from 'node:assert';
import {fsum} from './research35.mjs';
const DAY=86400,H1=3600,T=d=>Date.parse(d)/1000,FEE=0.0005,SLIP=0.0005,AFTER=T('2025-03-20');
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
export const VARIANTS={A:{dir:1,rel:true,H:3},B:{dir:1,rel:true,H:1},C:{dir:1,rel:true,H:5},D:{dir:1,rel:false,H:3},E:{dir:-1,rel:true,H:3},F:{dir:-1,rel:false,H:3}};
// legs: sort by score; long = the top fifth of dir*score, short = the bottom fifth
export function legs(items,dir){const n=items.length,k=Math.max(4,Math.floor(n/5));if(n<20)return null;
 const s=[...items].sort((a,b)=>dir*(b.v-a.v)||(a.s<b.s?-1:1));return{long:s.slice(0,k),short:s.slice(-k)}}
// prefix sums over the hourly readings of one coin: mean of the readings with time in [a,b)
export function meanIn(c,a,b,need){const lb=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<v?lo=m+1:hi=m}return lo};
 const i=lb(a),j=lb(b);return j-i>=need?(c.p[j]-c.p[i])/(j-i):null}
{const it=Array.from({length:25},(_,i)=>({s:'C'+i,v:i}));const f=legs(it,1),g=legs(it,-1);
 assert(f.long.length===5&&f.long[0].v===24&&f.short.at(-1).v===0,'follow: long the highest');assert(g.long[0].v===0&&g.short.at(-1).v===24,'contrarian mirrors it');
 assert(legs(it.slice(0,19),1)===null,'under 20 coins: no trade');
 const c={t:[0,1,2,3],p:[0,1,3,6,10]};assert(meanIn(c,1,3,2)===2.5&&meanIn(c,1,3,3)===null,'window mean and the need rule')}

if(process.argv[1].endsWith('research46.mjs')){
 const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),GOLD=/^(XAUT|PAXG)USDT$/,C={};
 for(const [s,v] of Object.entries(M)){if(GOLD.test(s)||v.k.length<120)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
 const X={};await new Promise(r=>{const rl=readline.createInterface({input:fs.createReadStream('metrics-1h.jsonl')});
  rl.on('line',l=>{const o=JSON.parse(l),t=[],p=[0];for(const w of o.rows){if(w[2]==null||!isFinite(w[2]))continue;t.push(w[0]);p.push(p.at(-1)+w[2])}X[o.s]={t,p}});rl.on('close',r)});
 const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY,out=[],say=v=>{out.push(v);console.log(v)};
 const first=T('2021-12-12')+31*DAY;
 // monthly universe: has metrics, dollar volume, listed 90+ days
 const uni=new Map();for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last||t<first-31*DAY)continue;const a=[];
  for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(!X[s]||i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
  uni.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).slice(0,30).map(p=>p[1]))}
 // BTC 30-day volatility at each day, for terciles
 const btc=C.BTCUSDT,vol=new Map();for(const [t,i] of btc.at){if(i<31)continue;const r=[];for(let j=i-29;j<=i;j++)r.push(btc.k[j][4]/btc.k[j-1][4]-1);const m=r.reduce((a,b)=>a+b)/30;vol.set(t,Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/29))}
 const vs=[...vol.values()].sort((a,b)=>a-b),v1=vs[vs.length/3|0],v2=vs[2*vs.length/3|0];
 const px=(s,t)=>{const x=C[s],i=x.at.get(t);return i===undefined?null:x.k[i][1]}; // open of day t
 const exitPx=(s,t)=>{const x=C[s];let i=x.at.get(t);if(i!==undefined)return x.k[i][1];i=x.at.get(t-DAY);return null}; // a missing exit day drops the coin
 const stat=a=>{const n=a.length;if(n<30)return null;const m=a.reduce((p,q)=>p+q,0)/n;const sd=Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(n-1));return{n,mean:m,ann:m*365,sharpe:m/sd*Math.sqrt(365),t:m/sd*Math.sqrt(n)}};
 const f2=s=>s?`${(100*s.ann).toFixed(1)}%/yr  Sharpe ${s.sharpe.toFixed(2)}`:'-';
 const days=[];for(let t=first;t<=last;t+=DAY)days.push(t);
 const mid=days[days.length>>1];
 for(const [name,V] of Object.entries(VARIANTS)){
  const co=[];let skipped=0;
  for(const t of days){if(t+V.H*DAY>last+DAY)break;const d=new Date(t*1000),list=uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[];const items=[];
   for(const s of list){const c=X[s],raw=meanIn(c,t-24*H1,t,18);if(raw===null)continue;let v=raw;if(V.rel){const base=meanIn(c,t-(24+720)*H1,t-24*H1,500);if(base===null||base<=0)continue;v=raw/base}
    const e=px(s,t),x=exitPx(s,t+V.H*DAY);if(e===null||x===null)continue;items.push({s,v,e,x})}
   const L=legs(items,V.dir);if(!L){skipped++;continue}
   const g=a=>a.reduce((p,q)=>p+(q.x/q.e-1),0)/a.length,fd=a=>a.reduce((p,q)=>p+fsum(q.s,t,t+V.H*DAY),0)/a.length;
   const lg=g(L.long)-fd(L.long),sh=-g(L.short)+fd(L.short); // long pays funding, short receives it
   co.push({t,lg,sh,gross:lg+sh,legs:L.long.length+L.short.length,vol:vol.get(t-DAY)??v1})}
  say(`\n=== variant ${name}: ${V.dir>0?'follow':'contrarian'}, ${V.rel?'relative':'raw'}, hold ${V.H} days; ${co.length} cohorts (${skipped} days skipped, under 20 coins) ===`);
  let pass=true;const why=[];
  for(const mult of[1,2]){const cost=4*(FEE+SLIP)*mult,inc=co.map(c=>[c.t,(c.gross-cost)/V.H]);
   const A=stat(inc.map(x=>x[1])),a=stat(inc.filter(x=>x[0]<mid).map(x=>x[1])),b=stat(inc.filter(x=>x[0]>=mid).map(x=>x[1])),af=stat(inc.filter(x=>x[0]>=AFTER).map(x=>x[1]));
   const strideT=stat(co.filter((c,i)=>i%V.H===0).map(c=>c.gross-cost));
   say(`cost ${(100*cost).toFixed(2)}% per cohort: all ${f2(A)} | older half ${f2(a)} | newer half ${f2(b)} | since 2025-03-20 ${f2(af)} | t on non-overlapping cohorts ${strideT?.t.toFixed(2)}`);
   if(mult===1){const opens=h=>co.filter(c=>h(c.t)).reduce((p,c)=>p+c.legs,0);
    const ok=A&&a&&b&&af&&a.mean>0&&b.mean>0&&af.mean>0&&strideT.t>=2&&opens(t=>t<mid)>=200&&opens(t=>t>=mid)>=200;
    if(!ok){pass=false;why.push('1x: '+[a?.mean>0?'':'older half',b?.mean>0?'':'newer half',af?.mean>0?'':'since 2025-03-20',strideT?.t>=2?'':'t<2'].filter(Boolean).join(', '))}
    say(`position-opens: older half ${opens(t=>t<mid)}, newer half ${opens(t=>t>=mid)}; before costs (funding in): ${f2(stat(co.map(c=>c.gross/V.H)))}; long leg ${(100*365*co.reduce((p,c)=>p+c.lg,0)/co.length/V.H).toFixed(1)}%/yr, short leg ${(100*365*co.reduce((p,c)=>p+c.sh,0)/co.length/V.H).toFixed(1)}%/yr (before costs)`);
    const yr={};for(const c of co)(yr[new Date(c.t*1000).getUTCFullYear()]??=[]).push((c.gross-cost)/V.H);
    say('by year (net, per year): '+Object.entries(yr).map(([y,v])=>`${y} ${(100*365*v.reduce((p,q)=>p+q,0)/v.length).toFixed(1)}%`).join(' | '));
    const tr=[[],[],[]];for(const c of co)tr[c.vol<v1?0:c.vol<v2?1:2].push((c.gross-cost)/V.H);
    say('by BTC volatility, calm / middle / wild (net, per year): '+tr.map(v=>(100*365*v.reduce((p,q)=>p+q,0)/v.length).toFixed(1)+'%').join(' / '))}
   else if(!(A&&A.mean>0))pass=false}
  say(`VERDICT ${name}: ${pass?'PASS all conditions':'FAIL ('+why.join('; ')+(why.length?'':' at double costs')+')'}`)}
 say(`\ncohort dates ${new Date(days[0]*1000).toISOString().slice(0,10)} to ${new Date(last*1000).toISOString().slice(0,10)}, split at ${new Date(mid*1000).toISOString().slice(0,10)}`);
 fs.writeFileSync('research46-output.txt',out.join('\n'))}
