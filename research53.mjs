// research53: Korea retail-mania premium. PRE-REGISTERED 2026-12-14, before any data was fetched or any return looked at.
// Mechanism: capital controls keep Korean retail apart, so a coin trading above its world price on Upbit shows local mania.
// premium(c,d) = (KRW close / Binance perp close) / (KRW-BTC close / BTCUSDT perp close) - 1, both daily closes at 00:00 UTC;
// 1000x perps scaled. Capped at +-10% (deposit suspensions inflate it). Signal from day t-1 closes, trade the Binance open of day t.
// Universe: research47 monthly universe (90+ days, median quote volume) restricted to coins with an Upbit KRW market; top 30 by
// volume if the median month has 20+ of them, else widen to top 100 (decided from coverage counts only, before any return).
// Baskets: k = max(4, floor(n/5)) long and short, equal dollars, held 7 days, a new one daily (7 overlapping), delisted coins settle
// at their last price, unfinished baskets marked to market. Costs 0.1% per coin per side, funding included.
// VARIANTS (4, all counted): V1 short highest / long lowest 7-day mean premium (fade). V2 the opposite (follow).
// V3 short biggest rise of 7-day over 30-day mean premium / long biggest fall (fade surge). V4 the opposite of V3.
// PASS (development = before 2025-12-01): daily-book Newey-West t >= 3, positive in older and newer half, beats the 95th percentile of
// 200 placebos (signal shuffled among coins each day), and alpha after BTC, ALT, the research47 carry book and a 7-day reversal
// book stays positive with t >= 2. Holdout from 2025-12-01 opened once, only for variants that pass development.
// SECOND (same data): Upbit listing fade. First KRW candle = listing; short the perp at next day's open, long the same BTC, stop 50%,
// close after 30 days (L1) or 7 days (L2). Count events first; fewer than 200 = stop. Same pass bar except placebo = random dates.
// Implementation choices fixed before the first run: coin-day dropped when its median uncapped premium of the previous 30 days is
// beyond +-20% (wrong coin or multiplier); 7 of 7 and 25+ of 30 days needed; development from 2021-03-01; Newey-West 14 lags.
// AMENDMENT before the first run (the price download was still running, no return seen): Korean attention from the same data.
// share(c,d) = Upbit turnover in USD / (Upbit + Binance perp turnover). V5 short the biggest rise of 7-day over 30-day mean share,
// long the biggest fall (fade the attention spike); V6 the opposite. Same bar. 6 premium-family variants plus 2 listing ones.
// LIMITS noted before the first run: Upbit does not serve delisted KRW markets (KRW-EOS returns 404), so coins it removed, often the
// manias that ended worst, are missing. That flatters the follow variants (V2, V4, V6) and works against the fades and the listing fade.
// The listing fade also needs 200+ DEVELOPMENT trades to pass (CLAUDE.md rule 2), not only 200 listings. Fixed before any result.
// Usage: node --max-old-space-size=8192 research53.mjs
import fs from 'node:fs';
import {legs} from './research46.mjs';
import {mulberry} from './research47.mjs';
const DAY=86400,T=d=>Date.parse(d)/1000,iso=t=>new Date(t*1000).toISOString().slice(0,10),START=T('2021-03-01'),CUT=T('2025-12-01'),COST=0.001;
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=1)=>(100*v).toFixed(d)+'%';
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(a.length-1))};
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};

