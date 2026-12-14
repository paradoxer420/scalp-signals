// Shared helpers for research27/28: daily data, indicators, trade simulator (same rules and costs as research25/26), funding, stats, portfolio simulator.
import fs from 'node:fs';
export const FEE=0.0005,SLIP=0.001,SPEN=0.003,DAY=86400;
// SRC=all (research32+): every coin perp including delisted ones, from fetch32.mjs. Default: the 25-coin file used by research27-31.
export const ALL=process.env.SRC==='all';
// DELISTED=1 adds the coins Binance removed from its symbol list (fetch-delisted.mjs, research55)
const extra=f=>{if(!process.env.DELISTED)return{};const d=JSON.parse(fs.readFileSync(f));delete d.USDCUSDT;return d};
export const META=ALL?{...Object.fromEntries(Object.entries(extra('delisted-1d.json')).map(([s,v])=>[s,{st:'REMOVED',...v}])),...JSON.parse(fs.readFileSync('klines-1d-all.json'))}:null;
export const D=ALL?Object.fromEntries(Object.entries(META).map(([s,v])=>[s,v.k])):JSON.parse(fs.readFileSync('klines-1d.json')),syms=Object.keys(D);
export const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
export const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
// ---- funding (actual 8h rates; coins without a file get the 0.01%/8h default) ----
const FUND={},FA=ALL?{...extra('delisted-funding.json'),...JSON.parse(fs.readFileSync('funding-all.json'))}:null;for(const s of syms){let f=[];try{f=ALL?FA[s]||[]:JSON.parse(fs.readFileSync(`funding-${s}.json`))}catch{}const t=f.map(x=>+x[0]),cum=[0];f.forEach((x,i)=>cum.push(cum[i]+ +x[1]));FUND[s]={t,cum}}
const ub=(arr,v)=>{let lo=0,hi=arr.length;while(lo<hi){const m=(lo+hi)>>1;if(arr[m]<=v)lo=m+1;else hi=m}return lo};
export const fsum=(s,a,b)=>{const F=FUND[s];if(!F.t.length)return(b-a)/(8*3600)*0.0001;return F.cum[ub(F.t,b)]-F.cum[ub(F.t,a)]};
// ---- per-coin indicators ----
export function prep(s,fa=20,sl=50,mult=3){const K=D[s],c=K.map(k=>k[4]),a=ema(c,fa),b=ema(c,sl),A=atr(K),w=Math.max(51,sl+1),st=c.map((x,i)=>i<w?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),age=[];let run=0;
 for(let i=0;i<st.length;i++){run=st[i]===0?0:(i>0&&st[i]===st[i-1]?run+1:1);age.push(run)}
 // dead = delisted: its data really ends, so open trades must be closed there instead of being dropped
 const dead=ALL&&(META[s].st!=='TRADING');
 return{s,K,c,a,b,A,st,age,mult,dead,IDX:new Map(K.map((k,i)=>[k[0],i]))}}
export const X={};for(const s of syms)X[s]=prep(s);
export function donState(x,N,M){const K=x.K,c=x.c,n=K.length,o=new Array(n).fill(0);for(let i=N;i<n;i++){let hh=-Infinity,ll=Infinity,h2=-Infinity,l2=Infinity;for(let k=i-N;k<i;k++){hh=Math.max(hh,K[k][2]);ll=Math.min(ll,K[k][3])}for(let k=i-M;k<i;k++){h2=Math.max(h2,K[k][2]);l2=Math.min(l2,K[k][3])}
 const p=o[i-1];o[i]=c[i]>hh?1:c[i]<ll?-1:p===1&&c[i]>=l2?1:p===-1&&c[i]<=h2?-1:0}return o}
