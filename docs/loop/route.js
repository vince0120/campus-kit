'use strict';
// Internally stations are zero-based. A head identifies the original
// question whose answer is printed at the top of that station.
const LoopRoute=(()=>{
 const invalid=(condition,key='order',at=0)=>{
   if(!condition)throw Object.assign(Error(key),{at});
 };
 const ids=n=>Array.from({length:n},(_,i)=>i);
 function validate(order,n){
   invalid(Number.isInteger(n)&&n>=3&&n<=24,'count');
   invalid(Array.isArray(order)&&order.length===n&&new Set(order).size===n&&order.every(i=>Number.isInteger(i)&&i>=0&&i<n));
 }
 function rotate(order,start){
   const i=order.indexOf(start);
   invalid(i>=0,'start');return order.slice(i).concat(order.slice(0,i));
 }
 function head(order){
   validate(order,order.length);
   const out=[];
   for(const [i,station] of order.entries())out[station]=order[(i+order.length-1)%order.length];
   return out;
 }
 function examine(heads){
   const n=heads.length;
   validate(heads,n);
   const next=[],seen=new Set(),cycles=[];
   for(const [at,from] of heads.entries())next[from]=at;
   for(let k=0;k<n;k++){
     if(seen.has(k))continue;
     const path=[];
     for(let j=k;!seen.has(j);j=next[j]){
       seen.add(j);path.push(j);
     }
     cycles.push(path);
   }
   // Interchange destinations belonging to two different cycles. Each
   // swap joins two components. Fewer than c - 1 swaps cannot join c cycles.
   const swaps=[],fixed=heads.slice();
   for(let i=1;i<cycles.length;i++){
     const u=cycles[0][0],v=cycles[i][0];
     swaps.push([u,v]);[fixed[u],fixed[v]]=[fixed[v],fixed[u]];
   }
   return {next,cycles,swaps,fixed};
 }
 function shuffle(n,round){
   invalid(Number.isInteger(round)&&round>=1&&round<=9999,'round');
   const out=ids(n);
   validate(out,n);
   // Mixed-radix shuffle, anchored at station 1. The stride is coprime
   // to all of our radices. Rounds repeat after (n - 1)! possible tours.
   let state=982451653+(round-1)*1000003;
   for(let i=n-1;i>1;i--){
     const j=1+state%i;
     state=Math.floor(state/i);
     [out[i],out[j]]=[out[j],out[i]];
   }
   return out;
 }
 function trace(raw){
   invalid(typeof raw==='string'&&raw.length<=2048,'trace');
   const tokens=raw.normalize('NFKC').trim().split(/(?:->|[→➜,;\s、，；])+/u);
   invalid(tokens.length>=1&&tokens.length<=80&&tokens.every(s=>/^\d{1,2}$/.test(s)),'trace');
   return tokens.map(s=>Number(s)-1);
 }
 function replay(order,stations){
   const n=order.length;
   validate(order,n);
   invalid(Array.isArray(stations)&&stations.length&&stations.length<=80,'trace');
   const route=examine(head(order)).next;
   const visited=new Set();
   for(let i=0;i<stations.length;i++){
     const from=stations[i-1],to=stations[i],need=i&&i<=n?route[from]:null;
     let reason='';
     if(!Number.isInteger(to)||to<0||to>=n)reason='outside';
     else if(i>n)reason='past';
     else if(i&&to!==need)reason=to===stations[0]?'early':visited.has(to)?'repeat':'wrong';
     if(reason)return {reason,i,from,to,need,visited:[...visited],unseen:ids(n).filter(v=>!visited.has(v))};
     visited.add(to);
   }
   const i=stations.length,from=stations[i-1],complete=i===n+1;
   return {reason:complete?'done':i===n?'close':'partial',i,from,need:complete?null:route[from],
     visited:[...visited],unseen:ids(n).filter(v=>!visited.has(v))};
 }
 function groups(order,n){
   validate(order,order.length);invalid(Number.isInteger(n)&&n>0&&n<=48,'groups');
   return ids(n).map(i=>order[Math.floor(i*order.length/n)]);
 }
 return {ids,invalid,validate,head,rotate,examine,shuffle,trace,replay,groups};
})();
if(typeof module==='object')module.exports=LoopRoute;