// ---- regression with Newey-West or clustered errors (research50) ----
function inv(A){const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c];for(let j=0;j<2*n;j++)M[c][j]/=d;for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}}return M.map(r=>r.slice(n))}
const mul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((p,v,k)=>p+v*B[k][j],0)));
function ols(y,X,{nw=0,cl=null}={}){const k=X[0].length,XtX=Array.from({length:k},()=>new Array(k).fill(0)),Xty=new Array(k).fill(0);
 X.forEach((x,i)=>{for(let a=0;a<k;a++){Xty[a]+=x[a]*y[i];for(let b=0;b<k;b++)XtX[a][b]+=x[a]*x[b]}});const Xi=inv(XtX),beta=Xi.map(r=>r.reduce((p,v,j)=>p+v*Xty[j],0));
 const e=y.map((v,i)=>v-X[i].reduce((p,x,j)=>p+x*beta[j],0)),S=Array.from({length:k},()=>new Array(k).fill(0)),add=(u,v,w=1)=>{for(let a=0;a<k;a++)for(let b=0;b<k;b++)S[a][b]+=w*u[a]*v[b]};
 if(cl){const g=new Map();X.forEach((x,i)=>{const s=g.get(cl[i])||new Array(k).fill(0);x.forEach((v,j)=>s[j]+=v*e[i]);g.set(cl[i],s)});for(const s of g.values())add(s,s)}
 else{const u=X.map((x,i)=>x.map(v=>v*e[i]));u.forEach(v=>add(v,v));for(let l=1;l<=nw;l++){const w=1-l/(nw+1);for(let i=l;i<u.length;i++){add(u[i],u[i-l],w);add(u[i-l],u[i],w)}}}
 const V=mul(mul(Xi,S),Xi);return{beta,t:beta.map((b,j)=>b/Math.sqrt(V[j][j]))}}
{const r=ols([3,5,7,9],[[1,1],[1,2],[1,3],[1,4]]);if(Math.abs(r.beta[0]-1)>1e-9||Math.abs(r.beta[1]-2)>1e-9)throw new Error('ols self-check')}
const nwT=a=>ols(a,a.map(()=>[1]),{nw:14}).t[0];
const worstDrop=a=>{let eq=1,pk=1,w=0;for(const v of a){eq*=1+v;pk=Math.max(pk,eq);w=Math.min(w,eq/pk-1)}return w};

// ---- data ----
const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),U=JSON.parse(fs.readFileSync('upbit-1d.json')),FR=JSON.parse(fs.readFileSync('funding-all.json'));
const GOLD=/^(XAUT|PAXG)USDT$/,C={};
for(const [s,v] of Object.entries(M)){if(GOLD.test(s)||v.k.length<120)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
const F={};for(const [s,r] of Object.entries(FR)){const t=r.map(x=>x[0]),cum=[0],d=new Map();for(const x of r){cum.push(cum.at(-1)+x[1]);const k=Math.floor(x[0]/DAY)*DAY;d.set(k,(d.get(k)||0)+x[1])}F[s]={t,cum,d}}
const fsum=(s,a,b)=>{const c=F[s];if(!c)return 0;const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
const dayF=(s,t0,n)=>{const c=F[s];if(!c)return null;const a=[];for(let j=1;j<=n;j++){const v=c.d.get(t0-j*DAY);if(v===undefined)return null;a.push(v)}return a};
const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY;
const openAt=(s,t)=>{const x=C[s],i=x?.at.get(t);return i===undefined?null:x.k[i][1]};
const closeAt=(s,t)=>{const x=C[s],i=x?.at.get(t);return i===undefined?null:x.k[i][4]};

// ---- premium: prem[s] = Map(day -> uncapped premium of that day's close) ----
const KRW={};for(const [s,u] of Object.entries(U))KRW[s]={mult:u.mult,at:new Map(u.k.map(x=>[x[0],x[1]]))};
const fx=t=>{const a=KRW.BTCUSDT.at.get(t),b=closeAt('BTCUSDT',t);return a&&b?a/b:null};
const prem={};for(const s of Object.keys(KRW)){if(!C[s])continue;const m=new Map();for(const [t,krw] of KRW[s].at){const p=closeAt(s,t),f=fx(t);if(p&&f&&krw)m.set(t,krw*KRW[s].mult/p/f-1)}prem[s]=m}
// share[s] = Map(day -> Upbit share of turnover)
const share={};for(const [s,u] of Object.entries(U)){if(!prem[s])continue;const m=new Map();for(const [t,,v] of u.k){const i=C[s].at.get(t),f=fx(t);if(i===undefined||!f)continue;const k=v/f,b=C[s].k[i][5];if(k>0&&b>0)m.set(t,k/(k+b))}share[s]=m}
const meanShare=(s,t,n,need)=>{const a=[];for(let j=1;j<=n;j++){const v=share[s]?.get(t-j*DAY);if(v!==undefined)a.push(v)}return a.length>=need?mean(a):null};
const cap=v=>Math.max(-0.1,Math.min(0.1,v));
// mean of the capped premium over the n days before t (day t-1 back to t-n); null when fewer than need
const meanPrem=(s,t,n,need)=>{const m=prem[s];if(!m)return null;const a=[];for(let j=1;j<=n;j++){const v=m.get(t-j*DAY);if(v!==undefined)a.push(v)}return a.length>=need?mean(a.map(cap)):null};
const sane=(s,t)=>{const m=prem[s];const a=[];for(let j=1;j<=30;j++){const v=m?.get(t-j*DAY);if(v!==undefined)a.push(v)}return a.length>=25&&Math.abs(median(a))<=0.2};
{const bad=Object.entries(prem).map(([s,m])=>[s,median([...m.values()])]).filter(([,v])=>Math.abs(v)>0.2);say(`coins with both series: ${Object.keys(prem).length}; median premium beyond +-20% over the whole history (likely another coin): ${bad.length} ${bad.map(([s,v])=>s+' '+pct(v,0)).join(', ')}`);
 const all=Object.values(prem).flatMap(m=>[...m].filter(([t])=>t>=START&&t<CUT).map(([,v])=>v)).sort((a,b)=>a-b);say(`coin-day premium, development: 5% ${pct(all[all.length*0.05|0])}, median ${pct(all[all.length>>1])}, 95% ${pct(all[all.length*0.95|0])}`)}

// ---- universes (research47 rule), monthly point-in-time ----
const ranked=new Map();for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const a=[];
 for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
 ranked.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).map(p=>p[1]))}
