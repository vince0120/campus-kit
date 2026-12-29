'use strict';
const test=require('node:test'),a=require('node:assert/strict'),M=require('../docs/quote/map'),R=require('../docs/quote/read');
const D=require('../docs/quote/diff'),F=require('../docs/quote/find'),X=require('../docs/quote/demo'),Q=require('../docs/quote/records');
const query=(text,docs,opts={})=>F.search(M.parse(text)[0],docs,opts);
const hit=(q,p)=>query(q,[M.document([p],'A')]).hits[0];
test('the two examples keep wrong paper, skipped qualification, adjacent pages, wrong page and repeated leads distinct',()=>{
 for(const en of [true,false]){
   const {raw,src}=X.data(en),docs=Q.attach(src);
   const rows=Q.make(raw,docs).map(q=>Q.result(q,docs));
   const flags=rows.map(x=>F.flags(x.report));
   a.deepEqual(flags,[['exact','source','numbers'],['omission'],['layout','cross'],['exact','page'],['exact','several'],['none']]);
   const [b,variant]=rows[0].report.hits;
   a.equal(b.key,'B');a.equal(variant.key,'A');a.deepEqual(variant.number,['18','1.8']);
   a.equal(rows[1].report.hits[0].gap.trim(),en?'not':'并不');
   const cross=rows[2].report.hits[0];
   a.deepEqual([cross.first,cross.last,cross.claim],[0,1,'same']);
   a.match(Q.loc(docs[0],cross,en),/PDF 1–2.*41–42/);
   a.match(F.inspect(docs[0],cross).body,/\f/);
 }
});
test('match locations survive whitespace changes, soft hyphens, Chinese breaks and astral characters',()=>{
 for(const [q,s] of [['microbiology','micro\u00adbiology'],['Across the street','Across   the\nstreet'],['稳态下的温差为18度。','稳态下的\n温差为 18 度。'],['🛶 begins','🛶  begins']]){
   const doc=M.document(['prefix '+s+' here'],'A'),r=query(q,[doc]);
   a.equal(r.direct,1);a.equal(r.hits[0].kind,'layout');
   a.equal(F.inspect(doc,r.hits[0]).body,s);
 }
 a.equal(hit('café study','café study').kind,'exact');
 const lead='A'.repeat(4094)+' a-\nbcd';
 const m=M.flat(lead,true);
 a.ok(m.text.endsWith(' abcd'));a.equal(m.changes,1);
});
test('a line break permits a hyphenated and joined spelling, never removing a regular printed hyphen',()=>{
 const x='In well-\nknown inter-\nnational organi-\nzations.';
 a.equal(hit('In well-known international organizations.',x).kind,'hyphen');
 a.equal(hit('known international organi-',x).kind,'hyphen');
 a.equal(hit('well-known',x).kind,'layout');
 a.equal(hit('wellknown',x).kind,'hyphen');
 a.equal(query('wellknown',[M.document(['well-known'],'A')]).direct,0);
 a.equal(query('lowercase',[M.document(['lower-\nCase'],'A')]).direct,0);
});
test('one explicit omission is bounded and shows the entire gap',()=>{
 const s='The trial did not meet the target.',d=M.document([s],'A');
 for(const mark of ['[…]','[...]']){
   const x=query('The trial did '+mark+' meet the target.',[d]);
   a.equal(x.hits[0].gap,' not ');a.deepEqual(F.inspect(d,x.hits[0]).slices,['The trial did','meet the target.']);
 }
 a.equal(query('The trial did … meet the target.',[d]).direct,0);
 a.equal(query('The trial did […] meet the target.',[M.document(['The trial did '+'x'.repeat(481)+' meet the target.'],'A')]).direct,0);
 a.throws(()=>M.parse('first […] second […] third'),/gap/);
});
test('no fabricated match across files, empty middle pages, word fragments or number fragments',()=>{
 const mixed=[M.document(['Study participants'],'A'),M.document(['in two groups'],'B')];
 a.equal(query('Study participants in two groups',mixed).direct,0);
 a.equal(query('Study participants in two groups',[M.document(['Study participants','','in two groups'],'A')]).direct,0);
 for(const [q,s]of [['mean','meaning'],['top score 12','top score 123'],['rate 1','rate 1.7'],['rate 20','rate 20%'],['0000','10,0000'],['1200','-1200'],['test result','Test result']]){
   a.equal(query(q,[M.document([s],'A')]).direct,0);
 }
});
test('Arabic and Roman labels, page ranges, covers and manual offsets have explicit provenance',()=>{
 const doc=M.document(['cover','estimates here','Final page.'],'A',['i','20','21']);
 a.equal(query('A:i\tcover',[doc]).hits[0].claim,'same');
 a.equal(query('A:20-21\testimates here Final page.',[doc]).hits[0].claim,'same');
 a.equal(query('A:20\testimates here Final page.',[doc]).hits[0].claim,'page');
 M.offset(doc,2,1);a.equal(M.value(doc,0),'');a.equal(M.display(doc,0).labels[0],'—');
 a.equal(M.display(doc,1).kind,'manual');a.equal(M.value(doc,2),'2');
 a.equal(query('A:1\testimates here',[doc]).hits[0].claim,'same');
 M.offset(doc,1,'');a.equal(M.value(doc,2),'21');
 a.throws(()=>M.offset(doc,1,0),/offset/);
});
test('changed digits, decimal points, signs and missing negation stay in the review queue',()=>{
 for(const [q,s]of [['Total of 250 visits','Total of 205 visits'],['Response rate 17%.','Response rate 1.7%.'],['-2 degrees below zero','+2 degrees below zero'],['平均等候时间1.8分钟。','平均等候时间18分钟。']]){
   const r=hit(q,s);
   a.equal(r.kind,'near');a.deepEqual(r.number,[r.diff.draft,r.diff.source]);a.equal(r.number.length,2);a.equal(r.diff.left+r.diff.source+r.diff.right,s);
 }
 const h=hit('This result did reach the target.','This result did not reach the target.');
 a.equal(h.kind,'near');a.equal(h.diff.source,'not ');a.equal(h.diff.draft,'');
 a.equal(D.diff('🐱 and a book','🐈 and a book').source,'🐈');
});
test('an exact match can coexist with a different number on the same page',()=>{
 const doc=M.document(['There were 12 seats. There were 21 seats.'],'A');
 const r=query('A:1\tThere were 21 seats.',[doc]);
 a.equal(r.direct,1);a.deepEqual(F.flags(r),['exact','numbers']);a.deepEqual(r.hits[1].number,['21','12']);
 a.equal(r.hits.length,2);
});
test('repeated headers in approximate search prioritize the stated page and signal bounded results',()=>{
 const doc=M.document(Array(28).fill('Published by the campus press in summer.'),'A');
 const r=query('A:25\tPublished by the campas press in summer.',[doc]);
 a.equal(r.direct,0);a.equal(r.hits[0].first,24);a.equal(r.nearLimited,true);
 const many=query('campus press',[M.document(Array(100).fill('the campus press'),'A')]);
 a.equal(many.truncated,true);a.equal(many.direct,40);
 const selected=query('A:99\tcampus press',[M.document(Array(100).fill('the campus press'),'A')]);
 a.equal(selected.hits[0].first,98);a.equal(selected.truncated,true);
});
test('only whole numerical margin lines can be omitted, and line boxes stay linked to source offsets',()=>{
 const s={size:0,tags:['51','52'],pages:[{text:'First page\n51',runs:[{a:0,b:10,y:.7,h:.03},{a:11,b:13,y:.95,h:.02}]},{text:'next page\n52 total',runs:[{a:0,b:9,y:.1,h:.03},{a:10,b:12,y:.95,h:.02}]}]};
 const d=R.attach(s,'A',null,true);a.equal(d.omitted,1);
 a.equal(query('First page next page',[R.attach(s,'A')]).direct,0);
 const h=query('First page next page',[d]).hits[0];
 a.equal(h.kind,'layout');a.ok(d.raw.includes('52 total'));a.equal(R.boxes(d,h,0).length,1);a.equal(R.boxes(d,h,1).length,1);
});
test('changing the viewed alternative does not change the saved selection. The short report excludes private content',()=>{
 const s={...R.plain('PRIVATE file','PRIVATE quoted passage. PRIVATE quoted passage!'),tags:['PRIVATE tag']};
 const docs=Q.attach([s]),r=Q.result(M.parse('PRIVATE quoted passage')[0],docs);
 r.memo='PRIVATE note';r.selected=1;Q.mark(r,'revise');r.selected=0;
 a.equal(r.record.index,1);
 a.doesNotMatch(Q.text([r],docs,true),/PRIVATE/);
 const full=Q.text([r],docs,true,true);a.match(full,/PRIVATE file/);a.match(full,/PRIVATE quoted/);a.match(full,/PRIVATE note/);
 Q.mark(r,'pending');a.equal(r.record,null);
});
test('reject malformed locators, unknown inputs, controls and over-limit documents',()=>{
 for(const raw of ['\n','foo','Z:8\tterm here','A:2:1\tline here','A\tone\ttwo','a'.repeat(461),'A\u202etest','1\tword','a\n'.repeat(25)])a.throws(()=>M.parse(raw));
 const docs=[M.document(['First thing'],'A')];
 a.throws(()=>Q.make('B:1\tFirst thing',docs),/unknown/);
 a.equal(M.parse('A:2–3\tFirst thing')[0].pages.join(','),'2,3');
 a.throws(()=>M.document(Array(501).fill(''),'A'),/pages/);
 a.throws(()=>R.plain('text','    '),/plain/);
 a.throws(()=>Q.attach(Array(7).fill(R.plain('text','hey'))),/docs/);
 a.throws(()=>M.parse(Array(25).fill('entry').join('\n')),/quotes/);
});
