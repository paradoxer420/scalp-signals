// Follow-up to research21 (post-hoc hypothesis, so judged strictly): (1) control: same coins at the same time of day 7 days EARLIER, how often is there a 3%+ 30-min move? (2) FADE of the impulse on the news events: after a 3%+ 30-min move, enter AGAINST it at the next candle open; stop = peak + 25% of the impulse range beyond the peak; target = 50% retrace of the impulse; time stop 48 candles; fee 0.05%/side.
import fs from 'node:fs';
const FEE=0.0005,G=u=>fetch('https://fapi.binance.com/fapi/v1/'+u).then(x=>x.json());
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2):'inf'}`};
const info=(await G('exchangeInfo')).symbols.filter(s=>s.contractType==='PERPETUAL'&&s.quoteAsset==='USDT'),base=new Map();info.forEach(s=>base.set(s.baseAsset.replace(/^1000+/,''),s.symbol));
const ev=JSON.parse(fs.readFileSync('cms-events.json'));
const STOP=new Set('USDT BUSD USDC FDUSD BINANCE SPOT WILL LIST DELIST ON AND THE FOR WITH NEW TAG SEED APPLIED TRADING PAIRS PAIR MARGIN FUTURES PERPETUAL CONTRACT USD M NOTICE OF REMOVAL TOKEN LAUNCH MULTI ASSETS MODE UPDATE LEVERAGE CROSS ISOLATED EARN LOANS CONVERT VIP BORROW BNB HODLER AIRDROPS ALPHA CHAIN NETWORK MAINNET SWAP UPGRADE HARD FORK POOL MONITORING'.split(' '));
const kind=t=>/will list|seed tag/i.test(t)?'list':/delist|removal of spot|remove .* from|cease/i.test(t)?'delist':/futures will launch|perpetual contract/i.test(t)?'perp':'news';
const seen=new Set(),EV=[];for(const x of ev){if(x.t<Date.parse('2024-06-01'))continue;const toks=[...new Set((x.title.match(/\b[A-Z][A-Z0-9]{1,9}\b/g)||[]))].filter(t=>!STOP.has(t)&&base.has(t));if(toks.length&&toks.length<=3)for(const t of toks){const id=base.get(t)+Math.floor(x.t/3.6e6);if(seen.has(id))continue;seen.add(id);EV.push({t:x.t,k:kind(x.title),sym:base.get(t)})}}
const fn='cms-klines.json';let KC=fs.existsSync(fn)?JSON.parse(fs.readFileSync(fn)):{};
const get=async(sym,ms)=>{const key=sym+'|'+ms;if(KC[key])return KC[key];const r=await G(`klines?symbol=${sym}&interval=5m&startTime=${Math.floor(ms/300000)*300000}&limit=70`);if(!Array.isArray(r)||r.length<66)return KC[key]=null;return KC[key]=r.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4]])};
function fade(K,thr=0.03){const o=K[0][1],c=K[5][4],m=c/o-1;if(Math.abs(m)<thr)return null;const g=-Math.sign(m),pk=m>0?Math.max(...K.slice(0,6).map(k=>k[2])):Math.min(...K.slice(0,6).map(k=>k[3])),rng=Math.abs(pk-o),e=K[6][1];
 const stp=pk-g*0.25*rng*(-1)*(-1)*(-1)*(-1)*(-1)*(-1)+0;/*placeholder replaced below*/return null}
function fade2(K,thr=0.03){const o=K[0][1],c=K[5][4],m=c/o-1;if(Math.abs(m)<thr)return null;const up=m>0,g=up?-1:1,pk=up?Math.max(...K.slice(0,6).map(k=>k[2])):Math.min(...K.slice(0,6).map(k=>k[3])),rng=Math.abs(pk-o),e=K[6][1];
 const stp=up?pk+0.25*rng:pk-0.25*rng,tgt=up?pk-0.5*rng:pk+0.5*rng;if(up?e>=stp:e<=stp)return null;if(up?e<=tgt:e>=tgt)return null;let ex=null;
 for(let k=6;k<Math.min(54,K.length);k++){const hs=up?K[k][2]>=stp:K[k][3]<=stp,ht=up?K[k][3]<=tgt:K[k][2]>=tgt;if(hs){ex=stp;break}if(ht){ex=tgt;break}}if(ex==null)ex=K[Math.min(53,K.length-1)][4];return{g,up,r:g*(ex/e-1)-2*FEE}}
let evImp=0,evN=0,ctImp=0,ctN=0;const F=[];
for(const e of EV){try{const K=await get(e.sym,e.t),Kc=await get(e.sym,e.t-7*864e5);if(K){evN++;if(Math.abs(K[5][4]/K[0][1]-1)>=0.03)evImp++;const f=fade2(K);if(f)F.push({...e,...f})}if(Kc){ctN++;if(Math.abs(Kc[5][4]/Kc[0][1]-1)>=0.03)ctImp++}}catch{}}
fs.writeFileSync(fn,JSON.stringify(KC));
console.log(`3%+ move in the first 30 min: at the announcement ${evImp}/${evN} (${(100*evImp/evN).toFixed(0)}%), same coin same hour 7 days earlier ${ctImp}/${ctN} (${(100*ctImp/ctN).toFixed(0)}%)`);
F.sort((a,b)=>a.t-b.t);const m=F.length>>1,by=k=>F.filter(x=>x.k===k).map(x=>x.r);
console.log(`FADE after a 3%+ 30-min impulse: ALL ${stat(F.map(x=>x.r))} | older ${stat(F.slice(0,m).map(x=>x.r))} | newer ${stat(F.slice(m).map(x=>x.r))}`);
console.log(`   fade pumps (short) ${stat(F.filter(x=>x.up).map(x=>x.r))} | fade dumps (long) ${stat(F.filter(x=>!x.up).map(x=>x.r))} | list ${stat(by('list'))} | delist ${stat(by('delist'))} | perp ${stat(by('perp'))} | news ${stat(by('news'))}`);
