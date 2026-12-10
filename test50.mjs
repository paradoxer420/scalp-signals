// test50: the Scalp tab's live record (scalpRecord in index.html) counts only the tested coins, only closed trades, and computes win rate, profit factor and net.
import assert from 'node:assert';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),a=html.indexOf('function scalpRecord'),b=html.indexOf('// end of scalp tab logic');assert(a>0&&b>a,'markers');
const scalpRecord=new Function('SCALPS',html.slice(a,b)+';return scalpRecord')({s1h:1,b48:1});
const P=[{name:'s1h',st:'tp',pnl:3},{name:'s1h',st:'sl',pnl:-1},{name:'s1h',st:'sl',pnl:-2},{name:'s1h',st:'open'},{name:'s1h',st:'sl',pnl:-9,wide:true},{name:'s1h',st:'gone'},{name:'b48',st:'trend',pnl:1.5},{name:'cme',st:'tp',pnl:50}];
const [p,k]=scalpRecord(P);
assert.deepEqual([p.name,p.n,p.w,p.open],['s1h',3,1,1],'closed tested-coin trades only, open counted apart, wide and gone left out');
assert(Math.abs(p.pf-1)<1e-9&&Math.abs(p.net-0)<1e-9,'PF 3/3 = 1, net 0');
assert.deepEqual([k.name,k.n,k.w,k.pf],['b48',1,1,Infinity],'one winner, no loser: infinite PF');
assert(scalpRecord([]).every(r=>r.n===0&&r.pf===null),'empty log');
console.log('PASS: scalp tab record');
