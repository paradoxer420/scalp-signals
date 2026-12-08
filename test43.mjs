// test43: the page's whale rule must give the same entries as research43, using only the 500 hours it would have had.
// Needs metrics-1h.jsonl (node fetch43.mjs).
import assert from 'node:assert';
import fs from 'node:fs';
import './books.js';
import './whales.js';
import {enter,metrics} from './research43.mjs';
import {member} from './research35.mjs';
import {series} from './research38.mjs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const page=new Function(html.slice(html.indexOf('const asBars='),html.indexOf('// end of whale logic'))+';return{whaleState,settleWhale,whaleMap}')();
const M=metrics(),H1=series(1e12),FROM=Date.parse('2022-01-01')/1000,obj=k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]}),{BOOKS,WHALES}=globalThis;
let total=0,checked=0,same=0;
for(const [s,R] of Object.entries(H1)){if(R.length<800||!M[s])continue;
 const x=BOOKS.prep(R),w=WHALES.prep(R.map(k=>k[0]),R.map(k=>k[4]),R.map(k=>M[s].get(k[0])));let busy=0;
 for(let i=520;i<R.length-1;i++){if(i<busy||WHALES.SIGNALS[0].hit(w,i)!==1||R[i][0]+3600<FROM||!member(s,R[i][0]+3600))continue;
  const t=enter(R,x,i,1,'limit','h24');if(!t)continue;busy=t.q+1;
  if(total++%5)continue;const win=R.slice(i-498,i+2);if(win.length<500)continue;checked++;
  const f=page.whaleState(win.map(obj),M[s])?.fresh;if(!f||f.e!==R[i][4]||f.t0!==R[i+1][0])continue;
  assert(Math.abs(f.sl/t.sl-1)<0.002,`${s} stop differs: ${f.sl} against ${t.sl}`);same++}}
console.log(`research trades ${total}; checked ${checked}, page showed the same entry ${same}`);
assert.equal(total,3900,'the passing rule must reproduce its 3900 trades');
assert(checked>500&&same/checked>0.9,'page and research disagree');
// the live figure stamped at 02:00 belongs to the candle that opened at 01:00; a missing figure drops the hour
const at=(v,f)=>[{timestamp:7200000,[f]:v}],m=page.whaleMap(at('10','sumOpenInterest'),at('1.5','longShortRatio'),at('2','longShortRatio'));
assert.deepEqual([...m],[[3600,[10,1.5,2]]]);
assert.equal(page.whaleMap(at('10','sumOpenInterest'),[],at('2','longShortRatio')).size,0);
// paper settlement on made-up candles
const bar=(i,o,h,l,c)=>({t:i*3600,o,h,l,c,v:1}),flat=n=>Array.from({length:n},(_,i)=>bar(i+1,100,101,99,100));
const log=()=>({t0:3600,entry:100,sl:90,st:'open'});
let p=log();page.settleWhale(p,[bar(1,101,103,100.5,102),bar(2,102,102,102,102)],0.0005);assert.equal(p.st,'gone','limit never reached');
p=log();page.settleWhale(p,[bar(1,101,103,100.5,102)],0.0005);assert.equal(p.st,'open','the hour is still running');
p=log();page.settleWhale(p,[bar(1,100,101,99,100),bar(2,100,100,89,89),bar(3,89,89,89,89)],0.0005);
assert(p.st==='sl'&&Math.abs(p.pnl-(-10-0.02-0.1-0.1))<1e-9,'stop');
p=log();page.settleWhale(p,flat(10),0.0005);assert.equal(p.st,'open','still inside 24 hours');
p=log();page.settleWhale(p,flat(30),0.0005);assert(p.st==='time'&&Math.abs(p.pnl-(-0.02-0.1))<1e-9,'out after 24 hours');
console.log('PASS: page matches research43');
