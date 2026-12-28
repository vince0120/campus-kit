'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const P=require('../docs/stack/package.js'),S=require('../docs/stack/table.js'),A=require('../docs/stack/pictures.js');
const init=require('../docs/stack/vendor/sql.js');
const E=require('../docs/changes/workbook.js'),T=require('../docs/replay/transcript.js');
function mapped(raw){
 const t=S.visible(raw),h=S.detect(t);
 return S.build(t,h,S.suggest(t,h)).rows;
}
const front=(id,prompt)=>({...S.blank(),id,front:prompt,back:'42'});
test('Flashcard Pack · quoted multiline fields, Chinese aliases and exact ID strings',()=>{
 const rows=mapped(S.parse('\ufeff标题\r\n题号,答案,题面,标签,来源\r\n001,"a, b","他说""白""\n吗",a，b a,讲义\r\n002,0,0,b,x'));
 const report=S.audit(rows,new Map());
 a.equal(report.ready,true);
 a.equal(rows[0].line,3);a.equal(rows[1].line,5);
 a.equal(rows[0].id,'001');a.equal(rows[0].front,'他说"白"\n吗');
 a.equal(rows[0].back,'a, b');a.deepEqual(report.rows[0].tags,['a','b']);
 a.equal(rows[1].front,'0');a.equal(rows[1].back,'0');
 a.throws(()=>S.parse('a,"b'),/csv/);
 a.throws(()=>S.parse('#html:true\n<x>'),/directive/);
});
test('Replay TSV · use real writer with quoted prompt, answer and time range',()=>{
 const cues=[{start:11000,end:21000,text:'hello'}];
 const tsv=T.anki({title:'Speech',cues,cards:[{first:0,last:0,front:'# "term"',back:'a, b'}]});
 const [r]=mapped(S.parse(tsv));
 a.equal(r.line,3);a.equal(r.front,'# "term"');a.match(r.back,/a, b.*Speech/);
 a.equal(mapped(S.parse('A\tB\nC\tD')).length,2);
});
test('Flashcard Pack · require distinct columns, exclude hidden content and remember missing caches',()=>{
 const data=S.parse('id,Front,Back,Tags\n0001,F,A,hidden\n0002,Q,Y,hidden\n0003,G,X,hidden');
 Object.assign(data,{hiddenRows:new Set([3]),hiddenCols:new Set([3]),formulaCols:new Map([[4,[2]]]),bad:new Map([[4,[2]]])});
 const t=S.visible(data),m=S.suggest(t,0);
 a.throws(()=>S.build(t,0,{...m,front:2}),/mapping/);
 a.throws(()=>S.build(t,0,{...m,tags:3}),/mapping/);
 const {rows}=S.build(t,0,m);
 a.equal(rows.length,2);a.equal(rows[0].tags,'');a.equal(rows[1].back,'');
 a.deepEqual(rows[1].checks,['unread','formula']);
 rows[1].accept=true;a.equal(S.audit(rows,new Map()).ready,false);
 rows[1].back='0';a.equal(S.audit(rows,new Map()).ready,true);
});
test('Flashcard Pack · solve duplicates explicitly and isolate ID and prompt namespaces',()=>{
 const rows=[front('a','X'),front('a','Y'),front('','a'),front('','a')];
 let report=S.audit(rows,new Map());
 a.equal(report.count,4);a.ok(report.problems[0].has('dupId'));a.ok(report.problems[2].has('dupFront'));
 rows[1].exclude=true;rows[3].exclude=true;
 report=S.audit(rows,new Map());a.equal(report.ready,true);a.equal(report.rows.length,2);
 rows[0].tags='[sound:bad.mp3]';a.ok(S.audit(rows,new Map()).problems[0].has('tag'));
 a.ok(!P.validName('Default')&&!P.validName('a::b')&&P.validName('实验 1'));
 const images=new Map([['photo',{size:12}]]);
 const picture={...S.blank(),frontImage:'photo',backImage:'photo'};
 a.ok(S.audit([picture],images).problems[0].has('id'));picture.id='p';
 a.equal(S.audit([picture],images).size,12);a.equal(S.audit([picture],images).ready,true);
});
test('Flashcard Pack · conservative local media relationships and ambiguous files',()=>{
 const root='xl/drawings/drawing1.xml';
 a.equal(A.target(root,'../media/q.png','image'),'xl/media/q.png');
 a.equal(A.target(root,'/xl/media/A.JPG','image'),'xl/media/A.JPG');
 for(const path of ['../../xl/media/q.png','https://host/media/q.jpg','//xl/media/q.png','../media/a.svg','../media/a.jpg?x','../media/file.png%20','../embeddings/ole.png'])
   a.equal(A.target(root,path,'image'),null);
 const files=S.filesByName([{name:'A.png'},{name:'a.PNG'},{name:'图.jpg'}]);
 a.equal(files.get('a.png'),null);a.ok(files.get('图.jpg'));
 const raw=S.parse('Front,Back,Front Image\nTerm,One,\nPlace,Two,\nArea,Three,');
 raw.pictures=[{line:2,col:2,path:'a',spans:true},{line:3,col:2,path:'b'},{line:3,col:2,path:'c'},{line:4,col:2,reason:'altered'}];
 const r=mapped(raw);
 a.deepEqual(r[0].checks,['spans']);a.ok(!r[1].frontPicture&&r[1].need.front);a.equal(r[2].need.front,'?');
});
test('Flashcard Pack · UID stable for an edited prompt with ID and a new deck is distinct',async()=>{
 const row=front('P01','n');
 const key=await P.key('One',row);
 a.deepEqual(await P.key('One',{...row,front:'Q',back:'A'}),key);
 a.notEqual((await P.key('Two',row)).uid,key.uid);
 a.notEqual((await P.key('One',front('','P01'))).uid,key.uid);
 a.equal((await P.key('One',front('','P01'))).uid,(await P.key('One',{...front('','P01'),back:'C'})).uid);
});
test('Flashcard Pack · open database from packaged bytes, check fields, media and scheduling',async()=>{
 const sqlite=await init();
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAUAAAAECAIAAADJUWIXAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEElEQVQImWOQSPRERgwk8gHhew8pLuJQEwAAAABJRU5ErkJggg==','base64');
 const name=await P.mediaName(image,'png'),row=front('p','<img src="x">\n[sound:x] & {{Front}}');
 row.backImage=name;row.tags='学习::实验';
 const media=new Map([[name,new Blob([image])],['unused',new Blob(['no'])]]);
 const {rows}=S.audit([row,front('q','次题')],media);
 const options={sqlite,namespace:'Study',name:'Study',rows,media};
 const zip=await E.archive(await P.archive(options));
 a.deepEqual(JSON.parse(await zip.read('media')),{'0':name});
 a.deepEqual(Buffer.from(await zip.bytes('0')),image);
 const db=new sqlite.Database(await zip.bytes('collection.anki2'));
 const values=sql=>db.exec(sql)[0].values;
 try{
   a.deepEqual(values('PRAGMA integrity_check'),[['ok']]);
   a.deepEqual(values('SELECT ver FROM col'),[[11]]);
   a.deepEqual(values('SELECT due,reps,ivl FROM cards ORDER BY due'),[[1,0,0],[2,0,0]]);
   a.deepEqual(values('SELECT count(*) FROM revlog'),[[0]]);
   const [[guid,fields,tags]]=values('SELECT guid,flds,tags FROM notes ORDER BY id');
   const [key,q,answer]=fields.split('\x1f');
   a.equal(key,guid);a.match(q,/<br>/);a.doesNotMatch(q,/<img|\[sound:|\{\{|src="x"/);
   a.equal(answer,'42<img src="'+name+'">');a.match(tags,/ 学习::实验 /);
 }finally{db.close();}
 await a.rejects(P.archive({...options,rows:[rows[0],rows[0]]}),/duplicate/);
 await a.rejects(P.archive({...options,media:new Map()}),/media/);
 await a.rejects(P.archive({...options,rows:[{...rows[0],backImage:'x" >'}]}),/media/);
});