export function zArr(x,L){const c=x.c,n=c.length,z=new Array(n).fill(null),lr=c.map((v,i)=>i?Math.log(v/c[i-1]):0);for(let i=L;i<n;i++){let m=0;for(let k=i-L+1;k<=i;k++)m+=lr[k];m/=L;let v=0;for(let k=i-L+1;k<=i;k++)v+=(lr[k]-m)**2;z[i]=Math.log(c[i]/c[i-L])/(Math.sqrt(v/(L-1))*Math.sqrt(L))}return z}
export function tsState(x,L,tin,tout){const z=zArr(x,L),o=new Array(z.length).fill(0);for(let i=L;i<z.length;i++){const p=o[i-1];o[i]=z[i]>tin?1:z[i]<-tin?-1:p===1&&z[i]>tout?1:p===-1&&z[i]<-tout?-1:0}return o}
// ---- trades ----
export const slFlip=(x,i,g)=>(x.K[i+1]?x.K[i+1][1]:NaN)-g*(x.mult||3)*x.A[i];
export const slPB=(x,i,g)=>{const K=x.K,A=x.A;return g>0?Math.min(K[i][3],K[i-1][3])-0.5*A[i]:Math.max(K[i][2],K[i-1][2])+0.5*A[i]};
function mk(x,i,g,e,sl,ex,tx,stopped,sp,jx){const t0=x.K[i+1][0];return{s:x.s,g,i,t0,t1:tx,jx,e,sl,ex,sp,stopped,r:g*(ex/e-1),fu:-g*fsum(x.s,t0,tx),days:(tx-t0)/DAY,atrPct:x.A[i]/x.c[i]}}
// enter at the next open, stop checked daily, exit at the next open when exitFn(j) is true; null if the stop is over 20% away, {open:true} if still open at the end of data
export function sim(x,i,g,sl,exitFn){const K=x.K;if(i+1>=K.length)return{open:true};const e=K[i+1][1],sp=Math.abs(e-sl)/e;if(!(sp<=0.2&&(g>0?sl<e:sl>e)))return null;
 const hit=j=>g>0?K[j][3]<=sl:K[j][2]>=sl,fill=j=>ALL&&(g>0?K[j][1]<sl:K[j][1]>sl)?K[j][1]:sl; // a day that opens beyond the stop fills at the open
 for(let j=i+1;j<K.length-1;j++){if(hit(j))return mk(x,i,g,e,sl,fill(j),K[j][0],true,sp,j);if(exitFn(j))return mk(x,i,g,e,sl,K[j+1][1],K[j+1][0],false,sp,j)}
 if(x.dead){const j=K.length-1;return hit(j)?mk(x,i,g,e,sl,fill(j),K[j][0],true,sp,j):mk(x,i,g,e,sl,K[j][4],K[j][0]+DAY,false,sp,j)}
 return{open:true}}
export const net=(t,o={})=>t.r-2*FEE-2*(o.slip??SLIP)-(t.stopped?(o.spen??SPEN):0)+(o.nofund?0:t.fu);
export function runMode(x,mode,may){const T=[],K=x.K,c=x.c,a=x.a;let busy=0;
 for(let i=52;i<K.length-1;i++){if(i<busy)continue;const g=x.st[i];if(g===0)continue;
  const ok=mode==='pb'?x.st[i-1]===g&&(g>0?K[i][3]<=a[i]&&c[i]>a[i]&&c[i]>K[i][1]:K[i][2]>=a[i]&&c[i]<a[i]&&c[i]<K[i][1]):x.st[i-1]!==g;if(!ok||(may&&!may(i)))continue;
  const t=sim(x,i,g,mode==='pb'?slPB(x,i,g):slFlip(x,i,g),j=>x.st[j]!==g);if(!t)continue;if(t.open)break;t.kind=mode;T.push(t);busy=t.jx}
 return T}
