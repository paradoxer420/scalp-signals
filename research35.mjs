// research35: six intraday rules found in published/online work (2026-12-07 search), tested after costs.
// PRE-REGISTERED before the older data was downloaded or any of these ran. Nothing is tuned afterwards. About 38 variants were tried earlier in this project, so a lone marginal pass is probably luck.
// All on 1h candles, UTC days. "next open" = open of the candle after the signal candle.
//  R1 EVENING  (Quantpedia "overnight seasonality"): long BTC at the 21:00 open, out at the 23:00 open. Every day.
//  R2 SHOCK    (intraday overreaction papers; BTC hedge because a re-test found half the rebound was just BTC): an hourly candle (close/open-1) of at least 4x its 168-hour standard deviation AND at least 3%:
//              fade it at the next open, opposite same-dollar BTC leg, out after 4 hours.
//  R3 NOISE    (Zarattini, Aziz, Barbon intraday momentum): band = day open +/- the average |close/day open - 1| at that hour over the previous 14 days. First hourly close outside it: trade that way at the next open.
//              Out when a close is back inside the band, or at the day's end. One trade per coin per day.
//  R4 BREAKOUT (Larry Williams): stop order at day open +/- 0.5 x yesterday's range; the first side touched fills (both in one candle: worst case assumed, the side the candle closed against). Out at the next day's open.
//  R5 LASTHOUR (Shen, Urquhart, Wang intraday momentum): direction of the 00:00 candle, traded from the 23:00 open to the next 00:00 open.
//  R6 CHANNEL  (Donchian breakout with trend filter): close above the previous 48 hours' high with the daily trend up (mirror short): next open, stop 3 ATR, out when a close breaks the previous 24 hours' low.
// Every rule also has a disaster stop 10% against the entry on the coin (R6 uses its tighter 3 ATR stop). One open position per coin per rule.
// Coins: point-in-time top 30 by 30-day volume on the 1st of each month, delisted included (R1: BTC only).
// Costs: fee 0.05% + slippage 0.05% per side (BTC hedge leg 0.02% slippage), stop fills 0.1% worse, actual funding.
// Periods: OLD = 2022-01-01 to 2025-05-31 (no intraday rule has seen it), NEW = 2025-06-01 on.
// PASS = 200+ trades in NEW, profit factor above 1 in BOTH halves of NEW and above 1 in OLD. Only a passing rule goes on the page.
// Usage: node research35.mjs fetch   (older 1h candles -> klines-1h-old.json)   then   node research35.mjs
import fs from 'node:fs';
const API='https://fapi.binance.com/fapi/v1/',OLD0=Date.parse('2022-01-01')/1000,NEW0=Date.parse('2025-06-01')/1000,DAY=86400,sleep=ms=>new Promise(r=>setTimeout(r,ms));
// DELISTED=1 adds the coins Binance removed from its symbol list (fetch-delisted.mjs, research55)
const D={...(process.env.DELISTED?JSON.parse(fs.readFileSync('delisted-1d.json')):{}),...JSON.parse(fs.readFileSync('klines-1d-all.json'))};delete D.USDCUSDT;
const top=new Map();
for(let y=2022;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t*1000>Date.now())continue;const a=[];
 for(const [s,v] of Object.entries(D)){const k=v.k;let lo=0,hi=k.length;while(lo<hi){const x=(lo+hi)>>1;k[x][0]<t?lo=x+1:hi=x}if(lo<60||k[lo-1][0]<t-3*DAY)continue;let q=0;for(let i=lo-30;i<lo;i++)q+=k[i][5];a.push([q,s])}
 top.set(`${y}-${m}`,{t,set:new Set(a.sort((x,y)=>y[0]-x[0]).slice(0,30).map(x=>x[1]))})}
const member=(s,t)=>{const d=new Date(t*1000);return top.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)?.set.has(s)};

