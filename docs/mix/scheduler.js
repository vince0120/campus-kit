'use strict';
// Self-contained so the same solver can run in a local worker, an offline
// single-file page or the test runner. No names enter the solver.
function createMix(designs={}){
 const seq=n=>Array.from({length:n},(_,i)=>i);
 const choose=k=>k*(k-1)/2;
 const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 function fail(code,detail={}){throw Object.assign(Error(code),detail);}
 function rng(seed){
   let a=seed;
   return ()=>{
     a=(a+0x6D2B79F5)|0;
     let z=Math.imul(a^(a>>>15),1|a);
     z^=z+Math.imul(z^(z>>>7),61|z);
     return ((z^(z>>>14))>>>0)/4294967296;
   };
 }
 function shuffle(list,random){
   for(let i=list.length-1;i>0;i--){
     const j=Math.floor((i+1)*random());
     [list[i],list[j]]=[list[j],list[i]];
   }
   return list;
 }
 function context(spec){
   const {n,groups,rounds,absent,apart,seed}=spec||{};
   if(!integer(n,4,120))fail('class');
   if(!integer(groups,2,Math.floor(n/2))||Math.ceil(n/groups)>10)fail('groups');
   if(!integer(rounds,1,16)||!integer(seed,0,0xFFFFFFFF))fail('rounds');
   if(!Array.isArray(absent)||absent.length!==rounds)fail('absent');
   if(!Array.isArray(apart)||apart.length>600)fail('apart');
   const forbidden=new Uint8Array(n*n);
   for(const pair of apart){
     if(!Array.isArray(pair)||pair.length!==2||!pair.every(i=>integer(i,0,n-1))||pair[0]===pair[1])fail('apart');
     const [i,j]=pair;
     if(forbidden[i*n+j])fail('apart');
     forbidden[i*n+j]=forbidden[j*n+i]=1;
   }
   const expectation=new Float64Array(n);
   const sessions=absent.map((list,t)=>{
     if(!Array.isArray(list)||list.length>n||!list.every(i=>integer(i,0,n-1))||new Set(list).size!==list.length)fail('absent',{t});
     const off=new Set(list),present=seq(n).filter(i=>!off.has(i)),k=present.length;
     if(k<2)fail('attendance',{t});
     const g=Math.min(groups,Math.floor(k/2)),base=Math.floor(k/g);
     const sizes=seq(g).map(j=>base+Number(j<k%g));
     const edges=sizes.reduce((s,m)=>s+choose(m),0);
     const degree=new Uint16Array(n);
     for(const i of present){
       for(const j of present)degree[i]+=forbidden[i*n+j];
       if(k-degree[i]<base)fail('isolated',{t,i});
       expectation[i]+=2*edges/k;
     }
     return {present,off,sizes,edges,g,k,base,degree};
   });
   return {n,groups,rounds,forbidden,sessions,expectation};
 }
 function validateRound(ctx,t,row){
   const {n,sessions,forbidden}=ctx;
   const {off,sizes,g}=sessions[t];
   if(!Array.isArray(row)||row.length!==g)fail('shape',{t});
   const seen=new Uint8Array(n),lens=[];
   for(const set of row){
     if(!Array.isArray(set)||set.length>10)fail('shape',{t});
     lens.push(set.length);
     for(const i of set){
       if(!integer(i,0,n-1)||off.has(i)||seen[i])fail('shape',{t});
       seen[i]=1;
       for(const j of set)if(forbidden[i*n+j])fail('conflict',{t,i,j});
     }
   }
   if(lens.sort((a,b)=>b-a).some((l,j)=>l!==sizes[j]))fail('shape',{t});
 }
 function validate(ctx,table,start=0){
   if(!Array.isArray(table)||table.length+start>ctx.rounds)fail('shape');
   table.forEach((row,j)=>validateRound(ctx,start+j,row));
 }

 function eachPair(row,fn){
   for(const set of row)for(let i=0;i<set.length;i++)for(let j=0;j<i;j++)fn(set[i],set[j]);
 }
 function bounds(ctx,locked){
   const {n,forbidden,sessions}=ctx;
   // Locked encounters already spent some pair opportunities. Only pairs
   // that can still attend a common session can be new in the suffix.
   const used=new Uint8Array(n*n),possible=new Uint8Array(n*n);
   let repeated=0,freeEdges=0,available=0,overlap=0;
   for(const row of locked)eachPair(row,(i,j)=>{
     repeated+=used[i*n+j];used[i*n+j]=used[j*n+i]=1;
   });
   const minContacts=new Int16Array(n),remaining=new Int16Array(n);
   for(let t=locked.length;t<sessions.length;t++){
     const cur=sessions[t],{present,g,base}=cur;
     freeEdges+=cur.edges;
     for(const i of present){
       minContacts[i]+=base-1;
       for(const j of present)if(i<j){
         const k=i*n+j;
         if(!possible[k]&&!used[k]&&!forbidden[k]){
           possible[k]=1;available++;remaining[i]++;remaining[j]++;
         }
       }
     }
     // For any prior session, pairs inside one of the intersections of
     // the two partitions repeat in this round. Count only the strongest
     // prior comparison; several earlier sessions can witness the same pair.
     let most=0;
     for(let r=0;r<t;r++){
       const other=sessions[r];
       const common=present.reduce((v,p)=>v+Number(!other.off.has(p)),0);
       const cells=g*other.g,l=Math.floor(common/cells);
       most=Math.max(most,cells*choose(l)+(common%cells)*l);
     }
     overlap+=most;
   }
   const person=Math.ceil(minContacts.reduce((a,v,i)=>a+Math.max(0,v-remaining[i]),0)/2);
   const supply=Math.max(0,freeEdges-available);
   return {locked:repeated,freeEdges,available,supply,person,overlap,minimum:repeated+Math.max(supply,person,overlap)};
 }

 function analyze(spec,table,fixed=0){
   const ctx=context(spec),{n,sessions,expectation}=ctx;
   if(!Array.isArray(table)||table.length!==spec.rounds||!integer(fixed,0,table.length))fail('shape');
   validate(ctx,table);
   const lower=bounds(ctx,table.slice(0,fixed));
   const count=new Uint8Array(n*n),contacts=new Uint16Array(n),repeats=new Uint16Array(n);
   const seat=seq(n).map(()=>new Int16Array(table.length).fill(-1));
   let total=0,unique=0,concentration=0,peak=0;
   const rounds=table.map((row,t)=>{
     const repeated=[];
     row.forEach((group,g)=>group.forEach(id=>{
       seat[id][t]=g;contacts[id]+=group.length-1;
     }));
     eachPair(row,(i,j)=>{
       total++;
       const old=count[i*n+j];
       concentration+=old;peak=Math.max(peak,old+1);
       count[i*n+j]=count[j*n+i]=old+1;
       if(!old)unique++;
       else{repeats[i]++;repeats[j]++;repeated.push([i,j,old+1]);}
     });
     return {repeated,present:sessions[t].k,pairs:sessions[t].edges};
   });
   const people=seq(n).map(i=>({id:i,contacts:contacts[i],unique:contacts[i]-repeats[i],repeats:repeats[i],
     seat:Array.from(seat[i]),partners:seq(n).filter(j=>count[i*n+j]>0).map(j=>[j,count[i*n+j]])}));
   const load=Array.from(repeats).reduce((s,k)=>s+k*k,0);
   const sizeSkew=Array.from(contacts).reduce((s,k,i)=>s+(k-expectation[i])**2,0);
   const score=[total-unique,concentration,load,sizeSkew];
   return {total,unique,repeated:total-unique,peak,rounds,people,lower,score};
 }
 function better(a,b){
   for(let i=0;i<4;i++)if(Math.abs(a[i]-b[i])>1e-8)return a[i]<b[i];
   return false;
 }
 // Circle draw for pairs. For larger teams, rotate one row of seats at
 // a time. The small tables give four/eight/nine different seat offsets.
 // All layouts are re-counted; the algorithm never assumes a perfect draw.
 function pattern(ctx,random){
   const {n,groups:g,rounds}=ctx;
   const order=shuffle(seq(n),random);
   if(n===g*2){
     return seq(rounds).map(()=>{
       const row=seq(g).map(i=>[order[i],order[n-i-1]]);
       order.splice(1,0,order.pop());
       return row;
     });
   }
   const four=[[0,0,0,0],[0,1,2,3],[0,2,3,1],[0,3,1,2]];
   const dbl=[0,2,4,6,3,1,7,5];
   function seat(r,c,t){
     if(g===4)return c^four[t][r%4];
     if(g===8)return c^((r&1)?t:0)^((r&2)?dbl[t]:0)^((r&4)?dbl[dbl[t]]:0);
     if(g===9){
       const a=r%3,b=Math.floor(r/3),d=t%3,e=Math.floor(t/3);
       return (c%3+a*d+2*b*e)%3+3*((Math.floor(c/3)+a*e+b*d)%3);
     }
     return (c+r*t)%g;
   }
   return seq(rounds).map(i=>{
     const t=i%(g+(n===g*g?1:0)),row=seq(g).map(()=>[]);
     order.forEach((id,j)=>{
       const r=Math.floor(j/g),c=j%g;
       row[t===g?r:seat(r,c,t)].push(id);
     });
     return row;
   });
 }
 function template(ctx,random){
   const {n,groups:g,rounds,sessions}=ctx;
   const size=Math.ceil(n/g),cap=size*g;
   const design=designs[cap+'-'+g];
   if(!design)return null;
   const rows=seq(rounds).map(t=>design[t%design.length]);
   const gap=cap-n;
   // An empty seat is safe only when no group loses a second seat.
   // Pick absent labels that never met in the requested prefix.
   const missing=[],met=new Uint8Array(cap*cap);
   if(gap||ctx.forbidden.some(Boolean)){
     for(const row of rows)eachPair(row,(i,j)=>{met[i*cap+j]=met[j*cap+i]=1;});
   }
   if(gap){
     for(const i of shuffle(seq(cap),random)){
       if(missing.every(j=>!met[i*cap+j]))missing.push(i);
       if(missing.length===gap)break;
     }
     if(missing.length<gap)return null;
   }
   const order=shuffle(seq(n),random),map=Array(cap).fill(-1);
   const slots=shuffle(seq(cap).filter(i=>!missing.includes(i)),random);
   // Relabel unused pairs in the chosen seats to meet separation requests.
   // This is a sufficient shortcut only. Failing it does not reject the draw.
   if(ctx.forbidden.some(Boolean)){
     const apart=seq(n).map(i=>seq(n).filter(j=>ctx.forbidden[i*n+j]));
     // Place adjacent IDs together. With 16 disjoint pairs in 32 seats
     // the second member has one option as soon as the first is assigned.
     const frontier=new Uint16Array(n);
     const rest=new Set(order);
     order.length=0;
     while(rest.size){
       let chosen=-1,best=-1;
       for(const i of rest){
         const priority=frontier[i]*(n+1)+apart[i].length;
         if(priority>best){best=priority;chosen=i;}
       }
       order.push(chosen);rest.delete(chosen);
       for(const j of apart[chosen])frontier[j]++;
     }
     const assigned=Array(n).fill(-1);
     let budget=8500;
     function place(k){
       if(k===n||!apart[order[k]].length){
         for(const s of slots)if(map[s]===-1)map[s]=order[k++];
         return true;
       }
       const i=order[k];
       for(const s of slots){
         if(--budget<0)return false;
         if(map[s]!==-1||apart[i].some(j=>assigned[j]>=0&&met[assigned[j]*cap+s]))continue;
         assigned[i]=s;map[s]=i;
         if(place(k+1))return true;
         assigned[i]=-1;map[s]=-1;
       }
       return false;
     }
     if(!place(0))return null;
   }else slots.forEach((slot,k)=>map[slot]=order[k]);
   return rows.map((row,t)=>row.map(team=>team.map(i=>map[i]).filter(i=>i>=0&&!sessions[t].off.has(i))));
 }
 function tally(n,table){
   const count=new Uint8Array(n*n),contacts=new Int16Array(n),repeats=new Int16Array(n);
   function add(row){
     eachPair(row,(i,j)=>{
       if(count[i*n+j]){repeats[i]++;repeats[j]++;}
       count[i*n+j]++;count[j*n+i]++;contacts[i]++;contacts[j]++;
     });
   }
   table.forEach(add);
   return {count,contacts,repeats,add};
 }

 function build(ctx,locked,random,budget){
   const {n,forbidden,sessions}=ctx,rows=locked.slice();
   const {count,contacts,add}=tally(n,rows);
   for(let t=locked.length;t<ctx.rounds;t++){
     const {present,sizes,degree}=sessions[t];
     const order=shuffle(present.slice(),random).sort((a,b)=>degree[b]-degree[a]);
     const groups=sizes.map(()=>[]);
     let visits=0;
     function put(k){
       if(k===order.length)return true;
       if(++visits>budget)return false;
       const p=order[k],places=[],empty=new Set();
       for(let g=0;g<groups.length;g++){
         const members=groups[g];
         if(members.length===sizes[g])continue;
         if(!members.length){
           if(empty.has(sizes[g]))continue;
           empty.add(sizes[g]);
         }
         let cost=0;
         for(const other of members){
           if(forbidden[p*n+other]){cost=Infinity;break;}
           const prior=count[p*n+other];if(prior)cost+=6+prior;
         }
         if(!Number.isFinite(cost))continue;
         // Prefer smaller groups for people with many prior encounters.
         const sizeCharge=(sizes[g]-sizes.at(-1))*Math.max(0,contacts[p]-t*(sizes.at(-1)-1));
         places.push([g,cost+sizeCharge*.2+random()-members.length*.09]);
       }
       places.sort((a,b)=>a[1]-b[1]);
       for(const [g] of places){
         groups[g].push(p);
         if(put(k+1))return true;
         groups[g].pop();
         if(visits>budget)break;
       }
       return false;
     }
     if(!put(0))return {failure:t,exhausted:visits<=budget};
     add(groups);rows.push(groups);
   }
   return {rows};
 }
 function clone(table){return table.map(r=>r.map(v=>v.slice()));}
 // For small classes enumerate unlabeled balanced partitions. The first
 // empty container of each size represents all equivalent empty slots.
 // Fall back to search for large products instead of claiming optimality.
 function exactRows(ctx,fixed,random){
   if(ctx.n>9)return null;
   const {n,forbidden,sessions}=ctx;
   const candidates=[];
   let product=1;
   for(let t=fixed;t<sessions.length;t++){
     const {sizes,present}=sessions[t],row=sizes.map(()=>[]),options=[];
     const order=shuffle(present.slice(),random);
     function put(k){
       if(k===order.length){options.push(row.map(a=>a.slice()));return;}
       const seen=new Set(),p=order[k];
       for(let i=0;i<row.length;i++){
         const set=row[i],cap=sizes[i];
         if(set.length===cap||set.some(j=>forbidden[p*n+j]))continue;
         if(!set.length&&seen.has(cap))continue;
         if(!set.length)seen.add(cap);
         set.push(p);put(k+1);set.pop();
       }
     }
     put(0);
     if(!options.length)fail('impossible',{t});
     product*=options.length;
     if(product>140000)return null;
     candidates.push(options);
   }
   return candidates;
 }
 function solve(spec,locked=[],baseline=null,effort=1){
   const ctx=context(spec);
   validate(ctx,locked);
   if(![1,2,4].includes(effort))fail('effort');
   const {n,forbidden,sessions,expectation}=ctx;
   const fixed=locked.length,random=rng(spec.seed);
   const lower=bounds(ctx,locked);
   let best=null,score=null,visits=0,method='',missing=-1;
   function keep(rows,rank,name){
     if(!best||better(rank,score)){best=clone(rows);score=rank.slice();method=name;}
   }
   function done(){
     return best&&score[0]===lower.minimum&&score[1]===score[0]&&score[2]===0&&score[3]<1e-8;
   }
   if(baseline){
     try{
       if(JSON.stringify(baseline.slice(0,fixed))===JSON.stringify(locked)){
         const stat=analyze(spec,baseline,fixed);
         keep(baseline,stat.score,'kept');
       }
     }catch{/* A changed roster or absence can invalidate the old plan. */}
   }
   if(!fixed&&!spec.apart.length&&sessions.every(s=>s.k===n)){
     const rows=pattern(ctx,random);
     keep(rows,analyze(spec,rows).score,'pattern');
   }
   if(!fixed&&!done()){
     for(let k=0;k<12;k++){
       const rows=template(ctx,random);
       if(!rows)break;
       try{validate(ctx,rows);}catch{continue;}
       keep(rows,analyze(spec,rows).score,'template');
       if(done())break;
     }
   }
   const exact=done()?null:exactRows(ctx,fixed,random);
   if(exact){
     const rows=locked.slice(),{count,repeats,contacts,add}=tally(n,rows);
     function visit(t,r,p){
       if(score&&r>score[0])return;
       if(t===exact.length){
         visits++;
         let q=0,s=0;
         for(let i=0;i<n;i++){q+=repeats[i]**2;s+=(contacts[i]-expectation[i])**2;}
         keep(rows,[r,p,q,s],'exact');
         return;
       }
       for(const row of exact[t]){
         let dr=0,dp=0;
         eachPair(row,(i,j)=>{const k=count[n*i+j];dr+=Number(k>0);dp+=k;});
         if(score&&r+dr>score[0])continue;
         rows.push(row);add(row);visit(t+1,r+dr,p+dp);rows.pop();
         eachPair(row,(i,j)=>{
           if(count[n*i+j]>1){repeats[i]--;repeats[j]--;}
           contacts[i]--;contacts[j]--;count[n*i+j]--;count[n*j+i]--;
         });
       }
     }
     const conc=count.reduce((s,k)=>s+choose(k),0)/2;
     visit(0,lower.locked,conc);
     method='exact';
   }
   const active=seq(spec.rounds).filter(t=>t>=fixed&&sessions[t].g>1);
   const attempts=5*effort;
   const steps=Math.min(136000,12000+(spec.rounds-fixed)*n*125);
   for(let pass=0;pass<attempts&&!done()&&!exact;pass++){
     const goBest=!!best&&pass%3!==1;
     const init=goBest?{rows:clone(best)}:build(ctx,locked,random,18000);
     if(!init.rows){missing=init.failure;if(init.exhausted)fail('impossible',{t:missing});continue;}
     const rows=init.rows;
     validate(ctx,rows);
     const rank=analyze(spec,rows,fixed).score;
     keep(rows,rank,'greedy');
     if(done()||!active.length)break;

     const {count,contacts,repeats}=tally(n,rows);
     const delta=new Int16Array(n);
     let dr=0,dp=0;
     function difference(group,out,incoming){
       for(const k of group){
         if(k===out)continue;
         if(forbidden[incoming*n+k])return false;
         const seen=count[out*n+k],next=count[incoming*n+k];
         const lose=seen>1?1:0,gain=next?1:0;
         delta[out]-=lose;delta[incoming]+=gain;delta[k]=gain-lose;
         dr+=gain-lose;dp+=next-seen+1;
       }
       return true;
     }
     function burden(group){
       let result=0;
       for(const k of group)result+=delta[k]*(2*repeats[k]+delta[k]);
       return result;
     }
     function update(group,out,incoming){
       for(const k of group){
         repeats[k]+=delta[k];
         if(k===out)continue;
         count[out*n+k]--;count[k*n+out]--;
         count[incoming*n+k]++;count[k*n+incoming]++;
       }
     }
     let temp=pass===0?4:13;
     const cooling=Math.pow(.012/temp,1/steps);
     for(let step=0;step<steps;step++){
       visits++;temp*=cooling;
       const t=active[Math.floor(random()*active.length)],row=rows[t];
       const x=Math.floor(random()*row.length);
       let y=Math.floor(random()*(row.length-1));if(y>=x)y++;
       const a=row[x],b=row[y],u=Math.floor(random()*a.length),v=Math.floor(random()*b.length);
       const i=a[u],j=b[v];
       delta[i]=delta[j]=0;dr=dp=0;
       if(!difference(a,i,j)||!difference(b,j,i))continue;
       const df=burden(a)+burden(b),d=b.length-a.length;
       const ds=2*d*(contacts[i]-expectation[i]-contacts[j]+expectation[j]+d);
       // Scalar temperature steers exploration only. Keep the actual best
       // feasible schedule lexicographically, never by this approximation.
       const shift=16*dr+1.15*dp+.038*df+.105*ds;
       if(shift>0&&random()>Math.exp(-shift/temp))continue;
       update(a,i,j);update(b,j,i);contacts[i]+=d;contacts[j]-=d;
       a[u]=j;b[v]=i;
       rank[0]+=dr;rank[1]+=dp;rank[2]+=df;rank[3]+=ds;
       keep(rows,rank,'search');
       if(done())break;
     }
   }
   if(!best)fail('search',{t:missing});
   const rebuilt=analyze(spec,best,fixed);
   if(rebuilt.score.some((v,k)=>Math.abs(v-score[k])>1e-6)||score[0]<lower.minimum)fail('internal');
   return {table:best,method,visits,score:rebuilt.score};
 }

 function swap(spec,table,fixed,t,i,j){
   if(!integer(t,fixed,spec.rounds-1)||i===j)fail('swap');
   const ctx=context(spec);
   const row=table[t].map(g=>g.slice());
   const a=row.find(g=>g.includes(i)),b=row.find(g=>g.includes(j));
   if(!a||!b||a===b)fail('swap');
   a[a.indexOf(i)]=j;b[b.indexOf(j)]=i;
   validateRound(ctx,t,row);
   const result=table.slice();result[t]=row;
   return result;
 }
 // Toggle one attendance entry. Enumerate only edits with the minimum
 // number of continuing participants changing group numbers. Keep every
 // other round exactly as it was. A blocked minimum edit is not a proof
 // that no larger repair exists.
 function attend(spec,table,fixed,t,id,redraw=false){
   analyze(spec,table,fixed);
   if(!integer(t,fixed,spec.rounds-1)||!integer(id,0,spec.n-1))fail('locked');
   const list=spec.absent[t],adding=list.includes(id);
   const absent=spec.absent.slice();
   absent[t]=adding?list.filter(i=>i!==id):list.concat(id).sort((a,b)=>a-b);
   const next={...spec,absent},ctx=context(next),{g,base}=ctx.sessions[t];
   const original=table[t],row=original.map(team=>team.filter(i=>i!==id));
   let picked=null,rank=null;
   const route=table.slice();
   function check(target){
     try{validateRound(ctx,t,target);}catch{return;}
     route[t]=target;
     const score=analyze(next,route,fixed).score;
     if(!rank||better(score,rank)){picked=target.map(a=>a.slice());rank=score;}
   }
   if(adding){
     if(g===row.length){
       const small=Math.min(...row.map(a=>a.length));
       for(const group of row)if(group.length===small){group.push(id);check(row);group.pop();}
     }else{
       const big=row.find(a=>a.length===3);
       for(const other of big)check([...row.map(a=>a===big?a.filter(i=>i!==other):a),[other,id]]);
     }
   }else if(g===row.length){
     const short=row.find(a=>a.length<base);
     if(!short)check(row);
     else for(const big of row)if(big.length===base+1)for(const other of big){
       check(row.map(a=>a===short?a.concat(other):a===big?a.filter(i=>i!==other):a));
     }
   }else{
     const last=row.pop();
     const orphan=row.find(a=>a.length===1);
     const put=i=>{for(const team of row){team.push(i);check(row);team.pop();}};
     if(!orphan)put(last[0]);
     else for(let j=0;j<2;j++){orphan.push(last[j]);put(last[1-j]);orphan.pop();}
   }
   if(!picked&&!redraw)fail('repair',{t,id});
   const minimal=!!picked;
   if(!picked){
     const all=seq(spec.rounds).filter(r=>r!==t).concat(t);
     const result=solve({...next,absent:all.map(k=>absent[k])},all.slice(0,-1).map(k=>table[k]));
     picked=result.table.at(-1);
   }
   route[t]=picked;
   validate(ctx,route);
   const changes=[];
   original.forEach((group,from)=>group.forEach(i=>{
     if(i===id)return;
     const to=picked.findIndex(g=>g.includes(i));
     if(from!==to)changes.push({i,from,to});
   }));
   return {spec:next,table:route,changes,minimal,adding};
 }
 return {context,validate,analyze,solve,swap,attend,better};
}
const Mix=createMix(typeof module!=='undefined'?require('./designs.js'):MixDesigns);
if(typeof module!=='undefined')module.exports=Mix;
