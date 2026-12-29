'use strict';
// Only counts and component membership enter the search. Test-linked examples
// are removed before building this task, and their targets never enter it.
function createSplitPlan(I,G){
 const better=(x,y)=>{
   if(!y)return true;
   for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]<y[i];
   return false;
 };
 function task(g,opt={}){
   const {target=20,prefer='balance',pins=new Map()}=opt;
   I.check(Number.isInteger(target)&&target>=1&&target<=50,'target');
   I.check(['balance','keep'].includes(prefer),'strategy');
   I.check(pins instanceof Map,'pin');
   for(const [k,p] of pins)I.check(g.components[k]&&!g.components[k].locked&&Number.isInteger(k)&&['train','val'].includes(p),'pin');
   const items=g.free.map(c=>({n:c.n,v:c.before.val,h:c.vector,pin:pins.get(c.i)||''}));
   return {items,total:g.available,target,prefer,classes:g.classes.map(c=>({all:c.all,support:c.support}))};
 }
 function search(data){
   const {items,total,target,prefer,classes}=data;
   const size=items.length,free=[];
   const current=new Uint8Array(size),hist=new Int32Array(classes.length);
   let fit=0,changed=0,loss=0,lostTrain=0,lostVal=0,checks=0;
   for(const c of classes){
     loss+=c.all*target;
     if(c.support>=2)lostVal++;
   }
   // Toggle an indivisible component. Only labels touched by that
   // component need to be recounted. All objective terms are integers.
   function flip(i){
     const e=items[i],sign=current[i]?-1:1;
     current[i]^=1;
     fit+=sign*e.n;
     changed+=sign*(e.n-2*e.v);
     for(let j=0;j<e.h.length;j++){
       const [k,n]=e.h[j],{all,support}=classes[k];
       const before=hist[k],after=before+sign*n;
       loss+=Math.abs(100*after-target*all)-Math.abs(100*before-target*all);
       lostTrain+=Number(after===all)-Number(before===all);
       if(support>=2)lostVal+=Number(after===0)-Number(before===0);
       hist[k]=after;
     }
   }
   let best=null,bits=null,highest=0;
   for(let i=0;i<size;i++){
     changed+=items[i].v;
     if(items[i].pin==='val')flip(i);
     if(!items[i].pin){free.push(i);highest=Math.max(highest,items[i].h.length);}
   }
   function score(){
     checks++;
     const empty=Number(fit===0||fit===total);
     const error=loss+Math.abs(100*fit-target*total);
     return prefer==='keep'?[lostTrain,empty,changed,lostVal,error]:[lostTrain,empty,lostVal,error,changed];
   }
   const save=value=>{best=value;bits=current.slice();};
   const exact=free.length<=21&&2**free.length*(highest+1)<=16000000;
   if(exact){
     // Successive Gray code words differ by the lowest set bit of i.
     save(score());
     for(let i=1,end=2**free.length;i<end;i++){
       flip(free[31-Math.clz32(i & -i)]);
       const value=score();if(better(value,best))save(value);
     }
   }else{
     // Four deterministic starts. Downhill flips, then bounded exchanges.
     // Budget for exchanges depends on the number of labels per component.
     const bySize=free.slice().sort((a,b)=>items[b].n-items[a].n||a-b);
     const starts=[free,bySize,bySize.slice().reverse(),free.slice().reverse()];
     for(let run=0;run<starts.length;run++){
       const order=starts[run];
       let assigned=0;
       for(const i of order){
         const e=items[i];
         const choose=run===1?2*e.v>e.n:run===2?100*(assigned+e.n)<=target*total:false;
         if(Boolean(current[i])!==choose)flip(i);
         if(choose)assigned+=e.n;
       }
       let value=score();
       for(let sweep=0;sweep<5;sweep++){
         let moved=false;
         for(const i of order){
           flip(i);const candidate=score();
           if(better(candidate,value)){value=candidate;moved=true;}
           else flip(i);
         }
         if(!moved)break;
       }
       const cap=Math.min(96,Math.floor(Math.sqrt(31000/(highest+1))));
       for(let iteration=0;iteration<4;iteration++){
         const left=[],right=[];
         for(const i of order){
           const list=current[i]?right:left;
           if(list.length<cap)list.push(i);
           if(left.length===cap&&right.length===cap)break;
         }
         let swap=null;
         for(const i of left){
           flip(i);
           for(const j of right){
             flip(j);const v=score();flip(j);
             if(better(v,value)){value=v;swap=[i,j];}
           }
           flip(i);
         }
         if(!swap)break;
         flip(swap[0]);flip(swap[1]);
       }
       if(better(value,best))save(value);
     }
   }
   return {bits,checks,score:best,exact};
 }
 function summarize(g,config,found){
   const {target,prefer}=config,{bits,checks,score,exact}=found;
   I.check(bits.length===g.free.length,'plan');
   // Recount from the source rows independently of the incremental objective.
   const to=new Map(),side=[],classes=g.classes.map(c=>({...c,nextVal:0,nextTrain:0}));
   g.free.forEach((c,i)=>{
     const dest=bits[i]?'val':'train';
     I.check((bits[i]===0||bits[i]===1)&&(!config.items[i].pin||dest===config.items[i].pin),'plan');
     to.set(c.i,dest);
   });
   const counts=G.count();
   let moved=0;
   for(const r of g.rows){
     const k=g.member[r.i],dest=r.side==='test'?'test':to.get(k)||'hold';
     side.push(dest);counts[dest]++;
     if(dest==='hold'||dest==='test')continue;
     if(dest!==r.side)moved++;
     if(r.label!==null)classes[g.lookup.get(r.label)][dest==='train'?'nextTrain':'nextVal']++;
   }
   const trainMiss=classes.filter(c=>c.all&&!c.nextTrain);
   const valMiss=classes.filter(c=>c.support>=2&&!c.nextVal);
   const empty=Number(!counts.train||!counts.val);
   const error=classes.reduce((v,c)=>v+Math.abs(100*c.nextVal-target*c.all),Math.abs(100*counts.val-target*g.available));
   const expected=[trainMiss.length,empty,...(prefer==='keep'?[moved,valMiss.length,error]:[valMiss.length,error,moved])];
   I.check(expected.length===score.length&&expected.every((n,i)=>n===score[i]),'plan');
   I.check(counts.hold===g.impact.hold&&counts.test===g.before.test&&counts.train+counts.val===g.available,'plan');
   const ok=!trainMiss.length&&!empty;
   const flags=classes.filter(c=>!c.nextVal||!c.nextTrain);
   return {ok,classes,flags,trainMiss,valMiss,counts,moved,side,to,checks,score,exact,target,prefer,error};
 }
 function solve(g,opt){
   const cfg=task(g,opt);
   return summarize(g,cfg,search(cfg));
 }
 return {task,search,summarize,solve,better};
}
const SplitPlan=createSplitPlan(typeof module==='object'?require('./input'):SplitInput,typeof module==='object'?require('./graph'):SplitGraph);
if(typeof module==='object')module.exports=SplitPlan;