if(process.argv[2]==='fetch'&&process.argv[1].endsWith('research35.mjs')){
 async function get(u){for(let i=0;i<6;i++){await sleep(350);try{const r=await fetch(API+u,{signal:AbortSignal.timeout(20000)});if(r.status===429||r.status===418){await sleep(60000);continue}if(+r.headers.get('x-mbx-used-weight-1m')>1900)await sleep(20000);const j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j}catch(e){if(i===5){console.log('FAILED',u,e.message);return null}await sleep(3000)}}return null}
 // each coin: from 30 days before its first month in the top 30 to the end of its last such month (inside OLD)
 const span=new Map();for(const {t,set} of top.values())if(t<NEW0)for(const s of set){const x=span.get(s)||[t,t];span.set(s,[Math.min(x[0],t),Math.max(x[1],t)])}
 const out={};let n=0;console.log('symbols',span.size);
 for(const [s,[a,b]] of span){const rows=[],end=Math.min(b+31*DAY,NEW0)*1000;let from=(a-30*DAY)*1000;
  while(from<end){const j=await get(`klines?symbol=${s}&interval=1h&startTime=${from}&endTime=${end-1}&limit=1500`);if(!j||!j.length)break;rows.push(...j.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]));if(j.length<1500)break;from=j.at(-1)[0]+3600000}
  while(rows.length&&rows.at(-1)[5]===0)rows.pop();out[s]=rows;if(++n%25===0)console.log('done',n)}
 fs.writeFileSync('klines-1h-old.json',JSON.stringify(out));console.log('saved');process.exit(0)}

const FEE=0.0005,SLIP=0.0005,HSLIP=0.0002,SPEN=0.001,DIS=0.10;
const FR=JSON.parse(fs.readFileSync('funding-all.json')),FC={};
const fsum=(s,a,b)=>{let c=FC[s];if(!c){const r=FR[s]||[];c=FC[s]={t:r.map(x=>x[0]),cum:[0]};for(const x of r)c.cum.push(c.cum.at(-1)+x[1])}
 const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
export const ema=(a,n)=>{const k=2/(n+1);let p=a[0];return a.map((x,i)=>p=i?x*k+p*(1-k):x)};
export function atr(R,n=14){const r=Array(R.length).fill(NaN);let a=0;for(let i=1;i<R.length;i++){const tr=Math.max(R[i][2]-R[i][3],Math.abs(R[i][2]-R[i-1][4]),Math.abs(R[i][3]-R[i-1][4]));if(i<=n){a+=tr;if(i===n){a/=n;r[i]=a}}else{a=(a*(n-1)+tr)/n;r[i]=a}}return r}
// daily trend of the last daily candle closed by time t
function dayTrend(s){const k=D[s].k,c=k.map(x=>x[4]),a=ema(c,20),b=ema(c,50),st=c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),end=k.map(x=>x[0]+DAY);
 return t=>{let lo=0,hi=end.length;while(lo<hi){const m=(lo+hi)>>1;end[m]<=t?lo=m+1:hi=m}return lo?st[lo-1]:0}}

// walk a position from candle j0: stop first, else out at the next open when done(j). Data ending on a delisted coin closes at the last price.
function walk(R,j0,g,e,sl,done,dead){for(let j=j0;j<R.length;j++){const k=R[j];
  if(g>0?k[3]<=sl:k[2]>=sl)return{ex:j===j0?sl:g>0?Math.min(sl,k[1]):Math.max(sl,k[1]),tx:k[0]+1800,j,stopped:true};
  if(j+1<R.length){if(done(j))return{ex:R[j+1][1],tx:R[j+1][0],j,stopped:false}}else if(dead)return{ex:k[4],tx:k[0]+3600,j,stopped:false}}
 return null}

