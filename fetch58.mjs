// 1-minute candles for research58: six coins, USDT perps 2021 to 2023 and USDC perps 2024-01 to 2026-11. Source: data.binance.vision monthly files.
// Output: k1m/<SYMBOL>.bin, Float32 [open, high, low, close] for every minute from the symbol's first month (NaN where no candle exists); k1m/index.json has the start of each file. Usage: node fetch58.mjs
import fs from 'node:fs';
import {unzip} from './fetch43.mjs';
const BASE='https://data.binance.vision/data/futures/um/monthly/klines/',COINS=['BTC','ETH','SOL','XRP','BNB','DOGE'],mon=(a,b)=>{const o=[];for(let m=a;m<=b;m++)o.push(m);return o};
async function get(u){for(let i=0;;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(60000)});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);return Buffer.from(await r.arrayBuffer())}catch(e){if(i===4)throw new Error(e.message+' '+u);await new Promise(o=>setTimeout(o,2000*(i+1)))}}}
fs.mkdirSync('k1m',{recursive:true});const index=fs.existsSync('k1m/index.json')?JSON.parse(fs.readFileSync('k1m/index.json')):{};
for(const [q,a,b] of [['USDT',2021*12,2023*12+11],['USDC',2024*12,2026*12+10]])for(const c of COINS){const s=c+q;if(index[s])continue;
 const t0=Date.UTC(a/12|0,a%12,1)/1000,t1=Date.UTC((b+1)/12|0,(b+1)%12,1)/1000,out=new Float32Array((t1-t0)/60*4).fill(NaN),ms=mon(a,b);let next=0,missing=0;
 await Promise.all(Array.from({length:8},async()=>{while(next<ms.length){const m=ms[next++],mo=`${m/12|0}-${String(m%12+1).padStart(2,'0')}`,z=await get(`${BASE}${s}/1m/${s}-1m-${mo}.zip`);if(!z){missing++;continue}
  for(const l of unzip(z,3e7).trim().split('\n')){const f=l.split(',');if(!/^\d/.test(f[0]))continue;const t=+f[0]>1e14?+f[0]/1e6:+f[0]/1e3,i=Math.round((t-t0)/60)*4;if(i>=0&&i<out.length)for(let k=0;k<4;k++)out[i+k]=+f[k+1]}}}));
 fs.writeFileSync(`k1m/${s}.bin`,Buffer.from(out.buffer));index[s]={t0,months:ms.length,missing};fs.writeFileSync('k1m/index.json',JSON.stringify(index));console.log(s,'done, missing months',missing)}
console.log('finished');
