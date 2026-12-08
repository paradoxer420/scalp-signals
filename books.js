// Entry rules from three scalping books, rebuilt from plain candles (research42). The page AND research42.mjs load this file.
// Sources: "The Cryptocurrency Scalping Playbook" (D. O'Niell), "High Probability Scalping Strategy Playbook" (Z. Carson),
// "Forex Price Action Scalping" (B. Volman). Candles are [time,open,high,low,close,volume]. g = +1 long, -1 short.
(()=>{
const ema=(a,n)=>{const k=2/(n+1);let p=a[0];return a.map((x,i)=>p=i?x*k+p*(1-k):x)};
const sma=(a,n)=>{let s=0;return a.map((x,i)=>{s+=x;if(i>=n)s-=a[i-n];return i>=n-1?s/n:NaN})};
const wma=(a,n)=>a.map((x,i)=>{if(i<n-1)return NaN;let s=0;for(let k=0;k<n;k++)s+=a[i-k]*(n-k);return s/(n*(n+1)/2)});
const hma=(a,n)=>{const h=wma(a,n>>1),f=wma(a,n);return wma(h.map((v,i)=>2*v-f[i]),Math.round(Math.sqrt(n)))};
const std=(a,n,m)=>a.map((x,i)=>{if(i<n-1)return NaN;let s=0;for(let k=0;k<n;k++)s+=(a[i-k]-m[i])**2;return Math.sqrt(s/n)});
const rma=(a,n)=>{let p=0;return a.map((x,i)=>p=i<n?(p*i+x)/(i+1):(p*(n-1)+x)/n)};
const rsi=(c,n)=>{const u=rma(c.map((x,i)=>i?Math.max(x-c[i-1],0):0),n),d=rma(c.map((x,i)=>i?Math.max(c[i-1]-x,0):0),n);return u.map((v,i)=>i<n?NaN:d[i]===0?100:100-100/(1+v/d[i]))};
// NaN-safe average of an oscillator that starts late
const smaOf=(a,n)=>{const f=a.findIndex(v=>v===v);if(f<0)return a.slice();return a.slice(0,f).concat(sma(a.slice(f),n))};
const wmaOf=(a,n)=>{const f=a.findIndex(v=>v===v);if(f<0)return a.slice();return a.slice(0,f).concat(wma(a.slice(f),n))};

function prep(R){const n=R.length,o=R.map(k=>k[1]),h=R.map(k=>k[2]),l=R.map(k=>k[3]),c=R.map(k=>k[4]),v=R.map(k=>k[5]);
 const tr=c.map((x,i)=>i?Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1])):h[i]-l[i]),atr=rma(tr,14);
 const up=h.map((x,i)=>i&&x-h[i-1]>l[i-1]-l[i]?Math.max(x-h[i-1],0):0),dn=l.map((x,i)=>i&&l[i-1]-x>h[i]-h[i-1]?Math.max(l[i-1]-x,0):0);
 const pu=rma(up,14),pd=rma(dn,14),adx=rma(pu.map((u,i)=>{const a=u/(atr[i]||1),b=pd[i]/(atr[i]||1);return a+b?100*Math.abs(a-b)/(a+b):0}),14);
 const r14=rsi(c,14),st=r14.map((x,i)=>{if(i<28)return NaN;let a=Infinity,b=-Infinity;for(let k=0;k<14;k++){a=Math.min(a,r14[i-k]);b=Math.max(b,r14[i-k])}return b>a?100*(x-a)/(b-a):50}),stK=smaOf(st,8);
 const tp=c.map((x,i)=>(h[i]+l[i]+x)/3),pf=tp.map((x,i)=>i&&x>tp[i-1]?x*v[i]:0),nf=tp.map((x,i)=>i&&x<tp[i-1]?x*v[i]:0),sp=sma(pf,21),sn=sma(nf,21),mfi=sp.map((x,i)=>x!==x?NaN:sn[i]===0?100:100-100/(1+x/sn[i]));
 // Parabolic SAR: dir[i] = +1 when the dots are below price
 const dir=Array(n).fill(1);{let d=1,sar=l[0],ep=h[0],af=0.02;for(let i=1;i<n;i++){sar+=af*(ep-sar);
   if(d>0){sar=Math.min(sar,l[i-1],l[i-2]??l[i-1]);if(l[i]<sar){d=-1;sar=ep;ep=l[i];af=0.02}else if(h[i]>ep){ep=h[i];af=Math.min(0.2,af+0.02)}}
   else{sar=Math.max(sar,h[i-1],h[i-2]??h[i-1]);if(h[i]>sar){d=1;sar=ep;ep=h[i];af=0.02}else if(l[i]<ep){ep=l[i];af=Math.min(0.2,af+0.02)}}dir[i]=d}}
 const ar=(a,best)=>a.map((x,i)=>{if(i<14)return NaN;let at=i;for(let k=1;k<=14;k++)if(best(a[i-k],a[at]))at=i-k;return 100*(14-(i-at))/14});
 const kama=[];for(let i=0;i<n;i++){if(i<30){kama.push(c[i]);continue}let vol=0;for(let k=0;k<30;k++)vol+=Math.abs(c[i-k]-c[i-k-1]);const er=vol?Math.abs(c[i]-c[i-30])/vol:0,sc=(er*(2/3-2/31)+2/31)**2;kama.push(kama[i-1]+sc*(c[i]-kama[i-1]))}
 const m40=sma(c,40),s40=std(c,40,m40),mr=smaOf(r14,20),f=mr.findIndex(x=>x===x),sr=r14.map((x,i)=>{if(i<f||f<0)return NaN;let s=0;for(let k=0;k<20;k++)s+=(r14[i-k]-mr[i])**2;return Math.sqrt(s/20)});
 const lows=[],highs=[];for(let p=3;p<n-3;p++){let lo=true,hi=true;for(let q=p-3;q<=p+3;q++){if(l[q]<l[p])lo=false;if(h[q]>h[p])hi=false}if(lo)lows.push(p);if(hi)highs.push(p)}
 const e20=ema(c,20);
 return{n,o,h,l,c,v,atr,adx,r14,r5:rsi(c,5),r8:rsi(c,8),stK,stD:smaOf(stK,3),mfi,mfiS:smaOf(mfi,18),rw:wmaOf(r14,30),dir,
  aUp:ar(h,(a,b)=>a>b),aDn:ar(l,(a,b)=>a<b),kama,hma30:hma(c,30),hma50:hma(c,50),hma65:hma(c,65),e20,e200:ema(c,200),e500:ema(c,500),
  s200:sma(c,200),s500:sma(c,500),vAvg:sma(v,20),bbU:m40.map((m,i)=>m+2*s40[i]),bbL:m40.map((m,i)=>m-2*s40[i]),
  kcU:e20.map((m,i)=>m+1.5*atr[i]),kcL:e20.map((m,i)=>m-1.5*atr[i]),rbU:mr.map((m,i)=>m+1.5*sr[i]),rbL:mr.map((m,i)=>m-1.5*sr[i]),lows,highs}}

