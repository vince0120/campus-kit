'use strict';
// Content and pixels come from the four fictional PDFs using the same
// local parser and render options as the application. No uploaded files.
const a=require('node:assert/strict'),{chromium}=require('playwright'),sharp=require('sharp');
const {pathToFileURL}=require('node:url'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||undefined});
 try{
   const p=await b.newPage();await p.context().setOffline(true);
   await p.goto(pathToFileURL(path.resolve('docs/folio/index.html')).href);
   await p.addScriptTag({path:path.resolve('docs/flow/demo.js')});
   const cache={};
   for(const lang of ['zh','en']){
     let same='';
     const item={};
     for(const tag of ['A','B']){
       const record=await p.evaluate(async key=>{
         const file=new Blob([Uint8Array.from(atob(FlowExamples[key]),c=>c.charCodeAt(0))],{type:'application/pdf'});
         const doc=await Reader.open(file);
         try{
           const page=await doc.getPage(1),view=page.getViewport({scale:1});
           const content=await page.getTextContent();
           const canvas=document.createElement('canvas');await Reader.render(doc,1,canvas,1.35);
           return {view:{w:view.width,h:view.height,mat:view.transform},content,png:canvas.toDataURL()};
         }finally{await Reader.close(doc);}
       },lang+tag);
       if(!same){
         same=record.png;
         const source=Buffer.from(same.split(',')[1],'base64');
         const webp=await sharp(source).webp({lossless:true,effort:6}).toBuffer();
         const pixels=bytes=>sharp(bytes).ensureAlpha().raw().toBuffer();
         a.equal((await pixels(webp)).equals(await pixels(source)),true);
         item.url='data:image/webp;base64,'+webp.toString('base64');
         item.view=record.view;
       }else a.equal(record.png===same,true);
       item[tag]=record.content;
     }
     cache[lang]=item;
   }
   const src='// Generated from the built-in fictional PDFs by scripts/sample-flow-view.cjs.\nconst FlowDemoView='+JSON.stringify(cache)+';\n';
   await fs.writeFile('docs/flow/demo-view.js',src);
   console.log('Bilingual example previews, same original pixels in both orders',Buffer.byteLength(src));
 }finally{await b.close();}
})().catch(e=>{console.error(e.message.slice(0,270));process.exitCode=1;});
