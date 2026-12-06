// research27: probability study of the daily trend book (flip + pullback-resume). Data: klines-1d.json (25 coins, up to 1,500 days, 2022-10..2026-12) + actual funding rates.
// PRE-REGISTERED before any result was seen (CLAUDE.md rules 1,2,4). Costs: fee 0.05%/side, slippage 0.1%/side, 0.3% worse stop fills, actual funding; stops capped at 20%; one position per coin.
// Questions (research27, no strategy is chosen from this file alone):
//  A. Does my simulator reproduce research25/26 (pullback n=595 PF 1.90, flip n=569 PF 1.88 without funding)? How many positions would be open at once (does a 10-position cap bind)?
//  B. TIMING NULL (permutation): inside the same trend episode, is the actual entry day (first day for flip, pullback day for pullback-resume) better than a random feasible day of that episode? 5,000 draws, one pick per episode.
//  C. HAZARD: probability that a trend state ends tomorrow, by age (days since it began); Weibull shape by maximum likelihood with censoring (shape<1 = trends that survive get safer, ">1" = they age out).
//     Plus the outcome of entering on a day of each age bucket (1, 2-3, 4-10, 11-30, 31-60, 61+).
//  D. FEATURE QUINTILES on all flip+pullback trades, features measured on the signal day: z60 (60-day return / its own volatility, signed to the trade side), dist (close minus EMA50 in ATRs, signed),
//     atrPct (ATR/close), age (state age), rs20 (20-day return percentile among the 25 coins, signed). A feature counts only if the quintile pattern is monotone-ish in BOTH halves.
// Plan for research28 (also fixed now): new signal families Donchian 55/20 (V1), Donchian 20/10 (V2), time-series momentum z60 enter>1 exit<0 (V3), ensemble 2-of-3 of {EMA state, Donchian 55/20 state, TSMOM state} (V4) and 3-of-3 (V5);
//  slot ranking when more than 10 candidates (R0 random, R1 by z60, R2 longs first then z60, R3 rule picked from the OLDER half only, tested on the newer half); risk per trade grid 0.25/0.5/0.75/1/1.5%; Kelly growth rate on the R distribution;
//  volatility-targeted risk (VT, one variant); moving-block bootstrap of daily returns for drawdown odds. Variants counted: 5 signals + 4 rankings + 1 VT = 10, plus about 40 tried earlier in the project.
import {X,syms,D,DAY,net,stat,pfs,pf,mean,rng,runMode,sim,slFlip,slPB} from './lib27.mjs';
import fs from 'node:fs';
const out=[],P=s=>{out.push(s);console.log(s)};
const FL=[],PB=[];for(const s of syms){FL.push(...runMode(X[s],'flip'));PB.push(...runMode(X[s],'pb'))}
const ALL=[...FL,...PB],cut=(Math.min(...ALL.map(t=>t.t0))+Math.max(...ALL.map(t=>t.t0)))/2,old=t=>t.t0<cut,nw=t=>t.t0>=cut;
const nf=t=>net(t,{nofund:true});
P(`A. VALIDATION (no funding, slippage 0.1%/0.3%): pullback ${stat(PB,nf)} | flip ${stat(FL,nf)}   [research26: n=595 PF 1.90 / n=569 PF 1.88]`);
P(`   WITH actual funding: pullback ${stat(PB)} | flip ${stat(FL)}`);
P(`   halves with funding: pullback older ${pfs(PB.filter(old))} newer ${pfs(PB.filter(nw))} | flip older ${pfs(FL.filter(old))} newer ${pfs(FL.filter(nw))}; cut at ${new Date(cut*1000).toISOString().slice(0,10)}`);
// contiguity check
let gaps=0;for(const s of syms){const K=D[s];for(let i=1;i<K.length;i++)if(K[i][0]-K[i-1][0]!==DAY)gaps++}P(`   candle gaps in the data: ${gaps}`);
// concurrency of the combined book (pullback entries dropped when a same-direction flip trade of that coin is open)
const PBn=PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1)),U=[...FL,...PBn];
const T0=Math.min(...syms.map(s=>D[s][0][0])),T1=Math.max(...syms.map(s=>D[s].at(-1)[0])),nd=Math.round((T1-T0)/DAY)+1,openN=new Array(nd).fill(0),coinsN=new Array(nd).fill(0);
for(const t of U){const a=Math.round((t.t0-T0)/DAY),b=Math.round((t.t1-T0)/DAY);for(let d=a;d<b&&d<nd;d++)openN[d]++}
for(const s of syms){const K=D[s];for(const k of K){const d=Math.round((k[0]-T0)/DAY);if(d<nd)coinsN[d]++}}
const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(p*(a.length-1))],act=openN.filter((v,d)=>d>=100);
P(`   combined book (${U.length} trades = ${FL.length} flip + ${PBn.length} pullback not inside an open flip): open at once avg ${mean(act).toFixed(1)}, median ${q(act,0.5)}, p90 ${q(act,0.9)}, max ${Math.max(...act)}; days with more than 10 open ${(100*act.filter(v=>v>10).length/act.length).toFixed(0)}%; coins with data avg ${mean(coinsN.slice(100)).toFixed(0)}`);
P(`   long/short mix of the combined book: long ${stat(U.filter(t=>t.g>0))} | short ${stat(U.filter(t=>t.g<0))}`);

