'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const P=require('../docs/kit/pack'),D=require('../docs/directory'),{archive}=require('../docs/collect/zip');
const {catalog}=require('../scripts/offline.cjs');
const book=require('../docs/kit/catalog.json');
const log=()=>{};
const read=key=>fs.readFileSync('docs/'+key,'utf8').replace(/\r\n/g,'\n');
const available=new Map(Object.keys(book.files).map(k=>[k,read(k)]));
const zip=new Blob([fs.readFileSync('dist/CampusKit-offline.zip')]);

test('the tracked kit catalog matches every current source file and the released standalones',async()=>{
 const {book:computed,apps}=catalog();
 a.deepEqual(book,computed);
 a.ok(apps.length>0);
 for(const [key,body] of available){
   const [size,hash]=book.files[key];
   await P.verify(body,{size,hash});
 }
 for(const {name,html,packed} of apps){
   const id=name.slice(10,-5);
   a.ok(fs.readFileSync('dist/'+name,'utf8')===html,name);
   const recipe=P.plan(book,[id]);
   a.equal(recipe.sources.length,1);
   const made=await P.assemble(recipe,available,log);
   a.ok(made.get(name)===packed,name);
 }
});
test('all presets, shared libraries and notices are identical online and from the matching full ZIP',async()=>{
 for(const [,list] of D.presets.concat([['Large',['grid','ocr','handout','flow','stack','swap','mask','gutter']]])){
   const plan=P.plan(book,list);
   const paths=plan.files.map(f=>f.name);
   a.equal(new Set(paths).size,paths.length);
   const sources=await P.assemble(plan,available,log);
   const offline=await P.extract(zip,plan,log);
   a.equal(offline.size,list.length+plan.extra.length);
   for(const [name,text] of offline)a.ok(text===sources.get(name),name);
   const shell='<html lang="en">☂</html>',start='解压后打开目录';
   const result=await P.bundle(plan,offline,shell,start,archive,log);
   a.equal(result.size,P.layout(plan,shell,start));
 }
});
test('a subset includes only required notices, and the flow example swaps to the local parser',()=>{
 a.deepEqual(P.plan(book,['swing','motion']).extra,[]);
 const r=P.plan(book,['folio','flow','mask','grid','stack','notes','apply']);
 a.deepEqual(r.extra.map(x=>x.name).sort(),['OCR','PDF-LIB','PDFJS','POSTAL-MIME','SQLJS'].map(k=>k+'-NOTICES.txt').sort());
 a.equal(r.files.filter(f=>f.name==='folio/vendor/pdfjs.js').length,1);
 a.ok(!r.files.some(f=>f.name==='flow/demo-view.js'));
});
test('no free text, unknown routes, path traversal or unrelated resources enter the plan',()=>{
 for(const list of [[],['swing','swing'],['../x'],['constructor'],['__proto__'],['a?lang=en'],['invalid'],['swing,flow'],Object.keys(book.tools).slice(0,9)])
   a.throws(()=>P.plan(book,list));
 for(const path of ['/etc.html','../../oops.js','http://localhost/x.js','../bad?key.js','../../fake.css','../%2f/test.css','x.js#x','x\\test.css','x.png'])
   a.throws(()=>P.resolve('swing/index.html',path));
 a.equal(P.resolve('swing/index.html','../shared/kit.css'),'shared/kit.css');
 const fake=structuredClone(book);fake.tools.swing.files.push('../x.js');
 a.throws(()=>P.plan(fake,['swing']));
});
test('reject incomplete or changed entries, even at the original size, and stop on cancellation',async()=>{
 const r=P.plan(book,['swing']);
 const one=new Map(available);
 one.set('swing/app.js','!'+one.get('swing/app.js').slice(1));
 await a.rejects(()=>P.assemble(r,one,log),/version/);
 const full=await P.extract(zip,r,log);
 const sample=full.get('CampusKit-swing.html');
 const crafted=body=>archive([{file:new Blob([body]),name:'CampusKit-swing.html'}]);
 const invalid=await crafted('!'+sample.slice(1));
 await a.rejects(()=>P.extract(invalid,r,log),/version/);
 await a.rejects(()=>P.extract(zip.slice(0,600),r,log),/zip/);
 const c=new AbortController();c.abort();
 await a.rejects(()=>P.extract(zip,r,log,c.signal),/abort/);
 await a.rejects(()=>P.bundle(r,full,'a','b',archive,log,c.signal),/abort/);
});