function rules(s,R,btc,dead){const T={R1:[],R2:[],R3:[],R4:[],R5:[],R6:[]},n=R.length,busy={},dis=(g,e)=>e*(1-g*DIS);
 const dayEnd=j=>R[j+1][0]%DAY===0;
 const open=(name,i,j0,g,e,sl,done,hedge)=>{const t0=R[j0][0];if(!member(s,t0))return;const x=walk(R,j0,g,e,sl,done,dead);if(!x)return;
  const t={s,g,t0,e,ex:x.ex,tx:x.tx,stopped:x.stopped};
  if(hedge){const a=btc.get(t0),b=btc.get(x.stopped?R[x.j][0]:R[x.j+1]?.[0]??R[x.j][0]);if(!a||!b)return;t.b0=a[1];t.bx=x.stopped?b[4]:x.tx===b[0]?b[1]:b[4]}
  T[name].push(t);busy[name]=x.j+1};
 const free=(name,i)=>i>=(busy[name]||0);
 const ret=R.map(k=>k[4]/k[1]-1),A=atr(R),trend=dayTrend(s);
 // day bookkeeping
 const first=new Map();R.forEach((k,i)=>{if(k[0]%DAY===0)first.set(k[0],i)});
 const hiLo=new Map();for(const k of R){const d=k[0]-k[0]%DAY,x=hiLo.get(d);if(!x)hiLo.set(d,{h:k[2],l:k[3],n:1});else{x.h=Math.max(x.h,k[2]);x.l=Math.min(x.l,k[3]);x.n++}}
 let sum=0,sq=0;const traded=new Set(),filled=new Set();
 for(let i=0;i<n-1;i++){const k=R[i],d=k[0]-k[0]%DAY,h=(k[0]-d)/3600,i0=first.get(d),next=R[i+1];
  // R1: signal known in advance, enter at the 21:00 open
  if(s==='BTCUSDT'&&h===20&&free('R1',i))open('R1',i,i+1,1,next[1],dis(1,next[1]),j=>(R[j+1][0]%DAY)/3600===23);
  // R2: rolling std of the previous 168 hourly returns
  if(i>=168){const m=sum/168,sd=Math.sqrt(Math.max(0,sq/168-m*m));
   if(s!=='BTCUSDT'&&Math.abs(ret[i])>=0.03&&Math.abs(ret[i])>=4*sd&&free('R2',i)){const g=ret[i]>0?-1:1,end=next[0]+4*3600;open('R2',i,i+1,g,next[1],dis(g,next[1]),j=>R[j+1][0]>=end,true)}}
  sum+=ret[i]-(i>=168?ret[i-168]:0);sq+=ret[i]**2-(i>=168?ret[i-168]**2:0);
  if(i0==null)continue;const dopen=R[i0][1];
  // R3: noise band
  if(h<23&&!traded.has(d)){let s14=0,c=0;for(let q=1;q<=14;q++){const a=first.get(d-q*DAY);if(a!=null&&R[a+h]&&R[a+h][0]===d-q*DAY+h*3600){s14+=Math.abs(R[a+h][4]/R[a][1]-1);c++}}
   if(c===14){const sig=s14/14,g=k[4]>dopen*(1+sig)?1:k[4]<dopen*(1-sig)?-1:0;
    if(g&&free('R3',i)){traded.add(d);open('R3',i,i+1,g,next[1],dis(g,next[1]),j=>{if(dayEnd(j))return true;const hj=(R[j][0]-d)/3600;let v=0;for(let q=1;q<=14;q++){const a=first.get(d-q*DAY);if(a==null||!R[a+hj])return false;v+=Math.abs(R[a+hj][4]/R[a][1]-1)}v/=14;return g>0?R[j][4]<dopen*(1+v):R[j][4]>dopen*(1-v)})}}}
  // R4: stop orders around the day open
  const y=hiLo.get(d-DAY);
  if(y&&y.n===24&&!filled.has(d)&&free('R4',i)){const w=0.5*(y.h-y.l),up=dopen+w,dn=dopen-w,u=k[2]>=up,l=k[3]<=dn;
   if(u||l){filled.add(d);const g=u&&l?(k[4]>=dopen?-1:1):u?1:-1,e=g>0?Math.max(up,k[1]):Math.min(dn,k[1]);open('R4',i,i,g,e,dis(g,e),j=>dayEnd(j))}}
  // R5: first hour predicts the last
  if(h===22&&free('R5',i)){const g=Math.sign(ret[i0]);if(g)open('R5',i,i+1,g,next[1],dis(g,next[1]),j=>dayEnd(j))}
  // R6: channel breakout with the daily trend
  if(i>=48&&free('R6',i)){let hi=-Infinity,lo=Infinity;for(let q=i-48;q<i;q++){hi=Math.max(hi,R[q][2]);lo=Math.min(lo,R[q][3])}
   const g=k[4]>hi?1:k[4]<lo?-1:0;
   if(g&&trend(k[0]+3600)===g){const e=next[1],sl=e-g*3*A[i];if(g>0?sl<e:sl>e)open('R6',i,i+1,g,e,sl,j=>{let h24=-Infinity,l24=Infinity;for(let q=j-24;q<j;q++){h24=Math.max(h24,R[q][2]);l24=Math.min(l24,R[q][3])}return g>0?R[j][4]<l24:R[j][4]>h24})}}}
 return T}
export const gross=t=>t.g*(t.ex/t.e-1)+(t.b0?-t.g*(t.bx/t.b0-1):0);
export const net=t=>gross(t)-2*(FEE+SLIP)-(t.stopped?SPEN:0)-t.g*fsum(t.s,t.t0,t.tx)+(t.b0?-2*(FEE+HSLIP)+t.g*fsum('BTCUSDT',t.t0,t.tx):0);
export {rules,walk,member,fsum};

