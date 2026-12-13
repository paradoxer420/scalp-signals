// Funding history for perps in unlocks.json that funding-all.json lacks -> funding-unlocks.json ({sym:[[t,rate]]}).
// Public fapi endpoint, paced under its 500 requests / 5 minutes limit. Usage: node fetch-unlock-funding.mjs
import fs from 'node:fs';
const U=JSON.parse(fs.readFileSync('unlocks.json')),FR=JSON.parse(fs.readFileSync('funding-all.json'));
let out={};try{out=JSON.parse(fs.readFileSync('funding-unlocks.json'))}catch{}
const need=[...new Set(U.map(u=>u.sym))].filter(s=>!FR[s]&&!out[s]);console.log('need',need.length,need.join(' '));
const sleep=ms=>new Promise(f=>setTimeout(f,ms));
for(const s of need){const rows=[];let from=Date.parse('2020-01-01'),fails=0;
 for(;;){await sleep(700);let r;try{r=await fetch(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${encodeURIComponent(s)}&startTime=${from}&limit=1000`,{signal:AbortSignal.timeout(20000)})}catch{r=null}
  if(!r||r.status===429||r.status>=500){if(++fails>5)throw new Error('giving up at '+s);await sleep(30000);continue}
  if(!r.ok)break;const a=await r.json();for(const x of a)rows.push([Math.floor(x.fundingTime/1000),+x.fundingRate]);if(a.length<1000)break;from=a.at(-1).fundingTime+1}
 out[s]=rows;fs.writeFileSync('funding-unlocks.json',JSON.stringify(out));console.log(s,rows.length)}
console.log('done');
