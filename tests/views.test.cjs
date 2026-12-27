const test=require('node:test'),a=require('node:assert/strict'),V=require('../docs/views/solver.js');
function enumerated(n){
 const map=new Map();
 for(let code=0;code<(n+1)**(n*n);code++){
   let rem=code;
   const cells=Array.from({length:n*n},()=>{const h=rem%(n+1);rem=Math.floor(rem/(n+1));return h;});
   const front=Array(n).fill(0),right=Array(n).fill(0),top=[];
   const total=V.sum(cells);
   for(let i=0;i<cells.length;i++){
     const y=Math.floor(i/n),x=i%n;
     top.push(cells[i]?1:0);
     if(cells[i]>front[x])front[x]=cells[i];
     if(cells[i]>right[y])right[y]=cells[i];
   }
   const k=front.join('')+right.join('')+top.join('');
   const b=map.get(k);
   if(!b)map.set(k,{t:{n,front,right,top},count:1,min:total,max:total,minCount:1,floor:cells});
   else{
     b.count++;
     if(total<b.min){b.min=total;b.minCount=1;}else if(total===b.min)b.minCount++;
     if(total>b.max)b.max=total;
     b.floor=cells.map((v,i)=>Math.min(v,b.floor[i]));
   }
 }
 return map;
}
function compare(e){
 const s=V.solve(e.t);
 a.ok(s.valid);a.equal(s.ways,BigInt(e.count));a.equal(s.minWays,BigInt(e.minCount));
 a.equal(s.min,e.min);a.equal(s.max,e.max);a.deepEqual(s.floor,e.floor);
 for(const h of [s.least,s.other,s.most])a.deepEqual(V.project(e.t.n,h),e.t);
 a.equal(V.sum(s.least),s.min);a.equal(V.sum(s.other),s.min);a.equal(V.sum(s.most),s.max);
 if(s.minWays>1n)a.notDeepEqual(s.least,s.other);
}
test('all 1,296 combinations of 2x2 projections agree with direct enumeration',()=>{
 const m=enumerated(2);
 for(let i=0;i<81;i++)for(let j=0;j<16;j++){
   const k=i.toString(3).padStart(4,'0')+j.toString(2).padStart(4,'0');
   const t={n:2,front:[...k.slice(0,2)].map(Number),right:[...k.slice(2,4)].map(Number),top:[...k.slice(4)].map(Number)};
   if(m.has(k))compare(m.get(k));else a.equal(V.solve(t).valid,false);
 }
});
test('all 262,144 height maps on 3x3 cross-checked by projection class',()=>{
 const m=enumerated(3);
 for(const e of m.values())compare(e);
 console.log('3x3 projection classes',m.size);
});
test('full 6x6 uses exact integer counting and permutation minima',()=>{
 const t=V.project(6,Array(36).fill(6)),r=V.solve(t);
 a.equal(r.minWays,720n);a.equal(r.min,66);a.equal(r.max,216);
 // Independent inclusion-exclusion on rows and columns that have no six.
 const comb=[1n,6n,15n,20n,15n,6n,1n];let total=0n;
 for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
   const free=BigInt((6-i)*(6-j));
   total+=BigInt((i+j)%2?-1:1)*comb[i]*comb[j]*6n**free*5n**(36n-free);
 }
 a.equal(r.ways,total);
});
test('conflicts identify the unsupported occupied cell or unreachable height',()=>{
 let t={n:2,top:[1,0,0,0],front:[0,0],right:[2,0]};
 a.deepEqual(V.solve(t).errors.map(x=>x.view),['top','right']);
 t.front=[1,0];a.deepEqual(V.solve(t).errors,[{view:'right',i:0,expected:2,actual:1}]);
});
test('portable codes are canonical, bounded and cannot carry a script',()=>{
 for(let n=2;n<=6;n++){
   const t=V.project(n,Array(n*n).fill(n));a.deepEqual(V.decode(V.encode(t)),t);
   a.deepEqual(V.decode('https://example.invalid/#'+V.encode(t)),t);
   const g=V.generate(n,()=>0);a.ok(V.solve(g).valid);a.ok(V.solve(g).ways>1n);
 }
 for(const code of ['TV1-2-33-22-f','TV1-2-22-22-z','TV1-2-22-22-0f','TV1-2-22-22-<img>','TV1-9-22-22-f'])a.throws(()=>V.decode(code));
 a.throws(()=>V.project(4,[1,2,3]));
});
