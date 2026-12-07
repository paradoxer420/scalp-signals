// test40: the setups and order handling in brooks.js on made-up candles.
import assert from 'node:assert';
import './brooks.js';
const B=globalThis.BROOKS,k=(o,h,l,c)=>({o,h,l,c});
const stamp=C=>C.map((x,i)=>({...x,t:i*3600}));
// 60 rising bars, swing high, pullback, one failed try (high 1), then a strong pause bar: the high 2 signal
const up=Array.from({length:60},(_,i)=>k(100+i,101.5+i,99.5+i,101+i));
const pull=[k(160,160,157,157.5),k(157.5,158,155,155.5),k(155.5,159,155.4,158),k(157,158.8,156.5,158.6)];
let C=stamp([...up,...pull]),x=B.prep(C),i=C.length-1;
const s=B.second(C,i,1,x);
assert(s&&Math.abs(s.trig-158.8*1.0002)<1e-9&&Math.abs(s.sl-155*0.9998)<1e-9,'high 2: buy above the signal bar, stop under the pullback');
assert(Math.abs(s.tp-(s.trig+2*(s.trig-s.sl)))<1e-9,'target is twice the risk');
assert.equal(B.second(C,i,-1,x),null,'no short from a bull signal bar');
assert.equal(B.second(C.slice(0,-1),i-1,1,x),null,'the high 1 bar itself is not a signal');
// order handling
const go=(...more)=>B.walk(stamp([...C,...more]),i,s);
assert.equal(go().state,'pending');
assert.equal(go(k(158,158.8,157,158)).state,'nofill','must trade through the trigger');
assert.equal(go(k(158,160,154,159)).state,'sl','entry bar reaching the stop counts as stopped');
assert.equal(go(k(158,170,158,169)).state,'open','no target on the entry bar');
const won=go(k(158,160,158,159.5),k(159.5,170,159,169));
assert(won.state==='tp'&&won.ex===s.tp&&Math.abs(won.entry-s.trig)<1e-9);
assert.equal(go(k(160,161,159,160)).entry,160,'a gap over the trigger fills at the open');
assert.equal(go(...Array.from({length:25},()=>k(159,160,158.5,159))).state,'time','out after 24 bars');
// fade: sideways box 90-103, a close above it, then two strong bear bars back
const side=Array.from({length:140},(_,j)=>j%2?k(99,103,98.5,101):k(101,101.5,90,99));
const brk=[k(101,105,101,104.5),k(104.5,104.6,102,102.2),k(102.2,103.4,102,103),k(103,103.2,101.8,102)];
C=stamp([...side,...brk]);x=B.prep(C);i=C.length-1;
const f=B.fade(C,i,-1,x);
assert(f&&Math.abs(f.trig-101.8*0.9998)<1e-9&&Math.abs(f.sl-105*1.0002)<1e-9&&f.tp===96.5,'fade: sell under the 2nd bear bar, stop over the breakout, target the box middle');
console.log('PASS: brooks setups and orders');

// the page's replay and settlement must agree with research40 on real 4h candles (coins that stayed in the top 30)
import fs from 'node:fs';
const {run,to4h,bnet}=await import('./research40.mjs'),{series}=await import('./research38.mjs'),{dayTrend}=await import('./research37.mjs'),{gross}=await import('./research35.mjs');
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const page=new Function('ema',cut('const trendState=','function scalpRun')+cut('function brooksState','// end of price-action logic')+';return{brooksState,settle4h}')((await import('./research35.mjs')).ema);
const S=series(Date.now()/1000),D=JSON.parse(fs.readFileSync('klines-1d-all.json'));
let seen=0,same=0,settled=0;
for(const sym of['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','BNBUSDT']){
 const C=to4h(S[sym].map(k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]}))),D1=D[sym].k.map(k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]})),trend=dayTrend(D[sym].k);
 const T=run(sym,C,14400,(C,i,x)=>{const g=trend(C[i].t+14400);return g?B.second(C,i,g,x):null},68,false).T;
 for(const t of T){const n=C.findIndex(k=>k.t===t.t0);if(n<600||n>C.length-40)continue;seen++;
  const o=page.brooksState(C.slice(n-499,n+1),D1.filter(k=>k.t<=C[n].t)).order;
  if(!o||o.g!==t.g)continue;same++;
  const x={d:o.g,t0:o.t0,entry:o.trig,sl:o.sl,tp:o.tp,st:'open'};page.settle4h(x,C.slice(n-100,n+40),0.0005);
  assert(x.st!=='open'&&x.st!=='gone',sym+' not settled');
  const want=100*(gross(t)-0.001-(t.maker?0.0002:0.001)-(t.stopped?0.001:0));assert(Math.abs(x.pnl-want)<1e-6,sym+' '+x.pnl+' vs '+want);settled++}}
console.log('page vs research: tested trades '+seen+', page gave the same order '+same+', settled the same '+settled);
assert(seen>200&&same/seen>0.98);
console.log('PASS: page matches research40');
