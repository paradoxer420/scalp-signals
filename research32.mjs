// research32: the CURRENT swing book (trend flip + pullback-resume, rules unchanged) on SURVIVOR-FREE data: every coin perp, delisted ones included, from 2020.
// PRE-REGISTERED before the data was downloaded. No new variant is tried here; it is a re-measurement.
// Universe, point in time: on each signal day the top N coins by trailing 30-day quote volume among coins with 60+ days of history THEN. N=50 (what the live page scans) is the main result, N=25 (research25-31) the second.
// Costs as before: fee 0.05%/side, slippage 0.1%/side, 0.3% worse stop fills, actual funding. A delisted coin closes open trades at its last price; a day that opens beyond a stop fills at that open.
// Portfolio: one position per coin, cap 10 open, 0.5% risk, mark to market, tie-break random (8 seeds averaged).
// Reported: per year, long/short, older/newer half, 2020-01..2022-09 (never seen when the rule was built: a real out-of-sample test) vs 2022-10 on, volatility terciles,
// and the same run on only the coins still trading today, to measure how much survivorship flattered the earlier numbers.
process.env.SRC='all';
const L=await import('./lib27.mjs'),fs=await import('node:fs');
const {X,D,syms,DAY,META,net,stat,pfs,mean,rng,runMode,portfolio,metrics}=L;
export const out=[];const P=s=>{out.push(s);console.log(s)},pc=v=>(100*v).toFixed(0)+'%';
// point-in-time membership: day -> Set of symbols
export function members(N){const by=new Map();for(const s of syms){const K=D[s];let sum=0;K.forEach((k,i)=>{sum+=k[5];if(i>=30)sum-=K[i-30][5];if(i>=59){let a=by.get(k[0]);if(!a)by.set(k[0],a=[]);a.push([sum,s])}})}
 const m=new Map();for(const [t,a] of by){a.sort((x,y)=>y[0]-x[0]);m.set(t,new Set(a.slice(0,N).map(x=>x[1])))}return m}
export function book(M,only){const FL=[],PB=[];for(const s of syms){if(only&&!only(s))continue;const x=X[s],may=i=>M.get(x.K[i][0])?.has(s);FL.push(...runMode(x,'flip',may));PB.push(...runMode(x,'pb',may))}
 const by=new Map();for(const q of FL){let a=by.get(q.s);if(!a)by.set(q.s,a=[]);a.push(q)}
 const PBn=PB.filter(p=>!(by.get(p.s)||[]).some(q=>q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1));return{FL,PB,U:[...FL,...PBn]}}
const T0=Math.min(...syms.map(s=>D[s][0][0])),T1=Math.max(...syms.map(s=>D[s].at(-1)[0])),nd=Math.round((T1-T0)/DAY)+1,day=t=>Math.round((t-T0)/DAY),year=d=>new Date((T0+d*DAY)*1000).getUTCFullYear();
export function run(U){const runs=[1,2,3,4,5,6,7,8].map(seed=>portfolio(U,{cap:10,f:0.005,perCoin:true,seed}));return{ret:Array.from({length:nd},(_,d)=>mean(runs.map(r=>r.ret[d]))),taken:runs[0].taken}}
const fm=m=>`${pc(m.cagr).padStart(5)} a year, worst drop ${pc(m.mdd).padStart(4)}, Sharpe ${m.sharpe.toFixed(2)}`;
if(process.argv[1].endsWith('research32.mjs')){
 P(`data: ${syms.length} coin perps (${syms.filter(s=>META[s].st!=='TRADING').length} delisted), ${new Date(T0*1000).toISOString().slice(0,10)} to ${new Date(T1*1000).toISOString().slice(0,10)}`);
 const OOS=Date.parse('2022-10-01')/1000;
 for(const N of[50,25]){const M=members(N),{FL,PB,U}=book(M),res=run(U),d0=day(Math.min(...U.map(t=>t.t0))),mid=Math.round((d0+nd)/2);
  P(`\n================ UNIVERSE: top ${N} by volume, point in time, delisted included ================`);
  P(`all signals  : flip ${stat(FL)} | pullback-resume ${stat(PB)} | book ${stat(U)}`);
  P(`side         : long ${stat(U.filter(t=>t.g>0))} | short ${stat(U.filter(t=>t.g<0))}`);
  const dead=U.filter(t=>META[t.s].st!=='TRADING');P(`delisted coins' trades: ${stat(dead)} | still-trading coins' trades: ${stat(U.filter(t=>META[t.s].st==='TRADING'))}`);
  P(`NEVER SEEN before (entries before 2022-10): ${stat(U.filter(t=>t.t0<OOS))} | 2022-10 on: ${stat(U.filter(t=>t.t0>=OOS))}`);
  const ys=[...new Set(U.map(t=>new Date(t.t0*1000).getUTCFullYear()))].sort();
  P('per trade by entry year: '+ys.map(y=>{const a=U.filter(t=>new Date(t.t0*1000).getUTCFullYear()===y);return`${y} n=${a.length} PF ${pfs(a)}`}).join(' | '));
  const av=U.map(t=>t.atrPct).sort((a,b)=>a-b),q1=av[Math.floor(av.length/3)],q2=av[Math.floor(2*av.length/3)];
  P(`volatility terciles: low ${stat(U.filter(t=>t.atrPct<q1))} | mid ${stat(U.filter(t=>t.atrPct>=q1&&t.atrPct<q2))} | high ${stat(U.filter(t=>t.atrPct>=q2))}`);
  P(`PORTFOLIO (cap 10, 0.5% risk), ${res.taken.length} trades taken, PF ${pfs(res.taken)}`);
  P(`  all        : ${fm(metrics(res.ret,d0,nd))}`);P(`  older half : ${fm(metrics(res.ret,d0,mid))}`);P(`  newer half : ${fm(metrics(res.ret,mid,nd))}`);
  P(`  never seen (to 2022-09): ${fm(metrics(res.ret,d0,day(OOS)))}`);P(`  2022-10 on             : ${fm(metrics(res.ret,day(OOS),nd))}`);
  const y={};for(let d=d0;d<nd;d++){const k=year(d);y[k]=(y[k]||1)*(1+res.ret[d])}P('  return by calendar year: '+Object.entries(y).map(([k,v])=>`${k} ${pc(v-1)}`).join(' | '));
  const S=book(M,s=>META[s].st==='TRADING'),sr=run(S.U);
  P(`SURVIVORS ONLY (same rule, delisted coins removed): trades ${stat(S.U)} | portfolio ${fm(metrics(sr.ret,d0,nd))}`);
 }
 fs.writeFileSync('research32-output.txt',out.join('\n'));
}