const month=t=>{const d=new Date(t*1000);return `${d.getUTCFullYear()}-${d.getUTCMonth()}`};
const top=(n,t)=>(ranked.get(month(t))||[]).slice(0,n);
const count=n=>[...ranked.keys()].map(k=>{const [y,m]=k.split('-').map(Number),t=Date.UTC(y,m,1)/1000;return{t,c:ranked.get(k).slice(0,n).filter(s=>prem[s]&&sane(s,t)).length}}).filter(q=>q.t>=START&&q.t<CUT);
const c30=count(30),c100=count(100);
say(`KRW-listed coins per month (development): inside top 30 median ${median(c30.map(q=>q.c))} (min ${Math.min(...c30.map(q=>q.c))}); inside top 100 median ${median(c100.map(q=>q.c))} (min ${Math.min(...c100.map(q=>q.c))})`);
const NUNI=median(c30.map(q=>q.c))>=20?30:100;
say(`universe used: Binance top ${NUNI}, KRW-listed only`);

// ---- books: a new cohort daily, held H days ----
const paths=new Map();
const path=(s,t,H)=>{const key=s+t+':'+H;let p=paths.get(key);if(p===undefined){const e=openAt(s,t);if(!e)p=null;else{let px=e;p=[];const n=Math.min(H,Math.floor((last-t)/DAY)+1);for(let d=0;d<n;d++){const day=t+d*DAY,o=openAt(s,day+DAY)??px;p.push((o-px)/e-fsum(s,day,day+DAY));px=o}}paths.set(key,p)}return p};
// items(t) -> [{s,v}] ; long = highest v. seed != 0 shuffles the scores (placebo).
function book(items,H,from,to,exitBy,seed=0){const rnd=seed?mulberry(seed):null,daily=new Map();let cohorts=0,positions=0,older=0,newer=0;
 for(let t=from;t<to&&t<=last;t+=DAY){if(t+H*DAY>exitBy)break;let a=items(t).filter(q=>path(q.s,t,H));if(a.length<20)continue;
  if(rnd){const sc=a.map(q=>q.v);for(let i=sc.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[sc[i],sc[k]]=[sc[k],sc[i]]}a=a.map((q,i)=>({s:q.s,v:sc[i]}))}
  const L=legs(a,1);if(!L)continue;cohorts++;positions+=L.long.length+L.short.length;
  const lp=L.long.map(q=>path(q.s,t,H)),sp=L.short.map(q=>path(q.s,t,H)),n=lp[0].length;
  for(let d=0;d<n;d++){const v=mean(lp.map(p=>p[d]))-mean(sp.map(p=>p[d])),day=t+d*DAY;daily.set(day,(daily.get(day)||0)+(v-((d===0?1:0)+(d===n-1?1:0))*2*COST)/H)}}
 return{daily,cohorts,positions}}
