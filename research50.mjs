// research50: re-critique of the four survivors. Sections 1-4 were written before the first run and change no rule. Sections 5-9 were added after
//  seeing results (post hoc). The page's plan card (PLAN in index.html) takes its sizes and its choice of three rules from section 8, third
//  version: (1) rolling 90-day volatility scaling, then (2) a fix of a position-weighting bug, then (3) one fixed pre-2025-12 volatility.
//  carry basket (research47 S1, hold 14d), new-listing fade (research33 D1), bounce+trend 1h (research42), whales adding (research43).
// Questions: (1) is it market or alt beta in disguise? (2) how often would 2-15x leverage liquidate before the rule exits? (3) are they one bet?
//  (4) does it survive a multiple-testing haircut (deflated Sharpe, about 5,840 variants tried)?
// Factors: BTC; ALT = equal-weight monthly top-30 perps minus BTC; LOWBETA = research48 low-beta basket (gross). Carry: daily book regression,
//  Newey-West 14 lags. Event rules: per-trade regression on the factor returns over the trade's own window, errors clustered by entry week.
// Liquidation: isolated margin, distance 1/L - 1% (maintenance margin approximated at 1%; real brackets differ by size).
// Usage: node --max-old-space-size=8192 research50.mjs   (DELISTED=1 adds the coins Binance removed, see research55)
import fs from 'node:fs';
import './books.js';
import './whales.js';
import {legs} from './research46.mjs';
import {member} from './research35.mjs';
import {series} from './research38.mjs';
import {signals,runCoin} from './research42.mjs';
import {enter,net as whaleNet,metrics} from './research43.mjs';
const DAY=86400,H=3600,T=d=>Date.parse(d)/1000,iso=t=>new Date(t*1000).toISOString().slice(0,10);
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=1)=>(100*v).toFixed(d)+'%';
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0)/(a.length-1))};
const pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};

// ---- small linear algebra and robust errors ----
function inv(A){const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c];for(let j=0;j<2*n;j++)M[c][j]/=d;for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}}return M.map(r=>r.slice(n))}
const mul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((p,v,k)=>p+v*B[k][j],0)));
// OLS y on X (rows include the 1). nw = lags for Newey-West; cl = cluster id per row.
function ols(y,X,{nw=0,cl=null}={}){const k=X[0].length,XtX=Array.from({length:k},()=>new Array(k).fill(0)),Xty=new Array(k).fill(0);
 X.forEach((x,i)=>{for(let a=0;a<k;a++){Xty[a]+=x[a]*y[i];for(let b=0;b<k;b++)XtX[a][b]+=x[a]*x[b]}});const Xi=inv(XtX),beta=Xi.map(r=>r.reduce((p,v,j)=>p+v*Xty[j],0));
 const e=y.map((v,i)=>v-X[i].reduce((p,x,j)=>p+x*beta[j],0)),S=Array.from({length:k},()=>new Array(k).fill(0)),add=(u,v,w=1)=>{for(let a=0;a<k;a++)for(let b=0;b<k;b++)S[a][b]+=w*u[a]*v[b]};
 if(cl){const g=new Map();X.forEach((x,i)=>{const s=g.get(cl[i])||new Array(k).fill(0);x.forEach((v,j)=>s[j]+=v*e[i]);g.set(cl[i],s)});for(const s of g.values())add(s,s)}
 else{const u=X.map((x,i)=>x.map(v=>v*e[i]));u.forEach(v=>add(v,v));for(let l=1;l<=nw;l++){const w=1-l/(nw+1);for(let i=l;i<u.length;i++){add(u[i],u[i-l],w);add(u[i-l],u[i],w)}}}
 const V=mul(mul(Xi,S),Xi);return{beta,t:beta.map((b,j)=>b/Math.sqrt(V[j][j]))}}
{const X=[[1,1],[1,2],[1,3],[1,4]],r=ols([3,5,7,9],X);if(Math.abs(r.beta[0]-1)>1e-9||Math.abs(r.beta[1]-2)>1e-9)throw new Error('ols self-check')}

