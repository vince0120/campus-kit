'use strict';
// Rebuild with node scripts/mix-designs.cjs. No downloads or dependencies.
// For the 32/8 construction and background, see guides/mix.md.
// A starter consists of a few partitions. Rotate each full block of w
// student indices by one each week. A repeated pair orbit is a collision.
// Score swaps by updating only the pair labels incident to the two seats.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function starter(n,g,r,w=r,seed=477,max=1e6){
 const k=n/g,rows=r/w,F=n-n%w,units=Math.ceil(n/w)+n%w+1;
 const label=(i,j)=>{
   if(j<i)return label(j,i);
   const a=Math.floor(i/w),b=Math.floor(j/w);
   if(i>=F)return 0;
   const d=(j-i+w)%w;
   if(j>=F)return 1+(a*units+(Math.floor(F/w)+j-F))*w;
   if(a===b&&d*2===w)return 0;
   return 1+(a*units+b)*w+(a===b?Math.min(d,w-d):d);
 };
 const types=new Uint16Array(n*n);
 for(let p=0;p<n*n;p++)types[p]=label(Math.floor(p/n),p%n);
 const rc=new Int16Array(units*units*w+1);
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const a=new Uint16Array(n*rows);
 function init(){
   rc.fill(0);rc[0]=3;
   for(let t=0;t<rows;t++){
     for(let i=0;i<n;i++){
       const b=t*n+i,m=t*n+Math.floor(rand()*(i+1));
       a[b]=a[m];a[m]=i;
     }
   }
   let cost=0;
   for(let t=0;t<a.length;t+=k)for(let i=t;i<t+k;i++)for(let j=t;j<i;j++)cost+=rc[types[a[i]*n+a[j]]]++;
   return cost;
 }
 function swap(u,v){
   let diff=0;
   for(const start of [u,v]){
     const i=start-start%k,h=a[start]*n,b=a[start===u?v:u]*n;
     for(let j=i;j<i+k;j++)if(j!==start){
       diff-=--rc[types[h+a[j]]];diff+=rc[types[b+a[j]]]++;
     }
   }
   const t=a[u];a[u]=a[v];a[v]=t;
   return diff;
 }
 let best=n*n,sol,step;
 const duration=12000;
 for(let p=0;p<max;p+=duration){
   let cost=init();
   for(let z=0;z<duration;z++){
     const off=Math.floor(rand()*rows)*n,u=off+Math.floor(rand()*n),v=off+Math.floor(rand()*n);
     if(Math.floor(u/k)===Math.floor(v/k))continue;
     const d=swap(u,v);
     if(d>0&&rand()>Math.exp(-d/(1.17*(1-z/duration)+.05)))swap(u,v);
     else cost+=d;
     if(cost<best){best=cost;sol=Array.from(a);step=p+z;if(cost===0)return {sol,step,best};}
   }
 }
 return {sol,step,best};
}

