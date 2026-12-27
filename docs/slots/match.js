'use strict';
// A slot is a staffed, ready-to-use interval. People only choose possible times.
// A lock fixes an existing booking. No candidate attributes enter the solver.
const SlotMatch=(()=>{
 const K=typeof module!=='undefined'?require('../shared/common.js'):Kit;
 const limit={slots:80,people:400,cap:200,links:24000};
 function fail(code,where=''){throw Object.assign(Error(code),{code,where:String(where)});}
 function need(ok,code,where){if(!ok)fail(code,where);}
 const safe=s=>typeof s==='string'&&s===s.normalize('NFKC')&&/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,19}$/u.test(s);
 const minute=s=>{
   need(typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s),'time');
   return +s.slice(0,2)*60+(+s.slice(3));
 };
 const instant=(date,time)=>K.midnight(date)+minute(time)*60000;
 const compare=(a,b)=>a<b?-1:a>b?1:0;
 const signature=s=>JSON.stringify([s.id,s.date,s.start,s.end,s.room]);
 function slot(raw){
   need(raw&&typeof raw==='object','slot');
   const {id,date,start,end,room,cap,panel=''}=raw;
   need(safe(id),'id',id);
   need(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date),'date',id);
   try{K.midnight(date);}catch{fail('date',id);}
   let from,to;
   try{from=minute(start);to=minute(end);}catch{fail('time',id);}
   need(to>from,'time',id);
   need(typeof room==='string'&&room.trim()===room&&room.length>=1&&room.length<=48&&!/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(room),'room',id);
   need(panel===''||safe(panel),'panel',id);
   need(Number.isSafeInteger(cap)&&cap>=0&&cap<=limit.cap,'cap',id);
   return {id,date,start,end,room,cap,panel};
 }
 function distinct(list){
   const keys=new Set();
   for(const {id} of list){
     const key=id.toUpperCase();need(!keys.has(key),'duplicate',id);keys.add(key);
   }
 }
 function times(list){
   need(Array.isArray(list)&&list.length&&list.length<=limit.slots,'slots');
   const slots=list.map(slot).sort((a,b)=>compare(a.date,b.date)||compare(a.start,b.start)||compare(a.id,b.id));
   distinct(slots);
   for(const [i,a] of slots.entries()){
     if(!a.cap)continue;
     for(const b of slots.slice(i+1)){
       if(b.date!==a.date||b.start>=a.end)break;
       if(!b.cap)continue;
       const key=s=>s.normalize('NFKC').toUpperCase().replace(/\s/g,'');
       need(key(a.room)!==key(b.room),'sameRoom',a.id+' / '+b.id);
       need(!a.panel||!b.panel||key(a.panel)!==key(b.panel),'samePanel',a.id+' / '+b.id);
     }
   }
   return slots;
 }
 function validate(data){
   need(data&&typeof data==='object','input');
   const slots=times(data.slots),bySlot=new Map(slots.map(s=>[s.id,s]));
   const {people:list,locks=[],seed=1}=data;
   need(Number.isSafeInteger(seed)&&seed>=1&&seed<=999999,'seed');
   need(Array.isArray(list)&&list.length<=limit.people,'people');
   let total=0;
   const people=list.map(raw=>{
     need(raw&&typeof raw==='object'&&safe(raw.id),'id',raw?.id);
     const {id,first,also}=raw;
     need(Array.isArray(first)&&Array.isArray(also)&&first.length+also.length<=slots.length,'choices',id);
     const choices=[...first,...also];
     need((total+=choices.length)<=limit.links,'links');
     need(new Set(choices).size===choices.length&&choices.every(v=>bySlot.has(v)),'choices',id);
     return {id,first:[...first],also:[...also]};
   });
   distinct(people);
   const byPerson=new Map(people.map(p=>[p.id,p]));
   const capacity=new Map(slots.map(s=>[s.id,s.cap])),pinned=new Set();
   need(Array.isArray(locks)&&locks.length<=people.length,'locks');
   const locked=locks.map(r=>{
     const p=byPerson.get(r?.id);
     need(p&&!pinned.has(p.id)&&[...p.first,...p.also].includes(r.slot),'lock',r?.id);
     pinned.add(p.id);
     need(capacity.get(r.slot)>0,'lockCap',r.slot);
     capacity.set(r.slot,capacity.get(r.slot)-1);
     return {id:p.id,slot:r.slot};
   });
   return {slots,people,locks:locked,seed};
 }
 // Deterministic shuffling avoids using spreadsheet row order to break ties.
 function order(people,seed){
   const a=people.slice().sort((x,y)=>compare(x.id,y.id));
   let n=seed;
   for(let i=a.length-1;i>0;i--){
     n=(Math.imul(n,1664525)+1013904223)>>>0;
     const j=Math.floor(n/4294967296*(i+1));[a[i],a[j]]=[a[j],a[i]];
   }
   return a;
 }

 // Integral successive shortest paths with reduced costs. Each path seats one
 // additional person. Parallel unit arcs encode 1,3,5,... marginal seat costs.
 function graph(size){
   const edges=Array.from({length:size},()=>[]);
   function add(u,v,cost){
     const a={v,cost,free:true},b={v:u,cost:-cost,free:false};
     a.reverse=b;b.reverse=a;edges[u].push(a);edges[v].push(b);return a;
   }
   function flow(source,sink){
     const potential=new Float64Array(size),dist=new Float64Array(size),seen=new Uint8Array(size),prev=[];
     for(;;){
       dist.fill(Infinity);dist[source]=0;seen.fill(0);
       for(let step=0;step<size;step++){
         let u=-1,best=Infinity;
         for(let j=0;j<size;j++)if(!seen[j]&&dist[j]<best){best=dist[j];u=j;}
         if(u<0)break;
         seen[u]=1;
         for(const arc of edges[u]){
           const v=arc.v;
           if(!arc.free||seen[v])continue;
           const price=best+arc.cost+potential[u]-potential[v];
           if(price<dist[v]){dist[v]=price;prev[v]=arc;}
         }
       }
       if(!seen[sink])return;
       for(let j=0;j<size;j++)if(seen[j])potential[j]+=dist[j];
       for(let v=sink;v!==source;){
         const arc=prev[v];arc.free=false;arc.reverse.free=true;v=arc.reverse.v;
       }
     }
   }
   return {add,flow};
 }
 function assignments(list){
   need(Array.isArray(list)&&list.length<=limit.people,'prior');
   const saved=new Map();
   for(const r of list){
     need(r&&safe(r.id)&&safe(r.slot)&&!saved.has(r.id),'prior');
     saved.set(r.id,r.slot);
   }
   return saved;
 }
 function solve(input,previous=[]){
   const data=validate(input);
   const {people,slots,locks,seed}=data,n=people.length;
   const past=assignments(previous),booked=assignments(locks),fixed=new Map(booked);
   const bySlot=new Map(slots.map((s,i)=>[s.id,{i,fixed:0,ids:[]}]));
   for(const r of locks)bySlot.get(r.slot).fixed++;
   const free=order(people.filter(p=>!fixed.has(p.id)),seed);
   const sink=free.length+slots.length+1,network=graph(sink+1),options=[];
   // For any fixed flow, one preserved assignment outweighs all first choices
   // and all seat imbalances. One first choice outweighs all imbalances.
   const prefer=n*n+1,keep=(n+1)*prefer;
   const node=s=>free.length+1+bySlot.get(s).i;
   for(const [i,p] of free.entries()){
     network.add(0,1+i,0);
     for(const s of [...p.first,...p.also]){
       const cost=(past.get(p.id)===s?0:keep)+(p.first.includes(s)?0:prefer);
       options.push({id:p.id,slot:s,arc:network.add(1+i,node(s),cost)});
     }
   }
   for(const s of slots){
     const count=bySlot.get(s.id).fixed;
     for(let i=count;i<Math.min(n,s.cap);i++)network.add(node(s.id),sink,2*i+1);
   }
   network.flow(0,sink);
   for(const r of options)if(!r.arc.free)booked.set(r.id,r.slot);
   const waiting=[],bookings=[];
   let retained=0,preferred=0;
   for(const p of people){
     const slot=booked.get(p.id);
     if(!slot){waiting.push(p.id);continue;}
     const first=p.first.includes(slot);
     if(first)preferred++;
     if(past.get(p.id)===slot)retained++;
     bookings.push({id:p.id,slot,first,locked:fixed.has(p.id)});
     bySlot.get(slot).ids.push(p.id);
   }
   const groups=slots.map(s=>({...s,ids:bySlot.get(s.id).ids.sort(compare)}));
   const spread=groups.reduce((total,s)=>total+s.ids.length**2,0);
   const result={data,bookings,waiting,groups,preferred,retained,spread};
   result.gap=shortage(result);
   return result;
 }
 // Starting at every unmatched applicant, alternate between possible slots
 // and their movable occupants. A reachable slot can help even when no
 // waiting applicant chose it directly. Locks are never traversed.
 function shortage({data,bookings,waiting,groups}){
   const all=new Map(data.people.map(p=>[p.id,p]));
   const slots=new Map(groups.map(s=>[s.id,s]));
   const places=new Map(bookings.map(b=>[b.id,b]));
   const prev=new Map(waiting.map(id=>[id,null])),via=new Map(),queue=waiting.slice();
   for(let head=0;head<queue.length;head++){
     const id=queue[head],p=all.get(id);
     for(const name of [...p.first,...p.also]){
       if(via.has(name)||name===prev.get(id))continue;
       const slot=slots.get(name);if(!slot.cap)continue;
       need(slot.ids.length===slot.cap,'invariant');
       via.set(name,id);
       for(const other of slot.ids){
         if(!places.get(other).locked&&!prev.has(other)){
           prev.set(other,name);queue.push(other);
         }
       }
     }
   }
   const add=[];
   let seats=0,locked=0;
   for(const name of via.keys()){
     const s=slots.get(name);
     seats+=s.cap;locked+=s.ids.filter(id=>places.get(id).locked).length;
     if(s.cap===limit.cap)continue;
     const path=[];
     for(let step=name;step!=null;){
       const id=via.get(step);
       path.push({id,slot:step});step=prev.get(id);
     }
     add.push({slot:name,path:path.reverse()});
   }
   add.sort((a,b)=>a.path.length-b.path.length||compare(a.slot,b.slot));
   const missing=waiting.filter(id=>{
     const p=all.get(id);
     return ![...p.first,...p.also].some(name=>slots.get(name).cap);
   });
   need(waiting.length===prev.size-seats+locked,'invariant');
   return {add,missing,locked,seats:seats-locked,people:[...prev.keys()],slots:[...via.keys()]};
 }
 function differences(before,after){
   const a=assignments(before.bookings),b=assignments(after.bookings);
   const ids=new Set([...a.keys(),...b.keys()]);
   return [...ids].filter(id=>a.get(id)!==b.get(id)).map(id=>({id,from:a.get(id)||'',to:b.get(id)||''}));
 }
 function trySeat(plan,name){
   const data=plan.data;
   need(plan.gap.add.some(a=>a.slot===name),'noGain',name);
   const next=solve({...data,slots:data.slots.map(s=>s.id===name?{...s,cap:s.cap+1}:s)},plan.bookings);
   need(plan.waiting.length===next.waiting.length+1,'invariant');
   return {next,changes:differences(plan,next)};
 }
 return {safe,need,fail,limit,slot,signature,instant,times,validate,solve,differences,trySeat};
})();
if(typeof module!=='undefined')module.exports=SlotMatch;