// ---- deflated Sharpe (Bailey and Lopez de Prado) on monthly returns ----
const Phi=z=>{const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
const PhiInv=p=>{let lo=-9,hi=9;for(let i=0;i<80;i++){const m=(lo+hi)/2;Phi(m)<p?lo=m:hi=m}return lo};
function dsr(r,N){const n=r.length,m=mean(r),s=sd(r),SR=m/s,g3=mean(r.map(x=>((x-m)/s)**3)),g4=mean(r.map(x=>((x-m)/s)**4)),gam=0.5772156649;
 const SR0=Math.sqrt(1/(n-1))*((1-gam)*PhiInv(1-1/N)+gam*PhiInv(1-1/(N*Math.E)));
 return{SR:SR*Math.sqrt(12),SR0:SR0*Math.sqrt(12),p:Phi((SR-SR0)*Math.sqrt(n-1)/Math.sqrt(1-g3*SR+(g4-1)/4*SR*SR))}}
const monthly=(S,from,to)=>{const m=new Map();for(const [d,v] of S)if(d>=from&&d<to){const k=iso(d).slice(0,7);m.set(k,(m.get(k)||0)+v)}return[...m.values()]};
const monthlyKeys=S=>{const m=new Map();for(const [d,v] of S){const k=iso(d).slice(0,7);m.set(k,(m.get(k)||0)+v)}return m};

// ---- daily data: universe, BTC and ALT factors ----
const extra=f=>{if(!process.env.DELISTED)return{};const d=JSON.parse(fs.readFileSync(f));delete d.USDCUSDT;return d};
const M={...extra('delisted-1d.json'),...JSON.parse(fs.readFileSync('klines-1d-all.json'))},C={},GOLD=/^(XAUT|PAXG)USDT$/;
for(const [s,v] of Object.entries(M)){if(GOLD.test(s)||v.k.length<120)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
const FR={...extra('delisted-funding.json'),...JSON.parse(fs.readFileSync('funding-all.json'))};
// same (a,b] funding sum as research35, over the merged rows
const FC={},fsum=(s,a,b)=>{let c=FC[s];if(!c){const r=FR[s]||[];c=FC[s]={t:r.map(x=>x[0]),cum:[0]};for(const x of r)c.cum.push(c.cum.at(-1)+x[1])}const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
const F={};for(const [s,r] of Object.entries(FR)){const d=new Map();for(const x of r){const k=Math.floor(x[0]/DAY)*DAY;d.set(k,(d.get(k)||0)+x[1])}F[s]=d}
const dayF=(s,t0,n)=>{const d=F[s];if(!d)return null;const a=[];for(let j=1;j<=n;j++){const v=d.get(t0-j*DAY);if(v===undefined)return null;a.push(v)}return a};
const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY,median=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const uni=new Map();for(let y=2020;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const a=[];
 for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)a.push([med,s])}
 uni.set(`${y}-${m}`,a.sort((p,q)=>q[0]-p[0]).slice(0,30).map(p=>p[1]))}
const uniAt=t=>{const d=new Date(t*1000);return uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[]};
const openAt=(s,t)=>{const x=C[s],i=x?.at.get(t);return i===undefined?null:x.k[i][1]};
const BTCd=new Map(),ALTd=new Map();
for(let t=T('2020-06-01');t<=last;t+=DAY){const b0=openAt('BTCUSDT',t),b1=openAt('BTCUSDT',t+DAY);if(!b0||!b1)continue;const br=b1/b0-1;BTCd.set(t,br);
 const a=[];for(const s of uniAt(t)){if(s==='BTCUSDT')continue;const o=openAt(s,t),x=openAt(s,t+DAY);if(o&&x)a.push(x/o-1)}if(a.length)ALTd.set(t,mean(a)-br)}

// ---- carry and low-beta books: a new cohort daily, held H days ----
function sig(s,t){const x=C[s],i=x.at.get(t-DAY);if(i===undefined||i<40)return null;const K=x.k;if(K[i-35][0]!==t-DAY-35*DAY)return null;
 const r=[];for(let j=i-29;j<=i;j++)r.push(K[j][4]/K[j-1][4]-1);const f90=dayF(s,t,90);if(!f90)return null;const f7=mean(f90.slice(0,7)),mu=mean(f90),s90=Math.sqrt(f90.reduce((p,q)=>p+(q-mu)**2,0)/89);
 if(!(sd(r)>0)||!(s90>0))return null;return -f7}
function betaSig(s,t){const x=C[s],B=C.BTCUSDT,i=x.at.get(t-DAY),bi=B.at.get(t-DAY);if(i===undefined||bi===undefined||i<95||bi<95)return null;const K=x.k;if(K[i-89][0]!==B.k[bi-89][0])return null;
 const ret=(k,ii,n)=>{const r=[];for(let j=ii-n+1;j<=ii;j++)r.push(k[j][4]/k[j-1][4]-1);return r};const r=ret(K,i,90),b=ret(B.k,bi,90),mr=mean(r),mb=mean(b);let cov=0,vb=0;for(let k=0;k<90;k++){cov+=(r[k]-mr)*(b[k]-mb);vb+=(b[k]-mb)**2}return vb>0?-cov/vb:null}
function book(score,H_,cost,from){const daily=new Map(),cohorts=[];
 for(let t=from;t+H_*DAY<=last;t+=DAY){const items=[];for(const s of uniAt(t)){const v=score(s,t);if(v===null)continue;const e=openAt(s,t),x=openAt(s,t+H_*DAY);if(e&&x)items.push({s,v,e})}
  if(items.length<20)continue;const L=legs(items,1);if(!L)continue;let gross=0;
  const path=(q,sign)=>{let p=q.e;const days=[];for(let d=0;d<H_;d++){const day=t+d*DAY,o1=openAt(q.s,day+DAY)??p;days.push(sign*((o1-p)/q.e-fsum(q.s,day,day+DAY)));p=o1}return days};
  const lp=L.long.map(q=>path(q,1)),sp=L.short.map(q=>path(q,-1));
  for(let d=0;d<H_;d++){const v=mean(lp.map(a=>a[d]))+mean(sp.map(a=>a[d]));gross+=v;const day=t+d*DAY;daily.set(day,(daily.get(day)||0)+(v-((d===0?1:0)+(d===H_-1?1:0))*cost/2)/H_)}
  cohorts.push({t,L,gross,path:lp[0].map((_,d)=>mean(lp.map(a=>a[d]))+mean(sp.map(a=>a[d])))})}
 return{daily,cohorts}}
const carry=book(sig,14,4*0.001,T('2021-03-01')),lowb=book(betaSig,14,0,T('2021-03-01'));
const CUT=T('2025-12-01');
{const dev=carry.cohorts.filter(c=>c.t+14*DAY<=CUT),hold=carry.cohorts.filter(c=>c.t>=CUT),inc=a=>a.map(c=>(c.gross-0.004)/14),st=dev.filter((_,i)=>i%14===0).map(c=>c.gross-0.004);
 say(`carry reproduction (research47: dev 47.0%/yr, t 3.22; holdout 74.2%/yr): dev ${pct(365*mean(inc(dev)))}/yr, non-overlapping t ${(mean(st)/sd(st)*Math.sqrt(st.length)).toFixed(2)}; holdout ${pct(365*mean(inc(hold)))}/yr (${hold.length} cohorts)`)}

// ---- 1. carry: how much is market exposure? ----
say('\n=== 1a. Carry basket daily book regressed on BTC, ALT (alts minus BTC) and LOWBETA (net of costs and funding; Newey-West 14) ===');
for(const [name,from,to] of[['development 2021-03 to 2025-11',0,CUT],['holdout 2025-12 on',CUT,Infinity],['since 2025-03-20',T('2025-03-20'),Infinity],['all',0,Infinity]]){
 const days=[...carry.daily.keys()].filter(d=>d>=from&&d<to&&BTCd.has(d)&&ALTd.has(d)&&lowb.daily.has(d)).sort((a,b)=>a-b),y=days.map(d=>carry.daily.get(d));
 for(const [label,cols] of[['BTC+ALT',d=>[1,BTCd.get(d),ALTd.get(d)]],['BTC+ALT+LOWBETA',d=>[1,BTCd.get(d),ALTd.get(d),lowb.daily.get(d)]]]){
  const X=days.map(cols),r=ols(y,X,{nw:14});
  say(`${name.padEnd(30)} ${label.padEnd(16)} raw ${pct(365*mean(y))}/yr | alpha ${pct(365*r.beta[0])}/yr (t ${r.t[0].toFixed(2)}) | BTC beta ${r.beta[1].toFixed(2)} | ALT beta ${r.beta[2].toFixed(2)}${r.beta[3]!==undefined?' | LOWBETA '+r.beta[3].toFixed(2):''} | days ${days.length}`)}
 say(`${' '.repeat(30)} factors those days, per year: BTC ${pct(365*mean(days.map(d=>BTCd.get(d))))}, ALT ${pct(365*mean(days.map(d=>ALTd.get(d))))}, LOWBETA ${pct(365*mean(days.map(d=>lowb.daily.get(d))))}`)}

// ---- hourly data: BTC and ALT factor returns by hour ----
const H1=series(1e12),BTCh=new Map(H1.BTCUSDT.map(k=>[k[0],k]));
const altH=new Map();{const acc=new Map();for(const [s,R] of Object.entries(H1)){if(s==='BTCUSDT')continue;for(let i=1;i<R.length;i++){const t=R[i][0];if(R[i-1][0]!==t-H||!member(s,t))continue;const a=acc.get(t)||[0,0];a[0]+=R[i][4]/R[i-1][4]-1;a[1]++;acc.set(t,a)}}
 for(const [t,[sm,n]] of acc){const b=BTCh.get(t),p=BTCh.get(t-H);if(b&&p)altH.set(t,sm/n-(b[4]/p[4]-1))}}
const windowFactors=(t0,tx)=>{const a=BTCh.get(t0),lastBar=Math.floor((tx-1)/H)*H,b=BTCh.get(lastBar);let alt=0;for(let t=t0;t<=lastBar;t+=H)alt+=altH.get(t)||0;return{btc:a&&b?b[4]/a[1]-1:0,alt}};
const addMtm=(series_,R,jIn,q,e,g,v,w=1)=>{let prev=0;for(let k=jIn;k<=q;k++){const end=k===q,dayEnd=(R[k][0]+H)%DAY===0;if(!end&&!dayEnd)continue;const m=end?v:g*(R[k][4]/e-1),d=Math.floor(R[k][0]/DAY)*DAY;series_.set(d,(series_.get(d)||0)+w*(m-prev));prev=m}};
// worst adverse excursion before the exit; the exit bar is capped at the stop unless it gapped through it
const mae=(R,jIn,q,e,g,sl)=>{let worst=0;for(let k=jIn;k<=q;k++){const x=g>0?R[k][3]:R[k][2],adv=g*(e-x)/e;if(k===q&&sl&&g*(x-sl)<=0){worst=Math.max(worst,g*(e-sl)/e,g*(e-R[k][1])/e)}else worst=Math.max(worst,adv)}return worst};

// ---- the two hourly rules, rebuilt ----
const {prep,stopFor,trade}=globalThis.BOOKS,OLD0=T('2022-01-01');
const bounce=[],bounceDaily=new Map();
{const cfg={i:0,tf:'1h',key:'bbrsi+aroon',filter:'trend',exit:'2R',dir:'long'};
 for(const [s,R] of Object.entries(H1)){if(R.length<800)continue;const x=prep(R),all=signals(x,false);if(!all)continue;const at=new Map(R.map((k,i)=>[k[0],i]));
  runCoin(s,R,x,all,()=>0,H,[cfg],(_,t0,r,g)=>{const j=at.get(t0),e=R[j][1],sl=stopFor(x,j-1,g,e),tr=trade(R,x,j,g,e,sl,'2R',null,H,false);
   if(!tr)return;bounce.push({s,t0,tx:tr.tx,v:r.v,mae:mae(R,j,tr.q,e,g,sl),stop:g*(e-sl)/e,R,j,q:tr.q,e,g});addMtm(bounceDaily,R,j,tr.q,e,g,r.v)},OLD0)}}
const whale=[],whaleDaily=new Map();
{const MET=metrics(),W=globalThis.WHALES,add=W.SIGNALS.find(q=>q.id==='add');
 for(const [s,R] of Object.entries(H1)){if(R.length<800||!MET[s])continue;const x=prep(R),m=R.map(k=>MET[s].get(k[0])),w=W.prep(R.map(k=>k[0]),R.map(k=>k[4]),m),n=R.length;let busy=0;
  for(let i=520;i<n-1;i++){const g=add.hit(w,i);if(!(g>0)||i<busy)continue;if(R[i][0]+H<OLD0||!member(s,R[i][0]+H))continue;const tr=enter(R,x,i,g,'limit','h24');if(!tr)continue;busy=tr.q+1;
   const v=whaleNet(s,g,tr,'limit'),j=i+1;whale.push({s,t0:tr.t0,tx:tr.tx,v,mae:mae(R,j,tr.q,tr.e,g,tr.sl),stop:(tr.e-tr.sl)/tr.e,R,j,q:tr.q,e:tr.e,g});addMtm(whaleDaily,R,j,tr.q,tr.e,g,v)}}}
const half=(a,f,c)=>a.filter(x=>x.t0>=f&&x.t0<c).map(x=>x.v);
say(`\nreproduction: bounce ${bounce.length} trades (research42: 766), PF ${pf(half(bounce,0,T('2025-06-01'))).toFixed(2)} selected / ${pf(half(bounce,T('2025-06-01'),1e12)).toFixed(2)} unseen (1.31 / 1.35)`);
say(`reproduction: whales ${whale.length} trades (research43: 3900), PF ${pf(half(whale,0,T('2025-06-01'))).toFixed(2)} selected / ${pf(half(whale,T('2025-06-01'),1e12)).toFixed(2)} unseen (1.09 / 1.08)`);

// ---- listing fade, rebuilt ----
const R33=await import('./research33.mjs'),L27=await import('./lib27.mjs');
const T0=Math.min(...L27.syms.map(s=>L27.D[s][0][0]));
const lt=R33.listingTrades(true,0.002),lp=R33.listing(true,0.002,lt);
const listDaily=new Map();lp.ret.forEach((v,d)=>{if(d>=lp.start)listDaily.set(T0+d*DAY,v)});
say(`reproduction: listing fade ${lt.length} pairs (643), win ${pct(lt.filter(x=>x.r>0).length/lt.length,0)}, avg ${pct(mean(lt.map(x=>x.r)),2)}, PF ${pf(lt.map(x=>x.r)).toFixed(2)} (65%, +5.9%, 1.41)`);

// ---- 1b. event rules: per-trade regression on the factors over each trade's own window ----
const week=t=>Math.floor((t-4*DAY)/(7*DAY));
const btcWeek=t=>{const w0=week(t)*7*DAY+4*DAY;const a=openAt('BTCUSDT',w0),b=openAt('BTCUSDT',w0+7*DAY)??C.BTCUSDT.k.at(-1)[4];return a?b/a-1:0};
const lwin=x=>{const tEnd=x.atOpen?x.xt:x.xt+DAY;let alt=0;for(let t=x.t0;t<tEnd;t+=DAY)alt+=ALTd.get(t)||0;return{btc:x.exB/x.b0-1,alt}};
function eventReg(name,trades,fx,split){say(`\n${name}`);
 for(const [label,f] of split){const a=trades.filter(f);if(a.length<30){say(`  ${label}: only ${a.length} trades`);continue}
  const X=a.map(x=>{const v=fx(x);return[1,v.btc,v.alt]}),y=a.map(x=>x.v??x.r),r=ols(y,X,{cl:a.map(x=>week(x.t0))});
  say(`  ${label.padEnd(26)} n=${String(a.length).padStart(5)} mean ${pct(mean(y),2)} PF ${pf(y).toFixed(2)} | alpha ${pct(r.beta[0],2)} (t ${r.t[0].toFixed(2)}) | BTC beta ${r.beta[1].toFixed(2)} | ALT beta ${r.beta[2].toFixed(2)} | market in window: BTC ${pct(mean(X.map(q=>q[1])),2)}, ALT ${pct(mean(X.map(q=>q[2])),2)}`)}
 const up=trades.filter(x=>btcWeek(x.t0)>0).map(x=>x.v??x.r),dn=trades.filter(x=>btcWeek(x.t0)<=0).map(x=>x.v??x.r);
 say(`  BTC up weeks   n=${up.length} mean ${pct(mean(up),2)} PF ${pf(up).toFixed(2)} | BTC down weeks n=${dn.length} mean ${pct(mean(dn),2)} PF ${pf(dn).toFixed(2)}`)}
say('\n=== 1b. Event rules: alpha per trade after BTC and ALT moves in the same window (clustered by week) ===');
eventReg('new-listing fade (pair: short coin + long BTC)',lt,lwin,[['all',()=>true],['before 2023-07',x=>x.t0<T('2023-07-01')],['from 2023-07',x=>x.t0>=T('2023-07-01')]]);
eventReg('bounce + trend (long)',bounce,x=>windowFactors(x.t0,x.tx),[['selected (to 2025-05)',x=>x.t0<T('2025-06-01')],['unseen (2025-06 on)',x=>x.t0>=T('2025-06-01')],['all',()=>true]]);
eventReg('whales adding (long)',whale,x=>windowFactors(x.t0,x.tx),[['selected (to 2025-05)',x=>x.t0<T('2025-06-01')],['unseen (2025-06 on)',x=>x.t0>=T('2025-06-01')],['all',()=>true]]);

// ---- 2. leverage: share liquidated before the rule would exit ----
const LEV=[2,3,5,8,10,12,15],liq=L=>1/L-0.01;
say('\n=== 2. Leverage: share of trades liquidated before the rule exits (isolated margin, distance 1/L - 1%) ===');
say(`leverage                     ${LEV.map(L=>(L+'x').padStart(6)).join('')}`);
const row=(n,vals)=>say(`${n.padEnd(29)}${vals.map(v=>pct(v,0).padStart(6)).join('')}`);
row('bounce (2R, own stop)',LEV.map(L=>bounce.filter(x=>x.mae>=liq(L)).length/bounce.length));
row('whales (4 ATR stop, 24h)',LEV.map(L=>whale.filter(x=>x.mae>=liq(L)).length/whale.length));
say(`   median stop distance: bounce ${pct(median(bounce.map(x=>x.stop)))}, whales ${pct(median(whale.map(x=>x.stop)))}`);
const Lk=L27.D,lmae=lt.map(x=>{const K=Lk[x.s],i0=K.findIndex(k=>k[0]===x.t0);let coinUp=0,pair=0,pairX=0;for(let i=i0;i<K.length&&K[i][0]<=x.xt;i++){const k=K[i],b=L27.D.BTCUSDT[L27.X.BTCUSDT.IDX.get(k[0])];if(k[0]===x.xt&&x.atOpen){coinUp=Math.max(coinUp,k[1]/x.e-1);break}
  coinUp=Math.max(coinUp,(k[0]===x.xt&&x.stopped?Math.max(x.exC/1.01,k[1]):k[2])/x.e-1);if(b){pair=Math.min(pair,-(k[4]/x.e-1)+(b[4]/x.b0-1));pairX=Math.min(pairX,-(k[2]/x.e-1)+(b[3]/x.b0-1))}}return{coinUp,pair,pairX}});
row('listing fade, coin leg only',LEV.map(L=>lmae.filter(q=>q.coinUp>=liq(L)).length/lmae.length));
row('listing fade pair, at closes',LEV.map(L=>lmae.filter(q=>-q.pair>=2*liq(L)).length/lmae.length));
// carry: each leg alone (isolated), any leg of the basket, and the whole basket on cross margin (gross 2x one side)
const legMae=[],baskets=[];for(const c of carry.cohorts){let any=new Array(LEV.length).fill(false),worst=0,worstX=0;
 const paths=[...c.L.long.map(q=>({q,g:1})),...c.L.short.map(q=>({q,g:-1}))].map(({q,g})=>{const K=C[q.s].k,i0=C[q.s].at.get(c.t);let m=0;const close=[],ext=[];for(let d=0;d<14;d++){const k=K[i0+d];if(!k||k[0]!==c.t+d*DAY){close.push(close.at(-1)||0);ext.push(close.at(-1));continue}const adv=g>0?1-k[3]/q.e:k[2]/q.e-1;m=Math.max(m,adv);close.push(g*(k[4]/q.e-1)-g*fsum(q.s,c.t,k[0]+DAY));ext.push(g*((g>0?k[3]:k[2])/q.e-1))}
  legMae.push(m);LEV.forEach((L,n)=>{if(m>=liq(L))any[n]=true});return{g,close,ext}});
 for(let d=0;d<14;d++){const side=(g,key)=>mean(paths.filter(p=>p.g===g).map(p=>p[key][d]));worst=Math.min(worst,side(1,'close')+side(-1,'close'));worstX=Math.min(worstX,side(1,'ext')+side(-1,'ext'))}
 baskets.push({any,worst,worstX})}
row('carry: each coin, isolated',LEV.map(L=>legMae.filter(m=>m>=liq(L)).length/legMae.length));
row('carry: basket with any leg',LEV.map((L,n)=>baskets.filter(b=>b.any[n]).length/baskets.length));
row('carry: cross margin, closes',LEV.map(L=>baskets.filter(b=>-b.worst>=2*liq(L)).length/baskets.length));
row('carry: cross, worst wicks',LEV.map(L=>baskets.filter(b=>-b.worstX>=2*liq(L)).length/baskets.length));
say('(cross-margin leverage = gross position of both sides / equity)');

// ---- 3. are they one bet? ----
const SER={carry:carry.daily,listing:listDaily,bounce:bounceDaily,whales:whaleDaily};
const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let c=0,va=0,vb=0;for(let i=0;i<a.length;i++){c+=(a[i]-ma)*(b[i]-mb);va+=(a[i]-ma)**2;vb+=(b[i]-mb)**2}return c/Math.sqrt(va*vb)};
const endAll=Math.min(...Object.values(SER).map(s=>Math.max(...s.keys())));
say(`\n=== 3. Correlations, 2022-01 to ${iso(endAll)} (daily | monthly) ===`);
{const days=[];for(let d=OLD0;d<=endAll;d+=DAY)days.push(d);const names=Object.keys(SER);
 for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const a=days.map(d=>SER[names[i]].get(d)||0),b=days.map(d=>SER[names[j]].get(d)||0);
  const ma=monthlyKeys(days.map(d=>[d,SER[names[i]].get(d)||0])),mb=monthlyKeys(days.map(d=>[d,SER[names[j]].get(d)||0])),k=[...ma.keys()];
  say(`${names[i]} vs ${names[j]}: ${corr(a,b).toFixed(2)} | ${corr(k.map(x=>ma.get(x)),k.map(x=>mb.get(x))).toFixed(2)}`)}
 for(const n of names){const a=days.map(d=>SER[n].get(d)||0),bt=days.map(d=>BTCd.get(d)||0),al=days.map(d=>ALTd.get(d)||0);say(`${n} vs BTC ${corr(a,bt).toFixed(2)}, vs ALT ${corr(a,al).toFixed(2)}`)}}