if(process.argv[1].endsWith('research35.mjs')){
 const ALL={R1:{OLD:[],NEW:[]},R2:{OLD:[],NEW:[]},R3:{OLD:[],NEW:[]},R4:{OLD:[],NEW:[]},R5:{OLD:[],NEW:[]},R6:{OLD:[],NEW:[]}};
 for(const [per,file,a,b] of[['OLD','klines-1h-old.json',OLD0,NEW0],['NEW','klines-1h-long.json',NEW0,4e9]]){
  const H=JSON.parse(fs.readFileSync(file)),btc=new Map(H.BTCUSDT.map(k=>[k[0],k])),end=Math.max(...Object.values(H).map(r=>r.length?r.at(-1)[0]:0));
  for(const [s,R] of Object.entries(H)){if(R.length<400||!D[s])continue;const T=rules(s,R,btc,R.at(-1)[0]<end-2*DAY);
   for(const k of Object.keys(ALL))for(const t of T[k])if(t.t0>=a&&t.t0<b)ALL[k][per].push(t)}}
 const out=[],P=x=>{out.push(x);console.log(x)};
 const pf=a=>{let w=0,l=0;for(const t of a){const v=net(t);v>0?w+=v:l-=v}return l?w/l:a.length?99:0};
 const stat=a=>{if(!a.length)return'n=0';const r=a.map(net);return`n=${a.length} win ${(100*r.filter(v=>v>0).length/a.length).toFixed(0)}% gross ${(100*a.reduce((x,t)=>x+gross(t),0)/a.length).toFixed(3)}% net ${(100*r.reduce((x,v)=>x+v,0)/a.length).toFixed(3)}% PF ${pf(a).toFixed(2)}`};
 const btcK=D.BTCUSDT.k,volAt=new Map();for(let i=31;i<btcK.length;i++){const r=[];for(let q=i-30;q<i;q++)r.push(Math.log(btcK[q][4]/btcK[q-1][4]));const m=r.reduce((a,v)=>a+v,0)/30;volAt.set(btcK[i][0],Math.sqrt(r.reduce((a,v)=>a+(v-m)**2,0)/30))}
 const vs=[...volAt].filter(([t])=>t>=OLD0).map(x=>x[1]).sort((a,b)=>a-b),v1=vs[vs.length/3|0],v2=vs[2*vs.length/3|0],vol=t=>volAt.get(t.t0-t.t0%DAY);
 const NAMES={R1:'R1 EVENING (BTC 21-23 UTC)',R2:'R2 SHOCK fade, BTC hedged',R3:'R3 NOISE band momentum',R4:'R4 BREAKOUT (Williams)',R5:'R5 LASTHOUR momentum',R6:'R6 CHANNEL 48h breakout'},passed=[];
 for(const [k,{OLD,NEW}] of Object.entries(ALL)){OLD.sort((a,b)=>a.t0-b.t0);NEW.sort((a,b)=>a.t0-b.t0);
  const half=a=>{if(!a.length)return[[],[]];const c=(a[0].t0+a.at(-1).t0)/2;return[a.filter(t=>t.t0<c),a.filter(t=>t.t0>=c)]},[n1,n2]=half(NEW),[o1,o2]=half(OLD),all=[...OLD,...NEW];
  const pass=NEW.length>=200&&pf(n1)>1&&pf(n2)>1&&pf(OLD)>1;if(pass)passed.push(k);
  P(`\n=== ${NAMES[k]}: ${pass?'PASS':'FAIL'} ===`);
  P(`OLD   ${stat(OLD)}  (halves PF ${pf(o1).toFixed(2)} / ${pf(o2).toFixed(2)})`);
  P(`NEW   ${stat(NEW)}  (halves PF ${pf(n1).toFixed(2)} / ${pf(n2).toFixed(2)})`);
  P(`long  ${stat(all.filter(t=>t.g>0))} | short ${stat(all.filter(t=>t.g<0))}`);
  const yr={};for(const t of all)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);P('by year: '+Object.entries(yr).map(([y,a])=>`${y} PF ${pf(a).toFixed(2)} (${a.length})`).join(' | '));
  P(`BTC volatility: low PF ${pf(all.filter(t=>vol(t)<v1)).toFixed(2)} | mid ${pf(all.filter(t=>vol(t)>=v1&&vol(t)<v2)).toFixed(2)} | high ${pf(all.filter(t=>vol(t)>=v2)).toFixed(2)}`)}
 P(`\nPASSED: ${passed.join(', ')||'nothing'}`);
 fs.writeFileSync('research35-output.txt',out.join('\n'))}
