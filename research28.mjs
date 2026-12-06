// research28: portfolio-level study (cap of 10 positions, mark-to-market equity, actual funding, fee 0.05%/side + slippage 0.1%/side + 0.3% worse stop fills) of new signals, trade ranking, filters, sizing and drawdown odds.
// PRE-REGISTERED in research27's header (V1..V5, R0..R3, VT, Kelly, bootstrap). Additions made AFTER seeing research27 results are labelled POST-HOC and judged more strictly:
//   POST-HOC-1 age filter (skip pullback entries when the trend is older than 30 days; research27 C showed entries into trends older than 30 days lose, PF 0.61 / 0.44),
//   POST-HOC-2 ranking by lowest z60 (research27 D: highest-z quintile PF 0.97 vs 2.9 for the lowest),
//   POST-HOC-3 walk-forward ridge model (features: side, kind, log age, z60, dist, rs20, log ATR%; trained only on trades that had already closed; lambda 30 fixed in advance).
// Adoption rule (fixed now): a design replaces the current book only if, versus the current book on the same days, Sharpe AND Calmar are higher overall and in BOTH halves, at least 200 trades are taken,
// the improvement is not carried by one year, and the paired block-bootstrap probability that it beats the book is at least 0.90. Otherwise it is labelled forward-test-only.
// Variants counted in this file: 5 signals + 5 rankings + age filter + ridge (2 uses) + VT = 14, on top of research27's analyses and about 40 earlier variants in the project.
import {X,syms,D,DAY,FEE,SLIP,SPEN,net,stat,pfs,pf,mean,rng,runMode,runState,donState,tsState,portfolio,metrics,addFeatures} from './lib27.mjs';
import fs from 'node:fs';
const out=[],P=s=>{out.push(s);console.log(s)};
const pc=v=>(100*v).toFixed(0).padStart(4)+'%',pc1=v=>(100*v).toFixed(1).padStart(5)+'%';
const FL=[],PB=[];for(const s of syms){FL.push(...runMode(X[s],'flip'));PB.push(...runMode(X[s],'pb'))}
const ALLT=addFeatures([...FL,...PB]);
const PBn=PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1)),U=[...FL,...PBn];
const T0=Math.min(...syms.map(s=>D[s][0][0])),nd=Math.round((Math.max(...syms.map(s=>D[s].at(-1)[0]))-T0)/DAY)+1;
const cut=(Math.min(...ALLT.map(t=>t.t0))+Math.max(...ALLT.map(t=>t.t0)))/2,dCut=Math.round((cut-T0)/DAY),yearOf=d=>new Date((T0+d*DAY)*1000).getUTCFullYear();
const SEEDS=[1,2,3,4,5,6,7,8];
function evalBook(trades,o={}){const runs=SEEDS.map(sd=>portfolio(trades,{...o,seed:sd})),from=o.from??60;
 const M=(a,b)=>{const ms=runs.map(r=>metrics(r.ret,a,b));return{cagr:mean(ms.map(m=>m.cagr)),mdd:mean(ms.map(m=>m.mdd)),sharpe:mean(ms.map(m=>m.sharpe)),calmar:mean(ms.map(m=>m.calmar))}};
 const avgRet=Array.from({length:nd},(_,d)=>mean(runs.map(r=>r.ret[d])));
 return{all:M(from,nd),old:M(from,dCut),nw:M(dCut,nd),taken:mean(runs.map(r=>r.taken.length)),tt:runs[0].taken,avgRet,runs}}
const row=(label,e)=>`${label.padEnd(30)} n ${e.taken.toFixed(0).padStart(4)} PF ${pfs(e.tt)} | ALL cagr ${pc(e.all.cagr)} dd ${pc(e.all.mdd)} sh ${e.all.sharpe.toFixed(2)} cal ${e.all.calmar.toFixed(2)} | OLD cagr ${pc(e.old.cagr)} dd ${pc(e.old.mdd)} sh ${e.old.sharpe.toFixed(2)} cal ${e.old.calmar.toFixed(2)} | NEW cagr ${pc(e.nw.cagr)} dd ${pc(e.nw.mdd)} sh ${e.nw.sharpe.toFixed(2)} cal ${e.nw.calmar.toFixed(2)}`;
const byYear=ret=>{const y={};for(let d=60;d<nd;d++){const k=yearOf(d);y[k]=(y[k]||1)*(1+ret[d])}return Object.entries(y).map(([k,v])=>`${k} ${pc(v-1)}`).join(' ')};

