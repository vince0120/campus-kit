'use strict';
// Every nonzero option replaces the participant's entire schedule vector.
// In each course we conserve all section totals. In reciprocal mode we
// additionally require a reverse move for each directed move.
function createSwapSolver(assign){
 const check=(ok,code='input')=>{if(!ok)throw Error(code);};
 const sum=a=>a.reduce((u,v)=>u+v,0);
 function terms(from,to,pair){
   const deltas=[];
   for(let k=0;k<from.length;k++){
     const a=from[k],b=to[k];
     if(a===b)continue;
     if(pair)deltas.push([JSON.stringify([k,...[a,b].sort()]),a<b?1:-1]);
     else deltas.push([JSON.stringify([k,a]),-1],[JSON.stringify([k,b]),1]);
   }
   return deltas;
 }
 function validate(people,mode){
   check(Array.isArray(people)&&people.length>=1&&people.length<=160&&['cycle','pair'].includes(mode));
   const n=people[0]?.from?.length;
   check(n>=1&&n<=4);
   for(const p of people){
     check(p&&Array.isArray(p.options)&&p.options.length<=4);
     const seen=new Set();
     for(const t of [p.from,...p.options]){
       check(Array.isArray(t)&&t.length===n&&t.every(x=>typeof x==='string'&&x&&x.length<=24));
       const key=JSON.stringify(t);check(!seen.has(key));seen.add(key);
       for(let k=0;k<n;k++)check((t[k]==='-')===(p.from[k]==='-'));
     }
   }
 }
 function readConfig(people,config){
   const {skip=[],force=null,prior=null,vary=false,mode='cycle'}=config;
   validate(people,mode);
   const n=people.length,b=n+1;
   const valid=(i,r)=>Number.isInteger(i)&&!!people[i]&&Number.isInteger(r)&&r>0&&r<=people[i].options.length;
   check(Array.isArray(skip)&&skip.length<=1200&&skip.every(x=>Array.isArray(x)&&valid(...x)));
   if(force)check(valid(force[0],force[1]));
   if(prior)check(Array.isArray(prior)&&prior.length===n&&prior.every((r,i)=>r===0||valid(i,r)));
   const blocked=new Set(skip.map(([i,r])=>i*5+r));
   // Base n+1 keeps each component of the lexicographic score independent.
   // Force a single requested alternative if possible. Then maximize moves,
   // first, second, and third choices, and finally a tie-break with a prior
   // proposal. All totals stay below 2^53 even with 160 participants.
   const priority=(i,r)=>(force&&force[0]===i&&force[1]===r?b**5:0)+
       (r?b**4+(r<=3?b**(4-r):0):0)+(prior&&((prior[i]===r)!==!!vary)?1:0);
   const rows=people.map((p,i)=>{
     const choices=[p.from,...p.options].flatMap((to,r)=>blocked.has(i*5+r)?[]:[{
       r,to,score:priority(i,r),terms:terms(p.from,to,mode==='pair')
     }]);
     return {i,from:p.from,choices};
   });
   return {rows,mode};
 }
 // Eliminate options with no possible opposite contribution. Each pass can
 // remove support for another student. Staying put is always available.
 function trim(rows){
   const removed=[];
   for(;;){
     const directions=new Map();
     for(const row of rows)for(const c of row.choices)for(const [k,d] of c.terms)
       directions.set(k,(directions.get(k)||0)|(d===1?1:2));
     let changed=false;
     for(const row of rows){
       row.choices=row.choices.filter(c=>{
         const fail=c.terms.find(([k])=>directions.get(k)!==3);
         if(!fail)return true;
         removed.push({index:row.i,rank:c.r,key:JSON.parse(fail[0]),sign:fail[1]});changed=true;
         return false;
       });
     }
     if(!changed)return removed;
   }
 }
 function split(rows){
   const first=new Map(),root=rows.map((_,i)=>i),parts=new Map();
   const head=i=>root[i]===i?i:(root[i]=head(root[i]));
   for(const row of rows)for(const c of row.choices)for(const [k] of c.terms){
     if(first.has(k))root[head(row.i)]=head(first.get(k));
     else first.set(k,row.i);
   }
   for(const row of rows){
     if(row.choices.length<=1)continue;
     const i=head(row.i);
     if(!parts.has(i))parts.set(i,[]);
     parts.get(i).push(row);
   }
   return [...parts.values()];
 }
 function single(rows,mode){
   if(mode!=='cycle')return -1;
   let index=-1;
   for(const row of rows)for(const c of row.choices)for(let i=0;i<c.to.length;i++){
     if(c.to[i]===row.from[i])continue;
     if(index!==-1&&index!==i)return -1;
     index=i;
   }
   return index;
 }
 // A single course without partner restrictions is an assignment problem.
 // One column per existing seat, including duplicates. With the
 // option to keep the original seat there is always a perfect matching.
 function one(rows,k,out){
   const owners=rows.map(r=>r.from[k]);
   const opts=rows.map(row=>new Map(row.choices.map(c=>[c.to[k],c])));
   const weights=opts.map(o=>owners.map(s=>{
     const option=o.get(s);return option?option.score+1:0;
   }));
   // A feasible partial matching can strand an owner in a chain. Maximize
   // cardinality before utility to rule out every artificial zero edge.
   const bonus=sum(weights.map(row=>Math.max(...row)))+1;
   const picks=assign(weights.map(row=>row.map(v=>v?bonus+v:0)));
   picks.forEach((j,i)=>{
     const choice=opts[i].get(owners[j]);
     check(choice,'matching');out[rows[i].i]=choice.r;
   });
 }
 // Bring rows sharing constraints together to keep the search small.
 function arrange(rows){
   const list=rows.slice(),result=[],total=new Map(),live=new Set();
   for(const r of list){
     r.keys=[...new Set(r.choices.flatMap(c=>c.terms.map(e=>e[0])))];
     for(const k of r.keys)total.set(k,(total.get(k)||0)+1);
   }
   while(list.length){
     let best=Infinity,at=0;
     list.forEach((r,i)=>{
       let score=r.choices.length;
       for(const k of r.keys){
         if(!live.has(k))score+=20;
         else score-=total.get(k)===1?28:7;
       }
       if(score<best){best=score;at=i;}
     });
     const [r]=list.splice(at,1);result.push(r);
     for(const k of r.keys){live.add(k);total.set(k,total.get(k)-1);}
   }
   return result;
 }
 function multiple(part,out,limit){
   const rows=arrange(part);
   const names=[...new Set(rows.flatMap(r=>r.keys))],index=new Map(names.map((k,i)=>[k,i]));
   const d=names.length;
   const plus=new Int16Array(d),minus=new Int16Array(d);
   let future=0;
   for(const r of rows){
     r.fields=r.keys.map(k=>index.get(k));
     for(const opt of r.choices){
       opt.change=opt.terms.map(([k,v])=>[index.get(k),v]);
     }
     // Every student has a fixed origin and can only contribute one sign
     // per coordinate, even when several options touch the same section.
     r.signs=[...new Map(r.choices.flatMap(o=>o.change))];
     for(const [k,v] of r.signs)(v>0?plus:minus)[k]++;
     r.upper=Math.max(...r.choices.map(c=>c.score));
     future+=r.upper;
   }
   const shift=164,zero=String.fromCharCode(shift).repeat(d);
   let states=new Map([[zero,{score:0,path:'',residual:0}]]),pruned=-1,peak=1;
   const cap=Math.min(limit,Math.max(48,Math.floor(26000000/(rows.length*(12+d)))));
   for(const r of rows){
     future-=r.upper;
     for(const [k,v] of r.signs)(v>0?plus:minus)[k]--;
     const next=new Map();
     for(const [s,prev] of states){
       options: for(const c of r.choices){
         let key=s,residual=prev.residual;
         for(const [k,v] of c.change){
           const old=s.charCodeAt(k)-shift,value=old+v;
           if(value>minus[k]||-value>plus[k])continue options;
           key=key.slice(0,k)+String.fromCharCode(value+shift)+key.slice(k+1);
           residual+=Math.abs(value)-Math.abs(old);
         }
         for(const k of r.fields){
           const value=key.charCodeAt(k)-shift;
           if(value>minus[k]||-value>plus[k])continue options;
         }
         const score=prev.score+c.score;
         const old=next.get(key);
         if(!old||score>old.score)next.set(key,{score,path:prev.path+c.r,residual});
       }
     }
     peak=Math.max(peak,next.size);
     if(next.size<=cap)states=next;
     else{
       // Empty balance is always retained. Mark incomplete searches unless
       // all discarded branches have an upper bound below the final score.
       const sorted=[...next].sort((a,b)=>b[1].score-a[1].score||a[1].residual-b[1].residual);
       states=new Map([[zero,next.get(zero)]]);
       for(const [key,value] of sorted){
         if(key===zero)continue;
         if(states.size<cap)states.set(key,value);
         else pruned=Math.max(pruned,value.score+future);
       }
     }
     check(states.get(zero),'balance');
   }
   const best=states.get(zero);
   for(const [j,r] of rows.entries())out[r.i]=Number(best.path[j]);
   return {peak,cap,exact:best.score>=pruned,limited:pruned>=0};
 }
 function inspect(people,picks,mode,skip=[]){
   validate(people,mode);
   check(Array.isArray(picks)&&picks.length===people.length,'picks');
   const counts=[0,0,0,0,0],balance=new Map();
   const forbidden=new Set(skip.map(([i,r])=>i*5+r));
   for(const [i,p] of people.entries()){
     const r=picks[i];
     check(Number.isInteger(r)&&r>=0&&r<=p.options.length&&!forbidden.has(i*5+r),'rank');
     counts[r]++;
     if(!r)continue;
     for(const [k,d] of terms(p.from,p.options[r-1],mode==='pair'))balance.set(k,(balance.get(k)||0)+d);
   }
   check([...balance.values()].every(v=>v===0),'balance');
   return {moves:people.length-counts[0],counts};
 }
 function solve(people,config={}){
   const {rows,mode}=readConfig(people,config);
   const limit=config.limit??12000;
   check(Number.isInteger(limit)&&limit>=1&&limit<=20000);
   const removed=trim(rows),groups=split(rows),picks=rows.map(()=>0);
   const stats=[];
   for(const g of groups){
     const k=single(g,mode);
     if(k>=0){one(g,k,picks);stats.push({method:'assignment',size:g.length,exact:true});}
     else stats.push({method:'balance',size:g.length,...multiple(g,picks,limit)});
   }
   const exact=stats.every(o=>o.exact);
   // A longer, bounded retry must not lose an already feasible incumbent.
   // Withdrawals and rule changes can invalidate the previous proposal.
   if(!exact&&config.prior){
     let valid=true;
     try{inspect(people,config.prior,mode,config.skip);}catch{valid=false;}
     const merit=arr=>sum(rows.map(row=>row.choices.find(c=>c.r===arr[row.i]).score));
     if(valid&&merit(config.prior)>merit(picks))picks.splice(0,picks.length,...config.prior);
   }
   const result=inspect(people,picks,mode,config.skip);
   const force=config.force;
   return {...result,picks,mode,stats,removed,exact,met:!force||picks[force[0]]===force[1]};
 }
 return {validate,solve,inspect,readConfig,trim};
}
const SwapSolver=createSwapSolver((typeof module==='undefined'?DeltaMatch:require('../delta/match.js')).assign);
if(typeof module!=='undefined')module.exports=SwapSolver;
