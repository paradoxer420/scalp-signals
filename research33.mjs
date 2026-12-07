// research33: four NEW ideas, none tested before in this project (rs20 was only a tie-break; carry only as spot+perp on majors; listings only in their first 20 minutes).
// PRE-REGISTERED before the data was downloaded. Variants: A, B, C, D1 count for selection; D2 is a diagnostic. About 30 variants were tried earlier in the project, so a lone marginal pass is probably luck.
// Data: every coin perp including delisted (fetch32.mjs). Universe for A-C, point in time: top 50 by trailing 30-day quote volume among coins with 60+ days of history.
// A XMOM  : weekly, rank by 28-day return; long the top 10, short the bottom 10.
// B XCARRY: weekly, rank by the last 7 days of funding; long the 10 LOWEST (shorts are crowded and pay us), short the 10 HIGHEST.
// C COMBO : my own: percentile rank of A plus percentile rank of B ("strong but not crowded" long, "weak but crowded" short); long top 10, short bottom 10.
//   A-C: signal at a close, trade at the next open every 7 days, 5% of equity per name (50% long + 50% short, market neutral). Costs on traded value: fee 0.05% + slippage 0.1% per side. Actual funding every day. A delisted name closes at its last price.
// D1 LISTING FADE, hedged: short each new coin perp at the open of its 8th day, long the same dollar value of BTC, hold 30 days. Stop if it rises 50% (fill 1% worse). 5% of equity per side, at most 10 open.
//   Costs: new coin fee 0.05% + slippage 0.2% per side, BTC fee 0.05% + slippage 0.02%; actual funding on both legs.
// D2: D1 without the BTC hedge (diagnostic: how much is just alts falling).
// PASS rule (fixed now): 200+ position entries; profit in BOTH halves; Sharpe >= 0.5 overall and above 0 in both halves; positive in at least two thirds of calendar years and still positive without the best year;
//   20-day block bootstrap probability that the mean daily return is positive >= 0.95. Anything that passes is re-run with double slippage.
// ADDS TO THE BOOK rule: swing book (research32, top 50) + half of the new strategy's daily return has a higher Sharpe than the book alone in both halves, paired bootstrap probability >= 0.90.
process.env.SRC='all';
const L=await import('./lib27.mjs'),R32=await import('./research32.mjs'),fs=await import('node:fs');
const {X,D,syms,DAY,META,fsum,mean,rng,metrics}=L,{members,book,run}=R32;
const out=[],P=s=>{out.push(s);console.log(s)},pc=v=>(100*v).toFixed(0)+'%';
const T0=Math.min(...syms.map(s=>D[s][0][0])),T1=Math.max(...syms.map(s=>D[s].at(-1)[0])),nd=Math.round((T1-T0)/DAY)+1,year=d=>new Date((T0+d*DAY)*1000).getUTCFullYear();
const bar=(s,t)=>{const i=X[s].IDX.get(t);return i==null?null:X[s].K[i]};
export const M=members(50);const FEE=0.0005;

// ---- A, B, C: weekly long-short ----
export function score(kind,names,t){const m=names.map(s=>{const i=X[s].IDX.get(t);return i>=28?X[s].c[i]/X[s].c[i-28]-1:null}),c=names.map(s=>-fsum(s,t-6*DAY,t+DAY));
 const pr=v=>{const o=v.map((x,i)=>[x,i]).sort((a,b)=>a[0]-b[0]),r=new Array(v.length);o.forEach(([,i],k)=>r[i]=k/(v.length-1));return r};
 if(kind==='A')return m;if(kind==='B')return c;const pm=pr(m.map(v=>v??0)),pcarry=pr(c);return names.map((s,i)=>m[i]==null?null:pm[i]+pcarry[i])}
