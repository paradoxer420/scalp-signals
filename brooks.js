// Price-action setups from Al Brooks, "Trading Price Action: Trading Ranges", turned into exact rules (the book itself relies on judgement).
// index.html AND research40.mjs load this file, so the page runs exactly what was tested. Candles are {t,o,h,l,c}, oldest first.
// A setup is read when bar i closes: a STOP order good for bar i+1 only. g = 1 long, -1 short.
(()=>{
const TICK=0.0002,HOLD=24;
function prep(C){const e20=[],atr=[];let e=C[0].c,a=0;
 for(let i=0;i<C.length;i++){const k=C[i],p=C[i-1]||k,tr=Math.max(k.h-k.l,Math.abs(k.h-p.c),Math.abs(k.l-p.c));e=k.c*2/21+e*19/21;a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;e20.push(e);atr.push(a)}
 return{e20,atr}}
// a strong signal bar: body in the trade's direction, closing in that third of the bar
const strong=(k,g)=>k.h>k.l&&g*(k.c-k.o)>0&&(g>0?k.c-k.l:k.h-k.c)/(k.h-k.l)>=2/3;
const order=(g,k,extreme,target)=>{const trig=(g>0?k.h:k.l)*(1+g*TICK),sl=extreme*(1-g*TICK);return{g,trig,sl,tp:target??trig+2*(trig-sl),risk:g*(trig-sl)/trig}};

// SECOND ENTRY with the trend ("high 2" / "low 2"): after the swing extreme, one failed try to resume, then a second pause bar to enter from. Target 2x the risk.
function second(C,i,g,x){if(i<56)return null;const k=C[i];if(!strong(k,g)||g*(k.c-x.e20[i])<=0)return null;
 const ext=j=>g>0?C[j].h:-C[j].l;if(ext(i)>ext(i-1))return null;
 let p=i-19;for(let j=i-18;j<=i;j++)if(ext(j)>=ext(p))p=j;if(i-p<3)return null;
 let tries=0,paused=false;for(let j=p+1;j<=i;j++){if(ext(j)>ext(j-1)){if(paused)tries++;paused=false}else paused=true}
 if(tries!==1)return null;
 let far=g>0?Infinity:-Infinity;for(let j=p+1;j<=i;j++)far=g>0?Math.min(far,C[j].l):Math.max(far,C[j].h);
 const s=order(g,k,far);return s.risk>=0.01&&s.risk<=0.08?s:null}

// sideways market: the 20-bar average barely moved and price crossed it 4+ times in 48 bars
function sideways(C,i,x){if(i<68||Math.abs(x.e20[i]-x.e20[i-20])>=x.atr[i])return false;let n=0;for(let j=i-47;j<=i;j++)if((C[j].c>x.e20[j])!==(C[j-1].c>x.e20[j-1]))n++;return n>=4}
function box(C,b){let hi=-Infinity,lo=Infinity;for(let j=b-48;j<b;j++){hi=Math.max(hi,C[j].h);lo=Math.min(lo,C[j].l)}return{hi,lo}}

// FADE A FAILED BREAKOUT of a sideways market: price closed outside the 48-bar box, then the 2nd strong bar back the other way. Target = middle of the box, only if it is at least as far as the stop.
function fade(C,i,g,x){if(i<130||!strong(C[i],g))return null;
 for(let b=i-10;b<i;b++){const{hi,lo}=box(C,b);if(!(g<0?C[b].c>hi:C[b].c<lo)||!sideways(C,b-1,x))continue;
  let n=0,far=g<0?-Infinity:Infinity;for(let j=b;j<=i;j++){if(j>b&&strong(C[j],g))n++;far=g<0?Math.max(far,C[j].h):Math.min(far,C[j].l)}
  if(n!==2)return null;
  const s=order(g,C[i],far,(hi+lo)/2);return s.risk>=0.006&&s.risk<=0.08&&g*(s.tp-s.trig)/s.trig>=s.risk?s:null}
 return null}

// follow the order placed at bar i: stop checked before target, the entry bar can stop but never reach the target, out after HOLD bars
function walk(C,i,s){const g=s.g,first=C[i+1];if(!first)return{state:'pending'};
 if(!(g>0?first.h>=s.trig:first.l<=s.trig))return{state:'nofill'};
 const entry=g>0?Math.max(s.trig,first.o):Math.min(s.trig,first.o);
 for(let j=i+1;j<C.length;j++){const k=C[j];
  if(g>0?k.l<=s.sl:k.h>=s.sl)return{state:'sl',entry,j,ex:j===i+1?s.sl:g>0?Math.min(s.sl,k.o):Math.max(s.sl,k.o)};
  if(j>i+1&&(g>0?k.h>=s.tp*(1+TICK):k.l<=s.tp*(1-TICK)))return{state:'tp',entry,j,ex:s.tp};
  if(j-i-1>=HOLD-1&&C[j+1])return{state:'time',entry,j,ex:C[j+1].o}}
 return{state:'open',entry,j:C.length-1}}
globalThis.BROOKS={prep,second,fade,sideways,box,walk,strong}})();
