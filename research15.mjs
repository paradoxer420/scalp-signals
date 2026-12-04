// CME gap proxy (Binance perp candles stand in for CME). Friday 16:00 CT close vs Sunday 17:00 CT open, BTC+ETH, ~2 years of 15m candles. Fee 0.05%/side.
// Variants fixed in advance: gap threshold 0.5/1/2%; entry at open of the 3rd 15m candle after reopen (+30 min);
//  fade  = trade toward the Friday close always; ext = fade only if the first 30 min moved AWAY from it; mom = trade toward it only if the first 30 min already moved TOWARD it.
// Target = Friday close (full fill) or 80% of the way; stop = max(1%, half the distance to target); time stop 24h. Older 50% vs newer 50% of weekends.
import fs from 'node:fs';
const FEE=0.0005,start=Date.parse('2024-11-01T00:00:00Z');
async function load(s){const f=`klines-cme-${s}.json`;if(fs.existsSync(f))return JSON.parse(fs.readFileSync(f));let out=[],t=start;
 while(true){const r=await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${s}&interval=15m&startTime=${t}&limit=1500`).then(x=>x.json());if(!r.length)break;out.push(...r.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4]]));t=r[r.length-1][0]+1;if(r.length<1500)break}
 fs.writeFileSync(f,JSON.stringify(out));return out}
const ct=ts=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date(ts*1000)).map(x=>[x.type,x.value]));return{wd:p.weekday,h:+p.hour%24,m:+p.minute}};
function weekends(K){const W=[];for(let i=1;i<K.length;i++){const a=ct(K[i][0]);if(a.wd==='Sun'&&a.h===17&&a.m===0){// Friday 16:00 CT close = last candle ending then; find candle starting Fri 15:45 CT
  let j=i-1;while(j>0){const b=ct(K[j][0]);if(b.wd==='Fri'&&b.h===15&&b.m===45)break;if(i-j>400){j=-1;break}j--}
  if(j>0)W.push({fri:K[j][4],i})}}return W}
function trade(K,w,mode,thr,tgtF){const i=w.i,gap=K[i][1]/w.fri-1;if(Math.abs(gap)<thr||i+100>K.length)return null;const e=i+2,entry=K[e][1],toward=entry<w.fri?1:-1,first=K[e][1]/K[i][1]-1,movedToward=Math.sign(first)===toward&&Math.abs(first)>0.0005,movedAway=Math.sign(first)===-toward&&Math.abs(first)>0.0005;
 if(mode==='ext'&&!movedAway)return null;if(mode==='mom'&&!movedToward)return null;
 const g=toward,dist=Math.abs(w.fri-entry)*tgtF;if(dist/entry<0.003)return null;const tp=entry+g*dist,sl=entry-g*Math.max(0.01*entry,dist/2);let ex=null;
 for(let k=e;k<Math.min(e+96,K.length);k++){const hi=K[k][2],lo=K[k][3];const hs=g>0?lo<=sl:hi>=sl,ht=g>0?hi>=tp:lo<=tp;if(hs){ex=sl;break}if(ht){ex=tp;break}}
 if(ex==null)ex=K[Math.min(e+95,K.length-1)][4];return{t:K[i][0],r:g*(ex/entry-1)-2*FEE,gap}}
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0),pf=l.length?w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0):9;return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${pf.toFixed(2)}`};
const all={};for(const s of['BTCUSDT','ETHUSDT']){const K=await load(s);all[s]=weekends(K).map(w=>({w,K}));console.log(s,K.length,'candles',all[s].length,'weekends')}
let gaps=[];for(const s in all)for(const{w,K}of all[s])gaps.push(Math.abs(K[w.i][1]/w.fri-1)*100);gaps.sort((a,b)=>a-b);console.log('abs weekend gap % median',gaps[gaps.length>>1].toFixed(2),'p75',gaps[Math.floor(gaps.length*.75)].toFixed(2),'max',gaps.at(-1).toFixed(2));
for(const mode of['fade','ext','mom'])for(const thr of[0.005,0.01,0.02])for(const tg of[1,0.8]){const T=[];for(const s in all)for(const{w,K}of all[s]){const t=trade(K,w,mode,thr,tg);if(t)T.push(t)}T.sort((a,b)=>a.t-b.t);const h=T.length>>1;
 console.log(`${mode} gap>=${thr*100}% fill ${tg*100}%: ALL ${stat(T.map(x=>x.r))} | older ${stat(T.slice(0,h).map(x=>x.r))} | newer ${stat(T.slice(h).map(x=>x.r))}`)}
