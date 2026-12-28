'use strict';
const SwapPlan=(()=>{
 const S=typeof module==='undefined'?SwapSolver:require('./solve.js');
 const I=typeof module==='undefined'?SwapInput:require('./input.js');
 function check(ok){if(!ok)throw Error('balance');}
 function cycles(edges,mode){
   const unused=new Map(),waiting=new Map(),list=[];
   const pair=(a,b)=>JSON.stringify([a,b]);
   for(const edge of edges){
     const {from:a,to:b}=edge;
     const reverse=waiting.get(pair(b,a))?.shift();
     if(reverse){list.push([reverse,edge]);unused.delete(reverse.i);}
     else{
       unused.set(edge.i,edge);
       if(!waiting.has(pair(a,b)))waiting.set(pair(a,b),[]);
       waiting.get(pair(a,b)).push(edge);
     }
   }
   // Each remaining section has the same in- and out-degree. Follow
   // unclaimed edges to the first repeated vertex, remove the simple
   // circuit only, then repeat. A prefix may take part in another circuit.
   check(!unused.size||mode==='cycle');
   while(unused.size){
     const path=[],seen=new Map();
     let e=unused.values().next().value;
     while(!seen.has(e.from)){
       seen.set(e.from,path.length);path.push(e);
       e=[...unused.values()].find(v=>v.from===e.to);
       check(e);
     }
     const loop=path.slice(seen.get(e.from));
     list.push(loop);
     for(const v of loop)unused.delete(v.i);
   }
   return list;
 }
 function explain(data,mode,excluded,answer){
   const {people,subjects}=data,{picks}=answer;
   const {skip}=I.config(data,mode,excluded);
   const audit=S.inspect(people,picks,mode,skip);
   const next=people.map((p,i)=>picks[i]?p.options[picks[i]-1]:p.from);
   const root=people.map((_,i)=>i),circuits=[],totals=[];
   const head=i=>root[i]===i?i:root[i]=head(root[i]);
   for(let k=0;k<subjects.length;k++){
     const counts=new Map(),edges=[];
     for(const [i,p] of people.entries()){
       const from=p.from[k],to=next[i][k];
       if(from==='-')continue;
       for(const s of [from,to]){
         if(!counts.has(s))counts.set(s,{k,s,before:0,after:0,leaving:0,entering:0});
       }
       counts.get(from).before++;counts.get(to).after++;
       if(from===to)continue;
       counts.get(from).leaving++;counts.get(to).entering++;
       edges.push({k,i,from,to});
     }
     for(const row of counts.values()){
       check(row.before===row.after&&row.leaving===row.entering);
       totals.push(row);
     }
     for(const ring of cycles(edges,mode)){
       for(const [j,e] of ring.entries()){
         check(e.to===ring[(j+1)%ring.length].from);
         root[head(e.i)]=head(ring[0].i);
       }
       circuits.push({k,ring});
     }
   }
   const map=new Map(),members=[];
   for(const [i,r] of picks.entries()){
     if(!r)continue;
     const id=head(i);
     if(!map.has(id))map.set(id,{id:map.size+1,people:[],circuits:[]});
     const group=map.get(id);
     group.people.push(i);members[i]=group;
   }
   for(const c of circuits)members[c.ring[0].i].circuits.push(c);
   const groups=[...map.values()];
   for(const g of groups){
     check(g.people.length>=2);
     // Participants in the same circuit, or linked through someone taking
     // two activities, must check this whole proposal together.
     const ids=new Set(g.people);
     S.inspect(people,picks.map((r,i)=>ids.has(i)?r:0),mode,skip);
     g.signature=JSON.stringify([mode,g.people.map(i=>[i,picks[i]]),g.circuits]);
   }
   return {groups,members,next,totals,...audit};
 }
 function build(src,mode,excluded,answer,data=I.parse(src)){
   const p=explain(data,mode,excluded,answer);
   return {src,mode,excluded,answer,data,...p,confirmed:new Set()};
 }
 function compare(prev,candidate){
   const same=['subjects','requests','times','blocks'].every(k=>prev.src[k]===candidate.src[k]);
   const keep=new Set(),changes=[],reset=[],out=new Set(prev.excluded),now=new Set(candidate.excluded);
   if(same)for(let i=0;i<prev.data.people.length;i++){
     const changed=prev.answer.picks[i]!==candidate.answer.picks[i];
     const group=prev.members[i]?.signature!==candidate.members[i]?.signature;
     if(changed||group||now.has(i)!==out.has(i))changes.push(i);
     if(prev.confirmed.has(i)){
       if(group||changed||now.has(i))reset.push(i);
       else if(candidate.members[i])keep.add(i);
     }
   }
   return {same,keep,changes,reset:same?reset:[...prev.confirmed]};
 }
 function restore(raw){
   const {src,data,cfg,picks,excluded}=I.load(raw);
   // Verify the draft as a feasible proposal. Do not import claimed
   // optimality or participant decisions, even from an edited file.
   return build(src,cfg.mode,excluded,{picks,restored:true,removed:[],exact:false},data);
 }
 function report(p,en=false){
   const t=(zh,english)=>en?english:zh;
   const header=[t('代号','Code'),t('试排组','Group'),t('志愿序号','Choice'),t('意向记录','Response')];
   for(const s of p.data.subjects)header.push(s+' · '+t('原班','Current'),s+' · '+t('拟换','Proposed'));
   const rows=p.data.people.map((a,i)=>{
     const g=p.members[i],rank=p.answer.picks[i];
     const status=p.excluded.includes(i)?t('已退出','Withdrawn'):!rank?t('留原班','Stay'):
       p.confirmed.has(i)?t('本人已同意该提案','Agreed to proposal'):t('待询问','Ask first');
     const row=[a.id,g?.id||'',rank||'',status];
     a.from.forEach((x,k)=>row.push(x==='-'?'':x,p.next[i][k]==='-'?'':p.next[i][k]));
     return row;
   });
   return I.csv([header,...rows]);
 }
 return {cycles,explain,build,compare,restore,report};
})();
if(typeof module!=='undefined')module.exports=SwapPlan;
