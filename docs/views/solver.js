'use strict';
// Heights grow in +z. x runs left to right in front view, y front to back in right view.
const Views=(()=>{
 function check(v,msg='题目数据不完整'){if(!v)throw Error(msg);}
 const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const sum=arr=>arr.reduce((s,x)=>s+x,0);
 function size(n){check(Number.isInteger(n)&&n>=2&&n<=6,'网格边长为 2–6');}
 function heights(n,arr,len,top=n){
   check(Array.isArray(arr)&&arr.length===len&&Array.from(arr).every(x=>Number.isInteger(x)&&x>=0&&x<=top));
 }
 function valid({n,front,right,top}){
   size(n);heights(n,front,n);heights(n,right,n);heights(n,top,n*n,1);
 }
 function project(n,h){
   size(n);heights(n,h,n*n);
   const front=range(n,x=>Math.max(...range(n,y=>h[y*n+x])));
   const right=range(n,y=>Math.max(...h.slice(y*n,y*n+n)));
   return {n,front,right,top:h.map(v=>Number(v>0))};
 }
 function diff(a,b){
   valid(a);valid(b);check(a.n===b.n);
   return ['front','right','top'].reduce((count,key)=>count+sum(a[key].map((v,i)=>Math.abs(v-b[key][i]))),0);
 }
 function solve(t){
   valid(t);
   const {n,front,right,top}=t;
   const columns=top.map((on,i)=>on?Math.min(front[i%n],right[Math.floor(i/n)]):0);
   const projected=project(n,columns);
   const errors=[];
   for(const view of ['top','front','right']){
     t[view].forEach((expected,i)=>{
       if(expected!==projected[view][i])errors.push({view,i,expected,actual:projected[view][i]});
     });
   }
   if(errors.length)return {valid:false,errors,ways:0n};
   let goal=0;
   const masks=columns.map((v,i)=>{
     if(v<=1)return 0;
     const x=i%n,y=Math.floor(i/n);
     const mask=(v===front[x]?1<<x:0)|(v===right[y]?1<<(y+n):0);
     goal|=mask;
     return mask;
   });
   const floor=columns.map((v,i)=>!v?0:masks[i]&~masks.reduce((r,m,j)=>j===i?r:r|m,0)?v:1);
   // Every column is empty or starts at 1. Only choosing its maximum can satisfy
   // a required profile maximum above 1. Shorter nonempty choices share one state.
   let dp=new Map([[0,{ways:1n,min:0,count:1n,one:0n,last:0n}]]);
   for(let i=0;i<columns.length;i++){
     const cap=columns[i];
     if(cap===0)continue;
     const answers=new Map(),shift=BigInt(3*i);
     for(const [mask,entry] of dp){
       function add(bits,h,multiplicity){
         const cost=entry.min+h,key=bits|mask;
         const a=entry.one|(BigInt(h)<<shift),b=entry.last|(BigInt(h)<<shift);
         const prev=answers.get(key);
         const ways=entry.ways*BigInt(multiplicity)+(prev?.ways||0n);
         if(!prev||cost<prev.min){
           answers.set(key,{ways,min:cost,count:entry.count,one:a,last:b});
         }else{
           prev.ways=ways;
           if(cost===prev.min){
             prev.count+=entry.count;
             if(a<prev.one)prev.one=a;
             if(b>prev.last)prev.last=b;
           }
         }
       }
       if(cap>1)add(0,1,cap-1);
       add(masks[i],cap,1);
     }
     dp=answers;
   }
   const entry=dp.get(goal);
   check(entry,'投影求解失败');
   const expand=code=>range(n*n,i=>Number((code>>BigInt(i*3))&7n));
   return {valid:true,errors,ways:entry.ways,minWays:entry.count,min:entry.min,max:sum(columns),
     least:expand(entry.one),other:expand(entry.last),most:columns,floor};
 }
 function encode(t){
   valid(t);
   return 'TV1-'+t.n+'-'+t.front.join('')+'-'+t.right.join('')+'-'+Number.parseInt(t.top.join(''),2).toString(36);
 }
 function decode(str){
   const code=String(str).trim().split('#').at(-1);
   const m=/^TV1-([2-6])-([0-6]{2,6})-([0-6]{2,6})-([a-z0-9]{1,7})$/.exec(code);
   check(m,'请粘贴完整题码，例如 TV1-2-22-22-f');
   const n=Number(m[1]),top=parseInt(m[4],36).toString(2).padStart(n*n,'0');
   const t={n,front:[...m[2]].map(Number),right:[...m[3]].map(Number),top:[...top].map(Number)};
   check(encode(t)===code,'题码损坏，请重新复制');
   return t;
 }
 function generate(n,rand=Math.random){
   size(n);
   for(let attempt=0;attempt<25;attempt++){
     const h=range(n*n,()=>rand()<.4?0:1+Math.floor(rand()*n));
     const t=project(n,h),s=solve(t);
     if(s.max>=n+1&&s.ways>1n&&s.min<s.max)return t;
   }
   return project(n,range(n*n,i=>i%n<2&&i<2*n?2:0));
 }
 return {project,diff,solve,encode,decode,generate,sum};
})();
if(typeof module!=='undefined')module.exports=Views;
