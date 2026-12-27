'use strict';
const PlanSearch=(()=>{
 const goals={early:'少早课',days:'少上课日',travel:'少跨校区',idle:'少空档'};
 function score(picks,cfg){
   const slots=picks.flatMap(x=>x.slots).sort((a,b)=>a.start-b.start);
   let early=0,days=0,travel=0,idle=0,prev=null,campus='';
   for(const a of slots){
     if(!prev||prev.actual!==a.actual){days++;campus='';}
     else idle+=a.from-prev.to;
     if(a.from<cfg.cutoff)early++;
     if(a.campus&&a.campus!=='线上'){
       if(campus&&a.campus!==campus)travel++;
       campus=a.campus;
     }
     prev=a;
   }
   return {early,days,travel,idle};
 }
 function compare(a,b,priority){
   for(const k of [priority,'days','early','travel','idle'])if(a.stats[k]!==b.stats[k])return a.stats[k]-b.stats[k];
   for(let i=0;i<a.picks.length;i++)if(a.picks[i].id!==b.picks[i].id)return a.picks[i].id-b.picks[i].id;
   return 0;
 }
 function domains(problem,locks){
   const groups=[];
   for(const g of problem.groups){
     const value=locks.get(g.name);
     if(value===-1)continue;
     const allowed=value===undefined?g.options:g.options.filter(x=>x.id===value);
     if(!allowed.length)throw Error('锁定的班号已不在列表，请重新选择');
     groups.push({name:g.name,allowed,options:allowed.filter(x=>!problem.self.has(x.id))});
   }
   return groups.sort((a,b)=>a.options.length-b.options.length);
 }
 // Delete a course only if a complete subsearch proves the smaller set infeasible.
 // A capped subsearch may leave redundant courses, never an unsupported conflict.
 function conflictSet(groups,problem,cap=30000){
   let checked=0,reduced=groups.slice(),minimal=true;
   function feasible(list,i=0,chosen=[]){
     if(i===list.length)return true;
     for(const section of list[i].options){
       if(++checked>cap)return null;
       if(chosen.some(x=>problem.pairs[x.id].has(section.id)))continue;
       const ok=feasible(list,i+1,[...chosen,section]);
       if(ok!==false)return ok;
     }
     return false;
   }
   for(let j=reduced.length-1;j>=0;j--){
     const subset=reduced.filter((_,k)=>k!==j);
     const ok=feasible(subset);
     if(ok===false)reduced=subset;
     if(ok===null){minimal=false;break;}
   }
   const examples=[];
   for(let i=0;i<reduced.length;i++){
     for(const a of reduced[i].allowed){
       if(problem.self.has(a.id))examples.push(problem.self.get(a.id));
       else for(const other of reduced.slice(i+1))for(const b of other.options){
         const e=problem.pairs[a.id].get(b.id);if(e)examples.push(e);
       }
     }
   }
   return {names:reduced.map(g=>g.name),examples,minimal};
 }
 function* search(problem,locks=new Map(),limits={}){
   const groups=domains(problem,locks);
   const {cfg}=problem;
   const cap=limits.nodes??150000,work=limits.work??4000000,keep=limits.keep??6;
   let visited=0,occurrences=0,total=0,complete=true;
   const picks=[],best=[];
   function* dfs(i){
     if(!complete)return;
     if(i===groups.length){
       const cost=picks.reduce((n,x)=>n+x.slots.length,0);
       if(occurrences+cost>work){complete=false;return;}
       occurrences+=cost;total++;
       const candidate={stats:score(picks,cfg),picks:picks.slice().sort((a,b)=>a.id-b.id)};
       if(best.length<keep||compare(candidate,best.at(-1),cfg.priority)<0){
         best.push(candidate);best.sort((a,b)=>compare(a,b,cfg.priority));if(best.length>keep)best.pop();
       }
       return;
     }
     for(const section of groups[i].options){
       if(visited>=cap){complete=false;return;}
       visited++;
       if(visited%256===0)yield {visited,total};
       if(picks.some(x=>problem.pairs[section.id].has(x.id)))continue;
       picks.push(section);
       yield* dfs(i+1);
       picks.pop();
       if(!complete)return;
     }
   }
   if(groups.length)yield* dfs(0);
   return {total,best,complete,visited,active:groups.length,occurrences,
     conflict:complete&&groups.length&&!total?conflictSet(groups,problem):null};
 }
 function solve(problem,locks,limits){
   const it=search(problem,locks,limits);let step;do step=it.next();while(!step.done);return step.value;
 }
 return {goals,score,solve,search,compare};
})();
if(typeof module!=='undefined')module.exports=PlanSearch;
