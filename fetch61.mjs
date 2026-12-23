// 1-minute candles of Binance's US stock contracts around each weekend of 2026 (research61's data).
// Output k61/: meta.json {sym: {symbol: {base, on}}, ok: {weekend: [symbols with enough volume and history]}, fund: {symbol: [[time s, rate]]}} and <SYMBOL>.json {weekend: {A, B, C, S, D}}.
//  A last 35 minutes before the close, B Saturday 17:20-21:30 New York, C 160 minutes before to 130 after the reopening, S Sunday around 20:00 when the reopening is on Monday, D 5-minute candles for 26 hours after the reopening.
//  Rows [time s, open, high, low, close, volume, quote volume, trades, taker buy volume, taker buy quote]. Usage: node fetch61.mjs
import fs from 'node:fs';
import {weekends,five,klass,LISTED,MINVOL,ny} from './research61.mjs';
const B='https://fapi.binance.com/fapi/v1/',wait=ms=>new Promise(r=>setTimeout(r,ms));let hold=0;
async function get(p){for(let i=0;;i++){while(Date.now()<hold)await wait(500);try{const r=await fetch(B+p,{signal:AbortSignal.timeout(30000)});const used=+r.headers.get('x-mbx-used-weight-1m')||0;if(used>1700)hold=Math.max(hold,Date.now()+61000-Date.now()%60000);
 if(r.status===429||r.status===418){hold=Date.now()+90000;throw new Error('limit '+r.status)}if(!r.ok)throw new Error(r.status+' '+(await r.text()).slice(0,120));return await r.json()}catch(e){if(i===5)throw new Error(e.message+' '+p);await wait(1500*(i+1))}}}
const pool=async(a,n,f)=>{let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<a.length)await f(a[i++])}))};
const k=(s,iv,a,b)=>get(`klines?symbol=${s}&interval=${iv}&startTime=${a*1000}&endTime=${b*1000-1}&limit=499`).then(z=>z.map(x=>[x[0]/1000,+x[1],+x[2],+x[3],+x[4],+x[5],+x[7],x[8],+x[9],+x[10]]));
fs.mkdirSync('k61',{recursive:true});
const ex=await get('exchangeInfo'),syms=ex.symbols.filter(s=>s.contractType==='TRADIFI_PERPETUAL'&&s.underlyingType==='EQUITY'&&s.quoteAsset==='USDT'),M={sym:{},ok:{},fund:{}},vol={};
for(const s of syms)M.sym[s.symbol]={base:s.baseAsset,on:s.onboardDate/1000};
await pool(syms,8,async s=>{vol[s.symbol]=new Map((await get(`klines?symbol=${s.symbol}&interval=1d&limit=499`)).map(x=>[new Date(x[0]).toISOString().slice(0,10),+x[7]]))});
const jobs=[];for(const w of weekends){const d=five(w);M.ok[w.id]=syms.filter(s=>{const first=ny(d[4],0)-5*3600,v=d.map(x=>vol[s.symbol].get(x)||0);return s.onboardDate/1000<=first&&(LISTED[s.baseAsset]||'')<=d[4]&&v.reduce((p,q)=>p+q,0)/5>=MINVOL}).map(s=>s.symbol);for(const s of M.ok[w.id])jobs.push([s,w])}
console.log('contracts',syms.length,'contract-weekends with enough volume',jobs.length,'of them ordinary companies',jobs.filter(([s])=>klass(M.sym[s].base)==='company').length);
const used=[...new Set(jobs.map(j=>j[0]))];
await pool(used,6,async s=>{const f=[];let a=Date.UTC(2026,0,20);for(;;){const x=await get(`fundingRate?symbol=${s}&startTime=${a}&limit=1000`);f.push(...x.map(z=>[Math.round(z.fundingTime/1000),+z.fundingRate]));if(x.length<1000)break;a=x.at(-1).fundingTime+1}M.fund[s]=f});
const D={};let n=0;await pool(jobs,10,async([s,w])=>{const o={};[o.A,o.B,o.C,o.S,o.D]=await Promise.all([k(s,'1m',w.close-2100,w.close+300),k(s,'1m',w.sat-9600,w.sat+5400),k(s,'1m',w.T-9600,w.T+7800),w.longer?k(s,'1m',w.sun-1200,w.sun+600):[],k(s,'5m',w.T,w.T+93600)]);(D[s]??={})[w.id]=o;if(++n%200===0)console.log(n,'of',jobs.length)});
for(const s in D)fs.writeFileSync(`k61/${s}.json`,JSON.stringify(D[s]));fs.writeFileSync('k61/meta.json',JSON.stringify(M));console.log('finished',Object.keys(D).length,'contracts');
