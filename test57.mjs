// test57: the phone widget's copy of the bounce rule gives the page's own answer (books.js + bookState in index.html), candle by candle.
import assert from 'node:assert';import fs from 'node:fs';import './books.js';
if(!fs.existsSync('widget-signals/widget.js')){console.log('test57 skipped: no widget folder');process.exit(0)}
const w=fs.readFileSync('widget-signals/widget.js','utf8'),part=w.slice(w.indexOf('// RULE START'),w.indexOf('// RULE END'));
const {ruleState,kindOf,maxLev,stopAt}=new Function('const HOUR=3600000;'+part+w.slice(w.indexOf('const buyAt'),w.indexOf('widget = {'))+';return{ruleState,kindOf,maxLev,stopAt}')();
const h=fs.readFileSync('index.html','utf8'),bookState=new Function(h.slice(h.indexOf('const asBars='),h.indexOf('function settleBook'))+';return bookState')();
const count={fire:0,open:0,half:0,trend:0,none:0};
// real hourly candles: every hour a signal fires and the 3 after it, plus every 97th hour
const H1=JSON.parse(fs.readFileSync('klines-1h-long.json')),busy=['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','LINKUSDT','AVAXUSDT'].filter(s=>H1[s]);
for(const s of busy){const R=H1[s].slice(-6000).map(k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]})),x=BOOKS.prep(R.map(k=>[k.t,k.o,k.h,k.l,k.c,k.v])),ends=new Set();
 for(let i=300;i<R.length-5;i++){if(BOOKS.pick(x,i)==='fire')for(let d=2;d<6;d++)ends.add(i+d);if(i%97===0)ends.add(i)}
 for(const end of ends){const X=R.slice(end-280,end),log=[],a=bookState(X,log),b=ruleState(X.map(k=>[k.t*1000,k.o,k.h,k.l,k.c])),q=log.at(-1),hour=X.at(-1).t;count[b.k]++;
  let want=a.fresh?(q.done?'none':'fire'):a.half?'half':a.open?'open':'none';
  if(!a.fresh&&q&&q.t0===hour-3600&&!q.done){const v=X.at(-2),z=(X.at(-1).o-q.e)/(q.e-q.sl);if(v.l>q.sl&&v.h<=q.tp&&z<=0.25&&z>=-0.5)want='fire'}
  assert.equal(b.k==='trend'?'none':b.k,want,`${s} ${end}`);
  if(b.k==='fire'){assert(Math.abs(b.e-q.e)+Math.abs(b.sl-q.sl)+Math.abs(b.tp-q.tp)<1e-9*q.e);assert.equal(b.t0,q.t0*1000)}}}
// the planned stop of a halfway coin is the rule's own stop
{const R=H1.SOLUSDT.slice(-400),x=BOOKS.prep(R),i=R.length-1,e=R[i][4]*1.002;assert(Math.abs(stopAt(e,Math.min(...x.l.slice(-5)),x.atr[i])-BOOKS.stopFor(x,i,1,e))<1e-9*e)}
assert(count.fire>=10&&count.half>=10&&count.open>=50,JSON.stringify(count));
// what the widget shows for a signal: in time, too late, stopped, ran ahead, and the highest leverage of a wide stop, as on the page
const r={s:'SOL',k:'fire',t0:0,e:100,sl:98,tp:104,now:100},H=3600000;
assert.equal(kindOf(r,1)[0],'enter');assert.equal(kindOf(r,2*H)[0],'none');assert.equal(kindOf({...r,now:98},1)[0],'none');assert.equal(kindOf({...r,hit:true},1)[0],'none');
assert.equal(kindOf({...r,now:101},1)[1],'ran ahead');assert.equal(kindOf({...r,now:100.39},1)[0],'enter');assert.equal(kindOf({...r,now:100.41},1)[1],'ran ahead'); // under 1.5 reward for 1 risk
assert.equal(kindOf({...r,now:98.8},1)[1],'near its stop');assert.equal(kindOf({...r,sl:95,tp:110},1)[0],'enter');
const pageLev=new Function(h.slice(h.indexOf('const maxLev='),h.indexOf('const hm='))+';return maxLev')();
for(const s of ['SOL','BTC'])for(const sl of [99,98,94,88,68])assert.equal(maxLev({...r,s,sl},1),pageLev((100-sl)/100,s+'USDT'));assert.equal(maxLev({...r,sl:94},1),7);
console.log('test57 ok',JSON.stringify(count));