P(`Period ${new Date(T0*1000).toISOString().slice(0,10)} to ${new Date((T0+(nd-1)*DAY)*1000).toISOString().slice(0,10)}, ${nd} days, halves cut ${new Date(cut*1000).toISOString().slice(0,10)}; metrics start at day 60. Risk 0.5% of equity per trade at its stop, cap 10 open, random tie-break averaged over ${SEEDS.length} seeds.`);
// ---- benchmark: equal-weight buy and hold of the same coins ----
{const r=new Array(nd).fill(0),c=new Array(nd).fill(0);for(const s of syms){const x=X[s];for(let i=1;i<x.K.length;i++){const d=Math.round((x.K[i][0]-T0)/DAY);r[d]+=x.c[i]/x.c[i-1]-1;c[d]++}}const e=r.map((v,d)=>c[d]?v/c[d]:0);
 const m=metrics(e,60,nd),mo=metrics(e,60,dCut),mn=metrics(e,dCut,nd);P(`BENCHMARK equal-weight buy and hold of the same coins (daily rebalanced, no costs): ALL cagr ${pc(m.cagr)} dd ${pc(m.mdd)} sh ${m.sharpe.toFixed(2)} | OLD cagr ${pc(mo.cagr)} dd ${pc(mo.mdd)} | NEW cagr ${pc(mn.cagr)} dd ${pc(mn.mdd)}`)}

// ---- 1. the current book and what the cap costs ----
P('\n1. CURRENT BOOK (flip + pullback-resume, pullback skipped inside an open same-direction flip):');
const base=evalBook(U);P(row('book cap 10 (current)',base));
P(row('book cap 99 (take everything)',evalBook(U,{cap:99,lev:20})));
P(row('flip only cap 10',evalBook(FL)));P(row('pullback only cap 10',evalBook(PBn)));
P(`   by year (cap 10, seed-average): ${byYear(base.avgRet)}`);
const sideOf=g=>U.filter(t=>t.g===g);P(`   long-only book: ${row('',evalBook(sideOf(1))).slice(31)}`);P(`   short-only book: ${row('',evalBook(sideOf(-1))).slice(31)}`);

// ---- 2. new signal families (research27 header: V1..V5) ----
P('\n2. NEW SIGNAL FAMILIES (3 ATR stop, exit when the signal state ends; each alone in the same cap-10 portfolio):');
const fam={};
for(const [name,mk] of[['V1 Donchian 55/20',x=>donState(x,55,20)],['V2 Donchian 20/10',x=>donState(x,20,10)],['V3 TSMOM z60 in>1 out<0',x=>tsState(x,60,1,0)]]){const T=[];for(const s of syms)T.push(...runState(X[s],mk(X[s]),60));fam[name]=addFeatures(T)}
for(const k of[2,3]){const T=[];for(const s of syms){const x=X[s],a=donState(x,55,20),b=tsState(x,60,1,0),E=x.st.map((v,i)=>{const sum=v+a[i]+b[i];return Math.abs(sum)>=k?Math.sign(sum):0});T.push(...runState(x,E,60))}fam[k===2?'V4 ensemble 2-of-3':'V5 ensemble 3-of-3']=addFeatures(T)}
for(const [n,T] of Object.entries(fam)){const e=evalBook(T);P(row(n,e));P(`      trades ${stat(T)} | long PF ${pfs(T.filter(t=>t.g>0))} short PF ${pfs(T.filter(t=>t.g<0))} | older PF ${pfs(T.filter(t=>t.t0<cut))} newer PF ${pfs(T.filter(t=>t.t0>=cut))}`)}

