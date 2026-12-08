// test45: the page offers a late bounce entry only when research45 would have taken it, and its lists keep
// losing rules and already-stopped signals out of "Enter now".
import assert from 'node:assert';
import fs from 'node:fs';
import './books.js';
import {late} from './research45.mjs';
import {series} from './research38.mjs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const bookState=new Function(cut('const asBars=','// end of book logic')+';return bookState')();
const win={},val={acc:{value:1000},risk:{value:1}};
const lists=new Function('window','$','fmt','SCALPS',cut('const TAGS=','const lines=[]')+';return lists')(win,id=>val[id],v=>String(v),{s1h:{exit:'x'},b48:{exit:'x'}});

const obj=k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]});
let checked=0,offered=0;
for(const [s,R] of Object.entries(series(1e12))){if(R.length<800)continue;const x=globalThis.BOOKS.prep(R);let seen=0;
 for(let i=600;i<R.length-3&&seen<4;i+=1){if(globalThis.BOOKS.pick(x,i)!=='fire'||R[i+2][0]!==R[i][0]+7200)continue;
  // the page one hour after the entry hour: the new candle has only just opened
  const o=R[i+2][1],w=R.slice(i+2-499,i+2).map(obj).concat({t:R[i+2][0],o,h:o,l:o,c:o,v:0}),log=[];bookState(w,log);
  const q=log[log.length-1];if(!q||q.t0!==R[i+1][0])continue;seen++;checked++;
  const p=(o-q.e)/(q.e-q.sl),page=!q.done&&p<=0.25&&p>=-0.5,want=late(R,i,1,q.e,q.sl,q.tp)!==null;
  assert.equal(page,want,`${s} candle ${i}: page ${page}, research ${want}`);if(page)offered++}
 if(checked>=200)break}
console.log(`late bounce entries: ${checked} signals checked, ${offered} offered, page and research45 agree`);
assert(checked>=50&&offered>10);

const row=(extra)=>({s:'AAAUSDT',tf:'1h',g:1,px:100,now:100,pl:{sl:98,tp:104},t:3600,...extra});
const empty={fresh:[],half:[],late:[],past:[],orders:[],near:[],soon:[],rows:[]};
win.lastSig={sc:{rows:[row({name:'s1h'}),row({name:'b48',hit:true})]},bk:{...empty,fresh:[row(),row({s:'STOPUSDT',hit:true})],late:[row({s:'LATEUSDT',late:true,now:100.2})]},
 wh:{...empty,fresh:[row({s:'FARUSDT',now:101})]},br:empty,rc:empty,ls:{fresh:[row({s:'NEWUSDT',hit:true})],soon:[]},cme:[]};
const L=lists();
assert.deepEqual(L.now.map(r=>r.s),['AAAUSDT','LATEUSDT'],'stopped and ran-ahead signals are not offered');
assert.deepEqual(L.watch.map(r=>r.s),['FARUSDT'],'ran ahead goes to watch');
assert.equal(L.lost.length,1,'a losing rule goes to its own list, and not once stopped');
assert(L.now[0].text.includes('loses $10 at the stop')&&L.now[1].text.startsWith('1 hour late'),'card text');
console.log('PASS: page lists and late entry');
