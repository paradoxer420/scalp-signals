// research34: which SCALP rule is best, on much longer intraday history than any earlier test (those used 16-187 days).
// PRE-REGISTERED before the download. Four variants, nothing tuned afterwards:
//  F  : best earlier rule (research13 "F"): the old app's trend-flip (quality filter), pullback, squeeze and NR7 signals on 15m and 1h, stop 1% or wider, same exits as the old app (stop / target / 30-40 candles).
//  P1 : the daily pullback-resume (the one entry with proven timing value, research27) on 1h candles, only in the direction of the DAILY trend; exit when the 1h trend breaks, or at the stop.
//  P2 : the same on 15m candles, only in the direction of the 4h trend.
//  P3 : P1 with a fixed target of 2x the stop distance as well.
//  trend state = close vs EMA50 and EMA20 vs EMA50, as in the swing book. Signal: state unchanged for 2 candles, the candle touched EMA20 and closed back on the trend side with a body in that direction. Stop = last two lows - 0.5 ATR (mirror); skipped if wider than 8% or (all P) tighter than 1%.
// Data: coins that were in the top 30 by 30-day volume on any 1st of the month in the window (delisted included); a trade is taken only while the coin is in that month's top 30. 1h: 18 months. 15m: 6 months.
// Costs (CLAUDE.md): fee 0.05% + slippage 0.05% per side, stop fills 0.1% worse, funding 0.01% per 8h held. Entry at the next candle's open; stop checked first if both hit.
// BEST = highest of the weaker half's profit factor, with 200+ trades. Above 1 in both halves = passes; otherwise it is the least bad and is labelled as losing.
// Usage: node research34.mjs fetch   then   node research34.mjs
import fs from 'node:fs';
import {execSync} from 'node:child_process';
const F='https://fapi.binance.com/fapi/v1/',H1=Date.parse('2025-06-01'),M15=Date.parse('2026-06-01'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(fs.readFileSync('klines-1d-all.json'));
// month-start top 30 by trailing 30-day quote volume (60+ days old then)
const top=new Map();
for(let y=2025;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t*1000<H1||t*1000>Date.now())continue;const a=[];
 for(const [s,v] of Object.entries(D)){const k=v.k;let lo=0,hi=k.length;while(lo<hi){const x=(lo+hi)>>1;k[x][0]<t?lo=x+1:hi=x}if(lo<60||k[lo-1][0]<t-3*86400)continue;let q=0;for(let i=lo-30;i<lo;i++)q+=k[i][5];a.push([q,s])}
 top.set(`${y}-${m}`,new Set(a.sort((x,y)=>y[0]-x[0]).slice(0,30).map(x=>x[1])))}
const member=(s,t)=>{const d=new Date(t*1000);return top.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)?.has(s)};
const syms=[...new Set([...top.values()].flatMap(s=>[...s]))];

if(process.argv[2]==='fetch'){
 async function get(u){for(let i=0;i<6;i++){await sleep(400);try{const r=await fetch(F+u,{signal:AbortSignal.timeout(20000)});if(r.status===429||r.status===418){await sleep(60000);continue}if(+r.headers.get('x-mbx-used-weight-1m')>1900)await sleep(20000);const j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j}catch(e){if(i===5){console.log('FAILED',u,e.message);return null}await sleep(3000)}}return null}
 const out={'1h':{},'15m':{}};let n=0;console.log('symbols',syms.length);
 for(const [tf,start,ms] of[['1h',H1,3600000],['15m',M15,900000]])for(const s of syms){const rows=[];let from=start;
   while(from<Date.now()){const j=await get(`klines?symbol=${s}&interval=${tf}&startTime=${from}&limit=1500`);if(!j||!j.length)break;rows.push(...j.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]));if(j.length<1500)break;from=j.at(-1)[0]+ms}
   while(rows.length&&rows.at(-1)[5]===0)rows.pop();out[tf][s]=rows;if(++n%40===0)console.log(tf,n)}
 for(const tf of['1h','15m'])fs.writeFileSync(`klines-${tf}-long.json`,JSON.stringify(out[tf]));
 console.log('saved');process.exit(0)}