// Duplicate the 16 seat labels. Pair each four-person set with its
// complement using the other copy of every label. The first five rounds
// and a relabeling both cover every base pair exactly once. Select a
// relabeling with no shared triple, then assign the two copies by parity:
// a base pair must meet on the same side once and opposite sides once.
function firstFive(){
 const shifts=[[0,0,0,0],[0,1,2,3],[0,2,3,1],[0,3,1,2]];
 const order=Array.from({length:16},(_,i)=>i);
 let a=91;
 for(let i=15;i>0;i--){
   a=(a+0x6D2B79F5)|0;
   let z=Math.imul(a^(a>>>15),1|a);
   z^=z+Math.imul(z^(z>>>7),61|z);
   const j=Math.floor(((z^(z>>>14))>>>0)/4294967296*(i+1));
   [order[i],order[j]]=[order[j],order[i]];
 }
 return Array.from({length:5},(_,t)=>{
   const sets=[[],[],[],[]];
   order.forEach((x,i)=>sets[t===4?Math.floor(i/4):(i%4)^shifts[t][Math.floor(i/4)]].push(x));
   return sets;
 });
}
const base=firstFive();
function doubled(seed=753,total=50000){
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const order=Array.from({length:16},(_,i)=>i);
 const first=base.flat();
 // no two compressed rows may share a triple
 const triple=new Uint8Array(4096);
 function tri(a,b,c){return (a*16+b)*16+c;}
 for(const g of first)for(const a of g)for(const b of g)for(const c of g)triple[tri(a,b,c)]=1;

 for(let t=0;t<total;t++){
   for(let i=15;i>0;i--){const j=Math.floor((i+1)*r());[order[i],order[j]]=[order[j],order[i]];}
   let ok=true;
   for(const g of first){
     const [i,j,k,l]=g;
     const a=order[i],b=order[j],c=order[k],d=order[l];
     if(triple[tri(a,b,c)]||triple[tri(a,b,d)]||triple[tri(a,c,d)]||triple[tri(b,c,d)]){ok=false;break;}
   }
   if(!ok)continue;
   const rows=base.concat(base.map(row=>row.map(g=>g.map(j=>order[j]))));
   const pairs=new Map();
   const pivots=new Map();
   for(let h=0;h<10&&ok;h++){
     for(const g of rows[h]){
       for(const i of g)for(const j of g)if(i<j){
         const k=16*i+j;
         let q=(1n<<BigInt(1+h*16+i))|(1n<<BigInt(1+h*16+j));
         if(h<5){pairs.set(k,q);continue;}
         q^=pairs.get(k)|1n;
         while(q>1n){
           const u=q.toString(2).length-1;
           if(pivots.has(u))q^=pivots.get(u);else{pivots.set(u,q);break;}
         }
         if(q===1n)ok=false;
       }
     }
   }
   if(!ok)continue;
   let bits=1n;
   for(let i=1;i<=160;i++)if(pivots.has(i)){
     const bit=(pivots.get(i)&bits).toString(2).replaceAll('0','').length%2;
     if(bit)bits|=1n<<BigInt(i);
   }
   const table=rows.map((row,h)=>row.flatMap(g=>{
     const a=g.map(i=>i+16*Number((bits>>BigInt(1+h*16+i))&1n));
     return [a,a.map(x=>x^16)];
   }));
   return table;
 }
 throw Error('No schedule');
}

const configs=[[15,5,7,7],[18,6,8,4],[21,7,9,9],[24,8,11,11],[27,9,13,13],[30,10,14,14],[33,11,15,15],[36,12,16,16],[39,13,16,16],[42,14,16,16],[45,15,16,16],[48,16,16,16],[24,6,7,7],[28,7,9,9],[36,9,10,10],[40,10,9,9],[48,12,11,11],[56,14,13,13],[60,15,15,15],[64,16,15,15],[30,6,6,6],[50,10,7,7],[60,12,9,9],[70,14,9,9],[75,15,10,10],[80,16,11,11],[96,16,10,10]];
const layouts={};
function validate(n,g,rows){
 const met=new Set();
 for(const row of rows){
   assert.equal(row.length,g);
   assert.deepEqual(row.flat().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i));
   for(const group of row){
     assert.equal(group.length,n/g);
     for(const a of group)for(const b of group)if(a<b){
       const k=n*a+b;
       assert.ok(!met.has(k),'repeated pair');met.add(k);
     }
   }
 }
 layouts[n+'-'+g]=rows;
}
for(const [n,g,r,w] of configs){
 const {sol,best}=starter(n,g,r,w,901,950000);
 assert.equal(best,0);
 const rows=Array.from({length:r},(_,t)=>{
   const start=(t% (r/w))*n,step=Math.floor(t/(r/w));
   return Array.from({length:g},(_,i)=>sol.slice(start+i*n/g,start+(i+1)*n/g).map(
     x=>x>=n-n%w?x:x-x%w+(x+step)%w
   ));
 });
 validate(n,g,rows);
}
validate(32,8,doubled());
const lines=Object.entries(layouts).map(([key,rows])=>' '+JSON.stringify(key)+':[\n  '+rows.map(r=>JSON.stringify(r)).join(',\n  ')+'\n ]');
const code="'use strict';\n// Generated by scripts/mix-designs.cjs\nconst MixDesigns={\n"+lines.join(',\n')+"\n};\nif(typeof module!=='undefined')module.exports=MixDesigns;\n";
fs.writeFileSync(path.resolve(__dirname,'../docs/mix/designs.js'),code);
console.log('Independently recounted',lines.length,'rotation templates.');
