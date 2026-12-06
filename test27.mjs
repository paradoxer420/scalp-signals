import {X,syms,runMode,net,portfolio} from './lib27.mjs';
// self-check: a single trade must change equity by f/sp * net(t) (position sized so a stop-out loses f), for a stopped and a state-break trade
const T=runMode(X.BTCUSDT,'flip');let ok=0;
for(const t of [T.find(t=>t.stopped),T.find(t=>!t.stopped)]){const p=portfolio([t],{f:0.005,cap:10});const want=0.005/t.sp*net(t),got=p.eq.at(-1)-1;
 console.log(t.stopped?'stopped':'state-break','expected',want.toFixed(5),'got',got.toFixed(5));if(Math.abs(want-got)<1e-6)ok++}
// two trades, cap 1: only the first taken
const a=T[0],b=T[1];const p2=portfolio([a,{...b,t0:a.t0}],{f:0.005,cap:1});console.log('cap check taken',p2.taken.length);
console.log(ok===2&&p2.taken.length===1?'PASS':'FAIL');