// hand check of the book's costs: two flat coins per leg for 7 days must lose exactly 0.4% of one side per cohort
{const it=Array.from({length:20},(_,i)=>({s:'X'+i,v:i}));for(const q of it){C[q.s]={k:[],at:new Map()};for(let d=0;d<10;d++){C[q.s].at.set(d*DAY,d);C[q.s].k.push([d*DAY,1,1,1,1,0])}}
 const b=book(()=>it,7,0,DAY,1e12),sum=[...b.daily.values()].reduce((p,q)=>p+q,0);if(Math.abs(sum+0.004/7)>1e-12)throw new Error('cost self-check '+sum);
 for(const q of it){delete C[q.s];paths.delete(q.s+0+':7')}}

// ---- factors ----
const BTCd=new Map(),ALTd=new Map();
for(let t=T('2021-01-01');t<=last;t+=DAY){const b0=openAt('BTCUSDT',t),b1=openAt('BTCUSDT',t+DAY);if(!b0||!b1)continue;const br=b1/b0-1;BTCd.set(t,br);
 const a=[];for(const s of top(30,t)){if(s==='BTCUSDT')continue;const o=openAt(s,t),x=openAt(s,t+DAY);if(o&&x)a.push(x/o-1)}if(a.length)ALTd.set(t,mean(a)-br)}
const carrySig=(s,t)=>{const x=C[s],i=x.at.get(t-DAY);if(i===undefined||i<40||x.k[i-35][0]!==t-36*DAY)return null;const f90=dayF(s,t,90);if(!f90||!(sd(f90)>0))return null;return -mean(f90.slice(0,7))};
const revSig=(s,t)=>{const x=C[s],i=x.at.get(t-DAY);if(i===undefined||i<40||x.k[i-7][0]!==t-8*DAY)return null;return -(x.k[i][4]/x.k[i-7][4]-1)};
const factor=fn=>t=>top(30,t).map(s=>({s,v:fn(s,t)})).filter(q=>q.v!==null);
const factors=(from,to,exitBy)=>({carry:book(factor(carrySig),14,from,to,exitBy).daily,rev:book(factor(revSig),7,from,to,exitBy).daily});
const DEVF=factors(START,CUT,CUT);
say(`factor books, development: carry ${pct(365*mean([...DEVF.carry.values()]))}/yr, 7-day reversal ${pct(365*mean([...DEVF.rev.values()]))}/yr (net)`);
function summary(daily){const d=[...daily.keys()].sort((a,b)=>a-b),r=d.map(x=>daily.get(x)),h=r.length>>1,yr={};d.forEach((x,i)=>{const y=iso(x).slice(0,4);yr[y]=(yr[y]??0)+r[i]});
 return{d,r,ann:365*mean(r),sharpe:mean(r)/sd(r)*Math.sqrt(365),t:nwT(r),older:365*mean(r.slice(0,h)),newer:365*mean(r.slice(h)),dd:worstDrop(r),yr:Object.entries(yr).map(([y,v])=>y+' '+pct(v,0)).join(', ')}}
function alpha(daily,fac){const d=[...daily.keys()].filter(x=>BTCd.has(x)&&ALTd.has(x)&&fac.carry.has(x)&&fac.rev.has(x)).sort((a,b)=>a-b),r=ols(d.map(x=>daily.get(x)),d.map(x=>[1,BTCd.get(x),ALTd.get(x),fac.carry.get(x),fac.rev.get(x)]),{nw:14});
 return{a:365*r.beta[0],t:r.t[0],txt:`alpha ${pct(365*r.beta[0])}/yr (t ${r.t[0].toFixed(2)}) | beta BTC ${r.beta[1].toFixed(2)}, ALT ${r.beta[2].toFixed(2)}, carry ${r.beta[3].toFixed(2)}, reversal ${r.beta[4].toFixed(2)}`}}

