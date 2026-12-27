'use strict';
// One unit of flow = one study session. All sessions have equal length.
const ReviewFlow=((Clock)=>{
 function network(){
   const adj=[];
   function vertex(){adj.push([]);return adj.length-1;}
   function arc(u,v,cost=0){
     const edge={v,cost,left:1},back={v:u,cost:-cost,left:0};
     edge.back=back;back.back=edge;
     adj[u].push(edge);adj[v].push(back);return edge;
   }
   function solve(s,t){
     let amount=0,cost=0;
     const n=adj.length,dist=new Float64Array(n),waiting=new Uint8Array(n),parent=Array(n);
     // Shortest residual paths allow an earlier tentative assignment to move.
     // Residual reachability after the last path yields a tight capacity bound.
     for(;;){
       dist.fill(Infinity);dist[s]=0;
       const q=[s];waiting[s]=1;
       for(let head=0;head<q.length;head++){
         const u=q[head];waiting[u]=0;
         if(u===t)continue;
         for(const e of adj[u]){
           if(!e.left||dist[e.v]<=dist[u]+e.cost)continue;
           dist[e.v]=dist[u]+e.cost;parent[e.v]=e;
           if(!waiting[e.v]){q.push(e.v);waiting[e.v]=1;}
         }
       }
       if(dist[t]===Infinity)return {amount,cost,reached:v=>dist[v]!==Infinity};
       for(let v=t;v!==s;){
         const e=parent[v];e.left--;e.back.left++;v=e.back.v;
       }
       amount++;cost+=dist[t];
     }
   }
   return {vertex,arc,solve};
 }
 const base=10000000;
 function solve(raw){
   const p=Clock.validate(raw),days=Clock.grid(p);
   const {vertex,arc,solve:send}=network(),source=vertex(),sink=vertex();
   const dayNodes=days.map(d=>{
     const node=vertex();
     d.sessions=[];
     for(let j=0;j<d.slots.length;j++)arc(node,sink,2*(j+d.recorded.length)+1);
     return node;
   });
   const start=Clock.dayIndex(p.start,p.from);
   const topics=p.topics.map((t,index)=>{
     const n=t.rounds-t.done.length;
     const low=t.done.length?Math.max(start,Clock.dayIndex(p.start,t.done.at(-1).date)+1):start;
     const high=Clock.dayIndex(p.start,t.exam)-1-p.buffer;
     const allowed=days.filter(d=>d.i>=low&&d.i<=high&&!d.closed&&!t.skip.includes(d.date));
     const gates=allowed.map(d=>{
       const gate=vertex(),edge=arc(gate,dayNodes[d.i]);
       return {day:d.i,gate,edge};
     });
     // 240 requested sessions x (4 * 55^2 + 23) < base. This makes
     // preference for early rounds and higher priorities dominate timing.
     const rounds=Array.from({length:n},(_,j)=>{
       const target=Math.round(low+((high-low+1)*(j+0.5)/n)-0.5);
       const node=vertex();
       arc(source,node,base*(3*(t.done.length+j)+3-t.priority));
       for(const {day,gate} of gates)arc(node,gate,4*(day-target)**2);
       return node;
     });
     return {index,t,low,high,n,gates,rounds};
   });
   const flow=send(source,sink);
   const stats=topics.map(x=>{
     const dates=x.gates.filter(g=>!g.edge.left).map(g=>g.day);
     dates.forEach((i,j)=>days[i].sessions.push({id:x.t.id,index:x.index,round:x.t.done.length+j+1,date:days[i].date}));
     return {id:x.t.id,planned:dates.length,days:dates,missing:x.n-dates.length,
       available:x.gates.filter(g=>days[g.day].slots.length).length};
   });
   for(const d of days){
     d.sessions.sort((a,b)=>{
       const x=p.topics[a.index],y=p.topics[b.index];
       return x.exam.localeCompare(y.exam)||y.priority-x.priority||a.index-b.index;
     });
     d.sessions.forEach((s,j)=>{[s.begin,s.end]=d.slots[j];});
   }
   const total=p.topics.reduce((n,t)=>n+t.rounds,0);
   const done=p.topics.reduce((n,t)=>n+t.done.length,0);
   const needed=total-done,short=needed-flow.amount;
   let bottleneck=null;
   if(short){
     const group=topics.filter(x=>x.rounds.some(flow.reached));
     const demand=group.reduce((n,x)=>n+x.n,0);
     const eligible=days.map(()=>0);
     for(const x of group)for(const g of x.gates)eligible[g.day]++;
     const capacity=days.reduce((n,d)=>n+Math.min(d.slots.length,eligible[d.i]),0);
     if(demand-capacity!==short)throw Error('请检查容量计算');
     // Every reachable day can consume one additional unit if its capacity is
     // raised by one. These are independent alternatives, not additive promises.
     const opportunities=days.filter(d=>flow.reached(dayNodes[d.i])).map(d=>d.i);
     bottleneck={topics:group.map(x=>x.index),demand,capacity,eligible,opportunities};
   }
   return {p,stats,days,done,total,needed,short,assigned:flow.amount,cost:flow.cost,bottleneck};
 }
 function record(plan,id,date){
   const session=plan.days.flatMap(d=>d.sessions).find(x=>x.id===id);
   if(!session||session.date!==date)throw Error('请按日期依次标记本章，或先跳过之前的安排');
   const p=Clock.validate(plan.p);
   const {begin,end}=session;
   p.topics[session.index].done.push({date,begin,end});
   const next=solve(p);
   if(next.short>plan.short)throw Error('记录进度后可用时间异常，请检查每日设置');
   return next;
 }
 return {solve,record};
})(typeof module!=='undefined'?require('./clock.js'):ReviewClock);
if(typeof module!=='undefined')module.exports=ReviewFlow;
