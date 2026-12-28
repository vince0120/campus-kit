'use strict';
// Encode a complete ranked combination as one binary variable. Only numeric
// coefficients enter the Wasm solver. Section names and student codes stay
// outside the model. Verify every returned choice with integer arithmetic.
function createSwapMIP(core){
 function compile(people,cfg,seed){
   const {rows}=core.readConfig(people,{...cfg,force:null});
   core.trim(rows);
   const lines=new Map(),n=people.length;
   const starts=[0],indices=[],values=[],mapping=[],colCost=[],colLower=[],initial=[];
   let fixed=!cfg.force;
   for(const row of rows){
     for(const option of row.choices){
       if(!option.r)continue;
       const force=cfg.force&&row.i===cfg.force[0]&&option.r===cfg.force[1];
       if(force)fixed=true;
       indices.push(row.i);values.push(1);
       for(const [k,d] of option.terms){
         if(!lines.has(k))lines.set(k,n+lines.size);
         indices.push(lines.get(k));values.push(d);
       }
       mapping.push([row.i,option.r]);
       colCost.push(option.score-row.choices[0].score);
       colLower.push(force?1:0);
       initial.push(Number(seed.picks[row.i]===option.r));
       starts.push(indices.length);
     }
   }
   const numRows=n+lines.size,numCols=mapping.length;
   const model={numRows,numCols,sense:-1,colCost,colLower,
     colUpper:Array(numCols).fill(1),integrality:Array(numCols).fill(1),
     rowLower:Array(numRows).fill(0),rowUpper:Array(numRows).fill(0).fill(1,0,n),
     matrix:{format:'csc',numRows,numCols,starts,indices,values}};
   return {model,mapping,initial,fixed};
 }
 // A feasibility phase forbids the trivial all-stay solution. This
 // auxiliary constraint is discarded before preference optimization.
 function requireMovement(data,n){
   const {indices,values,starts}=data.matrix;
   const matrix={format:'csc',numRows:data.numRows+1,numCols:data.numCols,indices:[],values:[],starts:[0]};
   for(let j=0;j<data.numCols;j++){
     matrix.indices.push(indices[starts[j]],data.numRows);
     matrix.values.push(1,1);
     for(let a=starts[j]+1;a<starts[j+1];a++){
       matrix.indices.push(indices[a]);matrix.values.push(values[a]);
     }
     matrix.starts.push(matrix.values.length);
   }
   return {...data,numRows:matrix.numRows,matrix,rowLower:[...data.rowLower,1],rowUpper:[...data.rowUpper,n]};
 }
 function result(engine,people,cfg,seed,seconds=5){
   const {model:data,mapping,initial,fixed}=compile(people,cfg,seed);
   if(!fixed)return {...seed,impossible:true};
   if(!mapping.length)return seed;
   const n=people.length,live=new Set(mapping.map(([i])=>i));
   const cost=data.colCost.slice();
   const codes=engine.constants.modelStatus,phases=[];
   const now=()=>performance.now()/1000,deadline=now()+seconds;
   let best=seed,score=seed.met?initial.reduce((s,v,i)=>s+cost[i]*v,0):-1;
   let maxMoves=live.size,impossible=false;
   const before=()=>Math.max(.01,deadline-now());
   function attempt(kind,budget,randomSeed=1,upper=n){
     const all=kind==='all'||(best.met&&best.moves===live.size);
     const ranked=kind==='rank';
     const lo=data.rowLower.slice();
     if(all)for(const i of live)lo[i]=1;
     // Remove the constant gain per moved student if every live row is
     // already required. Smaller cost ranges help on highly tied inputs.
     const constant=all&&ranked?(n+1)**4:0;
     const positive=kind==='positive';
     const objective=ranked?cost.map(v=>v-constant):cost.map(()=>positive?0:1);
     const base={...data,colCost:objective,rowLower:lo};
     const problem=positive?requireMovement(base,upper):base;
     return engine.withModel(problem,model=>{
       const seconds=Math.min(budget,before());
       if(positive)model.options.set({output_flag:false,time_limit:seconds,presolve:'off',
         mip_max_improving_sols:1,mip_heuristic_effort:.5,random_seed:randomSeed});
       else model.options.set({output_flag:false,mip_rel_gap:0,mip_abs_gap:0,
         time_limit:seconds,random_seed:0,mip_heuristic_effort:.17});
       if(!positive&&best.met&&(!all||best.moves===live.size)){
         model.setSolution({colValue:mapping.map(([i,r])=>Number(best.picks[i]===r))});
       }
       model.run();
       const status=model.getModelStatus();
       phases.push({kind,status});
       if(status===codes.infeasible){
         if(positive&&upper<n)return;
         if(all)maxMoves=Math.min(maxMoves,live.size-1);
         else if(cfg.force&&!best.met)impossible=true;
         return;
       }
       if(model.info.get('primal_solution_status')!==engine.constants.solutionStatus.feasible)return;
       const picks=Array(n).fill(0),cols=model.getSolution().colValue;
       if(cols.length!==mapping.length)throw Error('model');
       let merit=0,value=0;
       for(const [j,[i,r]] of mapping.entries()){
         const x=cols[j];
         if(!Number.isFinite(x)||Math.min(Math.abs(x),Math.abs(x-1))>1e-5)throw Error('integer');
         if(x<.5)continue;
         if(picks[i])throw Error('choice');
         picks[i]=r;
         merit+=cost[j];value+=objective[j];
       }
       if(cfg.force&&picks[cfg.force[0]]!==cfg.force[1])throw Error('fixed');
       const report=core.inspect(people,picks,seed.mode,cfg.skip);
       if(positive&&!report.moves)throw Error('movement');
       if(all&&report.moves!==live.size)throw Error('all');
       const proven=status===codes.optimal&&Math.abs(value-model.getObjectiveValue())<.01;
       if(proven&&kind==='count')maxMoves=report.moves;
       if(merit<score)return;
       score=merit;
       best={...seed,...report,met:true,picks,exact:ranked&&proven};
     });
   }
   // A zero-move schedule is trivial to construct. For highly coupled
   // instances seek a nontrivial incumbent before optimizing preferences.
   if(live.size>=16&&(!best.met||best.moves<live.size)){
     const dense=seed.mode==='pair'&&live.size>=90&&data.numRows-n>=65;
     attempt('all',seconds*(dense?.12:.23));
     if((!best.met||best.moves<live.size*.8)&&before()>seconds*.48)attempt('count',seconds*(dense?.13:.22));
     if(dense&&!impossible&&(!best.moves||!best.met)&&before()>.1){
       attempt('positive',Math.min(6,seconds*.31));
       // Try smaller groups and different search paths. Failure under an
       // auxiliary upper bound never proves the actual problem infeasible.
       for(const [randomSeed,ratio] of [[5,.4],[17,.56],[31,1],[53,.25],[109,.4],[149,.56],[541,1],[499,.25],[1057,.4],[1257,.56],[2231,1]]){
         if(impossible||before()<Math.max(1,seconds*.14)||(best.met&&best.moves>=live.size*.4))break;
         attempt('positive',Math.min(1,seconds*.055),randomSeed,Math.ceil(n*ratio));
       }
     }
   }
   if(!impossible)attempt('rank',before());
   return {...best,mip:{phases,version:engine.version.string},impossible,
     countExact:best.met&&(best.exact||maxMoves===best.moves)};
 }
 return {compile,result,requireMovement};
}
if(typeof module!=='undefined')module.exports=createSwapMIP;
