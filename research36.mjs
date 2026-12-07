// research36: do 3-minute rules work better? (asked 2026-12-07: add them only if proven better, else leave them out)
// PRE-REGISTERED before the 3m data was downloaded or any of these ran. Four variants, nothing tuned afterwards.
//  M1 PULLBACK: the 1h card's rule on 3m: trend state (close vs EMA50, EMA20 vs EMA50) unchanged for 2 candles, the candle touched EMA20 and closed back, last closed 1h trend agrees.
//               Stop = last two lows - 0.5 ATR (mirror), skipped if tighter than 0.5% or wider than 8%. Out when the 3m trend breaks.
//  M2 SHOCK   : a 3m candle (close/open-1) of at least 5x its 480-candle (1 day) standard deviation AND at least 2%: fade at the next open, opposite BTC leg, out after 60 minutes.
//  M3 NOISE   : the noise band (research35 R3) checked on every 3m close: band = day open +/- average |close/day open - 1| at that time of day over the previous 14 days. Out back inside the band or at the day's end.
//  M4 CHANNEL : close above the previous 4 hours' high with the 1h trend up (mirror): next open, stop 3 ATR, out when a close breaks the previous 2 hours' low.
// Disaster stop 10% on M2 and M3. One open position per coin per rule. Coins: point-in-time top 30. Costs as research35 (about 0.2% a round trip before funding).
// Window: 2026-06-01 on. PASS = 200+ trades and profit factor above 1 in BOTH halves; a passer must then also be above 1 on 2026-01-01..05-31 before it goes on the page.
// Usage: node research36.mjs fetch   then   node research36.mjs
import fs from 'node:fs';
import {walk,member,ema,atr,gross,net} from './research35.mjs';
const API='https://fapi.binance.com/fapi/v1/',START=Date.parse('2026-06-01')/1000,DAY=86400,SEC=180,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const H=JSON.parse(fs.readFileSync('klines-1h-long.json'));

if(process.argv[2]==='fetch'){
 async function get(u){for(let i=0;i<6;i++){await sleep(350);try{const r=await fetch(API+u,{signal:AbortSignal.timeout(20000)});if(r.status===429||r.status===418){await sleep(60000);continue}if(+r.headers.get('x-mbx-used-weight-1m')>1900)await sleep(20000);const j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j}catch(e){if(i===5){console.log('FAILED',u,e.message);return null}await sleep(3000)}}return null}
 const months=[];for(let m=5;;m++){const t=Date.UTC(2026,m,1)/1000;if(t*1000>Date.now())break;months.push(t)}
 const out={};let n=0;
 for(const s of Object.keys(H)){const mine=months.filter(t=>member(s,t));if(!mine.length)continue;const rows=[],end=(mine.at(-1)+31*DAY)*1000;let from=(mine[0]-15*DAY)*1000;
  while(from<Math.min(end,Date.now())){const j=await get(`klines?symbol=${s}&interval=3m&startTime=${from}&limit=1500`);if(!j||!j.length)break;rows.push(...j.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]));if(j.length<1500)break;from=j.at(-1)[0]+SEC*1000}
  while(rows.length&&rows.at(-1)[5]===0)rows.pop();out[s]=rows;if(++n%10===0)console.log('done',n)}
 fs.writeFileSync('klines-3m.json',JSON.stringify(out));console.log('saved',n);process.exit(0)}

