// Token unlock schedules (DefiLlama, free datasets) mapped to Binance USDT-M perps in klines-1d-all.json -> unlocks.json.
// A mapping is kept only if DefiLlama's price on the perp's last day is within 20% of the perp's close (guards against two coins sharing a ticker).
// Usage: node --max-old-space-size=8192 fetch-unlocks.mjs
import fs from 'node:fs';
const DS='https://defillama-datasets.llama.fi/',CP='https://coins.llama.fi/prices/';
const get=async u=>{for(let k=0;k<4;k++){try{const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(r.status===404)return null;if(!r.ok)throw new Error(r.status);return await r.json()}catch(e){if(k===3){console.log('failed',u,e.message);return null}await new Promise(f=>setTimeout(f,1500*(k+1)))}}};
const list=await get(DS+'emissionsProtocolsList');console.log('protocols',list.length);
const out=[];let done=0;
for(let a=0;a<list.length;a+=4){await Promise.all(list.slice(a,a+4).map(async slug=>{const j=await get(DS+'emissions/'+encodeURIComponent(slug));done++;if(!j)return;
  const ev=(j.metadata?.events||[]).filter(e=>e.unlockType==='cliff'&&e.noOfTokens?.[0]>0);if(!ev.length)return;
  const series=(j.documentedData?.data||[]).map(s=>s.data);
  // tokens unlocked (all categories) before the event's UTC day
  const before=t=>{const day=t-t%86400;return series.reduce((p,d)=>{let lo=0,hi=d.length;while(lo<hi){const m=(lo+hi)>>1;d[m].timestamp<day?lo=m+1:hi=m}return p+(lo?d[lo-1].unlocked:0)},0)};
  out.push({slug,name:j.name,token:j.metadata?.token||(j.gecko_id?'coingecko:'+j.gecko_id:null),max:j.supplyMetrics?.maxSupply||null,events:ev.map(e=>({t:e.timestamp,n:e.noOfTokens[0],cat:e.category,before:before(e.timestamp)}))})}));
 if(a%80===0)console.log(done,'/',list.length)}
console.log('with cliff events',out.length);
// symbols and the price check
const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),end=Math.max(...Object.values(M).map(v=>v.k.at(-1)[0]));
const ids=[...new Set(out.map(p=>p.token).filter(Boolean))],info={};
for(let a=0;a<ids.length;a+=40){const j=await get(CP+'current/'+ids.slice(a,a+40).join(','));Object.assign(info,j?.coins||{})}
const cand=[];for(const p of out){const sym=info[p.token]?.symbol?.toUpperCase();if(!sym)continue;
 for(const [s,mult] of[[sym+'USDT',1],['1000'+sym+'USDT',1000],['1000000'+sym+'USDT',1e6]])if(M[s]){cand.push({p,s,mult});break}}
const byDay={};for(const c of cand)(byDay[M[c.s].k.at(-1)[0]]??=[]).push(c);
const kept=[],bad=[];
for(const [t,cs] of Object.entries(byDay)){for(let a=0;a<cs.length;a+=40){const part=cs.slice(a,a+40),j=await get(CP+`historical/${+t+86399}/${part.map(c=>c.p.token).join(',')}`);
  for(const c of part){const price=j?.coins?.[c.p.token]?.price,close=M[c.s].k.at(-1)[4];const ratio=price?price*c.mult/close:null;
   (ratio&&ratio>0.8&&ratio<1.25?kept:bad).push({...c,ratio})}}}
const res=kept.map(c=>({sym:c.s,mult:c.mult,slug:c.p.slug,max:c.p.max,events:c.p.events}));
fs.writeFileSync('unlocks.json',JSON.stringify(res));
console.log(`perps with a price-checked schedule: ${res.length}; rejected by the price check: ${bad.map(b=>b.s+'('+b.p.slug+' '+(b.ratio?b.ratio.toFixed(2):'no price')+')').join(', ')}`);
const nEv=res.reduce((p,c)=>p+c.events.length,0);console.log('cliff events',nEv,'data end',new Date(end*1000).toISOString().slice(0,10));
