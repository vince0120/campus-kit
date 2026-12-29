'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const TB=require('../docs/curve/events');
const I=require('../docs/curve/input');
const E=require('../docs/curve/engine');
const P=require('../docs/curve/plot');
const D=require('../docs/curve/demo');
const text=s=>I.readText(s);
const setup=items=>items.map(x=>text(JSON.stringify(x)));
const wide=[[{step:5,loss:1},{step:10,loss:2,acc:0.9},{step:15,loss:3,acc:0.8}],
 [{step:0,loss:4},{step:5,loss:5}]];
const csv='step,loss\n4,2\n5,9\n1,5\n3,7';
test('real digit run retains the intended branch and old peak stays out',()=>{
 const f=setup(D),s=E.demo(f),a=E.assemble(f,s),v=E.series(a,'val/accuracy');
 assert.deepEqual(a.counts,{keep:75,tail:72,prefix:6});
 assert.deepEqual([v.best.t,v.best.v,v.original.t,v.original.v,v.last.t,v.last.v],[180,0.9527778,340,0.9583333,240,0.95]);
 assert.equal(E.series(a,'val/loss',false).best.v,0.3915283);
 const retained=text(E.csv(a)).rows;
 assert.deepEqual(retained.map(r=>[r.tag,r.step,r.v,r.wall]),a.retained.map(r=>[r.tag,r.t,r.v,r.wall]));
 assert.equal(E.csv(a,true).trim().split(/\r?\n/).length,154);
});
test('replace from vs resume after cuts only one side of a shared checkpoint and also purges absent tags',()=>{
 const f=setup(wide),s=E.plan(f);
 const waiting=E.assemble(f,s);
 assert.equal(waiting.questions,1);
 assert.throws(()=>E.csv(waiting),{kind:'review'});
 Object.assign(s.parts[1],{mode:'from',t:10,shift:10});
 const from=E.assemble(f,s);
 assert.deepEqual(from.retained.map(r=>r.v),[1,4,5]);
 assert.equal(from.counts.tail,4);
 s.parts[1].mode='after';
 const after=E.assemble(f,s);
 assert.deepEqual(after.retained.map(r=>r.v),[1,2,0.9,5]);
 assert.equal(after.counts.prefix,1);
 s.parts[1].shift=-2;
 assert.throws(()=>E.assemble(f,s),{kind:'shift'});
});
test('per-key setbacks keep entire records together without treating asynchronous validation as a restart',()=>{
 const f=text('step,loss,val\n30,1,\n50,2,\n19,,8\n21,,5\n20,3,7');
 assert.deepEqual(f.cuts,[{at:6,i:4,step:20,type:'back'}]);
 const g=text('step,val,loss\n30,,3\n50,,4\n19,2,\n20,4,5');
 assert.equal(g.cuts[0].i,3);
 assert.equal(text('step,loss\n1,2\n1,3\n1,3').cuts.length,0);
 assert.equal(text(csv).cuts[0].i,2);
});
test('explicit policies, individual overrides and same-value deduplication',()=>{
 const f=[text('step,m\n1,4\n1,6\n1,4\n2,5\n2,5')],p=E.plan(f);
 let a=E.assemble(f,p);
 assert.equal(a.unresolved,1);assert.equal(a.counts.same,1);assert.equal(a.repeated,2);
 p.policy='last';a=E.assemble(f,p);
 assert.equal(a.ready,true);assert.equal(a.retained[0].id,'A-3');
 p.policy='first';assert.equal(E.assemble(f,p).retained[0].id,'A-1');
 p.picks[a.conflicts[0].k]='A-2';a=E.assemble(f,p);
 assert.equal(a.retained[0].v,6);assert.equal(a.counts.picked,2);
 p.picks[a.conflicts[0].k]='A-52';assert.equal(E.assemble(f,p).ready,false);
});
test('manual split, reorder and full coverage in a file-bound recipe',()=>{
 const f=setup(wide);f[0].hash='a'.repeat(64);f[1].hash='b'.repeat(64);
 const p=E.plan(f);
 assert.throws(()=>E.split(f,p,0,1),{kind:'split'});
 E.split(f,p,0,2);
 assert.equal(E.joinable(p.parts,1),true);
 assert.deepEqual(p.parts.map(r=>[r.i,r.end]),[[0,1],[1,5],[0,2]]);
 p.parts[1].mode='mix';p.parts[2].mode='skip';p.parts.reverse();
 const book=E.recipe(f,p,'loss',false);
 assert.deepEqual(E.restore(f,JSON.parse(JSON.stringify(book))),p);
 assert.throws(()=>E.restore(f,fake(book,copy=>copy.settings.parts[1].i++)),{kind:'recipe'});
 assert.throws(()=>E.restore(f.slice().reverse(),book),{kind:'match'});
 assert.throws(()=>E.restore(f,fake(book,copy=>copy.settings.parts.pop())),{kind:'recipe'});
 p.parts.reverse();E.unsplit(p,1);
 assert.equal(p.parts[0].end,5);
});
function fake(b,change){const copy=structuredClone(b);change(copy);return copy;}
test('strict CSV, quoted names, long TSV and MLflow three-column data',()=>{
 const table=text('\ufeffWall time,Step,"loss, ""val""",train\r\n42,0,1,3\r\n43,10,2,');
 assert.deepEqual(table.rows.map(r=>r.v),[1,3,2]);assert.equal(table.rows[0].tag,'loss, "val"');
 const g=text('tag\tglobal_step\tvalue\ttimestamp_ms\nacc\t3\t0.5\t2001');
 assert.equal(g.rows[0].wall,2.001);assert.equal(g.format,'TSV');
 assert.equal(text('Wall time,Step,Value\n400,2,0.5').single,true);
 const m=text('1700000000100 0.5 5\n1700000000400 1e-7 6');
 assert.deepEqual(m.rows.map(r=>[r.step,r.wall,r.v]),[[5,1700000000.1,0.5],[6,1700000000.4,1e-7]]);
 assert.throws(()=>text('1700000 1 1 data id'),{kind:'mlflow'});
 for(const value of ['a,b\n1,2','step,k,k\n1,2,4','step,k\n-2,1','step,k\n2.7,1','step,k\n10,2,1','step,k\n2,"5','step,k\n4,fun()'])assert.throws(()=>text(value),value);
});
test('only top-level numeric JSON metrics are used and skipped values are surfaced',()=>{
 const a=text('{"log_history":[{"step":12,"eval_loss":0.8,"note":"abc","nested":{"k":1}},{"step":40,"eval_loss":"NaN"}]}');
 assert.equal(a.format,'Trainer');assert.equal(a.invalid,1);assert.equal(a.ignored,2);
 const p=E.plan([a]);
 assert.equal(E.assemble([a],p).ready,false);p.ack=true;
 assert.equal(E.assemble([a],p).ready,true);
 const j=text('{"step":10,"m":0}\n{"step":11,"m":2}');
 assert.equal(j.format,'JSONL');assert.deepEqual(j.rows.map(r=>r.v),[0,2]);
 assert.throws(()=>text('{"loss":1}'),{kind:'step'});
 assert.throws(()=>text('{"step":1,"v":{}}'),{kind:'empty'});
});
test('never trust spreadsheet formulas or markup in labels',()=>{
 const name='  =1+3 <tag> & "text"',f=setup([[{step:5,[name]:-0.1}]]),p=E.plan(f),a=E.assemble(f,p);
 assert.match(E.csv(a),/"'  =1\+3/);
 assert.match(E.csv(a),/,-0\.1,/);
 const fig=P.draw(a,p,E.series(a,name),{width:1080,exporting:true});
 assert.ok(!fig.svg.includes('<tag>'));
 assert.match(fig.svg,/&lt;tag&gt;/);
 assert.throws(()=>I.label('\u0001bad'),{kind:'tag'});
});
test('TFRecord masked checks, restart without a following point and truncated ends',()=>{
 const encode=arr=>{
   const body=Buffer.from(arr),header=Buffer.alloc(12),tail=Buffer.alloc(4);
   header.writeUInt32LE(body.length);header.writeUInt32LE(TB.masked(header.subarray(0,8)),8);
   tail.writeUInt32LE(TB.masked(body));return Buffer.concat([header,body,tail]);
 };
 assert.equal(TB.crc(Buffer.from('123456789')),0xe3069283);
 const v=encode([16,5,42,10,10,8,10,1,109,21,0,0,128,63]);
 const marker=encode([16,4,58,2,8,1]);
 const f=I.read(Buffer.concat([v,marker,marker,v.subarray(0,8)]));
 assert.equal(f.rows[0].v,1);assert.equal(f.tail,8);
 assert.deepEqual(f.cuts.map(x=>x.i),[1,1]);
 assert.throws(()=>I.read(v.subarray(0,7)),{kind:'short'});
 const broken=Buffer.from(v);broken[12]^=1;assert.throws(()=>I.read(broken),{kind:'crc'});
 assert.throws(()=>I.read(encode([16,255])),{kind:'proto'});
});
test('screen reduction preserves short spikes, points can be inspected at full resolution',()=>{
 const f=setup([Array.from({length:6000},(_,step)=>({step,y:step===452?120:step===453?-1:0}))]);
 const plan=E.plan(f),a=E.assemble(f,plan),s=E.series(a,'y'),fig=P.draw(a,plan,s,{width:300});
 const sampled=P.thin(s.values,fig.px);
 assert.ok(sampled.length<1200);
 assert.equal(Math.max(...sampled.map(r=>r.v)),120);
 assert.equal(Math.min(...sampled.map(r=>r.v)),-1);
 assert.equal(fig.nearest(fig.px(452)),452);assert.equal(fig.positions.length,6000);
 assert.ok(fig.reduced);
 assert.equal(E.series(a,'y',false).best.t,453);
 for(const v of [[2,2],[0,0],[1e-290,-1e-290],[1e290,1e289],[1e-25,1e25],[1e9,1e9+0.01]]){
   const input=setup([v.map((y,step)=>({step,y}))]),q=E.plan(input),out=E.assemble(input,q);
   assert.doesNotMatch(P.draw(out,q,E.series(out,'y'),{width:320}).svg,/Infinity|NaN/);
 }
});
test('500 seeded chains agree with a sequential reference for every kept id, value and tag',()=>{
 let seed=20261229;
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let z=0;z<500;z++){
   const logs=Array.from({length:1+rnd(9)},()=>Array.from({length:5+rnd(19)},(_,j)=>({
     step:j*2,m:rnd(8),...(rnd(3)?{}:{k:rnd(10)})})));
   const inputs=setup(logs),p=E.plan(inputs);
   p.policy=rnd(3)?'last':'first';
   let desired=[];
   for(const part of p.parts){
     const mode=part.mode=['from','after','mix','mix','skip'][rnd(5)];
     part.shift=rnd(14);part.t=rnd(36);
     if(mode==='skip')continue;
     let extra=inputs[part.s].rows.map((r,k)=>[E.id(part.s,k),r.step+part.shift,r.tag,r.v]);
     if(mode==='from'||mode==='after'){
       const acceptPrev=step=>mode==='from'?step<part.t:step<=part.t;
       desired=desired.filter(r=>acceptPrev(r[1]));
       extra=extra.filter(r=>!acceptPrev(r[1]));
     }
     desired.push(...extra);
   }
   const pick=new Map();
   for(const row of desired){
     const key=row[1]+','+row[2];
     if(!pick.has(key))pick.set(key,[]);
     pick.get(key).push(row);
   }
   const expected=Array.from(pick.values(),group=>group.every(r=>r[3]===group[0][3])||p.policy==='first'?group[0]:group.at(-1));
   const actual=E.assemble(inputs,p);
   assert.deepEqual(actual.retained.map(r=>[r.id,r.t,r.tag,r.v]).sort(),expected.sort());
   assert.equal(actual.rows.length,inputs.reduce((n,f)=>n+f.rows.length,0));
 }
});
