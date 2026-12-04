// Same rule as research17 'ema' (EMA20/50, 3 ATR stop, fee 0.05%/side) on klines-1d.json, plus ONE pre-set filter: skip entries whose stop is more than 20% of price away (unmanageable, e.g. a long stop below zero). Nothing else varied.
import fs from 'node:fs';
const FEE=0.0005,D=JSON.parse(fs.readFileSync('klines-1d.json'));
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
function trades(K,cap,shorts){const c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),A=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),T=[];let pos=null;
 for(let i=1;i<K.length-1;i++){const w=st[i]===-1&&!shorts?0:st[i];
  if(pos){let ex=null;if(pos.g>0?K[i][3]<=pos.sl:K[i][2]>=pos.sl)ex=pos.sl;else if(w!==pos.g)ex=K[i+1][1];if(ex!=null){T.push({t0:pos.t0,r:pos.g*(ex/pos.e-1)-2*FEE,risk:Math.abs(pos.e-pos.sl)/pos.e});pos=null}}
  if(!pos&&w!==0&&st[i-1]!==w){const e=K[i+1][1],sl=e-w*3*A[i];if(Math.abs(e-sl)/e>cap)continue;pos={g:w,e,sl,t0:K[i+1][0]}}}
 return T}
const stat=a=>{const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2)}`};
const syms=Object.keys(D),t0=Math.min(...syms.map(s=>D[s][0][0])),t1=Math.max(...syms.map(s=>D[s].at(-1)[0])),cut=(t0+t1)/2;
for(const cap of[9,0.2])for(const sh of[false,true]){let T=[];for(const s of syms)T.push(...trades(D[s],cap,sh));const sc=T.map(x=>({...x,pnl:x.r*0.005/x.risk}));
 const eq=(f)=>sc.filter(f).sort((p,q)=>p.t0-q.t0).reduce((e,x)=>e*(1+x.pnl),1);
 console.log(`cap ${cap===9?'none':'20%'} ${sh?'long+short':'long-only'}: ALL ${stat(T.map(x=>x.r))} | older ${stat(T.filter(x=>x.t0<cut).map(x=>x.r))} | newer ${stat(T.filter(x=>x.t0>=cut).map(x=>x.r))} | sizedsum older ${(sc.filter(x=>x.t0<cut).reduce((s,x)=>s+x.pnl,0)*100).toFixed(0)}% newer ${(sc.filter(x=>x.t0>=cut).reduce((s,x)=>s+x.pnl,0)*100).toFixed(0)}% (sum of per-trade account %, 0.5% risk each)`)}