// ---- 4. multiple testing ----
say('\n=== 4. Deflated Sharpe on monthly returns, selection period only. p = chance the true Sharpe beats what luck alone gives the best of N tries ===');
for(const [n,from,to] of[['carry',0,CUT],['listing',0,Infinity],['bounce',0,T('2025-06-01')],['whales',0,T('2025-06-01')]]){
 const m=monthly(SER[n],from,to),a=dsr(m,100),b=dsr(m,1000),c=dsr(m,5840);
 say(`${n.padEnd(8)} months ${m.length}, annual Sharpe ${a.SR.toFixed(2)} | N=100: luck bar ${a.SR0.toFixed(2)}, p ${a.p.toFixed(2)} | N=1000: ${b.SR0.toFixed(2)}, p ${b.p.toFixed(2)} | N=5840: ${c.SR0.toFixed(2)}, p ${c.p.toFixed(2)}`)}
for(const [n,from] of[['carry',CUT],['bounce',T('2025-06-01')],['whales',T('2025-06-01')]]){const m=monthly(SER[n],from,Infinity);
 say(`${n.padEnd(8)} out of sample only (${m.length} months): annual Sharpe ${(mean(m)/sd(m)*Math.sqrt(12)).toFixed(2)}, t ${(mean(m)/sd(m)*Math.sqrt(m.length)).toFixed(2)}`)}

