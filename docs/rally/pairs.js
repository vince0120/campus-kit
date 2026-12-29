'use strict';
// Indices at the front of the waiting line, not player IDs, define admission.
// Each legal quartet has exactly three unordered ways to form its two teams.
const RallyPairs=(()=>{
 const bound=(place,mode='mix')=>Math.ceil((place+(mode==='mix'?2:0))/4);
 const rank=(pick,even)=>[even?pick.gap:0,pick.repeat,pick.total,pick.distance,pick.against,pick.opponents,...pick.order];
 function compare(a,b){
   for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
   return 0;
 }
 function choices(s){
   if(s.queue.length<4)return [];
   const size=Math.min(s.mode==='mix'?6:4,s.queue.length),all=[];
   const level=id=>s.players[id].level;
   function add(slots){
     const chosen=slots.map(i=>s.queue[i]),last=slots.at(-1);
     const passed=s.queue.slice(0,last).filter(x=>!chosen.includes(x));
     if(passed.some(x=>s.players[x].passed))return;
     const distance=slots.reduce((sum,k)=>sum+k,0)-6;
     for(let i=1;i<4;i++){
       const [j,k]=[1,2,3].filter(z=>z!==i);
       const [a,b,c,d]=[0,i,j,k].map(t=>chosen[t]);
       const x=s.partner[a][b],y=s.partner[c][d];
       const opp=[s.opponent[a][c],s.opponent[a][d],s.opponent[b][c],s.opponent[b][d]];
       const pick={
         ids:[a,b,c,d],slots,order:[...slots,i],passed,distance,
         pair:[x,y],repeat:Math.max(x,y),total:x+y,
         against:Math.max(...opp),opponents:opp.reduce((v,n)=>v+n,0),
         gap:Math.abs(level(a)+level(b)-level(c)-level(d))
       };
       pick.rank=rank(pick,s.even);
       all.push(pick);
     }
   }
   for(let i=2;i<size-1;i++)for(let j=i+1;j<size;j++)add([0,1,i,j]);
   return all.sort((a,b)=>compare(a.rank,b.rank));
 }
 function paired(s,ids){
   const [a,b,c,d]=ids;
   for(const [u,v] of [[a,b],[c,d]]){s.partner[u][v]++;s.partner[v][u]++;}
   for(const u of [a,b])for(const v of [c,d]){s.opponent[u][v]++;s.opponent[v][u]++;}
 }
 return {bound,choices,paired};
})();
if(typeof module!=='undefined')module.exports=RallyPairs;
