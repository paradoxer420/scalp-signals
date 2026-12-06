// Adversarial stress test of the swing book (research18 rule: EMA20/50 daily, 3 ATR stop, 20% stop cap, long+short, fee 0.05%/side, entry next open).
// Adopted from the pasted checklist: (1) extra slippage on every fill, and worse slippage on stop fills (a hostile market); (2) regime split (volatility terciles, BTC state, calendar year); (3) purged split: drop trades whose holding period crosses the older/newer cut and embargo the first 20 days after it; (4) post-mortem of the worst 10% of trades written to journal/.
import fs from 'node:fs';
const FEE=0.0005,D=JSON.parse(fs.readFileSync('klines-1d.json'));
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
const B=D.BTCUSDT,bc=B.map(k=>k[4]),b20=ema(bc,20),b50=ema(bc,50),bst=new Map(B.map((k,i)=>[k[0],i<51?0:bc[i]>b50[i]&&b20[i]>b50[i]?1:bc[i]<b50[i]&&b20[i]<b50[i]?-1:0]));
const T=[];
for(const s of Object.keys(D)){const K=D[s],c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),A=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0);let pos=null;
 for(let i=1;i<K.length-1;i++){const w=st[i];
  if(pos){let ex=null,stopped=false,tx=K[i+1][0];if(pos.g>0?K[i][3]<=pos.sl:K[i][2]>=pos.sl){ex=pos.sl;stopped=true;tx=K[i][0]}else if(w!==pos.g)ex=K[i+1][1];
   if(ex!=null){T.push({s,g:pos.g,t0:pos.t0,t1:tx,r:pos.g*(ex/pos.e-1),stopped,stopPct:pos.stopPct,atrPct:pos.atrPct,btc:pos.btc,days:(tx-pos.t0)/86400});pos=null}}
  if(!pos&&w!==0&&st[i-1]!==w){const e=K[i+1][1],sl=e-w*3*A[i];const sp=Math.abs(e-sl)/e;if(sp>0.2)continue;pos={g:w,e,sl,t0:K[i+1][0],stopPct:sp,atrPct:A[i]/c[i],btc:bst.get(K[i][0])??0}}}}
