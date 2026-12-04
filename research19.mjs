// Funding drag on the swing book (research18 rule: EMA20/50, 3 ATR stop, 20% stop cap, long+short, fee 0.05%/side).
// Real Binance funding history per coin (8h settlements): a long pays +rate, a short receives it. Cost = sum of rates over the holding period x direction.
import fs from 'node:fs';
const FEE=0.0005,D=JSON.parse(fs.readFileSync('klines-1d.json')),G=u=>fetch('https://fapi.binance.com/fapi/v1/'+u).then(x=>x.json());
const ema=(c,n)=>{const k=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(c[i]*k+o[i-1]*(1-k));return o};
const atr=K=>{const o=[];let a=0;for(let i=0;i<K.length;i++){const tr=i?Math.max(K[i][2]-K[i][3],Math.abs(K[i][2]-K[i-1][4]),Math.abs(K[i][3]-K[i-1][4])):K[i][2]-K[i][3];a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;o.push(a)}return o};
function trades(K){const c=K.map(k=>k[4]),a=ema(c,20),b=ema(c,50),A=atr(K),st=c.map((x,i)=>i<51?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0),T=[];let pos=null;
 for(let i=1;i<K.length-1;i++){const w=st[i];
  if(pos){let ex=null,tx=K[i][0];if(pos.g>0?K[i][3]<=pos.sl:K[i][2]>=pos.sl)ex=pos.sl;else if(w!==pos.g){ex=K[i+1][1];tx=K[i+1][0]}if(ex!=null){T.push({t0:pos.t0,t1:tx+86400*(ex===pos.sl?1:0),g:pos.g,r:pos.g*(ex/pos.e-1)-2*FEE});pos=null}}
  if(!pos&&w!==0&&st[i-1]!==w){const e=K[i+1][1],sl=e-w*3*A[i];if(Math.abs(e-sl)/e>0.2)continue;pos={g:w,e,sl,t0:K[i+1][0]}}}
 return T}
const stat=a=>{const w=a.filter(x=>x>0),l=a.filter(x=>x<=0);return`n=${a.length} win ${(100*w.length/a.length).toFixed(0)}% avg ${(100*a.reduce((s,x)=>s+x,0)/a.length).toFixed(2)}% PF ${(w.reduce((s,x)=>s+x,0)/-l.reduce((s,x)=>s+x,0)).toFixed(2)}`};
const all=[];let fundTot=0,n=0;
for(const s of Object.keys(D)){const f=`funding-${s}.json`;let F;if(fs.existsSync(f))F=JSON.parse(fs.readFileSync(f));else{F=[];let t=D[s][0][0]*1000;while(true){const r=await G(`fundingRate?symbol=${s}&startTime=${t}&limit=1000`);if(!Array.isArray(r)||!r.length)break;F.push(...r.map(x=>[x.fundingTime/1000,+x.fundingRate]));t=r[r.length-1].fundingTime+1;if(r.length<1000)break}fs.writeFileSync(f,JSON.stringify(F))}
 for(const t of trades(D[s])){const fc=F.filter(x=>x[0]>=t.t0&&x[0]<t.t1).reduce((a,x)=>a+x[1],0)*t.g;all.push({t0:t.t0,r:t.r,rf:t.r-fc,days:(t.t1-t.t0)/86400,fc});fundTot+=fc;n++}}
const cut=(Math.min(...Object.values(D).map(k=>k[0][0]))+Math.max(...Object.values(D).map(k=>k.at(-1)[0])))/2;
console.log('avg funding cost per trade',(100*fundTot/n).toFixed(3)+'%','avg hold days',(all.reduce((s,x)=>s+x.days,0)/n).toFixed(1));
console.log('no funding  ALL',stat(all.map(x=>x.r)),'| older',stat(all.filter(x=>x.t0<cut).map(x=>x.r)),'| newer',stat(all.filter(x=>x.t0>=cut).map(x=>x.r)));
console.log('with funding ALL',stat(all.map(x=>x.rf)),'| older',stat(all.filter(x=>x.t0<cut).map(x=>x.rf)),'| newer',stat(all.filter(x=>x.t0>=cut).map(x=>x.rf)));
const L=all.filter(x=>x.fc!==undefined);console.log('longs vs shorts avg funding cost: see sign; total cost sum',(100*fundTot).toFixed(0)+'% over',n,'trades');
