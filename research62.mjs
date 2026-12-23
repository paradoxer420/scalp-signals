// research62: the coin's age instead of its chart. PRE-REGISTERED 2026-12-23 while research61's data was still downloading, before any of these returns was looked at.
// Idea: the one rule here that still passes (research33 D1: short a new coin from its 8th day for 30 days, buy the same dollars of BTC) earns because insiders and airdrop holders must sell a young coin.
//  That selling does not stop on day 38: team and investor coins usually unlock during the first year or two. So the same pair trade is repeated for months 2 to 12 of a coin's life. Not looked at before: any return by age after day 38.
// Rule: at the open of candle 38, 68, 98 ... 338 of every coin perp listed since February 2020 (removed coins included) short the coin and buy the same dollars of BTC, hold 30 days,
//  stop if the coin rises 50% (filled 1% worse). A coin that disappears is closed at its last price. Exactly D1's costs: coin 0.05% fee + 0.2% slippage a side, BTC 0.05% + 0.02%, real funding on both legs.
// One variant (total about 5,878). The table by age is a description; no single age is picked from it.
// PASS, all of: 200+ trades; mean > 0 and profit factor > 1 in both halves (cut where half of the trades have started); t >= 3 with trades grouped by calendar month; above 0 in at least two thirds of the years;
//  still above 0 with double slippage; and CONTROL: better than the same trade on old coins (listed over 2 years, entered on the 1st of each month), young minus old in the same month above 0 in both halves and t >= 1.65.
//  The control asks whether age matters or whether every altcoin simply bled against bitcoin in these years.
// Even a pass is UNPROVEN, paper only, low leverage (a coin can rise 50% before the stop). If it fails: recorded, no other ages, holds or stops are tried.
// Usage: node research62.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const DAY=86400,FEE=0.0005,mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pct=(v,d=2)=>(100*v).toFixed(d)+'%',pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99},mo=t=>new Date(t*1000).toISOString().slice(0,7),out=[],say=v=>{out.push(v);console.log(v)};
const D={...JSON.parse(fs.readFileSync('delisted-1d.json')),...JSON.parse(fs.readFileSync('klines-1d-all.json'))},FR={...JSON.parse(fs.readFileSync('delisted-funding.json')),...JSON.parse(fs.readFileSync('funding-all.json'))};
delete D.USDCUSDT;
// data fix after the first run (it changed the control only): MDT, ANT and NU were coins and are stock contracts now, under the same name. Keep each file up to its first gap of more than 3 days.
for(const s in D){const K=D[s].k,g=K.findIndex((k,i)=>i&&k[0]-K[i-1][0]>3*DAY);if(g>0)D[s].k=K.slice(0,g)}
const END=Math.max(...Object.values(D).map(x=>x.k.at(-1)[0])),FC={};
const fsum=(s,a,b)=>{const c=FC[s]??=(()=>{const o={t:[],cum:[0]};for(const x of FR[s]||[]){o.t.push(+x[0]);o.cum.push(o.cum.at(-1)+ +x[1])}return o})();if(!c.t.length||a<c.t[0]-DAY||a>c.t.at(-1)+DAY)return(b-a)/(8*3600)*0.0001;const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(b)]-c.cum[ub(a)]};
const BTC=new Map(D.BTCUSDT.k.map(k=>[k[0],k]));
// one pair: short coin s at the open of candle j, long BTC, 30 days, stop at +50%. Returns null while still open.
function pair(s,j,slip){const K=D[s].k,dead=K.at(-1)[0]<END-2*DAY,e=K[j][1],t0=K[j][0],stop=1.5*e,last=K.length-1;let ex=null,xt,atOpen=false,stopped=false;
 for(let q=j;q<=last;q++){if(K[q][0]>=t0+30*DAY){ex=K[q][1];xt=K[q][0];atOpen=true;break}if(K[q][2]>=stop){ex=Math.max(stop,K[q][1])*1.01;xt=K[q][0];stopped=true;break}if(dead&&q===last){ex=K[q][4];xt=K[q][0]}}
 if(ex===null)return null;const b0=BTC.get(t0),b1=BTC.get(xt);if(!b0||!b1)return null;const tE=atOpen?xt:xt+DAY;
 return{s,t:t0,m:mo(t0),stopped,v:-(ex/e-1)-2*(FEE+slip)+fsum(s,t0,tE)+(atOpen?b1[1]:b1[4])/b0[1]-1-2*(FEE+0.0002)-fsum('BTCUSDT',t0,tE)}}
