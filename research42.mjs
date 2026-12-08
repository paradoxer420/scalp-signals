// research42: the rules from three scalping books (books.js), alone, with filters, and in pairs. (asked 2026-12-08: "combine and permutate")
// The gamma-scalping book needs options and the "101" book states no testable rule: both left out. Rules built on paid TradingView scripts are left out.
// PRE-REGISTERED before it ran. Nothing is changed after the results.
//  Entries: 10 market entries + 2 Volman stop entries = 12 singles; every pair of the 10 market entries (both fire within 4 candles) = 45 pairs.
//  Filters (7): none, side of EMA200, side of EMA500, with the daily trend, ADX>=25, ADX<25, volume 1.5x.
//  Exits: the book's own exit (singles only), 2R target with 48-candle time stop, 3-ATR trailing stop. Own and trail also end after 96 candles.
//  Directions (3): both, long only, short only (short only is the owner's idea after seeing recent data, so it is judged on the same strict gate).
//  Timeframes: 1h and 4h. TOTAL = (12x3 + 45x2) x 7 x 3 x 2 = 5,292 configurations. About 130 things were tried earlier in this project.
//  Coins: point-in-time top 30, delisted included. Costs: fee 0.05% + slippage 0.05% per side, stops 0.1% worse, 2R target is a limit at 0.02%, actual funding.
//  SELECTION uses 2022-01 to 2025-05 ONLY: 300+ trades, profit factor 1.05+, above 1 in at least 3 of the 4 years; ranked by the WORST year.
//   Finalists: the top 3 with different entries, plus the best short-only one.
//  PASS = in 2025-06 onwards: 200+ trades and profit factor above 1 in BOTH halves (split 2026-03-01).
//  CONTROL: the same pipeline with every signal moved 1009 candles away from its real place, to count how many pass by luck.
//  Also reported, not used for choosing: each book rule exactly as written, on 15m candles (the books' own timeframe, only about 6 months of data).
// RE-RUN 2026-12-08 after a bug fix in books.js: short 2R targets sat on the wrong side of the entry. Rules and gates unchanged.
// Usage: node --max-old-space-size=8192 research42.mjs
import fs from 'node:fs';
import './books.js';
import {member,fsum,ema} from './research35.mjs';
import {series} from './research38.mjs';
const {prep,E,S,FILTERS,stopFor,trade}=globalThis.BOOKS,H=3600,DAY=86400,T=d=>Date.parse(d)/1000;
const OLD0=T('2022-01-01'),NEW0=T('2025-06-01'),NEWMID=T('2026-03-01'),CUTS=[T('2023-01-01'),T('2024-01-01'),T('2025-01-01'),NEW0,NEWMID];
const DAILY=JSON.parse(fs.readFileSync('klines-1d-all.json'));
function dayTrend(s){const k=DAILY[s]?.k;if(!k)return()=>0;const c=k.map(x=>x[4]),a=ema(c,20),b=ema(c,50),st=c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0);
 return t=>{let lo=0,hi=k.length;while(lo<hi){const m=(lo+hi)>>1;k[m][0]+DAY<=t?lo=m+1:hi=m}return lo?st[lo-1]:0}}
const FNAMES=['none','e200','e500','day','trend','range','vol'],XNAMES=['own','2R','trail'],DNAMES=['both','long','short'];
const ALL=[...E.map(e=>e.id),...S.map(e=>e.id)];
const SETS=[...ALL.map(id=>[id]),...E.flatMap((a,i)=>E.slice(i+1).map(b=>[a.id,b.id]))];

export const net=(s,g,t0,e,t)=>g*(t.ex/e-1)-0.001-(t.maker?0.0002:0.001)-(t.stopped?0.001:0)-g*fsum(s,t0,t.tx);

// signal lists of one coin: set key -> [[i,g,level,stop]]
export function signals(x,shift){const n=x.n,from=520,out={},mv=i=>shift?from+((i-from+1009)%(n-1-from)):i,fires={};
 if(n<from+50)return null;
 for(const e of E){const a=new Int8Array(n);for(let i=from;i<n-1;i++){if(e.hit(x,i,1))a[mv(i)]=1;else if(e.hit(x,i,-1))a[mv(i)]=-1}fires[e.id]=a;
  const L=out[e.id]=[];for(let i=from;i<n-1;i++)if(a[i])L.push([i,a[i]])}
 for(const e of S){const L=[];for(let i=from;i<n-1;i++)for(const g of[1,-1]){const q=e.at(x,i,g);if(q){const j=mv(i);L.push(shift?[j,g,g>0?x.h[j]:x.l[j],g>0?x.l[j]:x.h[j]]:[j,g,q.level,q.stop]);break}}
  out[e.id]=L.sort((a,b)=>a[0]-b[0])}
 for(const [a,b] of SETS.filter(s=>s.length===2)){const A=fires[a],B=fires[b],L=out[a+'+'+b]=[],near=(F,i,g)=>F[i]===g||F[i-1]===g||F[i-2]===g||F[i-3]===g;
  for(let i=from;i<n-1;i++){if(A[i]&&near(B,i,A[i]))L.push([i,A[i]]);else if(B[i]&&near(A,i,B[i]))L.push([i,B[i]])}}
 return out}

