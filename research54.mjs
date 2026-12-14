// research54: three "someone is forced to trade at a knowable time" ideas. PRE-REGISTERED 2026-12-14 before any return was looked at.
// Data: hourly candles (2021-12 on), funding-all.json, open interest metrics-1h.jsonl. Universe: research35 monthly top-30 (point in time).
// Development = entries and exits before 2025-12-01; holdout (from 2025-12-01) opened once, passers only.
// C liquidation-flush rebound: at the close of hour i the 4h return is <= -k sd (sd of 4h returns over the previous 720 hours) AND open
//   interest fell 10%+ over the same 4 hours (positions force-closed, not just a price move). Long the next open, hold H hours, one open
//   trade per coin. C1 k=3 H=24, C2 k=3 H=72, C3 k=2 H=24, C4 k=2 H=72. Controls: the same price rule with no OI condition and with OI
//   flat or up (change > -2%). Costs 0.15% a side (0.05% fee + 0.1% slippage in a panic), funding included.
//   PASS: 200+ trades, week-clustered t >= 3, older and newer half positive, mean above the price-only control, above the 95th percentile
//   of 200 random-hour placebos, and alpha after BTC and alt moves over the same window positive with t >= 2.
// F funding-farmer exit: the side that receives funding tends to close right after collecting. After a settlement with |rate| >= 0.1%
//   enter at the open of that hour in the direction sign(rate) (shorts buying back after positive funding): F1 hold 1h, F2 hold 4h.
//   F3 the payers leave early: with the previous rate |r| >= 0.1%, trade -sign(r) over the hour before the next settlement, out at it.
//   Costs 0.15% a side. PASS: 200+ events, day-clustered t >= 3, both halves positive, above the 95th percentile of 200 placebos (same
//   rule at random settlements of the same coin whose rate is under 0.05%). If the mean before costs is under 0.30% it fails outright.
// B leveraged bitcoin ETF close (SCREEN ONLY, no trade rule): BTC return 15:00-16:00 New York time, signed by the move from the previous
//   16:00 to 15:00, NYSE days, after 2023-06-27 (first 2x ETF) against before; all days and days with a move of 2%+. Stop unless the later
//   mean is >= 0.25% (twice a round trip) and the earlier one is under a third of it. Also the 16:00-17:00 hour, signed the same way.
// Usage: node --max-old-space-size=8192 research54.mjs
import fs from 'node:fs';
import {member,fsum} from './research35.mjs';
import {series} from './research38.mjs';
import {metrics} from './research43.mjs';
import {mulberry} from './research47.mjs';
const H=3600,DAY=86400,T=d=>Date.parse(d)/1000,iso=t=>new Date(t*1000).toISOString().slice(0,10),CUT=T('2025-12-01'),START=T('2022-01-01');
const out=[],say=v=>{out.push(v);console.log(v)},pct=(v,d=2)=>(100*v).toFixed(d)+'%';
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};
function inv(A){const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c];for(let j=0;j<2*n;j++)M[c][j]/=d;for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}}return M.map(r=>r.slice(n))}
const mul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((p,v,k)=>p+v*B[k][j],0)));
function ols(y,X,cl){const k=X[0].length,XtX=Array.from({length:k},()=>new Array(k).fill(0)),Xty=new Array(k).fill(0);
 X.forEach((x,i)=>{for(let a=0;a<k;a++){Xty[a]+=x[a]*y[i];for(let b=0;b<k;b++)XtX[a][b]+=x[a]*x[b]}});const Xi=inv(XtX),beta=Xi.map(r=>r.reduce((p,v,j)=>p+v*Xty[j],0));
 const e=y.map((v,i)=>v-X[i].reduce((p,x,j)=>p+x*beta[j],0)),S=Array.from({length:k},()=>new Array(k).fill(0)),g=new Map();
 X.forEach((x,i)=>{const s=g.get(cl[i])||new Array(k).fill(0);x.forEach((v,j)=>s[j]+=v*e[i]);g.set(cl[i],s)});for(const s of g.values())for(let a=0;a<k;a++)for(let b=0;b<k;b++)S[a][b]+=s[a]*s[b];
 const V=mul(mul(Xi,S),Xi);return{beta,t:beta.map((b,j)=>b/Math.sqrt(V[j][j]))}}
{const r=ols([3,5,7,9],[[1,1],[1,2],[1,3],[1,4]],[0,1,2,3]);if(Math.abs(r.beta[0]-1)>1e-9||Math.abs(r.beta[1]-2)>1e-9)throw new Error('ols self-check')}
const clT=(a,cl)=>ols(a,a.map(()=>[1]),cl)?.t[0];
const week=t=>Math.floor((t-4*DAY)/(7*DAY)),day=t=>Math.floor(t/DAY);
const p95=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*0.95)-1];

