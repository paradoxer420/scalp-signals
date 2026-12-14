// test51: the swing forward log records every entry of the last two days, including trades already stopped out (research50: logging only
// open trades showed PF 1.61 where the rule made 1.35), and the carry basket picks coins the way research47 did. Usage: node test51.mjs
import assert from 'node:assert';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const grab=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>0&&j>i,'marker '+a);return html.slice(i,j)};
const {swingRun,swingRecent}=new Function(grab('const ema=','\nfunction rsi')+'\n'+grab('function atr(','\nconst P=')+'\n'+grab('function swingRun(','\nconst swRisk=')+';return{swingRun,swingRecent}')();
const {carryUniverse}=new Function(grab('const CRY_H=','// end of carry logic')+';return{carryUniverse}')();
const D=86400,t0=Date.parse('2026-01-01')/1000;

// 70 flat days, a breakout close, entry next open, and a crash through the stop on the entry day itself
const K=Array.from({length:73},(_,i)=>({t:t0+i*D,o:100,h:101,l:99,c:100,v:1}));
Object.assign(K[70],{h:106,l:99.5,c:105});Object.assign(K[71],{o:105,h:105.5,l:90,c:92});Object.assign(K[72],{o:92,h:93,l:91,c:92});
const r=swingRun(K,false,0.0005),q=swingRun(K,false,0.0005,1),now=K[72].t+3600;
assert(r.pos===null,'the trade is already stopped, so an open-positions-only log would record nothing');
const got=swingRecent(r,q,now);
assert(got.length===1,'the stopped entry is still logged');
const x=got[0];assert(x.k==='flip'&&x.t0===K[71].t&&x.e===105&&x.sl>95&&x.sl<100&&x.r<0&&x.x1===K[72].t,'with its entry, stop, result and exit time');
assert(swingRecent(r,q,K[71].t+3*D).length===0,'entries older than two days are not logged, win or lose');
// a pullback entry made while the same coin's trend flip is held is skipped
const flip={t0:100,g:1,e:1,sl:0.9},pb=[{t0:150,g:1,e:1,sl:0.9},{t0:250,g:1,e:1,sl:0.9}];
assert.deepEqual(swingRecent({T:[{...flip,x1:200,r:0}],pos:null},{T:pb,pos:null},300).map(x=>x.k+x.t0),['flip100','pb250']);

// carry coins: listed 90+ days, $2M+ a day, 30 biggest by the median of the 30 days before today
const today=t0+200*D,KC={},coins=[];
const add=(s,days,vol,todayVol=vol)=>{coins.push(s);KC[s]=Array.from({length:days},(_,i)=>({t:today-(days-1-i)*D,o:1,c:1,v:i===days-1?todayVol:vol}))};
for(let i=0;i<30;i++)add('C'+i,200,(10+i)*1e6);
add('NEW',50,500e6);add('PUMP',200,3e6,900e6);add('THIN',200,1e6);
const u=carryUniverse(coins,KC,today);
assert(u.length===30&&u[0]==='C29','30 coins, the busiest first');
assert(!u.includes('NEW'),'listed under 90 days: out');
assert(!u.includes('PUMP'),"today's volume does not count");
assert(!u.includes('THIN'),'under $2M a day: out');
console.log('test51 PASS');

// the plan's sizes: research50 section 8 multipliers on the account; a basket often enough only if each coin clears the minimum order
const {planSizes,PLAN_TEST}=new Function(grab('const PLAN=','// end of plan logic')+';return{planSizes,PLAN_TEST}')();
const a=planSizes(1000,1);assert(Math.abs(a.side-85)<1e-9&&a.every===7&&Math.abs(a.coin-85/2/6)<1e-9&&Math.abs(a.listing-7.2)<1e-9&&Math.abs(a.bounce-28)<1e-9,'$1000 at 1x: weekly baskets');
const b=planSizes(10000,3);assert(b.every===2&&Math.abs(b.coin-2550/7/6)<1e-9,'a big account adds one every 2 days');
assert(planSizes(100,1).every===0,'too small: no basket');
for(const [acc,t] of[[500,0],[1000,7],[3000,2],[10000,'L2']])assert(planSizes(acc,1).tier===t,'tier at $'+acc);
assert(planSizes(10000,1,6,100).tier===2,'a $100 BTC minimum pushes $10k back to no listing');
// the figures shown are the ones research50 measured with the removed coins
const lines=fs.readFileSync('research55-plan-output.txt','utf8').split('\n');
for(const[t,head]of[['L2','L2 $7k+: same, $5-minimum coins:'],['2','2 $3k-7k:'],['7','7 $850-3k:'],['0','0 under $850:']]){
 const m=lines.find(l=>l.startsWith(head)).match(/: ([\d.]+)%\/yr.*?worst drop -([\d.]+)%.*?losing year (\d+)%/);
 assert.deepStrictEqual(PLAN_TEST[t],[+m[1],+m[2],'1 in '+Math.round(100/m[3])],'plan figures, tier '+t)}
console.log('test51 plan PASS');
