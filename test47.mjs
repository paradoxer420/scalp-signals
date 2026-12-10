// test47: the page's carry basket (carryPick, carryNet in index.html) reproduces research47's carry result (hold 14 days, development net 47.0%/yr, holdout 74.2%/yr),
// ranks the right way round, and drops a coin with a missing exit price. Usage: node --max-old-space-size=8192 test47.mjs
import assert from 'node:assert';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),a=html.indexOf('const CRY_H='),b=html.indexOf('// end of carry logic');assert(a>0&&b>a,'markers');
const {carryPick,carryNet,carryLegs}=new Function(html.slice(a,b)+';return{carryPick,carryNet,carryLegs}')();
const DAY=86400,T=d=>Date.parse(d)/1000,CUT=T('2025-12-01'),START=T('2021-03-01'),H=14;
// 1) small cases
{const coins=Array.from({length:20},(_,i)=>'C'+String(i).padStart(2,'0')),F={},K={},today=1e9-1e9%DAY;
 coins.forEach((s,i)=>{F[s]=[];for(let d=1;d<=8;d++)for(const h of[0,8,16])F[s].push([today-d*DAY+h*3600,(i+1)*1e-5]);K[s]=[{t:today,o:100+i,h:0,l:0,c:0}]});
 const L=carryPick(coins,F,K,today);assert(L.long.length===4&&L.short.length===4,'a fifth per leg, at least 4');
 assert(L.long[0].s==='C00'&&L.short.at(-1).s==='C19','long the LOWEST funding, short the HIGHEST');
 F.C00=F.C00.slice(5);assert(carryPick(coins,F,K,today)===null,'a coin with a hole in its funding is skipped and 19 coins are too few');
 const L2={long:[{s:'A',e:100},{s:'B',e:100}],short:[{s:'C',e:100}]};
 assert(Math.abs(carryNet(L2,{A:110,B:110,C:100},{A:0,B:0,C:0},0.0005)-(10-0.4))<1e-9,'+10% on longs, flat shorts, minus 0.40% costs');
 assert(Math.abs(carryNet(L2,{A:100,B:100,C:90},{A:0.01,B:0.01,C:0.02},0.0005)-(10-1+2-0.4))<1e-9,'short gains 10%, longs pay 1% funding, shorts receive 2%');
 assert(carryNet(L2,{A:110,B:null,C:100},{A:0,B:0,C:0},0.0005)===(10-0.4)||Math.abs(carryNet(L2,{A:110,B:null,C:100},{A:0,B:0,C:0},0.0005)-9.6)<1e-9,'a coin with no exit price is dropped')}
// 2) the same universe and data as research47, run through the page's functions
const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),FR=JSON.parse(fs.readFileSync('funding-all.json')),C={},GOLD=/^(XAUT|PAXG)USDT$/;
for(const [s,v] of Object.entries(M)){if(GOLD.test(s)||v.k.length<120)continue;C[s]={on:v.on,k:v.k,at:new Map(v.k.map((x,i)=>[x[0],i]))}}
const KC={};for(const s of Object.keys(C))KC[s]=C[s].k.map(k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]}));
const fc={};for(const [s,r] of Object.entries(FR)){const cum=[0];for(const x of r)cum.push(cum.at(-1)+x[1]);fc[s]={t:r.map(x=>x[0]),cum}}
const fsum=(s,x,y)=>{const c=fc[s];if(!c)return 0;const ub=v=>{let lo=0,hi=c.t.length;while(lo<hi){const m=(lo+hi)>>1;c.t[m]<=v?lo=m+1:hi=m}return lo};return c.cum[ub(y)]-c.cum[ub(x)]};
const median=q=>{const s=[...q].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const last=Math.max(...Object.values(C).map(x=>x.k.at(-1)[0]))-DAY,uni=new Map();
for(let y=2021;y<=2026;y++)for(let m=0;m<12;m++){const t=Date.UTC(y,m,1)/1000;if(t>last)continue;const q=[];
 for(const [s,x] of Object.entries(C)){const i=x.at.get(t-DAY);if(i===undefined||i<29||t-x.on<90*DAY)continue;const med=median(x.k.slice(i-29,i+1).map(k=>k[5]));if(med>=2e6)q.push([med,s])}
 uni.set(`${y}-${m}`,q.sort((p,r)=>r[0]-p[0]).slice(0,30).map(p=>p[1]))}
const open=(s,t)=>{const i=C[s].at.get(t);return i===undefined?null:C[s].k[i][1]};
const run=(from,to)=>{const inc=[],nets=[];for(let t=from;t<to&&t+H*DAY<=(to===CUT?CUT:last+DAY);t+=DAY){const d=new Date(t*1000),coins=uni.get(`${d.getUTCFullYear()}-${d.getUTCMonth()}`)||[],F={},Kc={};
  for(const s of coins){if(!FR[s])continue;F[s]=FR[s].filter(x=>x[0]>=t-8*DAY&&x[0]<=t);Kc[s]=[{t,o:open(s,t)??NaN,h:0,l:0,c:0}].filter(k=>!Number.isNaN(k.o))}
  const L=carryPick(coins,F,Kc,t);if(!L)continue;const ex={},fu={};for(const q of [...L.long,...L.short]){ex[q.s]=open(q.s,t+H*DAY);fu[q.s]=fsum(q.s,t,t+H*DAY)}
  const p=carryNet(L,ex,fu,0.0005);if(p==null)continue;nets.push(p);inc.push(p/100/H)}
 return{ann:100*365*inc.reduce((p,q)=>p+q,0)/inc.length,nets,n:inc.length}};
const dev=run(START,CUT-7*DAY),hold=run(CUT,last+DAY);
console.log(`development: ${dev.n} cohorts, net ${dev.ann.toFixed(1)}%/yr (research47: 47.0%)`);
console.log(`holdout: ${hold.n} cohorts, net ${hold.ann.toFixed(1)}%/yr (research47: 74.2%)`);
const all=[...dev.nets,...hold.nets].sort((x,y)=>x-y),pct=q=>all[Math.floor(q*(all.length-1))];
console.log(`one 14-day basket (% of one side), all ${all.length}: worst ${all[0].toFixed(1)}, 5th pct ${pct(0.05).toFixed(1)}, median ${pct(0.5).toFixed(1)}, share losing ${(100*all.filter(x=>x<0).length/all.length).toFixed(0)}%`);
assert(Math.abs(dev.ann-47.0)<4,'development result matches research47 within 4 points');assert(Math.abs(hold.ann-74.2)<8,'holdout result matches research47 within 8 points');
console.log('test47 PASS');
