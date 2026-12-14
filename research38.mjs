// research38: let the data propose a rule (asked 2026-12-07: "with all the available download chart data invent a new strategy").
// HOLDOUT locked before anything ran: nothing from 2026-09-01 on is read here. It is used once, on at most 3 rules, in research39.
// PRE-REGISTERED scan on 2022-01 .. 2026-08 (hourly candles, point-in-time top 30, delisted included):
//  13 features known at an hour's close x 4 holding times (1, 4, 24, 72 hours) = 52 tests, plus 24 hour-of-day tests.
//  Each test: long the 6 coins ranked highest on the feature, short the 6 lowest, entry next open, non-overlapping holds, funding counted, costs NOT counted here.
//  A feature SURVIVES only if |t| >= 3, the sign is the same in all five years, AND each position earns at least 0.30% before costs (round trip costs about 0.2%).
// About 51 variants were tried earlier in this project.
// Usage: node --max-old-space-size=8192 research38.mjs
import fs from 'node:fs';
import {member,fsum,ema,atr} from './research35.mjs';
export const H1=3600,CUT=Date.parse('2026-09-01')/1000,START=Date.parse('2022-01-01')/1000;
export const NAMES=['past 1h','past 4h','past 24h','past 3d','past 7d','stretch from EMA50 (ATRs)','volatility spike','volume spike','volume spike x direction','funding now','funding 3 days','place in 7d range','24h move beyond BTC'];

// one continuous hourly series per coin from the two downloads, cut at `end`
export function series(end){const out={};
 for(const f of['klines-1h-old.json','klines-1h-long.json',...(process.env.DELISTED?['delisted-1h.json']:[])]){const J=JSON.parse(fs.readFileSync(f));for(const [s,R] of Object.entries(J)){const m=out[s]??=new Map();for(const k of R)if(k[0]<end)m.set(k[0],k)}}
 for(const s of Object.keys(out))out[s]=[...out[s].values()].sort((a,b)=>a[0]-b[0]);return out}

const FR=JSON.parse(fs.readFileSync('funding-all.json'));
const lastFund=(s,t)=>{const r=FR[s]||[];let lo=0,hi=r.length;while(lo<hi){const m=(lo+hi)>>1;r[m][0]<=t?lo=m+1:hi=m}return lo?r[lo-1][1]:0};

// features at the close of candle i (null if any of the last 30 days is missing)
export function features(s,R,btcRet){const c=R.map(k=>k[4]),e=ema(c,50),A=atr(R),n=R.length;
 const q=[0],r2=[0];for(let i=0;i<n;i++){q.push(q[i]+R[i][5]*c[i]);const r=i?c[i]/c[i-1]-1:0;r2.push(r2[i]+r*r)}
 const sum=(a,i,w)=>a[i+1]-a[i+1-w];
 return i=>{const t=R[i][0];if(i<720||R[i-720][0]!==t-720*H1)return null;
  const ret=h=>c[i]/c[i-h]-1;let hi=-Infinity,lo=Infinity;for(let j=i-167;j<=i;j++){hi=Math.max(hi,R[j][2]);lo=Math.min(lo,R[j][3])}
  const volu=sum(q,i,24)/(sum(q,i,168)/7),b=btcRet.get(t);if(b===undefined)return null;
  return[ret(1),ret(4),ret(24),ret(72),ret(168),(c[i]-e[i])/A[i],Math.sqrt(sum(r2,i,24)/24)/Math.sqrt(sum(r2,i,720)/720),volu,Math.sign(ret(24))*volu,
   lastFund(s,t+H1),fsum(s,t+H1-3*86400,t+H1),hi>lo?(c[i]-lo)/(hi-lo):0.5,ret(24)-b]}}

