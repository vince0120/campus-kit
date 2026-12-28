'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const I=require('../docs/swap/input.js');
const S=require('../docs/swap/solve.js');
const P=require('../docs/swap/plan.js');
const M=require('../docs/swap/mip.js')(S);
const open=require('../docs/swap/engine.js');
const {localHighsFactory,SwapWasm}=require('../docs/swap/vendor/highs.js');
async function run(){
 const h=await open(SwapWasm,localHighsFactory);
 const cases=JSON.parse(fs.readFileSync(0,'utf8'));
 const outputs=[];
 for(const {src,excluded=[],force=null} of cases){
   const data=I.parse(src);
   const conflict=data.issues.map(v=>[v.i,v.r]);
   const results={conflict};
   for(const mode of ['cycle','pair']){
     const start=performance.now();
     const cfg={...I.config(data,mode,excluded,force),limit:400};
     const seed=S.solve(data.people,cfg);
     const a=seed.exact?seed:M.result(h,data.people,cfg,seed,6);
     const p=P.build(src,mode,excluded,a,data);
     assert.equal(p.groups.reduce((n,g)=>n+g.people.length,0),a.moves);
     assert.deepEqual(p.counts,a.counts);
     const circuits=p.groups.flatMap(g=>g.circuits);
     assert(circuits.every(c=>c.ring.length>=2&&(mode==='cycle'||c.ring.length===2)));
     for(let i=0;i<data.people.length;i++){
       const courseChanges=p.next[i].flatMap((s,k)=>s===data.people[i].from[k]?[]:[k]);
       const explained=circuits.flatMap(c=>c.ring.filter(e=>e.i===i).map(e=>e.k));
       assert.deepEqual(explained.sort(),courseChanges);
     }
     results[mode]={picks:a.picks,counts:a.counts,exact:a.exact,seed:seed.moves,
       mip:!!a.mip,met:a.met,impossible:a.impossible||a.exact&&!a.met,
       groups:p.groups.length,millis:Math.round(performance.now()-start)};
   }
   outputs.push(results);
 }
 console.log(JSON.stringify({highs:h.version.string,outputs}));
}
run().catch(e=>{console.error(e.message,e.where,e.line);process.exitCode=1;});
