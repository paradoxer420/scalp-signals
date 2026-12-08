// research43: follow the whales, scalp and swing (asked 2026-12-08: "i want to follow whale scalp swings"). Data: fetch43.mjs. Signals: whales.js.
// PRE-REGISTERED before the data was read (only one sample file was opened, to see its columns). Nothing is changed after the results.
//  Signals (4), each "unusual" = 2 standard deviations from the last 14 days:
//    add   = the biggest accounts' long share jumped over 24h (follow them; a drop = short)
//    gap   = the biggest accounts are unusually more long than the crowd (short for the opposite)
//    push  = open interest jumps over 4h: follow the 4h price direction
//    flush = open interest drops over 4h: go against the 4h price direction (forced exits)
//  Exits (4): scalp = 2R target, stop beyond the last 5 candles, 48h time stop; swings = hold 4h, 24h or 72h with a 4-ATR stop.
//  Entries (2): market at the next open (0.05% fee + 0.05% slippage); limit resting at the signal close, filled only if the next candle trades
//    through it (0.02% fee), as professional scalpers do. Exits: targets are limits (0.02%), all else market; stops fill 0.1% worse; actual funding.
//  Filters (2): none, with the daily trend. Directions (3): both, long, short.
//  TOTAL 4x4x2x2x3 = 192 configurations, 1h candles, point-in-time top 30, delisted included. About 5,400 configurations were tried before in this project.
//  SELECTION on 2022-01..2025-05 only: 200+ trades, profit factor 1.05+, above 1 in at least 3 of 2022/2023/2024/Jan-May 2025; ranked by the worst of them.
//   Finalists: the best 3 with different signals.
//  PASS = 2025-06 on: 200+ trades and profit factor above 1 in BOTH halves (split 2026-03-01).
//  CONTROL: the same pipeline three times with every signal moved 1009, 2003 and 3001 candles away, to count how many pass by luck.
// BUG found by the first run and fixed in books.js (same day): short 2R targets sat on the wrong side of the entry, so scalp rows lost about 4% a trade.
//  First-run finalists (broken shorts): flush|scalp|limit|long FAIL, add|h24|limit|long PASS, push|h72|limit|long FAIL. No rule was changed.
// Usage: node --max-old-space-size=8192 research43.mjs
import fs from 'node:fs';
import './books.js';
import './whales.js';
import {member,fsum,ema} from './research35.mjs';
import {series} from './research38.mjs';
const {prep,stopFor,trade}=globalThis.BOOKS,{SIGNALS}=globalThis.WHALES,H=3600,DAY=86400,T=d=>Date.parse(d)/1000;
const OLD0=T('2022-01-01'),NEW0=T('2025-06-01'),NEWMID=T('2026-03-01'),CUTS=[T('2023-01-01'),T('2024-01-01'),T('2025-01-01'),NEW0,NEWMID];

export const EXITS={scalp:0,h4:4,h24:24,h72:72};
// one signal at candle i (direction g). Returns null when a limit order is not filled.
export function enter(R,x,i,g,entry,exit){const k=R[i+1],j=i+1;if(!k||k[0]!==R[i][0]+H)return null;
 const lim=entry==='limit',e=lim?R[i][4]:k[1];if(lim&&!(g>0?k[3]<e:k[2]>e))return null;
 const hold=EXITS[exit],sl=hold?e-g*4*x.atr[i]:stopFor(x,i,g,e);
 const t=trade(R,x,j,g,e,sl,hold?'hold':'2R',hold?(_,q)=>q-j+1>=hold:null,H,lim);
 return t&&{...t,e,sl,t0:k[0]}}
export const net=(s,g,t,entry)=>g*(t.ex/t.e-1)-(entry==='limit'?0.0002:0.001)-(t.maker?0.0002:0.001)-(t.stopped?0.001:0)-g*fsum(s,t.t0,t.tx);

export function metrics(){const M={};for(const line of fs.readFileSync('metrics-1h.jsonl','utf8').split('\n')){if(!line)continue;const {s,rows}=JSON.parse(line);M[s]=new Map(rows.map(r=>[r[0],r.slice(1)]))}return M}

