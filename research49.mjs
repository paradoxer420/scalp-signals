// research49: price action at round-number levels for a 10-15x trader. Asked 2026-12-10 ("price action and levels, plus options positioning at specific strikes").
// PRE-REGISTERED before it ran. The bar is not moved. If it fails, there is NO level-reclaim card; the options levels stay chart context only. The options half is NOT tested here:
// Deribit publishes no strike-level open-interest history, so the only testable part is the price behaviour at round levels (where options strikes cluster). Say so wherever it is shown.
//  Levels: BTC every 1,000 ("all") or every 5,000 ("major"); ETH every 100 or 500. Placebo grid: the same levels shifted by half a step.
//  Setup (candle i just closed): LONG when its low pierces a level by 0.10% or more and it closes back above that level (the nearest such level below the close); SHORT is the mirror.
//   A candle that qualifies both ways is skipped. Entry at the open of candle i+1. Stop 0.10% beyond the wick extreme. A trade is skipped if the stop is more than 3% from entry
//   (about half the liquidation distance at 15x; a trader on 10-15x cannot take a wider stop). Target R x the risk (R = 1.5, 2 or 3), or out at the close after 24 candles (1h) / 12 candles (4h).
//   One trade at a time per coin. Stop first when a candle touches both stop and target; a candle that opens beyond the stop fills at its open; stops fill 0.10% worse.
//  Costs: 0.05% fee + 0.05% slippage per side, funding paid or received. Sizing does not change the result in % of notional; leverage only decides the stop cap.
//  VARIANTS (12): BTC and ETH pooled; timeframe 1h or 4h; grid major or all; R 1.5, 2, 3. 12 more on the shifted grid are the placebo.
//  DEVELOPMENT: trades that enter on 2021-12-12 or later and exit before CUT = 2025-12-01. GATE (all, per variant, net): 200+ trades in each half (split at the midpoint of the trade dates),
//   profit factor above 1 in both halves, above 1 from 2025-03-20 to CUT, above 1 with doubled costs, and a positive average.
//  PLACEBO RULE: if the shifted grid clears the gate at a third of the real rate or more, passes are called noise. HOLDOUT: at most 2 finalists (highest development profit factor), once, trades from CUT on:
//   PASS = profit factor above 1 at normal and doubled costs with 40+ trades. NOT FRESH: research42, 43 and 45 read the same hourly BTC/ETH candles to the end of the file; only this rule is new.
//  About 5,800 variants were tried before, plus 37 in research46-48. No filter, option or second holdout run is added after the results.
// Usage: node --max-old-space-size=8192 research49.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import {fsum} from './research35.mjs';
const FEE=0.0005,SLIP=0.0005,SPEN=0.001,PIERCE=0.001,CAP=0.03,T=d=>Date.parse(d)/1000,CUT=T('2025-12-01'),START=T('2021-12-12'),AFTER=T('2025-03-20');
const GRID={BTCUSDT:[1000,5000],ETHUSDT:[100,500]};
// the level a candle swept and closed back from: long = nearest level below the close that the low pierced by 0.10%+; short = mirror. null when none.
export function sweep(k,S,off){const [,o,h,l,c]=k;let long=null,short=null;
 const Lg=off+Math.floor((c-off-1e-9)/S)*S;if(Lg>0&&l<=Lg*(1-PIERCE))long=Lg;
 const Sh=off+Math.ceil((c-off+1e-9)/S)*S;if(h>=Sh*(1+PIERCE))short=Sh;
 return long!==null&&short!==null?null:long!==null?{d:1,L:long}:short!==null?{d:-1,L:short}:null}
// one trade from signal candle i; R = target multiple, n = time stop in candles; returns {net%,st,t0,tx,risk} or null when the stop is too far
export function walk(K,i,sig,R,n,cost,coin){const k=K[i],e=K[i+1]?.[1];if(e===undefined)return null;const d=sig.d,stop=d>0?k[3]*(1-PIERCE):k[2]*(1+PIERCE),risk=d*(e-stop)/e;
 if(!(risk>0)||risk>CAP)return null;const tp=e+d*R*(e-stop)*d*d/d*d; // target price: R x the risk on the profit side
 const tgt=d>0?e+R*(e-stop):e-R*(stop-e);let ex=null,st='time',j;
 for(j=i+1;j<=i+n&&j<K.length;j++){const c=K[j];
  if(d>0?c[3]<=stop:c[2]>=stop){ex=d>0?Math.min(stop,c[1]):Math.max(stop,c[1]);ex*=1-d*SPEN;st='sl';break}
  if(d>0?c[2]>=tgt:c[3]<=tgt){ex=tgt;st='tp';break}}
 if(ex===null){j=Math.min(i+n,K.length-1);ex=K[j][4]}
 const t0=K[i+1][0],tx=K[j][0];return{t0,tx,st,d,risk,net:100*(d*(ex/e-1)-cost-d*fsum(coin,t0,tx)),coin}}