const byId=Object.fromEntries([...E,...S].map(e=>[e.id,e]));
// run every wanted configuration over one coin. want(cfg) filters; sink(cfgIndex,t0,r,g) receives each trade.
export function runCoin(s,R,x,sig,day,step,configs,sink,from){const cache=new Map();
 for(const c of configs){const L=sig[c.key],single=byId[c.key],stopEntry=single&&!!single.at;let busy=0;
  for(const [i,g,level,stop] of L){if(i<busy||(c.dir==='long'&&g<0)||(c.dir==='short'&&g>0))continue;
   if(c.filter==='day'){if(day(R[i][0]+step)!==g)continue}else if(!FILTERS[c.filter](x,i,g))continue;
   const k=R[i+1],t0=k[0];if(t0!==R[i][0]+step||t0<from||!member(s,t0))continue;
   const id=(stopEntry?c.key:'m')+'|'+i+'|'+g+'|'+c.exit+(c.exit==='own'?c.key:'');let r=cache.get(id);
   if(r===undefined){let e,sl;
    if(stopEntry){if(g>0?k[2]<=level:k[3]>=level){r=null}else{e=g>0?Math.max(level,k[1]):Math.min(level,k[1]);const d=Math.min(Math.max(g*(e-stop),0.5*x.atr[i]),3*x.atr[i]);sl=e-g*d}}
    else{e=k[1];sl=stopFor(x,i,g,e)}
    if(r===undefined){const kind=c.exit==='own'?(stopEntry?'1R':'own'):c.exit,t=trade(R,x,i+1,g,e,sl,kind,kind==='own'?single.own:null,step,stopEntry);
     r=t?{v:net(s,g,t0,e,t),q:t.q,atr:x.atr[i]/x.c[i]}:null}
    cache.set(id,r)}
   if(!r)continue;busy=r.q+1;sink(c,t0,r,g)}}}

const configs=[];
for(const tf of['1h','4h'])for(const set of SETS)for(const filter of FNAMES)for(const exit of XNAMES)for(const dir of DNAMES){
 if(set.length===2&&exit==='own')continue;configs.push({i:configs.length,tf,key:set.join('+'),filter,exit,dir})}

const to4h=R=>{const out=[];let cur=null,n=0;for(const k of R){const t=k[0]-k[0]%14400;if(!cur||cur[0]!==t){if(cur&&n===4)out.push(cur);cur=[t,k[1],k[2],k[3],k[4],k[5]];n=1}else{cur[2]=Math.max(cur[2],k[2]);cur[3]=Math.min(cur[3],k[3]);cur[4]=k[4];cur[5]+=k[5];n++}}if(cur&&n===4)out.push(cur);return out};
const label=c=>`${c.tf} ${c.key} | filter ${c.filter} | exit ${c.exit} | ${c.dir}`;

