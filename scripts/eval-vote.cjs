'use strict';
// Deterministic synthetic stress test. This cannot estimate real classroom accuracy.
const scene=require('../tests/vote-fixture.cjs'),{locate}=require('../docs/vote/scan.js');
let seed=Number(process.argv[2]||617243);
if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Expected a 32-bit seed');
console.log({seed});
const unit=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const between=(a,b)=>a+unit()*(b-a);
function blur(f,n){
 const {w,h,pixels}=f,temp=new Uint8Array(pixels);
 for(let j=0;j<n;j++){
   for(let i=1;i<w*h-1;i++)temp[i]=(pixels[i-1]+2*pixels[i]+pixels[i+1]+2)>>2;
   for(let i=w;i<w*(h-1);i++)pixels[i]=(temp[i-w]+2*temp[i]+temp[i+w]+2)>>2;
 }
 return f;
}
for(const level of ['clear','difficult','negative']){
 const metrics={level,scenes:100,cards:0,correct:0,missed:0,wrong:0,extra:0};
 for(let k=0;k<metrics.scenes;k++){
   const hard=level==='difficult',none=level==='negative';
   const ids=Array.from({length:64},(_,i)=>i+1);
   const tags=Array.from({length:16},(_,i)=>({
     id:ids.splice(Math.floor(unit()*ids.length),1)[0],
     choice:'ABCD'[Math.floor(unit()*4)],mirror:k%2===1,
     x:106+(i%4)*212+between(-4,4),y:106+(i>>2)*212+between(-4,4),
     size:between(hard?32:72,hard?78:94),aspect:between(hard ? .72 : .92,1.06),
     p:between(-.16,.16),q:between(-.14,.14),roll:between(hard?-34:-18,hard?34:18),
     dark:between(14,hard?85:49),light:between(hard?140:190,243),
     flip:none?0x21f3f:0
   }));
   const frame=blur(scene(848,848,tags,{noise:hard?42:22,seed,background:Math.round(between(48,176))}),hard?k%7:k%3);
   const found=locate(frame);
   if(!none){
     for(const tag of tags){
       const i=found.findIndex(v=>Math.hypot(v.corners.reduce((s,p)=>s+p[0],0)/4-tag.x,v.corners.reduce((s,p)=>s+p[1],0)/4-tag.y)<30);
       metrics.cards++;
       if(i<0){metrics.missed++;continue;}
       const [v]=found.splice(i,1);
       metrics[v.id===tag.id&&v.choice===tag.choice?'correct':'wrong']++;
     }
   }
   metrics.extra+=found.length;
 }
 console.log(metrics);
 if(metrics.wrong||metrics.extra)process.exitCode=1;
}
