// research30: PARAMETER PLATEAU check of the current book (flip + pullback-resume, cap 10, 0.5% risk, all costs and funding). Not a search for the best setting:
// the grid is fixed now (EMA fast 14/20/28 x EMA slow 35/50/70 x flip stop 2/3/4 ATR = 27 books, neighbours of the current 20/50/3 at about -/+40%); we report the spread and where the current setting sits, and never pick the maximum.
// Rule fixed in advance: the setting is "robust" if at least 70% of the 27 books have Sharpe >= 0.9 and positive CAGR in BOTH halves; a single cell far above the rest is treated as noise.
import {X,syms,D,DAY,pfs,mean,runMode,prep,portfolio,metrics,net} from './lib27.mjs';
import fs from 'node:fs';
const out=[],P=s=>{out.push(s);console.log(s)};
const pc=v=>(100*v).toFixed(0).padStart(4)+'%';
const T0=Math.min(...syms.map(s=>D[s][0][0])),nd=Math.round((Math.max(...syms.map(s=>D[s].at(-1)[0]))-T0)/DAY)+1,cutDay=Math.round(((T0+(T0+(nd-1)*DAY))/2-T0)/DAY);
const rows=[];
for(const mult of[2,3,4])for(const fa of[14,20,28])for(const sl of[35,50,70]){
 const FL=[],PB=[];for(const s of syms){const x=prep(s,fa,sl,mult);FL.push(...runMode(x,'flip'));PB.push(...runMode(x,'pb'))}
 const PBn=PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1)),U=[...FL,...PBn];
 const runs=[1,2,3,4,5,6].map(sd=>portfolio(U,{cap:10,f:0.005,perCoin:true,seed:sd})),M=(a,b)=>{const ms=runs.map(r=>metrics(r.ret,a,b));return{cagr:mean(ms.map(m=>m.cagr)),mdd:mean(ms.map(m=>m.mdd)),sharpe:mean(ms.map(m=>m.sharpe))}};
 const all=M(100,nd),old=M(100,cutDay),nw=M(cutDay,nd);rows.push({mult,fa,sl,n:U.length,pf:pfs(U),all,old,nw});
 P(`EMA ${String(fa).padStart(2)}/${String(sl).padStart(2)} stop ${mult} ATR${fa===20&&sl===50&&mult===3?' (CURRENT)':''}`.padEnd(34)+` trades ${String(U.length).padStart(4)} PF ${pfs(U)} | ALL cagr ${pc(all.cagr)} dd ${pc(all.mdd)} sh ${all.sharpe.toFixed(2)} | OLD cagr ${pc(old.cagr)} sh ${old.sharpe.toFixed(2)} | NEW cagr ${pc(nw.cagr)} sh ${nw.sharpe.toFixed(2)}`)}
const sh=rows.map(r=>r.all.sharpe).sort((a,b)=>a-b),cur=rows.find(r=>r.fa===20&&r.sl===50&&r.mult===3);
const robust=rows.filter(r=>r.all.sharpe>=0.9&&r.old.cagr>0&&r.nw.cagr>0).length;
P(`\nSharpe over the 27 books: min ${sh[0].toFixed(2)}, median ${sh[13].toFixed(2)}, max ${sh[26].toFixed(2)}; current ${cur.all.sharpe.toFixed(2)} (rank ${27-sh.filter(v=>v>cur.all.sharpe).length} of 27 from the bottom). Books with Sharpe >= 0.9 and positive CAGR in both halves: ${robust} of 27 (${(100*robust/27).toFixed(0)}%) -> ${robust/27>=0.7?'ROBUST plateau':'NOT a clear plateau'}.`);
for(const m of[2,3,4]){const r=rows.filter(x=>x.mult===m);P(`  stop ${m} ATR: mean Sharpe ${mean(r.map(x=>x.all.sharpe)).toFixed(2)}, mean CAGR ${pc(mean(r.map(x=>x.all.cagr)))}, mean max drawdown ${pc(mean(r.map(x=>x.all.mdd)))}`)}
for(const f of[14,20,28]){const r=rows.filter(x=>x.fa===f);P(`  EMA fast ${f}: mean Sharpe ${mean(r.map(x=>x.all.sharpe)).toFixed(2)}`)}
for(const f of[35,50,70]){const r=rows.filter(x=>x.sl===f);P(`  EMA slow ${f}: mean Sharpe ${mean(r.map(x=>x.all.sharpe)).toFixed(2)}`)}
fs.writeFileSync('research30-output.txt',out.join('\n'));
