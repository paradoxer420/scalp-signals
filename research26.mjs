// Stress test of the daily trend pullback-resume (research25, exit X1) per CLAUDE.md: harsher slippage, purged split, volatility terciles, overlap with the swing-book flip entries, and a combined book.
import fs from 'node:fs';
const FEE=0.0005,D=JSON.parse(fs.readFileSync('klines-1d.json'));
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
const stat=(a,f)=>{if(!a.length)return'n=0';const r=a.map(f),w=r.filter(v=>v>0),l=r.filter(v=>v<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*r.reduce((s,v)=>s+v,0)/a.length).toFixed(2)}% PF ${l.length?(w.reduce((s,v)=>s+v,0)/-l.reduce((s,v)=>s+v,0)).toFixed(2):'inf'}`};
function run(K,mode){const c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),A=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),T=[];let pos=null;
 for(let i=52;i<K.length-1;i++){
  if(pos){let ex=null,stopped=false,tx=K[i+1][0];if(pos.g>0?K[i][3]<=pos.sl:K[i][2]>=pos.sl){ex=pos.sl;stopped=true;tx=K[i][0]}else if(st[i]!==pos.g)ex=K[i+1][1];
   if(ex!=null){T.push({g:pos.g,t0:pos.t0,t1:tx,r:pos.g*(ex/pos.e-1),stopped,sp:pos.sp,atrPct:pos.atrPct,mode});pos=null}}
  if(!pos){const g=st[i];if(g===0)continue;let ok=false;
   if(mode==='pb'){ok=st[i-1]===g&&(g>0?K[i][3]<=a[i]&&c[i]>a[i]&&c[i]>K[i][1]:K[i][2]>=a[i]&&c[i]<a[i]&&c[i]<K[i][1])}else ok=st[i-1]!==g;
   if(ok){const e=K[i+1][1],sl=mode==='pb'?(g>0?Math.min(K[i][3],K[i-1][3])-0.5*A[i]:Math.max(K[i][2],K[i-1][2])+0.5*A[i]):e-g*3*A[i];const sp=Math.abs(e-sl)/e;if(sp<=0.2&&(g>0?sl<e:sl>e))pos={g,e,sl,sp,t0:K[i+1][0],atrPct:A[i]/c[i]}}}}
 return T}
const out=[];const P=s=>{out.push(s);console.log(s)};
const PB=[],FL=[];for(const s of Object.keys(D)){PB.push(...run(D[s],'pb').map(x=>({...x,s})));FL.push(...run(D[s],'flip').map(x=>({...x,s})))}
const net=(x,sl,ss)=>x.r-2*FEE-2*sl-(x.stopped?ss:0),cut=(Math.min(...PB.map(x=>x.t0))+Math.max(...PB.map(x=>x.t0)))/2,day=86400;
P(`pullback-resume trades ${PB.length}, flip trades ${FL.length}`);
P('\nSLIPPAGE per side / extra on stop fills (pullback-resume | flip baseline):');
for(const[sl,ss]of[[0,0],[0.001,0.003],[0.002,0.005],[0.003,0.01]])P(` ${sl*100}% / ${ss*100}%: PB ALL ${stat(PB,x=>net(x,sl,ss))} (older ${stat(PB.filter(x=>x.t0<cut),x=>net(x,sl,ss)).split('PF ')[1]}, newer ${stat(PB.filter(x=>x.t0>=cut),x=>net(x,sl,ss)).split('PF ')[1]}) | FLIP ALL ${stat(FL,x=>net(x,sl,ss)).split('PF ')[1]}`);
const f=x=>net(x,0.001,0.003);
const pO=PB.filter(x=>x.t1<cut),pN=PB.filter(x=>x.t0>=cut+20*day);P(`\nPURGED SPLIT: older ${stat(pO,f)} | newer ${stat(pN,f)} | dropped ${PB.length-pO.length-pN.length}`);
const av=PB.map(x=>x.atrPct).sort((a,b)=>a-b),q1=av[Math.floor(av.length/3)],q2=av[Math.floor(2*av.length/3)];
P(`VOLATILITY terciles: low ${stat(PB.filter(x=>x.atrPct<q1),f)} | mid ${stat(PB.filter(x=>x.atrPct>=q1&&x.atrPct<q2),f)} | high ${stat(PB.filter(x=>x.atrPct>=q2),f)}`);
P(`SIDE: long ${stat(PB.filter(x=>x.g>0),f)} | short ${stat(PB.filter(x=>x.g<0),f)}`);
// overlap: pullback entries that fall inside a flip trade's life on the same coin and direction
let ov=0;for(const p of PB){if(FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1))ov++}
P(`OVERLAP: ${ov} of ${PB.length} pullback entries (${(100*ov/PB.length).toFixed(0)}%) happen while a flip trade of the same coin and direction is already open (so they are the same trend, entered later); ${PB.length-ov} are in trends the flip rule did not trade.`);
const ind=PB.filter(p=>!FL.some(q=>q.s===p.s&&q.g===p.g&&p.t0>=q.t0&&p.t0<=q.t1));P(`NON-OVERLAPPING pullback entries alone: ${stat(ind,f)}`);
fs.writeFileSync('research26-output.txt',out.join('\n'));