// ---- B. timing null ----
// (First version of B picked a random day INSIDE each trend episode; that is biased by hindsight on episode length, because it can pick the last day of a short episode. Replaced by a day-weighted null.)
// Null: same number of trades per coin and side as the actual rule, but entry days drawn at random from ALL days of that coin on which the trend state was on (and, for pullback, the previous day too), same stop and exit rules.
const R=rng(27);
function episodes(x){const E=[],n=x.K.length;let i=51;while(i<n){if(x.st[i]===0){i++;continue}const g=x.st[i];let j=i;while(j+1<n&&x.st[j+1]===g)j++;E.push({s:x.s,g,a:i,b:j,ended:j+1<n});i=j+1}return E}
const EP={};for(const s of syms)EP[s]=episodes(X[s]);
function pool(mode){const m=new Map();for(const s of syms){const x=X[s];for(let i=52;i<x.K.length-1;i++){const g=x.st[i];if(g===0)continue;if(mode==='pb'&&x.st[i-1]!==g)continue;const t=sim(x,i,g,mode==='pb'?slPB(x,i,g):slFlip(x,i,g),j=>x.st[j]!==g);if(!t||t.open)continue;const k=s+g;if(!m.has(k))m.set(k,[]);m.get(k).push(t)}}return m}
function nullTest(label,actual,pl,draws=3000){const cells=new Map();for(const t of actual){const k=t.s+t.g;cells.set(k,(cells.get(k)||0)+1)}
 const A=actual.map(t=>net(t)),am=mean(A),ap=pf(A),ms=[],ps=[];
 for(let d=0;d<draws;d++){const r=[];for(const [k,n] of cells){const p=pl.get(k);if(!p)continue;for(let q=0;q<n;q++)r.push(net(p[Math.floor(R()*p.length)]))}ms.push(mean(r));ps.push(pf(r))}
 const srt=a=>[...a].sort((x,y)=>x-y),pc=(a,p)=>srt(a)[Math.floor(p*(a.length-1))],pv=(a,v)=>a.filter(x=>x>=v).length/a.length;
 P(`   ${label}: n=${actual.length} actual mean ${(am*100).toFixed(2)}% PF ${ap.toFixed(2)} | random state-on days, same coins and sides: mean ${(mean(ms)*100).toFixed(2)}% [${(pc(ms,0.025)*100).toFixed(2)}, ${(pc(ms,0.975)*100).toFixed(2)}] PF ${mean(ps).toFixed(2)} [${pc(ps,0.025).toFixed(2)}, ${pc(ps,0.975).toFixed(2)}] | p(random>=actual): mean ${pv(ms,am).toFixed(3)}, PF ${pv(ps,ap).toFixed(3)}`)}
P('\nB. TIMING NULL: is the actual entry rule better than entering on a random day of an established trend (same coins, same sides, same stop and exit)?');
for(const mode of['flip','pb']){const pl=pool(mode),act=mode==='flip'?FL:PB;P(` ${mode==='flip'?'FLIP':'PULLBACK-RESUME'} (pool ${[...pl.values()].reduce((s,v)=>s+v.length,0)} possible entry days)`);
 nullTest('all',act,pl);nullTest('older half',act.filter(old),pl);nullTest('newer half',act.filter(nw),pl);nullTest('long only',act.filter(t=>t.g>0),pl);nullTest('short only',act.filter(t=>t.g<0),pl)}

