// Daily candles and funding for USDT perps that are no longer in Binance's symbol list (so the other fetchers never saw them),
// from data.binance.vision. Stock, commodity and index perps are skipped: only symbols with candles before 2025 are kept.
// Output delisted-1d.json (same shape as klines-1d-all.json) and delisted-funding.json (same shape as funding-all.json).
import fs from 'node:fs';
import {unzip} from './fetch43.mjs';
const S3='https://s3-ap-northeast-1.amazonaws.com/data.binance.vision',BASE='https://data.binance.vision/',INDEX=/^(BTCDOM|DEFI|FOOTBALL|BLUEBIRD)USDT$/;
const get=async u=>{for(let i=0;;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(r.status);return r}catch(e){if(i===4)throw new Error(e.message+' '+u);await new Promise(o=>setTimeout(o,1500*(i+1)))}}};
async function list(prefix,delim){let marker='',out=[];for(;;){const x=await(await get(`${S3}?${delim?'delimiter=/&':''}prefix=${prefix}${marker?'&marker='+encodeURIComponent(marker):''}`)).text();
 out.push(...[...x.matchAll(delim?/<Prefix>([^<]+)\/<\/Prefix>/g:/<Key>([^<]+\.zip)<\/Key>/g)].map(m=>m[1]));const n=x.match(/<NextMarker>([^<]+)<\/NextMarker>/)||(x.includes('<IsTruncated>true')&&[0,[...x.matchAll(/<Key>([^<]+)<\/Key>/g)].at(-1)?.[1]]);if(!n||!n[1])return out;marker=n[1]}}
const pool=async(items,f)=>{let next=0;await Promise.all(Array.from({length:12},async()=>{while(next<items.length){const i=next++;await f(items[i])}}))};
const rows=async key=>unzip(Buffer.from(await(await get(BASE+key)).arrayBuffer())).trim().split(/\r?\n/).map(l=>l.split(',')).filter(f=>/^\d/.test(f[0]));
const sec=v=>Math.floor((+v>1e14?+v/1000:+v)/1000); // millisecond or microsecond stamps

const all=(await list('data/futures/um/monthly/klines/',true)).map(p=>p.split('/').pop()).filter(s=>/USDT$/.test(s));
const have=JSON.parse(fs.readFileSync('klines-1d-all.json'));
const miss=all.filter(s=>!have[s]&&!INDEX.test(s));
const K={},F={};
for(const s of miss){const keys=await list(`data/futures/um/monthly/klines/${s}/1d/`);const month=k=>k.match(/(\d{4}-\d{2})\.zip$/)?.[1];
 if(!keys.length||month(keys[0])>='2025-01')continue;
 const k=[];await pool(keys,async key=>{for(const f of await rows(key))k.push([sec(f[0]),+f[1],+f[2],+f[3],+f[4],Math.round(+f[7])])});k.sort((a,b)=>a[0]-b[0]);
 // drop the flat zero-volume days a halted contract leaves behind
 while(k.length&&!k.at(-1)[5])k.pop();if(!k.length)continue;K[s]={on:k[0][0],k};
 const fr=[];await pool(await list(`data/futures/um/monthly/fundingRate/${s}/`),async key=>{for(const f of await rows(key))fr.push([sec(f[0]),+f.at(-1)])});F[s]=fr.sort((a,b)=>a[0]-b[0]);
 console.log(s,new Date(k[0][0]*1000).toISOString().slice(0,10),'to',new Date(k.at(-1)[0]*1000).toISOString().slice(0,10),k.length,'days',fr.length,'funding rows')}
fs.writeFileSync('delisted-1d.json',JSON.stringify(K));fs.writeFileSync('delisted-funding.json',JSON.stringify(F));
console.log('missing symbols',miss.length,'kept (traded before 2025)',Object.keys(K).length);
// hourly candles for the same coins, in the shape of klines-1h-*.json (base volume), from 2021-12 as in those files
const H={};for(const s of Object.keys(K)){if(s==='USDCUSDT')continue;const h=[];await pool((await list("data/futures/um/monthly/klines/"+s+"/1h/")).filter(k=>k.match(/(\d{4}-\d{2})\.zip$/)?.[1]>='2021-12'),async key=>{for(const f of await rows(key))h.push([sec(f[0]),+f[1],+f[2],+f[3],+f[4],+f[5]])});h.sort((a,b)=>a[0]-b[0]);while(h.length&&!h.at(-1)[5])h.pop();if(h.length)H[s]=h}
fs.writeFileSync('delisted-1h.json',JSON.stringify(H));console.log('hourly for',Object.keys(H).length,'coins');
