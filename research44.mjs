// research44: the published "ensemble trend" (Zarattini, Pagani, Barbon 2025, "Catching Crypto Trends"), asked 2026-12-08 ("research research research").
// PRE-REGISTERED before it ran. Nothing is changed after the results.
//  Rules as in the paper: for n = 5,10,20,30,60,90,150,250,360 days, buy when the close is the highest close of n days; trailing stop = the channel
//  middle, only ever raised; out on a close at or below it. Size per sub-model = 25% / 90-day yearly volatility, at most 200%; the coin's size is the
//  average of the nine. Resize for volatility only when it moves 20%+. Each month the 20 coins with the highest median 30-day dollar volume
//  ($2M+, listed 365+ days; out early if volume < $1M or the median daily move < 0.5%), 1/20 of capital each.
//  Differences from the paper: Binance perpetuals (delisted included, so funding is paid), data 2021-01 on, costs 0.15% of every size change (paper 0.10%).
//  VARIANTS (2): A = the paper, long only. B = our addition, the same mirrored to shorts too.
//  PASS = after costs and funding: positive in BOTH halves (split 2022-10-01) AND positive after the paper's data ends (2025-03-20 on)
//   AND all three still true with 0.25% costs. About 5,600 configurations were tried before in this project.
// Usage: node research44.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import {fsum} from './research35.mjs';
export const N=[5,10,20,30,60,90,150,250,360];
const DAY=86400,T=d=>Date.parse(d)/1000;

// position (0/1, or -1 when short=true) of one lookback after each close. Uses only closes up to that day.
export function channel(c,n,short){const out=new Array(c.length).fill(0);let pos=0,stop=0;
 for(let i=n-1;i<c.length;i++){let hi=-Infinity,lo=Infinity;for(let k=i-n+1;k<=i;k++){if(c[k]>hi)hi=c[k];if(c[k]<lo)lo=c[k]}const mid=(hi+lo)/2;
  if(pos===1&&c[i]<=stop)pos=0;else if(pos===-1&&c[i]>=stop)pos=0;
  else if(pos===1)stop=Math.max(stop,mid);else if(pos===-1)stop=Math.min(stop,mid);
  if(pos===0&&hi>lo){if(c[i]===hi){pos=1;stop=mid}else if(short&&c[i]===lo){pos=-1;stop=mid}}
  out[i]=pos}
 return out}
// per day: [wanted size, which sub-models are in]
export function weights(c,short){const P=N.map(n=>channel(c,n,short)),r=c.map((x,i)=>i?x/c[i-1]-1:0);
 return c.map((x,i)=>{if(i<90)return[0,''];let m=0;for(let k=i-89;k<=i;k++)m+=r[k];m/=90;let v=0;for(let k=i-89;k<=i;k++)v+=(r[k]-m)**2;
  const sd=Math.sqrt(v/89*365),size=sd>0?Math.min(0.25/sd,2):0;let sum=0,mask='';for(const p of P){sum+=p[i];mask+=p[i]}return[size*sum/N.length,mask,sd]})}
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};

// self-check: a rise then a fall; and no look-ahead (cutting the future changes nothing earlier)
{const c=[...Array.from({length:30},(_,i)=>100+i),...Array.from({length:30},(_,i)=>129-2*i)],p=channel(c,10);
 assert(p[20]===1&&p[59]===0&&p.indexOf(0,10)>30,'long in the rise, out in the fall');
 const long=Array.from({length:500},(_,i)=>100+10*Math.sin(i/17)+i/20);assert.deepEqual(weights(long.slice(0,420),true),weights(long,true).slice(0,420))}