const net=(x,slip,stopSlip)=>x.r-2*FEE-2*slip-(x.stopped?stopSlip:0);
const stat=(a,f)=>{if(!a.length)return'n=0';const r=a.map(f),w=r.filter(v=>v>0),l=r.filter(v=>v<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*r.reduce((s,v)=>s+v,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,v)=>s+v,0)/-l.reduce((s,v)=>s+v,0)).toFixed(2):'inf'}`};
const cut=(Math.min(...T.map(x=>x.t0))+Math.max(...T.map(x=>x.t0)))/2;let out=[];const P=s=>{out.push(s);console.log(s)};
P(`trades ${T.length}, coins ${Object.keys(D).length}`);
P('\n(1) SLIPPAGE (extra per side on every fill; stop fills get an extra penalty on top):');
for(const[sl,ss]of[[0,0],[0.0005,0],[0.001,0],[0.001,0.003],[0.002,0.005]])P(` slip ${sl*100}%/side, stop extra ${ss*100}%: ALL ${stat(T,x=>net(x,sl,ss))} | older ${stat(T.filter(x=>x.t0<cut),x=>net(x,sl,ss))} | newer ${stat(T.filter(x=>x.t0>=cut),x=>net(x,sl,ss))}`);
const f=x=>net(x,0.001,0.003);
P('\n(2) REGIMES (with slip 0.1%/side + 0.3% stop penalty):');
const av=T.map(x=>x.atrPct).sort((a,b)=>a-b),q1=av[Math.floor(av.length/3)],q2=av[Math.floor(2*av.length/3)];
P(` low-vol coins (ATR% < ${(q1*100).toFixed(1)}): ${stat(T.filter(x=>x.atrPct<q1),f)}`);P(` mid-vol: ${stat(T.filter(x=>x.atrPct>=q1&&x.atrPct<q2),f)}`);P(` high-vol (ATR% >= ${(q2*100).toFixed(1)}): ${stat(T.filter(x=>x.atrPct>=q2),f)}`);
for(const y of[2022,2023,2024,2025,2026])P(` entered in ${y}: ${stat(T.filter(x=>new Date(x.t0*1000).getUTCFullYear()===y),f)}`);
P(` long ${stat(T.filter(x=>x.g>0),f)} | short ${stat(T.filter(x=>x.g<0),f)}`);P(` BTC aligned ${stat(T.filter(x=>x.btc===x.g),f)} | mixed ${stat(T.filter(x=>x.btc===0),f)} | against ${stat(T.filter(x=>x.btc===-x.g),f)}`);
const day=86400,pO=T.filter(x=>x.t1<cut),pN=T.filter(x=>x.t0>=cut+20*day);
P('\n(3) PURGED SPLIT (older = trades fully closed before the cut; newer = trades entered 20+ days after it):');P(` older ${stat(pO,f)} | newer ${stat(pN,f)} | dropped ${T.length-pO.length-pN.length} boundary trades`);
// (4) post-mortem
const sorted=[...T].sort((a,b)=>f(a)-f(b)),worst=sorted.slice(0,Math.ceil(T.length*0.1)),avg=(a,g)=>a.reduce((s,x)=>s+g(x),0)/a.length,cnt=(a,p)=>a.filter(p).length/a.length;
const cmp=(name,g,fmt=v=>v.toFixed(2))=>`| ${name} | ${fmt(avg(worst,g))} | ${fmt(avg(T,g))} |`;
const bySym={};worst.forEach(x=>bySym[x.s]=(bySym[x.s]||0)+1);const topSym=Object.entries(bySym).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([s,n])=>s.replace('USDT','')+' '+n).join(', ');
const byMon={};worst.forEach(x=>{const m=new Date(x.t0*1000).toISOString().slice(0,7);byMon[m]=(byMon[m]||0)+1});const topMon=Object.entries(byMon).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([m,n])=>m+' '+n).join(', ');
const md=`# Swing book post-mortem: worst 10% of trades (research23.mjs, ${new Date().toISOString().slice(0,10)})

Rule tested: daily EMA20/50, 3 ATR stop (skip if stop > 20%), long+short, 25 coins, fee 0.05%/side plus 0.1%/side slippage and a 0.3% extra penalty on stop fills. ${T.length} trades; the worst ${worst.length} are analysed.

| Feature | Worst 10% | All trades |
|---|---|---|
${cmp('Net return per trade (%)',x=>f(x)*100)}
${cmp('Stop distance (%)',x=>x.stopPct*100)}
${cmp('Coin volatility, ATR (% of price)',x=>x.atrPct*100)}
${cmp('Holding days',x=>x.days,v=>v.toFixed(1))}
${cmp('Share exited by the stop',x=>x.stopped?1:0,v=>(v*100).toFixed(0)+'%')}
${cmp('Share short',x=>x.g<0?1:0,v=>(v*100).toFixed(0)+'%')}
${cmp('Share against BTC daily trend',x=>x.btc===-x.g?1:0,v=>(v*100).toFixed(0)+'%')}

Most frequent coins in the worst group: ${topSym}.
Entry months most represented: ${topMon}.

## Reading it
- The worst trades are stop-outs by construction (a stop-out loses about 1R plus costs); the question is whether they cluster. Clustering by month would point to regime shifts (whipsaw weeks), by coin to unstable listings, by high ATR to the stop being too tight for the coin.
- Action rule from the pasted checklist: write this down BEFORE changing the rule. No rule change is made from this table alone; any filter suggested here must pass the older/newer test on its own before it is used.
`;
fs.writeFileSync('journal/2026-12-06-swing-postmortem.md',md);P('\n(4) post-mortem written to journal/2026-12-06-swing-postmortem.md');
fs.writeFileSync('research23-output.txt',out.join('\n'));