const H1=series(1e12),MET=metrics(),FR=JSON.parse(fs.readFileSync('funding-all.json'));
const AT={};for(const [s,R] of Object.entries(H1))AT[s]=new Map(R.map((k,i)=>[k[0],i]));
// price at time t = open of the candle starting at t, else the last close before it
const px=(s,t)=>{const i=AT[s].get(t);if(i!==undefined)return H1[s][i][1];for(let u=t-H;u>t-48*H;u-=H){const j=AT[s].get(u);if(j!==undefined)return H1[s][j][4]}return null};
// hourly BTC and (alt minus BTC) returns, for the event regressions
const BTCh=new Map(H1.BTCUSDT.map(k=>[k[0],k])),altH=new Map();{const acc=new Map();for(const [s,R] of Object.entries(H1)){if(s==='BTCUSDT')continue;for(let i=1;i<R.length;i++){const t=R[i][0];if(R[i-1][0]!==t-H||!member(s,t))continue;const a=acc.get(t)||[0,0];a[0]+=R[i][4]/R[i-1][4]-1;a[1]++;acc.set(t,a)}}
 for(const [t,[sm,n]] of acc){const b=BTCh.get(t),p=BTCh.get(t-H);if(b&&p)altH.set(t,sm/n-(b[4]/p[4]-1))}}
const factors=(t0,tx)=>{let alt=0;for(let t=t0;t<tx;t+=H)alt+=altH.get(t)||0;const a=px('BTCUSDT',t0),b=px('BTCUSDT',tx);return[a&&b?b/a-1:0,alt]};

// ---- C: liquidation flush ----
say(`hourly coins ${Object.keys(H1).length}, with open interest ${Object.keys(H1).filter(s=>MET[s]).length}`);
const COST=0.0015;
const tradeC=(s,t0,hold)=>{const e=AT[s].get(t0)!==undefined?H1[s][AT[s].get(t0)][1]:null,tx=t0+hold*H,x=px(s,tx);return e&&x&&x>0?{s,t0,tx,r:x/e-1-fsum(s,t0,tx)-2*COST}:null};
const sig=[]; // every qualifying hour: {s,t0 (entry), k3, flush, flat}
const eligible={}; // s -> entry times in development and holdout where the coin is a member (for placebos)
for(const [s,R] of Object.entries(H1)){if(!MET[s])continue;const n=R.length,r4=new Array(n).fill(null);for(let i=4;i<n;i++)if(R[i-4][0]===R[i][0]-4*H)r4[i]=R[i][4]/R[i-4][4]-1;
 let sum=0,sq=0,cnt=0;const add=(v,w)=>{if(v===null)return;sum+=w*v;sq+=w*v*v;cnt+=w};eligible[s]=[];
 for(let i=0;i<n-1;i++){
  // window: r4 ending in [i-720, i-4], so it never includes the current move
  add(i-4>=0?r4[i-4]:null,1);add(i-724>=0?r4[i-724]:null,-1);
  const t0=R[i+1][0];if(t0!==R[i][0]+H||!member(s,t0))continue;eligible[s].push(t0);
  if(r4[i]===null||cnt<600||r4[i]>=0)continue;const sdv=Math.sqrt(Math.max(0,sq/cnt-(sum/cnt)**2));if(!(sdv>0))continue;const z=r4[i]/sdv;if(z>-2)continue;
  const a=MET[s].get(R[i][0])?.[0],b=MET[s].get(R[i-4][0])?.[0];if(!a||!b)continue;sig.push({s,t0,z,oi:a/b-1})}}
