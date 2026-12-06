// Testable translations of the pasted microstructure ideas (candle data only; sub-second order-book edges (OBI, micro-price, spoof filters, queue farming) cannot be tested here).
// PART F (idea 2, aggressive-flow toxicity / absorption): taker-buy ratio = takerBuyBase / volume of each closed candle (Binance klines field 9). 50 coins, 1h (~187 days) and 15m (~62 days), fee 0.05%/side, entry next open, stop 1.5 ATR, hold 4 candles, stop first if both.
//   abs_flow : ratio >= 0.62 (or <= 0.38) AND |close-open| < 0.3 ATR (heavy one-sided aggression, price barely moves = absorption) -> trade IN the direction of the aggression.
//   abs_fade : same trigger, trade AGAINST the aggression (control).
//   push_cont: ratio >= 0.65 (<= 0.35) AND |close-open| >= 1 ATR (aggression with a big move) -> continuation.   push_rev: reversal (control).
// PART L (idea 3, perp-spot lead-lag): BTC/ETH/SOL spot (api.binance.com) vs perp 1m candles over ~30 days: does the 1m spot-minus-perp gap predict the perp's next 1m / 5m return, and is it bigger than the 0.1% round-trip fee?
import fs from 'node:fs';
const FEE=0.0005,get=async(u)=>{for(let t=0;t<3;t++){try{const r=await fetch(u);if(r.ok)return await r.json()}catch{}await new Promise(r=>setTimeout(r,500))}return null};
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(3)}% PF ${l.length?(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2):'inf'}`};
async function klines(sym,iv,pages,base='https://fapi.binance.com/fapi/v1/klines'){const f=`kf-${sym}-${iv}-${pages}.json`;if(fs.existsSync(f))return JSON.parse(fs.readFileSync(f));let out=[],end=Date.now();for(let p=0;p<pages;p++){const r=await get(`${base}?symbol=${sym}&interval=${iv}&endTime=${end}&limit=1500`);if(!r||!r.length)break;out=[...r.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5],+k[9]]),...out];end=r[0][0]-1}fs.writeFileSync(f,JSON.stringify(out));return out}
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
const tk=(await get('https://fapi.binance.com/fapi/v1/ticker/24hr')).filter(x=>x.symbol.endsWith('USDT')&&!/^(USDC|FDUSD|TUSD|BTCDOM)/.test(x.symbol)).sort((a,b)=>b.quoteVolume-a.quoteVolume).slice(0,50).map(x=>x.symbol);
function run(K,v){const A=atr(K),T=[];let i=20;while(i<K.length-6){const k=K[i],ratio=k[6]/k[5],body=Math.abs(k[4]-k[1])/A[i];let g=0;
  if(v==='abs_flow'||v==='abs_fade'){if(body<0.3&&(ratio>=0.62||ratio<=0.38))g=(ratio>=0.62?1:-1)*(v==='abs_flow'?1:-1)}
  else if(body>=1&&(ratio>=0.65||ratio<=0.35))g=(ratio>=0.65?1:-1)*(v==='push_cont'?1:-1);
  if(g){const e=K[i+1][1],sl=e-g*1.5*A[i];let ex=null;for(let j=i+1;j<=i+4;j++){if(g>0?K[j][3]<=sl:K[j][2]>=sl){ex=sl;break}}if(ex==null)ex=K[i+4][4];T.push({t:k[0],r:g*(ex/e-1)-2*FEE});i+=4}else i++}
 return T}
for(const[iv,pages]of[['1h',3],['15m',3]]){const data={};for(const s of tk){const K=await klines(s,iv,pages);if(K.length>300)data[s]=K}
 console.log(`\nPART F, ${iv}: ${Object.keys(data).length} coins, ~${Math.round(Object.values(data)[0].length)} candles each`);
 for(const v of['abs_flow','abs_fade','push_cont','push_rev']){const T=[];for(const s in data)T.push(...run(data[s],v));T.sort((a,b)=>a.t-b.t);const m=T.length>>1;console.log(` ${v}: ALL ${stat(T.map(x=>x.r))} | older ${stat(T.slice(0,m).map(x=>x.r))} | newer ${stat(T.slice(m).map(x=>x.r))}`)}}
console.log('\nPART L: spot vs perp 1m lead-lag (about 30 days)');
for(const s of['BTCUSDT','ETHUSDT','SOLUSDT']){const P=await klines(s,'1m',29),S=await klines(s,'1m',29,'https://api.binance.com/api/v3/klines'),pm=new Map(P.map((k,i)=>[k[0],i])),X=[],Y=[],Y5=[];
 for(let j=1;j<S.length-6;j++){const i=pm.get(S[j][0]);if(i==null||i<1||i>P.length-7)continue;const sr=S[j][4]/S[j-1][4]-1,pr=P[i][4]/P[i-1][4]-1;X.push(sr-pr);Y.push(P[i+1][4]/P[i][4]-1);Y5.push(P[i+5][4]/P[i][4]-1)}
 const n=X.length,mx=X.reduce((a,b)=>a+b,0)/n,my=Y.reduce((a,b)=>a+b,0)/n,my5=Y5.reduce((a,b)=>a+b,0)/n,cov=(Z,mz)=>X.reduce((s,x,i)=>s+(x-mx)*(Z[i]-mz),0)/n,vx=X.reduce((s,x)=>s+(x-mx)**2,0)/n,vy=Y.reduce((s,y)=>s+(y-my)**2,0)/n,vy5=Y5.reduce((s,y)=>s+(y-my5)**2,0)/n;
 const big=X.map((x,i)=>[x,Y[i]]).filter(p=>Math.abs(p[0])>=0.0003),sig=big.map(p=>Math.sign(p[0])*p[1]-2*FEE);
 console.log(` ${s}: minutes ${n}; corr(gap_now, perp next 1m) ${(cov(Y,my)/Math.sqrt(vx*vy)).toFixed(3)}, next 5m ${(cov(Y5,my5)/Math.sqrt(vx*vy5)).toFixed(3)}; mean |gap| ${(100*X.reduce((a,b)=>a+Math.abs(b),0)/n).toFixed(4)}%; trades when |gap|>=0.03%: ${stat(sig)}`)}
