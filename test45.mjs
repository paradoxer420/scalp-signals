// test45: the page offers a late bounce entry only when research45 would have taken it, and its lists keep
// losing rules and already-stopped signals out of "Enter now".
import assert from 'node:assert';
import fs from 'node:fs';
import './books.js';
import {late,walk,net} from './research45.mjs';
import {fsum} from './research35.mjs';
import {series} from './research38.mjs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const SYMS=['X'],cache={},clock={t:0};
const {bookState,bookRows,settleLate}=new Function('SYMS','cache','P','Date',cut('const asBars=','// end of whale logic')+cut('function settleLate','// end of late logic')+';return{bookState,bookRows,settleLate}')(SYMS,cache,()=>({fee:0.0005}),{now:()=>clock.t*1000});
const win={},val={acc:{value:1000},risk:{value:1},lev:{value:12}};
let CR={today:0,L:null},WC=null;const lists=new Function('window','$','fmt','SCALPS','carryRows','CRY_H','CRY_NOTE','localStorage','MINN','weekendCard','weekendPast',cut('const TAGS=','const lines=[]')+';return lists')(win,id=>val[id],v=>String(v),{s1h:{exit:'x'},b48:{exit:'x'}},()=>CR,14,'',{getItem:()=>null},{},()=>WC,()=>[{s:'NVDAUSDT',t:9e9,rule:'Weekend reopening'}]);

const obj=k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]});
let checked=0,offered=0,settled=0;
for(const [s,R] of Object.entries(series(1e12))){if(R.length<800)continue;const x=globalThis.BOOKS.prep(R);let seen=0;
 for(let i=600;i<R.length-3&&seen<4;i+=1){if(globalThis.BOOKS.pick(x,i)!=='fire'||R[i+2][0]!==R[i][0]+7200)continue;
  // the page one hour after the entry hour: the new candle has only just opened
  const o=R[i+2][1],w=R.slice(i+2-499,i+2).map(obj).concat({t:R[i+2][0],o,h:o,l:o,c:o,v:0}),log=[];bookState(w,log);
  const q=log[log.length-1];if(!q||q.t0!==R[i+1][0])continue;seen++;checked++;
  const p=(o-q.e)/(q.e-q.sl),page=!q.done&&p<=0.25&&p>=-0.5,want=late(R,i,1,q.e,q.sl,q.tp)!==null;
  assert.equal(page,want,`${s} candle ${i}: page ${page}, research ${want}`);
  // the page's own rows: offered and logged exactly when research45 would buy, and settled to the same result
  cache['X1h']=w;clock.t=R[i+2][0]+60;const b=bookRows();
  assert.equal(b.late.length,want?1:0,'card');assert.equal(b.logLate.length,want?1:0,'paper row');
  if(!want)continue;offered++;
  const r=b.logLate[0],paper={t0:r.t,entry:r.px,sl:r.pl.sl,tp:r.pl.tp,until:r.until,st:'open'},t=walk(R,i+2,r.px,r.pl.sl,r.pl.tp,R[i+1][0]+48*3600);
  if(!t)continue;settleLate(paper,R.slice(0,i+80).map(obj),0.0005);settled++;
  assert(Math.abs(paper.pnl/100-(net(s,t,r.px,r.t)+fsum(s,r.t,t.tx)))<1e-9,`${s} candle ${i}: page ${paper.pnl}`)}
 if(checked>=200)break}
console.log(`late bounce entries: ${checked} signals checked, ${offered} offered, page and research45 agree; ${settled} settled to the same result`);
assert(checked>=50&&offered>10);

const row=(extra)=>({s:'AAAUSDT',tf:'1h',g:1,px:100,now:100,pl:{sl:98,tp:104},t:3600,...extra});
const empty={fresh:[],half:[],late:[],past:[],orders:[],near:[],soon:[],rows:[]};
win.lastSig={sc:{rows:[row({name:'s1h'}),row({name:'b48',hit:true})]},bk:{...empty,fresh:[row(),row({s:'STOPUSDT',hit:true})],late:[row({s:'LATEUSDT',late:true,now:100.2})]},
 wh:{...empty,fresh:[row({s:'FARUSDT',now:101})]},br:empty,rc:empty,ls:{fresh:[row({s:'NEWUSDT',hit:true})],soon:[]},cme:[]};
const L=lists();
assert.deepEqual(L.now.map(r=>r.s),['AAAUSDT','LATEUSDT'],'stopped and ran-ahead signals are not offered');
assert.deepEqual(L.watch.map(r=>r.s),['FARUSDT'],'ran ahead goes to watch');
assert.equal(L.lost.length,1,'a losing rule goes to its own list, and not once stopped');
// bounce cards use the plan size: 0.028 of a $1000 account is $28, so a 2% stop loses about $1
assert(L.now[0].text.includes('paper size ≈ $28, loses $1 at the stop')&&L.now[1].text.startsWith('1 hour late'),'card text');
// a stop too wide for the chosen leverage does not hide the entry (research57: that hid the winners); the card names its own highest leverage, and the margin uses it
win.lastSig.bk.fresh.push(row({s:'WIDEUSDT',pl:{sl:94,tp:112}}),row({s:'BTCUSDT',pl:{sl:94,tp:112}}));const H=lists(),wide=s=>H.now.find(r=>r.s===s)?.text||'';
assert(/<b>7x at most<\/b>, stop 6\.0% away/.test(wide('WIDEUSDT'))&&/at 7x/.test(wide('WIDEUSDT'))&&/<b>8x at most/.test(wide('BTCUSDT')),'wide stop: shown with its highest leverage');
// the owner's condition: at least 1.5 reward for 1 risk at the price now, else Watch with the price to wait for
win.lastSig.bk.fresh=[row({s:'OKUSDT',now:100.39}),row({s:'LOWUSDT',now:100.45})];{const Q=lists(),t=Q.watch.find(r=>r.s==='LOWUSDT')?.text;assert(/risk 1 : reward 1\.5</.test(Q.now.find(r=>r.s==='OKUSDT').text)&&/only 1\.4 reward for 1 risk at this price: wait for 100\.4/.test(t),t)}
assert(/<b>10x at most/.test(wide('AAAUSDT'))&&/at 10x/.test(wide('AAAUSDT')),'narrow stop: never above 10x');
// the carry basket fails its test: it is a practice card, never under Enter now or Watch this
CR={today:0,L:{long:[{s:'AAAUSDT'}],short:[{s:'BBBUSDT'}]}};const B=lists();
assert(B.lost.some(r=>r.basket)&&!B.now.some(r=>r.basket)&&!B.watch.some(r=>r.basket),'the carry basket is a practice card');CR={today:0,L:null};
// the weekend group: last under Watch on ordinary days, first under Enter now while it can be entered, first under Watch before and after that
{const w=(p,now)=>{WC={basket:1,tag:'unproven',rule:'Weekend',p,now,text:'x'};return lists()};let Q=w('wait');assert.equal(Q.watch.at(-1),WC);assert(!Q.now.includes(WC));Q=w('enter',1);assert.equal(Q.now[0],WC);assert(!Q.watch.includes(WC));Q=w('hold');assert.equal(Q.watch[0],WC);assert.equal(Q.past[0].rule,'Weekend reopening');WC=null;assert(!lists().watch.some(r=>r.p))}
console.log('PASS: page lists and late entry');
