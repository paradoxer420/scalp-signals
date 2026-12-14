// research55: survivorship check of the carry basket (research47 S1, hold 14d), written 2026-12-14 before the rerun. NOT a new variant.
// The price files miss coins that left Binance's symbol list (LUNA among them). Same rule, universe and costs, run twice: the old files,
// and the old files plus delisted-1d.json / delisted-funding.json (node fetch-delisted.mjs). USDC is a stablecoin and stays out.
// A coin that stops trading is settled at its last candle's open. Usage: node --max-old-space-size=8192 research55.mjs
import fs from 'node:fs';
import {legs} from './research46.mjs';
const DAY=86400,T=d=>Date.parse(d)/1000,iso=t=>new Date(t*1000).toISOString().slice(0,10),CUT=T('2025-12-01'),START=T('2021-03-01');
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=1)=>(100*v).toFixed(d)+'%';
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(a.length-1))};
const median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const read=f=>JSON.parse(fs.readFileSync(f));
const M0=read('klines-1d-all.json'),F0=read('funding-all.json'),MD=read('delisted-1d.json'),FD=read('delisted-funding.json');
delete MD.USDCUSDT;

function study(M,FR,atClose){
 const C={};for(const [s,v] of Object.entries(M)){if(/^(XAUT|PAXG)USDT$/.test(s)||v.k.length<60)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
 const F={};for(const [s,r] of Object.entries(FR)){const t=r.map(x=>x[0]),cum=[0],d=new Map();for(const x of r){cum.push(cum.at(-1)+x[1]);const k=Math.floor(x[0]/DAY)*DAY;d.set(k,(d.get(k)||0)+x[1])}F[s]={t,cum,d}}
 const fsum=(s,a,b)=>{const c=F[s];if(!c)return 0;const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
 const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY,openAt=(s,t)=>{const x=C[s],i=x.at.get(t);return i===undefined?null:x.k[i][1]},closeAt=(s,t)=>{const x=C[s],i=x.at.get(t);return i===undefined?null:x.k[i][4]};
 const uni=new Map();for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const a=[];
  for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
  uni.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).slice(0,30).map(p=>p[1]))}
 const uniAt=t=>{const d=new Date(t*1000);return uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[]};
 const sig=(s,t)=>{const x=C[s],i=x.at.get(t-DAY);if(i===undefined||i<40)return null;const K=x.k;if(K[i-35][0]!==t-36*DAY)return null;const r=[];for(let j=i-29;j<=i;j++)r.push(K[j][4]/K[j-1][4]-1);
  const c=F[s];if(!c)return null;const f=[];for(let j=1;j<=90;j++){const v=c.d.get(t-j*DAY);if(v===undefined)return null;f.push(v)}return sd(r)>0&&sd(f)>0?-mean(f.slice(0,7)):null};
 const daily=new Map(),cohorts=[];
 for(let t=START;t<=last;t+=DAY){const items=[];for(const s of uniAt(t)){const v=sig(s,t),e=openAt(s,t);if(v!==null&&e)items.push({s,v,e})}
  if(items.length<20)continue;const L=legs(items,1);if(!L)continue;const n=Math.min(14,Math.floor((last-t)/DAY)+1);
  const path=(q,g)=>{let px=q.e;const r=[];for(let d=0;d<n;d++){const day=t+d*DAY,o=openAt(q.s,day+DAY)??(atClose?closeAt(q.s,day):null)??px;r.push(g*((o-px)/q.e-fsum(q.s,day,day+DAY)));px=o}return r};
  const lp=L.long.map(q=>path(q,1)),sp=L.short.map(q=>path(q,-1));let total=0;
  for(let d=0;d<n;d++){const v=mean(lp.map(p=>p[d]))+mean(sp.map(p=>p[d])),day=t+d*DAY;total+=v;daily.set(day,(daily.get(day)||0)+(v-((d===0?1:0)+(d===13?1:0))*0.002)/14)}
  const legsOf=[...L.long.map((q,k)=>({s:q.s,side:'long',r:lp[k].reduce((p,v)=>p+v,0)})),...L.short.map((q,k)=>({s:q.s,side:'short',r:sp[k].reduce((p,v)=>p+v,0)}))];
  cohorts.push({t,n,net:total-0.004,legs:legsOf,per:L.long.length})}
 return{daily,cohorts,uni}}

const nwT=(a,L=14)=>{const m=mean(a),e=a.map(v=>v-m),n=a.length;let S=e.reduce((p,v)=>p+v*v,0);for(let l=1;l<=L;l++){let c=0;for(let i=l;i<n;i++)c+=e[i]*e[i-l];S+=2*(1-l/(L+1))*c}return m/Math.sqrt(S)*n};
const worstDrop=a=>{let eq=1,pk=1,w=0;for(const v of a){eq*=1+v;pk=Math.max(pk,eq);w=Math.min(w,eq/pk-1)}return w};
const report=(name,R)=>{say(`\n${name}: ${R.cohorts.length} baskets`);
 say(`  baskets that lost money: ${pct(R.cohorts.filter(c=>c.net<0).length/R.cohorts.length,0)}`);
 for(const [label,f] of[['development 2021-03 to 2025-11',d=>d<CUT],['holdout 2025-12 on',d=>d>=CUT],['all',()=>true]]){const d=[...R.daily.keys()].filter(f).sort((a,b)=>a-b),r=d.map(x=>R.daily.get(x));
  say(`  ${label.padEnd(32)} ${pct(365*mean(r))}/yr, Sharpe ${(mean(r)/sd(r)*Math.sqrt(365)).toFixed(2)}, t ${nwT(r).toFixed(2)}, worst drop ${pct(worstDrop(r))}`)}
 const worst=[...R.cohorts].sort((a,b)=>a.net-b.net).slice(0,5);
 for(const c of worst){const w=[...c.legs].sort((a,b)=>a.r-b.r)[0];say(`  worst basket ${iso(c.t)}: net ${pct(c.net)} of one side (${w.side} ${w.s} ${pct(w.r)})`)}};
const base=study(M0,F0),full=study({...MD,...M0},{...FD,...F0});
const added=Object.keys(MD).filter(s=>[...full.uni.values()].some(a=>a.includes(s)));
say(`delisted coins added: ${Object.keys(MD).length}; of them in a monthly top 30 at some point: ${added.length} (${added.join(' ')})`);
report('OLD FILES (as published)',base);report('WITH THE DELISTED COINS',full);
// added after review: a coin that vanishes is closed at its last candle's close, so its final day is counted
report('WITH THE DELISTED COINS, closed at the last close',study({...MD,...M0},{...FD,...F0},true));
for(const s of added){const hit=full.cohorts.filter(c=>c.legs.some(l=>l.s===s));if(!hit.length)continue;const L=hit.flatMap(c=>c.legs.filter(l=>l.s===s).map(l=>({...l,c})));
 const sum=L.reduce((p,l)=>p+l.r/l.c.per,0)/14,w=L.sort((a,b)=>a.r-b.r)[0];say(`  ${s.padEnd(12)} in ${hit.length} baskets (${L.filter(l=>l.side==='long').length} long, ${L.filter(l=>l.side==='short').length} short), added ${pct(sum)} to the book in total, worst leg ${w.side} ${pct(w.r)} from ${iso(w.c.t)}`)}
fs.writeFileSync('research55-output.txt',out.join('\n'));