// ---- premium variants ----
const m7=(s,t)=>meanPrem(s,t,7,7),m30=(s,t)=>meanPrem(s,t,30,25),surge=(s,t)=>{const a=m7(s,t),b=m30(s,t);return a===null||b===null?null:a-b},neg=f=>(s,t)=>{const v=f(s,t);return v===null?null:-v};
const heat=(s,t)=>{const a=meanShare(s,t,7,7),b=meanShare(s,t,30,25);return a===null||b===null?null:Math.log(a/b)};
const VAR=[['V1 fade premium (short hot, long cold)',neg(m7)],['V2 follow premium',m7],['V3 fade the surge (7d minus 30d)',neg(surge)],['V4 follow the surge',surge],['V5 fade Korean attention (share 7d/30d)',neg(heat)],['V6 follow Korean attention',heat]];
say('\n=== A. Korea premium and attention, development 2021-03 to 2025-11, 7-day hold, net of 0.1% per coin per side and funding ===');
const passed=[];VAR.forEach(([name,fn],v)=>{const cache=new Map(),items=t=>{let a=cache.get(t);if(!a){a=[];for(const s of top(NUNI,t)){if(!prem[s]||!sane(s,t))continue;const x=fn(s,t);if(x!==null)a.push({s,v:x})}cache.set(t,a)}return a};
 const b=book(items,7,START,CUT,CUT),q=summary(b.daily);if(!b.cohorts){say(name+': no day with 20 coins');return}
 const P=[];for(let k=1;k<=200;k++)P.push(summary(book(items,7,START,CUT,CUT,k*11+v).daily));const pt=P.map(p=>p.t).sort((x,y)=>x-y),p95=pt[189],al=alpha(b.daily,DEVF);
 const ok=q.t>=3&&q.older>0&&q.newer>0&&q.t>p95&&al.a>0&&al.t>=2;if(ok)passed.push([name,fn]);
 say(`${name}: ${pct(q.ann)}/yr, Sharpe ${q.sharpe.toFixed(2)}, t ${q.t.toFixed(2)} | older ${pct(q.older)} newer ${pct(q.newer)} | worst drop ${pct(q.dd)} | ${b.cohorts} baskets, ${b.positions} positions, first ${iso(q.d[0])}`);
 say(`   years: ${q.yr} | placebo t 95th ${p95.toFixed(2)} (median placebo ${pct(median(P.map(p=>p.ann)))}/yr) | ${al.txt} | ${ok?'PASS':'fail'}`)});
if(passed.length){say('\n=== A holdout (2025-12-01 on), passers only, one run ===');const HF=factors(CUT,1e12,1e12);
 for(const [name,fn] of passed){const items=t=>{const a=[];for(const s of top(NUNI,t)){if(!prem[s]||!sane(s,t))continue;const x=fn(s,t);if(x!==null)a.push({s,v:x})}return a},q=summary(book(items,7,CUT,1e12,1e12).daily),al=alpha(book(items,7,CUT,1e12,1e12).daily,HF);say(`${name}: ${pct(q.ann)}/yr, Sharpe ${q.sharpe.toFixed(2)}, t ${q.t.toFixed(2)}, worst drop ${pct(q.dd)} | ${al.txt}`)}}
else say('no premium variant passed, so the holdout stays unopened');

