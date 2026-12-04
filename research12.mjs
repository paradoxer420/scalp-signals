// (A) FORWARD WEEK REVIEW of the 7 strategies in the room: trades whose signal came AFTER 2026-11-27 16:20 UTC (data no earlier decision saw).
//     Also: did any earlier score (older / newer / 48h) predict the forward week?
// (B) META-LABEL TEST: can a simple model (logistic regression on 26 features known at signal time) rank trades by win probability?
//     Test 1: train on older 60% of the old cache, test on its newer 40%.  Test 2: train on the whole old cache, test on the forward week.
// (C) PORTFOLIO SIMULATION on the forward week: 1% risk per trade, at most N open trades, one per coin; all signals vs 2+ agree vs model top quintile.
// Needs klines-cache.json (old), klines-week.json (node fetchweek.mjs). Fee 0.05% per side, entry at the next candle's open.
import fs from 'node:fs';
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const code='const ATRSL=1.5,MAXBARS=30;const PB=()=>({depth:21,rsi:45,adx:0});'+html.slice(html.indexOf('// ---------- indicators'),html.indexOf('function stats')).replace(/^const (P|QF|PB|SM)=.*$/gm,'').replace(/^const SNAME=.*$/m,'');
const {analyzeS,ema,rsi}=new Function(code+';return{analyzeS,ema,rsi}')();
const TESTED=JSON.parse(html.match(/^const TESTED=(\{.*?\});/m)[1]);
const FEE=0.0005,PER={'5m':300,'15m':900,'1h':3600},TFS=['5m','15m','1h'],NAMES=['flip','pb','brk','st','sqz','macd','nr7'];
const rd=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url),'utf8')),OLD=rd('./klines-cache.json'),WEEK=rd('./klines-week.json');
const T0=Date.UTC(2026,10,27,16,20)/1000,toC=R=>R.map(x=>({t:x[0],o:x[1],h:x[2],l:x[3],c:x[4],v:x[5]}));
const SYMS=[...new Set(Object.keys(WEEK).map(k=>k.replace(/(5m|15m|1h)$/,'')))].filter(s=>OLD[s+'5m']);
const bias=C=>{const c=C.map(k=>k.c),e20=ema(c,20),e50=ema(c,50),r=rsi(c);return c.map((x,i)=>i<60?0:x>e50[i]&&e20[i]>e50[i]&&r[i]>50?1:x<e50[i]&&e20[i]<e50[i]&&r[i]<50?-1:0)};
function regime(D){const bm=new Map(),btc=new Map();for(const s of SYMS){const R=D[s+'1h'];if(!R||R.length<120)continue;const C=toC(R),b=bias(C);C.forEach((k,i)=>{if(i<60)return;let e=bm.get(k.t);if(!e)bm.set(k.t,e={u:0,d:0,n:0});e.n++;if(b[i]>0)e.u++;else if(b[i]<0)e.d++;if(s==='BTCUSDT')btc.set(k.t,b[i])})}return{bm,btc}}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const FEATS=['adx','rsi','atrPct','ext','vol','body','sinH','cosH','dir','trend','vwap','stopPct','btcAlign','breadthAlign','agree',...TFS.map(t=>'tf'+t),...NAMES.map(n=>'s_'+n)];
// all trades of all 7 strategies for one dataset, with features known at the signal candle
function trades(D,reg){const out=[];
 for(const tf of TFS)for(const s of SYMS){const R=D[s+tf];if(!R||R.length<400)continue;const C=toC(R),P=PER[tf],As=NAMES.map(n=>analyzeS(n,C,tf,true));
  NAMES.forEach((name,k)=>{const A=As[k];let busy=-1;
   for(let i=130;i<C.length-1;i++){const d=A.sig[i];if(!d||i<=busy)continue;const e=C[i+1].o,a=A.at[i];if(!(a>0))continue;
    const pb=name==='pb',risk=pb?Math.min(3*a,Math.max(0.8*a,Math.abs(C[i].c-(A.ext[i]-d*0.2*a)))):1.5*a,rr=pb?2:1.5,sl=e-d*risk,tp=e+d*rr*risk,MB=pb?40:30;
    if(pb?false:false)continue;if(d>0?sl>=e:sl<=e)continue;if(Math.abs(tp-e)/e<4*FEE)continue;
    let ex=null,et='x',j=i+1;const lim=Math.min(i+MB,C.length-1);
    for(;j<=lim;j++){const q=C[j],hs=d>0?q.l<=sl:q.h>=sl,ht=d>0?q.h>=tp:q.l<=tp;if(hs){ex=sl;et='s';break}if(ht){ex=tp;et='t';break}}
    if(ex===null){j=lim;ex=C[j].c}busy=j;
    const k0=C[i],hr=new Date(k0.t*1000).getUTCHours(),key=Math.floor((k0.t+P)/3600)*3600-3600,e1=reg.bm.get(key),br=e1&&e1.n>=20?(e1.u-e1.d)/e1.n:0,bt=reg.btc.get(key)||0;
    let av=0;for(let q=i-20;q<i;q++)av+=C[q].v;av/=20;let ag=0;for(let m=0;m<NAMES.length;m++){if(m===k)continue;for(let q=i-2;q<=i;q++)if(As[m].sig[q]===d){ag++;break}}
    const f=[A.ax[i]/50,(A.rs[i]-50)/25,a/k0.c*100,clamp(d*(k0.c-A.e21[i])/a,-6,6)/3,Math.min(k0.v/(av||1),5)/2,(k0.h>k0.l?clamp(d*(k0.c-k0.o)/(k0.h-k0.l),-1,1):0),Math.sin(hr/24*2*Math.PI),Math.cos(hr/24*2*Math.PI),d,d*(A.e21[i]>A.e50[i]?1:-1),clamp(d*(k0.c-A.vw[i])/a,-6,6)/3,risk/e*100/2,d*bt,d*br,ag/3,...TFS.map(t=>t===tf?1:0),...NAMES.map(n=>n===name?1:0)];
    out.push({s,tf,name,t:k0.t,entryT:C[i+1].t,exitT:C[j].t+P,d,pnl:d*(ex-e)/e*100-2*FEE*100,riskPct:risk/e*100,agree:ag,et,f})}})}
 return out}