// ---- 5-8. added after the first run (post hoc; section 8 feeds the plan card) ----
const nwT=(a,L=14)=>{const r=ols(a,a.map(()=>[1]),{nw:L});return r.t[0]};
const dd=a=>{let eq=1,pk=1,w=0;for(const v of a){eq*=1+v;pk=Math.max(pk,eq);w=Math.min(w,eq/pk-1)}return w};
say('\n=== 5a. Carry gate t-stat (research47 used one of 14 start phases: cohort 0, 14, 28 ...) ===');
{const dev=carry.cohorts.filter(c=>c.t+14*DAY<=CUT),T_=[],A=[];for(let p=0;p<14;p++){const a=dev.filter((_,i)=>i%14===p).map(c=>c.gross-0.004);T_.push(mean(a)/sd(a)*Math.sqrt(a.length));A.push(mean(a)*365/14)}
 const s=[...T_].sort((a,b)=>a-b);say(`t by phase: ${T_.map(v=>v.toFixed(2)).join(' ')}`);say(`min ${s[0].toFixed(2)}, median ${((s[6]+s[7])/2).toFixed(2)}, max ${s[13].toFixed(2)}; phases at or above the 3.0 bar: ${T_.filter(v=>v>=3).length} of 14; yearly mean by phase ${pct(Math.min(...A),0)} to ${pct(Math.max(...A),0)}`);
 const d=[...carry.daily.keys()].sort((a,b)=>a-b),r=d.filter(x=>x<CUT).map(x=>carry.daily.get(x));
 say(`daily book (14 overlapping baskets), development: ${pct(365*mean(r))}/yr, yearly sd ${pct(sd(r)*Math.sqrt(365))}, Sharpe ${(mean(r)/sd(r)*Math.sqrt(365)).toFixed(2)}, t (14 lags) ${nwT(r).toFixed(2)}, worst drop ${pct(dd(r))} (gross position 2x equity)`)}