// ---- the old app's signal code, taken unchanged from commit dc838f6 so F is exactly what the site ran ----
const old=execSync('git show dc838f6:index.html',{encoding:'utf8',maxBuffer:1e7}).split(/\r?\n/);
const code=old.slice(old.findIndex(l=>l.startsWith('const ema=')),old.findIndex(l=>l.startsWith('function stats(')))
 .filter(l=>!/^const (QF|SM|P)=/.test(l)).join('\n');
const app=new Function(`const ATRSL=1.5,MAXBARS=30,SM=()=>'pb',RGK=()=>null,QF=()=>0;${code};return{ema,rsi,atr,analyzeS,backtest}`)();
const {ema,atr,analyzeS}=app;
const FEE=0.0005,SLIP=0.0005,SPEN=0.001,FUND=0.0001/28800;
const net=t=>t.g*(t.ex/t.e-1)-2*(FEE+SLIP)-(t.stopped?SPEN:0)-FUND*t.sec;
const state=c=>{const a=ema(c,20),b=ema(c,50);return{a,st:c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0)}};
// higher-timeframe state of the last candle CLOSED before time t
function htf(rows,sec){const t=rows.map(r=>r[0]+sec),{st}=state(rows.map(r=>r[4]));return time=>{let lo=0,hi=t.length;while(lo<hi){const m=(lo+hi)>>1;t[m]<=time?lo=m+1:hi=m}return lo?st[lo-1]:0}}
const to4h=R=>{const o=[];for(const r of R){const t=r[0]-r[0]%14400;if(!o.length||o.at(-1)[0]!==t)o.push([t,r[1],r[2],r[3],r[4]]);else{const x=o.at(-1);x[2]=Math.max(x[2],r[2]);x[3]=Math.min(x[3],r[3]);x[4]=r[4]}}return o};
function pullback(s,R,sec,higher,target){const K=R.map(r=>({t:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5]})),c=K.map(k=>k.c),{a,st}=state(c),A=atr(K),T=[];let busy=0;
 for(let i=56;i<K.length-1;i++){if(i<busy)continue;const g=st[i],k=K[i];if(!g||st[i-1]!==g||!member(s,k.t))continue;
  if(!(g>0?k.l<=a[i]&&k.c>a[i]&&k.c>k.o:k.h>=a[i]&&k.c<a[i]&&k.c<k.o)||higher(k.t+sec)!==g)continue;
  const e=K[i+1].o,sl=g>0?Math.min(k.l,K[i-1].l)-0.5*A[i]:Math.max(k.h,K[i-1].h)+0.5*A[i],sp=Math.abs(e-sl)/e;if(!(sp>=0.01&&sp<=0.08&&(g>0?sl<e:sl>e)))continue;
  const tp=target?e+g*target*Math.abs(e-sl):null;
  for(let j=i+1;j<K.length-1;j++){const b=K[j];let ex=null,stopped=false,tx=b.t;
   if(g>0?b.l<=sl:b.h>=sl){ex=g>0?Math.min(sl,b.o):Math.max(sl,b.o);stopped=true;tx=b.t+sec/2}
   else if(tp!=null&&(g>0?b.h>=tp:b.l<=tp)){ex=tp;tx=b.t+sec/2}
   else if(st[j]!==g){ex=K[j+1].o;tx=K[j+1].t}
   if(ex!=null){T.push({s,g,t0:K[i+1].t,e,ex,sp,stopped,sec:tx-K[i+1].t});busy=j;break}}}
 return T}
function ruleF(s,R,sec,tf){const C=R.map(r=>({t:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5]})),T=[];
 for(const name of['flip','pb','sqz','nr7']){const A=analyzeS(name,C,tf,true),MB=A.mode==='pb'?40:30,pbm=name==='pb';let busy=0;
  for(let i=210;i<C.length-1;i++){const d=A.sig[i];if(i<busy||!d||!member(s,C[i].t))continue;
   const e=C[i+1].o,ext=A.ext&&A.ext[i];let r=1.5*A.at[i];if(ext!=null)r=Math.min(3*A.at[i],Math.max(0.8*A.at[i],Math.abs(e-(ext-d*0.2*A.at[i]))));
   const rr=pbm?2:1.5,sl=e-d*r,tp=e+d*rr*r,sp=r/e;if(!(sp>=0.01&&sp<=0.08))continue;let ex=null,j=i+1,stopped=false;
   for(;j<=Math.min(i+MB,C.length-1);j++){const k=C[j];if(d>0?k.l<=sl:k.h>=sl){ex=sl;stopped=true;break}if(d>0?k.h>=tp:k.l<=tp){ex=tp;break}}
   if(ex===null){j=Math.min(i+MB,C.length-1);ex=C[j].c}
   T.push({s,g:d,t0:C[i+1].t,e,ex,sp,stopped,sec:C[j].t-C[i+1].t+sec/2,name,tf});busy=j}}
 return T}