sig.sort((a,b)=>a.t0-b.t0);
const run=(k,hold,cond,from,to)=>{const busy={},a=[];for(const q of sig){if(q.z>-k||!cond(q.oi)||q.t0<from||q.t0+hold*H>to||q.t0<(busy[q.s]||0))continue;const tr=tradeC(q.s,q.t0,hold);if(!tr)continue;busy[q.s]=tr.tx;a.push(tr)}return a};
const placeboC=(tr,hold,from,to)=>{const M=[];for(let n=0;n<200;n++){const rnd=mulberry(700+n),r=[];for(const q of tr){const E=eligible[q.s];let v=null;for(let m=0;m<30&&!v;m++){const t=E[Math.floor(rnd()*E.length)];if(t>=from&&t+hold*H<=to)v=tradeC(q.s,t,hold)}if(v)r.push(v.r)}M.push(mean(r))}return p95(M)};
const stat=tr=>{const y=tr.map(x=>x.r),h=y.length>>1,cl=tr.map(x=>week(x.t0));return{n:y.length,mean:mean(y),win:y.filter(v=>v>0).length/y.length,pf:pf(y),t:clT(y,cl),older:mean(y.slice(0,h)),newer:mean(y.slice(h)),weeks:new Set(cl).size,cl,y}};
const line=q=>`n=${q.n} in ${q.weeks} weeks, mean ${pct(q.mean)}, win ${pct(q.win,0)}, PF ${q.pf.toFixed(2)}, t ${q.t.toFixed(2)} | older ${pct(q.older)} newer ${pct(q.newer)}`;
say('\n=== C. Liquidation flush rebound, development 2022-01 to 2025-11, net of 0.15% a side and funding ===');
const passC=[];
for(const [name,k,hold] of[['C1 3 sd, 24h',3,24],['C2 3 sd, 72h',3,72],['C3 2 sd, 24h',2,24],['C4 2 sd, 72h',2,72]]){
 const tr=run(k,hold,oi=>oi<=-0.10,START,CUT),all=run(k,hold,()=>true,START,CUT),flat=run(k,hold,oi=>oi>-0.02,START,CUT);
 if(tr.length<30){say(`${name}: only ${tr.length} trades`);continue}
 const q=stat(tr),X=tr.map(x=>[1,...factors(x.t0,x.tx)]),a=ols(q.y,X,q.cl),pl=placeboC(tr,hold,START,CUT),ca=stat(all),cf=flat.length>30?stat(flat):null;
 const ok=q.n>=200&&q.t>=3&&q.older>0&&q.newer>0&&q.mean>ca.mean&&q.mean>pl&&a.beta[0]>0&&a.t[0]>=2;if(ok)passC.push([name,k,hold]);
 say(`${name}: ${line(q)}\n   alpha ${pct(a.beta[0])} (t ${a.t[0].toFixed(2)}), BTC beta ${a.beta[1].toFixed(2)}, ALT beta ${a.beta[2].toFixed(2)} | random-hour 95th ${pct(pl)} | ${ok?'PASS':'fail'}`);
 say(`   control, price drop only: ${line(ca)}${cf?`\n   control, drop with open interest flat or up: ${line(cf)}`:''}`)}
if(passC.length){say('\n--- C holdout, passers only ---');for(const [name,k,hold] of passC){const tr=run(k,hold,oi=>oi<=-0.10,CUT,1e12);say(`${name}: ${tr.length?line(stat(tr)):'no trades'}`)}}else say('no flush variant passed, so the holdout stays unopened');

// ---- F: funding-farmer exit ----
const events={F1:[],F2:[],F3:[]},quiet={};
for(const [s,R] of Object.entries(H1)){const f=FR[s];if(!f)continue;const q=quiet[s]=[];
 for(let n=1;n<f.length;n++){const t=Math.round(f[n][0]/H)*H,rate=f[n][1],prev=f[n-1][1];if(t<START||!member(s,t))continue;
  if(Math.abs(rate)<0.0005)q.push(t);
  if(Math.abs(rate)>=0.001){events.F1.push({s,t,g:Math.sign(rate),h:1});events.F2.push({s,t,g:Math.sign(rate),h:4})}
  if(Math.abs(prev)>=0.001)events.F3.push({s,t:t-H,g:-Math.sign(prev),h:1,noFund:true})}}