say('\n=== 5b. Newest carry baskets (net % of one side) and the coin that hurt most ===');
for(const c of carry.cohorts.filter(c=>c.t>=T('2026-10-01')).filter((_,i,a)=>i%7===0||i===a.length-1)){let worst=null;for(const [g,l] of[[1,c.L.long],[-1,c.L.short]])for(const q of l){const x=openAt(q.s,c.t+14*DAY),m=g*(x/q.e-1);if(!worst||m<worst.m)worst={s:q.s,m,g}}
 say(`  ${iso(c.t)} net ${pct(c.gross-0.004)} | worst ${worst.g>0?'long':'short'} ${worst.s} ${pct(worst.m)}`)}
{const all=carry.cohorts.map(c=>({c,n:c.gross-0.004})).sort((a,b)=>a.n-b.n).slice(0,5);say('  five worst baskets ever: '+all.map(x=>`${iso(x.c.t)} ${pct(x.n,0)}`).join(', '))}
say('\n=== 6. The two hourly rules at leverage (isolated margin; a liquidation loses the whole margin; result per trade as % of margin) ===');
for(const [n,a] of[['bounce',bounce],['whales',whale]])say(`${n.padEnd(7)} `+[1,3,5,10,12,15].map(L=>{const r=a.map(x=>x.mae>=liq(L)?-1:L*x.v);return`${L}x mean ${pct(mean(r),1)} PF ${pf(r).toFixed(2)}`}).join(' | '));
say('\n=== 7. Is it timing? The market move inside each trade\'s window against the average move over the same number of hours ===');
{const hrs=[...altH.keys()].filter(t=>t>=OLD0).sort((a,b)=>a-b),mb=mean(hrs.map(t=>{const b=BTCh.get(t),p=BTCh.get(t-H);return b&&p?b[4]/p[4]-1:0})),ma=mean(hrs.map(t=>altH.get(t)));
 say(`average hour since 2022: BTC ${pct(mb,4)}, ALT minus BTC ${pct(ma,4)}`);
 for(const [n,a] of[['bounce',bounce],['whales',whale]]){const X=a.map(x=>{const f=windowFactors(x.t0,x.tx);return[1,f.btc,f.alt]}),r=ols(a.map(x=>x.v),X,{cl:a.map(x=>week(x.t0))}),len=a.map(x=>Math.max(1,(Math.floor((x.tx-1)/H)*H-x.t0)/H+1));
  const edge=a.map((x,i)=>x.v-len[i]*(r.beta[1]*mb+r.beta[2]*ma));const t=ols(edge,edge.map(()=>[1]),{cl:a.map(x=>week(x.t0))}).t[0];
  say(`${n.padEnd(7)} mean trade ${pct(mean(a.map(x=>x.v)),2)} | just holding the market those hours would give ${pct(mean(len.map(l=>l*(r.beta[1]*mb+r.beta[2]*ma))),2)} | edge above that ${pct(mean(edge),2)} (t ${t.toFixed(2)}), ${Math.round(mean(len))} h average hold`)}}
