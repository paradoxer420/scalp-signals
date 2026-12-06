// research29: POST-HOC portfolio-construction tests that follow from research28 (all labelled post-hoc, judged by the adoption rule in research28's header, plus: P(Sharpe better) >= 0.90 and not carried by one year).
// Principles behind them (stated before running): (1) diversification: the same total risk budget spread over more, smaller positions should raise Sharpe if the edge per trade is positive and not too correlated (E1);
// (2) cross-sectional strength is the only feature whose sign was stable between halves in the ridge fit (E2); (3) Donchian 20/10 had the most stable trade-level PF across halves of the new signals, so test it as a diversifier, not a replacement (E3);
// (4) shorts added almost nothing at portfolio level in research28, so test halving their risk (E4). Variants in this file: E1 6 budget splits, E2 3 rankings, E3 1 union, E4 1 = 11 more (total tried in research27-29: about 27).
import {X,syms,D,DAY,net,stat,pfs,mean,rng,runMode,runState,donState,portfolio,metrics,addFeatures} from './lib27.mjs';
import fs from 'node:fs';
const out=[],P=s=>{out.push(s);console.log(s)};
const pc=v=>(100*v).toFixed(0).padStart(4)+'%';
const FL=[],PB=[],DN=[];for(const s of syms){FL.push(...runMode(X[s],'flip'));PB.push(...runMode(X[s],'pb'));DN.push(...runState(X[s],donState(X[s],20,10),60).map(t=>({...t,kind:'don'})))}
addFeatures([...FL,...PB,...DN]);
const PBn=PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1)),U=[...FL,...PBn],UD=[...U,...DN];
const T0=Math.min(...syms.map(s=>D[s][0][0])),nd=Math.round((Math.max(...syms.map(s=>D[s].at(-1)[0]))-T0)/DAY)+1;
const cut=(Math.min(...U.map(t=>t.t0))+Math.max(...U.map(t=>t.t0)))/2,dCut=Math.round((cut-T0)/DAY),yearOf=d=>new Date((T0+d*DAY)*1000).getUTCFullYear();
const SEEDS=[1,2,3,4,5,6,7,8];
function ev(trades,o={}){const runs=SEEDS.map(sd=>portfolio(trades,{perCoin:true,...o,seed:sd}));const M=(a,b)=>{const ms=runs.map(r=>metrics(r.ret,a,b));return{cagr:mean(ms.map(m=>m.cagr)),mdd:mean(ms.map(m=>m.mdd)),sharpe:mean(ms.map(m=>m.sharpe)),calmar:mean(ms.map(m=>m.calmar))}};
 return{all:M(60,nd),old:M(60,dCut),nw:M(dCut,nd),taken:mean(runs.map(r=>r.taken.length)),tt:runs[0].taken,avgRet:Array.from({length:nd},(_,d)=>mean(runs.map(r=>r.ret[d])))}}
const row=(label,e)=>`${label.padEnd(34)} n ${e.taken.toFixed(0).padStart(4)} PF ${pfs(e.tt)} | ALL cagr ${pc(e.all.cagr)} dd ${pc(e.all.mdd)} sh ${e.all.sharpe.toFixed(2)} cal ${e.all.calmar.toFixed(2)} | OLD cagr ${pc(e.old.cagr)} dd ${pc(e.old.mdd)} sh ${e.old.sharpe.toFixed(2)} cal ${e.old.calmar.toFixed(2)} | NEW cagr ${pc(e.nw.cagr)} dd ${pc(e.nw.mdd)} sh ${e.nw.sharpe.toFixed(2)} cal ${e.nw.calmar.toFixed(2)}`;
const byYear=ret=>{const y={};for(let d=60;d<nd;d++){const k=yearOf(d);y[k]=(y[k]||1)*(1+ret[d])}return Object.entries(y).map(([k,v])=>`${k} ${pc(v-1)}`).join(' ')};
const shp=r=>{const m=mean(r),s=Math.sqrt(mean(r.map(v=>(v-m)**2)));return m/s*Math.sqrt(365)};
function paired(label,e,ref){const a=e.avgRet.slice(60),b=ref.avgRet.slice(60),R=rng(11),L=20,res=[];for(let k=0;k<3000;k++){const ia=[],ib=[];let n=0;while(n<a.length){const s=Math.floor(R()*(a.length-L));for(let j=0;j<L&&n<a.length;j++,n++){ia.push(a[s+j]);ib.push(b[s+j])}}res.push(shp(ia)-shp(ib))}
 res.sort((x,y)=>x-y);P(`   paired vs current book: ${label.padEnd(32)} Sharpe ${shp(a).toFixed(2)} vs ${shp(b).toFixed(2)}, difference 90% interval [${res[Math.floor(0.05*res.length)].toFixed(2)}, ${res[Math.floor(0.95*res.length)].toFixed(2)}], P(better) ${(res.filter(v=>v>0).length/res.length).toFixed(2)}`)}
