'use strict';
// One group visits each station once in equal-length rounds. capacity[s][r]
// is in whole groups, so parallel rigs are interchangeable within a station.
const LabCircuit=(()=>{
 const MAX_G=48,MAX_S=16,MAX_R=24;
 const fail=key=>{throw Object.assign(Error(key),{code:key});};
 const check=(v,key='settings')=>{if(!v)fail(key);};
 const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
 const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
 const sum=list=>list.reduce((a,b)=>a+b,0);
 const grid=(n,m,x=0)=>seq(n,()=>Array(m).fill(x));
 const copy=a=>a.map(x=>x.slice());
 function validate(g,c,prefix){
   check(int(g,1,MAX_G)&&Array.isArray(c)&&int(c.length,1,MAX_S));
   const rounds=c[0]?.length;
   check(int(rounds,1,MAX_R));
   for(const row of c)check(Array.isArray(row)&&row.length===rounds&&Array.from(row).every(x=>int(x,0,MAX_G)));
   if(prefix?.length){
     const k=prefix[0]?.length;
     check(Array.isArray(prefix)&&prefix.length===g&&int(k,0,rounds),'prefix');
     const loads=grid(c.length,k);
     for(const row of prefix){
       check(Array.isArray(row)&&row.length===k,'prefix');
       const seen=new Set();
       for(let r=0;r<k;r++){
         const s=row[r];check(int(s,-1,c.length-1),'prefix');
         if(s===-1)continue;
         check(!seen.has(s)&&++loads[s][r]<=c[s][r],'prefix');seen.add(s);
       }
     }
   }
 }
 function verify(g,c,table,prefix=[]){
   validate(g,c,prefix);
   const rounds=c[0].length,used=grid(c.length,rounds);
   if(!Array.isArray(table)||table.length!==g)return false;
   for(let k=0;k<g;k++){
     const row=table[k],seen=new Set();
     if(!Array.isArray(row)||row.length!==rounds)return false;
     for(let r=0;r<rounds;r++){
       const s=row[r];
       if(!int(s,-1,c.length-1)||r<(prefix[k]?.length||0)&&s!==prefix[k][r])return false;
       if(s===-1)continue;
       if(seen.has(s)||++used[s][r]>c[s][r])return false;
       seen.add(s);
     }
     if(seen.size!==c.length)return false;
   }
   return true;
 }
 function graph(n){
   const edges=seq(n,()=>[]);
   function add(i,j,cap){
     const a={j,cap,flow:0},b={j:i,cap:0,flow:0};
     edges[i].push(a);edges[j].push(b);a.back=b;b.back=a;
     return a;
   }
   function run(source,sink){
     const levels=new Int32Array(n),ptr=new Int32Array(n);
     function layer(){
       levels.fill(-1);levels[source]=0;const queue=[source];
       for(const u of queue)for(const {cap,flow,j} of edges[u])if(flow<cap&&levels[j]<0){
         levels[j]=levels[u]+1;queue.push(j);
       }
       return levels[sink]>=0;
     }
     function send(i,amount){
       if(i===sink)return amount;
       while(ptr[i]<edges[i].length){
         const e=edges[i][ptr[i]];
         if(e.flow<e.cap&&levels[e.j]===levels[i]+1){
           const got=send(e.j,Math.min(amount,e.cap-e.flow));
           if(got){e.flow+=got;e.back.flow-=got;return got;}
         }
         ptr[i]++;
       }
       return 0;
     }
     let value=0;
     while(layer()){
       ptr.fill(0);
       let inc;
       while((inc=send(source,1e9)))value+=inc;
     }
     return {value,cut:i=>levels[i]>=0};
   }
   return {add,run};
 }

 // With no past assignments each station has G visits. A flow chooses the
 // number to place in each round. Any integral solution splits into G routes.
 function volume(demand,c,limit){
   const ns=c.length,nr=c[0].length,from=ns+nr,to=from+1;
   const f=graph(to+1);
   for(let r=0;r<nr;r++)f.add(ns+r,to,limit);
   for(let s=0;s<ns;s++){
     f.add(from,s,demand[s]);
     for(let k=0;k<nr;k++){
       const r=(s+k)%nr;
       f.add(s,ns+r,c[s][r]);
     }
   }
   const {value,cut}=f.run(from,to);
   const need=sum(demand);
   if(value<need){
     const set=seq(ns).filter(cut);
     const bound=seq(nr,r=>Math.min(limit,sum(set.map(s=>c[s][r]))));
     const required=sum(set.map(s=>demand[s]));
     check(required-sum(bound)===need-value,'internal');
     return {value,need,missing:need-value,conflict:{set,bound,required}};
   }
   return {value,need,missing:0};
 }
 // Complete both shores to a regular multigraph by inserting dummy edges.
 // Remove one perfect matching at a time (the matching index is the color).
 // Real and padding edges can coexist between the same vertices.
 function decompose(counts,degree,visit){
   const n=Math.max(counts.length,counts[0].length);
   const a=grid(n,n),left=Array(n).fill(degree),right=Array(n).fill(degree);
   for(let i=0;i<counts.length;i++)for(let j=0;j<counts[i].length;j++){
     a[i][j]=counts[i][j];left[i]-=a[i][j];right[j]-=a[i][j];
   }
   check(left.every(x=>x>=0)&&right.every(x=>x>=0),'internal');
   let col=0;
   for(let i=0;i<n;i++)while(left[i]){
     while(!right[col])col++;
     const add=Math.min(left[i],right[col]);
     a[i][col]+=add;left[i]-=add;right[col]-=add;
   }
   for(let k=0;k<degree;k++){
     const mate=Array(n).fill(-1);
     const next=seq(n,i=>seq(n,j=>(i+j+k)%n).filter(j=>a[i][j]>0));
     function augment(i,seen){
       for(const open of [true,false])for(const j of next[i]){
         if(seen[j]||open!==(mate[j]<0))continue;
         seen[j]=true;
         if(mate[j]<0||augment(mate[j],seen)){mate[j]=i;return true;}
       }
       return false;
     }
     for(let i=0;i<n;i++)check(augment(i,[]),'internal');
     for(let j=0;j<n;j++){
       const i=mate[j];a[i][j]--;
       if(counts[i]?.[j]>0){counts[i][j]--;visit(i,j,k);}
     }
   }
 }
 // Prefer evenly occupied stations among schedules with the same smallest
 // peak. Send one visit at a time on a shortest residual path. Using the
 // marginal cost (x+1)^2-x^2 avoids expanding every slot into its own edge.
 function balanced(g,c,peak){
   const S=c.length,R=c[0].length,load=grid(S,R),left=Array(S).fill(g),used=Array(R).fill(0);
   for(let i=0;i<g*S;i++){
     const dist=Array(S+R).fill(Infinity),parent=Array(S+R).fill(-1),queue=[];
     const queued=Array(S+R).fill(false);
     function relax(node,cost,prev){
       if(cost>=dist[node])return;
       dist[node]=cost;parent[node]=prev;
       if(!queued[node]){queued[node]=true;queue.push(node);}
     }
     for(let j=0;j<S;j++)if(left[j])relax(j,0,-1);
     for(const a of queue){
       queued[a]=false;
       if(a<S){
         for(let j=0;j<R;j++){
           const r=(a+j)%R;
           if(load[a][r]<c[a][r])relax(S+r,dist[a]+2*load[a][r]+1,a);
         }
       }else{
         const r=a-S;
         for(let s=0;s<S;s++)if(load[s][r])relax(s,dist[a]-2*load[s][r]+1,a);
       }
     }
     let pick=-1,cost=Infinity;
     for(let r=0;r<R;r++)if(used[r]<peak){
       const change=dist[S+r]+2*used[r]+1;
       if(change<cost){cost=change;pick=r;}
     }
     check(pick>=0,'internal');used[pick]++;
     for(let v=S+pick;v>=0;){
       const s=parent[v];load[s][v-S]++;
       if(parent[s]<0){left[s]--;break;}
       v=parent[s];load[s][v-S]--;
     }
   }
   return load;
 }
 function plan(g,c,flow){
   const r=c[0].length,demand=c.map(()=>g);
   let lo=Math.ceil(flow.need/r),hi=g;
   while(lo<hi){
     const mid=Math.floor((lo+hi)/2);
     const attempt=volume(demand,c,mid);
     if(attempt.missing)lo=mid+1;
     else hi=mid;
   }
   const table=grid(g,r,-1);
   decompose(balanced(g,c,hi),g,(s,t,k)=>{table[k][t]=s;});
   return {status:'ok',table,peak:hi};
 }
 // A unit augmentation can only add one visit. In a failed flow, adding
 // capacity from the deficient stations to a reachable spare round can
 // restore exactly one visit. Recompute the cut after every augmentation.
 function increase(g,c,expected,baseline){
   if(c[0].length<c.length)return null;
   const out=copy(c);
   const order=seq(c.length).flatMap(s=>seq(c[0].length,r=>[s,r]));
   function preference(s,r){
     const now=out[s][r],open=now>0,nominal=now<baseline[s];
     return (nominal?0:2)+(open?0:1)+now/(MAX_G+1);
   }
   // Prefer an extra slot on a partly open station to reopening a closed one.
   for(let remaining=expected;remaining;remaining--){
     const f=volume(out.map(()=>g),out,g);
     const {set,bound}=f.conflict;
     const rows=new Set(set);
     const candidates=order.filter(([s,r])=>rows.has(s)&&bound[r]<g&&out[s][r]<g);
     candidates.sort(([x,y],[i,j])=>preference(x,y)-preference(i,j));
     let found=false;
     for(const [s,r] of candidates){
       out[s][r]++;
       if(volume(out.map(()=>g),out,g).missing<remaining){found=true;break;}
       out[s][r]--;
     }
     check(found,'internal');
   }
   return order.filter(([s,r])=>out[s][r]!==c[s][r]).map(([s,r])=>({s,r,old:c[s][r],cap:out[s][r]}));
 }

 function advice(g,c,fast,baseline){
   const nr=c[0].length;
   const demand=c.map(()=>g);
   // Maximum class size with these capacities, assuming no frozen rounds.
   let lo=0,hi=g-1;
   while(lo<hi){
     const k=Math.ceil((lo+hi)/2);
     if(volume(c.map(()=>k),c,k).missing)hi=k-1;else lo=k;
   }
   const more=k=>volume(demand,c.map((row,s)=>row.concat(Array(k).fill(baseline[s]))),g).missing===0;
   let extra=null;
   if(nr<MAX_R&&more(MAX_R-nr)){
     let a=1,b=MAX_R-nr;
     while(a<b){
       const mid=Math.floor((a+b)/2);
       if(more(mid))b=mid;else a=mid+1;
     }
     extra=a;
   }
   const edits=increase(g,c,fast.missing,baseline);
   return {maxGroups:lo,extra,edits};
 }

 // Once the class has started, different groups may have different stations
 // left. Split each station into rigs and edge-color groups vs rigs by round
 // if every round can supply enough parallel rigs.
 function byRig(tasks,remaining,c){
   const rounds=c[0].length;
   const names=[],offset=[],size=[];
   for(let s=0;s<c.length;s++){
     const rigs=Math.ceil(remaining[s]/rounds);
     if(rigs>Math.min(...c[s]))return null;
     offset.push(names.length);size.push(rigs);
     for(let i=0;i<rigs;i++)names.push(s);
   }
   const table=grid(tasks.length,rounds,-1),count=c.map(()=>0);
   const loads=grid(tasks.length,names.length);
   tasks.forEach((list,g)=>{
     for(const s of list)loads[g][offset[s]+(count[s]++%size[s])]=1;
   });
   if(names.length)decompose(loads,rounds,(g,rig,r)=>{table[g][r]=names[rig];});
   return table;
 }
 const bit=x=>31-Math.clz32(x&-x);
 function pop(x){
   x=x-((x>>>1)&0x55555555);
   x=(x&0x33333333)+((x>>>2)&0x33333333);
   return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;
 }
 // Unequal visits plus time-varying station limits need individual decisions.
 // This search is exact if it terminates. Hitting the work budget means
 // "unknown", and the UI never shows that as a proof of infeasibility.
 function complete(tasks,c,prior,budget){
   const G=tasks.length,S=c.length,R=c[0].length;
   const left=tasks.map(row=>row.reduce((mask,s)=>mask|(1<<s),0));
   const free=Array(G).fill((1<<R)-1),active=c.map(row=>row.reduce((a,n,r)=>n?a|(1<<r):a,0));
   const avail=copy(c),table=grid(G,R,-1),demand=Array(S).fill(0);
   tasks.forEach(row=>row.forEach(s=>demand[s]++));
   const slack=c.map((row,s)=>sum(row)-demand[s]);
   // When the slack of a group is zero, every one of its rounds is required.
   const tight=tasks.map(row=>row.length===R);
   let spent=0;
   function visit(unfinished){
     if(!unfinished)return true;
     spent+=unfinished+G;
     if(spent>budget)return null;
     const available=grid(S,R);
     let best=R+1,group=-1,station=-1,choices=0,tightness=Infinity;
     for(let g=0;g<G;g++){
       const row=left[g];
       if(!row)continue;
       const options=tight[g]?Array(R).fill(0):null;
       let any=0;
       for(let list=row;list;list&=list-1){
         const s=bit(list),domain=active[s]&free[g],n=pop(domain);
         if(!n)return false;
         const rank=slack[s]*32+(tight[g]?0:1);
         if(n<best||n===best&&rank<tightness){
           best=n;group=g;station=s;choices=domain;tightness=rank;
         }
         any|=domain;
         for(let m=domain;m;m&=m-1){
           const r=bit(m);
           available[s][r]++;
           if(options)options[r]|=1<<s;
         }
       }
       if(pop(any)<pop(row))return false;
       if(options)for(let list=free[g];list;list&=list-1){
         const r=bit(list);
         if(pop(options[r])===1){group=g;station=bit(options[r]);choices=1<<r;best=1;tightness=-1;}
       }
     }
     for(let s=0;s<S;s++)if(demand[s]){
       let count=0;
       for(let r=0;r<R;r++)count+=Math.min(avail[s][r],available[s][r]);
       if(count<demand[s])return false;
       if(count===demand[s]&&best!==1){
         for(let r=0;r<R;r++)if(avail[s][r]&&available[s][r]&&available[s][r]<=avail[s][r]){
           const g=left.findIndex((row,i)=>(row&(1<<s))&&(free[i]&(1<<r)));
           check(g>=0,'internal');
           group=g;station=s;choices=1<<r;best=1;tightness=-1;break;
         }
       }
     }
     const g=group,s=station;
     const candidates=[];
     for(let list=choices;list;list&=list-1){
       const r=bit(list);
       let score=available[s][r]-avail[s][r];
       if(prior[g]?.[r]===s)score-=100;
       else if(prior[g]?.[r]>=0)score+=12;
       candidates.push({r,score});
     }
     candidates.sort((a,b)=>a.score-b.score||(a.r+R-g%R)%R-(b.r+R-g%R)%R);
     for(const {r} of candidates){
       left[g]^=1<<s;free[g]^=1<<r;demand[s]--;
       if(--avail[s][r]===0)active[s]^=1<<r;
       table[g][r]=s;
       const result=visit(unfinished-1);
       if(result===true)return true;
       table[g][r]=-1;
       if(avail[s][r]++===0)active[s]|=1<<r;
       demand[s]++;free[g]|=1<<r;left[g]|=1<<s;
       if(result===null)return null;
     }
     return false;
   }
   const ok=visit(sum(demand));
   return {status:ok?'ok':ok===null?'limit':'impossible',table:ok?table:null,spent};
 }
 function solve(groups,capacity,options={}){
   const {prefix=[],prior=[],baseline=capacity.map(row=>Math.max(...row)),suggest=true,budget=1600000}=options;
   validate(groups,capacity,prefix);
   check(Array.isArray(baseline)&&baseline.length===capacity.length&&Array.from(baseline).every(x=>int(x,0,MAX_G)));
   check(int(budget,0,30000000));
   const fixed=prefix[0]?.length||0,nr=capacity[0].length-fixed;
   const c=capacity.map(row=>row.slice(fixed));
   const tasks=seq(groups,g=>seq(c.length).filter(s=>!prefix[g]?.includes(s)));
   const left=c.map((_,s)=>sum(tasks.map(row=>Number(row.includes(s)))));
   const done=result=>{
     if(result.status!=='ok')return result;
     const table=result.table.map((row,g)=>(prefix[g]||[]).concat(row));
     check(verify(groups,capacity,table,prefix),'internal');
     return {...result,table,fixed};
   };
   if(fixed){
     const group=tasks.findIndex(row=>row.length>nr);
     if(group!==-1)return {status:'impossible',shortGroup:{group,need:tasks[group].length,rounds:nr}};
     if(!nr||prior.length&&verify(groups,capacity,prior,prefix))
       return done({status:'ok',table:nr?prior.map(row=>row.slice(fixed)):grid(groups,0)});
   }
   const flow=volume(left,c,groups);
   if(flow.missing){
     const result={status:'impossible',missing:flow.missing,conflict:flow.conflict};
     if(!fixed&&suggest)result.advice=advice(groups,c,flow,baseline);
     return result;
   }
   if(!fixed)return done(plan(groups,c,flow));
   const kept=byRig(tasks,left,c);
   if(kept)return done({status:'ok',table:kept});
   return done(complete(tasks,c,prior.map(row=>row.slice(fixed)),budget));
 }
 return {MAX_G,MAX_S,MAX_R,solve,verify,validate};
})();
if(typeof module!=='undefined')module.exports=LabCircuit;
