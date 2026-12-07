// Self-check: the two new simulators' money accounting against a direct calculation. Run after fetch32.mjs.
process.env.SRC='all';
const R=await import('./research33.mjs'),L=await import('./lib27.mjs');
const {X,D,syms,DAY,fsum}=L,T0=Math.min(...syms.map(s=>D[s][0][0]));
let bad=0;const near=(a,b,w)=>{if(!(Math.abs(a-b)<1e-9)){bad++;console.log('MISMATCH',w,a,b)}};
// listing fade: a book holding one trade must make exactly 5% of that trade's return
for(const hedged of[true,false]){const all=R.listingTrades(hedged,0.002),pick=all.filter((_,i)=>i%11===0).concat(all.filter(t=>t.stopped).slice(0,5),all.filter(t=>X[t.s].dead).slice(0,5));
 for(const tr of pick){const eq=R.listing(hedged,0.002,[tr]).ret.reduce((e,r)=>e*(1+r),1);near(eq-1,0.05*tr.r,`listing ${hedged?'hedged ':''}${tr.s}`)}
 console.log(`listing ${hedged?'hedged':'unhedged'}: ${pick.length} single trades checked of ${all.length}`)}
// weekly long-short: the first 7 days must equal price moves minus funding minus entry costs of 20 names at 5% each
const w=R.weekly('A'),d=w.start,t=T0+d*DAY,U=[...R.M.get(t-DAY)].filter(s=>X[s].IDX.get(t)!=null),sc=R.score('A',U,t-DAY),rk=U.map((s,i)=>[sc[i],s]).filter(x=>x[0]!=null).sort((a,b)=>b[0]-a[0]);
let pnl=0;for(const [side,list] of[[1,rk.slice(0,10)],[-1,rk.slice(-10)]])for(const [,s] of list){const x=X[s],i=x.IDX.get(t),q=side*0.05/x.K[i][1];pnl-=0.05*0.0015;for(let j=i;j<i+7&&j<x.K.length;j++)pnl-=q*x.K[j][4]*fsum(s,x.K[j][0],x.K[j][0]+DAY);pnl+=q*(x.K[Math.min(i+6,x.K.length-1)][4]-x.K[i][1])}
let eq=1;for(let k=d;k<d+7;k++)eq*=1+w.ret[k];near(eq-1,pnl,'weekly first week');
console.log('weekly: first week',(100*(eq-1)).toFixed(3)+'% vs direct',(100*pnl).toFixed(3)+'%',`(${rk.length} ranked)`);
console.log(bad?`FAIL (${bad})`:'PASS');