// cross in direction g on bar i (a, b are arrays or numbers)
const at=(a,i)=>typeof a==='number'?a:a[i];
const cross=(g,a,b,i)=>g*(at(a,i)-at(b,i))>0&&g*(at(a,i-1)-at(b,i-1))<=0;
const recent=(i,n,f)=>{for(let j=i;j>i-n&&j>1;j--)if(f(j))return true;return false};
const flip=(x,i,g)=>x.dir[i]===g&&x.dir[i-1]!==g;
// an RSI-like value read from the trade's side (short mirrors long)
const m=(g,v)=>g>0?v:100-v;
const wick=(x,g,i)=>g>0?x.l[i]:x.h[i];

// Market entries: true = enter at the next candle's open. own = the book's exit, read at a candle close.
const E=[
 {id:'stoch',name:'Hull + Stoch RSI',book:'Carson',filter:'e500',
  hit:(x,i,g)=>cross(g,x.c,x.hma30,i)&&m(g,x.stK[i])<50&&g*(x.stK[i]-x.stD[i])>0&&recent(i,4,j=>cross(g,x.stK,x.stD,j)),
  own:(x,i,g)=>cross(-g,x.c,x.hma30,i)},
 {id:'rsiwma',name:'RSI/WMA + Hull',book:"O'Niell, Carson",filter:'e500',
  hit:(x,i,g)=>cross(g,x.c,x.hma50,i)&&g*(x.r14[i]-x.rw[i])>0&&recent(i,4,j=>cross(g,x.r14,x.rw,j)),
  own:(x,i,g)=>cross(-g,x.c,x.hma50,i)},
 {id:'bbrsi',name:'Bollinger bounce',book:"O'Niell, Carson",filter:'range',
  hit:(x,i,g)=>cross(g,x.r5,g>0?30:70,i)&&recent(i,5,j=>g*(wick(x,g,j)-(g>0?x.bbL:x.bbU)[j])<0),
  own:(x,i,g)=>g>0?x.h[i]>=x.bbU[i]:x.l[i]<=x.bbL[i]},
 {id:'kelt',name:'Keltner bounce',book:"O'Niell",filter:'range',
  hit:(x,i,g)=>cross(g,x.r5,g>0?30:70,i)&&recent(i,3,j=>g*(wick(x,g,j)-(g>0?x.kcL:x.kcU)[j])<=0),
  own:(x,i,g)=>g>0?x.h[i]>=x.kcU[i]:x.l[i]<=x.kcL[i]},
 {id:'psar',name:'SAR flip + RSI',book:"O'Niell",filter:'e200',
  hit:(x,i,g)=>flip(x,i,g)&&m(g,x.r14[i])>50,
  own:(x,i,g)=>x.dir[i]===-g||m(g,x.r14[i])>70},
 {id:'mfi',name:'Money flow + Hull',book:'Carson',filter:'e200',
  hit:(x,i,g)=>cross(g,x.c,x.hma65,i)&&recent(i,4,j=>cross(g,x.mfi,x.mfiS,j)&&m(g,x.mfi[j])<50),
  own:(x,i,g)=>g*(x.c[i]-x.hma65[i])<0},
 {id:'aroon',name:'Aroon + KAMA',book:"O'Niell",filter:'none',
  hit:(x,i,g)=>{const f=j=>cross(g,x.r8,50,j),a=j=>g>0?cross(1,x.aUp,x.aDn,j):cross(1,x.aDn,x.aUp,j);return g*(x.c[i]-x.kama[i])>0&&((f(i)&&recent(i,3,a))||(a(i)&&recent(i,3,f)))},
  own:(x,i,g)=>g*(x.aUp[i]-x.aDn[i])<0||g*(x.c[i]-x.kama[i])<0},
 {id:'rsibb',name:'RSI band reversal',book:"O'Niell",filter:'none',
  hit:(x,i,g)=>cross(g,x.r14,g>0?x.rbL:x.rbU,i),
  own:(x,i,g)=>cross(-g,x.r14,g>0?x.rbU:x.rbL,i)},
 {id:'div',name:'RSI divergence + SAR',book:"O'Niell",filter:'e500',
  hit:(x,i,g)=>{if(!flip(x,i,g))return false;const P=g>0?x.lows:x.highs;let a=0,b=P.length;while(a<b){const q=(a+b)>>1;P[q]<=i-3?a=q+1:b=q}
   const p2=P[a-1],p1=P[a-2];return p1!==undefined&&i-p2<=10&&p2-p1>=5&&p2-p1<=40&&g*(wick(x,g,p2)-wick(x,g,p1))<0&&g*(x.r14[p2]-x.r14[p1])>0},
  own:(x,i,g)=>x.dir[i]===-g},
 {id:'engbrk',name:'Engulfing breakout',book:"O'Niell",filter:'none',
  hit:(x,i,g)=>{if(!(x.v[i]>2*x.vAvg[i-1])||!(g*(x.c[i]-x.o[i])>0&&g*(x.c[i-1]-x.o[i-1])<0&&g*(x.c[i]-x.o[i-1])>=0))return false;
   for(let j=i-24;j<i;j++)if(g*(x.c[i]-(g>0?x.h:x.l)[j])<=0)return false;return true},
  own:(x,i,g)=>g*(x.c[i]-x.e20[i])<0},
];

