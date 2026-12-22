// 15-minute candles, 2022 to now, for every coin in the months it was in the top 30 (plus the month before, for warm-up), removed coins included.
// Source: data.binance.vision monthly files; the current month comes from the public API. Output: k15/<SYMBOL>.bin, Float64 rows of [time s, open, high, low, close, quote volume].
// Usage: DELISTED=1 node --max-old-space-size=8192 fetch56.mjs
import fs from 'node:fs';
import {unzip} from './fetch43.mjs';
import {member} from './research35.mjs';
const BASE='https://data.binance.vision/data/futures/um/monthly/klines/',syms=[...new Set(['klines-1d-all.json','delisted-1d.json'].flatMap(f=>Object.keys(JSON.parse(fs.readFileSync(f)))))].filter(s=>s!=='USDCUSDT');
const sec=v=>Math.floor((+v>1e14?+v/1000:+v)/1000),row=f=>[sec(f[0]),+f[1],+f[2],+f[3],+f[4],+f[7]];
const now=new Date(),CUR=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)/1000,months=[];for(let y=2022,m=0;;m++){const t=Date.UTC(y,m,1)/1000;if(t>CUR)break;months.push(t)}
async function get(u){for(let i=0;;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(40000)});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);return r}catch(e){if(i===4)throw new Error(e.message+' '+u);await new Promise(o=>setTimeout(o,2000*(i+1)))}}}
fs.mkdirSync('k15',{recursive:true});
const plan=[];for(const s of syms){const want=new Set();months.forEach((t,i)=>{if(member(s,t)){want.add(t);if(i)want.add(months[i-1])}});if(want.size&&!fs.existsSync(`k15/${s}.bin`))plan.push([s,[...want].sort((a,b)=>a-b)])}
console.log('coins',plan.length,'files',plan.reduce((a,p)=>a+p[1].length,0));
let n=0,missing=0;for(const [s,ms] of plan){const rows=[];let next=0;
 await Promise.all(Array.from({length:12},async()=>{while(next<ms.length){const t=ms[next++],mo=new Date(t*1000).toISOString().slice(0,7);
  if(t===CUR){let from=t*1000;for(;;){const r=await get(`https://fapi.binance.com/fapi/v1/klines?symbol=${s}&interval=15m&startTime=${from}&limit=1500`);const j=r?await r.json():[];for(const k of j)if(k[6]<Date.now())rows.push(row(k));if(j.length<1500)break;from=j.at(-1)[0]+9e5}continue}
  const r=await get(`${BASE}${s}/15m/${s}-15m-${mo}.zip`);if(!r){missing++;continue}
  for(const l of unzip(Buffer.from(await r.arrayBuffer())).trim().split(/\r?\n/)){const f=l.split(',');if(/^\d/.test(f[0]))rows.push(row(f))}}}));
 rows.sort((a,b)=>a[0]-b[0]);const u=rows.filter((r,i)=>!i||r[0]!==rows[i-1][0]);while(u.length&&!u.at(-1)[5])u.pop(); // a halted contract leaves flat candles behind
 fs.writeFileSync(`k15/${s}.bin`,Buffer.from(new Float64Array(u.flat()).buffer));if(++n%25===0)console.log('done',n,'missing files',missing)}
console.log('finished',n,'missing files',missing);
