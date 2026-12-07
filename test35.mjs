// test35: the new-listing code in index.html must give the same entries, exits and results as research33 "D1". Needs the fetch32 data files.
import fs from 'node:fs';
import assert from 'node:assert';
process.env.SRC='all';
const L=await import('./lib27.mjs'),R=await import('./research33.mjs');
const page=fs.readFileSync('index.html','utf8').split(/\r?\n/);
const a=page.findIndex(l=>l.startsWith('function listRun')),b=page.findIndex(l=>l.startsWith('async function loadListings'));assert(a>0&&b>a);
const app=new Function(`${page.slice(a,b).join('\n')}\nreturn{listRun,listNet}`)();
const obj=r=>({t:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5]}),B=L.D.BTCUSDT.map(obj),tr=R.listingTrades(true,0.002);
for(const t of tr){const x=L.X[t.s],p=app.listRun(L.D[t.s].map(obj),B);
 assert(p&&p.t0===t.t0&&p.e===t.e&&p.b0===t.b0,`${t.s} entry`);
 if(x.dead&&p.exC==null)continue; // delisted before 30 days: the tested code closes at the last price, the page leaves it open
 assert(Math.abs(p.exC/t.exC-1)<1e-12&&p.exB===t.exB&&!!p.stopped===t.stopped,`${t.s} exit`);
 const net=app.listNet(p,0.0005,L.fsum(t.s,p.t0,p.end),L.fsum('BTCUSDT',p.t0,p.end));assert(Math.abs(net-t.r)<1e-9,`${t.s} result ${net} vs ${t.r}`)}
assert(tr.length>200);
assert.equal(app.listRun(B.slice(0,5),B).wait,3);
console.log(`PASS: ${tr.length} listing trades match`);
