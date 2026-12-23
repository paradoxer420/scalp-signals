// research61: fade the weekend move of US stock contracts just before the real market reopens. PRE-REGISTERED 2026-12-23, before any return after entry was looked at.
// Idea: Binance's stock contracts trade all weekend while the stock market is shut. Since 16 May 2026 even their reference price only follows their own order book, so nothing outside holds them.
//  On Sunday 20:00 New York the overnight stock market opens and an outside price is back. If part of the weekend move was noise, it should come out then.
// Support read first: Wang and Liu, arXiv 2611.41257 (30 Nov 2026), Table 2: with stock and date effects taken out, 1% of weekend contract move goes with 0.592% (SE 0.166) of stock move by the Monday open.
//  That is about moves RELATIVE to other stocks, so the market-wide weekend move is not faded here. The paper has no trading test and no costs. It covers the same weekends (2 Feb to 23 Nov 2026), so a pass here is
//  the published effect surviving Binance costs, not independent proof. The first look at data was mechanics only (volume and reference price, weekend of 12-13 Dec 2026).
// Rule (New York time; T = reopening, normally Sunday 20:00):
//  names: ordinary US-listed companies (ADRs included), USDT contracts, $2M+ average daily contract volume over the 5 weekdays before the close, contract and stock both listed for those 5 days.
//   Left out: funds, leveraged and inverse products, anything not US-listed. Crypto-linked companies are reported apart (bitcoin trades all weekend, so their moves are informed).
//  move r = ln(average price of the 5 minutes ending T-15 / average price of the last 5 minutes before the Friday close, 20:00). Relative move s = r - that weekend's median r. Weekends with under 10 names are skipped.
//  |s| >= 1.5% (twice the 0.30% round trip divided by the 0.4 expected reversal): trade against s.
//  entry: average price takers got on the needed side from T-14 to T-5, so bid-ask gap is paid and the signal price is never the entry price. exit: the same on the other side from T+60 to T+69 (21:00).
//  costs: that bid-ask gap, plus 0.05% fee and 0.05% slippage a side (0.10% also shown), plus real funding. No stop: a stop may jump at the reopening; worst adverse move is reported instead.
//  V1 as above. V2 the same but signal and entry 2 hours earlier (before index futures reopen at 18:00), same exit. Two variants (total about 5,877). Nothing else will be tried on this data.
// Calendar: Monday holidays (25 May, 7 Sep) reopen Monday 20:00; Friday holidays (19 Jun, 3 Jul) close Thursday 20:00; 27 Nov closes 17:00.
// Main sample: weekends from 16 May 2026. Earlier weekends (reference price frozen at Friday's value) are reported apart.
// Order of work: 1 `count` (no returns): under 200 trades or under 25 weekends with trades = stop, the threshold is not lowered. 2 `older`: weekends to 30 Aug; needs mean above 0 and profit factor above 1, else stop.
//  3 `newer`: weekends from 5 Sep, opened once.
// PASS, all of: both halves mean > 0 and profit factor > 1; t (clustered by weekend) >= 2.5 on all; still above 0 at 0.10% slippage, without the best weekend, and without the best two names;
//  PLACEBO, the same rule on Saturday at the same clock times, when nothing reopens: Sunday minus Saturday mean positive in both halves and t >= 1.65 on all. If Saturday reverses as much, the result is not the reopening.
// Even a pass is UNPROVEN, paper only. If it fails: recorded, nothing published, no stop/target or other version is tried afterwards.
// Usage: node fetch61.mjs, then node research61.mjs count | older | newer | after
import fs from 'node:fs';
import assert from 'node:assert';
const mean=a=>a.reduce((p,q)=>p+q,0)/(a.length||1),med=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2:NaN},pct=(v,d=2)=>(100*v).toFixed(d)+'%';
const pf=a=>{let w=0,l=0;for(const x of a)x>0?w+=x:l-=x;return l?w/l:99};
// New York wall clock to UTC seconds, 2026 (summer time 8 Mar to 1 Nov)
export const ny=(d,h,m=0)=>Date.parse(d+'T00:00Z')/1000+h*3600+m*60+(d>='2026-03-08'&&d<'2026-11-01'?4:5)*3600;
const day=(d,k)=>new Date(Date.parse(d+'T00:00Z')+k*864e5).toISOString().slice(0,10);
{const f=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});for(const d of['2026-03-01','2026-03-08','2026-07-05','2026-10-25','2026-11-01','2026-12-13'])assert.equal(f.format(ny(d,20)*1000),'Sun 20:00',d)}
const MON=new Set(['2026-02-16','2026-05-25','2026-09-07']),FRI=new Set(['2026-04-03','2026-06-19','2026-07-03']),EARLY=new Set(['2026-11-27']);
export const weekends=(()=>{const a=[];for(let s='2026-02-01';s<='2026-12-20';s=day(s,7)){const fri=day(s,-2),cd=FRI.has(fri)?day(s,-3):fri,td=MON.has(day(s,1))?day(s,1):s;a.push({id:s,closeDay:cd,close:ny(cd,EARLY.has(fri)?17:20),sat:ny(day(s,-1),20),T:ny(td,20),sun:ny(s,20),longer:td!==s})}return a})();
// classes, fixed before the test. Names not listed here are ordinary companies.
const W=s=>new Set(s.split(' '));
const FUND=W('EWY EWJ QQQ SPY EWT IWM XLE EWZ XBI GDX SMH SOXX IGV ARTY LYTE KSTR DRAM BWET URNM EWZS EIDO IVV'),LEV=W('SOXL SOXS TZA TQQQ SQQQ TMF TBT KORU UVXY TSLL NVDL NVD AMDL DAMD ANDD ANUU RAM SKUU SKDD MVLL INTW SNXX MUU MSTU'),
 COIN=W('MSTR COIN CRCL BMNR MARA HUT IREN STRC BNC FWDI CYPH SECZ USDEX DJT HOOD AGPU BITO IBIT ZCSH');