// ---- 3. ranking and filters on the current book ----
P('\n3. RANKING when more than 10 candidates compete (current book trades):');
const zS=t=>t.f.z;
P(row('R0 random (= current)',base));
P(row('R1a rank by z60 high first',evalBook(U,{rank:zS})));
P(row('R1b rank by z60 low first*',evalBook(U,{rank:t=>-zS(t)})));
P(row('R2 longs first, then low z60*',evalBook(U,{rank:t=>(t.g>0?10:0)-zS(t)})));
// R3: feature with the strongest rank correlation with net return in the OLDER half; direction fixed from the older half
const feats={z:t=>t.f.z,dist:t=>t.f.dist,rs20:t=>t.f.rs20,age:t=>Math.log(Math.max(1,t.f.age)),atr:t=>t.f.atrPct};
const rk=a=>{const o=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=new Array(a.length);o.forEach(([v,i],j)=>r[i]=j);return r};
const spear=(xs,ys)=>{const a=rk(xs),b=rk(ys),ma=mean(a),mb=mean(b);let n=0,da=0,db=0;a.forEach((v,i)=>{n+=(v-ma)*(b[i]-mb);da+=(v-ma)**2;db+=(b[i]-mb)**2});return n/Math.sqrt(da*db)};
const oldU=U.filter(t=>t.t0<cut);let bestF=null;const rhos={};for(const [k,f] of Object.entries(feats)){const r=spear(oldU.map(f),oldU.map(t=>net(t)));rhos[k]=r.toFixed(3);if(!bestF||Math.abs(r)>Math.abs(bestF.r))bestF={k,r,f}}
P(`R3 rank correlations with net return on the OLDER half: ${JSON.stringify(rhos)} -> uses ${bestF.k} (${bestF.r>0?'high':'low'} first)`);
const sdF=Math.sqrt(mean(U.map(t=>bestF.f(t)**2))-mean(U.map(bestF.f))**2);
P(row('R3 older-half rule',evalBook(U,{rank:t=>Math.sign(bestF.r)*bestF.f(t)/sdF})));
P('   (* = direction chosen after seeing research27, post-hoc)');
P('\n   POST-HOC-1 age filter (skip pullback entries into trends older than 30 days):');
const U30=U.filter(t=>t.kind==='flip'||t.f.age<=30);
P(`   dropped ${U.length-U30.length} of ${U.length} trades; the dropped ones: ${stat(U.filter(t=>!(t.kind==='flip'||t.f.age<=30)))} (older PF ${pfs(U.filter(t=>!(t.kind==='flip'||t.f.age<=30)&&t.t0<cut))}, newer PF ${pfs(U.filter(t=>!(t.kind==='flip'||t.f.age<=30)&&t.t0>=cut))})`);
const e30=evalBook(U30);P(row('A30 age filter, random order',e30));P(row('A30 + low z60 first*',evalBook(U30,{rank:t=>-zS(t)})));
const U30b=U.filter(t=>t.f.age<=30);P(row('A30 incl. nothing older (all)',evalBook(U30b)));

// ---- 4. walk-forward ridge model (POST-HOC-3) ----
P('\n4. WALK-FORWARD RIDGE MODEL: each candidate is scored with a model fitted ONLY on trades that had already closed before its entry (min 150 trades).');
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const phi=t=>[t.g,t.kind==='pb'?1:0,Math.log(Math.max(1,t.f.age)),clip(t.f.z,-3,3),clip(t.f.dist,-2,6),t.f.rs20-0.5,Math.log(t.f.atrPct)];
const NAMES=['side(long=+1)','is pullback','log age','z60','dist to EMA50 (ATR)','rs20 (rank-0.5)','log ATR%'],LAM=30;
function fit(tr){const rows=tr.map(phi),y=tr.map(t=>clip(net(t),-0.25,0.5)),n=rows.length,p=rows[0].length,mu=Array(p).fill(0),sd=Array(p).fill(0);rows.forEach(r=>r.forEach((v,j)=>mu[j]+=v/n));rows.forEach(r=>r.forEach((v,j)=>sd[j]+=(v-mu[j])**2/n));sd.forEach((v,j)=>sd[j]=Math.sqrt(v)||1);
 const my=mean(y),A=Array.from({length:p},()=>Array(p+1).fill(0));rows.forEach((r,k)=>{const z=r.map((v,j)=>(v-mu[j])/sd[j]);for(let a=0;a<p;a++){for(let b=0;b<p;b++)A[a][b]+=z[a]*z[b];A[a][p]+=z[a]*(y[k]-my)}});for(let a=0;a<p;a++)A[a][a]+=LAM;
 for(let c=0;c<p;c++){let m=c;for(let r=c+1;r<p;r++)if(Math.abs(A[r][c])>Math.abs(A[m][c]))m=r;[A[c],A[m]]=[A[m],A[c]];for(let r=0;r<p;r++){if(r===c)continue;const f=A[r][c]/A[c][c];for(let k=c;k<=p;k++)A[r][k]-=f*A[c][k]}}
 const beta=A.map((r,i)=>r[p]/r[i]);return{beta,predict:t=>my+phi(t).reduce((s,v,j)=>s+(v-mu[j])/sd[j]*beta[j],0),n}}
