'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../docs/bubble/form.js'),Q=require('../docs/bubble/quiz.js');
const S=require('../docs/bubble/scan.js'),T=require('./bubble-fixture.cjs');

test('blank CK60 print has 300 answer rings and a separate example, never a key',()=>{
 const empty=F.card();
 assert.equal((empty.match(/<circle /g)||[]).length,301);
 assert.ok(!empty.includes('<ellipse'));
 assert.ok(!empty.includes(F.key));
 assert.equal((F.card(F.sample).match(/<ellipse /g)||[]).length,20);
 assert.equal(F.marks.length,24);
 const positions=Array.from({length:300},(_,i)=>F.point(Math.floor(i/5),i%5).join(','));
 assert.equal(new Set(positions).size,300);
 assert.equal(positions.at(-1),'829,1119');
});

test('keys retain question numbers including unknowns, reject gaps, surplus and duplicates',()=>{
 for(const [text,expected] of [
  ['Ａ bC，ＤＥ；？','ABCDE?'],['1.A 2、b 3: C 4=?','ABC?'],
  ['1-5 A B C D E\n6至8 A?d 9.C','ABCDEA?DC'],['1A2B3?4C','AB?C'],
  ['1–2ＡＢ；3. E','ABE'],['1-60 '+'C'.repeat(60),'C'.repeat(60)]
 ])assert.equal(Q.key(text),expected);
 for(const text of ['','?','? ?','AⅥ','0.A','1. A 3.C','2.B','1.A 1.C','1-4 ABC','1-2 ABC',
    'A'.repeat(61),'1A2B3C;4','1 A 2 B 3) F','1A 2B C','1.A 2C+','ABCD/','AB=1',null])
   assert.throws(()=>Q.key(text),undefined,String(text));
 for(const n of [0,61,'3',NaN,1.1])assert.throws(()=>Q.start(n));
});

test('only confident single marks bypass the explicit decision and a reset restores the prior mark',()=>{
 const mock={rows:[{reason:'single',pick:'D'},{reason:'faint',pick:'A'},{reason:'empty'}, {reason:'multiple'}, {reason:'geometry'}]};
 const a=Q.start(5,mock);
 assert.deepEqual(a.map(r=>r.choice),['D',null,null,null,null]);
 assert.throws(()=>Q.grade(a,'DAAAA'),/确认第 2 题/);
 assert.throws(()=>Q.grade(a.map((r,i)=>i===1?{...r,choice:'A'}:r),'DA???'),/核对/);
 assert.equal(Q.grade(a,'D????').graded,1);
 assert.equal(Q.reset(Q.choose(a[0],'B')).choice,'D');
 assert.equal(Q.reset(Q.choose(a[1],'X')).choice,null);
 assert.throws(()=>Q.choose(a[1],'AB'));
 assert.throws(()=>Q.grade(a,'?'));
 assert.throws(()=>Q.start(1,{rows:[{reason:'single',pick:null}]}));
 const z=Q.grade(a.map((r,i)=>i===4?r:Q.choose(r,'DE-X'[i])),'DAAA?');
 assert.deepEqual(z.totals,{right:1,wrong:1,blank:1,invalid:1,skip:1});
 assert.equal(z.percent,'25.0');
 assert.equal(z.revisit.length,3);
 assert.throws(()=>Q.retry(z,['A']));
 const again=Q.retry(z,['A','A','E']);
 assert.deepEqual(again.entries.map(r=>r.original),[2,3,4]);
 assert.equal(again.percent,'66.7');
 assert.match(Q.csv(again,true),/\r\n4,E,A,错误,手动,手动作答\r\n$/);
 assert.equal(Q.csv(z).trim().split('\r\n').length,6);
 assert.equal(Q.csv(z,true).trim().split('\r\n').length,4);
});

test('homography maps marker centers to the independently projected corners',()=>{
 const frame=T.photo(T.plate([]),{angle:.69,px:-.2,py:.18,mirror:true,scale:.56});
 const map=S.map(frame.corners);
 for(const [i,c] of F.anchors.entries()){
   const [x,y]=map(...c);
   assert.ok(Math.hypot(frame.corners[i][0]-x,frame.corners[i][1]-y)<1e-6);
 }
 assert.throws(()=>S.map([[0,0],[5,5],[7,7],[8,8]]));
 assert.throws(()=>S.grayscale({width:96,height:128,data:[]}));
 assert.throws(()=>S.locate(frame,[...frame.corners.slice(0,3),[Infinity,0]]));
});

test('rotations, reflection, perspective, paper curve and light falloff preserve all 60 labels',()=>{
 const letters=['B','D','AC','','a','E','C','b','A','D'];
 const sheet=T.plate(Array.from({length:60},(_,i)=>letters[i%letters.length]));
 const expected=Array.from({length:60},(_,i)=>['B','D','multiple','empty','faint','E','C','faint','A','D'][i%10]);
 for(let i=0;i<8;i++){
  const frame=T.photo(sheet,{angle:i*.79,scale:.61,px:.14,py:-.083,curve:5,noise:12,shade:.33,mirror:i%3===0});
  const z=S.scan(frame);
  assert.equal(z.rows.length,60);
  assert.deepEqual(z.rows.map(t=>t.pick||t.reason),expected,'angle '+i);
  if(i===5){
    const manual=S.scan(frame,[2,0,3,1].map(k=>frame.corners[k]));
    assert.equal(manual.manual,true);
    assert.deepEqual(manual.rows.map(t=>t.pick||t.reason),expected);
  }
 }
});

test('blank sheet has no fabricated answers, erased registration prevents grading',()=>{
 const z=S.scan(T.photo(T.plate([])));
 assert.equal(z.valid,80);
 assert.ok(z.rows.every(r=>r.reason==='empty'&&!r.pick));
 const few=S.scan(T.photo(T.plate(['A'],[0])));
 assert.equal(few.rows[0].reason,'geometry');
 assert.equal(few.rows[0].pick,null);
 const many=T.photo(T.plate([],Array.from({length:14},(_,i)=>i)));
 assert.throws(()=>S.scan(many),/行定位/);
 const bad=T.photo(T.plate([],[],true));
 assert.throws(()=>S.scan(bad),/定位条/);
 assert.throws(()=>S.scan(bad,bad.corners),/定位条/);
 assert.throws(()=>S.scan({w:610,h:610,pixels:new Uint8Array(610**2).fill(200)}),/四角/);
});

test('a second trace, weak border or displaced row cannot be silently graded',()=>{
 const ink=(strong,trace=strong,reliable=true)=>({strong,trace,reliable});
 const inputs=[ink(true),ink(false,true),ink(false),ink(false),ink(false)];
 assert.deepEqual(S.classify(inputs,true),{reason:'faint',pick:null,trace:'AB'});
 inputs[1]=ink(false);
 assert.equal(S.classify(inputs,false).reason,'geometry');
 inputs[3]=ink(false,false,false);
 assert.equal(S.classify(inputs,true).pick,null);
});
