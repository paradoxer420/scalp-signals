// Downloads the forward week: candles after the last strategy decision (2026-11-27 16:20 UTC) plus warm-up history, for the top-50 futures coins.
// 5m: 2 pages (3000 candles), 15m and 1h: 1 page (1500). Paced at 700 ms. Output: klines-week.json ({SYMBOL+tf: [[t,o,h,l,c,v],...]}, t in seconds).
import fs from 'node:fs';
const F='https://fapi.binance.com/fapi/v1/',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const get=async u=>{for(let i=0;i<8;i++){try{const r=await fetch(F+u);if(r.ok)return r.json();if(r.status===418||r.status===429){await sleep((+r.headers.get('retry-after')||60)*1000+2000);continue}}catch{}await sleep(2000)}throw new Error(u)};
const [tick,info]=await Promise.all([get('ticker/24hr'),get('exchangeInfo')]);
const ok=new Set(info.symbols.filter(s=>s.contractType==='PERPETUAL'&&s.quoteAsset==='USDT'&&s.status==='TRADING'&&s.underlyingType==='COIN'&&!/^(USDC|FDUSD|TUSD|USDP|DAI|USD1|BFUSD)/.test(s.baseAsset)).map(s=>s.symbol));
// use the same coin list as the earlier data where possible, so the comparison is like for like
const prev=Object.keys(JSON.parse(fs.readFileSync(new URL('./klines-48h.json',import.meta.url),'utf8'))).filter(k=>k.endsWith('5m')).map(k=>k.slice(0,-2)).filter(s=>ok.has(s));
const SYMS=prev.length>=40?prev:tick.filter(x=>ok.has(x.symbol)).sort((a,b)=>b.quoteVolume-a.quoteVolume).slice(0,50).map(x=>x.symbol);
const PAGES={'5m':2,'15m':1,'1h':1},K={};
for(const s of SYMS){for(const tf of['5m','15m','1h']){let out=[],end='';for(let p=0;p<PAGES[tf];p++){let k;try{k=await get(`klines?symbol=${s}&interval=${tf}&limit=1500${end}`)}catch{break}await sleep(700);if(!k.length)break;out=k.map(x=>[x[0]/1000,+x[1],+x[2],+x[3],+x[4],+x[5]]).concat(out);end='&endTime='+(k[0][0]-1)}K[s+tf]=out.slice(0,-1)}}
fs.writeFileSync(new URL('./klines-week.json',import.meta.url),JSON.stringify(K));
const t=K['BTCUSDT5m'];console.log('done',SYMS.length,'coins; 5m from',new Date(t[0][0]*1000).toISOString(),'to',new Date(t.at(-1)[0]*1000).toISOString(),'| candles',t.length);
