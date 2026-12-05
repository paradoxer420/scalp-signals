// SNIPE research: coin-specific news -> impulse -> pullback entry.
// PART N: Binance announcements (CMS feed, catalogs 48 listings, 161 delistings, 49 news; titles parsed for tickers; only coins with a Binance perp today: survivorship bias).
//   t0 = announcement time. Impulse = move of the 6th 5m candle's close vs the first candle's open >= 3% (direction g = its sign). Peak = best high/low of those 6 candles.
//   Variant A: limit entry at a 40% retrace of the impulse (peak -> open), stop at an 80% retrace, target = the peak, time stop 48 candles (4h) after the fill.  Variant B: entry at 50%, stop at the open (100%), same target/time stop.
//   Entry must fill within the next 36 candles (3h) or no trade. Fee 0.05%/side. Stop first if stop and target in one candle.
// PART P (control, no news): the same mechanic on 15m candles from klines-cache.json for any coin: impulse = 2-candle (30 min) move >= 3% with volume >= 3x the prior-20 average; window scaled (entry within 12 candles, hold 16).
import fs from 'node:fs';
const FEE=0.0005,G=u=>fetch('https://fapi.binance.com/fapi/v1/'+u).then(x=>x.json());
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2):'inf'}`};
function snipe(K,i0,nImp,thr,fill,hold,ret,stopRet){ // K candles [t,o,h,l,c,(v)], impulse over K[i0..i0+nImp-1]
 const o=K[i0][1],c=K[i0+nImp-1][4],m=c/o-1;if(Math.abs(m)<thr)return null;const g=Math.sign(m);
 const pk=g>0?Math.max(...K.slice(i0,i0+nImp).map(k=>k[2])):Math.min(...K.slice(i0,i0+nImp).map(k=>k[3]));const rng=Math.abs(pk-o);if(rng/o<thr*0.8)return null;
 const ent=pk-g*ret*rng,stp=pk-g*stopRet*rng,tgt=pk;let j=-1;
 for(let k=i0+nImp;k<Math.min(i0+nImp+fill,K.length);k++){if(g>0?K[k][3]<=ent:K[k][2]>=ent){j=k;break}if(g>0?K[k][3]<=stp:K[k][2]>=stp)return null} // stop level hit before a fill: skip
 if(j<0)return null;let ex=null;
 for(let k=j;k<Math.min(j+hold,K.length);k++){const hs=g>0?K[k][3]<=stp:K[k][2]>=stp,ht=g>0?K[k][2]>=tgt:K[k][3]<=tgt;if(k===j&&!(hs&&ht)){ /* same candle as fill: only the stop can be assumed */ if(hs){ex=stp;break}continue}if(hs){ex=stp;break}if(ht){ex=tgt;break}}
 if(ex==null)ex=K[Math.min(j+hold,K.length-1)][4];return{g,r:g*(ex/ent-1)-2*FEE,m}}
// ---- PART N
const info=(await G('exchangeInfo')).symbols.filter(s=>s.contractType==='PERPETUAL'&&s.quoteAsset==='USDT'),base=new Map();info.forEach(s=>base.set(s.baseAsset.replace(/^1000+/,''),s.symbol));
let ev=[];if(fs.existsSync('cms-events.json'))ev=JSON.parse(fs.readFileSync('cms-events.json'));else{
 for(const cat of[48,161,49])for(let p=1;p<=40;p++){const r=await fetch(`https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&catalogId=${cat}&pageNo=${p}&pageSize=50`).then(x=>x.json()).catch(()=>null);const a=r?.data?.catalogs?.[0]?.articles||[];if(!a.length)break;for(const x of a)ev.push({cat,t:x.releaseDate,title:x.title});if(a.at(-1).releaseDate<Date.parse('2024-06-01'))break}
 fs.writeFileSync('cms-events.json',JSON.stringify(ev))}
const STOP=new Set('USDT BUSD USDC FDUSD BINANCE SPOT WILL LIST DELIST ON AND THE FOR WITH NEW TAG SEED APPLIED TRADING PAIRS PAIR MARGIN FUTURES PERPETUAL CONTRACT USD M NOTICE OF REMOVAL TOKEN LAUNCH MULTI ASSETS MODE UPDATE LEVERAGE CROSS ISOLATED EARN LOANS CONVERT VIP BORROW BNB HODLER AIRDROPS ALPHA CHAIN NETWORK MAINNET SWAP UPGRADE HARD FORK POOL MONITORING'.split(' '));
const kind=t=>/will list|seed tag/i.test(t)?'list':/delist|removal of spot|remove .* from|cease/i.test(t)?'delist':/futures will launch|perpetual contract/i.test(t)?'perp':'news';
const E=[];for(const x of ev){if(x.t<Date.parse('2024-06-01'))continue;const toks=[...new Set((x.title.match(/\b[A-Z][A-Z0-9]{1,9}\b/g)||[]))].filter(t=>!STOP.has(t)&&base.has(t));if(toks.length&&toks.length<=3)for(const t of toks)E.push({t:x.t,k:kind(x.title),sym:base.get(t),title:x.title})}
const seen=new Set();const EV=E.filter(e=>{const id=e.sym+Math.floor(e.t/3.6e6);if(seen.has(id))return false;seen.add(id);return true});
console.log('announcements',ev.length,'-> events on coins with a perp:',EV.length,'(list',EV.filter(e=>e.k==='list').length,'delist',EV.filter(e=>e.k==='delist').length,'perp',EV.filter(e=>e.k==='perp').length,'news',EV.filter(e=>e.k==='news').length+')');
const res={A:[],B:[]},imp={all:0,fired:0};let cache={};
for(const e of EV){const f=`/tmp/x`;let K;try{const r=await G(`klines?symbol=${e.sym}&interval=5m&startTime=${Math.floor(e.t/300000)*300000}&limit=70`);if(!Array.isArray(r)||r.length<66)continue;K=r.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]])}catch{continue}
 imp.all++;const a=snipe(K,0,6,0.03,36,48,0.4,0.8),b=snipe(K,0,6,0.03,36,48,0.5,1.0);if(Math.abs(K[5][4]/K[0][1]-1)>=0.03)imp.fired++;
 if(a)res.A.push({...e,...a});if(b)res.B.push({...e,...b})}
console.log('events with price data',imp.all,'with a 3%+ 30-min impulse',imp.fired);
for(const v of['A','B']){const T=res[v].sort((p,q)=>p.t-q.t),m=T.length>>1,by=k=>T.filter(x=>x.k===k).map(x=>x.r);
 console.log(`news variant ${v}: ALL ${stat(T.map(x=>x.r))} | older ${stat(T.slice(0,m).map(x=>x.r))} | newer ${stat(T.slice(m).map(x=>x.r))}`);console.log(`   by type: list ${stat(by('list'))} | delist ${stat(by('delist'))} | perp ${stat(by('perp'))} | news ${stat(by('news'))} | impulse up ${stat(T.filter(x=>x.g>0).map(x=>x.r))} down ${stat(T.filter(x=>x.g<0).map(x=>x.r))}`)}
// ---- PART P
const C=JSON.parse(fs.readFileSync('klines-cache.json')),P={A:[],B:[]};
for(const k of Object.keys(C).filter(k=>k.endsWith('15m'))){const K=C[k];for(let i=22;i<K.length-30;i++){const vv=K.slice(i-20,i).reduce((s,x)=>s+x[5],0)/20;if(K[i][5]+K[i+1][5]<2*3*vv*0.5)continue;if(K[i][5]<3*vv&&K[i+1][5]<3*vv)continue;
  const a=snipe(K,i,2,0.03,12,16,0.4,0.8),b=snipe(K,i,2,0.03,12,16,0.5,1.0);if(a){P.A.push({t:K[i][0],...a});}if(b){P.B.push({t:K[i][0],...b});}i+=8}}
for(const v of['A','B']){const T=P[v].sort((p,q)=>p.t-q.t),m=T.length>>1;console.log(`price-spike control (no news) variant ${v}: ALL ${stat(T.map(x=>x.r))} | older ${stat(T.slice(0,m).map(x=>x.r))} | newer ${stat(T.slice(m).map(x=>x.r))} | up ${stat(T.filter(x=>x.g>0).map(x=>x.r))} down ${stat(T.filter(x=>x.g<0).map(x=>x.r))}`)}
