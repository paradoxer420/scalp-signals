// "Weekend reopening" (research61, V1). Binance's US stock contracts trade all weekend while the stock market is shut; what moved more than the others is faded just before an outside price returns.
// The page AND test61.mjs load this file. Times are New York time, T = reopening: Sunday 20:00, Monday 20:00 after a Monday holiday. Clock values are in seconds.
// Candle rows are Binance klines: [open ms, open, high, low, close, volume, close ms, quote volume, trades, taker buy volume, taker buy quote].
(()=>{
const LIMIT=0.015,MINVOL=2e6,COST=0.002; // 0.05% fee and 0.05% slippage a side, as tested
// Ordinary US-listed companies, sorted by hand on 2026-12-23 before the test. Funds, 2x products, crypto companies and any newer ticker are left alone: a new 2x fund would look like a stock.
const NAMES='AAOI AAPL ABBV ACN ADBE AKAM ALAB AMAT AMC AMD AMGN AMZN ANET ANT APLD APP ARM ASML ASTS AVGO AXTI BABA BAC BBX BE BOT BRKB BSP BX CAT CBRS CCJ CEG CIEN COHR COST CRDO CRM CRML CRWD CRWV CSCO CVNA DDOG DELL DIS DKNG EBAY EQT ETN FLEX FLNC FRHC FTNT GEV GLW GME GOOGL GPRO GS GTLB HD HIMS HPE IBKR IBM INTC IONQ JNJ JPM KLAC KO LITE LLY LRCX MCD MDB MDT MELI META MP MRK MRNA MRVL MSFT MU NBIS NET NFLX NIO NKE NOK NOW NU NVDA NVO OKLO ONDS ORCL OXY PANW PATH PAYP PDD PENG PFE PLTR PYPL QCOM QNTX RBLX RDDT RDW RIVN RKLB RUM SHAZ SHOP SKHY SMCI SMR SNDK SNOW SNPS SOFI SONY SPCX STM STXX TEAM TEM TER TSLA TSM TTWO TWST TXN UBER UNH USAR V VKTX VRT VST WDC WEN WMT XOM ZM ZS'.split(' ').map(s=>s+'USDT');
// NYSE holidays and 13:00 closings (nyse.com, read 2026-12-23). Late trading ends at 17:00 on those early days. After LAST the calendar is not known here, so there are no signals.
const OFF=new Set('2026-05-25 2026-06-19 2026-07-03 2026-09-07 2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24'.split(' ')),EARLY=new Set(['2026-11-27','2026-12-24','2027-11-26']),LAST='2027-12-26';
const add=(d,k)=>new Date(Date.parse(d+'T00:00Z')+k*864e5).toISOString().slice(0,10),wd=d=>new Date(d+'T00:00Z').getUTCDay(),shut=d=>OFF.has(d)||wd(d)%6===0;
const F=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
// New York wall clock to seconds, whatever the phone's own time zone
const ny=(d,h)=>{const u=Date.parse(d+'T00:00Z')/1000+h*3600,p=Object.fromEntries(F.formatToParts((u+5*3600)*1000).map(x=>[x.type,+x.value]));return 2*u+5*3600-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)/1000};
// the weekend around Sunday s: last price before the stock market shuts, reopening, and the 5 weekdays whose volume counts
function weekend(s){let c=add(s,-2),n=add(s,1);while(shut(c))c=add(c,-1);while(shut(n))n=add(n,1);const days=[];for(let d=c;days.length<5;d=add(d,-1))if(wd(d)%6)days.push(d);return{id:s,close:ny(c,EARLY.has(c)?17:20),T:ny(add(n,-1),20),days}}
// the weekend being traded, or the next one; null when the calendar has run out
function current(now){let s=new Date((now-2*86400)*1000).toISOString().slice(0,10);while(wd(s))s=add(s,1);let w=weekend(s);if(now>=w.T+4200)w=weekend(s=add(s,7));return s>LAST?null:w}
// wait, soon (from 3 hours before), enter (19:45 to 19:56), hold, close (21:00 to 21:10)
const phase=(w,now)=>{const m=(now-w.T)/60;return m<-180?'wait':m<-15?'soon':m<-4?'enter':m<60?'hold':m<70?'close':'done'};
// average price of candles opening in [a, b): all trades, or only takers buying (side 1) or selling (side -1)
function vwap(R,a,b,side=0){let v=0,q=0;for(const k of R)if(k[0]>=a*1000&&k[0]<b*1000){v+=side>0?+k[9]:side<0?k[5]-k[9]:+k[5];q+=side>0?+k[10]:side<0?k[7]-k[10]:+k[7]}return v>0?q/v:NaN}
// average of the 5 minutes before b, or the last traded price if nobody traded then
const price=(R,b)=>{const p=vwap(R,b-300,b);if(p>0)return p;let l=NaN;for(const k of R)if(k[0]>=(b-1800)*1000&&k[0]<b*1000&&+k[8]>0)l=+k[4];return l};
// enough volume, and listed before the first of the 5 days
const eligible=(D,days)=>{const v=new Map(D.map(k=>[new Date(k[0]).toISOString().slice(0,10),+k[7]]));return D.length>0&&new Date(D[0][0]).toISOString().slice(0,10)<days[4]&&days.reduce((p,d)=>p+(v.get(d)||0),0)/5>=MINVOL};
// {symbol: [price at the close, price now]} -> trades against everything that moved 1.5% more or less than the middle one. Under 10 names there is no middle to trust.
function picks(P){const r=Object.entries(P).map(([s,[a,b]])=>({s,r:Math.log(b/a)})).filter(x=>Number.isFinite(x.r));if(r.length<10)return[];
 const z=r.map(x=>x.r).sort((a,b)=>a-b),n=z.length,m=n%2?z[n>>1]:(z[n/2-1]+z[n/2])/2;return r.map(x=>({s:x.s,rel:x.r-m,g:x.r>m?-1:1})).filter(x=>Math.abs(x.rel)>=LIMIT).sort((a,b)=>Math.abs(b.rel)-Math.abs(a.rel))}
// what a taker got: in from 19:46 to 19:55, out from 21:00 to 21:09, after costs and funding ([[seconds, rate]]). null = nobody traded on that side, no fill.
function result(R,T,g,fund){const e=vwap(R,T-840,T-240,g);if(!(e>0))return null;let q=NaN;for(let b=T+4200;!(q>0)&&b<=T+5400;b+=300)q=vwap(R,T+3600,b,-g);
 if(!(q>0)){for(const k of R)if(k[0]>=(T+3600)*1000&&k[0]<(T+5400)*1000&&+k[8]>0)q=+k[4];q=(q>0?q:e)*(1-g*0.002)}
 let f=0;for(const [t,v] of fund)if(t>T-300&&t<=T+3900)f+=v;return{e,q,v:g*(q/e-1)-COST-g*f}}
const pool=async(a,n,f)=>{let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<a.length)await f(a[i++])}))};
// One step of work for weekend w at time `now`. J(url part) fetches JSON and throws {status} on an error; c is this weekend's saved state and keeps what is already loaded, so a failed step continues where it stopped.
//  c.ok names that count, c.p0 their price at the close, c.list the trades (c.final once it is the 19:45 list), c.res the results
async function step(w,now,J,c){if(c.res)return c;const m1=(s,a,b)=>J(`klines?symbol=${s}&interval=1m&startTime=${a*1000}&endTime=${b*1000-1}&limit=${Math.ceil((b-a)/60)+1}`);
 c.vol??={};await pool(NAMES.filter(s=>c.vol[s]===undefined),8,async s=>{try{c.vol[s]=eligible(await J(`klines?symbol=${s}&interval=1d&startTime=${Date.parse(add(w.days[4],-3)+'T00:00Z')}&endTime=${Date.parse(w.days[0]+'T00:00Z')+864e5-1}&limit=15`),w.days)}catch(e){if(e.status!==400)throw e;c.vol[s]=false}});
 c.ok=NAMES.filter(s=>c.vol[s]);c.p0??={};await pool(c.ok.filter(s=>!(s in c.p0)),8,async s=>{c.p0[s]=price(await m1(s,w.close-2100,w.close),w.close)});
 if(!c.final){const b=Math.min(Math.floor(now/60)*60,w.T-900),P={};await pool(c.ok,8,async s=>{P[s]=[c.p0[s],price(await m1(s,b-2100,b),b)]});c.list=picks(P);c.at=b;c.final=b===w.T-900}
 if(now>=w.T+4200&&!c.res){const res=[];await pool(c.list,6,async x=>{const [R,f]=await Promise.all([m1(x.s,w.T-900,w.T+5400),J(`fundingRate?symbol=${x.s}&startTime=${(w.T-300)*1000}&endTime=${(w.T+3900)*1000}&limit=10`)]),z=result(R,w.T,x.g,f.map(y=>[Math.round(y.fundingTime/1000),+y.fundingRate]));if(z)res.push({...x,...z})});c.res=res.sort((a,b)=>a.s<b.s?-1:1);delete c.vol;delete c.p0}
 return c}
globalThis.WEEKEND={NAMES,LAST,add,weekend,current,phase,picks,price,result,eligible,step}})();
