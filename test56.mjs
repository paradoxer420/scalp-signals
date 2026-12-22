// test56: hand-checkable candles for research56 (15-minute rules).
import assert from 'node:assert';
import {scalp15,range96,walk15} from './research56.mjs';
const flat=n=>Array.from({length:n},(_,i)=>[i*900,100,100.2,99.8,100,1000]); // true range 0.4% each
const R=flat(98);assert(Math.abs(range96(R,97)-0.004)<1e-12);
const crash=[...R.slice(0,97),[97*900,100,100,96.5,97,9000]];
assert.deepEqual(scalp15(crash,97,-0.02,0.002).map(x=>x.rule),['B']);           // BTC fell 10 of its ranges
assert.deepEqual(scalp15(crash,97,-0.0001,0.002).map(x=>x.rule),['C','D']);     // BTC quiet: coin-only flush, and an ignition short
assert(Math.abs(scalp15(crash,97,-0.02,0.002)[0].sl-(96.5-2*0.004*97))<1e-9);
assert.equal(scalp15(crash,97,-0.004,0.002).filter(x=>x.rule!=='D').length,0);  // BTC in between: neither flush rule
const up=[...R.slice(0,97),[97*900,100,103.2,100,103,9000]];
assert.deepEqual(scalp15(up,97,0,0.002).map(x=>[x.rule,x.g]),[['D',1]]);
up[97][5]=5000;assert.equal(scalp15(up,97,0,0.002).length,0);                     // volume too small
assert.equal(scalp15(R,97,0,0.002).length,0);
// walk: time exit at the open, stop at its price, gap at the open, no target inside the fill candle, a hole gives null, a dead coin its last price
const W=flat(10);assert.deepEqual(walk15(W,1,1,95,null,5,false),{ex:100,tx:4500,q:5});
W[3]=[2700,100,100,94,96,1];assert.equal(walk15(W,1,1,95,null,5,false).ex,95);
W[3]=[2700,93,94,92,93,1];assert.equal(walk15(W,1,1,95,null,5,false).ex,93);
const U=flat(10);U[2]=[1800,100,106,99.9,100,1];U[4]=[3600,100,106,99.9,100,1];assert.equal(walk15(U,2,1,95,105,9,false,2).q,4);
assert.equal(walk15(flat(10),1,1,95,null,50,false),null);assert.equal(walk15(flat(10),1,1,95,null,50,true).ex,100);
console.log('test56 ok');
