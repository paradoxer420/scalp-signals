// Testing the pasted ideas that Binance public data can test. Variants and thresholds fixed in advance. Older 60% (IS) vs newer 40% (OOS), 50 coins, fee 0.05% per side, entry at the next candle open.
//  f1pre  : PRE-settlement squeeze. 15 min before a funding settlement, if PREDICTED funding is extreme, trade against the crowded side until the settlement (hold 15 min). Predicted funding = TWAP of the premium since the last settlement + clamp(0.01% - premium, +-0.05%) (Binance's own formula).
//  f1post : POST-settlement snapback. After a settlement candle that moves 1+ ATR, fade it (variants: needs settled funding >= 0.03% or not). Hold up to 6 candles.
//  b2     : BASIS fade. Perp premium over the index at +-0.15% / +-0.30% and turning back (stall) = trade perp toward convergence. Hold up to 12 candles. (Perp-only version: the paired spot leg is not modeled.)
//  Not testable here: idea 3 (CEX-vs-DEX oracle lag: needs millisecond feeds and a DEX) and idea 4 (iceberg / spoof: needs order-book heatmap history).
// Exits for all: stop 1.5 ATR, target 1.5 x stop, plus the time limit above. Needs klines-basis.json + funding2.json (node fetchbasis.mjs).
import fs from 'node:fs';
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const code='const ATRSL=1.5,MAXBARS=30;const PB=()=>({depth:21,rsi:45,adx:0});'+html.slice(html.indexOf('// ---------- indicators'),html.indexOf('function stats')).replace(/^const (P|QF|PB|SM)=.*$/gm,'').replace(/^const SNAME=.*$/m,'');
const {analyzeS}=new Function(code+';return{analyzeS}')();
const FEE=0.0005,PER={'5m':300,'15m':900,'1h':3600};
const rd=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url),'utf8')),{K,PI}=rd('./klines-basis.json'),FU=rd('./funding2.json');
const SYMS=Object.keys(FU).filter(s=>K[s+'5m']&&K[s+'5m'].length>600&&FU[s].length>20);
const toC=R=>R.map(x=>({t:x[0],o:x[1],h:x[2],l:x[3],c:x[4],v:x[5]}));
function sim(C,at,ev,MB){const T=[];let busy=-1;for(const{i,d}of ev){if(i<=busy||i>=C.length-1||!(at[i]>0))continue;const e=C[i+1].o,r=1.5*at[i],sl=e-d*r,tp=e+d*1.5*r;if(Math.abs(tp-e)/e<4*FEE)continue;
 let ex=null,j=i+1;const lim=Math.min(i+MB,C.length-1);for(;j<=lim;j++){const q=C[j],hs=d>0?q.l<=sl:q.h>=sl,ht=d>0?q.h>=tp:q.l<=tp;if(hs){ex=sl;break}if(ht){ex=tp;break}}
 if(ex===null){j=lim;ex=C[j].c}busy=j;T.push({t:C[i].t,d,gross:d*(ex-e)/e*100,pnl:d*(ex-e)/e*100-2*FEE*100})}return T}
const agg=T=>{if(!T.length)return{n:0,pf:0,txt:'n=   0'};const w=T.filter(x=>x.pnl>0),gp=w.reduce((a,x)=>a+x.pnl,0),gl=-T.filter(x=>x.pnl<=0).reduce((a,x)=>a+x.pnl,0),pf=gl?gp/gl:9.99,av=k=>T.reduce((a,x)=>a+x[k],0)/T.length;
 return{n:T.length,pf,txt:`n=${String(T.length).padStart(5)} win=${(w.length/T.length*100).toFixed(0).padStart(2)}% gross=${av('gross').toFixed(3).padStart(7)}% net=${av('pnl').toFixed(3).padStart(7)}% pf=${pf.toFixed(2)}`}};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function fundEv(C,P,F,PIm,kind,X,at){const idx=new Map(C.map((k,i)=>[k.t,i])),ev=[];
 for(let q=1;q<F.length;q++){const T=Math.round(F[q][0]/300)*300,Tp=Math.round(F[q-1][0]/300)*300;
  if(kind==='pre'){const i=idx.get(T-900-P);if(i==null)continue;let sum=0,n=0;for(let t=Math.ceil(Tp/P)*P;t<T-900;t+=P){const v=PIm.get(t);if(v!=null){sum+=v;n++}}if(n<3)continue;
   const Pm=sum/n,pF=Pm+clamp(0.0001-Pm,-0.0005,0.0005);if(Math.abs(pF)>=X)ev.push({i,d:pF<0?1:-1})}
  else{const s=idx.get(T);if(s==null||s<2)continue;const body=C[s].c-C[s].o;if(Math.abs(F[q][1])>=X&&Math.abs(body)>=at[s-1])ev.push({i:s,d:body>0?-1:1})}}return ev}
function basisEv(C,PIm,thr){const ev=[];for(let i=1;i<C.length;i++){const p=PIm.get(C[i].t),pp=PIm.get(C[i-1].t);if(p==null||pp==null)continue;if(p>=thr&&p<pp)ev.push({i,d:-1});else if(p<=-thr&&p>pp)ev.push({i,d:1})}return ev}
const VARS=[['f1pre  funding >= 0.03%','5m,15m',(C,P,F,m,at)=>fundEv(C,P,F,m,'pre',0.0003,at),P=>900/P],['f1pre  funding >= 0.05%','5m,15m',(C,P,F,m,at)=>fundEv(C,P,F,m,'pre',0.0005,at),P=>900/P],
 ['f1post settled funding >= 0.03%','5m,15m',(C,P,F,m,at)=>fundEv(C,P,F,m,'post',0.0003,at),()=>6],['f1post any settlement (no funding filter)','5m,15m',(C,P,F,m,at)=>fundEv(C,P,F,m,'post',0,at),()=>6],
 ['b2     basis >= 0.15%','5m,15m,1h',(C,P,F,m)=>basisEv(C,m,0.0015),()=>12],['b2     basis >= 0.30%','5m,15m,1h',(C,P,F,m)=>basisEv(C,m,0.003),()=>12]];
const RES={};
for(const tf of['5m','15m','1h']){const P=PER[tf],B=K['BTCUSDT'+tf],t0=B[0][0],cut=t0+0.6*(B.at(-1)[0]-t0);console.log(`\n===== ${tf}: ${((B.at(-1)[0]-t0)/86400).toFixed(0)} days, ${SYMS.length} coins =====`);
 const per=SYMS.map(s=>{const C=toC(K[s+tf]),m=new Map(PI[s+tf].map(x=>[x[0],x[4]]));return{s,C,m,F:FU[s],at:analyzeS('nr7',C,tf,false).at}});
 for(const[name,tfs,gen,mb]of VARS){if(!tfs.split(',').includes(tf))continue;const is=[],oos=[];
  for(const x of per){const ev=gen(x.C,P,x.F,x.m,x.at);sim(x.C,x.at,ev,Math.max(1,Math.round(mb(P)))).forEach(t=>(t.t<cut?is:oos).push(t))}
  const a=agg(is),b=agg(oos);(RES[name]??={})[tf]={isPf:+a.pf.toFixed(2),oosPf:+b.pf.toFixed(2),n:a.n+b.n};console.log(name.padEnd(42),'\n   IS ',a.txt,'\n   OOS',b.txt)}}
console.log('\nRESULTS='+JSON.stringify(RES));
