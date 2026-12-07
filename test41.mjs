// test41: the two pattern finders of research41 on made-up daily candles.
import assert from 'node:assert';
import {double,rectangle} from './research41.mjs';
const k=(o,h,l,c)=>[0,o,h,l,c,1],flat=n=>Array.from({length:n},()=>k(100,101,99,100));
const piv=(R)=>{const hi=[],lo=[];for(let p=5;p<R.length-5;p++){let h=true,l=true;for(let q=p-5;q<=p+5;q++){if(R[q][2]>R[p][2])h=false;if(R[q][3]<R[p][3])l=false}if(h)hi.push(p);if(l)lo.push(p)}return{atr:R.map(()=>2),hi,lo}};
// W shape: low 80, up to 95, low 80.5, break above 95
const w=[...flat(60),k(100,100,80,82),...Array.from({length:9},(_,i)=>k(84+i,86+i,83+i,85+i)),k(93,95,91,92),...Array.from({length:9},(_,i)=>k(91-i,92-i,89-i,90-i)),k(83,84,80.5,82),...Array.from({length:7},(_,i)=>k(83+i,85+i,82+i,84+i)),k(91,97,90,96)];
// only the two real troughs
const x={atr:w.map(()=>2),lo:[60,80],hi:[70]},i=w.length-1;
const d=double(w,i,1,x);
assert(d&&d.level===95&&Math.abs(d.sl-80*0.9998)<1e-9&&d.tp===95+15,'double bottom: break of the peak, stop under the lows, target = height added');
assert.equal(double(w,i-1,1,x),null,'no signal before the close above the peak');
assert.equal(double(w,i,-1,x),null);
// rectangle 90-110 with two touches each side, then a close above
const R=[];for(let c=0;c<5;c++)R.push(...[100,106,110,104,100,94,90,96].map(v=>k(v,v===110?110:v+1,v===90?90:v-1,v)));
R.push(k(108,115,107,113));
const q=rectangle(R,R.length-1,piv(R));
assert(q&&q.g===1&&q.level===110&&q.tp===130&&Math.abs(q.sl-90*0.9998)<1e-9,'rectangle: break of the top, stop at the bottom, target = height added');
console.log('PASS: pattern finders');

// the page's replay and settlement must agree with research41 on real daily candles
import fs from 'node:fs';
const {run}=await import('./research41.mjs');
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),page=new Function(html.slice(html.indexOf('const asRows='),html.indexOf('// end of rectangle logic'))+';return{rectState,settleRect}')();
const D=JSON.parse(fs.readFileSync('klines-1d-all.json'));
let total=0,same=0,settled=0;
for(const [s,v] of Object.entries(D)){if(v.k.length<120)continue;
 const T=run(s,v.k,globalThis.RECT.rectangle,false);
 for(const t of T){const n=v.k.findIndex(k=>k[0]===t.t0);total++;
  const f=page.rectState(v.k.slice(Math.max(0,n-499),n+1)).fresh;if(!f||f.g!==t.g)continue;same++;
  const x={d:f.g,t0:f.t0,entry:f.entry,sl:f.sl,tp:f.tp,st:'open'};page.settleRect(x,v.k.slice(Math.max(0,n-100),n+70),0.0005);
  if(x.st==='open')continue;
  const want=100*(t.g*(t.ex/t.e-1)-0.0015-(t.maker?0.0002:0.0015)-(t.stopped?0.003:0));assert(Math.abs(x.pnl-want)<1e-6,s+' '+x.pnl+' vs '+want);settled++}}
console.log('page vs research: rectangle trades '+total+', page gave the same '+same+', settled the same '+settled);
assert(total>=70&&same/total>0.9&&settled>=60);
console.log('PASS: page matches research41');