const stat=T=>{if(!T.length)return{n:0,wr:0,pf:0,avg:0};const w=T.filter(x=>x.pnl>0),gp=w.reduce((a,x)=>a+x.pnl,0),gl=-T.filter(x=>x.pnl<=0).reduce((a,x)=>a+x.pnl,0);return{n:T.length,wr:w.length/T.length*100,pf:gl?gp/gl:9.99,avg:T.reduce((a,x)=>a+x.pnl,0)/T.length}};
const fm=a=>`n=${String(a.n).padStart(5)} win=${a.wr.toFixed(0).padStart(2)}% avg=${a.avg.toFixed(3).padStart(7)}% pf=${a.pf.toFixed(2)}`;
const rank=a=>{const idx=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=Array(a.length);idx.forEach(([,i],p)=>r[i]=p+1);return r};
const spearman=(a,b)=>{const ra=rank(a),rb=rank(b),n=a.length,ma=(n+1)/2;let sab=0,sa=0,sb=0;for(let i=0;i<n;i++){sab+=(ra[i]-ma)*(rb[i]-ma);sa+=(ra[i]-ma)**2;sb+=(rb[i]-ma)**2}return sab/Math.sqrt(sa*sb)};
const auc=(p,y)=>{const r=rank(p);let np=0,sum=0;y.forEach((v,i)=>{if(v){np++;sum+=r[i]}});const nn=y.length-np;return(sum-np*(np+1)/2)/(np*nn)};
function trainLR(X,y,iters=300,lr=0.3,l2=1e-3){const n=X.length,p=X[0].length,mu=Array(p).fill(0),sd=Array(p).fill(0);X.forEach(x=>x.forEach((v,j)=>mu[j]+=v/n));X.forEach(x=>x.forEach((v,j)=>sd[j]+=(v-mu[j])**2/n));sd.forEach((v,j)=>sd[j]=Math.sqrt(v)||1);
 const Z=X.map(x=>Float64Array.from(x,(v,j)=>(v-mu[j])/sd[j])),w=new Float64Array(p);let b=0;
 for(let it=0;it<iters;it++){const gw=new Float64Array(p);let gb=0;for(let i=0;i<n;i++){let z=b;const zi=Z[i];for(let j=0;j<p;j++)z+=w[j]*zi[j];const err=1/(1+Math.exp(-z))-y[i];for(let j=0;j<p;j++)gw[j]+=err*zi[j];gb+=err}
  for(let j=0;j<p;j++)w[j]-=lr*(gw[j]/n+l2*w[j]);b-=lr*gb/n}
 return x=>{let z=b;for(let j=0;j<p;j++)z+=w[j]*(x[j]-mu[j])/sd[j];return 1/(1+Math.exp(-z))}}
