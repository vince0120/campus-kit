'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../docs/screen/sample.js'),D=require('../docs/screen/core.js'),I=require('../docs/dedupe/read.js');
const B=require('../docs/dedupe/desk.js'),W=require('../docs/dedupe/write.js'),T=require('../docs/pair/input.js');
const v=(id,value,reason=null,note='')=>({id,value,reason,note});
const yes=i=>v(i,'read'),no=i=>v(i,'exclude',0),maybe=i=>v(i,'discuss');
const one={name:'校车',goal:'比较候车时间。',reasons:['无比较组','指标不同']};

test('two roles share only the normalized batch, no input paths or raw private fields',()=>{
 const files=[{name:'personal-collection.ris',source:'TY  - JOUR\nID  - K0042\nTI  - 校车\nN1  - do not distribute!\nER  -'}];
 const batch=D.create(files,one),other=D.create(files,one);
 assert.notEqual(batch.id,other.id);
 const x=D.sheet(batch,'A'),y=D.sheet(batch,'B');
 D.record(x,0,v(0,'discuss',null,'private comment'));
 assert.equal(y.votes[0],null);
 assert.doesNotMatch(JSON.stringify(y),/personal-collection|distribute!|private comment/);
 assert.deepEqual(D.parse(JSON.stringify(x)),x);
 assert.equal(x.batch.records[0].key,'K0042');
 assert.throws(()=>D.sheet(batch,'__proto__'));
 for(const reasons of [[],[' '],['重复','重复'],['a','Ａ'],Array(16).fill('t')])assert.throws(()=>D.protocol({...one,reasons}));
});

test('batch, rule order, record content, vote IDs and roles must agree',()=>{
 const a=S.filled('A'),b=S.filled('B');
 assert.deepEqual(D.combine(a,b),D.combine(b,a));
 assert.throws(()=>D.combine(a,a),/同一角色/);
 const cases=[
  [x=>x.batch.id='a'.repeat(32),/批次/],
  [x=>x.batch.rules.reasons.reverse(),/规则/],
  [x=>x.batch.records.reverse(),/顺序/],
  [x=>x.batch.records[6].abstract+='新的段落',/内容/],
  [x=>x.votes.reverse(),/编号/],
  [x=>x.votes.pop(),/条数/],
  [x=>x.votes[2].reason=999,/理由/],
  [x=>x.votes[1].reason=0,/理由/],
  [x=>x.votes[1].note='a'.repeat(281),/备注/],
  [x=>x.batch.records[0].type='JOUR\nER  - ',/类型/],
  [x=>x.batch.records[0].authors=[null],/作者/]
 ];
 for(const [change,re] of cases){
   const x=structuredClone(b);change(x);
   assert.throws(()=>D.combine(a,x),re);
 }
 assert.throws(()=>D.parse('[]'));assert.throws(()=>D.parse('bad JSON'));
});

test('missing work is private, distinct from an explicit uncertain vote and blocks final export',()=>{
 const a=S.filled('A'),b=S.filled('B');
 D.record(a,1,null);D.record(b,1,null);D.record(b,7,null);
 const j=D.combine(a,b),z=D.compare(j);
 assert.deepEqual(z,{missing:[{id:1,A:true,B:true},{id:7,A:false,B:true}]});
 assert.equal(D.state(maybe(0),maybe(0)),'unsure');
 assert.equal(D.state(maybe(0),null),'gap');
 const csv=D.missingCsv(j);
 assert.match(csv,/R0002/);assert.match(csv,/R0008/);assert.doesNotMatch(csv,/R0001|R0004|共同备注|提到借阅记录/);
 assert.throws(()=>D.record(j,0,yes(0)),/补齐/);
 assert.throws(()=>D.resultFiles(j),/补齐/);
});

test('independent votes survive adjudication, explicit override, rollback and checkpoint',()=>{
 const j=S.joint(),initial=structuredClone([j.A,j.B]);
 const z=D.compare(j);
 assert.deepEqual(z.stats.matrix,[[2,1,0],[0,4,0],[1,0,0]]);
 assert.equal(z.stats.same,6);assert.equal(z.stats.kappa,19/35);
 assert.deepEqual(z.tally,{agree:5,conflict:1,reason:1,unsure:1,pending:3,read:2,exclude:3,manual:0});
 assert.deepEqual(z.entries.filter(e=>!e.result).map(e=>e.id),[0,2,3]);
 assert.throws(()=>D.resultFiles(j),/待讨论/);
 assert.throws(()=>D.record(j,0,maybe(0)),/讨论后/);
 D.record(j,0,yes(0));D.record(j,2,no(2));D.record(j,3,yes(3));
 D.record(j,1,no(1));assert.equal(D.compare(j).tally.read,3);
 D.record(j,1,null);assert.equal(D.compare(j).tally.read,4);
 assert.deepEqual([j.A,j.B],initial);
 const k=D.parse(JSON.stringify(j));
 assert.deepEqual(D.compare(k).stats,z.stats);
 const data=D.resultFiles(k);
 assert.equal(T.table(data['screening.csv']).rows.length,8);
 const kept=I.parse([{name:'out.ris',source:data['full-text.ris']}]).records;
 assert.deepEqual(kept.map(r=>r.key),['R0001','R0002','R0004','R0007']);
 assert.deepEqual(T.table(data['full-text.csv']).rows.map(r=>r.cells[1]),['K0010','K0012','K0016','K0022']);
 assert.match(data['summary.txt'],/查全文 4 条，排除 4 条/);
 assert.equal(D.compare(k).reasons.reduce((s,n)=>s+n,0),4);
});

test('kappa uses all three initial categories, handles undefined and negative values',()=>{
 const constant=Array.from({length:6},(_,i)=>yes(i)),opposite=constant.map((_,i)=>no(i));
 assert.equal(D.agree(constant,constant).kappa,null);
 assert.equal(D.agree(constant,opposite).kappa,0);
 assert.equal(D.agree([no(0),yes(1)],[yes(0),no(1)]).kappa,-1);
 assert.throws(()=>D.agree([null],[maybe(0)]));
 const choices=[yes(0),no(0),maybe(0),v(0,'exclude',2)];
 for(const x of choices)for(const y of choices){
   const k=D.state(x,y);
   assert.equal(k,D.state(y,x));
   assert.equal(k==='agree',x.value===y.value&&x.reason===y.reason&&x.value!=='discuss');
 }
});

test('reference desk IDs survive transfer, all exclusions use a header-only list, safe CSV notes',()=>{
 const lib=B.open(require('../docs/dedupe/sample.js'));D.protocol(one);
 B.bulk(lib);
 const data=W.bundle(lib);
 const batch=D.create([{name:'references.ris',source:data['references.ris']}],one);
 assert.equal(batch.records.length,10);
 assert.equal(batch.records.at(-1).key,'K0011');
 const q=D.sheet(batch,'A'),r=D.sheet(batch,'B');
 for(let i=0;i<batch.records.length;i++){
   D.record(q,i,v(i,'exclude',0,'=FORMULA()'));D.record(r,i,no(i));
 }
 const out=D.resultFiles(D.combine(q,r));
 assert.ok(!Object.hasOwn(out,'full-text.ris'));
 assert.equal(out['full-text.csv'].trim().split('\r\n').length,1);
 assert.match(out['screening.csv'],/"'=FORMULA\(\)"/);
});