// ---- C. hazard and Weibull ----
P('\nC. HAZARD of the EMA trend state (probability it ends the next day, by age in days)');
const eps=syms.flatMap(s=>EP[s].filter(e=>e.b-e.a+1>=1)),buckets=[[1,1],[2,3],[4,10],[11,30],[31,60],[61,400]];
for(const [lo,hi] of buckets){let risk=0,ev=0;for(const e of eps){const L=e.b-e.a+1;for(let a=lo;a<=Math.min(hi,L);a++){risk++;if(a===L&&e.ended)ev++}}P(` age ${lo}${hi>lo?'-'+(hi>=400?'+':hi):''}: at risk ${risk} episode-days, ended ${ev}, daily end probability ${(100*ev/risk).toFixed(1)}%`)}
const dur=eps.map(e=>({t:e.b-e.a+1,ev:e.ended}));let best=null;for(let k=0.3;k<=2.5;k+=0.02){const d=dur.filter(x=>x.ev).length,lam=Math.pow(dur.reduce((s,x)=>s+Math.pow(x.t,k),0)/d,1/k);let ll=0;for(const x of dur){const z=Math.pow(x.t/lam,k);ll+=(x.ev?Math.log(k/lam)+(k-1)*Math.log(x.t/lam):0)-z}if(!best||ll>best.ll)best={k,lam,ll}}
const kk=[];for(const gs of[1,-1]){const dd=eps.filter(e=>e.g===gs).map(e=>({t:e.b-e.a+1,ev:e.ended}));let bb=null;for(let k=0.3;k<=2.5;k+=0.02){const d=dd.filter(x=>x.ev).length,lam=Math.pow(dd.reduce((s,x)=>s+Math.pow(x.t,k),0)/d,1/k);let ll=0;for(const x of dd){const z=Math.pow(x.t/lam,k);ll+=(x.ev?Math.log(k/lam)+(k-1)*Math.log(x.t/lam):0)-z}if(!bb||ll>bb.ll)bb={k,lam}}kk.push(bb)}
P(` Weibull fit on ${dur.length} episodes (${dur.filter(x=>x.ev).length} ended, rest censored): shape ${best.k.toFixed(2)}, scale ${best.lam.toFixed(0)} days; uptrends shape ${kk[0].k.toFixed(2)} (scale ${kk[0].lam.toFixed(0)}), downtrends shape ${kk[1].k.toFixed(2)} (scale ${kk[1].lam.toFixed(0)}). Median episode ${q(dur.map(x=>x.t),0.5)} days, mean ${mean(dur.map(x=>x.t)).toFixed(0)}.`);
P('\n   Outcome of entering on a day of each age (flip-style 3 ATR stop, exit when the state breaks; overlapping trades, so read as averages only):');
const byAge=buckets.map(()=>[]);for(const s of syms)for(const ep of EP[s])for(let i=Math.max(ep.a,52);i<=ep.b;i++){const t=sim(X[s],i,ep.g,slFlip(X[s],i,ep.g),j=>X[s].st[j]!==ep.g);if(!t||t.open)continue;t.age=X[s].age[i];const bi=buckets.findIndex(([lo,hi])=>t.age>=lo&&t.age<=hi);if(bi>=0)byAge[bi].push(t)}
buckets.forEach(([lo,hi],bi)=>{const a=byAge[bi];P(`   age ${lo}${hi>lo?'-'+(hi>=400?'+':hi):''}: ${stat(a)} | older PF ${pfs(a.filter(old))} newer PF ${pfs(a.filter(nw))} | long PF ${pfs(a.filter(t=>t.g>0))} short PF ${pfs(a.filter(t=>t.g<0))} | avg hold ${mean(a.map(t=>t.days)).toFixed(0)}d`)});

// ---- D. features ----
function ret20pct(s,i,g){const t=X[s].K[i][0],me=X[s].c[i]/X[s].c[i-20]-1;let below=0,tot=0;for(const o of syms){const x=X[o],j=x.IDX.get(t);if(j==null||j<20)continue;tot++;if(x.c[j]/x.c[j-20]-1<me)below++}const p=tot>1?below/(tot-1):0.5;return g>0?p:1-p}
function z60(x,i,g){if(i<60)return null;let m=0;const r=[];for(let k=i-59;k<=i;k++){r.push(Math.log(x.c[k]/x.c[k-1]));m+=r[r.length-1]}m/=60;const sd=Math.sqrt(r.reduce((s,v)=>s+(v-m)**2,0)/59);return g*Math.log(x.c[i]/x.c[i-60])/(sd*Math.sqrt(60))}
for(const t of ALL){const x=X[t.s];t.f={z:z60(x,t.i,t.g),dist:t.g*(x.c[t.i]-x.b[t.i])/x.A[t.i],atrPct:t.atrPct,age:x.age[t.i],rs20:t.i>=20?ret20pct(t.s,t.i,t.g):null}}
P('\nD. FEATURE QUINTILES on all flip + pullback trades (net of costs and funding). q1 = lowest value of the feature.');
for(const fn of['z','dist','atrPct','age','rs20']){const v=ALL.filter(t=>t.f[fn]!=null).sort((a,b)=>a.f[fn]-b.f[fn]);const n5=Math.floor(v.length/5);P(` ${fn} (cut points ${[1,2,3,4].map(k=>v[k*n5].f[fn].toFixed(2)).join(' / ')}):`);
 for(let k=0;k<5;k++){const a=v.slice(k*n5,k===4?v.length:(k+1)*n5);P(`   q${k+1} ${stat(a)} | older PF ${pfs(a.filter(old))} (n=${a.filter(old).length}) newer PF ${pfs(a.filter(nw))} (n=${a.filter(nw).length}) | long PF ${pfs(a.filter(t=>t.g>0))} short PF ${pfs(a.filter(t=>t.g<0))}`)}}
fs.writeFileSync('research27-output.txt',out.join('\n'));