say('\n=== 8. Combining the rules: each sized once, on its volatility before 2025-12, to 10% a year (equal risk, returns never used to set weights) ===');
{// at most 10 hourly trades open at once, first come first served, like the listing portfolio
 const capped=a=>{const m=new Map();let open=[];for(const t of [...a].sort((p,q)=>p.t0-q.t0)){open=open.filter(x=>x>t.t0);if(open.length>=10)continue;open.push(t.tx);addMtm(m,t.R,t.j,t.q,t.e,t.g,t.v,0.1)}return m};
 const RAW={carry:carry.daily,listing:listDaily,bounce:capped(bounce),whales:capped(whale)},from=T('2022-01-01'),days=[];for(let d=from;d<=endAll;d+=DAY)days.push(d);
 const S={},K={};for(const [n,m] of Object.entries(RAW)){const v=days.map(d=>m.get(d)||0),dev=v.filter((_,i)=>days[i]<CUT);K[n]=0.10/(sd(dev)*Math.sqrt(365));S[n]=v.map(x=>K[n]*x)}
 say('size multiplier on each rule\'s standard position: '+Object.entries(K).map(([n,k])=>n+' '+k.toFixed(2)).join(', ')+' (standard: carry 1x each side across 14 baskets; listing 5% a side, 10 pairs; hourly rules 10% per trade, 10 open)');
 for(const [label,set] of[['carry alone',['carry']],['listing alone',['listing']],['bounce alone',['bounce']],['whales alone',['whales']],['carry + listing',['carry','listing']],['carry + listing + bounce',['carry','listing','bounce']],['all four',['carry','listing','bounce','whales']]]){
  const r=days.map((_,i)=>set.reduce((p,n)=>p+S[n][i],0)/set.length),yr={};days.forEach((d,i)=>{const y=iso(d).slice(0,4);yr[y]=(yr[y]??1)*(1+r[i])});
  const ho=r.filter((_,i)=>days[i]>=CUT);
  say(label.padEnd(26)+' '+pct(365*mean(r))+'/yr, sd '+pct(sd(r)*Math.sqrt(365))+', Sharpe '+(mean(r)/sd(r)*Math.sqrt(365)).toFixed(2)+', t '+nwT(r).toFixed(2)+', worst drop '+pct(dd(r))+' | since 2025-12: Sharpe '+(mean(ho)/sd(ho)*Math.sqrt(365)).toFixed(2)+' | '+Object.entries(yr).map(([y,v])=>y+' '+pct(v-1,0)).join(', '))}
 // 9. what each account size actually gets from the plan card: card weights (K/3), skipped sleeves left out, carry every k days.
 // Carry is rebuilt here after an independent review: delisted coins stay (settled at their last price), unfinished baskets are marked to
 // market, and for small accounts coins whose minimum order (today's) is above the per-coin amount are left out. Diagnostics, post hoc.
 const info=await (await fetch('https://fapi.binance.com/fapi/v1/exchangeInfo')).json();
 const minOf=Object.fromEntries(info.symbols.map(x=>[x.symbol,+((x.filters||[]).find(f=>f.filterType==='MIN_NOTIONAL')?.notional||5)]));
 const fit=max=>{const out=[];for(let t=T('2021-03-01');t<=last;t+=DAY){const items=[];for(const q of uniAt(t)){if((minOf[q]??5)>max)continue;const v=sig(q,t),e=openAt(q,t);if(v!==null&&e)items.push({s:q,v,e})}
   if(items.length<20)continue;const L=legs(items,1);if(!L)continue;const n=Math.min(14,Math.floor((last-t)/DAY)+1);
   const path=(q,sign)=>{let px=q.e;const r=[];for(let d=0;d<n;d++){const day=t+d*DAY,o1=openAt(q.s,day+DAY)??px;r.push(sign*((o1-px)/q.e-fsum(q.s,day,day+DAY)));px=o1}return r};
   const lp=L.long.map(q=>path(q,1)),sp=L.short.map(q=>path(q,-1));out.push({t,path:lp[0].map((_,d)=>mean(lp.map(z=>z[d]))+mean(sp.map(z=>z[d])))})}return out};
 const all=fit(1e9),small=fit(6);
 const carryK=(cs,k,p)=>{const m=new Map();for(const c of cs){if(Math.round((c.t-T('2021-03-01'))/DAY)%k!==p)continue;c.path.forEach((v,d)=>{const day=c.t+d*DAY;m.set(day,(m.get(day)||0)+(v-((d===0?1:0)+(d===c.path.length-1?1:0))*0.002)/Math.ceil(14/k))})}return m};
 let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,mid=a=>{const q=[...a].sort((x,y)=>x-y);return(q[(q.length-1)>>1]+q[q.length>>1])/2};
 say('\n=== 9. The plan card by account size (1x; delisted and open baskets counted; all carry start days, middle value; 1-year draws from 30-day blocks) ===');
 for(const [name,cs] of[['all coins',all],['minimum order $5 coins only',small]]){const m=carryK(cs,1,0),d=[...m.keys()].sort((x,y)=>x-y),r=d.map(x=>m.get(x));
  say('carry daily book alone, '+name+': '+pct(365*mean(r))+'/yr on each side, sd '+pct(sd(r)*Math.sqrt(365))+', worst drop '+pct(dd(r))+', since 2025-12 '+pct(365*mean(r.filter((_,i)=>d[i]>=CUT)))+'/yr, '+cs.length+' baskets')}
 for(const [label,k,set,cs] of[['daily carry + listing + bounce, all coins',1,['listing','bounce'],all],['L2 $7k+: 2-day carry + listing + bounce, all coins',2,['listing','bounce'],all],['L2 $7k+: same, $5-minimum coins',2,['listing','bounce'],small],['2 $3k-7k: 2-day carry + bounce, $5-minimum coins',2,['bounce'],small],['7 $850-3k: weekly carry + bounce, $5-minimum coins',7,['bounce'],small],['0 under $850: bounce only',0,['bounce'],small],['L listing + bounce, no carry',0,['listing','bounce'],small]]){
  const ph=[];for(let p=0;p<Math.max(k,1);p++){const cm=k?carryK(cs,k,p):new Map(),r=days.map(d=>K.carry/3*(cm.get(d)||0)+set.reduce((v,n)=>v+K[n]/3*(RAW[n].get(d)||0),0)),ho=r.filter((_,i)=>days[i]>=CUT),Y=[],D=[];
   for(let b=0;b<2000;b++){const y=[];while(y.length<365){const at=Math.floor(rnd()*(r.length-30));y.push(...r.slice(at,at+30))}y.length=365;Y.push(y.reduce((e,v)=>e*(1+v),1)-1);D.push(dd(y))}
   Y.sort((x,y)=>x-y);D.sort((x,y)=>x-y);ph.push([365*mean(r),sd(r)*Math.sqrt(365),dd(r),365*mean(ho),Y.filter(v=>v<0).length/2000,Y[100],D[100]])}
  const med=i=>mid(ph.map(x=>x[i]));
  say(label+': '+pct(med(0))+'/yr, sd '+pct(med(1))+', worst drop '+pct(med(2))+' (worst start day '+pct(Math.min(...ph.map(x=>x[2])))+'), since 2025-12 '+pct(med(3))+'/yr | losing year '+pct(med(4),0)+', 1 year in 20 below '+pct(med(5))+', 1 in 20 drops past '+pct(med(6)))}}