if(process.argv[1].endsWith('research44.mjs')){
 const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),GOLD=/^(XAUT|PAXG)USDT$/,START=T('2021-01-01'),HALF=T('2022-10-01'),AFTER=T('2025-03-20');
 const C={};for(const [s,v] of Object.entries(M)){if(GOLD.test(s))continue;const k=v.k;if(k.length<120)continue;C[s]={on:v.on,k,at:new Map(k.map((x,i)=>[x[0],i]))}}
 const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY; // the newest day may be unfinished
 const out=[],say=v=>{out.push(v);console.log(v)};
 // monthly universe
 const uni=new Map();for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const a=[];
  for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<365*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
  uni.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).slice(0,20).map(p=>p[1]))}
 const members=new Set([...uni.values()].flat());
 for(const short of[false,true]){
  const W={};for(const s of members)W[s]=weights(C[s].k.map(k=>k[4]),short);
  for(const cost of[0.0015,0.0025]){
   const held=new Map(),days=[],parts=[];let trades=0;
   // contribution of each side and of the calm/middle/jumpy third of that day's coins (project rule 3)
   let part;const book=(w,tier,v)=>{part[w>0?0:1]+=v/20;part[2+tier]+=v/20};
   for(let t=START;t<last;t+=DAY){const d=new Date(t*1000),list=uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[];let ret=0,turn=0;part=[0,0,0,0,0];
    // 1) decide at the close of day t
    const want=new Map();
    for(const s of list){const x=C[s],i=x.at.get(t);if(i===undefined||i<90)continue;const K=x.k;
     const win=K.slice(i-29,i+1);if(median(win.map(k=>k[5]))<1e6||median(win.map((k,j)=>Math.abs(k[4]/K[i-29+j-1][4]-1)))<0.005)continue;want.set(s,W[s][i])}
    const sds=[...want.values()].map(q=>q[2]).sort((a,b)=>a-b),tierOf=v=>v<sds[sds.length/3|0]?0:v<sds[2*sds.length/3|0]?1:2;
    for(const s of new Set([...held.keys(),...want.keys()])){const old=held.get(s)||{w:0,mask:''},q=want.get(s);let w=old.w,mask=old.mask;
     if(!q){w=0;mask=''}else if(q[1]!==old.mask||Math.abs(q[0]-old.w)>0.2*Math.abs(old.w)){w=q[0];mask=q[1]}
     turn+=Math.abs(w-old.w);const tier=q?tierOf(q[2]):old.tier??1;
     if(old.w*w<0){book(old.w,tier,-Math.abs(old.w)*cost);book(w,tier,-Math.abs(w)*cost)}else if(w!==old.w)book(w||old.w,tier,-Math.abs(w-old.w)*cost);
     if(old.w===0&&w!==0)trades++;
     w===0&&!q?held.delete(s):held.set(s,{w,mask,tier})}
    // 2) earn from that close to the next one
    for(const [s,h] of held){if(!h.w)continue;const x=C[s],i=x.at.get(t),next=i===undefined?undefined:x.k[i+1];
     if(!next||next[0]!==t+DAY){turn+=Math.abs(h.w);book(h.w,h.tier,-Math.abs(h.w)*cost);held.delete(s);continue} // delisted: closed at the last price
     const gain=h.w*(next[4]/x.k[i][4]-1)-h.w*fsum(s,t+DAY,t+2*DAY);ret+=gain;book(h.w,h.tier,gain)}
    days.push([t+DAY,(ret-turn*cost)/20]);parts.push([t+DAY,...part]);
    assert(Math.abs(part[0]+part[1]-(ret-turn*cost)/20)<1e-9&&Math.abs(part[2]+part[3]+part[4]-(ret-turn*cost)/20)<1e-9,'the split must add up')}
   const stat=a=>{if(a.length<30)return null;let eq=1,peak=1,dd=0,m=0;for(const [,r] of a){eq*=1+r;peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak);m+=r}m/=a.length;let v=0;for(const [,r] of a)v+=(r-m)**2;const sd=Math.sqrt(v/(a.length-1));
    return{total:eq-1,cagr:Math.pow(eq,365/a.length)-1,vol:sd*Math.sqrt(365),sharpe:m/sd*Math.sqrt(365),dd}};
   const f=s=>s?`per year ${(100*s.cagr).toFixed(1)}%  swings ${(100*s.vol).toFixed(0)}%  Sharpe ${s.sharpe.toFixed(2)}  worst drop ${(100*s.dd).toFixed(0)}%`:'-';
   const all=stat(days),a=stat(days.filter(x=>x[0]<HALF)),b=stat(days.filter(x=>x[0]>=HALF)),after=stat(days.filter(x=>x[0]>=AFTER));
   say(`\n=== ${short?'B long and short':'A long only (the paper)'}, cost ${(100*cost).toFixed(2)}% : ${a.total>0&&b.total>0&&after.total>0?'all three periods positive':'a period lost'} ===`);
   say(`all 2021 on        ${f(all)}  (${trades} positions opened)`);say(`before Oct 2022    ${f(a)}`);say(`Oct 2022 on        ${f(b)}`);say(`after paper's data ${f(after)}`);
   const yr={};for(const x of days)(yr[new Date(x[0]*1000).getUTCFullYear()]??=[]).push(x);
   const per=(from,to,j)=>{const a=parts.filter(p=>p[0]>=from&&p[0]<to);return(100*365*a.reduce((q,p)=>q+p[j],0)/a.length).toFixed(1)+'%'};
   for(const [name,from,to] of[['all',START,Infinity],['before Oct 2022',START,HALF],['Oct 2022 on',HALF,Infinity],['after the paper',AFTER,Infinity]])
    say(`  split, ${name.padEnd(16)} longs ${per(from,to,1)} shorts ${per(from,to,2)} | calm coins ${per(from,to,3)} middle ${per(from,to,4)} jumpy ${per(from,to,5)}  (per year)`);
   say('by year: '+Object.entries(yr).map(([y,v])=>`${y} ${(100*stat(v)?.total).toFixed(0)}%`).join(' | '))}}
 const btc=C.BTCUSDT.k.filter(k=>k[0]>=START&&k[0]<=last),after=btc.filter(k=>k[0]>=AFTER);
 let peak=0,dd=0;for(const k of btc){peak=Math.max(peak,k[4]);dd=Math.max(dd,1-k[4]/peak)}
 say(`\nfor comparison, just holding BTC: per year ${(100*(Math.pow(btc.at(-1)[4]/btc[0][4],365/btc.length)-1)).toFixed(1)}%, worst drop ${(100*dd).toFixed(0)}%; since 2025-03-20 ${(100*(after.at(-1)[4]/after[0][4]-1)).toFixed(0)}%`);
 say(`coins ever in the top 20: ${members.size}; data to ${new Date(last*1000).toISOString().slice(0,10)}`);
 fs.writeFileSync('research44-output.txt',out.join('\n'))}