// signal at close of day d-1, trade at the open of day d
export function weekly(kind,slip=0.001){let eq=1;const pos=new Map(),ret=new Array(nd).fill(0),legs={long:new Array(nd).fill(0),short:new Array(nd).fill(0)};let entries=0,start=null,lastReb=-99;
 for(let d=61;d<nd-1;d++){const t=T0+d*DAY,prev=eq;let pnl=0;
  // overnight move since yesterday's close to today's open on held positions
  for(const [s,p] of pos){const k=bar(s,t);const px=k?k[1]:p.mark;const g=p.q*(px-p.mark);pnl+=g;legs[p.q>0?'long':'short'][d]+=g/prev;p.mark=px}
  const sig=t-DAY,U=[...(M.get(sig)||[])].filter(s=>bar(s,t));
  if(d-lastReb>=7&&U.length>=30){lastReb=d;if(start==null)start=d;
   const sc=score(kind,U,sig),rk=U.map((s,i)=>[sc[i],s]).filter(x=>x[0]!=null).sort((a,b)=>b[0]-a[0]),want=new Map();
   rk.slice(0,10).forEach(x=>want.set(x[1],1));rk.slice(-10).forEach(x=>want.set(x[1],-1));
   const nav=prev+pnl;
   for(const [s,p] of pos)if(!want.has(s)){pnl-=Math.abs(p.q*p.mark)*(FEE+slip);pos.delete(s)}
   for(const [s,side] of want){const k=bar(s,t),old=pos.get(s),q=side*0.05*nav/k[1],oldq=old?old.q:0;pnl-=Math.abs(q-oldq)*k[1]*(FEE+slip);if(!old||Math.sign(oldq)!==side)entries++;pos.set(s,{q,mark:k[1]})}}
  // open to close, and the day's funding
  for(const [s,p] of pos){const k=bar(s,t);if(!k)continue;const g=p.q*(k[4]-p.mark)-p.q*k[4]*fsum(s,t,t+DAY);pnl+=g;legs[p.q>0?'long':'short'][d]+=g/prev;p.mark=k[4]}
  // delisted: this was its last candle
  for(const [s,p] of pos){const x=X[s];if(x.dead&&x.K.at(-1)[0]<=t){pnl-=Math.abs(p.q*p.mark)*(FEE+slip);pos.delete(s)}}
  eq=prev+pnl;ret[d]=pnl/prev}
 return{ret,entries,start,legs}}

// ---- D: listing fade ----
// each trade: enter at the open of day t0, close during day xt at coin price exC / BTC price exB; atOpen = closed at that day's open (so no funding that day)
export function listingTrades(hedged,slip){const BTC='BTCUSDT',out_=[];
 for(const s of syms){const K=D[s],x=X[s];if(s===BTC||K[0][0]<Date.parse('2020-02-01')/1000||K.length<8)continue;
  const e=K[7][1],t0=K[7][0],stop=1.5*e;let exC=null,xt=null,atOpen=false,stopped=false,last=x.dead?K.length-1:K.length-2;
  for(let j=7;j<=Math.min(37,last);j++){
   if(j===37){exC=K[j][1];xt=K[j][0];atOpen=true;break}
   if(K[j][2]>=stop){exC=Math.max(stop,K[j][1])*1.01;xt=K[j][0];stopped=true;break}
   if(x.dead&&j===last){exC=K[j][4];xt=K[j][0]}}
  if(exC==null)continue; // still open today
  const b0=bar(BTC,t0),b1=bar(BTC,xt);if(!b0||!b1)continue;const exB=atOpen?b1[1]:b1[4],tEnd=atOpen?xt:xt+DAY;
  const coin=-(exC/e-1)-2*(FEE+slip)+fsum(s,t0,tEnd),hedge=hedged?(exB/b0[1]-1)-2*(FEE+0.0002)-fsum(BTC,t0,tEnd):0;
  out_.push({s,t0,xt,e,exC,b0:b0[1],exB,atOpen,stopped,r:coin+hedge})}
 return out_.sort((a,b)=>a.t0-b.t0)}
