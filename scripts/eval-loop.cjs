'use strict';
// Test the minimum swap count without using the cycle-count formula.
// BFS starts simultaneously at every already connected label assignment.
const a=require('node:assert/strict'),R=require('../docs/loop/route');
function* permutations(items){
 if(items.length===0){yield [];return;}
 for(const [i,v]of items.entries()){
   for(const p of permutations(items.slice(0,i).concat(items.slice(i+1))))yield [v,...p];
 }
}
function one(heads){
 const walk=[];
 for(let here=0;here>=0&&!walk.includes(here);here=heads.indexOf(here))walk.push(here);
 return walk.length===heads.length&&heads.indexOf(walk.at(-1))===0;
}
let total=0,connected=0,walks=0,rounds=0,steps=0;
for(let n=3;n<=8;n++){
 const cards=Array.from(permutations(R.ids(n)));
 const queue=cards.filter(one),start=queue.length;
 const dist=new Map(queue.map(v=>[v.join(),0]));
 for(let k=0;k<queue.length;k++){
   const v=queue[k],d=dist.get(v.join());
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
     const alt=v.slice();[alt[i],alt[j]]=[alt[j],alt[i]];
     const key=alt.join();
     if(dist.has(key))continue;
     queue.push(alt);dist.set(key,d+1);
   }
 }
 a.equal(dist.size,cards.length);
 const histogram=Array(n).fill(0);
 for(const v of cards){
   const x=R.examine(v),temp=v.slice();
   a.equal(x.swaps.length,dist.get(v.join()));
   histogram[x.swaps.length]++;
   for(const [i,j] of x.swaps){
     [temp[i],temp[j]]=[temp[j],temp[i]];steps++;
   }
   a.ok(one(temp));a.deepEqual(temp,x.fixed);
   if(!x.swaps.length){
     a.deepEqual(R.head(x.cycles[0]),v);
     for(let j=0;j<n;j++){
       const path=[j];
       for(let k=0;k<n;k++)path.push(v.indexOf(path.at(-1)));
       a.equal(R.replay(x.cycles[0],path).reason,'done');
       a.equal(R.replay(x.cycles[0],path.slice(0,-1)).reason,'close');
       const at=1+j;
       path[at]=(path[at]+1)%n;
       const test=R.replay(x.cycles[0],path);
       a.equal(test.i,at);a.notEqual(test.reason,'done');walks++;
     }
   }
 }
 const all=new Set();
 for(let i=1;i<=start;i++){
   const order=R.shuffle(n,i);a.ok(one(R.head(order)));all.add(order.join());
 }
 a.equal(all.size,start);
 total+=cards.length;connected+=start;rounds+=all.size;
 console.log(n,cards.length,start,histogram.join(','));
}
console.log({total,connected,walks,rounds,steps});
