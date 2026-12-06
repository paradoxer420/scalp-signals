// research31: (1) is the low-z60-first tie-breaker carried by one year? (2) risk dial for the page: bootstrap odds per risk-per-trade; (3) losing-streak odds. Same book and costs as research28/29 (cap 10, funding, slippage, stop-fill penalty).
import {X,syms,D,DAY,net,pfs,mean,rng,runMode,portfolio,metrics,addFeatures} from './lib27.mjs';
import fs from 'node:fs';
const out=[],P=s=>{out.push(s);console.log(s)};
const pc=v=>(100*v).toFixed(0).padStart(4)+'%';
const FL=[],PB=[];for(const s of syms){FL.push(...runMode(X[s],'flip'));PB.push(...runMode(X[s],'pb'))}addFeatures([...FL,...PB]);
const U=[...FL,...PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1))];
const T0=Math.min(...syms.map(s=>D[s][0][0])),nd=Math.round((Math.max(...syms.map(s=>D[s].at(-1)[0]))-T0)/DAY)+1,yearOf=d=>new Date((T0+d*DAY)*1000).getUTCFullYear();
const SEEDS=[1,2,3,4,5,6,7,8],avg=(T,o)=>{const runs=SEEDS.map(sd=>portfolio(T,{perCoin:true,cap:10,f:0.005,...o,seed:sd}));return Array.from({length:nd},(_,d)=>mean(runs.map(r=>r.ret[d])))};
const base=avg(U,{}),lowz=avg(U,{rank:t=>-t.f.z});
const yr=r=>{const y={};for(let d=60;d<nd;d++){const k=yearOf(d);y[k]=(y[k]||1)*(1+r[d])}return y};
const yb=yr(base),yl=yr(lowz);P('(1) by year, current book vs low-z60-first tie-break (cap 10, 0.5%):');for(const k of Object.keys(yb))P(`   ${k}: ${pc(yb[k]-1)} vs ${pc(yl[k]-1)}  (${yl[k]>=yb[k]?'better':'worse'})`);
P('\n(2) RISK DIAL, current book, 1-year outcomes from 4000 moving-block bootstrap years (20-day blocks) of the book\'s own daily returns (survivor coins, 4 years of data: treat as optimistic):');
function boot(ret,scale,B=4000,H=365,L=20){const r=ret.slice(60),R=rng(99),res=[];for(let b=0;b<B;b++){let e=1,pk=1,dd=0,n=0;while(n<H){const s=Math.floor(R()*(r.length-L));for(let k=0;k<L&&n<H;k++,n++){e*=1+r[s+k]*scale;pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}}res.push({e,dd})}
 const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(p*(a.length-1))],es=res.map(x=>x.e-1),ds=res.map(x=>x.dd);return{med:q(es,0.5),p5:q(es,0.05),p95:q(es,0.95),loss:es.filter(v=>v<0).length/B,ddMed:q(ds,0.5),dd95:q(ds,0.95),d15:ds.filter(v=>v>0.15).length/B,d25:ds.filter(v=>v>0.25).length/B,d40:ds.filter(v=>v>0.4).length/B}}
const dial={};for(const f of[0.0025,0.0035,0.005,0.0075,0.01]){const b=boot(base,f/0.005);dial[f]=b;P(`   risk ${(f*100).toFixed(2)}%: median year ${pc(b.med)}, bad year (5th pct) ${pc(b.p5)}, good year (95th) ${pc(b.p95)}, P(losing year) ${(100*b.loss).toFixed(0)}%, typical worst drawdown ${pc(b.ddMed)}, 95th pct ${pc(b.dd95)}, P(DD>15%) ${(100*b.d15).toFixed(0)}%, P(DD>25%) ${(100*b.d25).toFixed(0)}%, P(DD>40%) ${(100*b.d40).toFixed(0)}%`)}
P('\n(3) LOSING STREAKS (trades taken by the cap-10 book, in entry order):');
const taken=portfolio(U,{perCoin:true,cap:10,f:0.005,seed:1}).taken.sort((a,b)=>a.t0-b.t0),lose=taken.map(t=>net(t)<=0);let run=0,mx=0,streaks=[];for(const l of lose){if(l){run++;mx=Math.max(mx,run)}else{if(run)streaks.push(run);run=0}}
const pw=lose.filter(l=>!l).length/lose.length,R=rng(3);let sim=[];for(let k=0;k<5000;k++){let r=0,m=0;for(let i=0;i<100;i++){if(R()>pw){r++;m=Math.max(m,r)}else r=0}sim.push(m)}sim.sort((a,b)=>a-b);
P(`   ${taken.length} trades, win rate ${(100*pw).toFixed(0)}%, longest actual losing streak ${mx}; in any 100 trades the longest losing streak is typically ${sim[2500]} (90% of the time between ${sim[250]} and ${sim[4750]}) if trades are independent`);
const loseR=taken.map(t=>net(t)/t.sp);P(`   average loss ${mean(loseR.filter(r=>r<=0)).toFixed(2)}R, average win ${mean(loseR.filter(r=>r>0)).toFixed(2)}R, expectancy ${mean(loseR).toFixed(2)}R per trade, trades per month ${(taken.length/((nd-60)/30.4)).toFixed(1)}`);
fs.writeFileSync('research31-output.txt',out.join('\n'));
fs.writeFileSync('dial.json',JSON.stringify(dial));
