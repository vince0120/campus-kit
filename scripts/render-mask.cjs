'use strict';
// Companion to eval-mask.py. The named PDFs are programmatically generated
// by that script inside a temporary folder; no personal documents are needed.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const dir=process.argv[2];assert.ok(dir&&path.basename(dir).startsWith('recall-sheet-'));
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage({acceptDownloads:true});
   const errors=[];
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external request');});
   p.on('pageerror',e=>errors.push(e.message));
   await p.context().setOffline(true);
   p.setDefaultTimeout(120000);
   const home=pathToFileURL(path.resolve('docs/mask/index.html'));
   await p.goto(home.href+'?lang=en');
   await p.waitForSelector('#workspace[aria-busy=false] #quiz:not([hidden])');
   for(const prefix of ['amber','blue']){
     await p.setInputFiles('#file',path.join(dir,prefix+'.pdf'));
     await p.waitForFunction(name=>document.getElementById('filename').textContent===name,prefix+'.pdf');
     await p.waitForSelector('#workspace[aria-busy=false] #editor:not([hidden])');
     assert.equal(await p.innerText('#alert'),'');
     const save=async(id,ext)=>{
       await p.click('#save');
       const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
       await fs.copyFile(await d.path(),path.join(dir,prefix+ext),fs.constants.COPYFILE_EXCL);
       await d.delete();
       await p.waitForSelector('#workspace[aria-busy=false]');
     };
     await save('saveMap','.json');
     await save('practicePDF','-sheet.pdf');
     await save('answerPDF','-key.pdf');
     assert.deepEqual(errors,[]);
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
