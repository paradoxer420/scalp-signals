// Daily KRW candles from Upbit's public API for every coin that has a Binance perp in klines-1d-all.json.
// Output upbit-1d.json {perp:{base,mult,k:[[t,closeKRW,turnoverKRW],...]}}, t = 00:00 UTC in seconds. BTC is included for the implied FX rate.
import fs from 'fs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u){for(let i=0;i<6;i++){const r=await fetch(u);if(r.ok)return r.json();if(r.status!==429)throw new Error(r.status+' '+u);await wait(1000*(i+1))}throw new Error('rate limited '+u)}
const perps=Object.keys(JSON.parse(fs.readFileSync('klines-1d-all.json')));
const krw=new Set((await get('https://api.upbit.com/v1/market/all?isDetails=false')).map(m=>m.market).filter(m=>m.startsWith('KRW-')).map(m=>m.slice(4)));
const out={};let done=0;
for(const p of perps){const m=p.match(/^(1000000|1000)?(.+)USDT$/);if(!m)continue;
 let base=m[2],mult=+(m[1]||1);if(!krw.has(base)){if(krw.has(p.replace(/USDT$/,''))){base=p.replace(/USDT$/,'');mult=1}else continue}
 const k=[];let to='';
 for(;;){const a=await get(`https://api.upbit.com/v1/candles/days?market=KRW-${base}&count=200${to?'&to='+to:''}`);await wait(130);
  for(const c of a)k.push([Date.parse(c.candle_date_time_utc+'Z')/1000,c.trade_price,Math.round(c.candle_acc_trade_price)]);
  if(a.length<200)break;to=a.at(-1).candle_date_time_utc+'Z'}
 out[p]={base,mult,k:k.reverse()};if(++done%50===0)console.log(done,'coins');
}
fs.writeFileSync('upbit-1d.json',JSON.stringify(out));
console.log('coins with a KRW market:',done,'KRW markets:',krw.size,'BTC days:',out.BTCUSDT?.k.length);
