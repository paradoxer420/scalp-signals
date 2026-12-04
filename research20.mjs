// BTC as direction decision maker + lagging coins. Pre-set variants only, fee 0.05%/side.
// PART A (daily swing, research18 rule): split the 577 swing trades by BTC daily state at the signal day (EMA20/50 up=+1, down=-1, mixed=0): aligned / mixed / against, and by relative strength (coin 20-day return minus BTC 20-day return, in the trade's direction): leading vs lagging.
// PART B (1h, 187 days, 50 coins): when BTC's 4h move is >= X% (X in 1.0, 1.5, 2.5), enter coins that moved less than 25% of BTC's move (lagging) in BTC's direction at the next open; hold 6h or stop at 1.5 ATR(1h) (stop first if both). Control: every coin regardless of lag. Older/newer halves by time.
import fs from 'node:fs';
const FEE=0.0005;
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2):'inf'}`};
// ---- PART A
const D=JSON.parse(fs.readFileSync('klines-1d.json')),B=D.BTCUSDT;if(!B){console.log('no BTC daily');process.exit()}
const bc=B.map(k=>k[4]),b20=ema(bc,20),b50=ema(bc,50),bst=new Map();B.forEach((k,i)=>bst.set(k[0],{s:i<51?0:bc[i]>b50[i]&&b20[i]>b50[i]?1:bc[i]<b50[i]&&b20[i]<b50[i]?-1:0,i}));
const A=[];
for(const s of Object.keys(D)){const K=D[s],c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),R=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0);let pos=null;
 for(let i=1;i<K.length-1;i++){const w=st[i];
  if(pos){let ex=null;if(pos.g>0?K[i][3]<=pos.sl:K[i][2]>=pos.sl)ex=pos.sl;else if(w!==pos.g)ex=K[i+1][1];if(ex!=null){A.push({...pos,r:pos.g*(ex/pos.e-1)-2*FEE});pos=null}}
  if(!pos&&w!==0&&st[i-1]!==w){const e=K[i+1][1],sl=e-w*3*R[i];if(Math.abs(e-sl)/e>0.2)continue;const bb=bst.get(K[i][0]);if(!bb)continue;const j=bb.i,rb=j>=20?bc[j]/bc[j-20]-1:0,rc=i>=20?c[i]/c[i-20]-1:0;pos={g:w,e,sl,t0:K[i+1][0],btc:bb.s,rs:(rc-rb)*w}}}}
const cut=(Math.min(...A.map(x=>x.t0))+Math.max(...A.map(x=>x.t0)))/2,P=(f)=>{const T=A.filter(f);return`${stat(T.map(x=>x.r))} | older ${stat(T.filter(x=>x.t0<cut).map(x=>x.r))} | newer ${stat(T.filter(x=>x.t0>=cut).map(x=>x.r))}`};
console.log('PART A: swing trades by BTC daily state at the signal');console.log(' all           ',P(()=>true));
console.log(' BTC aligned   ',P(x=>x.btc===x.g));console.log(' BTC mixed     ',P(x=>x.btc===0));console.log(' BTC against   ',P(x=>x.btc===-x.g));
console.log(' coin LEADING BTC (20d RS>0 in trade dir)',P(x=>x.rs>0));console.log(' coin LAGGING BTC (RS<=0)               ',P(x=>x.rs<=0));
console.log(' aligned & leading',P(x=>x.btc===x.g&&x.rs>0));console.log(' aligned & lagging',P(x=>x.btc===x.g&&x.rs<=0));
// ---- PART B
const C=JSON.parse(fs.readFileSync('klines-cache.json')),syms=Object.keys(C).filter(k=>k.endsWith('1hUSDT')||k.endsWith('1h')).map(k=>k.replace(/1h$/,'')),btc=C.BTCUSDT1h,bi=new Map(btc.map((k,i)=>[k[0],i]));
console.log('\nPART B: 1h lag catch-up, coins',syms.length,'BTC candles',btc.length);
for(const X of[0.01,0.015,0.025]){const T={lag:[],all:[]};const evs=new Set();
 for(const s of syms){if(s==='BTCUSDT')continue;const K=C[s+'1h'];if(!K||K.length<100)continue;const R=atr(K),ki=new Map(K.map((k,i)=>[k[0],i]));
  for(let i=5;i<K.length-8;i++){const bj=bi.get(K[i][0]);if(bj==null||bj<5)continue;const rb=btc[bj][4]/btc[bj-4][4]-1;if(Math.abs(rb)<X)continue;const g=Math.sign(rb),ra=K[i][4]/K[i-4][4]-1,lag=ra*g<0.25*Math.abs(rb);
   const e=K[i+1][1],sl=e-g*1.5*R[i];if(Math.abs(e-sl)/e<0.003)continue;let ex=null;for(let k=i+1;k<=i+6;k++){if(g>0?K[k][3]<=sl:K[k][2]>=sl){ex=sl;break}}if(ex==null)ex=K[i+6][4];
   const t={t:K[i][0],r:g*(ex/e-1)-2*FEE};T.all.push(t);if(lag){T.lag.push(t);evs.add(K[i][0])}}}
 const sp=a=>{a.sort((p,q)=>p.t-q.t);const m=a.length>>1;return`${stat(a.map(x=>x.r))} | older ${stat(a.slice(0,m).map(x=>x.r))} | newer ${stat(a.slice(m).map(x=>x.r))}`};
 console.log(` BTC 4h move>=${X*100}%: LAGGING coins ${sp(T.lag)} (distinct BTC hours ${evs.size})`);console.log(`                    all coins (control) ${sp(T.all)}`)}