say('\n=== 5c. Carry with fewer baskets (a new one every k days, 14-day hold), development, all start days ===');
for(const k of[1,2,7,14]){const R_=[],D_=[];for(let p=0;p<k;p++){const m=new Map();for(const c of carry.cohorts){if(Math.round((c.t-T('2021-03-01'))/DAY)%k!==p||c.t+14*DAY>CUT)continue;c.path.forEach((v,d)=>{const day=c.t+d*DAY;m.set(day,(m.get(day)||0)+(v-((d===0?1:0)+(d===13?1:0))*0.002)/Math.ceil(14/k))})}
  const d=[...m.keys()].sort((a,b)=>a-b),r=d.map(x=>m.get(x));R_.push(mean(r)/sd(r)*Math.sqrt(365));D_.push(dd(r))}
 const q=[...R_].sort((a,b)=>a-b);say('every '+String(k).padStart(2)+' days ('+String(Math.ceil(14/k)).padStart(2)+' baskets open): Sharpe median '+q[q.length>>1].toFixed(2)+', range '+q[0].toFixed(2)+'..'+q.at(-1).toFixed(2)+' | worst drop median '+pct([...D_].sort((a,b)=>a-b)[D_.length>>1],0)+', worst '+pct(Math.min(...D_),0))}
fs.writeFileSync(process.env.DELISTED?'research55-plan-output.txt':'research50-output.txt',out.join('\n'));
