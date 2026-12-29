'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const X=require('../docs/rank/engine.js');
const small=()=>({
 topics:[2,2,2,1,2,2].map((cap,i)=>({id:'ABCDEF'[i],cap,pool:i<2?'LAB':''})),
 pools:[{id:'LAB',cap:3}],
 people:['AB','B','A','AB','CD','FA','EFC','FD','AFED','DCF',''].map((s,i)=>({id:'S'+String(i+1).padStart(2,'0'),choices:[...s]}))
});
test('one shared bottleneck, one blank and a real trade-off',()=>{
 const r=X.solve(small());
 assert.deepEqual(r.sum.metrics.profile,[8,0,1,0]);
 assert.deepEqual(r.worst.metrics.profile,[6,3,0,0]);
 assert.equal(r.sum.metrics.count,9);assert.equal(r.sum.metrics.blank,1);
 assert.equal(r.cut.seats,3);assert.equal(r.cut.missing,1);
 assert.deepEqual(r.cut.people,['S01','S02','S03','S04']);
 assert.deepEqual(r.cut.projects,['A','B']);
 assert.deepEqual(r.cut.fixes,[[{kind:'pool',id:'LAB',cap:3}]]);
 const more=X.simulate(r,[{kind:'pool',id:'LAB',cap:4}]);
 assert.equal(more.test.sum.metrics.waiting,0);
 assert.equal(more.test.worst.metrics.count,10);
 assert.equal(X.simulate(r,[{kind:'topic',id:'B',cap:3}]).test.sum.metrics.waiting,1);
 assert.equal(r.sum.metrics.waiting,1);
});
test('an equal outcome for an individual is witnessed by an entire feasible allocation',()=>{
 const r=X.solve(small());
 const s=r.worst.rows.find(p=>!p.topic&&p.options.length);
 assert.ok(s);
 const alt=r.worst.witness(s.id,s.options[0]);
 assert.ok(alt.changes.some(d=>d.id===s.id&&d.to===s.options[0]));
 assert.equal(alt.metrics.count,9);assert.equal(alt.metrics.total,12);assert.equal(alt.metrics.worst,2);
 assert.equal(r.worst.rows.find(p=>p.id===s.id).topic,'');
 assert.throws(()=>r.worst.witness(s.id,'F'),/alternative/);
 assert.throws(()=>r.worst.witness('S11','A'),/alternative/);
});
test('a closed project and a zero supervisor quota may need changing together',()=>{
 const data={pools:[{id:'Lab',cap:0}],topics:[{id:'X',cap:0,pool:'Lab'}],people:[{id:'A',choices:['X']}]};
 const base=X.solve(data);assert.equal(base.worst.metrics.average,null);
 assert.equal(base.cut.missing,1);
 const pair=base.cut.fixes[0];assert.equal(pair.length,2);
 for(const x of pair)assert.equal(X.simulate(base,[{...x,cap:1}]).test.sum.metrics.count,0);
 assert.equal(X.simulate(base,pair.map(x=>({...x,cap:1}))).test.worst.metrics.count,1);
});
test('inactive choices retain their original ordinal and ties occupy a single rank',()=>{
 const base=X.solve({topics:[{id:'X',cap:0},{id:'Y',cap:1},{id:'Z',cap:1}],
   people:[{id:'A',choices:['X',['Z','Y']]},{id:'B',choices:[]}]});
 assert.deepEqual(base.worst.metrics.profile,[0,1]);
 assert.deepEqual(base.sum.rows[0].options,['Y','Z']);
 assert.equal(base.sum.rows[0].rank,2);assert.equal(base.sum.rows[1].canWait,false);
 const allBlank=X.solve({topics:[{id:'T',cap:0}],people:[{id:'A',choices:[]}]});
 assert.deepEqual(allBlank.sum.metrics.profile,[]);assert.equal(allBlank.cut.missing,0);
 assert.equal(allBlank.worst.metrics.worst,0);assert.equal(allBlank.sum.metrics.blank,1);
});
test('reordering inputs preserves ties, membership and shortage evidence',()=>{
 const one=small(),two=small();two.topics.reverse();two.people.reverse();two.pools.reverse();
 assert.equal(JSON.stringify(X.solve(one)),JSON.stringify(X.solve(two)));
 const data={topics:[{id:'A',cap:1},{id:'B',cap:1}],people:[{id:'X',choices:[['A','B']]},{id:'Y',choices:[['A','B']]}]};
 const seen=new Set();
 for(let i=1;i<=45;i++){
   const base=X.solve({...data,seed:i});
   seen.add(base.sum.rows[0].topic);
   assert.equal(base.worst.metrics.first,2);
   assert.deepEqual(base.sum.rows[0].options,['A','B']);
 }
 assert.equal(seen.size,2);
});
test('never infer an ID, duplicate preference, group quota or capacity',()=>{
 const changes=[
   [r=>r.people[0].choices.push('B'),'repeatedChoice'],
   [r=>r.people[0].choices.push('Z'),'unknownTopic'],
   [r=>r.people[0].choices.push([]),'tier'],
   [r=>r.people[0].id='s02','repeat'],
   [r=>r.topics[0].id='=X','id'],
   [r=>r.topics[0].title='+1','title'],
   [r=>r.topics[0].cap=1.5,'cap'],
   [r=>r.pools[0].cap=-1,'cap'],
   [r=>r.pools=[],'unknownPool'],
   [r=>r.seed=0,'seed'],
   [r=>r.people[0].choices=Array(25).fill('A'),'ranks']
 ];
 for(const [change,err] of changes){
   const input=small();change(input);assert.throws(()=>X.solve(input),new RegExp(err));
 }
 assert.throws(()=>X.changed(small(),[{kind:'topic',id:'X',cap:0}]),/cap/);
 assert.throws(()=>X.changed(small(),[1,2].map(cap=>({kind:'topic',id:'A',cap}))),/updates/);
});

