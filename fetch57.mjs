// 1h candles for research57: ranks 31 to 100 from 2022 and the top 30 of June 2020 to 2021, each month with the month before (warm-up) and after (48-hour exits), removed coins included.
// Source: data.binance.vision monthly files. Output: k1h/<SYMBOL>.bin, Float64 rows of [time s, open, high, low, close, quote volume]. Usage: node fetch57.mjs
import fs from 'node:fs';
import {unzip} from './fetch43.mjs';
import {ranks} from './research57.mjs';
const BASE='https://data.binance.vision/data/futures/um/monthly/klines/',LAST=2026*12+10,sec=v=>Math.floor((+v>1e14?+v/1000:+v)/1000),want=new Map();
for(const [m,r] of ranks())for(const [s,n] of r)if(m>=2022*12?n>30&&n<=100:n<=30)for(const q of[m-1,m,m+1])if(q<=LAST)(want.get(s)||want.set(s,new Set).get(s)).add(q);
async function get(u){for(let i=0;;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(40000)});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);return Buffer.from(await r.arrayBuffer())}catch(e){if(i===4)throw new Error(e.message+' '+u);await new Promise(o=>setTimeout(o,2000*(i+1)))}}}
fs.mkdirSync('k1h',{recursive:true});const plan=[...want].filter(([s])=>!fs.existsSync(`k1h/${s}.bin`));let next=0,done=0,missing=0;
console.log('coins',plan.length,'files',plan.reduce((a,p)=>a+p[1].size,0));
await Promise.all(Array.from({length:8},async()=>{while(next<plan.length){const [s,ms]=plan[next++],rows=[];
 await Promise.all([...ms].map(async m=>{const mo=`${m/12|0}-${String(m%12+1).padStart(2,'0')}`,b=await get(`${BASE}${encodeURIComponent(s)}/1h/${encodeURIComponent(s)}-1h-${mo}.zip`);if(!b){missing++;return}for(const l of unzip(b).trim().split(/\r?\n/)){const f=l.split(',');if(/^\d/.test(f[0]))rows.push([sec(f[0]),+f[1],+f[2],+f[3],+f[4],+f[7]])}}));
 rows.sort((a,b)=>a[0]-b[0]);const u=rows.filter((r,i)=>!i||r[0]!==rows[i-1][0]);while(u.length&&!u.at(-1)[5])u.pop(); // a halted contract leaves flat candles behind
 fs.writeFileSync(`k1h/${s}.bin`,Buffer.from(new Float64Array(u.flat()).buffer));if(++done%50===0)console.log('done',done,'missing files',missing)}}));
console.log('finished',done,'missing files',missing);
