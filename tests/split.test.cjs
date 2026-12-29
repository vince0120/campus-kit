'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const I=require('../docs/split/input'),G=require('../docs/split/graph'),P=require('../docs/split/solve'),R=require('../docs/split/report');
const source=(s,opts={})=>{const t=I.read(s);return G.link(I.select(t,{...I.suggest(t),...opts}));};
const fail=(fn,k,at)=>a.throws(fn,e=>e.kind===k&&(!at||e.at===at));
const propose=(s,k)=>P.solve(source(s),k);
const names=(g,plan)=>new Map(g.rows.map(r=>[r.id,plan.side[r.i]]));
test('Recompute every assignment on restore and preserve the active column choices',async()=>{
 const s=G.example(),g=source(s),pins=new Map([[1,'val'],[4,'train']]);
 const out=P.solve(g,{pins,target:30,prefer:'keep'});
 const spec=R.recipe(g,out,{sha256:await R.digest(s),sep:','},pins,true);
 const read=(obj,raw=s,graph=g)=>R.reopen(JSON.stringify(obj),graph,{text:raw,sep:','},P);
 const got=await read(spec);a.deepEqual(got.pins,pins);a.deepEqual(got.out,out);
 await a.rejects(read(spec,s+' '),{kind:'sourceMismatch'});
 await a.rejects(read(spec,s,source(s,{fold:true})),{kind:'mappingMismatch'});
 await a.rejects(read({...spec,policy:{...spec.policy,pinned:[{group:'G07',split:'val'}]}}),{kind:'restore'});
 await a.rejects(read({...spec,changed:-1}),{kind:'restore'});
 spec.rows[0].split='test';
 await a.rejects(read(spec),e=>e.kind==='destination'&&e.at===2);
});
test('Metadata import is explicit, preserves exact identifiers and tracks physical lines',()=>{
 const text='\ufeffid;subject;label;split;skip\r\n" 001 ";A;yes;训练集;"notes\r\nmore"\r\n\r\n002;B;no;val;x\r\n003;C;;test;x';
 const parsed=I.read(text),g=source(text);
 a.equal(parsed.sep,';');a.deepEqual(g.rows.map(r=>r.at),[2,5,6]);a.equal(g.rows[0].id,' 001 ');
 a.deepEqual(g.rows.map(r=>r.label),['yes','no',null]);a.deepEqual(g.labels,['no','yes']);
 const q=I.read('样本编号\t原片\t划分\t类别\n"hi""x"\t00A\t验证\t读书\n');
 a.equal(I.select(q,I.suggest(q)).rows[0].id,'hi"x');
 a.equal(I.partition('dev'),'val');a.equal(I.partition('holdout'),'test');
});
test('Reject malformed rows, conflicting role mappings, missing keys and duplicate sample IDs',()=>{
 fail(()=>I.read('x,y\n"sample,y'),'csv',2);
 fail(()=>I.read('x,x\n1,2'),'header',1);
 fail(()=>I.read('x,y\n1,2,3'),'width',2);
 fail(()=>source('id,subject\na,p\na,q'),'duplicate',3);
 fail(()=>source('id,subject,clip\na,, '),'missing',2);
 fail(()=>source('id,subject,label\na,q,'),'label',2);
 fail(()=>source('id,subject,split\na,q,bad'),'side',2);
 fail(()=>source('id,source\na,x',{group:[0]}),'mapping');
 fail(()=>source('id,other\n1,2'),'keys');
 fail(()=>source('id,subject\na,\u202eX'),'key',2);
 fail(()=>source('id,subject\na,'+'x'.repeat(241)),'key',2);
 fail(()=>I.read('id,subject\n'+Array(129).fill('x').join(',')),'columns',2);
 fail(()=>source('id,subject,label\n'+Array.from({length:121},(_,i)=>[i,i,i].join(',')).join('\n')),'classes',122);
});
test('A clip bridge links a row with no subject to a training source in two hops',()=>{
 const g=source(G.example());
 a.deepEqual(g.impact,{fixed:0,hold:0,cross:3,exposed:4,risk:3});
 const trail=G.trace(g,5,'train');
 a.deepEqual(trail.map(e=>[g.rows[e.from].id,g.cols[e.k],e.value,g.rows[e.to].id]),
  [['B03','clip','b2','B02'],['B02','subject','P02','B01']]);
 a.equal(G.trace(g,5,'test'),null);a.deepEqual(G.trace(g,5,'val'),[]);
 a.equal(g.signals[0].blanks,1);
});
test('Equal keys across different columns, blank keys and leading zeros stay distinct',()=>{
 const text='id,subject,clip,split\n1,A,,train\n2,,A,val\n3,Ａ,,val\n4,001,,train\n5,1,,val\n6,a,,train';
 const g=source(text);a.equal(g.components.length,6);a.equal(g.impact.exposed,0);
 const folded=source(text,{fold:true});a.equal(folded.components.length,4);a.equal(folded.impact.exposed,1);
 a.notEqual(folded.member[0],folded.member[1]);a.equal(folded.member[0],folded.member[5]);
});
test('Balanced and minimal-change proposals expose their actual tradeoff',()=>{
 const g=source(G.example()),a1=P.solve(g),b=P.solve(g,{prefer:'keep'});
 a.ok(a1.ok&&b.ok);a.equal(a1.checks,64);a.ok(a1.exact);
 a.deepEqual(a1.counts,{train:15,val:3,test:2,hold:0});
 a.deepEqual(a1.score,[0,0,0,120,5]);a.deepEqual(b.score,[0,0,3,1,280]);
 a.deepEqual(b.valMiss.map(c=>c.label),['walk']);
 a.equal(g.before.val,4);a.equal(g.rows[5].side,'val');a.equal(a1.side[5],'train');
 a.equal(a1.side[2],'val');
 fail(()=>P.solve(g,{target:0}),'target');fail(()=>P.solve(g,{target:50.5}),'target');
});
test('The test partition is immutable and any transitive non-test neighbor is put on hold',()=>{
 const raw=G.example('fixed'),g=source(raw),p=P.solve(g);
 a.equal(g.impact.hold,4);a.equal(g.available,15);a.equal(p.ok,true);
 a.deepEqual(p.counts,{train:12,val:3,test:2,hold:4});
 a.deepEqual(p.side.slice(15),['hold','hold','hold','test','test','hold']);
 a.deepEqual(G.trace(g,15,'test').map(e=>e.value),['P06','t1']);
 const mutated=raw.replaceAll('","test"','NEVER_USE","test"');
 a.deepEqual(propose(mutated),p);
 fail(()=>P.solve(g,{pins:new Map([[g.member[18],'train']])}),'pin');
 fail(()=>R.mapping(g,p,false),'review');
 a.match(R.mapping(g,p,true),/review-test-link/);
});
test('Pins preserve indivisible groups and cannot force loss of an available training class',()=>{
 const g=source(G.example('rare')),p=P.solve(g,{pins:new Map([[1,'val']])});
 a.ok(p.ok);a.equal(p.side[4],'val');a.equal(p.side[5],'val');
 const q=P.solve(g,{pins:new Map([[5,'val']])});
 a.ok(!q.ok);a.deepEqual(q.trainMiss.map(c=>c.label),['run']);
 fail(()=>R.mapping(g,q,true),'noPlan');
 a.ok(!propose('id,source,label\n1,p,a\n2,q,b').ok);
 a.ok(!propose('id,source,split\na,p,test\nb,q,test').ok);
 a.ok(!propose('id,source\na,q\nb,q').ok);
});
test('Input row order does not affect grouping or tie order when IDs are provided',()=>{
 const raw=G.example(),[head,...body]=raw.trim().split('\r\n');
 const first=source(raw),last=source([head,...body.reverse()].join('\n'));
 const map=names(first,P.solve(first));
 a.deepEqual(names(last,P.solve(last)),map);
 const unlabeled=source('subject,session\nA,1\nB,2\nC,3\nD,4\nE,5');
 a.equal(unlabeled.rows[0].id,'row-1');a.equal(P.solve(unlabeled).counts.val,1);
});
test('Large inputs use the labeled heuristic, preserve pins, and never split a component',()=>{
 const raw='id,person,clip,label,split\n'+Array.from({length:3000},(_,i)=>[i,'p'+Math.floor(i/3),i%3?'':'q'+i,i%7,i%2?'val':'train'].join(',')).join('\n');
 const g=source(raw),pins=new Map([[0,'val'],[99,'train']]);
 const plan=P.solve(g,{pins});
 a.ok(!plan.exact&&plan.ok);a.equal(plan.to.get(0),'val');a.equal(plan.to.get(99),'train');
 a.ok(Math.abs(plan.counts.val-600)<10);
 for(const c of g.free)a.ok(c.list.every(r=>plan.side[r.i]===plan.to.get(c.i)));
 a.deepEqual(P.solve(g,{pins}).side,plan.side);
});
test('A star of repeated values gives a direct path and never links two blank cells',()=>{
 const raw='id,person,clip,split\n'+Array.from({length:12000},(_,i)=>[i,'p','',i===11999?'test':'train'].join(',')).join('\n');
 const g=source(raw);a.equal(g.components.length,1);a.equal(g.impact.hold,11999);
 a.equal(G.trace(g,0,'test').length,1);a.equal(g.signals[1].unique,0);
});
test('The independent recount catches a damaged proposal or a moved pin',()=>{
 const g=source(G.example()),cfg=P.task(g,{pins:new Map([[0,'train']])}),best=P.search(cfg);
 best.bits[0]=1;fail(()=>P.summarize(g,cfg,best),'plan');
 best.bits[0]=0;best.score[3]++;fail(()=>P.summarize(g,cfg,best),'plan');
});
test('Safe review CSV and exact JSON keep group keys out of aggregate and row reports',async()=>{
 const s='\ufeffid,subject,split\r\n"=1+2",sensitive,train\r\n" -3",sensitive,val\r\n0002,elsewhere,train\r\n';
 const g=source(s),proposal=P.solve(g);
 const sha256=await R.digest(s);
 a.equal(sha256,await R.digest(s.slice(1).replaceAll('\r\n','\n')));
 const obj=R.recipe(g,proposal,{sha256,sep:','},new Map(),false),csv=R.mapping(g,proposal,false);
 a.match(csv,/"'=1\+2"/);a.match(R.review(g),/"' -3"/);
 a.equal(obj.rows[0].id,'=1+2');a.equal(obj.rows[2].id,'0002');
 a.doesNotMatch(JSON.stringify(obj)+csv+R.review(g),/sensitive|elsewhere/);
 a.doesNotMatch(R.summary(g,proposal,true),/sensitive|elsewhere|1\+2|0002/);
});
