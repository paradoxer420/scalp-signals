// test36: hand-checkable synthetic candles for the research35 rules. Needs klines-1d-all.json and funding-all.json (loaded by the import).
import assert from 'node:assert';
const {rules,gross}=await import('./research35.mjs');
const T0=Date.parse('2024-03-01')/1000,H=3600,days=20;
const flat=()=>Array.from({length:days*24},(_,i)=>[T0+i*H,100,100.1,99.9,100,1]);
const set=(R,day,hour,o,h,l,c)=>R[day*24+hour]=[T0+(day*24+hour)*H,o,h,l,c,1];
const at=(day,hour)=>T0+(day*24+hour)*H;
const btc=flat(),btcMap=new Map(btc.map(k=>[k[0],k]));
// BTC: day 17 has a 99..101 range; day 18 breaks up at 05:00 and stays up; day 18's first candle is up (R5)
const B=flat();set(B,17,3,100,101,99,100);
set(B,18,0,100,100.1,99.9,100.05);set(B,18,5,100,103,100,102);for(let h=6;h<24;h++)set(B,18,h,102,102.1,101.9,102);set(B,19,0,104,104.1,103.9,104);
const b=rules('BTCUSDT',B,btcMap,false);
const r1=b.R1.find(t=>t.t0===at(10,21));assert(r1&&r1.tx===at(10,23)&&gross(r1)===0,'R1 21:00 to 23:00');
const r4=b.R4.find(t=>t.t0===at(18,5));assert(r4&&r4.g===1&&r4.e===101&&r4.ex===104&&r4.tx===at(19,0),'R4 fills at the trigger, out next day open '+JSON.stringify(r4));
const r5=b.R5.find(t=>t.t0===at(18,23));assert(r5&&r5.g===1&&r5.e===102&&r5.ex===104,'R5 last hour');
const r3=b.R3.find(t=>t.t0===at(18,1));assert(r3&&r3.g===1&&r3.e===100&&r3.ex===104&&r3.tx===at(19,0),'R3 band break held to the day end '+JSON.stringify(r3));
assert.equal(b.R2.length,0,'R2 never trades BTC itself');
// ETH: a 5% hourly crash is bought at the next open and sold 4 hours later, with a short BTC leg
const E=flat();set(E,12,10,100,100,94,95);set(E,12,11,95,95.1,94.9,95);set(E,12,15,97,97.1,96.9,97);
const e=rules('ETHUSDT',E,btcMap,false).R2;
assert.equal(e.length,1);assert(e[0].g===1&&e[0].t0===at(12,11)&&e[0].e===95&&e[0].ex===97&&e[0].tx===at(12,15)&&e[0].b0===100&&e[0].bx===100,JSON.stringify(e[0]));
assert(Math.abs(gross(e[0])-(97/95-1))<1e-12);
// disaster stop: the same crash that keeps falling 10% is cut at the stop
const E2=flat();set(E2,12,10,100,100,94,95);set(E2,12,11,95,95.1,80,82);
const s=rules('ETHUSDT',E2,btcMap,false).R2[0];assert(s.stopped&&Math.abs(s.ex-85.5)<1e-9,'stop at -10% '+JSON.stringify(s));
console.log('PASS');
// 3m (research36 M2): a 3% three-minute crash is bought at the next open and sold 60 minutes later
const {rules3}=await import('./research36.mjs');
const S0=Date.parse('2026-09-01')/1000,M=Array.from({length:7200},(_,i)=>[S0+i*180,100,100.05,99.95,100,1]);
M[1000]=[M[1000][0],100,100,96,97,1];for(let i=1001;i<1030;i++){const p=i<1021?97:98;M[i]=[M[i][0],p,p+0.05,p-0.05,p,1]}
const mb=new Map(M.map(k=>[k[0],[k[0],100,100,100,100,1]])),m2=rules3('ETHUSDT',M,mb,false,()=>0).M2[0];
assert(m2&&m2.g===1&&m2.e===97&&m2.ex===98&&m2.tx-m2.t0===3600,JSON.stringify(m2));
console.log('PASS 3m');