// Volman's pullback setups: a stop order beyond the signal candle, valid for the next candle only. Returns {level, stop} or null.
const dd=(x,i,g)=>{if(!(g*(x.e20[i]-x.e20[i-5])>0))return null;const A=x.atr[i];
 for(const j of[i-1,i])if(!(x.h[j]-x.l[j]<=A&&Math.abs(x.c[j]-x.o[j])<=0.35*(x.h[j]-x.l[j])))return null;
 const far=g>0?Math.min(x.l[i-2],x.l[i-1],x.l[i]):Math.max(x.h[i-2],x.h[i-1],x.h[i]),d=g*(far-x.e20[i]);
 if(!(d<=0.3*A&&d>=-A))return null;
 return{level:g>0?Math.max(x.h[i-1],x.h[i]):Math.min(x.l[i-1],x.l[i]),stop:g>0?Math.min(x.l[i-1],x.l[i]):Math.max(x.h[i-1],x.h[i])}};
const fb=(x,i,g)=>{const hi=g>0?x.h:x.l,lo=g>0?x.l:x.h,A=x.atr[i];let p=i-8;for(let j=i-8;j<i;j++)if(g*(hi[j]-hi[p])>=0)p=j;
 if(p>i-2)return null;for(let j=p+1;j<=i;j++)if(g*(hi[j]-hi[j-1])>0)return null;
 let base=lo[p];for(let j=p-6;j<=p;j++)if(g*(lo[j]-base)<0)base=lo[j];const move=g*(hi[p]-base);if(!(move>=3*x.atr[p]))return null;
 let back=lo[p+1];for(let j=p+1;j<=i;j++)if(g*(lo[j]-back)<0)back=lo[j];const r=g*(hi[p]-back)/move;
 if(!(r>=0.3&&r<=0.65&&g*(lo[i]-x.e20[i])<=0.5*A))return null;
 return{level:hi[i],stop:g>0?Math.min(x.l[i-1],x.l[i]):Math.max(x.h[i-1],x.h[i])}};
