// research51: short before large token unlocks, hedged with BTC. PRE-REGISTERED 2026-12-13, before the first run; nothing changed after.
// Added after review: the placebo below could not keep the trade count (most coins have no date 45 days from every unlock). See README.
// Windows come from published work, not from our data: Keyrock (16,000+ unlocks, 2024): prices fall from ~30 days before an unlock,
//  faster in the last week, settle ~14 days after; team unlocks worst, ecosystem/community mild; bigger unlocks fall more.
// Events: DefiLlama 'cliff' unlocks (unlocks.json), same-day rows summed. size = tokens / tokens unlocked before that day (a stand-in for
//  circulating supply). Perp listed 30+ days before entry. One trade per coin at a time (an event inside an open trade is skipped).
// Trade: at the open of day E-k short $1 of the coin and buy $beta of BTC (beta = slope of coin on BTC daily returns over E-120..E-31,
//  clipped 0.5..2; 1 with under 60 days); close both at the open of day E+m. Stop: coin high >= 1.5x entry, cover at max(stop, open)x1.01,
//  BTC at that day's close (as research33). Costs per side: coin 0.05% fee + 0.1% slippage, BTC 0.05% + 0.02%. Funding on both legs.
// VARIANTS (6, no others): V1 -30..0 size>=1% | V2 -7..0 >=1% | V3 -30..+14 >=1% | V4 -30..+14 >=5% | V5 -30..+14, team+investor rows
//  alone >=1% | V6 -7..+14 >=1%.
// GATE (entries from 2021-01-01, exits before 2025-12-01), all required: 200+ trades; mean net > 0 in the older and the newer half; PF > 1.15;
//  t >= 2.5 clustered by entry week; mean above the 95th percentile of placebo means (same coins, same count, fake dates at least 45 days
//  from any real cliff unlock of that coin, 200 seeds); and the variant must beat that same placebo with doubled costs on both.
// HOLDOUT: entries from 2025-12-01, run once for at most two gate-passers (highest t). Pass: mean net > 0 at normal and doubled costs.
// Caveat that no test removes: schedules can be revised after the fact (DefiLlama shows today's version).
// Usage: node --max-old-space-size=8192 research51.mjs
import fs from 'node:fs';
import assert from 'node:assert';
const DAY=86400,T=d=>Date.parse(d)/1000,iso=t=>new Date(t*1000).toISOString().slice(0,10),CUT=T('2025-12-01'),FIRST=T('2021-01-01');
const M=JSON.parse(fs.readFileSync('klines-1d-all.json')),U=JSON.parse(fs.readFileSync('unlocks.json'));
const FR=JSON.parse(fs.readFileSync('funding-all.json'));
try{Object.assign(FR,JSON.parse(fs.readFileSync('funding-unlocks.json')))}catch{}
const K={};for(const s of new Set([...U.map(u=>u.sym),'BTCUSDT'])){const v=M[s];if(!v)continue;const k=v.k.slice(v.k.findIndex(x=>x[5]>0));K[s]={k,at:new Map(k.map((x,i)=>[x[0],i])),on:k[0]?.[0]}}
const cum={};for(const s of Object.keys(K)){const r=FR[s]||[],c=[0];for(const x of r)c.push(c.at(-1)+x[1]);cum[s]={t:r.map(x=>x[0]),c}}
const fsum=(s,a,b)=>{const q=cum[s];const ub=v=>{let lo=0,hi=q.t.length;while(lo<hi){const m=(lo+hi)>>1;q.t[m]<=v?lo=m+1:hi=m}return lo};return q.c[ub(b)]-q.c[ub(a)]};
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};
export function mulberry(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// same-day rows merged; size against what was unlocked before that day
export function events(u){const by=new Map();for(const e of u.events){const d=e.t-e.t%DAY,v=by.get(d)||{d,n:0,ti:0,before:e.before};v.n+=e.n;if(e.cat==='insiders'||e.cat==='privateSale')v.ti+=e.n;v.before=Math.min(v.before,e.before);by.set(d,v)}
 return[...by.values()].filter(v=>v.before>0).map(v=>({d:v.d,size:v.n/v.before,ti:v.ti/v.before})).sort((a,b)=>a.d-b.d)}
{const e=events({events:[{t:DAY+5,n:1,cat:'insiders',before:100},{t:DAY+9,n:2,cat:'airdrop',before:100},{t:0,n:5,cat:'airdrop',before:0}]});assert.deepEqual(e,[{d:DAY,size:0.03,ti:0.01}],'same day summed, first-ever unlock dropped')}
const V=[['V1 -30..0  >=1%',30,0,e=>e.size>=0.01],['V2 -7..0   >=1%',7,0,e=>e.size>=0.01],['V3 -30..+14 >=1%',30,14,e=>e.size>=0.01],['V4 -30..+14 >=5%',30,14,e=>e.size>=0.05],['V5 -30..+14 team/investor >=1%',30,14,e=>e.ti>=0.01],['V6 -7..+14 >=1%',7,14,e=>e.size>=0.01]];
function beta(s,d){const c=K[s],b=K.BTCUSDT,x=[],y=[];for(let t=d-120*DAY;t<=d-31*DAY;t+=DAY){const i=c.at.get(t),j=b.at.get(t);if(i>0&&j>0){y.push(c.k[i][4]/c.k[i-1][4]-1);x.push(b.k[j][4]/b.k[j-1][4]-1)}}
 if(x.length<60)return 1;const mx=mean(x),my=mean(y);let cv=0,vx=0;for(let k=0;k<x.length;k++){cv+=(x[k]-mx)*(y[k]-my);vx+=(x[k]-mx)**2}return Math.min(2,Math.max(0.5,cv/vx))}
// one trade; null when the coin or BTC has no candle for entry or exit
export function trade(s,d,k,m,mult=1){const c=K[s],b=K.BTCUSDT,t0=d-k*DAY,t1=d+m*DAY,i=c.at.get(t0),j=b.at.get(t0);
 if(i===undefined||j===undefined||t0-c.on<30*DAY)return null;const e=c.k[i][1],b0=b.k[j][1],stop=1.5*e;let xt=null,exC=null,exB=null,stopped=false;
 for(let q=i;q<c.k.length;q++){const [t,o,h]=c.k[q];if(t>=t1){xt=t;exC=o;break}if(h>=stop){xt=t;exC=Math.max(stop,o)*1.01;stopped=true;break}if(q===c.k.length-1&&t<t1){return null}}
 if(xt===null)return null;const bx=b.at.get(xt);if(bx===undefined)return null;exB=stopped?b.k[bx][4]:b.k[bx][1];const end=stopped?xt+DAY:xt,beta_=beta(s,d);
 const coin=-(exC/e-1)-2*mult*(0.0005+0.001)+fsum(s,t0,end),hedge=beta_*((exB/b0-1)-2*mult*(0.0005+0.0002)-fsum('BTCUSDT',t0,end));
 return{s,d,t0,xt:end,r:coin+hedge,stopped,beta:beta_}}
function book(k,m,pick,dates,mult=1){const out=[];for(const u of U){if(!K[u.sym])continue;let busy=0;for(const e of dates(u)){if(!pick(e))continue;const t0=e.d-k*DAY;if(t0<busy)continue;const tr=trade(u.sym,e.d,k,m,mult);if(!tr)continue;busy=tr.xt;out.push(tr)}}return out}
const real=u=>events(u);
// fake dates: same number per coin as its qualifying real events, anywhere in the coin's history but 45+ days from every real cliff
function fake(seed,pick){const r=mulberry(seed);return u=>{const ev=events(u),n=ev.filter(pick).length,c=K[u.sym];if(!n)return[];const days=c.k.map(x=>x[0]).filter(t=>!ev.some(e=>Math.abs(e.d-t)<45*DAY));
 const out=[];for(let q=0;q<n&&days.length;q++){const t=days.splice(Math.floor(r()*days.length),1)[0];out.push({d:t,size:1,ti:1})}return out.sort((a,b)=>a.d-b.d)}}
const week=t=>Math.floor((t-4*DAY)/(7*DAY));
function tWeek(a){const y=a.map(x=>x.r),m=mean(y),g=new Map();for(const x of a)g.set(week(x.t0),(g.get(week(x.t0))||0)+(x.r-m));let v=0;for(const s of g.values())v+=s*s;return m/(Math.sqrt(v)/a.length)}
const st=a=>a.length?`n=${a.length} win ${Math.round(100*a.filter(x=>x.r>0).length/a.length)}% mean ${(100*mean(a.map(x=>x.r))).toFixed(2)}% PF ${pf(a.map(x=>x.r)).toFixed(2)}`:'n=0';
const out=[],say=v=>{out.push(v);console.log(v)};
if(process.argv[1].endsWith('research51.mjs')){
 const have=U.filter(u=>K[u.sym]).length,noF=U.filter(u=>K[u.sym]&&!FR[u.sym]).map(u=>u.sym);
 say(`perps with a schedule: ${have}; without funding history (run fetch-unlock-funding first if any): ${noF.length?noF.join(' '):'none'}`);
 assert(!noF.length,'funding missing');
 const dev=a=>a.filter(x=>x.t0>=FIRST&&x.xt<=CUT),passers=[];
 for(const [name,k,m,pick] of V){const a=dev(book(k,m,pick,real)),a2=dev(book(k,m,pick,real,2));if(a.length<30){say(`${name.padEnd(32)} only ${a.length} trades`);continue}
  const ts=a.map(x=>x.t0).sort((p,q)=>p-q),mid=ts[ts.length>>1],older=a.filter(x=>x.t0<mid),newer=a.filter(x=>x.t0>=mid);
  const P=[],P2=[];for(let s=1;s<=200;s++){const f=dev(book(k,m,pick,fake(s,pick)));P.push(mean(f.map(x=>x.r)));if(s<=40)P2.push(mean(dev(book(k,m,pick,fake(s,pick),2)).map(x=>x.r)))}
  P.sort((p,q)=>p-q);P2.sort((p,q)=>p-q);const mu=mean(a.map(x=>x.r)),p95=P[Math.floor(0.95*P.length)],beat=P.filter(x=>x<mu).length/P.length,t=tWeek(a);
  const cond={trades:a.length>=200,older:mean(older.map(x=>x.r))>0,newer:mean(newer.map(x=>x.r))>0,pf:pf(a.map(x=>x.r))>1.15,t:t>=2.5,placebo:mu>p95,doubled:mean(a2.map(x=>x.r))>P2[Math.floor(0.95*P2.length)]};
  const ok=Object.values(cond).every(Boolean);if(ok)passers.push({name,k,m,pick,t});
  say(`${name.padEnd(32)} ${st(a)} | older ${st(older).split(' mean ')[1]} | newer ${st(newer).split(' mean ')[1]} | t ${t.toFixed(2)} | placebo mean ${(100*mean(P)).toFixed(2)}%, 95th pct ${(100*p95).toFixed(2)}%, real beats ${(100*beat).toFixed(0)}% of placebos | stopped ${Math.round(100*a.filter(x=>x.stopped).length/a.length)}% | ${ok?'GATE PASS':'fail: '+Object.entries(cond).filter(([,v])=>!v).map(([n])=>n).join(',')}`);
  const yr={};for(const x of a)(yr[new Date(x.t0*1000).getUTCFullYear()]??=[]).push(x);say(`   by year: ${Object.entries(yr).map(([y,q])=>`${y} ${(100*mean(q.map(x=>x.r))).toFixed(1)}% (${q.length})`).join(' | ')}`)}
 passers.sort((p,q)=>q.t-p.t);
 if(!passers.length)say('\nHOLDOUT: not opened (no variant cleared the gate).');
 for(const f of passers.slice(0,2)){const h=book(f.k,f.m,f.pick,real).filter(x=>x.t0>=CUT),h2=book(f.k,f.m,f.pick,real,2).filter(x=>x.t0>=CUT);
  say(`\nHOLDOUT ${f.name}: ${st(h)} | doubled costs ${st(h2)} => ${h.length&&mean(h.map(x=>x.r))>0&&mean(h2.map(x=>x.r))>0?'PASS (one year, low power)':'FAIL'}`)}
 fs.writeFileSync('research51-output.txt',out.join('\n'))}
