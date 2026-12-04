// Daily trend-following on the top-50 USDT perps by 24h volume (survivorship bias: today's biggest coins; coins that died are missing).
// Variants fixed in advance (no others tried): 
//  don   : Donchian breakout, enter on close above the highest high of N=20 days (short: below lowest low), exit on 10-day opposite channel.
//  ema   : close above EMA50 AND EMA20>EMA50 = long (short mirror); exit when the two conditions break.
//  ema2  : same as ema but with EMA100 / EMA50 (slower).
// Entry at the NEXT day's open, fee 0.05%/side, no funding costs modelled (long-bias coins pay funding: stated caveat). Risk-based stop: 3 ATR(14) from entry, checked on daily lows/highs; exit price = stop when hit.
// Output: per-trade profit factor and avg return older 50% vs newer 50% of each coin's history, long-only vs long+short, plus an equal-risk daily portfolio curve (each position risks 0.5% of equity at a 3 ATR stop, max 10 open).
import fs from 'node:fs';
const FEE=0.0005,G=u=>fetch('https://fapi.binance.com/fapi/v1/'+u).then(x=>x.json());
const f='klines-1d.json';let D;
if(fs.existsSync(f))D=JSON.parse(fs.readFileSync(f));else{
 const tk=(await G('ticker/24hr')).filter(x=>x.symbol.endsWith('USDT')&&!/^(USDC|FDUSD|TUSD)/.test(x.symbol)).sort((a,b)=>b.quoteVolume-a.quoteVolume).slice(0,50);D={};
 for(const x of tk){const k=await G(`klines?symbol=${x.symbol}&interval=1d&limit=1500`);if(k.length>=300)D[x.symbol]=k.map(a=>[a[0]/1000,+a[1],+a[2],+a[3],+a[4]])}
 fs.writeFileSync(f,JSON.stringify(D))}
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
function sigs(K,mode){const c=K.map(k=>k[4]),n=K.length,st=new Array(n).fill(0);
 if(mode==='don'){let s=0;for(let i=21;i<n;i++){const hh=Math.max(...K.slice(i-20,i).map(k=>k[2])),ll=Math.min(...K.slice(i-20,i).map(k=>k[3])),h10=Math.max(...K.slice(i-10,i).map(k=>k[2])),l10=Math.min(...K.slice(i-10,i).map(k=>k[3]));
  if(s===0){if(c[i]>hh)s=1;else if(c[i]<ll)s=-1}else if(s===1&&c[i]<l10)s=0;else if(s===-1&&c[i]>h10)s=0;st[i]=s}}
 else{const [a,b]=mode==='ema'?[20,50]:[50,100],ea=ema(c,a),eb=ema(c,b);for(let i=b+1;i<n;i++)st[i]=c[i]>eb[i]&&ea[i]>eb[i]?1:c[i]<eb[i]&&ea[i]<eb[i]?-1:0}
 return st}
function trades(K,mode,shorts){const st=sigs(K,mode),A=atr(K),T=[];let pos=null;
 for(let i=1;i<K.length-1;i++){const want=st[i]===-1&&!shorts?0:st[i];
  if(pos){let ex=null;const g=pos.g,sl=pos.sl;if(g>0?K[i][3]<=sl:K[i][2]>=sl)ex=sl;else if(want!==g)ex=K[i+1][1];
   if(ex!=null){T.push({t:K[i][0],r:g*(ex/pos.e-1)-2*FEE,risk:Math.abs(pos.e-pos.sl)/pos.e,t0:pos.t0});pos=null}}
  if(!pos&&want!==0&&st[i-1]!==want){const e=K[i+1][1];pos={g:want,e,sl:e-want*3*A[i],t0:K[i+1][0]}}}
 return T}
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0),pf=l.length?w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0):9;return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${pf.toFixed(2)}`};
const syms=Object.keys(D);console.log(syms.length,'coins; days per coin median',syms.map(s=>D[s].length).sort((a,b)=>a-b)[syms.length>>1]);
// cut date between older and newer half of the pooled time span
const t0=Math.min(...syms.map(s=>D[s][0][0])),t1=Math.max(...syms.map(s=>D[s].at(-1)[0])),cut=(t0+t1)/2;console.log('span',new Date(t0*1000).toISOString().slice(0,10),'to',new Date(t1*1000).toISOString().slice(0,10),'cut',new Date(cut*1000).toISOString().slice(0,10));
for(const mode of['don','ema','ema2'])for(const shorts of[false,true]){let T=[];for(const s of syms)T.push(...trades(D[s],mode,shorts));
 const a=T.filter(x=>x.t0<cut).map(x=>x.r),b=T.filter(x=>x.t0>=cut).map(x=>x.r);
 // equal-risk portfolio: each trade's pnl scaled so a stop-out = -0.5% equity, summed by exit day, cap not applied (reported as exposure caveat)
 const byDay=new Map();for(const x of T){const sc=0.005/x.risk;byDay.set(x.t,(byDay.get(x.t)||0)+x.r*sc)}const days=[...byDay.entries()].sort((p,q)=>p[0]-q[0]);let eq=1,pk=1,dd=0,ea=1,eb=1;for(const[d,r]of days){eq*=1+r;if(d<cut)ea*=1+r;else eb*=1+r;pk=Math.max(pk,eq);dd=Math.max(dd,1-eq/pk)}
 console.log(`${mode}${shorts?' long+short':' long-only '}: ALL ${stat(T.map(x=>x.r))} | older ${stat(a)} | newer ${stat(b)} | equal-risk equity x${eq.toFixed(2)} (older x${ea.toFixed(2)}, newer x${eb.toFixed(2)}) maxDD ${(dd*100).toFixed(0)}%`)}