// self-check: a sweep below 100 that closes back above it, then a rise to the 2R target; and the same rise cannot be taken when the stop is over 3% away
{const K=[[0,100.5,101,99.8,100.4],[3600,100.4,102,100.3,101.8],[7200,101.8,103,101.7,102.9],[10800,102.9,103,102.8,102.9]];
 const s=sweep(K[0],100,0);assert(s&&s.d===1&&s.L===100,'long sweep of 100');
 const w=walk(K,0,s,2,3,0,'X');assert(w&&w.st==='tp'&&w.net>0,'target reached');
 assert(sweep([0,100.5,100.6,99.8,100.4],100,0).d===1&&sweep([0,99.5,100.3,99.4,99.7],100,0).d===-1,'short sweep of 100 from below');
 assert(sweep([0,100.2,100.9,100.1,100.5],100,0)===null,'no pierce, no signal');
 const far=[[0,100.5,101,90,100.4],[3600,100.4,102,100.3,101.8]];assert(walk(far,0,{d:1,L:100},2,1,0,'X')===null,'stop more than 3% away is skipped')}

if(process.argv[1].endsWith('research49.mjs')){
 const A=JSON.parse(fs.readFileSync('klines-1h-old.json')),B=JSON.parse(fs.readFileSync('klines-1h-long.json')),H1={};
 for(const s of Object.keys(GRID)){const m=new Map();for(const k of [...A[s].k||A[s],...B[s].k||B[s]])m.set(k[0],k);H1[s]=[...m.values()].sort((a,b)=>a[0]-b[0]).map(k=>k.slice(0,6))}
 const agg4=K=>{const m=new Map();for(const k of K){const g=Math.floor(k[0]/14400)*14400,x=m.get(g);if(!x)m.set(g,[g,k[1],k[2],k[3],k[4],k[5],1]);else{x[2]=Math.max(x[2],k[2]);x[3]=Math.min(x[3],k[3]);x[4]=k[4];x[5]+=k[5];x[6]++}}return[...m.values()].filter(x=>x[6]===4)};
 const D={1:H1,4:Object.fromEntries(Object.entries(H1).map(([s,K])=>[s,agg4(K)]))};
 const out=[],say=v=>{out.push(v);console.log(v)};
 const pf=a=>{const g=a.filter(x=>x>0).reduce((p,q)=>p+q,0),l=-a.filter(x=>x<=0).reduce((p,q)=>p+q,0);return l>0?g/l:g>0?9.99:0};
 const trades=(tf,grid,R,shift,mult)=>{const all=[];for(const [coin,K] of Object.entries(D[tf])){const [minor,major]=GRID[coin],S=grid==='major'?major:minor,off=shift?S/2:0,n=tf===1?24:12,cost=2*(FEE+SLIP)*mult;let busy=0;
   for(let i=1;i<K.length-n-2;i++){if(K[i+1][0]<=busy||K[i+1][0]<START)continue;const sg=sweep(K[i],S,off);if(!sg)continue;const t=walk(K,i,sg,R,n,cost,coin);if(!t)continue;busy=t.tx;all.push(t)}}
  return all.sort((a,b)=>a.t0-b.t0)};
 const dev=t=>t.filter(x=>x.tx<CUT);
 const judge=(tf,grid,R,shift)=>{const t1=dev(trades(tf,grid,R,shift,1)),t2=dev(trades(tf,grid,R,shift,2)),mid=t1[t1.length>>1]?.t0,P=(a,f)=>pf(a.filter(f).map(x=>x.net));
  const older=t1.filter(x=>x.t0<mid),newer=t1.filter(x=>x.t0>=mid),since=t1.filter(x=>x.t0>=AFTER),m=t1.reduce((p,x)=>p+x.net,0)/(t1.length||1);
  const cond={older200:older.length>=200,newer200:newer.length>=200,pfOlder:pf(older.map(x=>x.net))>1,pfNewer:pf(newer.map(x=>x.net))>1,pfSince:since.length>=30&&pf(since.map(x=>x.net))>1,pf2x:pf(t2.map(x=>x.net))>1,mean:m>0};
  return{t1,t2,older,newer,since,m,cond,ok:Object.values(cond).every(Boolean),pf:pf(t1.map(x=>x.net)),mid}};
 const V=[];for(const tf of[1,4])for(const grid of['all','major'])for(const R of[1.5,2,3])V.push({tf,grid,R});
 const run=shift=>V.map(v=>({...v,...judge(v.tf,v.grid,v.R,shift)}));
 const real=run(false);say(`DEVELOPMENT: trades entering from 2021-12-12, exiting before 2025-12-01 (BTC and ETH pooled, stop cap 3%)`);
 for(const r of real)say(`${r.tf}h grid ${r.grid.padEnd(5)} R ${r.R}: ${r.t1.length} trades, win ${(100*r.t1.filter(x=>x.net>0).length/r.t1.length).toFixed(0)}%, avg net ${r.m.toFixed(3)}%, PF ${r.pf.toFixed(2)} | older ${pf(r.older.map(x=>x.net)).toFixed(2)} (${r.older.length}) newer ${pf(r.newer.map(x=>x.net)).toFixed(2)} (${r.newer.length}) since 2025-03-20 ${pf(r.since.map(x=>x.net)).toFixed(2)} | 2x costs PF ${pf(r.t2.map(x=>x.net)).toFixed(2)} | long PF ${pf(r.t1.filter(x=>x.d>0).map(x=>x.net)).toFixed(2)} short PF ${pf(r.t1.filter(x=>x.d<0).map(x=>x.net)).toFixed(2)} | ${r.ok?'GATE PASS':'fail: '+Object.entries(r.cond).filter(([,v])=>!v).map(([k])=>k).join(',')}`);
 const gate=real.filter(r=>r.ok);say(`\nreal variants that clear the gate: ${gate.length} of 12`);
 const plc=run(true);say(`placebo (grid shifted by half a step) variants that clear the gate: ${plc.filter(r=>r.ok).length} of 12`);
 for(const r of plc)say(`  placebo ${r.tf}h ${r.grid} R ${r.R}: ${r.t1.length} trades, PF ${r.pf.toFixed(2)}, 2x PF ${pf(r.t2.map(x=>x.net)).toFixed(2)}`);
 const noise=gate.length>0&&plc.filter(r=>r.ok).length>=gate.length/3;
 say(noise?'PLACEBO RULE: the shifted grid passes at a third of the real rate or more: NOISE, no holdout.':gate.length?'PLACEBO RULE: round levels clearly beat the shifted grid.':'No real variant cleared the gate.');
 const fin=noise?[]:[...gate].sort((a,b)=>b.pf-a.pf).slice(0,2);
 if(!fin.length)say('HOLDOUT: not opened.');
 for(const f of fin){const h1=trades(f.tf,f.grid,f.R,false,1).filter(x=>x.t0>=CUT),h2=trades(f.tf,f.grid,f.R,false,2).filter(x=>x.t0>=CUT);
  say(`\nHOLDOUT ${f.tf}h ${f.grid} R ${f.R}: ${h1.length} trades; PF ${pf(h1.map(x=>x.net)).toFixed(2)}, doubled costs ${pf(h2.map(x=>x.net)).toFixed(2)}; => ${h1.length>=40&&pf(h1.map(x=>x.net))>1&&pf(h2.map(x=>x.net))>1?'HOLDOUT PASS (not contradicted)':'HOLDOUT FAIL or too few trades'}`)}
 // rule 3 for the best development variant by profit factor, whatever the gate says (for the record)
 const best=[...real].sort((a,b)=>b.pf-a.pf)[0],yr={};for(const x of best.t1)(yr[new Date(x.t0*1000).getUTCFullYear()]??=[]).push(x.net);
 say(`\nfor the record, best development profit factor: ${best.tf}h ${best.grid} R ${best.R} (PF ${best.pf.toFixed(2)}); by year PF: ${Object.entries(yr).map(([y,v])=>y+' '+pf(v).toFixed(2)+' ('+v.length+')').join(' | ')}`);
 fs.writeFileSync('research49-output.txt',out.join('\n'))}
