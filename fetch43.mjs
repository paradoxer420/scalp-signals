// fetch43: Binance's own archive of big-trader positions (data.binance.vision, daily "metrics" zips), approved 2026-12-08, ~600 MB.
// Only the months a coin was in the point-in-time top 30 (plus 20 days of warm-up). Zips are read in memory, never written to disk.
// Output metrics-1h.jsonl: one line per coin {s, rows:[[hourOpen(s), openInterest(coins), topTraderPositionRatio, allAccountsRatio]]}.
// The value kept for an hour is the last 5-minute snapshot taken at least 5 minutes before that hour closes. Resumes if interrupted.
// Usage: node fetch43.mjs        node fetch43.mjs sample   (print one file's first lines)
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert';
const BASE='https://data.binance.vision/data/futures/um/daily/metrics/',DAY=86400,OUT='metrics-1h.jsonl';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// first file inside a zip, found through the central directory
export function unzip(b,max=5e6){let e=b.length-22;while(e>=0&&b.readUInt32LE(e)!==0x06054b50)e--;assert(e>=0,'not a zip');
 const c=b.readUInt32LE(e+16);assert.equal(b.readUInt32LE(c),0x02014b50,'bad directory');
 const method=b.readUInt16LE(c+10),size=b.readUInt32LE(c+20),l=b.readUInt32LE(c+42),at=l+30+b.readUInt16LE(l+26)+b.readUInt16LE(l+28),data=b.subarray(at,at+size);
 return(method===8?zlib.inflateRawSync(data,{maxOutputLength:max}):data).toString('utf8')}
// csv text -> [[hourOpen, oi, top, crowd]]
export function hourly(csv){const L=csv.trim().split(/\r?\n/),head=L[0].split(','),col=n=>{const i=head.indexOf(n);assert(i>=0,'missing column '+n);return i};
 const T=col('create_time'),O=col('sum_open_interest'),P=col('sum_toptrader_long_short_ratio'),C=col('count_long_short_ratio'),m=new Map();
 for(const line of L.slice(1)){const f=line.split(','),t=Date.parse(f[T].replace(' ','T')+'Z')/1000,h=t-t%3600;if(!(t-h<=3300))continue;
  const v=[+f[O],+f[P],+f[C]];if(v.every(x=>x>0))if(!m.has(h)||m.get(h)[0]<t)m.set(h,[t,...v])}
 return[...m].map(([h,[,...v]])=>[h,...v]).sort((a,b)=>a[0]-b[0])}

async function get(s,d){const url=`${BASE}${s}/${s}-metrics-${d}.zip`;
 for(let i=0;i<5;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);return hourly(unzip(Buffer.from(await r.arrayBuffer())))}catch(e){if(i===4){console.log('FAILED',s,d,e.message);return false}await sleep(2000*(i+1))}}}

if(process.argv[1].endsWith('fetch43.mjs')){
 if(process.argv[2]==='sample'){const r=await fetch(BASE+'BTCUSDT/BTCUSDT-metrics-2023-06-15.zip'),csv=unzip(Buffer.from(await r.arrayBuffer()));console.log(csv.split('\n').slice(0,4).join('\n'));console.log(hourly(csv).slice(0,3));process.exit(0)}
 const {member}=await import('./research35.mjs');
 const D=JSON.parse(fs.readFileSync('klines-1d-all.json')),START=Date.parse('2021-12-01')/1000,END=Math.floor(Date.now()/1000/DAY)*DAY;
 const plan=[];for(const s of Object.keys(D)){if(!/^[A-Z0-9]+USDT$/.test(s))continue;const days=[];
  for(let t=START;t<END;t+=DAY)if(member(s,t)||member(s,t+20*DAY))days.push(new Date(t*1000).toISOString().slice(0,10));
  if(days.length)plan.push([s,days])}
 const done=new Set(fs.existsSync(OUT)?fs.readFileSync(OUT,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l).s):[]);
 const total=plan.reduce((a,p)=>a+p[1].length,0);console.log('coins',plan.length,'files',total,'already done coins',done.size);
 let got=0,missing=0,failed=0,n=0;
 for(const [s,days] of plan){if(done.has(s))continue;const rows=[];let next=0,bad=0;
  await Promise.all(Array.from({length:16},async()=>{while(next<days.length){const r=await get(s,days[next++]);if(r===null)missing++;else if(r===false){failed++;bad++}else{got++;rows.push(...r)}}}));
  if(!bad)fs.appendFileSync(OUT,JSON.stringify({s,rows:rows.sort((a,b)=>a[0]-b[0])})+'\n'); // a coin with a failed day is fetched again next run
  if(++n%10===0)console.log(`coins ${n+done.size}/${plan.length} files ok ${got} missing ${missing} failed ${failed}`)}
 console.log(`FINISHED files ok ${got} missing ${missing} failed ${failed}`)}
