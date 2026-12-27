const test=require('node:test'),a=require('node:assert/strict');
const C=require('../docs/pitch/coach.js'),Transcript=require('../docs/replay/transcript.js');
const base=C.plan({title:'蓄水实验',total:480,reserve:120,
 parts:[30,80,130,75,45].map((target,i)=>({
   name:'环节 '+i,who:'讲者 '+i%2,target,page:i*3+1,note:'个人提词-'+i,lock:i===2
 }))});
const sample={p:base,durations:[29000,71000,133000,90000,41321]};
test('clock fields, budgets, pages, and project inputs must be consistent',()=>{
 a.equal(C.seconds(' ０６：１０ '),370);a.equal(C.seconds('123'),123);
 for(const v of ['5:6','5.5','05:60','0:05:00',''])a.throws(()=>C.seconds(v));
 a.equal(C.clock(62369,true),'01:02.3');a.equal(C.clock(3600000),'60:00');
 a.deepEqual(C.pageRange(base,2,20),[7,9]);a.deepEqual(C.pageRange(base,4,20),[13,20]);
 for(const v of [{total:125,reserve:121},{title:''},{parts:[...base.parts].reverse()},{parts:[]}])a.throws(()=>C.plan({...base,...v}));
 for(const durations of [[10],[-5,60,30,7,9],[1e9,200,700,800,900]])a.throws(()=>C.record({...sample,durations}));
 const saved=C.project(base,[{...sample,transcript:'private',filename:'sentinel'}]);
 a.doesNotMatch(JSON.stringify(saved),/private|sentinel/);
 a.deepEqual(C.restore(JSON.parse(JSON.stringify(saved))).history[0],sample);
 a.throws(()=>C.restore({...saved,format:''}));
});
test('allocation preserves locked time, floor and exact sum across 2500 budgets',()=>{
 for(let i=0;i<2500;i++){
   const out=C.distribute({...base,total:i+270},[32,99,1,441,1]);
   a.equal(out.planned,out.budget);a.equal(out.parts[2].target,130);
   a.ok(out.parts.every(x=>x.target>=5&&Number.isInteger(x.target)));
   a.deepEqual(C.distribute(out),out);
 }
 a.deepEqual(C.distribute({...base,total:252+120},[7,7,1,7,7]).parts.map(x=>x.target),[31,31,130,30,30]);
 a.throws(()=>C.distribute({...base,total:269}),/锁定/);
 a.throws(()=>C.distribute(base,[0,0,1,1,1]));
 a.throws(()=>C.distribute({...base,total:500,parts:base.parts.map(x=>({...x,lock:true}))}),/全部/);
});
test('delayed timer renders, pause, accidental handover and undo lose no active time',()=>{
 const s=new C.Session(base);a.throws(()=>s.pause(20));a.throws(()=>s.record());
 s.start(1234);a.throws(()=>s.advance(1234));
 a.equal(s.view(16234).local,15000);
 s.pause(21234);a.equal(s.view(88888).ms,20000);s.start(99999);
 s.advance(108999);a.equal(s.view(108999).deadline,81000);
 s.advance(110000);s.undo();a.equal(s.view(110000).into,1001);
 s.advance(179999);s.advance(312999);s.advance(402999);s.advance(444320);
 a.equal(s.phase,'done');a.deepEqual(s.record(),sample);
 a.equal(s.view(999999).remaining,-4321);
 a.equal(s.view(999999).into,41321);a.throws(()=>s.undo());a.throws(()=>s.start(1));
});
test('500 simulated runs stay exact through irregular updates, delays and random pauses',()=>{
 let seed=4466;const rng=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let it=0;it<500;it++){
   const s=new C.Session(base),expect=[];
   let t=rng(1000);s.start(t);
   for(let i=0;i<base.parts.length;i++){
     const ms=100+rng(250000),part=rng(ms);expect.push(ms);
     t+=part;s.view(t);s.pause(t);t+=rng(600000);s.start(t);
     t+=ms-part;s.advance(t);
   }
   a.deepEqual(s.record().durations,expect);
 }
});
test('reviews compare compatible sessions and group speakers who return later',()=>{
 const one=C.summarize(sample,{...sample,durations:base.parts.map(p=>p.target*1000)});
 a.equal(one.speakers.length,2);a.equal(one.speakers[0].ms,203321);
 a.equal(one.over,4321);a.equal(one.most.name,'环节 3');a.equal(one.change,4321);
 a.equal(C.summarize(sample,{...sample,p:{...base,title:'另一个题目'}}).change,null);
 a.doesNotMatch(C.report(sample),/个人提词/);
 const out=C.srt(sample);a.doesNotMatch(out,/个人提词/);
 const parsed=Transcript.parse(out);a.equal(parsed.cues.length,5);a.equal(parsed.ignored,0);
 a.deepEqual(parsed.cues.map(c=>c.b-c.a),sample.durations);
});
test('overlapping cues, offsets and split cues count only active interval coverage',()=>{
 const cues=[{a:100,b:12000,text:'甲'},{a:10000,b:30000,text:'乙'},{a:31000,b:35000,text:'丙'},{a:90000,b:160000,text:'丁'}];
 const data=C.coverage(sample,cues);
 a.deepEqual(data.map(x=>x.length),[28900,15000,60000,0,0]);a.equal(data[1].first,'乙');
 a.equal(C.coverage(sample,cues,500)[0].length,28400);
 a.equal(C.coverage(sample,cues,-1000)[0].length,29000);
 a.throws(()=>C.coverage(sample,cues,5000000));
});
