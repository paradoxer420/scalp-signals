// Downloads, for the top-50 coins: perp candles AND the perp-vs-index PREMIUM candles (premiumIndexKlines = basis history), plus funding settlements.
// 5m: 3 pages (4500 candles), 15m: 2 pages (3000), 1h: 1 page (1500). Paced at 700 ms. Output: klines-basis.json {K:{SYMBOL+tf:[[t,o,h,l,c,v]]}, PI:{SYMBOL+tf:[[t,o,h,l,c]]}} (t in seconds) and funding2.json {SYMBOL:[[fundingTime,rate]]}.
import fs from 'node:fs';
const F='https://fapi.binance.com/fapi/v1/',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async u=>{for(let i=0;i<8;i++){try{const r=await fetch(F+u);if(r.ok)return r.json();if(r.status===418||r.status===429){await sleep((+r.headers.get('retry-after')||60)*1000+2000);continue}}catch{}await sleep(2000)}throw new Error(u)};
const SYMS=[...new Set(Object.keys(JSON.parse(fs.readFileSync(new URL('./klines-week.json',import.meta.url),'utf8'))).map(k=>k.replace(/(5m|15m|1h)$/,'')))];
const PAGES={'5m':3,'15m':2,'1h':1},K={},PI={},FU={};
async function pages(path,s,tf){let out=[],end='';for(let p=0;p<PAGES[tf];p++){let k;try{k=await get(`${path}?symbol=${s}&interval=${tf}&limit=1500${end}`)}catch{break}await sleep(700);if(!k.length)break;out=k.map(x=>[x[0]/1000,+x[1],+x[2],+x[3],+x[4],+x[5]]).concat(out);end='&endTime='+(k[0][0]-1)}return out.slice(0,-1)}
for(const s of SYMS){for(const tf of['5m','15m','1h']){K[s+tf]=await pages('klines',s,tf);PI[s+tf]=await pages('premiumIndexKlines',s,tf)}
 try{FU[s]=(await get(`fundingRate?symbol=${s}&limit=1000`)).map(x=>[x.fundingTime/1000,+x.fundingRate])}catch{FU[s]=[]}await sleep(300)}
fs.writeFileSync(new URL('./klines-basis.json',import.meta.url),JSON.stringify({K,PI}));fs.writeFileSync(new URL('./funding2.json',import.meta.url),JSON.stringify(FU));
const t=K['BTCUSDT5m'];console.log('done',SYMS.length,'coins; 5m from',new Date(t[0][0]*1000).toISOString(),'to',new Date(t.at(-1)[0]*1000).toISOString(),'| premium candles',PI['BTCUSDT5m'].length);