export const klass=b=>FUND.has(b)?'fund':LEV.has(b)?'leveraged':COIN.has(b)?'crypto-linked':'company';
export const LISTED={SPCX:'2026-06-12',QNTX:'2026-06-04'}; // contracts that traded before the stock did
export const MINVOL=2e6,LIMIT=0.015;
// the 5 weekdays (UTC days) up to the close
export const five=w=>{const a=[];for(let k=0;a.length<5;k++){const d=day(w.closeDay,-k),n=new Date(d+'T00:00Z').getUTCDay();if(n>0&&n<6)a.push(d)}return a};
// average price of minutes [a, b): all trades, or only takers buying (side 1) or selling (side -1); rows [t,o,h,l,c,v,qv,n,takerV,takerQ]
export function vwap(R,a,b,side=0){let v=0,q=0;for(const k of R)if(k[0]>=a&&k[0]<b){v+=side>0?k[8]:side<0?k[5]-k[8]:k[5];q+=side>0?k[9]:side<0?k[6]-k[9]:k[6]}return v>0?q/v:NaN}
{const R=[[0,10,11,9,10,4,41,2,1,11],[60,10,11,9,10,2,20,2,2,20]];assert.equal(vwap(R,0,120),61/6);assert.equal(vwap(R,0,120,1),31/3);assert.equal(vwap(R,0,120,-1),10);assert(Number.isNaN(vwap(R,60,120,-1)))}
const last=(R,b)=>{let p=NaN;for(const k of R)if(k[0]>=b-1800&&k[0]<b&&k[7]>0)p=k[4];return p};
const price=(R,a,b)=>{const p=vwap(R,a,b);return p>0?p:last(R,b)};
// t with trades grouped by weekend
export const tw=a=>{const m=mean(a.map(x=>x.v)),g=new Map();for(const x of a)g.set(x.w,(g.get(x.w)||0)+x.v-m);let s=0;for(const x of g.values())s+=x*x;return m*a.length/Math.sqrt(s)};
assert(Math.abs(tw([{w:1,v:1},{w:2,v:2},{w:3,v:3}])-2*3/Math.sqrt(2))<1e-9);
if(process.argv[1]?.endsWith('research61.mjs')){
const mode=process.argv[2],M=JSON.parse(fs.readFileSync('k61/meta.json')),out=[],say=v=>{out.push(v);console.log(v)},MAIN=T=>T>=ny('2026-05-16',0),NEW=T=>T>=ny('2026-09-05',0);
const K={};for(const s of Object.keys(M.sym)){const f=`k61/${s}.json`;if(fs.existsSync(f))K[s]=JSON.parse(fs.readFileSync(f))}
const eligible=(w,cl)=>Object.entries(M.sym).filter(([s,z])=>klass(z.base)===cl&&M.ok[w.id]?.includes(s)&&K[s]?.[w.id]);
// events at clock time `at` (the moment 5 minutes after the entry window closes) with the exit window starting at `ex`
function events(w,win,at,ex,cl='company'){const base=eligible(w,'company').map(([s])=>({s,r:Math.log(price(K[s][w.id][win],at-1200,at-900)/price(K[s][w.id].A,w.close-300,w.close))})).filter(x=>Number.isFinite(x.r));
 if(base.length<10)return{n:base.length,a:[]};const m=med(base.map(x=>x.r));
 const set=cl==='company'?base:eligible(w,cl).map(([s])=>({s,r:Math.log(price(K[s][w.id][win],at-1200,at-900)/price(K[s][w.id].A,w.close-300,w.close))})).filter(x=>Number.isFinite(x.r));
 return{n:set.length,m,a:set.map(x=>({...x,w:w.id,T:w.T,at,ex,win,rel:x.r-m}))}}
const RUN={V1:w=>['C',w.T,w.T+3600],V2:w=>['C',w.T-7200,w.T+3600],'Saturday, V1 clock':w=>['B',w.sat,w.sat+3600],'Saturday, V2 clock':w=>['B',w.sat-7200,w.sat+3600]};
const all=(v,ok,cl)=>weekends.filter(w=>ok(w.T)).flatMap(w=>events(w,...RUN[v](w),cl).a);
// one trade: against the relative move, taker prices both ways, fee, slippage, funding
function trade(x,slip){const R=K[x.s][x.w][x.win],g=x.rel>0?-1:1,e=vwap(R,x.at-840,x.at-240,g);if(!(e>0))return null;let q=NaN,b=x.ex+600;for(;!(q>0)&&b<=x.ex+1800;b+=300)q=vwap(R,x.ex,b,-g);if(!(q>0))q=last(R,x.ex+1800)*(1-g*0.002);
 let f=0;for(const [t,v] of M.fund[x.s]||[])if(t>x.at-300&&t<=x.ex+300)f+=v;let bad=0;for(const k of R)if(k[0]>=x.at-240&&k[0]<x.ex)bad=Math.min(bad,g>0?k[3]/e-1:1-k[2]/e);
 return{...x,g,e,q,gross:g*(q/e-1),v:g*(q/e-1)-0.001-2*slip-g*f,bad}}
const trades=(v,ok,cl,slip=0.0005)=>all(v,ok,cl).filter(x=>Math.abs(x.rel)>=LIMIT).map(x=>trade(x,slip)).filter(Boolean);
const line=(n,a)=>{const v=a.map(x=>x.v);say(`   ${n.padEnd(34)} n ${String(a.length).padStart(4)} on ${String(new Set(a.map(x=>x.w)).size).padStart(2)} weekends  win ${pct(v.filter(z=>z>0).length/(v.length||1),0).padStart(4)}  before costs ${pct(mean(a.map(x=>x.gross))).padStart(7)}  net ${pct(mean(v)).padStart(7)}  PF ${pf(v).toFixed(2)}  t ${new Set(a.map(x=>x.w)).size>2?tw(a).toFixed(2):'-'}`);return{n:a.length,m:mean(v),pf:pf(v),t:tw(a)}};
if(mode==='count'){say('Step 1: counts only, no returns after entry');
 for(const w of weekends.filter(w=>MAIN(w.T))){const c=Object.keys(RUN).map(v=>{const z=events(w,...RUN[v](w));return z.a.filter(x=>Math.abs(x.rel)>=LIMIT).length});const z=events(w,...RUN.V1(w));say(`   ${w.id}${w.longer?' (Mon)':'      '} companies ${String(z.n).padStart(3)}  median move ${z.m===undefined?'   -':pct(z.m).padStart(7)}  |relative move| 1.5%+: V1 ${String(c[0]).padStart(2)}  V2 ${String(c[1]).padStart(2)}  Saturday ${String(c[2]).padStart(2)} / ${String(c[3]).padStart(2)}`)}
 for(const v of Object.keys(RUN)){const a=all(v,MAIN).filter(x=>Math.abs(x.rel)>=LIMIT);say(`${v}: ${a.length} trades on ${new Set(a.map(x=>x.w)).size} weekends (to 30 Aug ${a.filter(x=>!NEW(x.T)).length}, from 5 Sep ${a.filter(x=>NEW(x.T)).length}), names ${new Set(a.map(x=>x.s)).size}, middle size ${pct(med(a.map(x=>Math.abs(x.rel))))}`)}
 say('Moves above 20% (split or news?): '+(all('V1',()=>true).filter(x=>Math.abs(x.r)>0.2).map(x=>`${x.s} ${x.w} ${pct(x.r,0)}`).join(', ')||'none'));
 say('When does trading wake up? Contract volume a minute, 5 minutes after against 15 minutes before 20:00, all companies: '+weekends.filter(w=>MAIN(w.T)&&(w.longer||w.id>='2026-12-01')).map(w=>{const f=(win,t)=>{let p=0,q=0;for(const [s] of eligible(w,'company'))for(const k of K[s][w.id][win]||[]){if(k[0]>=t-900&&k[0]<t)p+=k[6]/15;if(k[0]>=t&&k[0]<t+300)q+=k[6]/5}return(q/p).toFixed(1)+'x'};return`${w.id} ${w.longer?'Sunday '+f('S',w.sun)+', Monday '+f('C',w.T):f('C',w.T)}`}).join('; '))}
if(mode==='older'||mode==='newer'){const inHalf=T=>MAIN(T)&&(mode==='newer')===NEW(T);say(mode==='older'?'Step 2: weekends 16 May to 30 Aug 2026':'Step 3: weekends 5 Sep to 20 Dec 2026, opened once');
 for(const v of['V1','V2']){const a=trades(v,inHalf),p=trades('Saturday, '+v+' clock',inHalf);const z=line(v,a);line('  Saturday, same clock',p);line('  0.10% slippage',trades(v,inHalf,'company',0.001));say(`   ${v} ${z.m>0&&z.pf>1?'is above 0':'FAILS this step'}`)}}
// Step 4, written before steps 2 and 3 were run: everything the pass rule needs on both halves, then descriptions that decide nothing
if(mode==='after'){if(process.env.DUMP)fs.writeFileSync(process.env.DUMP,JSON.stringify(trades('V1',MAIN)));const slope=v=>{const by=new Map();for(const x of all(v,MAIN)){const R=K[x.s][x.w][x.win],p=vwap(R,x.at-840,x.at-240),q=vwap(R,x.ex,x.ex+600);if(!(p>0&&q>0))continue;const g=by.get(x.w)||[];g.push([x.rel,q/p-1]);by.set(x.w,g)}
  let xy=0,xx=0;const S=[];for(const g of by.values()){const a=mean(g.map(z=>z[0])),b=mean(g.map(z=>z[1]));let u=0,z2=0;for(const [p,q] of g){u+=(p-a)*(q-b);z2+=(p-a)**2}xy+=u;xx+=z2;S.push([u,z2])}const b=xy/xx;return{b,se:Math.sqrt(S.reduce((p,[u,z])=>p+(u-b*z)**2,0))/xx}};
 for(const v of['V1','V2']){say(`\n${v}, all weekends from 16 May 2026`);const a=trades(v,MAIN),sat=trades('Saturday, '+v+' clock',MAIN),z=line(v,a),o=line('  to 30 Aug',a.filter(x=>!NEW(x.T))),n=line('  from 5 Sep',a.filter(x=>NEW(x.T))),h=line('  0.10% slippage',trades(v,MAIN,'company',0.001));
  const sum=(k,z)=>{const m=new Map();for(const x of z)m.set(x[k],(m.get(x[k])||0)+x.v);return[...m].sort((p,q)=>q[1]-p[1])},bw=sum('w',a)[0][0],bn=sum('s',a).slice(0,2).map(x=>x[0]);const w1=line('  without the best weekend '+bw,a.filter(x=>x.w!==bw)),w2=line('  without '+bn.join(', '),a.filter(x=>!bn.includes(x.s)));
  line("  after the paper's data (29 Nov on)",a.filter(x=>x.w>='2026-11-29'));line('  Saturday, same clock',sat);const diff=(p,q)=>{const m1=mean(p.map(x=>x.v)),m2=mean(q.map(x=>x.v)),g=new Map();for(const x of p)g.set(x.w,(g.get(x.w)||0)+(x.v-m1)/p.length);for(const x of q)g.set(x.w,(g.get(x.w)||0)-(x.v-m2)/q.length);let s=0;for(const x of g.values())s+=x*x;return{d:m1-m2,t:(m1-m2)/Math.sqrt(s)}};
  const d=diff(a,sat),d1=diff(a.filter(x=>!NEW(x.T)),sat.filter(x=>!NEW(x.T))),d2=diff(a.filter(x=>NEW(x.T)),sat.filter(x=>NEW(x.T)));say(`   Sunday minus Saturday: ${pct(d.d)} t ${d.t.toFixed(2)}; halves ${pct(d1.d)}, ${pct(d2.d)}`);
  const ok={count:a.length>=200&&new Set(a.map(x=>x.w)).size>=25,older:o.m>0&&o.pf>1,newer:n.m>0&&n.pf>1,t:z.t>=2.5,slippage:h.m>0,bestWeekend:w1.m>0,bestNames:w2.m>0,placebo:d1.d>0&&d2.d>0&&d.t>=1.65};say(`   ${Object.values(ok).every(Boolean)?'PASSES':'FAILS: '+Object.keys(ok).filter(k=>!ok[k]).join(', ')}`);
  const ws=[...new Set(a.map(x=>x.w))].map(w=>mean(a.filter(x=>x.w===w).map(x=>x.v)));say('Descriptions, deciding nothing:');say(`   one equal basket a weekend: average ${pct(mean(ws))}, ${ws.filter(x=>x>0).length} of ${ws.length} weekends up, t ${(mean(ws)/Math.sqrt(ws.reduce((p,x)=>p+(x-mean(ws))**2,0)/(ws.length-1)/ws.length)).toFixed(2)}`);
  const b=slope(v),bs=slope('Saturday, '+v+' clock');say(`   move after entry per 1% of relative weekend move, all companies: ${b.b.toFixed(3)} (error ${b.se.toFixed(3)}); Saturday ${bs.b.toFixed(3)} (${bs.se.toFixed(3)})`);
  line('  buy the fallers',a.filter(x=>x.g>0));line('  sell the risers',a.filter(x=>x.g<0));for(const [p,q] of[[.015,.02],[.02,.03],[.03,.05],[.05,9]])line(`  relative move ${pct(p,1)} to ${q>1?'any':pct(q,1)}`,a.filter(x=>Math.abs(x.rel)>=p&&Math.abs(x.rel)<q));
  const vq=a.map(x=>{const R=K[x.s][x.w].A;return R.reduce((p,k)=>p+k[6],0)}),c=[...vq].sort((p,q)=>p-q),c1=c[c.length/3|0],c2=c[2*c.length/3|0];line('  least traded third',a.filter((x,i)=>vq[i]<c1));line('  middle third',a.filter((x,i)=>vq[i]>=c1&&vq[i]<c2));line('  most traded third',a.filter((x,i)=>vq[i]>=c2));
  for(const m of['05','06','07','08','09','10','11','12'])line('  2026-'+m,a.filter(x=>x.w.slice(5,7)===m));
  const bad=a.map(x=>x.bad).sort((p,q)=>p-q);say(`   worst move against the trade before the exit: middle ${pct(med(bad))}, 1 in 20 ${pct(bad[bad.length*.05|0])}, 1 in 100 ${pct(bad[bad.length*.01|0])}, worst ${pct(bad[0])}`);
  const gap=(x,f,t)=>{const R=K[x.s][x.w][x.win],p=vwap(R,f,t,1),q=vwap(R,f,t,-1);return p&&q?p/q-1:NaN};say(`   takers' buy against sell price (rough bid-ask gap), middle: at entry ${pct(med(a.map(x=>gap(x,x.at-840,x.at-240)).filter(Number.isFinite)),3)}, at exit ${pct(med(a.map(x=>gap(x,x.ex,x.ex+600)).filter(Number.isFinite)),3)}`);
  const at=(x,t,five)=>{let p=NaN;for(const k of K[x.s][x.w][five?'D':x.win]){if(k[0]<t&&k[7]>0)p=k[4]}return p};say('   average move in favour of the trade from the average entry-window price, before costs: '+[['at 20:00',0],['1 min',60],['5',300],['10',600],['30',1800],['60',3600],['120',7200],['04:05',8*3600+300],['09:35',13.5*3600+300],['16:00',20*3600]].map(([n,s])=>`${n} ${pct(mean(a.map(x=>x.g*(at(x,x.T+s,s>7200)/vwap(K[x.s][x.w][x.win],x.at-840,x.at-240)-1)).filter(Number.isFinite)))}`).join(', '));
  for(const cl of['crypto-linked','fund','leveraged'])line('  '+cl+' (not in the verdict)',trades(v,MAIN,cl));line('  before 16 May, frozen reference',trades(v,T=>!MAIN(T)))}}
if(out.length)fs.writeFileSync(`research61-${mode}-output.txt`,out.join('\n')+'\n')}
