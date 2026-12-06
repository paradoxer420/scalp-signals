// Own strategy: DAILY TREND PULLBACK-RESUME. Pre-registered (2 exit variants, nothing else varied). klines-1d.json, 25 coins with 300+ days, 2022-10..2026-12.
// Trend state (same as the swing book): long if close>EMA50 and EMA20>EMA50, short is the mirror.
// Signal day i: state is the same direction on days i-1 and i, the day's low touched/pierced EMA20 (short: high) and it closed back on the trend side of EMA20 with a body in the trend direction (bullish/bearish candle).
// Entry next day's open. Initial stop = the lower of the last two days' lows minus 0.5 ATR (short: mirror); skip if the stop is over 20% away. One position per coin.
// Exit X1: trend state breaks (close) -> exit next open.  Exit X2: chandelier trail 3 ATR from the best close since entry (fill at the trail level), plus the initial stop.
// Costs per CLAUDE.md: fee 0.05%/side + slippage 0.1%/side, stop and trail fills 0.3% worse.
import fs from 'node:fs';
const FEE=0.0005,SLIP=0.001,SPEN=0.003,D=JSON.parse(fs.readFileSync('klines-1d.json'));
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
const stat=a=>{if(!a.length)return'n=0';const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2):'inf'}`};
function trades(K,variant){const c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),A=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),T=[];let pos=null;
 for(let i=52;i<K.length-1;i++){
  if(pos){const g=pos.g;let ex=null,stopped=false;
   if(variant==='X2'){const best=g>0?Math.max(pos.best,c[i-1]):Math.min(pos.best,c[i-1]);pos.best=best;pos.trail=g>0?Math.max(pos.sl,best-3*A[i-1]):Math.min(pos.sl,best+3*A[i-1])}
   const lvl=variant==='X2'?pos.trail:pos.sl;if(g>0?K[i][3]<=lvl:K[i][2]>=lvl){ex=lvl;stopped=true}
   else if(variant==='X1'&&st[i]!==g)ex=K[i+1][1];
   if(ex!=null){const gross=g*(ex/pos.e-1),r=gross-2*(FEE+SLIP)-(stopped?SPEN:0);T.push({s:pos.s,g,t0:pos.t0,days:(K[i][0]-pos.t0)/86400,r,stopPct:pos.sp});pos=null}}
  if(!pos){const g=st[i];if(g!==0&&st[i-1]===g){const ok=g>0?K[i][3]<=a[i]&&c[i]>a[i]&&c[i]>K[i][1]:K[i][2]>=a[i]&&c[i]<a[i]&&c[i]<K[i][1];
    if(ok){const e=K[i+1][1],sl=g>0?Math.min(K[i][3],K[i-1][3])-0.5*A[i]:Math.max(K[i][2],K[i-1][2])+0.5*A[i];const sp=Math.abs(e-sl)/e;if(sp<=0.2&&(g>0?sl<e:sl>e))pos={g,e,sl,sp,t0:K[i+1][0],best:c[i],trail:sl}}}}}
 return T}
const out=[];const P=s=>{out.push(s);console.log(s)};
const syms=Object.keys(D);const t0=Math.min(...syms.map(s=>D[s][0][0])),t1=Math.max(...syms.map(s=>D[s].at(-1)[0])),cut=(t0+t1)/2;
for(const v of['X1','X2']){const T=[];for(const s of syms)T.push(...trades(D[s],v).map(x=>({...x,s})));
 const yrs=(t1-t0)/86400/365,F=x=>x.r;
 P(`${v}: ALL ${stat(T.map(F))} | older ${stat(T.filter(x=>x.t0<cut).map(F))} | newer ${stat(T.filter(x=>x.t0>=cut).map(F))} | ${(T.length/yrs/52).toFixed(1)} entries/week, avg hold ${(T.reduce((s,x)=>s+x.days,0)/T.length).toFixed(1)} days, avg stop ${(100*T.reduce((s,x)=>s+x.stopPct,0)/T.length).toFixed(1)}%`);
 P(`   long ${stat(T.filter(x=>x.g>0).map(F))} | short ${stat(T.filter(x=>x.g<0).map(F))}`);
 P('   by year: '+[2022,2023,2024,2025,2026].map(y=>`${y} ${stat(T.filter(x=>new Date(x.t0*1000).getUTCFullYear()===y).map(F))}`).join(' | '))}
fs.writeFileSync('research25-output.txt',out.join('\n'));
