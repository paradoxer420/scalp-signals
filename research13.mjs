// Fee-drag follow-up on the saved trades (trades-dump.json from research12.mjs). Fees are 0.05% per side (taker) unless a scenario says otherwise.
// Idea: with a tight stop the round-trip fee is a big share of the risk (0.1% / stop%). Rules fixed in advance, judged on three separate splits:
//   older 60% of the old cache | newer 40% of the old cache | the unseen forward week (after 2026-11-27 16:20 UTC).
import fs from 'node:fs';
const D=JSON.parse(fs.readFileSync(new URL('./trades-dump.json',import.meta.url),'utf8'));
const cut={};for(const tf of['5m','15m','1h']){const T=D.old.filter(t=>t.tf===tf),a=Math.min(...T.map(t=>t.t)),b=Math.max(...T.map(t=>t.t));cut[tf]=a+0.6*(b-a)}
const SPL={'older 60%':D.old.filter(t=>t.t<cut[t.tf]),'newer 40%':D.old.filter(t=>t.t>=cut[t.tf]),'forward week':D.week};
const stat=(T,f=t=>t.pnl)=>{if(!T.length)return{n:0,wr:0,pf:0,avg:0,r:0};const x=T.map(f),w=x.filter(v=>v>0),gp=w.reduce((a,v)=>a+v,0),gl=-x.filter(v=>v<=0).reduce((a,v)=>a+v,0);return{n:T.length,wr:w.length/T.length*100,pf:gl?gp/gl:9.99,avg:x.reduce((a,v)=>a+v,0)/T.length,r:T.reduce((a,t,i)=>a+x[i]/t.riskPct,0)/T.length}};
const fm=a=>`n=${String(a.n).padStart(6)} win=${a.wr.toFixed(0).padStart(2)}% avg=${a.avg.toFixed(3).padStart(7)}% (${a.r.toFixed(2).padStart(5)}R) pf=${a.pf.toFixed(2)}`;
console.log('######## 1. FEE DRAG BY STOP SIZE (all trades, taker fees) ########');
for(const[lo,hi]of[[0,0.4],[0.4,0.7],[0.7,1.0],[1.0,1.5],[1.5,99]]){console.log(`stop ${lo}-${hi===99?'+':hi}%  (fee = ${(0.1/Math.max(lo,0.2)).toFixed(2)}R or less)`);
 for(const[k,T]of Object.entries(SPL)){const S=T.filter(t=>t.riskPct>=lo&&t.riskPct<hi);console.log('   '+k.padEnd(13),fm(stat(S)))}}
console.log('\n######## 2. RULES (fixed in advance) ########');
const WEAK=new Set(['brk','st','macd']);
const RULES={'A  every signal':t=>true,'B  stop >= 1.0%':t=>t.riskPct>=1.0,'C  stop >= 1.5%':t=>t.riskPct>=1.5,'D  not 5m':t=>t.tf!=='5m','E  not 5m and stop >= 1.0%':t=>t.tf!=='5m'&&t.riskPct>=1.0,'F  E and not breakout/supertrend/MACD':t=>t.tf!=='5m'&&t.riskPct>=1.0&&!WEAK.has(t.name)};
for(const[name,f]of Object.entries(RULES)){console.log(name);for(const[k,T]of Object.entries(SPL))console.log('   '+k.padEnd(13),fm(stat(T.filter(f))))}
console.log('\n######## 3. MAKER-ORDER SCENARIO (entry and target as limit orders at 0.02% per side, stops and time exits at 0.05%; ignores trades a limit order would miss) ########');
const maker=t=>(t.pnl+0.1)-(0.02+(t.et==='t'?0.02:0.05));
for(const name of['A  every signal','E  not 5m and stop >= 1.0%','F  E and not breakout/supertrend/MACD']){console.log(name);for(const[k,T]of Object.entries(SPL)){const S=T.filter(RULES[name]);console.log('   '+k.padEnd(13),'taker',fm(stat(S)).slice(7),'\n'+' '.repeat(16)+'maker',fm(stat(S,maker)).slice(7))}}
console.log('\n######## 4. PORTFOLIO (1% risk per trade, one open trade per coin) on the newer 40% and the forward week ########');
function sim(T,cap,f=t=>t.pnl){const S=[...T].sort((a,b)=>a.entryT-b.entryT),open=[];let eq=1,pk=1,dd=0,n=0,w=0,sr=0;
 for(const t of S){for(let i=open.length-1;i>=0;i--)if(open[i].exitT<=t.entryT)open.splice(i,1);if(open.length>=cap||open.some(o=>o.s===t.s))continue;open.push(t);const R=f(t)/t.riskPct;eq*=1+0.01*R;n++;if(f(t)>0)w++;sr+=R;pk=Math.max(pk,eq);dd=Math.max(dd,(pk-eq)/pk)}
 return`trades ${String(n).padStart(4)} | win ${n?(w/n*100).toFixed(0):0}% | avg ${n?(sr/n).toFixed(2):0}R | account ${((eq-1)*100).toFixed(1).padStart(6)}% | worst dip -${(dd*100).toFixed(1)}%`}
for(const k of['newer 40%','forward week'])for(const name of['A  every signal','E  not 5m and stop >= 1.0%','F  E and not breakout/supertrend/MACD']){const S=SPL[k].filter(RULES[name]);console.log(k.padEnd(13),name.padEnd(40),'taker:',sim(S,3),'\n'+' '.repeat(54)+'maker:',sim(S,3,maker))}
