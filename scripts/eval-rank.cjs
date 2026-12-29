'use strict';
const fs=require('node:fs'),X=require('../docs/rank/engine.js');
const batches=JSON.parse(fs.readFileSync(0,'utf8'));
const result=batches.map(d=>{
 const start=performance.now(),r=X.solve(d),elapsed=performance.now()-start;
 let examples=0;
 for(const mode of ['sum','worst']){
   const best=r[mode];
   for(const p of best.rows){
     for(const t of p.options.concat(p.canWait?['']:[]))if(t!==p.topic){
       const alt=best.witness(p.id,t);
       if(!alt.changes.length||alt.metrics.count!==best.metrics.count)throw Error('Invalid alternative');
       examples++;
     }
   }
 }
 const fixes=r.cut.fixes.map(steps=>{
   const {test}=X.simulate(r,steps.map(s=>({...s,cap:s.cap+1})));
   if(test.sum.metrics.count!==r.sum.metrics.count+1)throw Error('No improvement');
   return steps.map(x=>x.kind+'/'+x.id);
 });
 return {elapsed,examples,sum:r.sum,worst:r.worst,fixes};
});
process.stdout.write(JSON.stringify(result));