// portfolio: 5% of equity per side, at most 10 open, marked daily
export function listing(hedged,slip=0.002,list){const BTC='BTCUSDT',trades=list||listingTrades(hedged,slip),ret=new Array(nd).fill(0),open=[],taken=[],cb=FEE+0.0002;let eq=1,next=0,start=null;
 for(let d=0;d<nd;d++){const t=T0+d*DAY,prev=eq;let pnl=0;
  while(next<trades.length&&trades[next].t0<=t){const tr=trades[next++];if(open.length>=10)continue;const N=0.05*prev;pnl-=N*(FEE+slip+(hedged?cb:0));open.push({tr,N,mc:tr.e,mb:tr.b0});taken.push(tr);if(start==null)start=d}
  for(let i=open.length-1;i>=0;i--){const o=open[i],tr=o.tr,closing=t>=tr.xt,k=bar(tr.s,t),b=bar(BTC,t);
   const pc_=closing?tr.exC:(k?k[4]:o.mc),pb_=closing?tr.exB:(b?b[4]:o.mb);
   pnl-=o.N*(pc_-o.mc)/tr.e;if(!(closing&&tr.atOpen))pnl+=o.N*fsum(tr.s,t,t+DAY);
   if(hedged){pnl+=o.N*(pb_-o.mb)/tr.b0;if(!(closing&&tr.atOpen))pnl-=o.N*fsum(BTC,t,t+DAY)}
   o.mc=pc_;o.mb=pb_;
   if(closing){pnl-=o.N*(FEE+slip+(hedged?cb:0));open.splice(i,1)}}
  eq=prev+pnl;ret[d]=pnl/prev}
 return{ret,entries:taken.length,start,trades,taken}}

// ---- judging ----
const shp=r=>{const m=mean(r),s=Math.sqrt(mean(r.map(v=>(v-m)**2)));return s?m/s*Math.sqrt(365):0};
function boot(a,b){const R=rng(11),L_=20;let win=0;const K=3000;for(let k=0;k<K;k++){let sa=[],sb=[],n=0;while(n<a.length){const s=Math.floor(R()*(a.length-L_));for(let j=0;j<L_&&n<a.length;j++,n++){sa.push(a[s+j]);if(b)sb.push(b[s+j])}}if(b?shp(sa)>shp(sb):mean(sa)>0)win++}return win/K}
const btcUp=d=>{const k=X.BTCUSDT,i=k.IDX.get(T0+(d-1)*DAY);return i>=90&&k.c[i]>k.c[i-90]};
const btcVol=(()=>{const k=X.BTCUSDT,v=new Array(nd).fill(null);for(let d=1;d<nd;d++){const i=k.IDX.get(T0+(d-1)*DAY);if(i>=30){const r=[];for(let q=i-29;q<=i;q++)r.push(Math.log(k.c[q]/k.c[q-1]));const m=mean(r);v[d]=Math.sqrt(mean(r.map(x=>(x-m)**2)))}}return v})();
let swing;
function judge(name,res){const {ret,entries,start,legs}=res,r=ret.slice(start,nd-1),mid=start+Math.floor(r.length/2),all=metrics(ret,start,nd-1),old=metrics(ret,start,mid),nw=metrics(ret,mid,nd-1);
 const y={};for(let d=start;d<nd-1;d++){const k=year(d);y[k]=(y[k]||1)*(1+ret[d])}const ys=Object.values(y).map(v=>v-1),best=Math.max(...ys),without=ys.reduce((a,v)=>a*(1+v),1)/(1+best)-1,p=boot(r);
 const pass=entries>=200&&old.tot>0&&nw.tot>0&&all.sharpe>=0.5&&old.sharpe>0&&nw.sharpe>0&&ys.filter(v=>v>0).length>=ys.length*2/3&&without>0&&p>=0.95;
 P(`\n=== ${name}: ${pass?'PASS':'FAIL'} ===`);
 P(`entries ${entries} | all: ${pc(all.cagr)} a year, worst drop ${pc(all.mdd)}, Sharpe ${all.sharpe.toFixed(2)} | older ${pc(old.cagr)}/yr Sharpe ${old.sharpe.toFixed(2)} | newer ${pc(nw.cagr)}/yr Sharpe ${nw.sharpe.toFixed(2)}`);
 P(`by year: ${Object.entries(y).map(([k,v])=>`${k} ${pc(v-1)}`).join(' | ')} | without best year ${pc(without)} | P(mean>0) ${p.toFixed(2)}`);
 if(legs){const s=a=>a.slice(start,nd-1).reduce((x,v)=>x+v,0)*365/r.length;P(`legs (sum of daily returns per year): long ${pc(s(legs.long))}, short ${pc(s(legs.short))}`)}
 const sub=f=>{const a=[];for(let d=start;d<nd-1;d++)if(f(d))a.push(ret[d]);return`${a.length} days, Sharpe ${shp(a).toFixed(2)}`};
 const vs=btcVol.slice(start,nd-1).filter(v=>v!=null).sort((a,b)=>a-b),v1=vs[Math.floor(vs.length/3)],v2=vs[Math.floor(2*vs.length/3)];
 P(`regimes: BTC up (90d) ${sub(btcUp)} | BTC down ${sub(d=>!btcUp(d))} | BTC volatility low ${sub(d=>btcVol[d]<v1)}, mid ${sub(d=>btcVol[d]>=v1&&btcVol[d]<v2)}, high ${sub(d=>btcVol[d]>=v2)}`);
 const sw=swing.slice(start,nd-1),combo=sw.map((v,i)=>v+0.5*r[i]),h=Math.floor(r.length/2),corr=(()=>{const ma=mean(sw),mb=mean(r);return mean(sw.map((v,i)=>(v-ma)*(r[i]-mb)))/Math.sqrt(mean(sw.map(v=>(v-ma)**2))*mean(r.map(v=>(v-mb)**2)))})();
 const pb=boot(combo,sw),adds=pb>=0.9&&shp(combo.slice(0,h))>shp(sw.slice(0,h))&&shp(combo.slice(h))>shp(sw.slice(h));
 P(`with the swing book: correlation ${corr.toFixed(2)} | book Sharpe ${shp(sw).toFixed(2)} -> book + half of this ${shp(combo).toFixed(2)} (older ${shp(sw.slice(0,h)).toFixed(2)} -> ${shp(combo.slice(0,h)).toFixed(2)}, newer ${shp(sw.slice(h)).toFixed(2)} -> ${shp(combo.slice(h)).toFixed(2)}), P(better) ${pb.toFixed(2)} | ADDS: ${adds?'YES':'NO'}`);
 return{pass,adds}}
