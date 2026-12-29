'use strict';
// Produce temporary tiles and a geometry manifest for the independent PDF
// renderer. Intended for local tests with public, non-sensitive PDFs only.
const fs=require('node:fs'),path=require('node:path');
const [dir,out]=process.argv.slice(2);
const L=require('../docs/poster/layout.js'),P=require('../docs/poster/compose.js');
const {PDFDocument}=require('../docs/handout/vendor/pdf-lib.js');
(async()=>{
 const manifest=[];
 for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.pdf')).sort()){
   const bytes=fs.readFileSync(path.join(dir,file)),pdf=await PDFDocument.load(bytes,{updateMetadata:false});
   const count=Math.min(4,pdf.getPageCount());
   for(let num=1;num<=count;num++){
     const info=P.pageInfo(pdf.getPage(num-1));
     const source={w:info.width,h:info.height};
     const cfg={mode:'budget',budget:6,margins:[4,6,9,5],overlap:8};
     if(num>1)cfg.calibration=[97.4,101.7];
     const p=L.plan(source,cfg);
     const result=await P.compose({mode:'vector',file:new Blob([bytes]),num},p);
     const name=String(manifest.length+1)+'.pdf';
     fs.writeFileSync(path.join(out,name),result.bytes);
     console.log(file,num,p.total,p.paper.turn,bytes.length,result.bytes.length);
     manifest.push({file,num,name,p});
   }
 }
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest));
})().catch(e=>{console.error(e);process.exitCode=1;});