const tradeF=(s,t,g,h,noFund)=>{const i=AT[s].get(t);if(i===undefined)return null;const e=H1[s][i][1],x=px(s,t+h*H);if(!e||!x)return null;const raw=g*(x/e-1);return{s,t0:t,tx:t+h*H,raw,r:raw-(noFund?0:g*fsum(s,t,t+h*H))-2*COST}};
say('\n=== F. Funding-farmer exit, development, net of 0.15% a side ===');
for(const [name,list] of Object.entries(events)){const dev=list.filter(q=>q.t+q.h*H<=CUT).map(q=>{const v=tradeF(q.s,q.t,q.g,q.h,q.noFund);return v&&{...v,g:q.g,h:q.h,noFund:q.noFund}}).filter(Boolean).sort((a,b)=>a.t0-b.t0);
 if(dev.length<30){say(`${name}: only ${dev.length} events`);continue}
 const y=dev.map(x=>x.r),h=y.length>>1,t=clT(y,dev.map(x=>day(x.t0))),gross=mean(dev.map(x=>x.raw));
 const M=[];for(let n=0;n<200;n++){const rnd=mulberry(900+n),r=[];for(const e of dev){const Q=quiet[e.s];if(!Q.length)continue;const u=Q[Math.floor(rnd()*Q.length)],v=tradeF(e.s,e.noFund?u-H:u,e.g,e.h,e.noFund);if(v)r.push(v.r)}M.push(mean(r))}
 const pl=p95(M),ok=dev.length>=200&&t>=3&&mean(y.slice(0,h))>0&&mean(y.slice(h))>0&&mean(y)>pl&&gross>=0.003;
 say(`${name}: n=${dev.length}, mean before costs ${pct(gross,3)}, after ${pct(mean(y),3)}, t ${t.toFixed(2)} | older ${pct(mean(y.slice(0,h)),3)} newer ${pct(mean(y.slice(h)),3)} | quiet-settlement 95th ${pct(pl,3)} | ${ok?'PASS':'fail'}`);
 if(ok){const ho=list.filter(q=>q.t>=CUT).map(q=>tradeF(q.s,q.t,q.g,q.h,q.noFund)).filter(Boolean);say(`   holdout: n=${ho.length}, mean ${pct(mean(ho.map(x=>x.r)),3)}, PF ${pf(ho.map(x=>x.r)).toFixed(2)}`)}}

// ---- B: leveraged bitcoin ETF close (screen) ----
const HOL=new Set(['2021-12-24','2022-01-17','2022-02-21','2022-04-15','2022-05-30','2022-06-20','2022-07-04','2022-09-05','2022-11-24','2022-12-26','2023-01-02','2023-01-16','2023-02-20','2023-04-07','2023-05-29','2023-06-19','2023-07-04','2023-09-04','2023-11-23','2023-12-25','2024-01-01','2024-01-15','2024-02-19','2024-03-29','2024-05-27','2024-06-19','2024-07-04','2024-09-02','2024-11-28','2024-12-25','2025-01-01','2025-01-09','2025-01-20','2025-02-17','2025-04-18','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-11-27','2025-12-25','2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25']);
const nth=(y,m,n)=>{const first=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+((7-first)%7)+7*(n-1))/1000}; // n-th Sunday
const dst=t=>{const y=new Date(t*1000).getUTCFullYear();return t>=nth(y,2,2)&&t<nth(y,10,1)};
const days=[];for(let d=START;d<CUT;d+=DAY){const w=new Date(d*1000).getUTCDay();if(w===0||w===6||HOL.has(iso(d)))continue;const close=d+(dst(d)?20:21)*H;days.push(close)}
const rows=[];for(let i=1;i<days.length;i++){const c=days[i],p=px('BTCUSDT',days[i-1]),a=px('BTCUSDT',c-H),b=px('BTCUSDT',c),z=px('BTCUSDT',c+H);if(!p||!a||!b||!z||!BTCh.has(c))continue;const move=a/p-1,g=Math.sign(move);rows.push({t:c,move,last:g*(b/a-1),after:g*(z/b-1)})}
say('\n=== B. Screen: BTC in the last hour before the New York close, signed by the day\'s move (before costs) ===');
const LAUNCH=T('2023-06-27');
for(const [label,f] of[['all days',()=>true],['move 2%+',r=>Math.abs(r.move)>=0.02]]){for(const [per,g] of[['before the 2x ETFs',r=>r.t<LAUNCH],['after',r=>r.t>=LAUNCH]]){const a=rows.filter(r=>f(r)&&g(r)),y=a.map(r=>r.last),z=a.map(r=>r.after);
 say(`${label.padEnd(9)} ${per.padEnd(19)} n=${String(a.length).padStart(4)} | 15-16h ${pct(mean(y),3)} (t ${clT(y,a.map(r=>week(r.t))).toFixed(2)}) | 16-17h ${pct(mean(z),3)} (t ${clT(z,a.map(r=>week(r.t))).toFixed(2)})`)}}
fs.writeFileSync('research54-output.txt',out.join('\n'));
