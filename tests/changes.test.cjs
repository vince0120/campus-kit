'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const X=require('../docs/changes/workbook.js'),C=require('../docs/changes/compare.js');
const E=require('../docs/changes/examples.js'),Packet=require('../docs/collect/zip.js');
const table=t=>{const raw=X.delimited(t);return X.layout(raw,C.header(raw));};
const pair=(s,t)=>{const x=table(s),y=table(t);return [x,y,C.suggest(x,y)];};
test('Read before header selection, preserve physical row numbers and fill vertical merges only on request',()=>{
 const raw=X.delimited('\ufeffExam time\r\ncode,course,room\r\n001,"Art, drama",B2\r\n\r\n002,"Media\nlab",B3\r\n003,,D1');
 a.equal(C.header(raw),1);a.deepEqual(raw.rows.map(r=>r.line),[1,2,3,5,7]);
 raw.merges=[{start:5,end:7,col:1}];
 const x=X.layout(raw,1);
 a.equal(x.rows[1].values[1],'Media\nlab');a.equal(x.rows[2].values[1],'Media\nlab');
 a.equal(x.notes.filled,1);a.equal(X.layout(raw,1,false).rows[2].values[1],'');
 a.throws(()=>X.delimited('a,b\n"q,z'),{code:'csv'});
 a.throws(()=>X.delimited('a,\0b'),{code:'encoding'});
 a.throws(()=>X.layout(raw,4),{code:'header'});
 a.equal(X.colName(0),'A');a.equal(X.colName(27),'AB');a.equal(X.colName(119),'DP');
 a.deepEqual(X.address('$AB$145'),{line:145,col:27});
});
test('Read stored and deflated OOXML payloads with digest, size and structural checks',async()=>{
 const batch=[{name:'one.xml',file:new Blob(['abc'])}],simple=await Packet.archive(batch);
 const z=await X.archive(simple);a.equal(await z.read('one.xml'),'abc');
 await a.rejects(z.read('missing.xml'),{code:'part'});
 const raw=new Uint8Array(await simple.arrayBuffer());
 raw[37]^=1;
 await a.rejects((await X.archive(new Blob([raw]))).read('one.xml'),{code:'zip'});
 await a.rejects(X.archive(new Blob(['broken'])),{code:'zip'});
 const {compressed}=require('./changes-fixture.cjs');
 const file=await compressed();const pack=await X.archive(file);
 a.match(await pack.read('xl/worksheets/sheet1.xml'),/sheetData/);
});
test('Dates respect the 1900 discontinuity and 1904 epoch. Time and code formatting are explicit',()=>{
 a.equal(X.serial('59','date'),'1900-02-28');
 a.throws(()=>X.serial('60','date'),{code:'serial'});
 a.equal(X.serial('61','date'),'1900-03-01');
 a.equal(X.serial('1462','date'),X.serial('0','date',true));
 a.equal(X.serial('0.375','time'),'09:00');
 a.equal(X.serial('1.375','elapsed'),'33:00');
 a.equal(X.serial('46100.5','date'),'2026-03-19 12:00');
 a.equal(X.serial('12','000000'),'000012');a.equal(X.serial('002','raw'),'002');
 for(const [code,kind] of [['m/d/yy h:mm','datetime'],['yyyy"年"m"月"d"日"','date'],['h:mm AM/PM','time'],['[h]:mm','elapsed'],['[Red]0.000','raw'],['00000','00000']])a.equal(X.numberKind(171,code),kind,code);
});
test('Swapped rows, renamed headers and duplicate sections do not imply changes',()=>{
 for(const en of [false,true]){
   const [x,y,fields]=pair(...E.example(en));
   a.deepEqual(fields.map(f=>f.y),[1,0,2,4,5,3,6]);a.equal(x.headerLine,2);
   const r=C.diff(x,y,fields);
   a.deepEqual(r.totals,{changed:2,review:1,added:1,removed:1,same:2});
   a.equal(r.entries[0].x[0].line,3);a.equal(r.entries[0].y[0].line,4);
   a.equal(r.entries[0].changed[0].x,5);
   a.equal(C.find(r,'changed','MA101 01').length,1);
   a.equal(C.find(r,'all','C305').length,1);
   fields[6].role='key';
   const u=C.diff(x,y,fields);
   a.deepEqual(u.totals,{changed:3,review:0,added:1,removed:1,same:3});
 }
});
test('Review duplicate or missing keys explicitly. Never pair a remaining singleton by elimination',()=>{
 const [x,y,f]=pair('code,room\n01,A\n01,B\n,LAB\n02,Y','code,room\n02,Y\n01,C\n,LIB\n01,A');
 const first=C.diff(x,y,f);a.equal(first.totals.review,2);
 const chosen=C.diff(x,y,f,false,[{x:2,y:5}]);
 a.equal(chosen.totals.review,2);
 const left=chosen.entries.find(e=>e.review==='repeated');
 a.deepEqual([left.x[0].line,left.y[0].line],[3,3]);
 const all=C.diff(x,y,f,false,[{x:2,y:5},{x:3,y:3},{x:4,y:0},{x:0,y:4}]);
 a.deepEqual(all.totals,{changed:1,review:0,added:1,removed:1,same:2});
 for(const decisions of [[{x:2,y:4}],[{x:2,y:3},{x:2,y:5}],[{x:5,y:2}],[{x:-1,y:0}],[{x:0,y:0}]])a.throws(()=>C.diff(x,y,f,false,decisions),{code:'decision'});
 const report=C.csv(first.entries,x,y,first,true);
 a.equal(report.trim().split('\n').length,8);a.ok(!report.includes('"2","3"'));
});
test('No automatic comparison when a mapped spreadsheet field has an error or uncached formula',()=>{
 const [x,y,f]=pair('code,room\nC1,#REF!','code,location\nC1,D4');
 x.rows[0].bad=[1];
 const r=C.diff(x,y,f);a.equal(r.entries[0].review,'cell');a.equal(r.totals.changed,0);
 a.throws(()=>C.diff(x,y,f,false,[{x:2,y:2}]),{code:'decision'});
 f[1].y=0;a.throws(()=>C.diff(x,y,f),{code:'reuse'});
 f[1].role='skip';a.throws(()=>C.diff(x,y,f),{code:'check'});
});
test('Normalization is explicit. Preserve leading zeros, case, inner words and quoted CSV',()=>{
 const [x,y,f]=pair('code,room\n０１,Ａ     12\n01,A\n02,=B5','code,room\n01,A\n02,B5\n1,A');
 const d=C.diff(x,y,f);
 a.equal(d.totals.changed,1);a.equal(d.totals.removed,1);a.equal(d.totals.added,1);
 a.match(C.csv(d.entries,x,y,d),/"'=B5"/);
 a.equal(C.diff(x,y,f,true).totals.review,1);
 a.equal(C.tidy(' Ａ  1b ',true),'A 1b');a.equal(C.tidy('０１',true),'01');
 const [s,t,m]=pair('code,room\n一|二,三','code,room\n一,二|三');
 a.equal(C.diff(s,t,m).totals.changed,0);
});
test('800 generated course rosters with deletions, column permutations and reassigned rooms',()=>{
 let seed=20261228;
 const rnd=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>9)%n;
 for(let run=0;run<800;run++){
   const old=[],next=[],hits=[],gone=[],size=6+rnd(27);
   for(let k=0;k<size;k++){
     const id='A'+Math.floor(k/3),sec=('0'+(1+k%3)).slice(-2),room='D'+(101+rnd(20));
     old.push([id,sec,room]);
     if(rnd(7)===1){gone.push(k+2);continue;}
     const change=rnd(4)===0;if(change)hits.push(k+2);
     next.splice(rnd(next.length+1),0,[change?'X202':room,id,sec]);
   }
   next.push(['D100','NEW','03']);
   const [x,y,f]=pair(['Course ID,Section,Room',...old].join('\n'),['Location,code,class',...next].join('\n'));
   const d=C.diff(x,y,f);
   a.deepEqual(d.entries.filter(e=>e.kind==='changed').map(e=>e.x[0].line),hits);
   a.deepEqual(d.entries.filter(e=>e.kind==='removed').map(e=>e.x[0].line),gone);
   a.equal(d.totals.added,1);a.equal(d.totals.review,0);
 }
});