const cache=new Map();for(const t of U){const k=Math.floor(t.t0/DAY);if(!cache.has(k)){const tr=ALLT.filter(q=>q.t1<t.t0);cache.set(k,tr.length>=150?fit(tr):null)}const m=cache.get(k);t.score=m?m.predict(t):null}
const scored=U.filter(t=>t.score!=null),firstScoredDay=Math.round((Math.min(...scored.map(t=>t.t0))-T0)/DAY);
P(`   model active from ${new Date((T0+firstScoredDay*DAY)*1000).toISOString().slice(0,10)} (${scored.length} of ${U.length} candidates scored); comparisons below start on that day.`);
const from=firstScoredDay,W=trs=>trs.map(t=>t); // unscored candidates (none after start) keep default
const cmp=[['current book (random order)',U,{}],['W1 skip predicted<=0, random order',U.filter(t=>t.score==null||t.score>0),{}],['W2 skip <=0 and rank by score',U.filter(t=>t.score==null||t.score>0),{rank:t=>t.score??0}],['W3 rank by score only',U,{rank:t=>t.score??0}]];
const wfRes={};for(const [n,T,o] of cmp){const e=evalBook(T,{...o,from});wfRes[n]=e;P(row(n,e))}
P(`   score deciles: realised net return of candidates by predicted score (all scored candidates): ${(()=>{const s=[...scored].sort((a,b)=>a.score-b.score),k=Math.floor(s.length/4);return[0,1,2,3].map(q=>{const a=s.slice(q*k,q===3?s.length:(q+1)*k);return`Q${q+1} n=${a.length} avg ${(100*mean(a.map(t=>net(t)))).toFixed(1)}% PF ${pfs(a)}`}).join(' | ')})()}`);
const fo=fit(ALLT.filter(t=>t.t1<cut)),fn=fit(ALLT.filter(t=>t.t0>=cut)),fa=fit(ALLT);
P('   standardised coefficients (net return units per 1 sd): OLDER-half fit | NEWER-half fit | ALL-data fit');NAMES.forEach((n,j)=>P(`     ${n.padEnd(22)} ${(fo.beta[j]*100).toFixed(2).padStart(7)} | ${(fn.beta[j]*100).toFixed(2).padStart(7)} | ${(fa.beta[j]*100).toFixed(2).padStart(7)}`));

// ---- 5. sizing, Kelly, volatility targeting, drawdown odds ----
function sizing(label,T,o={}){P(`\n5. SIZING on: ${label}`);
 for(const f of[0.0025,0.005,0.0075,0.01,0.015,0.02]){const e=evalBook(T,{...o,f});P(row(`risk ${(f*100).toFixed(2)}% per trade`,e))}
 const R=T.map(t=>net(t)/t.sp);let bf=0,bg=-1;for(let f=0.001;f<=0.2;f+=0.001){const g=mean(R.map(r=>Math.log(1+f*r)));if(g>bg){bg=g;bf=f}}
 const w=R.filter(r=>r>0),l=R.filter(r=>r<=0);P(`   R-multiples: win ${(100*w.length/R.length).toFixed(0)}%, avg win ${mean(w).toFixed(2)}R, avg loss ${mean(l).toFixed(2)}R, expectancy ${mean(R).toFixed(2)}R per trade; growth-optimal (Kelly) fraction for independent bets ${(bf*100).toFixed(1)}% of equity at risk per trade (half-Kelly ${(bf*50).toFixed(1)}%); with ~11 trades open at once and correlated coins the usable fraction is far lower`);
 return R}
