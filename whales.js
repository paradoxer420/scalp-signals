// "Follow the whales" signals from Binance's own big-trader figures (research43). The page AND research43.mjs load this file.
// Per hourly candle: oi = open interest in coins, top = long/short ratio of the biggest accounts' positions, crowd = long/short ratio of all accounts.
(()=>{
const W=336,H=3600; // 14 days of hours (the live feed only serves 500)
const share=r=>r/(1+r);
// how unusual v[i] is against the W values before it
function zscore(v){let n=0,s=0,q=0;return v.map((x,i)=>{let z=NaN;
  if(n>=0.8*W&&x===x){const m=s/n,d=Math.sqrt(Math.max(q/n-m*m,0));if(d>1e-12)z=(x-m)/d}
  if(x===x){n++;s+=x;q+=x*x}const old=i>=W?v[i-W]:NaN;if(old===old){n--;s-=old;q-=old*old}return z})}
// T = candle open times (s), c = closes, m = [oi,top,crowd] or undefined for each candle
function prep(T,c,m){const back=(i,k)=>i>=k&&T[i-k]===T[i]-k*H&&m[i]&&m[i-k];
 const ds=T.map((_,i)=>back(i,24)?share(m[i][1])-share(m[i-24][1]):NaN),gap=T.map((_,i)=>m[i]?share(m[i][1])-share(m[i][2]):NaN);
 const doi=T.map((_,i)=>back(i,4)?m[i][0]/m[i-4][0]-1:NaN),ret=T.map((_,i)=>back(i,4)?c[i]/c[i-4]-1:0);
 return{add:zscore(ds),gap:zscore(gap),oi:zscore(doi),ret}}
// +1 long, -1 short, 0 nothing. A signal fires on the hour the reading first becomes unusual.
const edge=(z,i,k)=>z[i]>=k&&!(z[i-1]>=k)?1:z[i]<=-k&&!(z[i-1]<=-k)?-1:0;
const SIGNALS=[
 {id:'add',name:'Whales adding',hit:(x,i,k=2)=>edge(x.add,i,k)},
 {id:'gap',name:'Whales against the crowd',hit:(x,i,k=2)=>edge(x.gap,i,k)},
 {id:'push',name:'New money pushing',hit:(x,i,k=2)=>edge(x.oi,i,k)===1?Math.sign(x.ret[i]):0},
 {id:'flush',name:'Forced exit bounce',hit:(x,i,k=2)=>edge(x.oi,i,k)===-1?-Math.sign(x.ret[i])||0:0},
];
// The rule that passed ('add', long): limit buy at the signal close, filled if the next candle trades below it, stop 4 ATR under, sell after 24 hours.
// This walks a filled trade from candle j. R = [t,o,h,l,c]; needs books.js.
const walk=(R,j,e,sl)=>globalThis.BOOKS.trade(R,null,j,1,e,sl,'hold',(_,q)=>q-j+1>=24,H,true);
globalThis.WHALES={W,SIGNALS,zscore,prep,walk}})();
