// test34: both scalp rules in index.html must give the same signals and results as the code that tested them (research34 pullback, research35 48h breakout). Needs their data files.
import fs from 'node:fs';
import assert from 'node:assert';
const page=fs.readFileSync('index.html','utf8').split(/\r?\n/),res=fs.readFileSync('research34.mjs','utf8').split(/\r?\n/);
// a block = from the line starting with `from` up to the line before the one starting with `to`
const cut=(L,from,to)=>{const a=L.findIndex(l=>l.startsWith(from)),b=L.findIndex((l,i)=>i>a&&l.startsWith(to));assert(a>=0&&b>a,'block not found: '+from);return L.slice(a,b).join('\n')};
const base=cut(page,'const ema=','async function load(');
const app=new Function(`${base}
${cut(page,'const trendState=','// a signal is shown')}
${cut(page,'function settle1h','function renderPaper')};return{scalpRun,brkRun,settle1h}`)();
const tested=new Function('member',`${base}
${cut(res,'const state=','// higher-timeframe')}
${cut(res,'function htf','const to4h')}
${cut(res,'function pullback','function ruleF')};return{htf,pullback}`)(()=>true);

const H=JSON.parse(fs.readFileSync('klines-1h-long.json')),D=JSON.parse(fs.readFileSync('klines-1d-all.json'));
const obj=r=>({t:r[0],o:r[1],h:r[2],l:r[3],c:r[4],v:r[5]});
let signals=0,same=0,extra=0,settled=0,coins=0;
for(const s of Object.keys(H).filter(s=>H[s].length>3000&&D[s]).slice(0,25)){coins++;
 const rows=H[s],K=rows.map(obj),DK=D[s].k.map(obj);
 const T=tested.pullback(s,rows,3600,tested.htf(D[s].k,86400)),byT=new Map(T.map(t=>[t.t0,t]));
 for(let n=Math.max(499,K.length-3000);n<K.length-1;n++){
  // what the page holds at that moment: 500 candles with the last one still forming
  const R=K.slice(n-499,n+1),now=K[n].t;let d=DK.length;while(d&&DK[d-1].t>now)d--;
  const p=app.scalpRun(R,DK.slice(Math.max(0,d-500),d)),fresh=p&&p.t0===now,t=byT.get(now);
  if(t){signals++;if(fresh&&p.g===t.g&&Math.abs(p.e/t.e-1)<1e-9&&Math.abs(Math.abs(p.e-p.sl)/p.e-t.sp)<1e-6)same++}else if(fresh)extra++}
 // settlement: same exit price and cost as the research (fee 0.05% + slippage 0.05% per side)
 for(const t of T){const n=K.findIndex(k=>k.t===t.t0);if(n<300)continue;
  const sl=t.g>0?t.e*(1-t.sp):t.e*(1+t.sp),x={d:t.g,t0:t.t0,entry:t.e,sl,st:'open'};app.settle1h(x,K.slice(n-300,n+200),0.0005);
  if(x.st==='open')continue;const want=t.g*(t.ex/t.e-1)*100-0.2-(t.stopped?0.1:0);assert(Math.abs(x.pnl-want)<1e-6,`${s} ${t.t0}: page ${x.pnl} vs tested ${want}`);settled++}}
console.log(`coins ${coins}; tested signals ${signals}, page gives the same ${same}, page-only ${extra}; settled trades matching ${settled}`);
// one trade per coin: a trade still open at the end of the data is not in the tested list, so a few page-only signals are expected
assert(signals>200&&same/signals>0.995&&extra/signals<0.02,'page and tested rule differ');
assert(settled>200);

// 48h breakout against research35 R6, on coins that were in the top 30 every month since July 2026 (the research only trades members)
const {rules,member}=await import('./research35.mjs');
const btc=new Map(H.BTCUSDT.map(k=>[k[0],k]));let bs=0,bsame=0,bextra=0,bset=0,bc=0;
for(const s of Object.keys(H).filter(s=>D[s]&&H[s].length>3000&&[6,7,8,9,10,11].every(m=>member(s,Date.UTC(2026,m,1)/1000)))){bc++;
 const K=H[s].map(obj),DK=D[s].k.map(obj),T=rules(s,H[s],btc,false).R6,byT=new Map(T.map(t=>[t.t0,t]));
 for(let n=K.length-2500;n<K.length-1;n++){const R=K.slice(n-499,n+1),now=K[n].t;let d=DK.length;while(d&&DK[d-1].t>now)d--;
  const p=app.brkRun(R,DK.slice(Math.max(0,d-500),d)),fresh=p&&p.t0===now,t=byT.get(now);
  if(t){bs++;if(fresh&&p.g===t.g&&Math.abs(p.e/t.e-1)<1e-9)bsame++}else if(fresh)bextra++}
 for(const t of T){const n=K.findIndex(k=>k.t===t.t0);if(n<K.length-2500)continue;const R=K.slice(n-499,n+1);
  const p=app.brkRun(R,DK.slice(0,DK.findLastIndex(k=>k.t<=t.t0)+1));if(!p||p.t0!==t.t0)continue;
  const x={name:'b48',d:t.g,t0:t.t0,entry:t.e,sl:p.sl,st:'open'};app.settle1h(x,K.slice(n-300,n+200),0.0005);if(x.st==='open')continue;
  const want=t.g*(t.ex/t.e-1)*100-0.2-(t.stopped?0.1:0);assert(Math.abs(x.pnl-want)<1e-6,`${s} ${t.t0}: page ${x.pnl} vs tested ${want}`);bset++}}
console.log(`48h breakout: coins ${bc}; tested signals ${bs}, page gives the same ${bsame}, page-only ${bextra}; settled trades matching ${bset}`);
assert(bs>100&&bsame/bs>0.99&&bextra/bs<0.03&&bset>100,'page and tested breakout differ');
const x={d:1,t0:1000*3600,entry:1,sl:0.9,st:'open'};app.settle1h(x,Array.from({length:500},(_,i)=>({t:(900+i)*3600,o:1,h:1,l:1,c:1})),0.0005);assert.equal(x.st,'gone');
console.log('PASS');