const state=c=>{const a=ema(c,20),b=ema(c,50);return{a,st:c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0)}};
const hourTrend=s=>{const K=H[s],{st}=state(K.map(k=>k[4])),end=K.map(k=>k[0]+3600);return t=>{let lo=0,hi=end.length;while(lo<hi){const m=(lo+hi)>>1;end[m]<=t?lo=m+1:hi=m}return lo?st[lo-1]:0}};
export function rules3(s,R,btc,dead,hour){const T={M1:[],M2:[],M3:[],M4:[]},busy={},dis=(g,e)=>e*(1-g*0.1),n=R.length;
 const open=(name,j0,g,e,sl,done,hedge)=>{const t0=R[j0][0];if(!member(s,t0))return;const x=walk(R,j0,g,e,sl,done,dead);if(!x)return;
  const t={s,g,t0,e,ex:x.ex,tx:x.stopped?R[x.j][0]+SEC/2:x.tx,stopped:x.stopped};
  if(hedge){const a=btc.get(t0),b=btc.get(x.stopped?R[x.j][0]:R[x.j+1]?.[0]??R[x.j][0]);if(!a||!b)return;t.b0=a[1];t.bx=x.stopped?b[4]:x.tx===b[0]?b[1]:b[4]}
  T[name].push(t);busy[name]=x.j+1};
 const free=(name,i)=>i>=(busy[name]||0);
 const c=R.map(k=>k[4]),{a,st}=state(c),A=atr(R),ret=R.map(k=>k[4]/k[1]-1),first=new Map(),traded=new Set();R.forEach((k,i)=>{if(k[0]%DAY===0)first.set(k[0],i)});
 // average |close/day open - 1| at the same time of day over the previous 14 days (null if a day is missing)
 const band=(d,slot)=>{let v=0;for(let q=1;q<=14;q++){const f=first.get(d-q*DAY),k=f!=null&&R[f+slot];if(!k||k[0]!==d-q*DAY+slot*SEC)return null;v+=Math.abs(k[4]/R[f][1]-1)}return v/14};
 let sum=0,sq=0;
 for(let i=0;i<n-1;i++){const k=R[i],next=R[i+1],d=k[0]-k[0]%DAY,slot=(k[0]-d)/SEC;
  if(i>=56&&free('M1',i)){const g=st[i];if(g&&st[i-1]===g&&(g>0?k[3]<=a[i]&&k[4]>a[i]&&k[4]>k[1]:k[2]>=a[i]&&k[4]<a[i]&&k[4]<k[1])&&hour(k[0]+SEC)===g){
    const e=next[1],sl=g>0?Math.min(k[3],R[i-1][3])-0.5*A[i]:Math.max(k[2],R[i-1][2])+0.5*A[i],sp=Math.abs(e-sl)/e;if(sp>=0.005&&sp<=0.08&&(g>0?sl<e:sl>e))open('M1',i+1,g,e,sl,j=>st[j]!==g)}}
  if(i>=480){const m=sum/480,sd=Math.sqrt(Math.max(0,sq/480-m*m));
   if(s!=='BTCUSDT'&&Math.abs(ret[i])>=0.02&&Math.abs(ret[i])>=5*sd&&free('M2',i)){const g=ret[i]>0?-1:1,end=next[0]+3600;open('M2',i+1,g,next[1],dis(g,next[1]),j=>R[j+1][0]>=end,true)}}
  sum+=ret[i]-(i>=480?ret[i-480]:0);sq+=ret[i]**2-(i>=480?ret[i-480]**2:0);
  const i0=first.get(d);
  if(i0!=null&&slot<479&&!traded.has(d)&&free('M3',i)){const v=band(d,slot);
   if(v!=null){const o=R[i0][1],g=k[4]>o*(1+v)?1:k[4]<o*(1-v)?-1:0;
    if(g){traded.add(d);open('M3',i+1,g,next[1],dis(g,next[1]),j=>{if(R[j+1][0]%DAY===0)return true;const w=band(d,(R[j][0]-d)/SEC);return w!=null&&(g>0?R[j][4]<o*(1+w):R[j][4]>o*(1-w))})}}}
  if(i>=80&&free('M4',i)){let hi=-Infinity,lo=Infinity;for(let q=i-80;q<i;q++){hi=Math.max(hi,R[q][2]);lo=Math.min(lo,R[q][3])}
   const g=k[4]>hi?1:k[4]<lo?-1:0;
   if(g&&hour(k[0]+SEC)===g){const e=next[1],sl=e-g*3*A[i];if(g>0?sl<e:sl>e)open('M4',i+1,g,e,sl,j=>{let h2=-Infinity,l2=Infinity;for(let q=j-40;q<j;q++){h2=Math.max(h2,R[q][2]);l2=Math.min(l2,R[q][3])}return g>0?R[j][4]<l2:R[j][4]>h2})}}}
 return T}

if(process.argv[1].endsWith('research36.mjs')){
 const K=JSON.parse(fs.readFileSync('klines-3m.json')),btc=new Map(K.BTCUSDT.map(k=>[k[0],k])),end=Math.max(...Object.values(K).map(r=>r.length?r.at(-1)[0]:0));
 const ALL={M1:[],M2:[],M3:[],M4:[]};
 for(const [s,R] of Object.entries(K)){if(R.length<1000||!H[s])continue;const T=rules3(s,R,btc,R.at(-1)[0]<end-2*DAY,hourTrend(s));for(const m of Object.keys(ALL))for(const t of T[m])if(t.t0>=START)ALL[m].push(t)}
 const out=[],P=x=>{out.push(x);console.log(x)};
 const pf=a=>{let w=0,l=0;for(const t of a){const v=net(t);v>0?w+=v:l-=v}return l?w/l:a.length?99:0};
 const stat=a=>{if(!a.length)return'n=0';const r=a.map(net);return`n=${a.length} win ${(100*r.filter(v=>v>0).length/a.length).toFixed(0)}% gross ${(100*a.reduce((x,t)=>x+gross(t),0)/a.length).toFixed(3)}% net ${(100*r.reduce((x,v)=>x+v,0)/a.length).toFixed(3)}% PF ${pf(a).toFixed(2)}`};
 const NAMES={M1:'M1 PULLBACK',M2:'M2 SHOCK fade, BTC hedged',M3:'M3 NOISE band',M4:'M4 CHANNEL 4h breakout'},passed=[];
 for(const [m,a] of Object.entries(ALL)){a.sort((x,y)=>x.t0-y.t0);const cut=a.length?(a[0].t0+a.at(-1).t0)/2:0,o=a.filter(t=>t.t0<cut),w=a.filter(t=>t.t0>=cut),pass=a.length>=200&&pf(o)>1&&pf(w)>1;if(pass)passed.push(m);
  P(`\n=== ${NAMES[m]} (3m): ${pass?'PASS':'FAIL'} ===\nall   ${stat(a)}\nolder ${stat(o)}\nnewer ${stat(w)}\nlong  ${stat(a.filter(t=>t.g>0))} | short ${stat(a.filter(t=>t.g<0))}`);
  const mo={};for(const t of a)(mo[new Date(t.t0*1000).toISOString().slice(0,7)]??=[]).push(t);P('by month: '+Object.entries(mo).map(([k,v])=>`${k} PF ${pf(v).toFixed(2)} (${v.length})`).join(' | '))}
 P(`\nPASSED: ${passed.join(', ')||'nothing'}`);
 fs.writeFileSync('research36-output.txt',out.join('\n'))}
