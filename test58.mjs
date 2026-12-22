// test58: the order simulator of research58 on hand-made minutes: overlapping orders, two-sided orders, late orders, Post Only.
import assert from 'node:assert';
import {run,play,net,orders} from './research58.mjs';
const mk=a=>Float32Array.from(a.flat()),flat=[100,100.05,99.95,100],o=(x={})=>({k:1,g:1,at:0,L:99,S:98,good:3,end:null,...x});
// a resting order that is never filled still blocks the next one until it expires
const M=mk([flat,flat,[100,100,98.4,98.6],[98.6,101,98.6,101],[101,101,100.9,101]]);
assert.equal(run(M,[o({L:97,S:96}),o({at:1,L:98.5,S:97.5})],1.6,0.0002).length,0,'no peeking at the unfilled order');
assert.equal(run(M,[o({L:97,S:96,good:1}),o({at:1,L:98.5,S:97.5})],1.6,0.0002).length,1,'free again after the expiry');
// both sides placed together: the first one filled counts
const B=mk([flat,[100,101.5,100,101.4],[101.4,101.4,98.5,98.6],flat,flat]),two=run(B,[o(),o({g:-1,L:101,S:102})],1.6,0.0002);
assert(two.length===1&&two[0].o.g===-1&&two[0].w.fill===1,'the short was filled first');
// both in the same minute: the worse one
const W=mk([flat,[100,103,98.9,102.9],[102.9,104,102.8,104]]),worse=run(W,[o(),o({g:-1,L:101,S:102})],1.6,0.0002);assert(worse.length===1&&worse[0].w.why==='stop');
// late: the dip came before the order; Post Only: the price is already past the limit
const D=mk([flat,[100,100,98.9,99.5],[99.5,99.6,99.4,99.5],[99.5,99.5,99.4,99.5],[99.5,101,99.5,101]]);
assert(play(D,o(),1.6)&&play(D,o(),1.6,2)===null,'too late for the dip');assert.equal(play(mk([[98.8,98.9,98.7,98.8],flat,flat]),o(),1.6),null,'post only');
assert.equal(play(mk([flat,[100,100,98.99,99.5],flat]),o(),1.6),null,'a touch is not a fill');
assert(Math.abs(net(o(),{ex:98,why:'stop',out:1,fill:1},0.0002)-(98/99-1-0.0004-0.0005))<1e-12,'stop cost');
// every setup gives orders on random prices, with the stop on the right side
let p=100;const R=[];let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<1440*30;i++){const a=p;p*=1+(rnd()-0.5)*0.0025;R.push([a,Math.max(a,p)*1.0002,Math.min(a,p)*0.9998,p])}
const O=orders(mk(R),Date.UTC(2025,5,2)/1000);assert.deepEqual([...new Set(O.map(x=>x.k))].sort(),[1,2,3,4,5,6]);assert(O.every(x=>x.g*(x.L-x.S)>0&&x.at>0));
// nothing in an order depends on later minutes: cutting the data after the order leaves it unchanged
const cut=1440*20,half=orders(mk(R.slice(0,cut)),Date.UTC(2025,5,2)/1000),full=O.filter(x=>x.at<cut-240);assert.deepEqual(half.filter(x=>x.at<cut-240),full,'no look ahead');
console.log('test58 ok',O.length,'orders');