if(process.argv[1].endsWith('research33.mjs')){
swing=run(book(M).U).ret;
const V={A:()=>weekly('A'),B:()=>weekly('B'),C:()=>weekly('C'),D1:()=>listing(true)},NAMES={A:'A XMOM (weekly 28-day momentum, long 10 / short 10)',B:'B XCARRY (weekly funding carry, long 10 lowest / short 10 highest)',C:'C COMBO (strong and not crowded vs weak and crowded)',D1:'D1 LISTING FADE hedged with BTC'};
const passed=[];for(const k of Object.keys(V)){const res=V[k](),j=judge(NAMES[k],res);if(j.pass)passed.push(k);
 if(res.trades){const t=res.trades,w=t.filter(x=>x.r>0),l=t.filter(x=>x.r<=0),s=a=>a.reduce((q,x)=>q+x.r,0);P(`per trade, every listing: n=${t.length} win ${pc(w.length/t.length)} avg ${(100*s(t)/t.length).toFixed(2)}% PF ${(s(w)/-s(l)).toFixed(2)} stopped out ${pc(t.filter(x=>x.stopped).length/t.length)}`)}}
judge('D2 LISTING FADE without hedge (diagnostic only)',listing(false));
for(const k of passed){const res=k==='D1'?listing(true,0.004):weekly(k,0.002);judge(`STRESS, double slippage: ${NAMES[k]}`,res)}
P(`\nPASSED: ${passed.join(', ')||'nothing'}`);
fs.writeFileSync('research33-output.txt',out.join('\n'));
}
