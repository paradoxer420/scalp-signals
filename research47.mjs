// research47: market-neutral daily ranks that earn from carry, risk and trend rather than from fast price calls. Asked 2026-12-09 ("i want 2 of something that passes the bar").
// PRE-REGISTERED before it ran. The bar is NOT moved after the results. "Fewer than 2 survive" is a possible honest outcome and will be reported as such.
//  Signals (one direction each, taken from the literature, no sign hunting), computed at 00:00 UTC of day t from closes up to day t-1 and funding settlements before t:
//   S1 carry:  7-day funding per day;  long the LOWEST, short the highest.   S2 carryZ: that minus its 90-day mean over its 90-day sd; long the lowest.
//   S3 lowvol: 30-day sd of daily returns; long the lowest.                  S4 MAX: highest daily return of the last 30 days; long the HIGHEST (crypto "MAX momentum").
//   S5 reversal: 7-day return; long the losers.                              S6 momentum: return from the close of day t-36 to the close of day t-8 (28 days, skipping the last 7); long the winners.
//   S7 composite: mean of the six signals' within-day ranks (one fixed variant, no picking of parts).
//  Holds H = 7, 14, 28 days. A new cohort daily, each held H days; the book is H overlapping cohorts. 7 signals x 3 holds = 21 variants (about 5,800 tried before; the top-trader rank of research46 is NOT counted here).
//  Trade: top 30 coins by median 30-day dollar volume each month (>= $2M, listed 90+ days), point in time, delisted included; a fifth per leg (4+), 20+ coins needed; equal weight, dollar neutral.
//   Enter at the OPEN of day t, exit at the open of day t+H. Costs 0.05% fee + 0.05% slippage per trade, 4 trades per cohort = 0.40% (0.80% when doubled).
//   Funding: the 3H settlements in (t, t+H days]: none at entry, the one at exit counts; longs pay, shorts receive; the same rule for both legs. Funding is per day so coins on 4-hour or 1-hour funding compare.
//  DEVELOPMENT uses cohorts that enter on 2021-03-01 or later AND exit before CUT = 2025-12-01. Nothing in development reads data past CUT.
//  GATE (all must hold, per variant, net of costs and funding): positive in BOTH halves (midpoint of the development cohort dates), positive from 2025-03-20 to CUT,
//   positive from 2023-01-01 on (the source repos earned most of their result in 2020-21), positive at doubled costs, t >= 3.0 on non-overlapping cohorts (21 variants and 5,800 before: a 2.0 bar is not enough),
//   and 200+ position-opens (non-overlapping cohorts x legs) in each half.
//  PLACEBO: the same 21 variants with each day's scores shuffled across coins (seeds 1, 2, 3). If the placebos clear the gate at a third of the real rate or more, real passes are called noise.
//  HOLDOUT: at most 3 gate-passers (highest t) are run ONCE on cohorts entering from CUT on (data to the end of the file). Holdout PASS = net positive at normal AND doubled costs.
//   The holdout is about one year, so a pass means "not contradicted", not "proven". It is fresh for these signals but NOT for the price data: research32, 44 and 46 used the same daily candles.
//  A survivor goes to the paper log red-tagged (rule 6); it is not called proven. No filter, parameter or second holdout run is added after the results.
// Usage: node --max-old-space-size=8192 research47.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import {legs} from './research46.mjs';
const DAY=86400,T=d=>Date.parse(d)/1000,FEE=0.0005,SLIP=0.0005,START=T('2021-03-01'),CUT=T('2025-12-01'),AFTER=T('2025-03-20'),FROM23=T('2023-01-01');
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const NAMES=['S1 carry','S2 carryZ','S3 lowvol','S4 MAX','S5 reversal','S6 momentum','S7 composite'],HOLDS=[7,14,28];
export const rank=a=>{const o=a.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]),r=new Array(a.length);o.forEach((p,k)=>r[p[1]]=k/(a.length-1));return r};
export function mulberry(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
{assert.deepEqual(rank([30,10,20]),[1,0,0.5],'ranks run 0..1');const r=mulberry(1),a=r(),b=mulberry(1)();assert(a===b&&a>=0&&a<1,'the shuffle is seeded and repeatable')}

if(process.argv[1].endsWith('research47.mjs')){
 const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),FR=JSON.parse(fs.readFileSync('funding-all.json')),GOLD=/^(XAUT|PAXG)USDT$/,C={};
 for(const [s,v] of Object.entries(M)){if(GOLD.test(s)||v.k.length<120)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
 // funding: per-coin prefix sums for (a,b] sums, and per-UTC-day sums
 const F={};for(const [s,r] of Object.entries(FR)){const t=r.map(x=>x[0]),cum=[0];for(const x of r)cum.push(cum.at(-1)+x[1]);const d=new Map();for(const x of r){const k=Math.floor(x[0]/DAY)*DAY;d.set(k,(d.get(k)||0)+x[1])}F[s]={t,cum,d}}
 const fsum=(s,a,b)=>{const c=F[s];if(!c)return 0;const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
 const dayF=(s,t0,n)=>{const c=F[s];if(!c)return null;const a=[];for(let j=1;j<=n;j++){const v=c.d.get(t0-j*DAY);if(v===undefined)return null;a.push(v)}return a}; // the n full days before t0
 const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY,out=[],say=v=>{out.push(v);console.log(v)};
 const uni=new Map();for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const a=[];
  for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
  uni.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).slice(0,30).map(p=>p[1]))}
 const closeAt=(x,t,back)=>{const i=x.at.get(t-DAY);if(i===undefined||i<back)return null;return x.k[i-back][0]===t-DAY-back*DAY?x.k[i-back][4]:null}; // close of day t-1-back
 // all signals for one coin on day t (higher score = go long); null when data is missing
 const sig=(s,t)=>{const x=C[s],i=x.at.get(t-DAY);if(i===undefined||i<40)return null;const K=x.k;
  const c1=K[i][4],c8=K[i-7][4],c36=K[i-35][4];if(K[i-35][0]!==t-DAY-35*DAY)return null;
  const r=[];for(let j=i-29;j<=i;j++)r.push(K[j][4]/K[j-1][4]-1);const m=r.reduce((p,q)=>p+q,0)/30,sd=Math.sqrt(r.reduce((p,q)=>p+(q-m)**2,0)/29);
  const f90=dayF(s,t,90);if(!f90)return null;const f7=f90.slice(0,7).reduce((p,q)=>p+q,0)/7,mu=f90.reduce((p,q)=>p+q,0)/90,s90=Math.sqrt(f90.reduce((p,q)=>p+(q-mu)**2,0)/89);
  if(!(sd>0)||!(s90>0))return null;
  return[-f7,-(f7-mu)/s90,-sd,Math.max(...r),-(c1/c8-1),c8/c36-1]};
 const days=[];for(let t=START;t<=last;t+=DAY)days.push(t);
 const S={};for(const t of days){const d=new Date(t*1000),list=uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[],a=[];
  for(const s of list){const v=sig(s,t);if(v)a.push({s,v})}
  if(a.length>=20){const R=[0,1,2,3,4,5].map(j=>rank(a.map(q=>q.v[j])));a.forEach((q,n)=>q.v.push(R.reduce((p,r)=>p+r[n],0)/6))}
  S[t]=a.length>=20?a:[]}
 const openAt=(s,t)=>{const x=C[s],i=x.at.get(t);return i===undefined?null:x.k[i][1]};
 const stat=a=>{const n=a.length;if(n<30)return null;const m=a.reduce((p,q)=>p+q,0)/n,sd=Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(n-1));return{n,mean:m,ann:m*365,sharpe:m/sd*Math.sqrt(365),t:m/sd*Math.sqrt(n)}};
 const f2=s=>s?`${(100*s.ann).toFixed(1)}%/yr Sh ${s.sharpe.toFixed(2)}`:'-';
 // cohorts of one variant: j = signal index, H = hold, perm = seed for the placebo (0 = real), range = [from, until) for entry days, exits must end by `until`+H allowed only in holdout
 const cache=new Map();const retOf=(s,t,H)=>{const k=s+t+':'+H;let v=cache.get(k);if(v===undefined){const e=openAt(s,t),x=openAt(s,t+H*DAY);v=e===null||x===null?null:[x/e-1,fsum(s,t,t+H*DAY)];cache.set(k,v)}return v};
 const cohorts=(j,H,seed,from,to,exitBy)=>{const rnd=seed?mulberry(seed*1000+j*10+H):null,co=[];
  for(const t of days){if(t<from||t>=to||t+H*DAY>exitBy)continue;let items=[];
   for(const q of S[t]){const r=retOf(q.s,t,H);if(r)items.push({s:q.s,v:q.v[j],r})}
   if(items.length<20)continue;if(rnd){const sc=items.map(q=>q.v);for(let i=sc.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[sc[i],sc[k]]=[sc[k],sc[i]]}items=items.map((q,i)=>({...q,v:sc[i]}))}
   const L=legs(items,1);if(!L)continue;const g=a=>a.reduce((p,q)=>p+q.r[0]-q.r[1]*0,0)/a.length,fd=a=>a.reduce((p,q)=>p+q.r[1],0)/a.length;
   const lg=g(L.long)-fd(L.long),sh=-g(L.short)+fd(L.short);co.push({t,gross:lg+sh,legs:L.long.length+L.short.length,lp:g(L.long),sp:-g(L.short),fl:-fd(L.long),fs:fd(L.short),miss:S[t].length-items.length})}
  return co};
 const judge=(co,H,mult,mid)=>{const cost=4*(FEE+SLIP)*mult,inc=co.map(c=>[c.t,(c.gross-cost)/H]),sub=f=>stat(inc.filter(x=>f(x[0])).map(x=>x[1]));
  const strd=co.filter((c,i)=>i%H===0),opens=f=>strd.filter(c=>f(c.t)).reduce((p,c)=>p+c.legs,0);
  const A=stat(inc.map(x=>x[1])),a=sub(t=>t<mid),b=sub(t=>t>=mid),af=sub(t=>t>=AFTER),y23=sub(t=>t>=FROM23),st=stat(strd.map(c=>c.gross-cost));
  const cond={older:a?.mean>0,newer:b?.mean>0,since2025:af?.mean>0,since2023:y23?.mean>0,t3:st?.t>=3,opensOlder:opens(t=>t<mid)>=200,opensNewer:opens(t=>t>=mid)>=200};
  return{A,a,b,af,y23,st,cond,ok:Object.values(cond).every(Boolean)}};
 const devDays=days.filter(t=>t<CUT-7*DAY),mid=devDays[devDays.length>>1];
 const run=(seed)=>{const res=[];for(let j=0;j<7;j++)for(const H of HOLDS){const co=cohorts(j,H,seed,START,CUT,CUT),r1=judge(co,H,1,mid),r2=judge(co,H,2,mid);
   res.push({j,H,co,r1,dbl:r2.A?.mean>0,pass:r1.ok&&r2.A?.mean>0})}return res};
 say(`DEVELOPMENT: cohorts entering ${new Date(START*1000).toISOString().slice(0,10)} to ${new Date(CUT*1000).toISOString().slice(0,10)} (exits before the cut), split at ${new Date(mid*1000).toISOString().slice(0,10)}`);
 const real=run(0);
 for(const r of real){const c=r.r1.cond;say(`${NAMES[r.j].padEnd(14)} hold ${String(r.H).padStart(2)}d: net ${f2(r.r1.A)} | older ${f2(r.r1.a)} | newer ${f2(r.r1.b)} | since 2025-03-20 ${f2(r.r1.af)} | since 2023 ${f2(r.r1.y23)} | t ${r.r1.st?.t.toFixed(2)} | 2x costs ${r.dbl?'+':'-'} | ${r.pass?'GATE PASS':'fail: '+Object.entries(c).filter(([,v])=>!v).map(([k])=>k).join(',')+(r.dbl?'':',doubleCost')}`)}
 const gateReal=real.filter(r=>r.pass);say(`\nreal variants that clear the gate: ${gateReal.length} of 21`);
 const pl=[1,2,3].map(sd=>run(sd).filter(r=>r.pass).length);say(`placebo (shuffled scores) variants that clear the gate, seeds 1,2,3: ${pl.join(', ')} of 21 each`);
 const noise=gateReal.length>0&&pl.reduce((p,q)=>p+q,0)/3>=gateReal.length/3;
 say(noise?'PLACEBO RULE: the placebos pass at a third of the real rate or more, so real passes are NOISE and nothing goes to the holdout.':'PLACEBO RULE: placebos pass clearly less than real signals.');
 const fin=noise?[]:[...gateReal].sort((p,q)=>q.r1.st.t-p.r1.st.t).slice(0,3);
 if(!fin.length)say('\nHOLDOUT: not opened (no finalist).');
 for(const f of fin){const co=cohorts(f.j,f.H,0,CUT,Infinity,last+DAY),h=judge(co,f.H,1,Infinity),h2=judge(co,f.H,2,Infinity);
  say(`\nHOLDOUT ${NAMES[f.j]} hold ${f.H}d, entries from ${new Date(CUT*1000).toISOString().slice(0,10)}: ${co.length} cohorts; net ${f2(h.A)}; doubled costs ${f2(h2.A)}; => ${h.A?.mean>0&&h2.A?.mean>0?'HOLDOUT PASS (not contradicted; one year, low power)':'HOLDOUT FAIL'}`)}
 if(process.env.DIAG)for(const f of gateReal){const co=cohorts(f.j,f.H,0,START,CUT,CUT),yr={};for(const c of co)(yr[new Date(c.t*1000).getUTCFullYear()]??=[]).push(c);const pa=(a,k)=>(100*365*a.reduce((p,c)=>p+c[k],0)/a.length/f.H).toFixed(1)+'%';
  say(`\nDIAG ${NAMES[f.j]} hold ${f.H}d (added after the results, changes no decision), per year before costs: price long | price short | funding on longs | funding on shorts | net after 0.40%`);
  for(const [y,a] of Object.entries(yr))say(`  ${y}: ${pa(a,'lp')} | ${pa(a,'sp')} | ${pa(a,'fl')} | ${pa(a,'fs')} | ${(100*365*a.reduce((p,c)=>p+c.gross-0.004,0)/a.length/f.H).toFixed(1)}%  (${a.length} cohorts, coins dropped for a missing price per cohort ${(a.reduce((p,c)=>p+c.miss,0)/a.length).toFixed(2)})`);
  say(`  all: ${pa(co,'lp')} | ${pa(co,'sp')} | ${pa(co,'fl')} | ${pa(co,'fs')}`)}
 say(`\ndata to ${new Date(last*1000).toISOString().slice(0,10)}`);
 fs.writeFileSync('research47-output.txt',out.join('\n'))}