const configs=[];
for(const sig of SIGNALS)for(const exit of Object.keys(EXITS))for(const entry of['market','limit'])for(const filter of['none','day'])for(const dir of['both','long','short'])
 configs.push({i:configs.length,sig,exit,entry,filter,dir});
const label=c=>`${c.sig.name} | ${c.exit} | ${c.entry} entry | filter ${c.filter} | ${c.dir}`;

if(process.argv[1].endsWith('research43.mjs')){
 const out=[],say=v=>{out.push(v);console.log(v)},DAILY=JSON.parse(fs.readFileSync('klines-1d-all.json')),M=metrics(),H1=series(1e12);
 const dayTrend=s=>{const k=DAILY[s]?.k;if(!k)return()=>0;const c=k.map(x=>x[4]),a=ema(c,20),b=ema(c,50),st=c.map((x,i)=>i<55?0:x>b[i]&&a[i]>b[i]?1:x<b[i]&&a[i]<b[i]?-1:0);
  return t=>{let lo=0,hi=k.length;while(lo<hi){const m=(lo+hi)>>1;k[m][0]+DAY<=t?lo=m+1:hi=m}return lo?st[lo-1]:0}};
 const SHIFTS=[0,1009,2003,3001],NB=6,A=SHIFTS.map(()=>new Float64Array(configs.length*NB*3)),kept=configs.map(()=>[]);
 const bucket=t=>{let b=0;while(b<5&&t>=CUTS[b])b++;return b};
 let coins=0,hours=0,covered=0;
 for(const [s,R] of Object.entries(H1)){if(R.length<800||!M[s])continue;coins++;
  const x=prep(R),m=R.map(k=>M[s].get(k[0])),w=globalThis.WHALES.prep(R.map(k=>k[0]),R.map(k=>k[4]),m),day=dayTrend(s),n=R.length,from=520;
  for(let i=from;i<n;i++)if(R[i][0]>=OLD0&&member(s,R[i][0])){hours++;if(m[i])covered++}
  const fired=Object.fromEntries(SIGNALS.map(q=>{const L=[];for(let i=from;i<n-1;i++){const g=q.hit(w,i);if(g)L.push([i,g])}return[q.id,L]}));
  SHIFTS.forEach((shift,v)=>{const lists={},cache=new Map();
   for(const q of SIGNALS)lists[q.id]=shift?fired[q.id].map(([i,g])=>[from+((i-from+shift)%(n-1-from)),g]).sort((a,b)=>a[0]-b[0]):fired[q.id];
   for(const c of configs){let busy=0;
    for(const [i,g] of lists[c.sig.id]){if(i<busy||(c.dir==='long'&&g<0)||(c.dir==='short'&&g>0))continue;
     if(c.filter==='day'&&day(R[i][0]+H)!==g)continue;
     if(R[i][0]+H<OLD0||!member(s,R[i][0]+H))continue;
     const id=i+'|'+g+'|'+c.entry+'|'+c.exit;let r=cache.get(id);
     if(r===undefined){const t=enter(R,x,i,g,c.entry,c.exit);r=t?{v:net(s,g,t,c.entry),q:t.q,t0:t.t0,g,atr:x.atr[i]/x.c[i]}:null;cache.set(id,r)}
     if(!r)continue;busy=r.q+1;
     const o=(c.i*NB+bucket(r.t0))*3;A[v][o]++;r.v>0?A[v][o+1]+=r.v:A[v][o+2]-=r.v;if(!shift)kept[c.i].push(r)}}});
  if(coins%25===0)console.log('coins',coins)}
 const sum=(a,c,bs)=>{let n=0,w=0,l=0;for(const b of bs){const o=(c.i*NB+b)*3;n+=a[o];w+=a[o+1];l+=a[o+2]}return{n,pf:l?w/l:w?99:0,avg:n?(w-l)/n:0}};
 const gate=a=>configs.map(c=>{const o=sum(a,c,[0,1,2,3]),ys=[0,1,2,3].map(b=>sum(a,c,[b]).pf);return{c,o,worst:Math.min(...ys),ok:o.n>=200&&o.pf>=1.05&&ys.filter(v=>v>1).length>=3}}).filter(q=>q.ok).sort((p,q)=>q.worst-p.worst||q.o.pf-p.o.pf);
 const passNew=(a,c)=>{const p=sum(a,c,[4]),q=sum(a,c,[5]);return p.n+q.n>=200&&p.pf>1&&q.pf>1};
 const finalists=G=>{const f=[],seen=new Set();for(const q of G){if(seen.has(q.c.sig.id))continue;seen.add(q.c.sig.id);f.push(q);if(f.length===3)break}return f};
 const st=a=>{let w=0,l=0,win=0;for(const t of a){if(t.v>0){w+=t.v;win++}else l-=t.v}return a.length?`n=${a.length} win ${Math.round(100*win/a.length)}% net ${(100*(w-l)/a.length).toFixed(3)}% PF ${(l?w/l:99).toFixed(2)}`:'n=0'};
 say(`coins ${coins}; hours in the top 30 with whale data ${(100*covered/hours).toFixed(1)}%; configurations ${configs.length}`);
 SHIFTS.forEach((shift,v)=>{const G=gate(A[v]),F=finalists(G);say(`${shift?'CONTROL moved '+shift:'REAL signals'}: passed the 2022 to May 2025 gate ${G.length}; of those also above 1 in both later halves ${G.filter(q=>passNew(A[v],q.c)).length}; finalists that passed ${F.filter(q=>passNew(A[v],q.c)).length} of ${F.length}`)});
 say('\n=== each signal on its own (market entry, no filter, both directions), all years, after costs ===');
 for(const c of configs.filter(c=>c.entry==='market'&&c.filter==='none'&&c.dir==='both'))say(`${c.sig.name.padEnd(26)} ${c.exit.padEnd(6)} ${st(kept[c.i])}`);
 say('\n=== limit entry against market entry, same configuration: how often is the limit one better ===');
 {let better=0,all=0;for(const c of configs.filter(c=>c.entry==='market')){const l=configs.find(d=>d.entry==='limit'&&d.sig===c.sig&&d.exit===c.exit&&d.filter===c.filter&&d.dir===c.dir),a=sum(A[0],c,[0,1,2,3,4,5]),b=sum(A[0],l,[0,1,2,3,4,5]);all++;if(b.avg>a.avg)better++}say(`${better} of ${all}`)}
 for(const q of finalists(gate(A[0]))){const c=q.c,t=kept[c.i],nw=t.filter(r=>r.t0>=NEW0),yr={};for(const r of t)(yr[new Date(r.t0*1000).getUTCFullYear()]??=[]).push(r);
  const av=t.map(r=>r.atr).sort((a,b)=>a-b),v1=av[av.length/3|0],v2=av[2*av.length/3|0];
  say(`\n=== ${label(c)}: ${passNew(A[0],c)?'PASS':'FAIL'} ===`);
  say(`selected on  ${st(t.filter(r=>r.t0<NEW0))}\nunseen       ${st(nw)}\n unseen half 1 ${st(nw.filter(r=>r.t0<NEWMID))}\n unseen half 2 ${st(nw.filter(r=>r.t0>=NEWMID))}`);
  say('by year: '+Object.entries(yr).map(([y,a])=>`${y} PF ${st(a).split('PF ')[1]} (${a.length})`).join(' | '));
  say(`long ${st(t.filter(r=>r.g>0))}\nshort ${st(t.filter(r=>r.g<0))}`);
  say(`coin volatility: low ${st(t.filter(r=>r.atr<v1))} | mid ${st(t.filter(r=>r.atr>=v1&&r.atr<v2))} | high ${st(t.filter(r=>r.atr>=v2))}`)}
 fs.writeFileSync('research43-output.txt',out.join('\n'))}