// all coins in the top 30 at each hour: time -> [{s,f,y:{h:return}}]
export function panel(S,horizons,from,to){const btc=S.BTCUSDT,btcRet=new Map();for(let i=24;i<btc.length;i++)btcRet.set(btc[i][0],btc[i][4]/btc[i-24][4]-1);
 const end=Math.max(...Object.values(S).map(r=>r.length?r.at(-1)[0]:0)),P=new Map();
 for(const [s,R] of Object.entries(S)){if(R.length<800)continue;const F=features(s,R,btcRet),dead=R.at(-1)[0]<end-2*86400;
  for(let i=720;i<R.length-1;i++){const t=R[i][0];if(t<from||t>=to||R[i+1][0]!==t+H1||!member(s,t+H1))continue;const f=F(i);if(!f)continue;
   const y={},e=R[i+1][1],t0=t+H1;
   for(const h of horizons){const x=R[i+1+h];let px,tx;if(x&&x[0]===t0+h*H1){px=x[1];tx=x[0]}else if(dead&&i+1+h>=R.length){px=R.at(-1)[4];tx=R.at(-1)[0]+H1}else continue;
    y[h]=px/e-1-fsum(s,t0,tx)}
   if(!P.has(t))P.set(t,[]);P.get(t).push({s,f,y})}}
 return new Map([...P].sort((a,b)=>a[0]-b[0]))}

const stats=a=>{const m=a.reduce((x,v)=>x+v,0)/a.length,sd=Math.sqrt(a.reduce((x,v)=>x+(v-m)**2,0)/(a.length-1));return{m,t:m/sd*Math.sqrt(a.length),n:a.length}};

if(process.argv[1].endsWith('research38.mjs')){
 const HS=[1,4,24,72],S=series(CUT),P=panel(S,HS,START,CUT),out=[],say=x=>{out.push(x);console.log(x)};
 say(`hours ${P.size}, coin-hours ${[...P.values()].reduce((a,v)=>a+v.length,0)}; data before 2026-09-01 only`);
 say('\nfeature | hold | per position before costs | t | by year 2022..2026 (long-short spread %) | survives');
 const survivors=[];
 for(let k=0;k<NAMES.length;k++)for(const h of HS){const all=[],yr={};
  for(const [t,rows] of P){if((t+H1)%(h*H1))continue;const v=rows.filter(r=>r.y[h]!==undefined);if(v.length<20)continue;v.sort((a,b)=>a.f[k]-b.f[k]);
   let sp=0;for(let j=0;j<6;j++)sp+=(v[v.length-1-j].y[h]-v[j].y[h])/6;all.push(sp);(yr[new Date(t*1000).getUTCFullYear()]??=[]).push(sp)}
  const {m,t}=stats(all),ys=Object.values(yr).map(a=>stats(a).m),same=ys.length===5&&ys.every(x=>Math.sign(x)===Math.sign(m)),ok=Math.abs(t)>=3&&same&&Math.abs(m)/2>=0.003;
  if(ok)survivors.push(`${NAMES[k]} @${h}h (${m>0?'buy high':'buy low'})`);
  say(`${NAMES[k].padEnd(26)}| ${String(h).padStart(2)}h | ${(50*m).toFixed(3).padStart(7)}% | ${t.toFixed(1).padStart(5)} | ${ys.map(x=>(100*x).toFixed(2)).join(' ')}${same?' (same sign)':''}${ok?'  SURVIVES':''}`)}
 say('\nhour of day (UTC entry), average top-30 coin over the next hour, before costs');
 const hod={};for(const [t,rows] of P){const v=rows.filter(r=>r.y[1]!==undefined);if(v.length<20)continue;const h=((t+H1)/H1)%24;(hod[h]??=[]).push(v.reduce((a,r)=>a+r.y[1],0)/v.length)}
 say(Object.entries(hod).map(([h,a])=>{const x=stats(a);return`${h}h ${(100*x.m).toFixed(3)}% t=${x.t.toFixed(1)}`}).join(' | '));
 say(`\nSURVIVORS: ${survivors.join('; ')||'none'}`);
 fs.writeFileSync('research38-output.txt',out.join('\n'))}
