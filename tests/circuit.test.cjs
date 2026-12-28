'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const C=require('../docs/circuit/rotation.js'),P=require('../docs/circuit/plan.js');
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const change=[{s:1,r:1,cap:1}];
const bad=code=>e=>e.code===code;

test('A shared round can be short even when every station has enough spaces',()=>{
 const p=P.sample(),x=P.solve(p);
 a.equal(x.status,'ok');a.equal(x.peak,6);
 a.ok(C.verify(p.g,p.c,x.table));
 a.deepEqual(P.solve(p).table,x.table);
 for(let s=0;s<4;s++)for(let r=0;r<4;r++)if(p.c[s][r])a.ok(x.table.some(row=>row[r]===s));
 const q=P.amend(p,change),y=P.solve(q);
 a.ok(q.c.every(row=>row.reduce((a,b)=>a+b)>=6));
 a.equal(y.status,'impossible');a.deepEqual(y.conflict.bound,[6,5,6,6]);
 a.equal(y.missing,1);a.equal(y.advice.maxGroups,5);a.equal(y.advice.extra,1);
 a.deepEqual(y.advice.edits,[{s:1,r:1,old:1,cap:2}]);
 a.equal(P.solve(P.amend(q,y.advice.edits)).status,'ok');
 a.equal(P.solve(P.more(q,1)).status,'ok');
 a.equal(P.clock(P.end(p,4)),'09:39');a.equal(P.clock(P.end(q,5)),'09:57');
});

test('Frozen rounds survive a closure, extension and JSON round trip',()=>{
 const p=P.sample(),before=P.solve(p).table,q=P.freeze(p,before,1);
 a.deepEqual(P.solve(q).table,before);
 a.throws(()=>P.amend(q,[{s:0,r:0,cap:0}]),bad('prefix'));
 const off=P.amend(q,change);a.equal(P.solve(off).status,'impossible');
 const longer=P.more(off,1);
 a.equal(P.solve(longer,0).status,'limit');
 const restored=P.read(JSON.parse(JSON.stringify(longer)));
 const next=P.solve(restored);
 a.equal(next.status,'ok');a.ok(C.verify(6,longer.c,next.table,q.past));
 a.deepEqual(next.table.map(row=>row[0]),before.map(row=>row[0]));
 a.ok(!C.verify(6,longer.c,before));
 const final=P.freeze(longer,next.table,5);
 a.deepEqual(P.solve(final).table,next.table);
 a.equal(P.fixed(P.freeze(final,next.table,0)),0);
});

test('The limit is distinct from proven impossibility and late teams can run out of rounds',()=>{
 const c=[[0,1,1],[0,1,1],[1,1,1]];
 const a1=C.solve(1,c,{prefix:[[-1]]});a.deepEqual(a1.shortGroup,{group:0,need:3,rounds:2});
 const result=C.solve(1,[[1,0],[1,1]],{prefix:[[0]]});
 a.equal(result.status,'ok');a.deepEqual(result.table,[[0,1]]);
 a.throws(()=>C.solve(1,c,{prefix:[[1]]}),bad('prefix'));
 a.throws(()=>C.solve(1,[[1,1]],{prefix:[[0,0]]}),bad('prefix'));
 a.equal(C.solve(2,[[2],[2]]).advice.edits,null);
 a.equal(C.solve(2,[[2],[2]]).advice.extra,1);
});

test('Route fragments contain numbers only, omit labels, and detect damaged and trailing data',()=>{
 const p=P.sample();p.groups=['Alice','Bob','C','D','E','F'];p.labels[1]='Private';
 const table=P.solve(p).table,t=P.token(p,table);
 const out=P.decode(t.code);
 a.equal(t.id,out.id);a.deepEqual(out.table,table);a.equal(out.run,p.run);a.equal(out.start,p.start);
 a.ok(!Object.hasOwn(out,'groups')&&!Object.hasOwn(out,'labels'));
 a.equal(P.link(t.code,true),'https://vince0120.github.io/campus-kit/circuit/?lang=en#route='+t.code);
 a.equal(P.token(P.sample(),table).code,t.code);
 for(const s of ['x','',t.code.slice(0,-1),t.code+'0',t.code+'!',t.code.slice(0,7)+'z'+t.code.slice(8),'0'.repeat(661)])a.throws(()=>P.decode(s));
 const q=P.settings(p,{...p,r:24,g:48,groups:[],run:10,base:Array(16).fill(3),labels:Array(16).fill('')});
 const large=P.solve(q).table,encoded=P.token(q,large);
 a.equal(encoded.code.length,654);a.deepEqual(P.decode(encoded.code).table,large);
});