const H=JSON.parse(fs.readFileSync('klines-1h-long.json')),Q=JSON.parse(fs.readFileSync('klines-15m-long.json'));
const V={F:[],P1:[],P2:[],P3:[]};
for(const s of syms){const h=H[s]||[],q=Q[s]||[];if(h.length>300){const day=htf(D[s].k,86400);V.P1.push(...pullback(s,h,3600,day));V.P3.push(...pullback(s,h,3600,day,2));V.F.push(...ruleF(s,h,3600,'1h'));
  if(q.length>300)V.P2.push(...pullback(s,q,900,htf(to4h(h),14400)))}
 if(q.length>300)V.F.push(...ruleF(s,q,900,'15m'))}
const out=[],P=x=>{out.push(x);console.log(x)};
const stat=a=>{if(!a.length)return'n=0';const r=a.map(net),w=r.filter(v=>v>0).reduce((x,v)=>x+v,0),l=-r.filter(v=>v<=0).reduce((x,v)=>x+v,0);return`n=${a.length} win ${(100*r.filter(v=>v>0).length/a.length).toFixed(0)}% avg ${(100*(w-l)/a.length).toFixed(2)}% PF ${(l?w/l:99).toFixed(2)}`};
const pf=a=>{const r=a.map(net),w=r.filter(v=>v>0).reduce((x,v)=>x+v,0),l=-r.filter(v=>v<=0).reduce((x,v)=>x+v,0);return l?w/l:99};
P(`symbols ${syms.length}; 1h from ${new Date(H1).toISOString().slice(0,10)}, 15m from ${new Date(M15).toISOString().slice(0,10)}`);
const score={};
for(const [k,T] of Object.entries(V)){T.sort((a,b)=>a.t0-b.t0);const cut=(T[0].t0+T.at(-1).t0)/2,old_=T.filter(t=>t.t0<cut),nw=T.filter(t=>t.t0>=cut);
 score[k]=T.length>=200?Math.min(pf(old_),pf(nw)):0;
 P(`\n=== ${k} ===\nall   ${stat(T)}\nolder ${stat(old_)}\nnewer ${stat(nw)}\nlong  ${stat(T.filter(t=>t.g>0))} | short ${stat(T.filter(t=>t.g<0))}`);
 const yq={};for(const t of T){const d=new Date(t.t0*1000),k2=`${d.getUTCFullYear()}Q${Math.floor(d.getUTCMonth()/3)+1}`;(yq[k2]=yq[k2]||[]).push(t)}
 P('by quarter: '+Object.entries(yq).map(([q,a])=>`${q} PF ${pf(a).toFixed(2)} (${a.length})`).join(' | '));
 const sp=T.map(t=>t.sp).sort((a,b)=>a-b),a1=sp[Math.floor(sp.length/3)],a2=sp[Math.floor(2*sp.length/3)];P(`stop width terciles (a volatility proxy): tight ${stat(T.filter(t=>t.sp<a1))} | mid ${stat(T.filter(t=>t.sp>=a1&&t.sp<a2))} | wide ${stat(T.filter(t=>t.sp>=a2))}`);
 P(`without slippage (fee only): PF ${(()=>{const r=T.map(t=>net(t)+2*SLIP+(t.stopped?SPEN:0)),w=r.filter(v=>v>0).reduce((x,v)=>x+v,0),l=-r.filter(v=>v<=0).reduce((x,v)=>x+v,0);return(w/l).toFixed(2)})()}`)}
const best=Object.entries(score).sort((a,b)=>b[1]-a[1])[0];
P(`\nBEST (by the weaker half): ${best[0]} with ${best[1].toFixed(2)} -> ${best[1]>1?'PASSES':'still loses in at least one half'}`);
fs.writeFileSync('research34-output.txt',out.join('\n'));