if(process.argv[1].endsWith('research42.mjs')){
 const out=[],say=v=>{out.push(v);console.log(v)};
 const H1=series(1e12),NB=6,make=()=>new Float64Array(configs.length*NB*3);
 const bucket=t=>{let b=0;while(b<5&&t>=CUTS[b])b++;return b};
 const add=A=>(c,t0,r)=>{const o=(c.i*NB+bucket(t0))*3;A[o]++;r.v>0?A[o+1]+=r.v:A[o+2]-=r.v};
 const real=make(),ctrl=make();let done=0;
 for(const [s,R1] of Object.entries(H1)){if(R1.length<800)continue;const day=dayTrend(s);
  for(const [tf,R,step] of[['1h',R1,H],['4h',to4h(R1),4*H]]){const x=prep(R),mine=configs.filter(c=>c.tf===tf);
   for(const [A,shift] of[[real,false],[ctrl,true]]){const sig=signals(x,shift);if(sig)runCoin(s,R,x,sig,day,step,mine,add(A),OLD0)}}
  if(++done%25===0)console.log('coins',done)}
 const sum=(A,c,bs)=>{let n=0,w=0,l=0;for(const b of bs){const o=(c.i*NB+b)*3;n+=A[o];w+=A[o+1];l+=A[o+2]}return{n,pf:l?w/l:w?99:0,avg:n?(w-l)/n:0}};
 const gate=A=>configs.map(c=>{const o=sum(A,c,[0,1,2,3]),ys=[0,1,2,3].map(b=>sum(A,c,[b]).pf);return{c,o,ys,worst:Math.min(...ys),ok:o.n>=300&&o.pf>=1.05&&ys.filter(v=>v>1).length>=3}}).filter(q=>q.ok).sort((a,b)=>b.worst-a.worst||b.o.pf-a.o.pf);
 const passNew=(A,c)=>{const a=sum(A,c,[4]),b=sum(A,c,[5]);return a.n+b.n>=200&&a.pf>1&&b.pf>1};
 const finalists=G=>{const out=[],seen=new Set();for(const q of G){const ids=q.c.key.split('+');if(ids.some(i=>seen.has(i)))continue;ids.forEach(i=>seen.add(i));out.push(q);if(out.length===3)break}
  const sh=G.find(q=>q.c.dir==='short'&&!out.includes(q));if(sh)out.push(sh);return out};
 const G=gate(real),Gc=gate(ctrl),F=finalists(G),Fc=finalists(Gc);
 say(`configurations ${configs.length}`);
 for(const [name,A,g,f] of[['REAL signals',real,G,F],['CONTROL (signals moved)',ctrl,Gc,Fc]])
  say(`${name}: passed the 2022 to May 2025 gate ${g.length}; of those also above 1 in both later halves ${g.filter(q=>passNew(A,q.c)).length}; finalists that passed ${f.filter(q=>passNew(A,q.c)).length} of ${f.length}`);
 // detail of the finalists, from their own trades
 for(const q of F){const c=q.c,trades=[];
  for(const [s,R1] of Object.entries(H1)){if(R1.length<800)continue;const R=c.tf==='4h'?to4h(R1):R1,x=prep(R),sig=signals(x,false);if(sig)runCoin(s,R,x,sig,dayTrend(s),c.tf==='4h'?4*H:H,[c],(_,t0,r,g)=>trades.push({t0,v:r.v,g,atr:r.atr}),OLD0)}
  const st=a=>{let w=0,l=0,win=0;for(const t of a){if(t.v>0){w+=t.v;win++}else l-=t.v}return a.length?`n=${a.length} win ${Math.round(100*win/a.length)}% net ${(100*(w-l)/a.length).toFixed(2)}% PF ${(l?w/l:99).toFixed(2)}`:'n=0'};
  const nw=trades.filter(t=>t.t0>=NEW0),yr={};for(const t of trades)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);
  const av=trades.map(t=>t.atr).sort((a,b)=>a-b),v1=av[av.length/3|0],v2=av[2*av.length/3|0];
  say(`\n=== ${label(c)}: ${passNew(real,c)?'PASS':'FAIL'} ===`);
  say(`selected on  ${st(trades.filter(t=>t.t0<NEW0))}\nunseen       ${st(nw)}\n unseen half 1 ${st(nw.filter(t=>t.t0<NEWMID))}\n unseen half 2 ${st(nw.filter(t=>t.t0>=NEWMID))}`);
  say('by year: '+Object.entries(yr).map(([y,a])=>`${y} PF ${st(a).split('PF ')[1]} (${a.length})`).join(' | '));
  say(`long ${st(trades.filter(t=>t.g>0))} | short ${st(trades.filter(t=>t.g<0))}`);
  say(`coin volatility: low ${st(trades.filter(t=>t.atr<v1))} | mid ${st(trades.filter(t=>t.atr>=v1&&t.atr<v2))} | high ${st(trades.filter(t=>t.atr>=v2))}`)}
 // each book rule as written, 15m
 say('\n=== each rule as the book writes it (its filter, its exit), 15m candles ===');
 const M=JSON.parse(fs.readFileSync('klines-15m-long.json')),asW=[...E,...S].map((e,i)=>({i,key:e.id,filter:e.filter,exit:'own',dir:'both'})),acc=asW.map(()=>({n:0,w:0,l:0,gross:0}));
 for(const [s,R] of Object.entries(M)){if(!Array.isArray(R)||R.length<800)continue;const x=prep(R),sig=signals(x,false);if(sig)runCoin(s,R,x,sig,dayTrend(s),900,asW,(c,t0,r)=>{const a=acc[c.i];a.n++;r.v>0?a.w+=r.v:a.l-=r.v},OLD0)}
 for(const c of asW){const a=acc[c.i],e=byId[c.key];say(`${e.name.padEnd(22)} (${e.book}) n=${a.n} profit factor ${a.l?(a.w/a.l).toFixed(2):'-'} average ${a.n?(100*(a.w-a.l)/a.n).toFixed(3):'-'}% a trade after costs`)}
 fs.writeFileSync('research42-output.txt',out.join('\n'))}