test('Malformed settings, negative capacities, duplicates and midnight overflow are rejected',()=>{
 const p=P.sample();
 for(const row of [{v:4},{g:0},{g:49},{base:[0]},{labels:Array(4).fill('\n')},{c:[[-1]]},{c:[[1,2],[2]]},
   {groups:Array(6).fill('same')},{start:1438},{gap:.5},{run:181},{past:[[0,0]]}]){
   a.throws(()=>P.read({...p,...row}));
 }
 a.throws(()=>P.amend(p,[{s:1,r:1,cap:1.5}]),bad('cap'));
 a.throws(()=>P.more(p,22),bad('rounds'));
 a.equal(P.read({...p,start:1371}).start,1371);
 a.throws(()=>P.more({...p,start:1371},1),bad('midnight'));
 a.match(P.csv([['=private',' @open','-todo','a "quote"']]),/"'=private","'@open","'-todo","a ""quote"""/);
});

test('Compare the busiest round and load balance to complete enumeration on tiny classes',()=>{
 const score=(c,table)=>{
   const counts=c.map(row=>row.map(()=>0));
   for(const row of table)row.forEach((s,r)=>{if(s!==-1)counts[s][r]++;});
   const rounds=c[0].map((_,r)=>counts.reduce((n,row)=>n+row[r],0));
   const squares=counts.flat().concat(rounds).reduce((n,v)=>n+v*v,0);
   return Math.max(...rounds)*10000+squares;
 };
 let seed=991;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)%3);
 const routes=[[0,1,-1],[0,-1,1],[-1,0,1],[1,0,-1],[1,-1,0],[-1,1,0]];
 for(let i=0;i<70;i++){
   const c=seq(2,()=>seq(3,rnd)),g=2+(i%2),candidates=[];
   const enumerate=rows=>{
     if(rows.length===g){
       for(let s=0;s<2;s++)for(let r=0;r<3;r++)
         if(rows.filter(x=>x[r]===s).length>c[s][r])return;
       candidates.push(score(c,rows));return;
     }
     for(const route of routes)enumerate(rows.concat([route]));
   };
   enumerate([]);const result=C.solve(g,c);
   if(!candidates.length)a.equal(result.status,'impossible');
   else a.equal(score(c,result.table),Math.min(...candidates));
 }
});

test('Random timetable certificates, smallest extra round counts and capacity edits',()=>{
 let seed=329469;
 const next=n=>Math.floor(n*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296));
 const limit=process.env.LAB_CIRCUIT_STRESS==='1'?3500:200;
 const feasible=(g,c)=>C.solve(g,c,{suggest:false}).status==='ok';
 let valid=0,repaired=0,locked=0;
 for(let i=0;i<limit;i++){
   const g=1+next(18),s=1+next(9),r=1+next(13);
   const base=seq(s,()=>Math.max(1,Math.ceil(g/r)+next(3)-1));
   const c=base.map(v=>seq(r,()=>next(3)?v:next(v+1)));
   const result=C.solve(g,c,{baseline:base});
   if(result.status==='ok'){
     a.ok(C.verify(g,c,result.table));valid++;
     const f=next(r+1),prefix=result.table.map(row=>row.slice(0,f));
     if(f<r)c[next(s)][f+next(r-f)]=0;
     const ret=C.solve(g,c,{prefix,prior:result.table});
     if(ret.status==='ok'){locked++;a.ok(C.verify(g,c,ret.table,prefix));}
     continue;
   }
   const x=result.advice;a.ok(!feasible(x.maxGroups+1,c));
   if(x.maxGroups)a.ok(feasible(x.maxGroups,c));
   if(x.extra){
     const plus=k=>c.map((row,s)=>row.concat(Array(k).fill(base[s])));
     a.ok(feasible(g,plus(x.extra)));a.ok(!feasible(g,plus(x.extra-1)));
   }
   if(x.edits){
     const inc=x.edits.reduce((n,{s,r,cap,old})=>{a.equal(c[s][r],old);c[s][r]=cap;return n+cap-old;},0);
     a.equal(inc,result.missing);a.ok(feasible(g,c));repaired++;
   }else a.ok(r<s);
 }
 if(limit>200)console.log({limit,valid,repaired,locked});
});
