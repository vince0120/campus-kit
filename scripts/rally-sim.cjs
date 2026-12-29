'use strict';
// Compare queue policies on identical, synthetic court release times.
const Q=require('../docs/rally/core'),a=require('node:assert/strict');
function rng(seed){
 let x=seed>>>0;
 return limit=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*limit);};
}
function schedule(courts,seed){
 const rand=rng(seed),events=[];
 for(let court=0;court<courts;court++){
   let minute=0;
   for(;;){
     const span=8+rand(9);
     if(minute+span>120)break;
     events.push({at:minute*60,court,end:false});
     minute+=span;events.push({at:minute*60,court,end:true});
   }
 }
 return events.sort((a,b)=>a.at-b.at||Number(b.end)-Number(a.end)||a.court-b.court);
}
function run(schedule,n,courts,mode,even){
 const policy=mode==='adjacent'?'fifo':mode;
 const people=Array.from({length:n},(_,i)=>({name:'P'+i,level:1+(i%3)}));
 const s=Q.make({people,courts,mode:policy,even}),started=new Map();
 let reused=0,passes=0,gap=0,delay=0,maxCalls=0;
 const waits=[];
 for(const u of schedule){
   if(u.end){
     Q.apply(s,{type:'end',court:u.court,at:u.at,score:null,rest:[]});continue;
   }
   const picks=Q.choices(s),pick=mode==='adjacent'?picks.find(x=>x.order.at(-1)===1):picks[0];
   if(!pick)throw Error('Empty court');
   for(const [i,id] of s.queue.entries()){
     if(!started.has(id))started.set(id,[s.starts,Q.bound(i+1,policy)]);
     const [at,bound]=started.get(id);a.ok(s.starts-at<bound);
     if(s.players[id].passed)a.ok(pick.ids.includes(id));
   }
   const m=s.starts;
   for(const id of pick.ids){
     maxCalls=Math.max(maxCalls,m+1-started.get(id)[0]);started.delete(id);
     waits.push((u.at-s.players[id].since)/60);
   }
   passes+=pick.passed.length;
   if(pick.passed.length)delay++;
   reused+=pick.pair.filter(Boolean).length;gap+=pick.gap;
   Q.apply(s,{type:'start',court:u.court,ids:pick.ids,at:u.at});
 }
 const counts=s.players.map(p=>p.games);
 a.equal(s.finished.length,s.starts);
 a.equal(counts.reduce((a,b)=>a+b,0),s.starts*4);
 return {games:s.starts,reused,passes,delay,gap,waits,maxCalls,spread:Math.max(...counts)-Math.min(...counts)};
}
function summary(runs){
 const sum=k=>runs.reduce((n,r)=>n+r[k],0);
 const waits=runs.flatMap(r=>r.waits).sort((a,b)=>a-b),q=p=>waits[Math.ceil(waits.length*p)-1];
 const plays=sum('games');
 return {runs:runs.length,plays,teams:plays*2,reused:sum('reused'),bypasses:sum('passes'),callsWithBypasses:sum('delay'),
   P50:q(.5),P95:q(.95),max:q(1),maxCalls:Math.max(...runs.map(r=>r.maxCalls)),
   spread:(sum('spread')/runs.length).toFixed(3),gap:(sum('gap')/plays).toFixed(3)};
}
for(const [mode,even] of [['adjacent',false],['fifo',false],['mix',false],['mix',true]]){
 const samples=[];
 for(let c=1;c<=4;c++)for(const extra of [2,4,5,8])for(let j=0;j<32;j++){
   const durations=schedule(c,c*15485863+extra*32452843+j);
   samples.push(run(durations,4*c+extra,c,mode,even));
 }
 console.log(mode,even,JSON.stringify(summary(samples)));
}
