// research40: the price-action setups of Al Brooks' "Trading Ranges" book as exact rules (brooks.js), tested after costs. (asked 2026-12-07: "study this and implement in my site")
// PRE-REGISTERED before it ran. Three variants; about 125 things had been tried in this project before, so a lone marginal pass is probably luck.
//  B1 SECOND ENTRY 1h: with the daily trend, "high 2 / low 2" signal bar, stop order beyond it, stop beyond the pullback (1-8%), target 2x risk, out after 24 bars.
//  B2 SECOND ENTRY 4h: B1 on 4-hour candles (a swing trade, not a scalp).
//  B3 FADE 1h        : sideways market, close outside the 48-bar box, 2nd strong bar back: stop order, stop beyond the breakout, target the box middle if reward >= risk, out after 24 bars.
// Also measured, not a rule: the book's claim that about 80% of breakouts from a sideways market fail.
// Costs: stop-order entry and market exits fee 0.05% + slippage 0.05%; limit target fee 0.02%; stops 0.1% worse; actual funding. Point-in-time top 30, delisted included.
// PASS = 200+ trades since June 2025, profit factor above 1 in BOTH halves of that and above 1 on 2022-01 to 2025-05.
// Usage: node --max-old-space-size=8192 research40.mjs
import fs from 'node:fs';
import './brooks.js';
import {member,net,gross} from './research35.mjs';
import {dayTrend} from './research37.mjs';
import {series} from './research38.mjs';
const B=globalThis.BROOKS,H1=3600,OLD0=Date.parse('2022-01-01')/1000,NEW0=Date.parse('2025-06-01')/1000,DAY=86400;
// a limit target pays maker only: give back what net() charged for a market exit
export const bnet=t=>net(t)+(t.maker?0.0008:0);
export const to4h=C=>{const o=[];let n=0;for(const k of C){const t=k.t-k.t%14400,x=o.at(-1);if(!x||x.t!==t){if(x&&n<4)o.pop();o.push({t,o:k.o,h:k.h,l:k.l,c:k.c});n=1}else{x.h=Math.max(x.h,k.h);x.l=Math.min(x.l,k.l);x.c=k.c;n++}}if(n<4)o.pop();return o};

export function run(sym,C,sec,find,need,dead){const x=B.prep(C),T=[];let orders=0;
 for(let i=need;i<C.length-1;i++){if(C[i].t-C[i-need].t!==need*sec||!member(sym,C[i+1].t))continue; // no holes in the look-back
  const s=find(C,i,x);if(!s)continue;orders++;const w=B.walk(C,i,s);if(w.state==='nofill')continue;
  let ex=w.ex,tx=w.state==='time'?C[w.j+1].t:C[w.j].t+sec/2;
  if(w.state==='open'){if(!dead)break;ex=C[w.j].c;tx=C[w.j].t+sec}
  T.push({s:sym,g:s.g,t0:C[i+1].t,e:w.entry,ex,tx,stopped:w.state==='sl',maker:w.state==='tp'});i=w.j}
 return{T,orders}}

