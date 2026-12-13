// research52: SCREEN (not a backtest) of hedged funding income: buy a coin on spot, short the same coin's perpetual, collect funding.
// Written before the first run. One rule, plus one reference line. Stop line: build it properly only if the net yield on capital is at
// least 6% a year in BOTH 2025 and 2026 to date (idle USDT earns a few percent in savings products; 6% allows for what is ignored here).
// Rule: every Monday 00:00 UTC, using only funding settled before then. Universe: perps with 30+ daily candles, median quote volume of the
// last 30 days >= $10M, and a Binance USDT spot pair TODAY (survivorship-optimistic). Score: funding paid in the last 7 days, annualized.
// Up to 10 equal slots: keep a held coin while its score >= 5%; fill free slots with the highest scores above 15%. Idle slots earn nothing.
// Costs per round trip on the position: spot 0.1% each way, perp 0.05% each way, plus 0.05% slippage on each of the four fills = 0.5%.
// Capital per slot: 2x the position (spot cost plus 1x futures margin, so a squeeze does not liquidate the short).
// Ignored: the spot-perp price gap, losses from forced closes, exchange risk.
import fs from 'fs';
const D=86400,W=7*D,YEAR=365*D,COST=0.0025; // COST: one side (entry or exit) of both legs
const K=JSON.parse(fs.readFileSync('klines-1d-all.json')),F=JSON.parse(fs.readFileSync('funding-all.json'));
const ex=await (await fetch('https://api.binance.com/api/v3/exchangeInfo')).json();
const spot=new Set(ex.symbols.filter(s=>s.quoteAsset==='USDT'&&s.status==='TRADING').map(s=>s.symbol));
const hasSpot=s=>spot.has(s)||spot.has(s.replace(/^(1000000|1000)/,''));
const sec=t=>t>1e11?t/1000:t,med=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const fund={};for(const [s,a] of Object.entries(F))fund[s]=a.map(x=>[sec(x[0]),+x[1]]).sort((p,q)=>p[0]-q[0]);
const lower=(a,t)=>{let l=0,h=a.length;while(l<h){const m=(l+h)>>1;a[m][0]<t?l=m+1:h=m}return l};
const paid=(s,from,to)=>{const a=fund[s];let v=0;for(let i=lower(a,from);i<a.length&&a[i][0]<to;i++)v+=a[i][1];return v};
const syms=Object.keys(K).filter(s=>fund[s]&&hasSpot(s)),noFund=Object.keys(K).filter(s=>!fund[s]&&hasSpot(s));
const liquid=(s,T)=>{const k=K[s].k;let i=lower(k,T-D+1)-1;if(i<29||k[i][0]<T-2*D)return false;return med(k.slice(i-29,i+1).map(c=>c[5]))>=1e7};
const end=Math.max(...syms.map(s=>fund[s].at(-1)?.[0]||0));
let T=Date.UTC(2021,0,4)/1000,held=[];const weeks=[];
for(;T+W<=end;T+=W){
 const score={};for(const s of syms)if(liquid(s,T))score[s]=paid(s,T-W,T)*YEAR/W;
 const keep=held.filter(s=>score[s]>=0.05),exits=held.length-keep.length;
 const add=Object.keys(score).filter(s=>!keep.includes(s)&&score[s]>0.15).sort((a,b)=>score[b]-score[a]).slice(0,10-keep.length);
 held=[...keep,...add];
 const income=held.reduce((v,s)=>v+paid(s,T+1,T+W+1),0),pnl=(income-COST*(add.length+exits))/20;
 const ref=['BTCUSDT','ETHUSDT'].reduce((v,s)=>v+paid(s,T+1,T+W+1),0)/4; // reference: BTC and ETH hedged all the time, capital 2x each
 weeks.push({T,pnl,income:income/20,n:held.length,adds:add.length,ref});
}
const out=[],say=x=>{out.push(x);console.log(x)},iso=t=>new Date(t*1000).toISOString().slice(0,10),pct=v=>(100*v).toFixed(1)+'%';
const stat=(label,a)=>{const yrs=a.length*W/YEAR,sum=k=>a.reduce((v,w)=>v+w[k],0);say(`${label.padEnd(16)} net ${pct(sum('pnl')/yrs)}/yr on capital (funding ${pct(sum('income')/yrs)}), slots filled ${(sum('n')/a.length).toFixed(1)}/10, round trips ${(sum('adds')/yrs).toFixed(0)}/yr | BTC+ETH always hedged ${pct(sum('ref')/yrs)}/yr`)};
say(`coins with spot and funding history: ${syms.length} (spot coins lacking funding history: ${noFund.length}); weeks ${weeks.length}, ${iso(weeks[0].T)} to ${iso(weeks.at(-1).T)}`);
const years=[...new Set(weeks.map(w=>iso(w.T).slice(0,4)))];
for(const y of years)stat(y,weeks.filter(w=>iso(w.T).startsWith(y)));
stat('older half',weeks.slice(0,weeks.length>>1));stat('newer half',weeks.slice(weeks.length>>1));
const net=y=>{const a=weeks.filter(w=>iso(w.T).startsWith(y));return a.reduce((v,w)=>v+w.pnl,0)/(a.length*W/YEAR)};
const go=net('2025')>=0.06&&net('2026')>=0.06;
say(go?'\nGO: both 2025 and 2026 clear 6% a year on capital. Pre-register a full test with spot prices.':'\nSTOP: 2025 and 2026 do not both clear 6% a year on capital. Not built.');
fs.writeFileSync('research52-output.txt',out.join('\n')+'\n');
