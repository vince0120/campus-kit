'use strict';
// Random dense stress tests, deliberately independent of class timetables.
const S=require('../docs/swap/solve.js');
const P=require('../docs/swap/plan.js');
const M=require('../docs/swap/mip.js')(S);
const open=require('../docs/swap/engine.js');
const {localHighsFactory,SwapWasm}=require('../docs/swap/vendor/highs.js');
const assert=require('node:assert/strict');
let seed=499731;
function rnd(k){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*k);}
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const specs=[[160,6,1,3],[24,3,2,2],[50,3,2,3],[30,4,2,3],[60,5,2,3],[80,3,3,2],[70,8,3,4],[160,8,4,4]];
(async()=>{
 const engine=await open(SwapWasm,localHighsFactory);
 console.log('people x sections x activities x choices, mode, moves, counts, exact, maximum people proven, time (ms)');
 for(const [n,s,k,r] of specs){
   const people=range(n,()=>{
     const from=range(k,()=>String(rnd(s))),options=[];
     for(let i=0;i<r*10&&options.length<r;i++){
       const op=range(k,()=>String(rnd(s)));
       if(![from,...options].some(z=>z.join('.')===op.join('.')))options.push(op);
     }
     return {from,options};
   });
   for(const mode of ['cycle','pair']){
     const t=performance.now(),cfg={mode,limit:400};
     const first=S.solve(people,cfg);
     const seconds=mode==='pair'&&n>=90&&k>=3?10:6;
     const q=first.exact?first:M.result(engine,people,cfg,first,seconds);
     const p=P.explain({people,subjects:range(k,i=>i),issues:[]},mode,[],q);
     assert.deepEqual(q.counts,p.counts);
     console.log([n,s,k,r].join('x'),mode,p.moves,p.counts.join('/'),q.exact,
       Boolean(q.exact||q.countExact),Math.round(performance.now()-t));
   }
 }
 if(process.argv.includes('--dense')){
   // Extra pair-only trials, separate seeds from the cases used in development.
   for(const trial of [220733,220739,220747,220753,220759,220763]){
     seed=trial;
     const make=()=>range(4,()=>String(rnd(8)));
     const people=range(160,()=>{
       const from=make(),options=[];
       while(options.length<4){
         const v=make();
         if(![from,...options].some(z=>v.join()===z.join()))options.push(v);
       }
       return {from,options};
     });
     const cfg={mode:'pair',limit:400};
     const first=S.solve(people,cfg);
     const q=first.exact?first:M.result(engine,people,cfg,first,10);
     const result=P.explain({people,subjects:[0,1,2,3],issues:[]},'pair',[],q);
     assert.deepEqual(result.counts,q.counts);
     console.log('Extra dense',trial,q.moves,q.exact,Boolean(q.exact||q.countExact));
   }
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
