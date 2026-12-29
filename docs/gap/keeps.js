
'use strict';
// Keep decisions belong to the original clock, even while an imported
// caption or a longer minimum pause hides their whole candidate.
const GapKeeps=(()=>{
 const G=typeof module==='undefined'?GapPlan:require('./plan.js');
 const max=60000;
 function add(kept,items,duration){
   const spans=G.union([...kept,...items],duration);
   if(spans.length>max)throw Error('project');
   return spans;
 }
 function drop(kept,{a,b}){
   const rest=[];
   for(const p of kept){
     if(p.b<=a||p.a>=b)rest.push(p);
     else{
       if(p.a<a)rest.push({a:p.a,b:a});
       if(p.b>b)rest.push({a:b,b:p.b});
     }
   }
   if(rest.length>max)throw Error('project');
   return rest;
 }
 function picks(kept,items){
   let i=0;
   const out={};
   for(const r of items){
     while(kept[i]&&kept[i].b<=r.a)i++;
     if(kept[i]?.a<r.b)out[r.key]=false;
   }
   return out;
 }
 function save(hash,cfg,notes,doc,decisions,kept){
   const data=JSON.parse(G.pack(hash,cfg,notes,doc,decisions));
   data.kept=kept.map(({a,b})=>[a,b]);
   return JSON.stringify(data);
 }
 function read(text,hash,src){
   const edit=G.restore(text,hash,src),raw=JSON.parse(text).kept;
   const items=edit.result.items;
   if(raw===undefined){
     edit.kept=add([],items.filter(r=>edit.decisions[r.key]===false),src.duration);
   }else{
     if(!Array.isArray(raw)||raw.length>max)throw Error('project');
     const list=raw.map(row=>{
       if(!Array.isArray(row)||row.length!==2||row[0]<0||row[1]>src.duration)throw Error('project');
       return {a:row[0],b:row[1]};
     });
     edit.kept=add([],list,src.duration);
   }
   const matching=picks(edit.kept,items);
   for(const r of items)if((matching[r.key]===false)!==(edit.decisions[r.key]===false))throw Error('decision');
   return edit;
 }
 return {add,drop,picks,save,read};
})();
if(typeof module!=='undefined')module.exports=GapKeeps;
