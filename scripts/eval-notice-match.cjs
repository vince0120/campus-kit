'use strict';
// Independent enumeration on small layouts. Uses the actual browser code.
const M=require('../docs/notice/align'),a=require('node:assert/strict');
let seed=159271;
const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
const totals={matching:0,alternatives:0,orders:0,subsequences:0,duplicates:0,subsets:0};
function maximum(table,i=0,mask=0){
 if(i===table.length){totals.alternatives++;return 0;}
 let high=maximum(table,i+1,mask);
 for(let j=0;j<table[i].length;j++)if(!(mask&(1<<j)))
   high=Math.max(high,table[i][j]+maximum(table,i+1,mask|(1<<j)));
 return high;
}
for(let n=1;n<=5;n++)for(let m=1;m<=5;m++)for(let r=0;r<80;r++){
 const weights=Array.from({length:n},()=>Array.from({length:m},()=>rand(4)?rand(565):0));
 const pairs=M.optimal(weights);
 a.equal(new Set(pairs.map(x=>x[0])).size,pairs.length);
 a.equal(new Set(pairs.map(x=>x[1])).size,pairs.length);
 a.equal(pairs.reduce((sum,[i,j])=>sum+weights[i][j],0),maximum(weights));
 totals.matching++;
}
function permutations(arr,each){
 function rec(seq,left){
   if(!left.length){each(seq);return;}
   for(const [i,v] of left.entries())rec([...seq,v],left.filter((_,j)=>j!==i));
 }
 rec([],arr);
}
for(let n=1;n<=7;n++){
 const rows=Array.from({length:n},(_,i)=>i);
 const source=v=>v.map(i=>'topic '+i).join('\n');
 permutations(rows,order=>{
   let keep=0;
   for(let mask=0;mask<(1<<n);mask++){
     let last=-1,k=0;
     for(let i=0;i<n;i++)if(mask&(1<<i)){
       if(last>=order[i]){k=-1;break;}
       last=order[i];k++;
     }
     totals.subsequences++;keep=Math.max(keep,k);
   }
   const result=M.compare(source(rows),source(order));
   a.equal(result.counts.move,n-keep);a.equal(result.counts.same,keep);
   totals.orders++;
 });
}
function partial(n){
 const v=Array.from({length:n},(_,i)=>({i})).filter(()=>rand(5)>1);
 return v.length?v:[{i:0}];
}
for(let k=0;k<4000;k++){
 const n=1+rand(11),m=1+rand(11),left=partial(n),right=partial(m);
 const map=M.repeats(left,right,n,m);
 const cost=(x,y)=>Math.abs((2*x.i+1)*m-(2*y.i+1)*n);
 const real=map.reduce((v,[x,y])=>v+cost(x,y),0);
 let best=Infinity;
 const side=left.length<right.length?right:left;
 for(let mask=1;mask<(1<<side.length);mask++){
   const small=side.filter((_,i)=>mask&(1<<i));
   if(small.length!==Math.min(left.length,right.length))continue;
   const score=small.reduce((s,r,i)=>s+(side===left?cost(r,right[i]):cost(left[i],r)),0);
   totals.subsets++;best=Math.min(best,score);
 }
 a.equal(real,best);a.equal(map.length,Math.min(left.length,right.length));
 totals.duplicates++;
}
console.log(JSON.stringify(totals));