const S=[{id:'dd',name:'Double doji break',book:'Volman',filter:'none',at:dd},{id:'fb',name:'First pullback break',book:'Volman',filter:'none',at:fb}];

// stop for a market entry at price e after signal bar i: beyond the last 5 candles, kept between 1 and 4 ATR away
function stopFor(x,i,g,e){let far=wick(x,g,i);for(let j=i-4;j<i;j++)if(g*(wick(x,g,j)-far)<0)far=wick(x,g,j);
 const d=Math.min(Math.max(g*(e-far)+0.1*x.atr[i],x.atr[i]),4*x.atr[i]);return e-g*d}
const FILTERS={none:()=>true,e200:(x,i,g)=>g*(x.c[i]-x.e200[i])>0,e500:(x,i,g)=>g*(x.c[i]-x.e500[i])>0,
 trend:(x,i)=>x.adx[i]>=25,range:(x,i)=>x.adx[i]<25,vol:(x,i)=>x.v[i]>=1.5*x.vAvg[i-1]};
// one trade: entry at candle j (price e), stop sl. Stop is checked first; a target needs the price to trade through it.
function trade(R,x,j,g,e,sl,kind,own,step,stopEntry){const tp=kind==='2R'?e+2*g*(e-sl):kind==='1R'?e+g*Math.abs(e-sl):null,limit=kind==='2R'||kind==='1R'?48:96;let s=sl,best=e;
 for(let q=j;q<R.length;q++){const k=R[q];
  if(g>0?k[3]<=s:k[2]>=s)return{q,ex:q===j?s:g>0?Math.min(s,k[1]):Math.max(s,k[1]),stopped:true,tx:k[0]+step/2};
  if(tp!==null&&!(stopEntry&&q===j)&&(g>0?k[2]>tp:k[3]<tp))return{q,ex:tp,maker:true,tx:k[0]+step/2};
  const next=R[q+1];if(!next||next[0]!==k[0]+step)return{q,ex:k[4],tx:k[0]+step,end:!next};
  if((own&&own(x,q,g))||q-j+1>=limit)return{q,ex:next[1],tx:next[0]};
  if(kind==='trail'){if(g*(k[4]-best)>0)best=k[4];const t=best-3*g*x.atr[q];if(g*(t-s)>0&&g*(k[4]-t)>0)s=t}}
 return null}
// The one combination that passed in research42: long only, 1h, Bollinger bounce AND Aroon turn within 4 candles while ADX>=25, 2R target.
// 'fire' = enter at the next open; 'half' = one of the two is there and the other can still arrive.
function pick(x,i){const B=E.find(e=>e.id==='bbrsi'),A=E.find(e=>e.id==='aroon'),dirAt=(e,j)=>e.hit(x,j,1)?1:e.hit(x,j,-1)?-1:0,near=(e,j,g,n=4)=>{for(let q=0;q<n;q++)if(dirAt(e,j-q)===g)return true;return false};
 if(!(x.adx[i]>=25))return null;const fb=dirAt(B,i),fa=dirAt(A,i),dir=fb&&near(A,i,fb)?fb:fa&&near(B,i,fa)?fa:0; // same order as research42's pair list
 if(dir)return dir===1?'fire':null;
 const b=near(B,i,1,3),a=near(A,i,1,3);return b!==a&&!near(b?A:B,i,1)?'half':null}
globalThis.BOOKS={prep,E,S,FILTERS,stopFor,trade,pick}})();
