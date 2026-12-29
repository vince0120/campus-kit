'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const F=require('../docs/flow/engine');
(async()=>{
 const [input,params,output]=process.argv.slice(2);
 const layouts=JSON.parse(fs.readFileSync(params,'utf8'));
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await browser.newPage();
   await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/folio/index.html')).href);
   const pages=await p.evaluate(async base=>{
     const doc=await Reader.open(new Blob([Uint8Array.from(atob(base),c=>c.charCodeAt(0))]));
     try{
       const data=[];
       for(let k=1;k<=doc.numPages;k++){
         const page=await doc.getPage(k);
         const box=page.getViewport({scale:1});
         data.push({vp:{w:box.width,h:box.height,mat:box.transform},text:await page.getTextContent()});
         page.cleanup();
       }
       return data;
     }finally{await Reader.close(doc);}
   },fs.readFileSync(input).toString('base64'));
   const outputs=pages.map((row,i)=>{
     const page=F.geometry(row.vp,row.text);
     const layout=F.suggest(page),auto=F.build(page,layout);
     const manual=F.build(page,layouts[i]||layout);
     return {layout,auto:F.text(auto.column),manual:F.text(manual.column),file:F.text(auto.file),
       jumps:auto.switches,warnings:auto.warnings.length,other:[page.sideways,page.rtl,page.skipped,page.marks]};
   });
   fs.writeFileSync(output,JSON.stringify(outputs));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