const buckets=(T,pred,label)=>{const ps=T.map(t=>pred(t.f)),r=rank(ps),n=T.length,B=[0,1,2,3,4].map(()=>[]);T.forEach((t,i)=>B[Math.min(4,Math.floor((r[i]-1)/n*5))].push(t));
 console.log(label+': AUC '+auc(ps,T.map(t=>t.pnl>0?1:0)).toFixed(3));B.forEach((b,q)=>console.log('   '+['bottom 20%','20-40%','40-60%','60-80%','top 20%'][q].padEnd(11),fm(stat(b))))};

console.log('Building trades from the old cache and the forward week...');
const tOld=trades(OLD,regime(OLD)),tWeek=trades(WEEK,regime(WEEK)).filter(t=>t.entryT>=T0);
console.log(`old-cache trades: ${tOld.length} | forward-week trades (after 2026-11-27 16:20 UTC): ${tWeek.length}`);
// save the trade list so follow-up questions (fees, stop size, maker orders) can be answered without rebuilding it
const cmp=t=>({s:t.s,tf:t.tf,name:t.name,t:t.t,entryT:t.entryT,exitT:t.exitT,d:t.d,pnl:t.pnl,riskPct:t.riskPct,agree:t.agree,et:t.et,br:t.f[13]});
fs.writeFileSync(new URL('./trades-dump.json',import.meta.url),JSON.stringify({old:tOld.map(cmp),week:tWeek.map(cmp)}));
if(process.env.DUMP_ONLY){console.log('trades saved to trades-dump.json');process.exit(0)}
console.log('\n########## (A) FORWARD WEEK REVIEW (data no earlier decision saw) ##########');
const rows=[];
for(const name of NAMES){let line=name.padEnd(5);const all=[];for(const tf of TFS){const T=tWeek.filter(t=>t.name===name&&t.tf===tf);all.push(...T);const a=stat(T);line+=` | ${tf} ${a.n?`n=${String(a.n).padStart(4)} pf=${a.pf.toFixed(2)}`:'n=   0'}`;const ts=TESTED[tf][name];if(a.n>=30)rows.push({name,tf,fwd:a.pf,is:ts.isPf,oos:ts.oosPf,h48:ts.h48})}const a=stat(all);console.log(line+` | ALL ${fm(a)}`)}
const sp=k=>spearman(rows.map(r=>r[k]),rows.map(r=>r.fwd)).toFixed(2);
console.log(`\nDid earlier scores predict the forward week? Rank correlation across ${rows.length} strategy-timeframe pairs (+1 perfect, 0 none): older-data ${sp('is')} | newer-data ${sp('oos')} | last-48h ${sp('h48')}`);
console.log('forward-week, all strategies and timeframes pooled:',fm(stat(tWeek)));
for(const tf of TFS)console.log('   '+tf.padEnd(4),fm(stat(tWeek.filter(t=>t.tf===tf))));
console.log('by direction (forward week): long',fm(stat(tWeek.filter(t=>t.d>0))),'| short',fm(stat(tWeek.filter(t=>t.d<0))));
console.log('by agreement (forward week): alone',fm(stat(tWeek.filter(t=>t.agree===0))),'| 1 other',fm(stat(tWeek.filter(t=>t.agree===1))),'| 2+ others',fm(stat(tWeek.filter(t=>t.agree>=2))));
const brk=(T,lo,hi)=>T.filter(t=>t.f[13]>=lo&&t.f[13]<hi);
console.log('market breadth aligned with the trade direction (forward week): against',fm(stat(brk(tWeek,-2,-0.3))),'| neutral',fm(stat(brk(tWeek,-0.3,0.3))),'| with',fm(stat(brk(tWeek,0.3,2))));