const R0=sizing('current book',U);
// bootstrap of drawdown odds at 0.5% (moving blocks of 20 days, 1-year horizon, scaled linearly with risk)
function boot(label,ret,scale=1,B=4000,H=365,L=20){const r=ret.slice(60),R=rng(99),res=[];for(let b=0;b<B;b++){let e=1,pk=1,dd=0,n=0;while(n<H){const s=Math.floor(R()*(r.length-L));for(let k=0;k<L&&n<H;k++,n++){e*=1+r[s+k]*scale;pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}}res.push({e,dd})}
 const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(p*(a.length-1))],es=res.map(x=>x.e-1),ds=res.map(x=>x.dd);
 P(`   ${label}: 1-year outcomes over ${B} block-bootstrap years: median ${pc(q(es,0.5))}, 5th pct ${pc(q(es,0.05))}, 95th pct ${pc(q(es,0.95))}; P(loss) ${(100*es.filter(v=>v<0).length/B).toFixed(0)}%; max drawdown median ${pc(q(ds,0.5))}, 95th pct ${pc(q(ds,0.95))}; P(drawdown>15%) ${(100*ds.filter(v=>v>0.15).length/B).toFixed(0)}%, P(>25%) ${(100*ds.filter(v=>v>0.25).length/B).toFixed(0)}%`)}
P('\n   Drawdown odds (moving-block bootstrap of the book\'s own daily returns):');
for(const f of[0.005,0.01,0.015])boot(`current book at ${(f*100).toFixed(1)}% risk`,base.avgRet,f/0.005);
// volatility targeting (VT): scale new-position risk by target/trailing 30-day volatility of the book itself
{const sd=a=>Math.sqrt(mean(a.map(v=>v*v))-mean(a)**2),trail=[];for(let d=30;d<nd;d++)trail.push(sd(base.avgRet.slice(d-30,d)));const tgt=[...trail.slice(0,dCut-30)].sort((a,b)=>a-b)[Math.floor(trail.slice(0,dCut-30).length/2)];
 const vt=(t,d,h)=>h.length<30?1:Math.max(0.5,Math.min(1.5,tgt/(sd(h.slice(-30))||tgt)));
 P(`\n   VT volatility targeting (target = median 30-day daily vol of the OLDER half ${(tgt*100).toFixed(2)}%, multiplier clipped to 0.5-1.5):`);P(row('current book',base));P(row('current book + VT',evalBook(U,{fscale:vt})))}

// ---- 6. verdict table with the adoption rule ----
P('\n6. ADOPTION CHECK versus the current book on identical days (paired moving-block bootstrap of the daily return difference, 20-day blocks, 4000 draws, annualised):');
function paired(label,e,ref,from0=60){const a=e.avgRet.slice(from0),b=ref.avgRet.slice(from0),d=a.map((v,i)=>v-b[i]),R=rng(5),L=20,res=[];for(let k=0;k<4000;k++){let s=0,n=0;while(n<d.length){const st=Math.floor(R()*(d.length-L));for(let j=0;j<L&&n<d.length;j++,n++)s+=d[st+j]}res.push(s/d.length*365)}
 res.sort((x,y)=>x-y);const sh=(r)=>{const m=mean(r),s=Math.sqrt(mean(r.map(v=>(v-m)**2)));return m/s*Math.sqrt(365)};
 P(`   ${label.padEnd(34)} mean daily return difference ${(100*mean(d)*365).toFixed(1)}%/yr, 90% interval [${(100*res[Math.floor(0.05*res.length)]).toFixed(1)}, ${(100*res[Math.floor(0.95*res.length)]).toFixed(1)}], P(better) ${(res.filter(v=>v>0).length/res.length).toFixed(2)}; Sharpe ${sh(a).toFixed(2)} vs ${sh(b).toFixed(2)}`)}
paired('A30 age filter',e30,base);
for(const [n,e] of Object.entries(wfRes)){if(n.startsWith('current'))continue;paired(n+' (from model start)',e,wfRes['current book (random order)'],from)}
for(const [n,T] of Object.entries(fam)){paired(n,evalBook(T),base)}
fs.writeFileSync('research28-output.txt',out.join('\n'));
