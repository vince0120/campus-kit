'use strict';
const NoticeAlign=(()=>{
 const R=typeof module==='object'?require('./read'):NoticeRead;
 const T=typeof module==='object'?require('./text'):NoticeText;
 // Count word or CJK tokens and neighboring pairs. Dates are low-weight
 // placeholders for matching only. The diff always uses the original text.
 function features(row){
   const bag=new Map();
   function add(k,w){bag.set(k,Math.min(w*3,(bag.get(k)||0)+w));}
   let prev='',words=0;
   for(let x of T.parts(row.value.normalize('NFKC').toLowerCase())){
     if(T.when.test(x))x='#date';
     else if(!/[\p{L}\p{N}]/u.test(x))continue;
     else words++;
     const weight=x==='#date'?.47:/[a-z]\d/.test(x)?3:1;
     add(x,weight);
     if(prev)add(prev+'\0'+x,(prev==='#date'||x==='#date')?.6:1.1);
     prev=x;
   }
   return {bag,words};
 }
 function scores(left,right,a,b){
   const all=left.concat(right).map(features);
   const freq=new Map(),N=all.length;
   for(const {bag} of all)for(const k of bag.keys())freq.set(k,1+(freq.get(k)||0));
   for(const v of all){
     v.sum=0;
     for(const [k,w] of v.bag){
       const val=w*(1+Math.log((N+1)/(freq.get(k)+1)));
       v.sum+=val;v.bag.set(k,val);
     }
   }
   const rows=all.slice(0,left.length),cols=all.slice(left.length);
   const indices=new Map();
   for(const [j,v] of cols.entries())for(const [k,w] of v.bag){
     if(!indices.has(k))indices.set(k,[]);
     indices.get(k).push(j,w);
   }
   return rows.map((v,i)=>{
     const values=new Float64Array(cols.length),result=new Int32Array(cols.length);
     for(const [k,w] of v.bag){
       const r=indices.get(k);
       if(r)for(let p=0;p<r.length;p+=2)values[r[p]]+=Math.min(r[p+1],w);
     }
     for(let j=0;j<cols.length;j++){
       const x=cols[j];
       if(!values[j])continue;
       const dice=2*values[j]/(v.sum+x.sum);
       const distance=Math.abs((left[i].i+.5)/a-(right[j].i+.5)/b);
       const score=Math.round(900*dice+100*(1-distance));
       if(score>435)result[j]=score;
     }
     return result;
   });
 }
 // Maximum total weight with zero-valued filler cells for unmatched rows.
 // A bounded square Hungarian assignment is used for short notices.
 function optimal(table){
   const n=table.length,m=table[0]?.length||0,N=Math.max(n,m),ret=[];
   const u=new Int32Array(N+1),v=new Int32Array(N+1);
   const match=new Int32Array(N+1),prev=new Int32Array(N+1);
   for(let r=1;r<=N;r++){
     match[0]=r;
     let j=0;
     const min=new Int32Array(N+1).fill(1e9),seen=new Uint8Array(N+1);
     do{
       seen[j]=1;
       const i=match[j];
       let step=1e9,next=-1;
       for(let k=1;k<=N;k++)if(!seen[k]){
         const c=-(table[i-1]?.[k-1]||0)-u[i]-v[k];
         if(c<min[k]){min[k]=c;prev[k]=j;}
         if(min[k]<step){step=min[k];next=k;}
       }
       for(let k=0;k<=N;k++){
         if(seen[k]){u[match[k]]+=step;v[k]-=step;}else min[k]-=step;
       }
       j=next;
     }while(match[j]!==0);
     do{
       const next=prev[j];
       match[j]=match[next];j=next;
     }while(j);
   }
   for(let j=1;j<=m;j++)if(table[match[j]-1]?.[j-1]>0)ret.push([match[j]-1,j-1]);
   return ret;
 }
 function bestBoth(table){
   const top=row=>row.indexOf(Math.max(...row));
   const left=table.map(top),right=Array.from({length:table[0].length},(_,i)=>top(table.map(r=>r[i])));
   const ret=[];
   left.forEach((j,i)=>{if(right[j]===i&&table[i][j]>0)ret.push([i,j]);});
   return ret;
 }
 // Identical reminders may appear once under each section. Pair all
 // occurrences of the shorter list, in order, minimizing total relative
 // position drift. Any changed duplicate still needs a person to check it.
 function repeats(a,b,n,m){
   if(!a.length||!b.length)return [];
   if(a.length===b.length)return a.map((r,i)=>[r,b[i]]);
   if(a.length>b.length)return repeats(b,a,m,n).map(([x,y])=>[y,x]);
   const choices=Array.from({length:a.length},()=>new Uint8Array(b.length));
   const costs=new Float64Array(b.length+1);
   for(let i=1;i<=a.length;i++){
     let prev=costs[i-1];
     costs[i-1]=Infinity;
     for(let j=i;j<=b.length;j++){
       const score=prev+Math.abs((a[i-1].i+.5)/n-(b[j-1].i+.5)/m);
       prev=costs[j];
       costs[j]=Math.min(score,costs[j-1]);
       choices[i-1][j-1]=Number(score<costs[j-1]);
     }
   }
   let j=b.length;
   const result=[];
   for(let i=a.length-1;i>=0;i--){
     do{j--;}while(!choices[i][j]);
     result.push([a[i],b[j]]);
   }
   return result.reverse();
 }
 function align(a,b){
   const group=rows=>{
     const map=new Map();
     for(const row of rows){
       if(!map.has(row.key))map.set(row.key,[]);
       map.get(row.key).push(row);
     }
     return map;
   };
   const old=group(a),now=group(b),matches=[];
   const usedA=new Set(),usedB=new Set();
   for(const [key,list] of old)if(now.has(key)){
     for(const [x,y] of repeats(list,now.get(key),a.length,b.length)){
       matches.push({a:x,b:y});usedA.add(x.i);usedB.add(y.i);
     }
   }
   const left=a.filter(v=>!usedA.has(v.i)),right=b.filter(v=>!usedB.has(v.i));
   const fast=Math.max(left.length,right.length)>112;
   if(left.length&&right.length){
     const raw=scores(left,right,a.length,b.length);
     const weights=raw.map(row=>row.map(x=>Math.max(0,x-435)));
     for(const [i,j] of (fast?bestBoth:optimal)(weights)){
       const score=raw[i][j];
       let second=0;
       for(let k=0;k<raw.length;k++)if(k!==i)second=Math.max(second,raw[k][j]);
       for(let k=0;k<raw[i].length;k++)if(k!==j)second=Math.max(second,raw[i][k]);
       const uncertain=score<635||score-second<75||!features(left[i]).words||!features(right[j]).words;
       matches.push({a:left[i],b:right[j],uncertain});
     }
   }
   return {matches,fast:fast&&!!left.length&&!!right.length};
 }
 function compare(before,after,opt={}){
   const old=R.scan(before,opt.sentence),now=R.scan(after,opt.sentence);
   const a=old.rows,b=now.rows;
   if(!a.length||!b.length)throw Error('both');
   const initial=align(a,b);
   return build(old,now,initial.matches,initial.fast);
 }
 // Every manual operation displaces prior links on either side. The
 // displaced rows remain visible until the user deliberately pairs them.
 function change(report,i,j){
   if(!Number.isInteger(i)||!Number.isInteger(j)||i< -1||j< -1||
      i>=report.old.rows.length||j>=report.now.rows.length||i===-1&&j===-1)throw Error('pair');
   const matches=report.pairs.filter(p=>p.a.i!==i&&p.b.i!==j);
   if(i>=0&&j>=0)matches.push({a:report.old.rows[i],b:report.now.rows[j],manual:true});
   return build(report.old,report.now,matches,report.fast);
 }
 function build(old,now,matches,fast){
   const pairs=matches.map(p=>({a:p.a,b:p.b,manual:!!p.manual,uncertain:!!p.uncertain})).sort((x,y)=>x.a.i-y.a.i);
   // A longest increasing subsequence gives a smallest set of positions
   // to mark as relocated. Prefer unchanged rows when lengths tie and then
   // prefer smaller displacement. Several explanations can be equally good.
   const stable=new Set();
   let best=-1;
   const parent=new Int32Array(pairs.length).fill(-1),cost=[];
   const better=(l,r)=>l.size!==r.size?l.size>r.size:l.exact!==r.exact?l.exact>r.exact:l.dist<r.dist;
   for(const [i,row] of pairs.entries()){
     let prev=-1;
     for(let j=0;j<i;j++)if(pairs[j].b.i<row.b.i&&(prev<0||better(cost[j],cost[prev])))prev=j;
     parent[i]=prev;
     const c=cost[prev]||{size:0,exact:0,dist:0};
     cost.push({size:c.size+1,exact:c.exact+Number(row.a.key===row.b.key),dist:c.dist+Math.abs(row.a.i-row.b.i)});
     if(best<0||better(cost[i],cost[best]))best=i;
   }
   while(best!==-1){stable.add(best);best=parent[best];}
   pairs.forEach((r,i)=>{r.cross=!stable.has(i);});
   const usedA=new Set(pairs.map(p=>p.a.i)),usedB=new Map(pairs.map(p=>[p.b.i,p]));
   const rows=now.rows.map(b=>usedB.get(b.i)||{b});
   for(const a of old.rows)if(!usedA.has(a.i))rows.push({a});
   const budget={left:4800000};
   const counts={edit:0,move:0,add:0,drop:0,same:0,review:0};
   for(const r of rows){
     const {a,b}=r;
     r.id=(a?a.i:'x')+'-'+(b?b.i:'x');
     r.kind=!a?'add':!b?'drop':a.key!==b.key?'edit':r.cross?'move':'same';
     r.repeated=!!(a?.copies>1||b?.copies>1);
     r.review=!!(!r.manual&&(r.uncertain||r.repeated&&r.kind!=='same'));
     r.tags=T.cues(a?.value||'',b?.value||'');
     if(r.kind==='edit')r.spans=T.spans(a.value,b.value,budget);
     if(r.review)counts.review++;
     counts[r.kind]++;
   }
   return {old,now,pairs,fast,rows,counts,total:rows.length-counts.same};
 }
 function restore(before,after,sentence,saved){
   const original=compare(before,after,{sentence});
   const {old,now,fast}=original;
   if(!Array.isArray(saved)||saved.length>Math.min(old.rows.length,now.rows.length))throw Error('project');
   const exact=new Map(original.pairs.map(p=>[p.a.i+'-'+p.b.i,p]));
   const a=new Set(),b=new Set();
   const pairs=saved.map(entry=>{
     if(!Array.isArray(entry)||entry.length!==3)throw Error('project');
     const [i,j,manual]=entry;
     if(!Number.isInteger(i)||!Number.isInteger(j)||typeof manual!=='boolean'||
        !old.rows[i]||!now.rows[j]||a.has(i)||b.has(j))throw Error('project');
     a.add(i);b.add(j);
     return !manual&&exact.has(i+'-'+j)?exact.get(i+'-'+j):{a:old.rows[i],b:now.rows[j],manual:true};
   });
   return build(old,now,pairs,fast);
 }
 return {compare,change,align,optimal,bestBoth,repeats,restore};
})();
if(typeof module==='object')module.exports=NoticeAlign;