// Directly enumerate all valid vectors of choices. This reference does not
// use flows, residual paths, binary search or the production validator.
function enumerate(d){
 const usage=new Map(),quota=new Map(),offers=new Map(d.topics.map(t=>[t.id,t]));
 const pools=new Map(d.pools.map(t=>[t.id,t.cap])),all=[],row=[];
 function next(i,count,total,worst){
   if(i===d.people.length){all.push({count,total,worst,row:row.slice()});return;}
   const p=d.people[i];
   row[i]='';next(i+1,count,total,worst);
   for(const [j,tier] of p.choices.entries())for(const id of tier){
     const t=offers.get(id),m=usage.get(id)||0,n=quota.get(t.pool)||0;
     if(m>=t.cap||t.pool&&n>=pools.get(t.pool))continue;
     usage.set(id,m+1);quota.set(t.pool,n+1);row[i]=id;
     next(i+1,count+1,total+j+1,Math.max(worst,j+1));
     usage.set(id,m);quota.set(t.pool,n);
   }
 }
 next(0,0,0,0);
 const best=Math.max(...all.map(t=>t.count));
 const many=all.filter(r=>r.count===best),worst=Math.min(...many.map(t=>t.worst));
 function minimal(a){const sum=Math.min(...a.map(t=>t.total));return a.filter(t=>t.total===sum);}
 return {sum:minimal(many),worst:minimal(many.filter(t=>t.worst===worst))};
}
function randomCases(n){
 let state=515;
 const draw=m=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*m);};
 return Array.from({length:n},()=>{
   const topics=Array.from({length:1+draw(4)},(_,i)=>({id:'T'+i,cap:draw(3),pool:['','G','H'][draw(3)]}));
   const people=Array.from({length:1+draw(6)},(_,i)=>{
     const open=topics.map(t=>t.id),choices=[];
     for(let j=draw(open.length+1);j>0;j--){
       const name=open.splice(draw(open.length),1)[0];
       if(!choices.length||draw(4))choices.push([name]);else choices.at(-1).push(name);
     }
     return {id:'P'+i,choices};
   });
   return {people,topics,pools:[{id:'G',cap:draw(4)},{id:'H',cap:draw(4)}],seed:1+draw(100000)};
 });
}
test('450 exhaustive comparisons of both objectives, every supported edge and waitlist alternative',()=>{
 for(const d of randomCases(450)){
   const actual=X.solve(d),oracle=enumerate(d);
   for(const k of ['sum','worst']){
     const r=actual[k],expected=oracle[k],set=new Set(expected.map(t=>t.row.join('|')));
     assert.ok(set.has(r.rows.map(i=>i.topic).join('|')));
     for(const [i,row] of r.rows.entries()){
       const possible=new Set(expected.map(t=>t.row[i]));
       assert.equal(row.canWait,!!d.people[i].choices.length&&possible.has(''));
       assert.deepEqual(new Set(row.options),new Set([...possible].filter(Boolean)));
       for(const topic of possible)if(topic!==row.topic){
         const alt=r.witness(row.id,topic);
         assert.equal(alt.rows[i].topic,topic);
         assert.ok(set.has(alt.rows.map(x=>x.topic).join('|')));
       }
     }
   }
 }
});
test('160 cases check each extra seat, simultaneous changes and minimum disruption by enumeration',()=>{
 for(const d of randomCases(160)){
   const base=X.solve(d),success=new Set();
   for(const kind of ['topic','pool'])for(const t of kind==='topic'?d.topics:d.pools){
     const edit={kind,id:t.id,cap:t.cap+1};
     const next=X.simulate(base,[edit]),trial=structuredClone(d);
     (kind==='topic'?trial.topics:trial.pools).find(t=>t.id===edit.id).cap++;
     const expected=enumerate(trial);
     if(expected.sum[0].count>base.sum.metrics.count)success.add(kind+'/'+t.id);
     for(const k of ['sum','worst']){
       const moves=expected[k].map(t=>t.row.filter((id,i)=>base[k].rows[i].topic!==id).length);
       assert.equal(next.changes[k].length,Math.min(...moves));
       assert.equal(next.test[k].metrics.count,expected[k][0].count);
       assert.equal(next.test[k].metrics.total,expected[k][0].total);
     }
   }
   const singles=base.cut.fixes.filter(t=>t.length===1).map(([r])=>r.kind+'/'+r.id);
   assert.deepEqual(new Set(singles),success);
   for(const pair of base.cut.fixes.filter(t=>t.length===2)){
     const plus=X.simulate(base,pair.map(x=>({...x,cap:x.cap+1})));
     assert.equal(plus.test.sum.metrics.count,base.sum.metrics.count+1);
   }
   const relevant=new Set(base.cut.people),touched=new Set(base.cut.projects);
   for(const p of d.people)if(relevant.has(p.id))for(const name of p.choices.flat())assert.ok(touched.has(name));
   assert.equal(base.cut.people.length-base.cut.seats,base.sum.metrics.waiting);
 }
});

