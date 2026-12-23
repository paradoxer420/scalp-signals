// How much could really be traded? Order-book depth (Binance archive, bookDepth, snapshots every ~30 s) for each research61 V1 trade: dollars waiting within 0.2% of the price on the side the trade needs,
// middle snapshot of the entry window (19:46-19:55 New York) and of the exit window (21:00-21:09). A check on the result, not a rule. Usage: node fetch61depth.mjs <trades json>  -> k61/depth.json {"weekend|symbol": [entry $, exit $]}
import fs from 'node:fs';
import {unzip} from './fetch43.mjs';
const T=JSON.parse(fs.readFileSync(process.argv[2])),day=t=>new Date(t*1e3).toISOString().slice(0,10),mem={},O={};
const file=(s,d)=>mem[s+d]??=(async()=>{for(let i=0;;i++){try{const r=await fetch(`https://data.binance.vision/data/futures/um/daily/bookDepth/${s}/${s}-bookDepth-${d}.zip`,{signal:AbortSignal.timeout(40000)});if(r.status===404)return'';if(!r.ok)throw new Error(r.status);return unzip(Buffer.from(await r.arrayBuffer()),3e7)}catch(e){if(i===4)throw e;await new Promise(o=>setTimeout(o,1500*(i+1)))}}})();
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:NaN};
// buying needs the ask side (+0.2%), selling the bid side (-0.2%)
async function depth(s,a,b,buy){const v=[];for(const d of new Set([day(a),day(b-1)]))for(const l of(await file(s,d)).split('\n')){const f=l.split(','),t=Date.parse(f[0].replace(' ','T')+'Z')/1000;if(t>=a&&t<b&&Math.abs(+f[1]-(buy?0.2:-0.2))<1e-9)v.push(+f[3])}return med(v)}
let i=0;await Promise.all(Array.from({length:10},async()=>{while(i<T.length){const x=T[i++];O[x.w+'|'+x.s]=await Promise.all([depth(x.s,x.at-840,x.at-240,x.g>0),depth(x.s,x.ex,x.ex+600,x.g<0)])}}));
fs.writeFileSync('k61/depth.json',JSON.stringify(O));const q=k=>{const a=Object.values(O).map(z=>z[k]).filter(Number.isFinite).sort((x,y)=>x-y);return[.05,.1,.25,.5,.75].map(p=>'$'+Math.round(a[a.length*p|0])).join(' ')+` (${a.length} of ${T.length})`};
console.log('dollars within 0.2%, needed side. 5% 10% 25% 50% 75%: entry',q(0),'| exit',q(1));
const pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return w/l};for(const m of[0,1000,5000,20000]){const a=T.filter(x=>Math.min(...O[x.w+'|'+x.s])>=m);console.log(`both windows at least $${m}: ${a.length} trades, average ${(100*a.reduce((p,x)=>p+x.v,0)/a.length).toFixed(2)}%, profit factor ${pf(a.map(x=>x.v)).toFixed(2)}, from 5 Sep ${a.filter(x=>x.w>='2026-09-05').length} trades ${(100*a.filter(x=>x.w>='2026-09-05').reduce((p,x)=>p+x.v,0)/a.filter(x=>x.w>='2026-09-05').length).toFixed(2)}%`)}
