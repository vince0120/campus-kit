'use strict';
// One-sided project preferences. A student may take one listed topic.
// Topic seats and shared supervisor quotas are simultaneous upper bounds.
const TopicMatch=(()=>{
 const limits={people:400,topics:250,pools:250,ranks:24,links:9000,cap:999};
 function need(ok,key,where=''){
   if(!ok)throw Object.assign(Error(key),{where:String(where)});
 }
 const order=(a,b)=>a<b?-1:a>b?1:0;
 const byId=(a,b)=>order(a.id,b.id);
 const safe=s=>typeof s==='string'&&s===s.normalize('NFKC')&&/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,23}$/u.test(s);
 const title=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=64&&
   !/^[=+\-@＝＋－＠']|[\p{Cc}\p{Cf}\u2028\u2029]/u.test(s);
 const number=n=>Number.isSafeInteger(n)&&n>=0&&n<=limits.cap;
 function dataset(input){
   need(input&&typeof input==='object','data');
   const {seed=2026}=input;
   need(Number.isInteger(seed)&&seed>=1&&seed<=2147483647,'seed');
   function rows(list,kind,make){
     need(Array.isArray(list)&&list.length<=limits[kind]&&(list.length||kind==='pools'),kind);
     const used=new Set();
     return list.map(item=>{
       const id=item?.id;
       need(safe(id),'id',id);need(!used.has(id.toUpperCase()),'repeat',id);used.add(id.toUpperCase());
       return make(item);
     }).sort(byId);
   }
   const pools=rows(input.pools||[],'pools',({id,cap})=>{need(number(cap),'cap',id);return {id,cap};});
   const validPools=new Set(pools.map(i=>i.id));
   const topics=rows(input.topics,'topics',({id,title:name=id,cap,pool=''})=>{
     need(number(cap),'cap',id);need(title(name),'title',id);need(pool===''||validPools.has(pool),'unknownPool',id+' / '+pool);
     return {id,title:name,cap,pool};
   });
   const validTopics=new Set(topics.map(i=>i.id));
   let links=0;
   const people=rows(input.people,'people',({id,choices})=>{
     need(Array.isArray(choices)&&choices.length<=limits.ranks,'ranks',id);
     const seen=new Set();
     const tiers=choices.map(c=>{
       const group=Array.isArray(c)?c:[c];
       need(group.length&&group.length<=topics.length,'tier',id);
       for(const k of group){
         need(validTopics.has(k),'unknownTopic',id+' / '+k);
         need(!seen.has(k),'repeatedChoice',id+' / '+k);seen.add(k);
         need(++links<=limits.links,'links');
       }
       return group.slice().sort(order);
     });
     return {id,choices:tiers};
   });
   return {people,topics,pools,seed};
 }
 function graph(d,cutoff=Infinity,previous=null){
   const n=d.people.length,m=d.topics.length,end=1+n+m+d.pools.length;
   const adj=Array.from({length:end+1},()=>[]),offers=[],members=[],resources=[];
   const places=new Map(d.topics.map((t,i)=>[t.id,i+1+n]));
   const shared=new Map(d.pools.map((t,i)=>[t.id,i+1+n+m]));
   function add(u,v,cap,cost=0,rank=0,info=null){
     const a={u,v,cap,cost,rank,info},b={u:v,v:u,cap:0,cost:-cost,rank:-rank};
     a.rev=b;b.rev=a;adj[u].push(a);adj[v].push(b);return a;
   }
   // Canonical input order and a published seed break remaining ties.
   // At fixed flow, all perturbations together cost less than one move,
   // and all moves together cost less than a single unit of rank.
   let state=d.seed;
   function tie(){
     state^=state<<13;state^=state>>>17;state^=state<<5;
     return state>>>20;
   }
   const change=4096*n+1,unit=(2*n+1)*change;
   for(const [i,p] of d.people.entries()){
     if(!p.choices.length)continue;
     const enter=add(0,i+1,1);
     members.push({arc:enter,id:p.id});
     for(const [j,tier] of p.choices.entries())for(const topic of tier){
       const offset=tie(),rank=j+1;
       if(rank>cutoff)continue;
       // Relative to leaving this student waiting, plus a constant 1
       // per matched person. Includes moves in and out of the waitlist.
       const prior=previous?.get(p.id);
       const moves=previous?(prior===topic?0:prior?1:2):0;
       const cost=rank*unit+moves*change+offset;
       offers.push(add(i+1,places.get(topic),1,cost,rank,{id:p.id,topic,rank}));
     }
   }
   for(const t of d.topics){
     const arc=add(places.get(t.id),t.pool?shared.get(t.pool):end,t.cap);
     resources.push({kind:'topic',id:t.id,cap:t.cap,pool:t.pool,arc});
   }
   for(const t of d.pools){
     const arc=add(shared.get(t.id),end,t.cap);
     resources.push({kind:'pool',id:t.id,cap:t.cap,pool:'',arc});
   }
   return {adj,end,offers,members,resources};
 }
 function push(a){need(a.cap>0,'check');a.cap--;a.rev.cap++;}
 // Dinic on the unweighted, rank-limited graph. Each path starts at a
 // student with unit capacity, so a single push saturates that path.
 function reaches(g,wanted){
   const {adj,end}=g;
   const level=new Int32Array(adj.length),cursor=new Int32Array(adj.length);
   let count=0;
   function send(u){
     if(u===end)return true;
     for(;cursor[u]<adj[u].length;cursor[u]++){
       const a=adj[u][cursor[u]];
       if(a.cap&&level[a.v]===level[u]+1&&send(a.v)){push(a);return true;}
     }
     return false;
   }
   while(count<wanted){
     const q=[0];level.fill(-1);level[0]=0;
     for(let i=0;i<q.length;i++){
       const u=q[i];
       for(const a of adj[u])if(a.cap&&level[a.v]===-1){level[a.v]=level[u]+1;q.push(a.v);}
     }
     if(level[end]<0)return false;
     cursor.fill(0);
     while(send(0))if(++count===wanted)return true;
   }
   return true;
 }
 // Integral successive shortest paths, with reduced costs and a binary heap.
 function mincost(g){
   const {adj,end}=g,N=adj.length;
   const pi=new Float64Array(N),dist=new Float64Array(N),prev=Array(N);
   const heap=[];
   function offer(v,d){
     let k=heap.length;heap.push(null);
     while(k){
       const i=(k-1)>>1;
       if(heap[i].d<=d)break;
       heap[k]=heap[i];k=i;
     }
     heap[k]={v,d};
   }
   function take(){
     const first=heap[0],last=heap.pop();
     if(!heap.length)return first;
     let i=0;
     while(i*2+1<heap.length){
       let j=2*i+1;
       if(j+1<heap.length&&heap[j+1].d<heap[j].d)j++;
       if(last.d<=heap[j].d)break;
       heap[i]=heap[j];i=j;
     }
     heap[i]=last;return first;
   }
   let count=0;
   for(;;){
     dist.fill(Infinity);dist[0]=0;offer(0,0);
     while(heap.length){
       const {v:u,d}=take();
       if(d!==dist[u])continue;
       for(const a of adj[u])if(a.cap){
         const cost=a.cost+pi[u]-pi[a.v];
         need(cost>=0&&Number.isSafeInteger(cost),'check');
         const z=d+cost;
         if(z<dist[a.v]){dist[a.v]=z;prev[a.v]=a;offer(a.v,z);}
       }
     }
     if(dist[end]===Infinity)return count;
     for(let i=0;i<N;i++)if(dist[i]<Infinity){pi[i]+=dist[i];need(Number.isSafeInteger(pi[i]),'check');}
     for(let v=end;v;v=prev[v].u)push(prev[v]);
     count++;
   }
 }
 function walk(g,u,back=false){
   const seen=new Uint8Array(g.adj.length),q=[u];seen[u]=1;
   for(const v of q)for(const a of g.adj[v]){
     if(!seen[a.v]&&(back?a.rev:a).cap){q.push(a.v);seen[a.v]=1;}
   }
   return seen;
 }
 // Use the unrestricted maximum flow. In a graph restricted by a rank
 // ceiling a cut would describe that ceiling, not the actual seat shortage.
 function capacity(g,total){
   const left=walk(g,0),right=walk(g,g.end,true);
   need(!left[g.end],'check');
   const people=g.members.filter(m=>left[m.arc.v]).map(m=>m.id);
   const projects=[],boundary=[],fixes=[],open=[];
   for(const {kind,id,cap,pool,arc} of g.resources){
     // A single new preference for any of these topics can complete an
     // augmenting path from any student in the source-side group. The
     // solver never inserts a preference on a student’s behalf.
     if(people.length&&kind==='topic'&&right[arc.u])open.push(id);
     if(!left[arc.u])continue;
     if(kind==='topic')projects.push(id);
     if(left[arc.v])continue;
     need(!arc.cap,'check');
     const r={kind,id,cap};
     boundary.push(r);
     // There is a new augmenting path iff the head already reaches
     // the sink in the residual network and the tail is reachable.
     if(right[arc.v])fixes.push([r]);
     else if(pool){
       // Neither quota alone opens a route through this saturated pair.
       const shared=g.resources.find(v=>v.kind==='pool'&&v.id===pool);
       need(shared&&!shared.arc.cap,'check');
       fixes.push([r,{kind:'pool',id:pool,cap:shared.cap}]);
     }
   }
   const seats=boundary.reduce((n,r)=>n+r.cap,0),missing=g.members.length-total;
   need(people.length-seats===missing,'check');
   fixes.sort((a,b)=>a.length-b.length||order(a[0].kind,b[0].kind)||order(a[0].id,b[0].id));
   return {people,projects,boundary,seats,missing,fixes,open};
 }
 // Ignore the change penalty and seed for the "equally good" question.
 // Shortest paths from a virtual zero-cost source yield potentials for
 // the primary rank costs. A zero-cost residual cycle is exactly an
 // alternative preserving the cardinality, rank sum and chosen ceiling.
 function equality(g){
   const {adj}=g,n=adj.length,dist=new Int32Array(n);
   for(let i=0;i<n;i++){
     let changed=false;
     for(let u=0;u<n;u++)for(const a of adj[u])if(a.cap&&dist[u]+a.rank<dist[a.v]){
       dist[a.v]=dist[u]+a.rank;changed=true;
     }
     if(!changed)break;
     need(i<n-1,'check');
   }
   const tight=a=>a.cap>0&&a.rank+dist[a.u]===dist[a.v];
   const forward=adj.map(list=>list.filter(tight));
   const reverse=adj.map(list=>list.filter(a=>tight(a.rev)));
   const order=[],component=new Int32Array(n);component.fill(-1);
   function dfs(v){
     component[v]=-2;
     for(const a of forward[v])if(component[a.v]===-1)dfs(a.v);
     order.push(v);
   }
   function collect(v,c){
     component[v]=c;
     for(const a of reverse[v])if(component[a.v]===-2)collect(a.v,c);
   }
   for(let i=0;i<n;i++)if(component[i]===-1)dfs(i);
   for(const v of order.reverse())if(component[v]===-2)collect(v,v);
   function flexible(a){return tight(a)&&component[a.u]===component[a.v];}
   function cycle(a){
     need(flexible(a),'alternative');
     const prev=[],q=[a.v];prev[a.v]=a;
     for(const u of q){
       if(u===a.u)break;
       for(const b of forward[u])if(!prev[b.v]){prev[b.v]=b;q.push(b.v);}
     }
     need(prev[a.u],'check');
     const arcs=[a];
     for(let v=a.u;v!==a.v;v=prev[v].u)arcs.push(prev[v]);
     return arcs;
   }
   return {flexible,cycle};
 }
 function verify(d,rows){
   need(Array.isArray(rows)&&rows.length===d.people.length,'check');
   const topics=new Map(d.topics.map(a=>[a.id,{...a,taken:0}]));
   const pools=new Map(d.pools.map(a=>[a.id,{...a,taken:0}]));
   let count=0,total=0,worst=0,waiting=0,blank=0;
   const profile=Array(Math.max(0,...d.people.map(p=>p.choices.length))).fill(0);
   for(const [i,r] of rows.entries()){
     const p=d.people[i];need(p.id===r.id,'check');
     if(!r.topic){
       need(r.topic===''&&r.rank===0,'check');
       if(p.choices.length)waiting++;else blank++;
       continue;
     }
     const t=topics.get(r.topic);
     need(t&&Number.isInteger(r.rank)&&r.rank>0&&p.choices[r.rank-1]?.includes(t.id),'check');
     t.taken++;need(t.taken<=t.cap,'check');
     if(t.pool){const a=pools.get(t.pool);a.taken++;need(a.taken<=a.cap,'check');}
     profile[r.rank-1]++;total+=r.rank;worst=Math.max(worst,r.rank);count++;
   }
   return {count,total,worst,waiting,blank,profile,average:count?total/count:null,first:profile[0]||0,
     topics:[...topics.values()],pools:[...pools.values()]};
 }
 function differences(before,after){
   return before.flatMap((r,i)=>{
     const next=after[i];
     need(next?.id===r.id,'check');
     return r.topic===next.topic?[]:[{id:r.id,from:r.topic,rankFrom:r.rank,to:next.topic,rankTo:next.rank}];
   });
 }
 function result(d,g,rule,count){
   const eq=equality(g),rows=d.people.map(p=>({id:p.id,topic:'',rank:0,options:[],canWait:false}));
   const byId=new Map(rows.map(r=>[r.id,r]));
   for(const a of g.offers){
     const {id,topic,rank}=a.info,r=byId.get(id);
     if(!a.cap){need(!r.topic,'check');r.topic=topic;r.rank=rank;}
     if(!a.cap||eq.flexible(a))r.options.push(topic);
   }
   for(const {arc,id} of g.members)byId.get(id).canWait=arc.cap>0||eq.flexible(arc.rev);
   const metrics=verify(d,rows);need(count===metrics.count,'check');
   // Materialize a witness from one zero-cost cycle. Never mutate the
   // chosen allocation or claim that individually feasible moves compose.
   function witness(id,topic){
     const row=byId.get(id);
     need(row&&row.topic!==topic,'alternative');
     const arc=topic===''?g.members.find(x=>x.id===id)?.arc.rev:
       g.offers.find(x=>x.info.id===id&&x.info.topic===topic);
     need(arc&&eq.flexible(arc),'alternative');
     const cycle=eq.cycle(arc);
     const after=rows.map(({id,topic,rank})=>({id,topic,rank}));
     const by=new Map(after.map(x=>[x.id,x]));
     for(const a of cycle)if(a.rev.info){
       const r=by.get(a.rev.info.id);r.topic='';r.rank=0;
     }
     for(const a of cycle)if(a.info)Object.assign(by.get(a.info.id),a.info);
     const next=verify(d,after);
     need(by.get(id).topic===topic&&next.count===count&&next.total===metrics.total&&
       (rule==='sum'||next.worst===metrics.worst),'check');
     return {rows:after,metrics:next,changes:differences(rows,after)};
   }
   return {rows,metrics,rule,witness};
 }
 function solve(input,baseline=null){
   const d=dataset(input);
   const prior=rule=>baseline?new Map(baseline[rule].rows.map(r=>[r.id,r.topic])):null;
   const full=graph(d,Infinity,prior('sum')),count=mincost(full);
   const sum=result(d,full,'sum',count),cut=capacity(full,count);
   let lo=count?1:0,hi=sum.metrics.worst;
   while(lo<hi){
     const mid=(lo+hi)>>1;
     if(reaches(graph(d,mid),count))hi=mid;else lo=mid+1;
   }
   const bounded=graph(d,lo,prior('worst'));
   need(mincost(bounded)===count,'check');
   const worst=result(d,bounded,'worst',count);
   need(worst.metrics.worst===lo&&worst.metrics.total>=sum.metrics.total,'check');
   return {d,sum,worst,cut};
 }
 function changed(base,updates){
   const data=dataset(base),touched=new Set();
   need(Array.isArray(updates)&&updates.length&&updates.length<=limits.pools+limits.topics,'updates');
   for(const edit of updates){
     const {kind,id,cap}=edit||{},tag=kind+'/'+id;
     need((kind==='pool'||kind==='topic')&&!touched.has(tag),'updates',id);
     const t=(kind==='pool'?data.pools:data.topics).find(x=>x.id===id);
     need(t&&number(cap),'cap',id);t.cap=cap;touched.add(tag);
   }
   return data;
 }
 function simulate(base,updates){
   const test=solve(changed(base.d,updates),base);
   const changes={};
   for(const rule of ['sum','worst'])changes[rule]=differences(base[rule].rows,test[rule].rows);
   return {test,changes};
 }
 return {safe,title,number,limits,dataset,verify,solve,changed,simulate,differences};
})();
if(typeof module!=='undefined')module.exports=TopicMatch;