// generic: enter when state S flips on (onset), 3 ATR stop, exit when the state is not g any more
export function runState(x,S,start=60){const T=[];let busy=0;for(let i=start;i<x.K.length-1;i++){if(i<busy)continue;const g=S[i];if(g===0||S[i-1]===g)continue;const t=sim(x,i,g,slFlip(x,i,g),j=>S[j]!==g);if(!t)continue;if(t.open)break;T.push(t);busy=t.jx}return T}
// ---- stats ----
export const pf=a=>{const w=a.filter(v=>v>0).reduce((s,v)=>s+v,0),l=-a.filter(v=>v<=0).reduce((s,v)=>s+v,0);return a.length?(l?w/l:99):NaN};
export const mean=a=>a.reduce((s,v)=>s+v,0)/(a.length||1);
export const stat=(a,f=net)=>{if(!a.length)return'n=0';const r=a.map(x=>f(x));return`n=${a.length} win ${(100*r.filter(v=>v>0).length/a.length).toFixed(0)}% avg ${(100*mean(r)).toFixed(2)}% PF ${pf(r).toFixed(2)}`};
export const pfs=(a,f=net)=>a.length?pf(a.map(x=>f(x))).toFixed(2):'-';
export function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// ---- portfolio simulator ----
// trades need: s,g,t0,t1,e,ex,sp,stopped,fu. opts: f (risk per trade, fraction of equity), cap (max open), rank(t)->score (higher first), fscale(t,dayIdx,eqHist)->multiplier, seed (random tie-break)
export function portfolio(trades,o={}){const f=o.f??0.005,cap=o.cap??10,lev=o.lev??3,rank=o.rank,fscale=o.fscale;const R=rng(o.seed??1);
 const T0=Math.min(...syms.map(s=>D[s][0][0])),T1=Math.max(...syms.map(s=>D[s].at(-1)[0])),nd=Math.round((T1-T0)/DAY)+1;
 const byDay=new Map();for(const t of trades){const d=Math.round((t.t0-T0)/DAY);if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(t)}
 let cash=1,open=[];const eq=new Array(nd).fill(1),ret=new Array(nd).fill(0),taken=[];const hist=[];
 for(let d=0;d<nd;d++){const tNow=T0+d*DAY,eqPrev=d?eq[d-1]:1;
  // exits first (positions whose exit day is today)
  const closeDue=()=>{const still=[];for(const p of open){if(p.t.t1<=tNow){const t=p.t;cash+=p.N*(t.g*(t.ex/t.e-1)-(FEE+SLIP)-(t.stopped?SPEN:0)+t.fu)}else still.push(p)}open=still};closeDue();
  // entries
  const cand=byDay.get(d)||[];if(cand.length){const keyed=cand.map(t=>({t,k:(rank?rank(t):0)+R()*1e-9}));keyed.sort((a,b)=>b.k-a.k);
   for(const {t} of keyed){if(open.length>=cap)break;if(o.perCoin&&open.some(p=>p.t.s===t.s))continue;const m=fscale?fscale(t,d,hist):1,N=eqPrev*f*m/t.sp,tot=open.reduce((s,p)=>s+p.N,0);if(tot+N>lev*eqPrev)continue;cash-=N*(FEE+SLIP);open.push({t,N});taken.push(t)}}
  closeDue(); // same-day stops
  // mark to market at today's close
  let un=0;for(const p of open){const x=X[p.t.s],i=x.IDX.get(tNow);if(i!=null)un+=p.N*p.t.g*(x.c[i]/p.t.e-1)}
  eq[d]=cash+un;ret[d]=eq[d]/eqPrev-1;hist.push(ret[d])}
 let pk=1,mdd=0;for(const v of eq){pk=Math.max(pk,v);mdd=Math.max(mdd,1-v/pk)}
 return{eq,ret,taken,nd,T0,mdd,cagr:Math.pow(eq[nd-1],365/nd)-1}}
export function metrics(ret,from=0,to=ret.length){const r=ret.slice(from,to),m=mean(r),sd=Math.sqrt(mean(r.map(v=>(v-m)**2))),dn=Math.sqrt(mean(r.map(v=>Math.min(v,0)**2)));let e=1,pk=1,dd=0;for(const v of r){e*=1+v;pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}const cg=Math.pow(e,365/r.length)-1;return{cagr:cg,mdd:dd,sharpe:sd?m/sd*Math.sqrt(365):0,sortino:dn?m/dn*Math.sqrt(365):0,calmar:dd?cg/dd:0,tot:e-1}}
// ---- features measured on the signal day (no look-ahead) ----
export function z60(x,i,g){if(i<60)return null;let m=0;const r=[];for(let k=i-59;k<=i;k++){r.push(Math.log(x.c[k]/x.c[k-1]));m+=r[r.length-1]}m/=60;const sd=Math.sqrt(r.reduce((s,v)=>s+(v-m)**2,0)/59);return g*Math.log(x.c[i]/x.c[i-60])/(sd*Math.sqrt(60))}
export function ret20pct(s,i,g){const t=X[s].K[i][0],me=X[s].c[i]/X[s].c[i-20]-1;let below=0,tot=0;for(const o of syms){const x=X[o],j=x.IDX.get(t);if(j==null||j<20)continue;tot++;if(x.c[j]/x.c[j-20]-1<me)below++}const p=tot>1?below/(tot-1):0.5;return g>0?p:1-p}
export function addFeatures(trades){for(const t of trades){const x=X[t.s];t.f={z:z60(x,t.i,t.g)??0,dist:t.g*(x.c[t.i]-x.b[t.i])/x.A[t.i],atrPct:t.atrPct,age:x.age[t.i],rs20:t.i>=20?ret20pct(t.s,t.i,t.g):0.5}}return trades}
