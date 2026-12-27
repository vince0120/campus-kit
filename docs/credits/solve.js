'use strict';
const CreditAudit=((M)=>{
 function score(vector){
   let missing=0,units=0,count=0;
   for(let i=0;i<vector.length;i+=2){
     if(vector[i]||vector[i+1])missing++;
     units+=vector[i];count+=vector[i+1];
   }
   return [missing,units,count];
 }
 const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
 function best(states){
   let choice,low;
   for(const s of states.values()){
     const rank=score(s.v);
     if(!choice||cmp(rank,low)<0){choice=s;low=rank;}
   }
   return choice;
 }
 // Each course contributes its whole weight and a single course count.
 // Saturate at each minimum. Identical remaining deficits are equivalent.
 function assign(items,v,budget){
   let states=new Map([['',{v,path:''}]]),limited=false;
   for(let k=0;k<items.length;k++){
     const item=items[k];
     if(states.size>1&&budget.left<states.size*item.paths.length){
       states=new Map([['',best(states)]]);limited=true;
     }
     const next=new Map();
     for(const state of states.values())for(let i=0;i<item.paths.length;i++){
       const fresh=state.v.slice();budget.left--;budget.steps++;
       for(const j of item.paths[i]){
         fresh[2*j]=Math.max(0,fresh[2*j]-item.row.units);
         fresh[2*j+1]=Math.max(0,fresh[2*j+1]-1);
       }
       const key=fresh.join(',');
       if(!next.has(key))next.set(key,{v:fresh,path:state.path+String.fromCharCode(i+65)});
     }
     if(next.size>budget.width&&k+1<items.length){
       const ranked=[...next.entries()].map(([key,s])=>({key,s,rank:score(s.v)}));
       ranked.sort((a,b)=>cmp(a.rank,b.rank));
       states=new Map(ranked.slice(0,budget.width).map(x=>[x.key,x.s]));limited=true;
     }else states=next;
   }
   const winner=best(states);
   return {indices:[...winner.path].map(s=>s.charCodeAt(0)-65),limited:limited&&winner.v.some(Boolean)};
 }
 function stage(p,level,prior,limits={}){
   const budget={left:limits.steps??180000,steps:0,width:limits.width??4500};
   const index=new Map(p.modules.map((m,i)=>[m.id,i])),byId=new Map(p.modules.map(m=>[m.id,m]));
   const groups=p.modules.map(m=>({m,units:0,count:0,codes:[],saved:0,savedUnits:0}));
   const remaining=p.modules.flatMap(m=>[m.units,m.count]);
   const rows=p.courses.filter(c=>M.included(c,level));
   const results=new Map(),choices=[],moved=[];
   const unions=p.modules.filter(m=>m.kind==='union');
   function fill(row,ids){
     for(const id of ids){
       const j=index.get(id)*2;
       remaining[j]=Math.max(0,remaining[j]-row.units);remaining[j+1]=Math.max(0,remaining[j+1]-1);
     }
   }
   for(const row of rows){
     const shared=row.eligible.filter(id=>byId.get(id).kind==='also');
     let one=row.lock?[row.lock]:row.eligible.filter(id=>byId.get(id).kind==='one');
     const old=prior?.results.get(row.code)?.one;
     if(one.includes(old))one=[old,...one.filter(x=>x!==old)];
     if(!one.length)one=[''];
     const options=one.map(id=>{
       const selected=id?[id,...shared]:shared.slice();
       const counted=unions.filter(m=>m.members.some(key=>selected.includes(key))).map(m=>m.id);
       return {one:id,selected,all:[...selected,...counted]};
     });
     const always=options[0].all.filter(id=>options.every(opt=>opt.all.includes(id)));
     fill(row,always);
     if(options.length===1){results.set(row.code,options[0]);continue;}
     choices.push({row,options,paths:options.map(x=>x.all.filter(id=>!always.includes(id)).map(id=>index.get(id)))});
   }
   // Independent sets of still-deficient modules can be solved separately.
   const comp=p.modules.map((_,i)=>i);
   function root(x){while(comp[x]!==x){comp[x]=comp[comp[x]];x=comp[x];}return x;}
   const active=[];
   for(const item of choices){
     item.paths=item.paths.map(path=>path.filter(i=>remaining[2*i]||remaining[2*i+1]));
     item.targets=[...new Set(item.paths.flat())];
     if(!item.targets.length){results.set(item.row.code,item.options[0]);continue;}
     for(const x of item.targets)comp[root(x)]=root(item.targets[0]);
     active.push(item);
   }
   const components=new Map();
   for(const item of active){
     const group=root(item.targets[0]);
     if(!components.has(group))components.set(group,[]);
     components.get(group).push(item);
   }
   let limited=false;
   for(const items of components.values()){
     const ids=[...new Set(items.flatMap(item=>item.targets))];
     const local=new Map(ids.map((x,i)=>[x,i]));
     const initial=ids.flatMap(i=>[remaining[2*i],remaining[2*i+1]]);
     for(const item of items)item.paths=item.paths.map(path=>path.map(x=>local.get(x)));
     const solved=assign(items,initial,budget);limited||=solved.limited;
     items.forEach((item,i)=>results.set(item.row.code,item.options[solved.indices[i]]));
   }
   const total=rows.reduce((s,r)=>s+r.units,0);
   for(const row of rows){
     const result=results.get(row.code),priorOne=prior?.results.get(row.code)?.one;
     if(priorOne&&priorOne!==result.one)moved.push({code:row.code,was:priorOne,now:result.one});
     for(const id of result.all){
       const g=groups[index.get(id)];g.units+=row.units;g.count++;g.codes.push(row.code);
       if(g.m.kind==='union'){
         const hits=g.m.members.filter(k=>result.selected.includes(k)).length;
         g.saved+=hits-1;g.savedUnits+=row.units*(hits-1);
       }
     }
   }
   for(const g of groups){
     g.need=Math.max(0,g.m.units-g.units);g.fewer=Math.max(0,g.m.count-g.count);
     g.ok=!g.need&&!g.fewer;
   }
   const missing=p.required.filter(key=>!results.has(key));
   const need=Math.max(0,p.target-total),fewer=Math.max(0,p.count-rows.length);
   const defined=!!(p.target||p.count||p.required.length||p.modules.length);
   const ok=defined&&!missing.length&&!need&&!fewer&&groups.every(x=>x.ok);
   const objective=score(groups.flatMap(g=>[g.need,g.fewer]));
   return {level,groups,rows,results,missing,total,count:rows.length,need,fewer,defined,ok,moved,objective,limited,steps:budget.steps};
 }
 function analyze(raw,limits){
   const p=M.validate(raw),stages=[];
   for(let k=0;k<3;k++){
     const unchanged=k>0&&!p.courses.some(x=>M.included(x,k)&&!M.included(x,k-1));
     stages.push(unchanged?{...stages[k-1],level:k,moved:[],steps:0}:stage(p,k,stages[k-1],limits));
   }
   const names=new Map(),unclassified=[],similar=[];
   for(const row of p.courses){
     if(row.status==='skip'||row.status==='fail')continue;
     const name=M.canonical(row.name).replace(/\s+/g,'');
     if(!names.has(name))names.set(name,[]);names.get(name).push(row.code);
     if(!row.eligible.length)unclassified.push(row.code);
   }
   for(const codes of names.values())if(codes.length>1)similar.push(codes);
   return {p,stages,similar,unclassified};
 }
 return {analyze};
})(typeof module!=='undefined'?require('./model.js'):CreditPlan);
if(typeof module!=='undefined')module.exports=CreditAudit;