const tm=a=>{const m=mean(a.map(x=>x.v)),g=new Map();for(const x of a)g.set(x.m,(g.get(x.m)||0)+x.v-m);let s=0;for(const x of g.values())s+=x*x;return m*a.length/Math.sqrt(s)};
const coins=Object.keys(D).filter(s=>s!=='BTCUSDT'),fresh=coins.filter(s=>D[s].k[0][0]>=Date.parse('2020-02-01')/1000);
const young=slip=>fresh.flatMap(s=>Array.from({length:12},(_,n)=>({n,j:7+30*n})).filter(x=>x.j<D[s].k.length-1).map(x=>{const p=pair(s,x.j,slip);return p&&{...p,n:x.n}}).filter(Boolean)).sort((a,b)=>a.t-b.t);
if(process.argv[1]?.endsWith('research62.mjs')){
const all=young(0.002),A=all.filter(x=>x.n>0),cut=A[A.length>>1].t;
const line=(n,a)=>{const v=a.map(x=>x.v);say(`   ${n.padEnd(26)} n ${String(a.length).padStart(5)}  win ${pct(v.filter(z=>z>0).length/(v.length||1),0).padStart(4)}  mean ${pct(mean(v)).padStart(7)}  PF ${pf(v).toFixed(2)}  t ${tm(a).toFixed(2)}  stopped ${pct(a.filter(x=>x.stopped).length/(a.length||1),0)}`);return{n:a.length,m:mean(v),pf:pf(v),t:tm(a)}};
const d1=all.filter(x=>x.n===0);line('check: days 8 to 38 (D1)',d1);assert(Math.abs(pf(d1.map(x=>x.v))-1.42)<0.05,'D1 should rebuild to about 1.42');
say(`Months 2 to 12 of a coin's life, halves cut at ${mo(cut)}`);const z=line('all',A),o=line('older half',A.filter(x=>x.t<cut)),n=line('newer half',A.filter(x=>x.t>=cut)),h=line('double slippage',young(0.004).filter(x=>x.n>0));
const ys=[...new Set(A.map(x=>x.m.slice(0,4)))],yr=ys.map(y=>line('  '+y,A.filter(x=>x.m.startsWith(y))));for(let k=1;k<12;k++)line(`  month ${k+1} of life`,A.filter(x=>x.n===k));
// control: coins listed over 2 years, entered on the 1st of each month
const old=coins.flatMap(s=>D[s].k.map((k,j)=>[k,j]).filter(([k,j])=>new Date(k[0]*1000).getUTCDate()===1&&k[0]-D[s].k[0][0]>730*DAY&&j<D[s].k.length-1).map(([,j])=>pair(s,j,0.002)).filter(Boolean));line('control: old coins',old);
const om=new Map();for(const x of old){const a=om.get(x.m)||[];a.push(x.v);om.set(x.m,a)}const diff=[...new Set(A.map(x=>x.m))].filter(m=>om.has(m)&&om.get(m).length>=5).map(m=>({m,t:A.find(x=>x.m===m).t,v:mean(A.filter(x=>x.m===m).map(x=>x.v))-mean(om.get(m))}));
const td=a=>mean(a.map(x=>x.v))/Math.sqrt(a.reduce((p,x)=>p+(x.v-mean(a.map(y=>y.v)))**2,0)/(a.length-1)/a.length),d1h=mean(diff.filter(x=>x.t<cut).map(x=>x.v)),d2h=mean(diff.filter(x=>x.t>=cut).map(x=>x.v));say(`   young minus old, same month: ${pct(mean(diff.map(x=>x.v)))} over ${diff.length} months, t ${td(diff).toFixed(2)}; halves ${pct(d1h)}, ${pct(d2h)}`);
const ok={trades:z.n>=200,older:o.m>0&&o.pf>1,newer:n.m>0&&n.pf>1,t:z.t>=3,years:yr.filter(y=>y.m>0).length>=ys.length*2/3,slippage:h.m>0,control:d1h>0&&d2h>0&&td(diff)>=1.65};say(`   ${Object.values(ok).every(Boolean)?'PASSES':'FAILS: '+Object.keys(ok).filter(k=>!ok[k]).join(', ')}`);
fs.writeFileSync('research62-output.txt',out.join('\n')+'\n')}