// ---- B. Upbit listing fade ----
const FEE=0.0005,SLIP=0.0005,HSLIP=0.0002,SPEN=0.001;
const E={};for(const [s,v] of Object.entries(M))if(!GOLD.test(s))E[s]={k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))};
const trade=(s,t0,H)=>{const x=E[s],B=E.BTCUSDT,i=x.at.get(t0),bi=B.at.get(t0);if(i===undefined||bi===undefined)return null;const e=x.k[i][1],b0=B.k[bi][1],stop=1.5*e;let ex=null,bx=null,tx=t0+H*DAY,stopped=false,lastClose=e;
 for(let d=0;d<H;d++){const day=t0+d*DAY,j=x.at.get(day),bj=B.at.get(day);if(bj===undefined)return null;if(j===undefined){ex=lastClose;bx=B.k[bj][1];tx=day;break}const k=x.k[j];if(k[2]>=stop){ex=Math.max(stop,k[1]);bx=k[1]>=stop?B.k[bj][1]:B.k[bj][4];tx=day+DAY;stopped=true;break}lastClose=k[4]}
 if(ex===null){const j=x.at.get(tx),bj=B.at.get(tx);if(bj===undefined)return null;ex=j===undefined?lastClose:x.k[j][1];bx=B.k[bj][1]}
 return{s,t0,tx,stopped,r:-(ex/e-1)+(bx/b0-1)-2*(FEE+SLIP)-(stopped?SPEN:0)+fsum(s,t0,tx)-fsum('BTCUSDT',t0,tx)-2*(FEE+HSLIP)}};
const events=[];for(const [s,u] of Object.entries(U)){if(!E[s]||s==='BTCUSDT')continue;const t0=u.k[0][0]+DAY;if(E[s].at.has(t0))events.push({s,t0})}
events.sort((a,b)=>a.t0-b.t0);
say(`\n=== B. Upbit KRW listing fade: ${events.length} listings where the Binance perp already traded the next day ===`);
if(events.length<200)say('fewer than 200 events: stopped before looking at returns (pre-registered)');
else{const week=t=>Math.floor((t-4*DAY)/(7*DAY)),sumOver=(m,a,b)=>{let p=0;for(let t=a;t<b;t+=DAY)p+=m.get(t)||0;return p};
 for(const [name,H] of[['L1 hold 30 days',30],['L2 hold 7 days',7]]){const tr=events.map(q=>trade(q.s,q.t0,H)).filter(x=>x&&x.tx<=CUT&&x.t0>=START);if(tr.length<30){say(name+': only '+tr.length+' development trades');continue}
  const y=tr.map(x=>x.r),cl=tr.map(x=>week(x.t0)),t=ols(y,y.map(()=>[1]),{cl}).t[0],h=tr.length>>1;
  const X=tr.map(x=>[1,sumOver(BTCd,x.t0,x.tx),sumOver(ALTd,x.t0,x.tx),sumOver(DEVF.carry,x.t0,x.tx),sumOver(DEVF.rev,x.t0,x.tx)]),a=ols(y,X,{cl});
  const P=[];for(let k=1;k<=200;k++){const rnd=mulberry(5000+k*7+H),r=[];for(const q of tr){const K=E[q.s].k;let v=null;for(let n=0;n<20&&!v;n++){const c=K[Math.floor(rnd()*K.length)][0];if(c>=START&&c+H*DAY<=CUT)v=trade(q.s,c,H)}if(v)r.push(v.r)}P.push(mean(r))}P.sort((p,q)=>p-q);
  const ok=tr.length>=200&&t>=3&&mean(y.slice(0,h))>0&&mean(y.slice(h))>0&&mean(y)>P[189]&&a.beta[0]>0&&a.t[0]>=2;
  say(`${name}: n=${tr.length}, mean ${pct(mean(y),2)}, win ${pct(y.filter(v=>v>0).length/y.length,0)}, PF ${pf(y).toFixed(2)}, t ${t.toFixed(2)} | older ${pct(mean(y.slice(0,h)),2)} newer ${pct(mean(y.slice(h)),2)} | stopped ${pct(tr.filter(x=>x.stopped).length/tr.length,0)} | random-date 95th ${pct(P[189],2)} (median ${pct(P[99],2)}) | alpha ${pct(a.beta[0],2)} (t ${a.t[0].toFixed(2)}) | ${ok?'PASS':'fail'}`);
  if(ok){const ho=events.map(q=>trade(q.s,q.t0,H)).filter(x=>x&&x.t0>=CUT&&x.tx<=last);say(`   holdout: n=${ho.length}, mean ${pct(mean(ho.map(x=>x.r)),2)}, PF ${pf(ho.map(x=>x.r)).toFixed(2)}`)}}}
fs.writeFileSync('research53-output.txt',out.join('\n'));
