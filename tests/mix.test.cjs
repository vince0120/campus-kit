'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../docs/mix/scheduler'),R=require('../docs/mix/records');
const templates=require('../docs/mix/designs');
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const plan=(n,groups,rounds,extra={})=>({n,groups,rounds,seed:543,absent:list(rounds,()=>[]),apart:[],...extra});

test('templates have balanced coverage, no duplicates, replayable ID reshuffles',()=>{
 for(const [key,table] of Object.entries(templates)){
   const [n,g]=key.split('-').map(Number),seen=new Set(),s=plan(n,g,table.length);
   for(const row of table){
     assert.equal(row.length,g);
     assert.deepEqual(row.flat().sort((a,b)=>a-b),list(n,i=>i));
     for(const group of row){
       assert.equal(group.length,n/g);
       for(const i of group)for(const j of group)if(i<j){
         assert(!seen.has(i*n+j));seen.add(i*n+j);
       }
     }
   }
   const a=M.solve(s);
   assert.equal(a.score[0],0);
   assert.deepEqual(M.solve(s),a);
   assert.notDeepEqual(M.solve({...s,seed:12}).table,a.table);
 }
 for(const [n,g,r] of [[16,4,5],[25,5,6],[64,8,9],[81,9,10],[10,5,9],[30,8,10],[31,8,10]]){
   const s=plan(n,g,r);
   assert.equal(M.solve(s).score[0],0);
 }
});
test('32 × 10 with 16 disjoint keep-apart pairs and one absence per round',()=>{
 const apart=list(16,i=>[i,i+16]);
 const s=plan(32,8,10,{apart}),a=M.solve(s),b=M.analyze(s,a.table);
 assert.equal(b.unique,480);assert.equal(b.repeated,0);
 for(const p of b.people){
   assert.equal(p.unique,30);assert.equal(p.partners.length,30);
   assert(!p.partners.some(([id])=>Math.abs(id-p.id)===16));
 }
 const changed={...s,absent:list(10,i=>[i])};
 assert.equal(M.solve(changed).score[0],0);
});
test('accounting counts every occurrence after the first, including locked duplicates',()=>{
 const s=plan(6,2,3),table=list(3,()=>[[0,1,2],[3,4,5]]),a=M.analyze(s,table,2);
 assert.deepEqual(a.score,[12,18,96,0]);
 assert.equal(a.total,18);assert.equal(a.peak,3);assert.equal(a.unique,6);
 assert.equal(a.lower.locked,6);assert.equal(a.lower.overlap,2);assert.equal(a.lower.minimum,8);
 assert.deepEqual(a.people[0],{id:0,contacts:6,unique:2,repeats:4,seat:[0,0,0],partners:[[1,3],[2,3]]});
 const b=M.solve(s,table.slice(0,2),table);
 assert.equal(b.method,'exact');assert.equal(b.score[0],8);
 assert.deepEqual(b.table.slice(0,2),table.slice(0,2));
 const c=M.solve(plan(4,2,4));assert.deepEqual(c.score,[2,2,4,0]);
});
test('historical and future rows stay unchanged on a local edit, with no mutation',()=>{
 const {spec,table}=R.example(32,8,10);
 const snap=JSON.stringify(table);
 for(let i=0;i<spec.n;i++){
   const a=M.attend(spec,table,3,3,i);
   assert.deepEqual(a.changes,[]);assert(!a.adding);assert(a.minimal);
   assert.deepEqual(a.table.filter((_,t)=>t!==3),table.filter((_,t)=>t!==3));
   assert.equal(M.analyze(a.spec,a.table).people[i].seat[3],-1);
   const b=M.attend(a.spec,a.table,3,3,i);
   assert(b.adding);assert.deepEqual(b.changes,[]);assert.deepEqual(b.spec,spec);
 }
 const i=table[2][0][0],j=table[2][1][0];
 const next=M.swap(spec,table,2,2,i,j);
 assert.equal(next[2][1][0],i);assert.equal(next[2][0][0],j);
 assert.throws(()=>M.swap(spec,table,3,2,i,j),/swap/);
 assert.throws(()=>M.attend(spec,table,3,2,i),/locked/);
 assert.equal(JSON.stringify(table),snap);
});
test('pair drop shrinks group count without singleton, larger redraw is explicit',()=>{
 const {spec,table}=R.example(12,6,5);
 for(let i=0;i<12;i++){
   const r=M.attend(spec,table,0,0,i);
   assert.equal(r.table[0].length,5);
   assert.equal(r.changes.length,table[0].at(-1).includes(i)?1:2);
   assert.equal(Math.min(...r.table[0].map(g=>g.length)),2);
 }
 const s=plan(6,2,1,{apart:[[0,2],[0,3]],absent:[[0]]});
 const old=[[[2,3],[1,4,5]]];
 assert.throws(()=>M.attend(s,old,0,0,0),/repair/);
 const r=M.attend(s,old,0,0,0,true);
 assert.equal(r.minimal,false);assert.equal(r.changes.length,1);
 assert.throws(()=>M.swap(r.spec,r.table,0,0,0,r.table[0].find(g=>g.includes(2)).find(i=>i!==2)),/conflict/);
});
test('invalid specifications and impossible exclusions cannot leak as partial results',()=>{
 const s=plan(6,2,1);
 for(const [key,value,code] of [['n',121,/class/],['groups',4,/groups/],['rounds',17,/rounds/],['seed',-1,/rounds/],
   ['apart',[[1,1]],/apart/],['apart',[[2,1],[1,2]],/apart/],['absent',[[0,0]],/absent/],
   ['absent',[[1,2,3,4,5]],/attendance/],['apart',[[1,2],[1,3],[1,4],[1,5]],/isolated/],
   ['apart',[[0,1],[0,2],[1,2]],/impossible/]]){
   assert.throws(()=>M.solve({...s,[key]:value}),code);
 }
 assert.throws(()=>M.analyze(s,[[[0,1,2],[3,4,4]]]),/shape/);
 assert.throws(()=>M.solve(plan(6,2,1,{apart:[[0,1]]}),[[[0,1,2],[3,4,5]]]),/conflict/);
});
test('uneven groups, absence and prefix search still respect baseline and the computed bound',()=>{
 for(let k=0;k<8;k++){
   const s=plan(12+k*3,3+k,5,{seed:k,absent:[[0],[],[1,7],[2,4,6],[]],apart:[[0,1],[1,2],[2,3],[1,8]]});
   const first=M.solve(s),frozen=first.table.slice(0,2);
   const b=M.solve({...s,seed:k+1},frozen,first.table);
   assert.deepEqual(b.table.slice(0,2),frozen);
   assert(!M.better(first.score,b.score));
   const stats=M.analyze(s,b.table,2);
   assert(stats.repeated>=stats.lower.minimum);
   assert.equal(stats.people.reduce((x,v)=>x+v.repeats,0),stats.repeated*2);
   assert.equal(stats.rounds.reduce((x,v)=>x+v.repeated.length,0),stats.repeated);
 }
});
test('private roster backup validates names, spec and every seat, CSV omits constraints',()=>{
 const v=R.example(4,2,2);
 v.names=R.roster(' ＋1,2 \n=3\n"Hi!"\nå');v.fixed=1;
 const raw=R.save(v),b=R.restore(raw);
 assert.deepEqual(b,{...v,demo:false});
 assert.throws(()=>R.roster('A\nＡ\nC\nD'),/unique/);
 assert.throws(()=>R.roster('a\nb\nC\nx\u202E'),/name/);
 for(const a of [{fixed:3},{fixed:null},{names:[null,0,1,2]},{table:[[[0,1],[0,1]]]},{format:'v9'}]){
   assert.throws(()=>R.restore(JSON.stringify({...JSON.parse(raw),...a})));
 }
 const csv=R.csv(v,true);
 assert(csv.includes('"\'＋1,2"')&&csv.includes('"\'=3"')&&csv.includes('"""Hi!"""'));
 assert(!/apart|seed|fixed/.test(csv));
});
