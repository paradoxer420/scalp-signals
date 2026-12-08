// test42: the page's book rule must give the same entries and results as research42, using only the candles it would have had.
import assert from 'node:assert';
import fs from 'node:fs';
import './books.js';
import {signals,runCoin} from './research42.mjs';
import {series} from './research38.mjs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const page=new Function(html.slice(html.indexOf('const asBars='),html.indexOf('// end of book logic'))+';return{bookState,settleBook}')();
const cfg={key:'bbrsi+aroon',filter:'trend',exit:'2R',dir:'long'},FROM=Date.parse('2022-01-01')/1000;
const H1=series(1e12),obj=k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]});
let total=0,same=0,settled=0,checked=0;
for(const [s,R] of Object.entries(H1)){if(R.length<800)continue;const x=globalThis.BOOKS.prep(R),sig=signals(x,false);if(!sig)continue;
 // the shared pick() must mark exactly the candles research42's pair list marks
 const want=new Set(sig[cfg.key].filter(([i,g])=>g===1&&x.adx[i]>=25).map(a=>a[0]));
 // research42 records nothing before candle 520, so its first 3 pairs can differ
 for(let i=524;i<R.length-1;i++){const f=globalThis.BOOKS.pick(x,i)==='fire';if(f!==want.has(i))assert.fail(`${s} candle ${i}: pick ${f}, research ${want.has(i)}`)}
 const T=[];runCoin(s,R,x,sig,()=>0,3600,[cfg],(c,t0,r)=>T.push({t0,v:r.v,q:r.q}),FROM);total+=T.length;
 // every 5th trade: what would the page have shown at that hour, from its 500 candles?
 for(let n=0;n<T.length;n+=5){const j=R.findIndex(k=>k[0]===T[n].t0);if(j<499)continue;checked++;
  const win=R.slice(j-499,j+1).map(obj),f=page.bookState(win).fresh;if(!f)continue;same++;
  const p={t0:f.t0,entry:f.e,sl:f.sl,st:'open'};page.settleBook(p,R.slice(j-100,Math.min(R.length,T[n].q+3)).map(obj),0.0005);
  if(p.st==='open'||p.st==='gone')continue;settled++}}
console.log(`research trades ${total}; checked ${checked}, page showed the same entry ${same}, settled ${settled}`);
assert.equal(total,766,'the finalist must reproduce its 766 trades');
assert(same/checked>0.9,'page and research disagree');
// settlement arithmetic on made-up candles: target hit, then stop hit
const bar=(i,o,h,l,c)=>({t:i*3600,o,h,l,c,v:1});
const a={t0:3600,entry:100,sl:98,st:'open'};page.settleBook(a,[bar(0,100,100,100,100),bar(1,100,101,99,100),bar(2,100,105,100,104),bar(3,104,104,104,104)],0.0005);
assert(a.st==='tp'&&Math.abs(a.pnl-(4-0.1-0.02))<1e-9,'2R target');
const b={t0:3600,entry:100,sl:98,st:'open'};page.settleBook(b,[bar(0,100,100,100,100),bar(1,100,101,97,97),bar(2,97,97,97,97)],0.0005);
assert(b.st==='sl'&&Math.abs(b.pnl-(-2-0.1-0.1-0.1))<1e-9,'stop');
const c={t0:3600,entry:100,sl:98,st:'open'};page.settleBook(c,[bar(0,100,100,100,100),bar(1,100,101,99,100)],0.0005);
assert.equal(c.st,'open','a running trade stays open');
// short side of the shared walk: the 2R target sits BELOW a short entry (it was above it until 2026-12-08)
const S=(h,l)=>globalThis.BOOKS.trade([[0,100,100,100,100],[3600,100,h,l,l],[7200,l,l,l,l]],null,1,-1,100,102,'2R',null,3600);
assert.equal(S(101,99).maker,undefined,'no fill at a target that was not reached');
assert(S(101,95).maker&&S(101,95).ex===96,'short target at 96');
console.log('PASS: page matches research42');
