// research48: the second family of market-neutral daily ranks, from classic factor sorts. Asked 2026-12-09 ("i want 2 of something that passes the bar"); research47 gave one survivor (carry, 14-day hold).
// PRE-REGISTERED before it ran. The bar is NOT moved. Same machinery, same bar, same CUT and the same placebo rule as research47 (read its header); only the signals differ:
//  S1 beta:     90-day beta of the coin's daily returns on BTC's; long the LOWEST beta ("betting against beta").
//  S2 skew:     skewness of the last 30 daily returns; long the LOWEST (lottery-like coins are overpriced).
//  S3 high52:   close of day t-1 divided by the highest close of the last 365 days; long the HIGHEST (near the 52-week high). Needs 365 days of history, younger coins are not ranked on it.
//  S4 attention: log(7-day mean dollar volume / 90-day mean); long the LOWEST (quiet coins).
//  S5 size:     median 30-day dollar volume; long the SMALLEST of the top 30.
//  Holds H = 14, 28 days. 5 signals x 2 holds = 10 variants. With research47's 21 and about 5,800 before, the t >= 3.0 bar stays.
//  HOLDOUT: research47 used 1 of the 3 finalist slots (carry). At most 2 finalists (highest t) go through the same holdout, once. Same notes: one year, low power, fresh for the signals but not for the price data.
//  A survivor goes to the paper log red-tagged. No filter, parameter or second holdout run is added after the results.
// Usage: node --max-old-space-size=8192 research48.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import {legs} from './research46.mjs';
const DAY=86400,T=d=>Date.parse(d)/1000,FEE=0.0005,SLIP=0.0005,START=T('2021-03-01'),CUT=T('2025-12-01'),AFTER=T('2025-03-20'),FROM23=T('2023-01-01');
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const NAMES=['S1 beta','S2 skew','S3 high52','S4 attention','S5 size'],HOLDS=[14,28];
export const rank=a=>{const o=a.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]),r=new Array(a.length);o.forEach((p,k)=>r[p[1]]=k/(a.length-1));return r};
export function mulberry(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
{assert.deepEqual(rank([30,10,20]),[1,0,0.5],'ranks run 0..1');const r=mulberry(1),a=r(),b=mulberry(1)();assert(a===b&&a>=0&&a<1,'the shuffle is seeded and repeatable')}

if(process.argv[1].endsWith('research48.mjs')){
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
 const mean=a=>a.reduce((p,q)=>p+q,0)/a.length;
 const sig=(s,t)=>{const x=C[s],B=C.BTCUSDT,i=x.at.get(t-DAY),bi=B.at.get(t-DAY);if(i===undefined||bi===undefined||i<95||bi<95)return null;const K=x.k;if(K[i-89][0]!==B.k[bi-89][0])return null;
  const ret=(k,ii,n)=>{const r=[];for(let j=ii-n+1;j<=ii;j++)r.push(k[j][4]/k[j-1][4]-1);return r};
  const r90=ret(K,i,90),b90=ret(B.k,bi,90),mx=mean(r90),mb=mean(b90);let cov=0,vb=0;for(let k=0;k<90;k++){cov+=(r90[k]-mx)*(b90[k]-mb);vb+=(b90[k]-mb)**2}
  const r30=r90.slice(60),m=mean(r30),sd=Math.sqrt(r30.reduce((p,q)=>p+(q-m)**2,0)/29);if(!(vb>0)||!(sd>0))return null;
  const skew=r30.reduce((p,q)=>p+((q-m)/sd)**3,0)/30;let hi=null;if(i>=364){hi=-Infinity;for(let j=i-364;j<=i;j++)hi=Math.max(hi,K[j][4])}
  const v7=mean(K.slice(i-6,i+1).map(k=>k[5])),v90=mean(K.slice(i-89,i+1).map(k=>k[5]));if(!(v7>0)||!(v90>0))return null;
  return[-cov/vb,-skew,hi===null?null:K[i][4]/hi,-Math.log(v7/v90),-median(K.slice(i-29,i+1).map(k=>k[5]))]};
 const days=[];for(let t=START;t<=last;t+=DAY)days.push(t);
 const S={};for(const t of days){const d=new Date(t*1000),list=uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[],a=[];
  for(const s of list){const v=sig(s,t);if(v)a.push({s,v})}
  S[t]=a}
 const openAt=(s,t)=>{const x=C[s],i=x.at.get(t);return i===undefined?null:x.k[i][1]};
 const stat=a=>{const n=a.length;if(n<30)return null;const m=a.reduce((p,q)=>p+q,0)/n,sd=Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(n-1));return{n,mean:m,ann:m*365,sharpe:m/sd*Math.sqrt(365),t:m/sd*Math.sqrt(n)}};
 const f2=s=>s?`${(100*s.ann).toFixed(1)}%/yr Sh ${s.sharpe.toFixed(2)}`:'-';
 // cohorts of one variant: j = signal index, H = hold, perm = seed for the placebo (0 = real), range = [from, until) for entry days, exits must end by `until`+H allowed only in holdout
 const cache=new Map();const retOf=(s,t,H)=>{const k=s+t+':'+H;let v=cache.get(k);if(v===undefined){const e=openAt(s,t),x=openAt(s,t+H*DAY);v=e===null||x===null?null:[x/e-1,fsum(s,t,t+H*DAY)];cache.set(k,v)}return v};
 const cohorts=(j,H,seed,from,to,exitBy)=>{const rnd=seed?mulberry(seed*1000+j*10+H):null,co=[];
  for(const t of days){if(t<from||t>=to||t+H*DAY>exitBy)continue;let items=[];
   for(const q of S[t]){const r=q.v[j]==null?null:retOf(q.s,t,H);if(r)items.push({s:q.s,v:q.v[j],r})}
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
 const run=(seed)=>{const res=[];for(let j=0;j<5;j++)for(const H of HOLDS){const co=cohorts(j,H,seed,START,CUT,CUT),r1=judge(co,H,1,mid),r2=judge(co,H,2,mid);
   res.push({j,H,co,r1,dbl:r2.A?.mean>0,pass:r1.ok&&r2.A?.mean>0})}return res};
 say(`DEVELOPMENT: cohorts entering ${new Date(START*1000).toISOString().slice(0,10)} to ${new Date(CUT*1000).toISOString().slice(0,10)} (exits before the cut), split at ${new Date(mid*1000).toISOString().slice(0,10)}`);
 const real=run(0);
 for(const r of real){const c=r.r1.cond;say(`${NAMES[r.j].padEnd(14)} hold ${String(r.H).padStart(2)}d: net ${f2(r.r1.A)} | older ${f2(r.r1.a)} | newer ${f2(r.r1.b)} | since 2025-03-20 ${f2(r.r1.af)} | since 2023 ${f2(r.r1.y23)} | t ${r.r1.st?.t.toFixed(2)} | 2x costs ${r.dbl?'+':'-'} | ${r.pass?'GATE PASS':'fail: '+Object.entries(c).filter(([,v])=>!v).map(([k])=>k).join(',')+(r.dbl?'':',doubleCost')}`)}
 const gateReal=real.filter(r=>r.pass);say(`\nreal variants that clear the gate: ${gateReal.length} of 10`);
 const pl=[1,2,3].map(sd=>run(sd).filter(r=>r.pass).length);say(`placebo (shuffled scores) variants that clear the gate, seeds 1,2,3: ${pl.join(', ')} of 10 each`);
 const noise=gateReal.length>0&&pl.reduce((p,q)=>p+q,0)/3>=gateReal.length/3;
 say(noise?'PLACEBO RULE: the placebos pass at a third of the real rate or more, so real passes are NOISE and nothing goes to the holdout.':'PLACEBO RULE: placebos pass clearly less than real signals.');
 const fin=noise?[]:[...gateReal].sort((p,q)=>q.r1.st.t-p.r1.st.t).slice(0,2);
 if(!fin.length)say('\nHOLDOUT: not opened (no finalist).');
 for(const f of fin){const co=cohorts(f.j,f.H,0,CUT,Infinity,last+DAY),h=judge(co,f.H,1,Infinity),h2=judge(co,f.H,2,Infinity);
  say(`\nHOLDOUT ${NAMES[f.j]} hold ${f.H}d, entries from ${new Date(CUT*1000).toISOString().slice(0,10)}: ${co.length} cohorts; net ${f2(h.A)}; doubled costs ${f2(h2.A)}; => ${h.A?.mean>0&&h2.A?.mean>0?'HOLDOUT PASS (not contradicted; one year, low power)':'HOLDOUT FAIL'}`)}
 if(process.env.DIAG)for(const f of gateReal){const co=cohorts(f.j,f.H,0,START,CUT,CUT),yr={};for(const c of co)(yr[new Date(c.t*1000).getUTCFullYear()]??=[]).push(c);const pa=(a,k)=>(100*365*a.reduce((p,c)=>p+c[k],0)/a.length/f.H).toFixed(1)+'%';
  say(`\nDIAG ${NAMES[f.j]} hold ${f.H}d (added after the results, changes no decision), per year before costs: price long | price short | funding on longs | funding on shorts | net after 0.40%`);
  for(const [y,a] of Object.entries(yr))say(`  ${y}: ${pa(a,'lp')} | ${pa(a,'sp')} | ${pa(a,'fl')} | ${pa(a,'fs')} | ${(100*365*a.reduce((p,c)=>p+c.gross-0.004,0)/a.length/f.H).toFixed(1)}%  (${a.length} cohorts, coins dropped for a missing price per cohort ${(a.reduce((p,c)=>p+c.miss,0)/a.length).toFixed(2)})`);
  say(`  all: ${pa(co,'lp')} | ${pa(co,'sp')} | ${pa(co,'fl')} | ${pa(co,'fs')}`)}
 say(`\ndata to ${new Date(last*1000).toISOString().slice(0,10)}`);
 fs.writeFileSync('research48-output.txt',out.join('\n'))}
