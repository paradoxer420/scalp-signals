// Rectangle breakout from Thomas Bulkowski, "Trading Classic Chart Patterns", as fixed rules (research41 "K2").
// index.html AND research41.mjs load this file, so the page runs exactly what was tested. Daily candles are [time,open,high,low,close].
(()=>{
const K=5,TICK=0.0002,HOLD=60;
// ATR and pivots (highest high / lowest low of the 5 days each side; a pivot is only used 5 days later)
function prep(R){const atr=[];let a=0;R.forEach((k,i)=>{const p=R[i-1]||k,tr=Math.max(k[2]-k[3],Math.abs(k[2]-p[4]),Math.abs(k[3]-p[4]));a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;atr.push(a)});
 const hi=[],lo=[];for(let p=K;p<R.length-K;p++){let h=true,l=true;for(let q=p-K;q<=p+K;q++){if(R[q][2]>R[p][2])h=false;if(R[q][3]<R[p][3])l=false}if(h)hi.push(p);if(l)lo.push(p)}
 return{atr,hi,lo}}
// a box with 2+ touches on each side that no close has left before day i (the page's "watch" list uses it)
function box(R,i,x){const A=x.atr[i],H=x.hi.filter(p=>p<=i-K&&p>=i-60),L=x.lo.filter(p=>p<=i-K&&p>=i-60);if(H.length<2||L.length<2)return null;
 const up=Math.max(...H.map(p=>R[p][2])),dn=Math.min(...L.map(p=>R[p][3])),th=H.filter(p=>R[p][2]>=up-0.75*A),tl=L.filter(p=>R[p][3]<=dn+0.75*A);
 if(th.length<2||tl.length<2||up-dn<3*A)return null;
 const start=Math.min(th[0],tl[0]);if(i-start<15)return null;
 for(let j=start;j<i;j++)if(R[j][4]>up||R[j][4]<dn)return null;
 return{up,dn,atr:A}}
// setup read at the close of day i: first close outside the box. Stop at the far side, target = box height beyond the break.
function rectangle(R,i,x){const b=box(R,i,x);if(!b)return null;const{up,dn}=b;
 const g=R[i][4]>up?1:R[i][4]<dn?-1:0;if(!g)return null;
 const level=g>0?up:dn,other=g>0?dn:up;return{g,level,sl:other*(1-g*TICK),tp:level+g*(up-dn)}}
// trade it from the next open: stop checked before target, out after HOLD days. Used for every pattern in research41.
function walk(R,i,q){const first=R[i+1],g=q.g;if(!first)return{state:'pending'};
 const entry=first[1],risk=g*(entry-q.sl)/entry;if(!(risk>0&&risk<=0.30&&g*(q.tp-entry)>0&&q.tp>0))return{state:'skip'};
 for(let j=i+1;j<R.length;j++){const k=R[j];
  if(g>0?k[3]<=q.sl:k[2]>=q.sl)return{state:'sl',entry,risk,j,ex:j===i+1?q.sl:g>0?Math.min(q.sl,k[1]):Math.max(q.sl,k[1])};
  if(g>0?k[2]>=q.tp*(1+TICK):k[3]<=q.tp*(1-TICK))return{state:'tp',entry,risk,j,ex:q.tp};
  if(j-i-1>=HOLD-1&&R[j+1])return{state:'time',entry,risk,j,ex:R[j+1][1]}}
 return{state:'open',entry,risk,j:R.length-1}}
globalThis.RECT={prep,box,rectangle,walk}})();
