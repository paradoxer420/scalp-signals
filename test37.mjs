// test37: the limit-order fill rules of research37 on made-up candles. Needs the research data files (research35 loads them on import).
import assert from 'node:assert';
import {limitRun,lnet} from './research37.mjs';
// 60 flat candles: close 100, range 99-101, so ATR 2 -> buy limit 97, stop 93, target 100
const flat=Array.from({length:60},(_,i)=>[i*3600,100,101,99,100,1]),next=(o,h,l,c)=>[0,o,h,l,c,1];
const run=(...extra)=>limitRun('TEST',[...flat,...extra.map((k,i)=>[(60+i)*3600,...k.slice(1)])],3600,'DIP',()=>1,(s,t)=>t>=60*3600,false).T;
assert.equal(run(next(100,101,97,100),next(100,101,99,100)).length,0,'a touch must not fill');
let t=run(next(100,101,92,95),next(95,101,94,100))[0];
assert(t.stopped&&t.ex===93&&t.e===97,'fill candle that reaches the stop is a stop');
t=run(next(100,101,96,100),next(100,101,99,100))[0];
assert(t.maker&&t.ex===100&&t.tx>61*3600,'target counts only after the fill candle');
const gross=100/97-1;
assert(Math.abs(lnet(t)-(gross-0.0004))<1e-12,'limit in and out costs 0.02% a side');
assert(Math.abs(lnet({...t,maker:false,stopped:true})-(gross-0.0002-0.001-0.001))<1e-12,'stop exit pays fee, slippage and the penalty');
console.log('PASS: limit fill rules');
