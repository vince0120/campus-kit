'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const R=require('../docs/notice/read'),T=require('../docs/notice/text'),M=require('../docs/notice/align');
const B=require('../docs/notice/book'),F=require('../docs/notice/files'),X=require('../docs/notice/example');
const sorted=x=>x.map(v=>v.i).sort((l,r)=>l-r);
function coverage(z){
 for(const [side,source] of [['a','old'],['b','now']]){
   const rows=z.rows.map(r=>r[side]).filter(Boolean);
   a.deepEqual(sorted(rows),z[source].rows.map(p=>p.i));
   for(const r of z.rows.filter(r=>r.kind==='edit'))a.equal(r.spans.map(x=>x[side]).join(''),r[side].value);
 }
 a.equal(z.total,z.rows.filter(r=>r.kind!=='same').length);
}
test('two dates remain present but the deliverables have exchanged them',()=>{
 for(const lang of [true,false]){
   const z=M.compare(...X.studio(lang));
   a.deepEqual(z.counts,{edit:4,add:1,drop:0,same:3,review:0,move:0});
   const [report,poster]=z.rows.slice(1,3);
   a.equal(report.a.n,3);a.equal(report.b.n,2);a.equal(poster.a.n,2);a.equal(poster.b.n,3);
   a.match(report.a.value,/12/);a.match(report.b.value,/10/);
   a.deepEqual(z.rows[5].tags,['link','file']);
   a.deepEqual(z.rows[5].spans.filter(x=>!x.same),[{a:'v1',b:'v2',same:false}]);
   coverage(z);
 }
});
test('the earlier of two identical check-in instructions changes and stays flagged for review',()=>{
 for(const lang of [true,false]){
   const z=M.compare(...X.fair(lang));
   a.equal(z.counts.review,1);a.equal(z.counts.edit,1);a.equal(z.counts.drop,1);a.equal(z.counts.move,0);
   const r=z.rows.find(x=>x.kind==='edit');
   a.equal(r.id,'1-1');a.equal(r.repeated,true);a.equal(r.review,true);
   a.match(r.b.value,/302/);a.match(z.rows[3].b.value,/305/);
 }
});
test('a moved date produces one edit and no cascade on the intervening rows',()=>{
 const base=['chapter A','week 2','video','readings','slides','chapter B','discussion','Lab 2 due 12/11'];
 const next=['chapter A','Lab 2 due 12/8',...base.slice(1,-1)];
 const z=M.compare(base.join('\n'),next.join('\n'));
 a.equal(z.total,1);a.equal(z.rows[1].cross,true);a.equal(z.rows[1].kind,'edit');
 a.deepEqual(z.rows[1].tags,['time']);coverage(z);
 const intro=M.compare(base.join('\n'),['intro',...base].join('\n'));
 a.equal(intro.counts.move,0);a.equal(intro.counts.add,1);
 const moved=M.compare(base.join('\n'),[base[7],...base.slice(0,-1)].join('\n'));
 a.equal(moved.counts.move,1);a.equal(moved.total,1);
});
test('short and unrelated lines can be paired manually or left as two separate records',()=>{
 let z=M.compare('Intro\nABC','Init\n丙丁');
 a.equal(z.counts.add,2);a.equal(z.counts.drop,2);coverage(z);
 z=M.change(z,1,1);
 a.equal(z.counts.edit,1);a.equal(z.rows[1].manual,true);coverage(z);
 const paired=M.change(z,0,1);
 a.equal(paired.rows[1].a.value,'Intro');coverage(paired);
 const split=M.change(paired,-1,1);
 a.equal(split.counts.edit,0);coverage(split);
 for(const inputs of [[-1,-1],[2,1],[0,0.5],[null,1],[-3,0]])a.throws(()=>M.change(z,...inputs),/pair/);
});
test('single replacement and non-ASCII edits are lossless even with no diff budget',()=>{
 for(const [l,r] of [['周五 12月3日 14:00','周一 12月6日 18:15'],['Hello 💡','Hello 🧑‍🎓'],['e\u0301','é'],
   ['     \t\t','\t \t'],['','-1'],['①',''],['🇨🇳a👋','🇸🇬b👋'],['a'.repeat(6000),'b'.repeat(6000)]]){
   for(const left of [0,1000000]){
     const d=T.spans(l,r,{left});
     a.equal(d.map(p=>p.a).join(''),l);a.equal(d.map(p=>p.b).join(''),r);
     a.ok(d.every(p=>!p.same||p.a===p.b));
   }
 }
 const q=T.spans('before March 30, 2025','before March 31, 2025');
 a.equal(q[1].a,'March 30, 2025');a.equal(q[1].b,'March 31, 2025');
});
test('edge whitespace, raw lines, duplicate counts and optional sentence splitting',()=>{
 const s=R.scan('\uFEFF\r\n\tone. two!\nthree。第二句；末句。\r\n',true);
 a.deepEqual(s.rows.map(x=>[x.value,x.n,x.k]),[['one.',2,1],['two!',2,2],['three。',3,1],['第二句；',3,2],['末句。',3,3]]);
 const z=M.compare('\n  héllo \n1 2\r\n','he\u0301llo\r12');
 a.equal(z.counts.same,1);a.equal(z.rows[0].a.n,2);
 a.notEqual(z.total,0);coverage(z);
 a.equal(M.compare('a\na','a').counts.drop,1);
 a.equal(M.compare('a','a\na').counts.add,1);
});
test('cues are about row contents and keep URL positions separate from room or due date hints',()=>{
 a.deepEqual(T.cues('old','https://campus.example/12/05/paper.pdf'),['link','file']);
 a.ok(T.cues('','Room B15, Friday').includes('time'));
 a.ok(T.cues('','下午两点改至第三教学楼').includes('place'));
 a.ok(T.cues('','仅限大二同学报名').includes('who'));
 a.ok(T.cues('','请将附件以PDF格式发送到 abc@example.edu').includes('link'));
 a.deepEqual(T.cues('Welcome','Next'),['else']);
});
test('oversized data and binary input are rejected, hidden controls shown and HTML-like text left literal',async()=>{
 a.throws(()=>R.scan('a'.repeat(R.size+1)),/limit/);
 a.throws(()=>R.scan('k\n'.repeat(R.lines+1)),/rows/);
 a.throws(()=>M.compare('  ','b'),/both/);
 a.throws(()=>R.scan('a\u0000b'),/encoded/);
 a.equal(R.visible('前\u202e后\u200b'),'前⟦U+202E⟧后⟦U+200B⟧');
 a.equal(R.scan('x\u200b').invisible,true);
 const file=(value,name)=>Object.assign(new Blob([value]),{name});
 a.equal((await R.file(file('<img src=a>','x.txt'))).text,'<img src=a>');
 await a.rejects(R.file(file('hi','a.pdf')),/format/);
 await a.rejects(R.file(file(new Uint8Array([255,255]),'a.md')),/encoded/);
});
test('JSON restores review notes and manual decisions. Plain text exports require review',()=>{
 const b=B.start(...X.studio(false));
 B.annotate(b,'2-1','改报告');
 a.equal(B.exportText(b),'');a.equal(B.exportText(b,'new'),'');
 b.done.add('2-1');b.done.add('5-5');
 B.annotate(b,'1-2','尚未核对');
 a.equal(B.exportText(b),'改报告');
 a.doesNotMatch(B.exportText(b,'detail'),/尚未核对|A305/);
 a.match(B.exportText(b,'new'),/v2\/template/);
 a.doesNotMatch(B.exportText(b,'new'),/v1\/template/);
 const next=B.adjust(b,5,-1);a.equal(next.done.size,1);
 a.equal(next.report.counts.drop,1);
 const saved=B.save(next),r=B.restore(saved);
 a.equal(B.save(r),saved);coverage(r.report);
 const repaired=B.adjust(r,5,5);
 a.equal(repaired.report.rows[5].manual,true);
 a.equal(B.restore(B.save(repaired)).report.rows[5].manual,true);
});
test('invalid project indices, extra review flags and notes on unchanged lines are rejected',()=>{
 const b=B.start(...X.studio(false));
 const broken=patch=>B.restore(JSON.stringify({...JSON.parse(B.save(b)),...patch}));
 for(const p of [{pairs:[[0,0,false],[0,1,true]]},{pairs:[[0,0,true],[1,0,true]]},{pairs:[[9,0,true]]},{pairs:[[1,2,3]]},
   {schema:'other'},{notes:[['0-0','invalid']]},{done:['1-2','1-2']},{done:['NOT-A-ROW']},{done:['0-0']},{notes:[['2-1','a'.repeat(281)]]}])
   a.throws(()=>broken(p));
 a.throws(()=>B.restore('{]'),/project/);
});
test('attachment comparison includes a final byte after two complete chunks',async()=>{
 const raw=new Uint8Array(2*F.block+1).fill(121);
 const one=new Blob([raw]),steps=[];
 const equal=await F.compare(one,new Blob([raw]),n=>steps.push(n));
 a.ok(equal.equal);a.deepEqual(steps,[F.block,2*F.block,raw.length]);
 raw[raw.length-1]=122;
 const changed=await F.compare(one,new Blob([raw]));
 a.equal(changed.reason,'different');a.equal(changed.read,raw.length);
 const renamed=await F.compare(new Blob(['a']),new Blob(['ab']));
 a.equal(renamed.reason,'size');a.equal(renamed.read,0);
 a.equal((await F.compare(new Blob(),new Blob())).reason,'emptyFiles');
});
test('attachment read aborts and partial reads do not report equality',async()=>{
 const mock={size:4,slice:()=>new Blob(['x'])};
 await a.rejects(F.compare(mock,mock),/truncated/);
 await a.rejects(F.compare(null,mock),/files/);
 const f={...mock,size:F.limit+1};
 await a.rejects(F.compare(f,f),/huge/);
 const controller=new AbortController(),x=new Blob([new Uint8Array(F.block+1)]);
 await a.rejects(F.compare(x,x,()=>controller.abort(),controller.signal),/cancel/);
});
test('large updates use mutual best matches and keep every row even when matching is weak',()=>{
 const make=day=>Array.from({length:160},(_,i)=>'Project'+i+' due May '+day).join('\n');
 const z=M.compare(make(20),make(21));
 a.ok(z.fast);a.equal(z.counts.edit,160);coverage(z);
});
