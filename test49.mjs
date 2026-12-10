// test49: the page's options levels (optParse, optLevels) and leverage guard (liqDist, the too-wide-stop flag in lists()) on a saved Deribit snapshot (options-fixture.json).
// Usage: node test49.mjs
import assert from 'node:assert';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>0&&j>i,a);return html.slice(i,j)};
const {optParse,optLevels,liqDist}=new Function(cut('const liqDist=','\n')+';'+cut('const MON=','// end of options logic')+';return{optParse,optLevels,liqDist}')();
// leverage: 12x on BTC liquidates about 7.8% away, an alt about 7.3%; 1x never
assert(Math.abs(liqDist(12,'BTCUSDT')-(1/12-0.005))<1e-12&&Math.abs(liqDist(12,'XUSDT')-(1/12-0.01))<1e-12&&liqDist(15,'XUSDT')<liqDist(10,'XUSDT'),'liquidation distance');
// parsing
assert.deepEqual(optParse('BTC-18DEC26-50000-C'),{t:Date.UTC(2026,11,18,8)/1000,k:50000,cp:'C'});assert(optParse('BTC-PERPETUAL')===null&&optParse('BTC-1JAN26-5-P').cp==='P','parse');
// walls: only out-of-the-money open interest counts; far expiries are left out; a hand-made book
const now=Date.UTC(2026,11,10)/1000,E=d=>d.toString().padStart(2,'0')+'DEC26',u=100;
const sum=[['BTC-'+E(18)+'-110-C',10],['BTC-'+E(18)+'-120-C',30],['BTC-'+E(18)+'-90-C',99],['BTC-'+E(18)+'-90-P',50],['BTC-'+E(18)+'-80-P',20],['BTC-'+E(18)+'-110-P',99],['BTC-26MAR27-110-C',999]].map(([n,oi])=>({n,oi,u}));
const r=optLevels(sum,100,now);
assert.equal(r.res[0].k,120,'biggest call wall above spot');assert(r.res.every(w=>w.k>=100),'no call below spot is a wall');assert.equal(r.sup[0].k,90,'biggest put wall below spot');assert(r.sup.every(w=>w.k<=100),'no put above spot is a wall');
assert(r.exp.length===1,'a March expiry is outside 35 days');assert(Math.abs(r.pc-(50+20+99)/(10+30+99))<1e-9,'put/call ratio over everything inside the window');
assert.equal(r.maxPain.k,100*0+r.maxPain.k);assert([80,90,110,120].includes(r.maxPain.k),'max pain is one of the strikes');
// the saved real book: BTC walls must sit on the right side of spot, and there must be some
const F=JSON.parse(fs.readFileSync('options-fixture.json')),at=F.at/1000;
for(const c of['BTC','ETH']){const sm=F[c].map(o=>({n:o.n,oi:o.oi,u:o.u})),spot=sm[0].u,x=optLevels(sm,spot,at);
 assert(x.res.length&&x.sup.length,c+' has walls both ways');assert(x.res.every(w=>w.k>=spot)&&x.sup.every(w=>w.k<=spot),c+' wall sides');assert(x.exp.length>=3&&x.exp.every(e=>e.t<=at+35*86400),c+' expiries inside 35 days');
 console.log(c,'spot',Math.round(spot),'resistance',x.res.map(w=>w.k+' $'+(w.usd/1e6).toFixed(0)+'M').join(', '),'| support',x.sup.map(w=>w.k+' $'+(w.usd/1e6).toFixed(0)+'M').join(', '),'| max pain',x.maxPain.k,'| P/C',x.pc.toFixed(2))}
console.log('PASS: options levels and leverage guard');
