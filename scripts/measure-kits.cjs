'use strict';
// Build real downloads from the directory. Run scripts/offline.cjs first.
const path=require('node:path'),fs=require('node:fs'),a=require('node:assert/strict');
const run=require('../tests/browser.cjs'),D=require('../docs/directory');
const P=require('../docs/kit/pack'),book=require('../docs/kit/catalog.json');
const full=new Blob([fs.readFileSync(path.resolve('dist/CampusKit-offline.zip'))]);
run(async({page,base,fits})=>{
 const q=await page(390);
 for(const [title,ids] of D.presets.concat([
   ['单摆实验',['motion','swing']],
   ['八款较大工具',['grid','ocr','handout','flow','stack','swap','mask','gutter']]
 ])){
   await q.goto(base+D.encode(ids,new Set(Object.keys(book.tools))));
   await q.click('#zipSet');await q.waitForSelector('#zipStart');await q.click('#zipStart');
   await q.waitForSelector('#zipSave',{timeout:30000});await fits(q);
   const [d]=await Promise.all([q.waitForEvent('download'),q.click('#zipSave')]);
   const file=fs.readFileSync(await d.path());
   const spec=P.plan(book,ids),route=await P.extract(full,spec,()=>{});
   const names=new Set();
   let i=0;
   while(file.readUInt32LE(i)===0x04034b50){
     const len=file.readUInt16LE(i+26),nb=file.readUInt32LE(i+18);
     const name=file.toString('utf8',i+30,i+30+len);
     a.ok(!names.has(name));names.add(name);i+=30+len;
     const data=file.toString('utf8',i,i+nb);i+=nb;
     if(route.has(name)){
       const text=route.get(name);
       a.ok(data===(name.endsWith('.html')?P.subset(text,ids):text),name);
     }
   }
   a.equal(file.readUInt32LE(i),0x02014b50);
   a.deepEqual(names,new Set([...route.keys(),'index.html','START-HERE.txt','LICENSE.txt']));
   console.log('|',title,'|',ids.length,'|',spec.files.length,'|',spec.total,'|',file.length,'|');
   await q.click('#zipClose');
 }
 await q.close();
}).catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1;});