const base=ev(U,{cap:10,f:0.005});
P('CURRENT BOOK (cap 10, 0.5% risk):');P(row('current',base));P('   by year: '+byYear(base.avgRet));

P('\nE1. SAME TOTAL RISK BUDGET (cap x risk = 5%) spread over more, smaller positions:');
const e1={};for(const [cap,f] of[[5,0.01],[8,0.00625],[10,0.005],[15,0.003333],[20,0.0025],[30,0.001667]]){const e=ev(U,{cap,f});e1[cap]=e;P(row(`cap ${cap}, risk ${(f*100).toFixed(2)}% each`,e))}
for(const c of[15,20,30])paired(`cap ${c}`,e1[c],base);
P('   by year, cap 20: '+byYear(e1[20].avgRet));

P('\nE2. RANKING (cap 10 / 0.5%, and cap 20 / 0.25%): rs20 = 20-day return percentile among the 25 coins, signed so that high = trade-side strength.');
const rkR4=t=>t.f.rs20,rkR1b=t=>-t.f.z;
const e2={};for(const [n,rk] of[['rs20 high first',rkR4],['low z60 first (research28 R1b)',rkR1b],['rs20 high + low z60',t=>t.f.rs20-0.25*t.f.z]]){for(const [cap,f] of[[10,0.005],[20,0.0025]]){const e=ev(U,{cap,f,rank:rk});e2[n+cap]=e;P(row(`${n} cap ${cap}`,e));paired(`${n} cap ${cap}`,e,cap===10?base:e1[20])}}

P('\nE3. DONCHIAN 20/10 AS A SECOND SIGNAL (union with the book, one position per coin, tie-break random):');
const e3a=ev(UD,{cap:10,f:0.005}),e3b=ev(UD,{cap:20,f:0.0025});P(row('book + Donchian cap 10 / 0.5%',e3a));P(row('book + Donchian cap 20 / 0.25%',e3b));paired('book + Donchian cap 10',e3a,base);paired('book + Donchian cap 20 vs cap 20',e3b,e1[20]);
P(`   Donchian trades alone: ${stat(DN)}; overlap with the book's coins and days is removed by the one-position-per-coin rule`);

P('\nE4. HALF RISK ON SHORTS (cap 10 / 0.5% for longs, 0.25% for shorts):');
const e4=ev(U,{cap:10,f:0.005,fscale:t=>t.g<0?0.5:1});P(row('shorts at half risk',e4));paired('shorts at half risk',e4,base);
const e4b=ev(U.filter(t=>t.g>0),{cap:10,f:0.005});P(row('longs only',e4b));paired('longs only',e4b,base);

P('\nDRAWDOWN ODDS FOR THE MOST DIVERSIFIED BOOK THAT PASSES (cap 20 / 0.25% each, same 5% total budget) vs current:');
function boot(label,ret,B=4000,H=365,L=20){const r=ret.slice(60),R=rng(99),res=[];for(let b=0;b<B;b++){let e=1,pk=1,dd=0,n=0;while(n<H){const s=Math.floor(R()*(r.length-L));for(let k=0;k<L&&n<H;k++,n++){e*=1+r[s+k];pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}}res.push({e,dd})}
 const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(p*(a.length-1))],es=res.map(x=>x.e-1),ds=res.map(x=>x.dd);
 P(`   ${label}: 1-year median ${pc(q(es,0.5))}, 5th pct ${pc(q(es,0.05))}; P(loss) ${(100*es.filter(v=>v<0).length/B).toFixed(0)}%; max drawdown median ${pc(q(ds,0.5))}, 95th pct ${pc(q(ds,0.95))}; P(DD>15%) ${(100*ds.filter(v=>v>0.15).length/B).toFixed(0)}%, P(DD>25%) ${(100*ds.filter(v=>v>0.25).length/B).toFixed(0)}%`)}
boot('current (cap 10 / 0.5%)',base.avgRet);boot('cap 20 / 0.25%',e1[20].avgRet);boot('cap 30 / 0.167%',e1[30].avgRet);
fs.writeFileSync('research29-output.txt',out.join('\n'));
