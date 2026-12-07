// research39: invented rules made from the nearest misses of research38 (no single feature survived there, so these are a POST-HOC idea, judged strictly).
// PRE-REGISTERED before this ran. Three variants, nothing tuned afterwards. Features are ranked among the top 30 coins each hour (0 = lowest, 1 = highest).
//  N1 SNAPBACK : score = -rank(past 1h)                        buy what just fell most in the last hour, sell what just jumped most
//  N2 BLEND    : score = rank(past 7d) + rank(place in 7d range) - rank(past 1h) - rank(volume spike)
//  N3 DIP      : only coins whose week is in the top third AND last hour in the bottom fifth go long (mirror short)
// Every hour: long the 3 best scores, short the 3 worst; entry next open; hold 24 hours; disaster stop 10% (0.1% worse fill); one open trade per coin and side.
// Costs 0.05% fee + 0.05% slippage per side, actual funding.
// GATE (on 2022-01 .. 2026-08): only the best rule goes to the holdout, and only if its profit factor there is above 1 overall and in at least 4 of the 5 years. Otherwise the holdout stays unopened.
// PASS on the holdout (2026-09-01 on) = 200+ trades and profit factor above 1 in both halves.
// Tried before this: about 51 rule variants plus the scan tests of research38 (72 distinct: '24h move beyond BTC' ranks coins exactly like 'past 24h'). Note added after the run.
// Usage: node --max-old-space-size=8192 research39.mjs
import fs from 'node:fs';
import {fsum} from './research35.mjs';
import {series,panel,H1,CUT,START} from './research38.mjs';
const COST=0.002,DIS=0.10,SPEN=0.001,HOLD=24,K=3;
const rank=(rows,k)=>{const o=[...rows.keys()].sort((a,b)=>rows[a].f[k]-rows[b].f[k]),r=[];o.forEach((j,i)=>r[j]=i/(rows.length-1));return r};
export const RULES={
 N1:rows=>{const a=rank(rows,0);return rows.map((_,i)=>({long:-a[i],short:a[i]}))},
 N2:rows=>{const w=rank(rows,4),p=rank(rows,11),h=rank(rows,0),v=rank(rows,7);return rows.map((_,i)=>{const s=w[i]+p[i]-h[i]-v[i];return{long:s,short:-s}})},
 N3:rows=>{const w=rank(rows,4),h=rank(rows,0);return rows.map((_,i)=>({long:w[i]>=2/3&&h[i]<=0.2?-h[i]:null,short:w[i]<=1/3&&h[i]>=0.8?h[i]:null}))}};

function trade(R,at,s,t0,g){const i=at.get(t0);if(i===undefined)return null;const e=R[i][1],sl=e*(1-g*DIS);
 for(let j=i;j<i+HOLD;j++){const k=R[j];if(!k)return null;
  if(g>0?k[3]<=sl:k[2]>=sl){const ex=g>0?Math.min(sl,k[1]):Math.max(sl,k[1]),tx=k[0]+H1/2;return{s,g,t0,tx,net:g*(ex/e-1)-COST-SPEN-g*fsum(s,t0,tx),stopped:true}}}
 const x=R[i+HOLD];if(!x)return null;return{s,g,t0,tx:x[0],net:g*(x[1]/e-1)-COST-g*fsum(s,t0,x[0])}}

function run(S,P,rule){const busy=new Map(),T=[],at={};
 for(const [t,rows] of P){if(rows.length<20)continue;const sc=rule(rows),t0=t+H1;
  for(const [side,g] of[['long',1],['short',-1]]){
   const picks=rows.map((r,i)=>[sc[i][side],r.s]).filter(x=>x[0]!==null).sort((a,b)=>b[0]-a[0]).slice(0,K);
   for(const [,s] of picks){if((busy.get(s+side)||0)>t0)continue;const R=S[s],m=at[s]??=new Map(R.map((k,i)=>[k[0],i])),x=trade(R,m,s,t0,g);if(!x)continue;busy.set(s+side,x.tx);T.push(x)}}}
 return T}
const pf=a=>{let w=0,l=0;for(const t of a)t.net>0?w+=t.net:l-=t.net;return l?w/l:a.length?99:0};
const stat=a=>a.length?`n=${a.length} win ${(100*a.filter(t=>t.net>0).length/a.length).toFixed(0)}% net ${(100*a.reduce((x,t)=>x+t.net,0)/a.length).toFixed(3)}% PF ${pf(a).toFixed(2)}`:'n=0';

if(process.argv[1].endsWith('research39.mjs')){
 const out=[],say=x=>{out.push(x);console.log(x)};
 let S=series(CUT),P=panel(S,[],START,CUT);const gate=[];
 for(const [id,rule] of Object.entries(RULES)){const T=run(S,P,rule),yr={};for(const t of T)(yr[new Date(t.t0*1000).getUTCFullYear()]??=[]).push(t);
  const good=Object.values(yr).filter(a=>pf(a)>1).length;
  say(`\n=== ${id}, 2022-01..2026-08 ===\nall   ${stat(T)}\nlong  ${stat(T.filter(t=>t.g>0))} | short ${stat(T.filter(t=>t.g<0))}\nby year: ${Object.entries(yr).map(([y,a])=>`${y} PF ${pf(a).toFixed(2)} net ${(100*a.reduce((x,t)=>x+t.net,0)/a.length).toFixed(2)}%`).join(' | ')}`);
  if(pf(T)>1&&good>=4)gate.push([pf(T),id])}
 const best=gate.sort((a,b)=>b[0]-a[0])[0];
 if(!best)say('\nGATE: no rule qualifies. The holdout stays unopened.');
 else{const id=best[1],end=Date.now()/1000;S=series(end);P=panel(S,[],CUT,end);const T=run(S,P,RULES[id]).sort((a,b)=>a.t0-b.t0),c=T.length?(T[0].t0+T.at(-1).t0)/2:0,o=T.filter(t=>t.t0<c),w=T.filter(t=>t.t0>=c);
  say(`\n=== HOLDOUT ${id}, 2026-09-01 on: ${T.length>=200&&pf(o)>1&&pf(w)>1?'PASS':'FAIL'} ===\nall   ${stat(T)}\nolder ${stat(o)}\nnewer ${stat(w)}\nlong  ${stat(T.filter(t=>t.g>0))} | short ${stat(T.filter(t=>t.g<0))}`)}
 fs.writeFileSync('research39-output.txt',out.join('\n'))}