test('for 120 small classes, identify exactly which single voluntary addition could seat one more person',()=>{
 for(const d of randomCases(120)){
   const base=X.solve(d);
   for(const [i,p] of d.people.entries()){
     if(!p.choices.length)continue;
     for(const t of d.topics){
       if(p.choices.flat().includes(t.id))continue;
       const trial=structuredClone(d);trial.people[i].choices.push([t.id]);
       const expected=enumerate(trial).sum[0].count===base.sum.metrics.count+1;
       const predicted=base.cut.people.includes(p.id)&&base.cut.open.includes(t.id);
       assert.equal(predicted,expected);
     }
   }
 }
});

const F=require('../docs/rank/input.js');
test('tabular input round trips Unicode, delimiters, leading zeros, ties and empty ballots',()=>{
 const parts={
   topics:'Topic,Title,Seats,Pool\r\nT01,"Birds, ""rain"" & sun",2,G\r\nT02,降雨,1,G',
   people:'学生代号\t志愿1\t志愿2\n001\tT01＝T02\t\n002\t\t\n003\tT02\tT01',
   pools:'Pool,Limit\nG,1'
 };
 const d=F.parse(parts,'2026');
 assert.equal(d.topics[0].title,'Birds, "rain" & sun');
 assert.equal(d.people[1].id,'002');
 assert.deepEqual(d.people[0].choices,[['T01','T02']]);
 for(const en of [true,false]){
   assert.deepEqual(F.parse(F.forms(d,en),2026),d);
   const csv=Object.fromEntries(F.kinds.map(k=>[k,F.csv(F.lines(d,k,en))]));
   assert.deepEqual(F.parse(csv,2026),d);
 }
 const bad=s=>F.parse({...parts,people:s},2026);
 assert.throws(()=>bad('person,,T01'),/tier/);
 assert.throws(()=>bad('person,T01=T02,T02'),/repeatedChoice/);
 assert.throws(()=>bad('person,T02=X'),/unknownTopic/);
 assert.throws(()=>bad('person,T01='),/tier/);
 assert.throws(()=>F.parse({...parts,pools:'Other,2'},2026),/unknownPool/);
 assert.throws(()=>F.parse({...parts,topics:'T01,Title,9.5,G'},2026),/cap/);
 assert.throws(()=>F.parse(parts,'1e6'),/seed/);
 assert.match(F.csv([['=1','\t+2']]),/'=1/);
});
test('JSON restore recomputes both rules from input rather than trusting stored placements',()=>{
 const plan=X.solve(F.sample()),trial=X.simulate(plan,[{kind:'pool',id:'LAB',cap:4}]);
 const json=F.backup(plan,trial.test,'worst'),restored=F.restore(json);
 assert.deepEqual(restored.base.d,plan.d);
 assert.deepEqual(restored.trial.test.worst.rows,trial.test.worst.rows);
 assert.deepEqual(restored.trial.changes,trial.changes);
 const input=JSON.parse(json);input.changes[0].cap=999999;
 assert.throws(()=>F.restore(JSON.stringify(input)),/cap/);
 assert.throws(()=>F.restore('{"type":"plan"}'),/backup/);
 assert.throws(()=>F.restore('not a file'),/backup/);
});
test('400-student path requires every student to move to reach full coverage',()=>{
 const topics=Array.from({length:201},(_,i)=>({id:'T'+i,cap:i?2:0}));
 const people=Array.from({length:400},(_,i)=>({id:'S'+i,choices:['T'+Math.floor(i/2),'T'+(Math.floor(i/2)+1)]}));
 const result=X.solve({topics,people});
 for(const mode of ['sum','worst']){
   assert.deepEqual(result[mode].metrics.profile,[0,400]);
   assert.ok(result[mode].rows.every(p=>p.options.length===1&&!p.canWait));
 }
});