console.log('\n########## (B) CAN A MODEL RANK TRADES? (26 features known at signal time, logistic regression) ##########');
const cuts={};for(const tf of TFS){const B=OLD['BTCUSDT'+tf];cuts[tf]=B[0][0]+0.6*(B.at(-1)[0]-B[0][0])}
const train1=tOld.filter(t=>t.t<cuts[t.tf]),test1=tOld.filter(t=>t.t>=cuts[t.tf]);
const fit=(T)=>{const S=T.length>120000?T.filter((_,i)=>i%Math.ceil(T.length/120000)===0):T;return trainLR(S.map(t=>t.f),S.map(t=>t.pnl>0?1:0))};
let m1=fit(train1);buckets(test1,m1,`Test 1: train on older 60% (${train1.length} trades), test on newer 40% of the old cache (${test1.length})`);
for(const tf of TFS)console.log('   AUC '+tf+':',auc(test1.filter(t=>t.tf===tf).map(t=>m1(t.f)),test1.filter(t=>t.tf===tf).map(t=>t.pnl>0?1:0)).toFixed(3));
const m2=fit(tOld);buckets(tWeek,m2,`Test 2 (the honest one): train on all old data (${tOld.length}), test on the forward week (${tWeek.length})`);
for(const tf of TFS)console.log('   AUC '+tf+':',auc(tWeek.filter(t=>t.tf===tf).map(t=>m2(t.f)),tWeek.filter(t=>t.tf===tf).map(t=>t.pnl>0?1:0)).toFixed(3));

console.log('\n########## (C) PORTFOLIO SIMULATION, forward week: 1% risk per trade, one open trade per coin ##########');
const thr=(()=>{const p=tOld.map(t=>m2(t.f)).sort((a,b)=>a-b);return p[Math.floor(p.length*0.8)]})();
function sim(T,cap){const S=[...T].sort((a,b)=>a.entryT-b.entryT),open=[];let eq=1,pk=1,dd=0,n=0,w=0,sumR=0;
 for(const t of S){for(let i=open.length-1;i>=0;i--)if(open[i].exitT<=t.entryT)open.splice(i,1);if(open.length>=cap||open.some(o=>o.s===t.s))continue;open.push(t);
  const R=t.pnl/t.riskPct;eq*=1+0.01*R;n++;if(t.pnl>0)w++;sumR+=R;pk=Math.max(pk,eq);dd=Math.max(dd,(pk-eq)/pk)}
 return`trades ${String(n).padStart(4)} | win ${n?(w/n*100).toFixed(0):0}% | avg ${n?(sumR/n).toFixed(2):0}R | account ${((eq-1)*100).toFixed(1).padStart(6)}% | worst dip -${(dd*100).toFixed(1)}%`}
for(const cap of[3,6]){console.log(`-- at most ${cap} open trades`);
 console.log('   every signal        ',sim(tWeek,cap));console.log('   2+ strategies agree ',sim(tWeek.filter(t=>t.agree>=1),cap));console.log('   model top 20%       ',sim(tWeek.filter(t=>m2(t.f)>=thr),cap));
 console.log('   pullback+supertrend ',sim(tWeek.filter(t=>t.name==='pb'||t.name==='st'),cap))}
console.log('\n(agree>=1 in the table means at least one OTHER strategy also signaled the same direction, i.e. 2+ agree.)');