if(process.argv[1].endsWith('research40.mjs')){
 const D=JSON.parse(fs.readFileSync('klines-1d-all.json')),S=series(Date.now()/1000),end=Math.max(...Object.values(S).map(r=>r.length?r.at(-1)[0]:0));
 const R={B1:{T:[],orders:0},B2:{T:[],orders:0},B3:{T:[],orders:0}},claim={sideways:[0,0,0],other:[0,0,0]};
 for(const [sym,rows] of Object.entries(S)){if(rows.length<400||!D[sym])continue;
  const C=rows.map(k=>({t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]})),C4=to4h(C),dead=rows.at(-1)[0]<end-2*DAY,trend=dayTrend(D[sym].k);
  const sec=(sec)=>(C,i,x)=>{const g=trend(C[i].t+sec);return g?B.second(C,i,g,x):null};
  for(const [id,data,s,find,need] of[['B1',C,H1,sec(H1),68],['B2',C4,14400,sec(14400),68],['B3',C,H1,(C,i,x)=>B.fade(C,i,1,x)||B.fade(C,i,-1,x),130]]){
   const r=run(sym,data,s,find,need,dead);R[id].T.push(...r.T);R[id].orders+=r.orders}
  // the claim: after the first close outside the 48-bar box, does price close back inside within 5 bars before running one more ATR?
  const x=B.prep(C);
  for(let b=130;b<C.length-6;b++){if(C[b].t-C[b-130].t!==130*H1||C[b+5].t-C[b].t!==5*H1||!member(sym,C[b].t))continue;
   const box=B.box(C,b),prev=B.box(C,b-1),g=C[b].c>box.hi?1:C[b].c<box.lo?-1:0;if(!g||(g>0?C[b-1].c>prev.hi:C[b-1].c<prev.lo))continue;
   const level=g>0?box.hi:box.lo,far=C[b].c+g*x.atr[b];let out=2;
   for(let j=b+1;j<=b+5;j++){const back=g*(C[j].c-level)<0,ran=g>0?C[j].h>=far:C[j].l<=far;if(back&&!ran){out=0;break}if(ran){out=back?2:1;break}}
   claim[B.sideways(C,b-1,x)?'sideways':'other'][out]++}}
 const out=[],say=v=>{out.push(v);console.log(v)};
 const pf=a=>{let w=0,l=0;for(const t of a){const v=bnet(t);v>0?w+=v:l-=v}return l?w/l:a.length?99:0};
 const avg=(a,f)=>(100*a.reduce((x,t)=>x+f(t),0)/a.length).toFixed(3);
 const stat=a=>a.length?`n=${a.length} win ${(100*a.filter(t=>bnet(t)>0).length/a.length).toFixed(0)}% gross ${avg(a,gross)}% net ${avg(a,bnet)}% PF ${pf(a).toFixed(2)}`:'n=0';
 const half=a=>{if(!a.length)return[[],[]];const c=(a[0].t0+a.at(-1).t0)/2;return[a.filter(t=>t.t0<c),a.filter(t=>t.t0>=c)]};
 const btc=D.BTCUSDT.k,volAt=new Map();for(let i=31;i<btc.length;i++){const r=[];for(let q=i-30;q<i;q++)r.push(Math.log(btc[q][4]/btc[q-1][4]));const m=r.reduce((a,v)=>a+v,0)/30;volAt.set(btc[i][0],Math.sqrt(r.reduce((a,v)=>a+(v-m)**2,0)/30))}
 const vs=[...volAt].filter(([t])=>t>=OLD0).map(x=>x[1]).sort((a,b)=>a-b),v1=vs[vs.length/3|0],v2=vs[2*vs.length/3|0],vol=t=>volAt.get(t.t0-t.t0%DAY),passed=[];
 const NAMES={B1:'B1 SECOND ENTRY 1h',B2:'B2 SECOND ENTRY 4h',B3:'B3 FADE FAILED BREAKOUT 1h'};
 for(const [id,r] of Object.entries(R)){const all=r.T.filter(t=>t.t0>=OLD0).sort((a,b)=>a.t0-b.t0),OLD=all.filter(t=>t.t0<NEW0),NEW=all.filter(t=>t.t0>=NEW0),[n1,n2]=half(NEW),[o1,o2]=half(OLD);
  const pass=NEW.length>=200&&pf(n1)>1&&pf(n2)>1&&pf(OLD)>1;if(pass)passed.push(id);
  say(`\n=== ${NAMES[id]}: ${pass?'PASS':'FAIL'} === (stop orders filled ${(100*r.T.length/r.orders).toFixed(0)}%)`);
  say(`OLD   ${stat(OLD)}  (halves PF ${pf(o1).toFixed(2)} / ${pf(o2).toFixed(2)})`);
  say(`NEW   ${stat(NEW)}  (halves PF ${pf(n1).toFixed(2)} / ${pf(n2).toFixed(2)})`);
  say(`long  ${stat(all.filter(t=>t.g>0))} | short ${stat(all.filter(t=>t.g<0))}`);
  say(`exits: target ${(100*all.filter(t=>t.maker).length/all.length).toFixed(0)}% stop ${(100*all.filter(t=>t.stopped).length/all.length).toFixed(0)}%`);
  const yr={};for(const t of all)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);say('by year: '+Object.entries(yr).map(([y,a])=>`${y} PF ${pf(a).toFixed(2)} (${a.length})`).join(' | '));
  say(`BTC volatility: low PF ${pf(all.filter(t=>vol(t)<v1)).toFixed(2)} | mid ${pf(all.filter(t=>vol(t)>=v1&&vol(t)<v2)).toFixed(2)} | high ${pf(all.filter(t=>vol(t)>=v2)).toFixed(2)}`)}
 say('\n=== breakouts from the 48-bar box, next 5 bars (1h) ===');
 for(const [k,[fail,ran,neither]] of Object.entries(claim)){const n=fail+ran+neither;say(`${k.padEnd(9)} n=${n}: closed back inside first ${(100*fail/n).toFixed(0)}% | ran one more ATR first ${(100*ran/n).toFixed(0)}% | neither or same bar ${(100*neither/n).toFixed(0)}%`)}
 say(`\nPASSED: ${passed.join(', ')||'nothing'}`);
 fs.writeFileSync('research40-output.txt',out.join('\n'))}
